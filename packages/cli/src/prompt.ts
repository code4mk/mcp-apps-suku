/**
 * Terminal prompts, without a dependency.
 *
 * A globally installed CLI is downloaded by people who have not chosen
 * to trust anything yet, and every dependency here is one they did not
 * ask for. Arrow-key selection is about ninety lines of escape codes;
 * that is cheaper than the supply chain.
 *
 * The keypress logic is separated from the terminal so it can be tested
 * without one. `reduce` is a pure function; everything that touches
 * stdin is in `select`.
 */
import { createInterface } from "node:readline";

const ESC = "\u001b";

export const KEY = {
  up: `${ESC}[A`,
  down: `${ESC}[B`,
  enter: "\r",
  newline: "\n",
  ctrlC: "\u0003",
  ctrlD: "\u0004",
  escape: ESC,
} as const;

/** Raised when somebody presses Ctrl-C. Carries no message worth printing. */
export class PromptCancelled extends Error {
  override readonly name = "PromptCancelled";
  constructor() {
    super("Cancelled.");
  }
}

/**
 * Whether prompting is possible at all.
 *
 * Both streams must be terminals. A CI job, a pipe, or `suku create |
 * tee` has no one to answer, and a prompt there is a process that
 * hangs forever rather than one that fails.
 */
export function isInteractive(): boolean {
  return Boolean(process.stdin.isTTY) && Boolean(process.stdout.isTTY);
}

export interface SelectState {
  readonly index: number;
  readonly done: boolean;
  readonly cancelled: boolean;
}

/**
 * One keypress against a selection.
 *
 * Wrapping at both ends: a list you cannot get back to the top of is a
 * list that punishes you for going one too far.
 */
export function reduce(state: SelectState, key: string, length: number): SelectState {
  if (state.done || state.cancelled) return state;

  switch (key) {
    case KEY.up:
    case "k":
      return { ...state, index: (state.index - 1 + length) % length };
    case KEY.down:
    case "j":
      return { ...state, index: (state.index + 1) % length };
    case KEY.enter:
    case KEY.newline:
      return { ...state, done: true };
    case KEY.ctrlC:
    case KEY.ctrlD:
    case KEY.escape:
      return { ...state, cancelled: true };
    default:
      // A digit picks that entry directly: faster than arrowing to 5.
      if (/^[1-9]$/.test(key)) {
        const index = Number(key) - 1;
        if (index < length) return { index, done: true, cancelled: false };
      }
      return state;
  }
}

export interface Choice {
  readonly name: string;
  readonly summary: string;
}

/** The lines of a selection, as the terminal would show them. */
export function render(choices: readonly Choice[], index: number): string[] {
  const width = Math.max(...choices.map((choice) => choice.name.length));
  return choices.map((choice, position) => {
    const active = position === index;
    const pointer = active ? "❯" : " ";
    const name = choice.name.padEnd(width);
    const line = `${pointer} ${name}  ${choice.summary}`;
    return active ? `\u001b[36m${line}\u001b[0m` : `\u001b[2m${line}\u001b[0m`;
  });
}

function write(text: string): void {
  process.stdout.write(text);
}

/**
 * Ask a question with a fixed set of answers.
 *
 * `initial` is where the cursor starts, so the recommended choice can be a
 * press of enter rather than a scroll. It is clamped: a caller that computes
 * it from a lookup should get the first entry, not a blank list.
 */
export async function select(
  question: string,
  choices: readonly Choice[],
  initial = 0,
): Promise<string> {
  if (choices.length === 0) throw new Error("select() needs at least one choice.");

  const start = Number.isInteger(initial) ? Math.min(Math.max(initial, 0), choices.length - 1) : 0;

  write(`\n\u001b[1m?\u001b[0m ${question}\n`);
  write(`\u001b[2m  ↑↓ to move, number to jump, enter to choose\u001b[0m\n`);
  write("\u001b[?25l"); // Hide the cursor; it has nowhere useful to sit.

  let state: SelectState = { index: start, done: false, cancelled: false };
  let drawn = 0;

  const draw = (): void => {
    if (drawn > 0) write(`${ESC}[${drawn}A`); // Back to the top of the list.
    for (const line of render(choices, state.index)) {
      write(`${ESC}[2K${line}\n`); // Clear the line, then write it.
    }
    drawn = choices.length;
  };

  const stdin = process.stdin;
  const wasRaw = stdin.isRaw;

  const restore = (): void => {
    if (stdin.isTTY && !wasRaw) stdin.setRawMode(false);
    stdin.pause();
    write("\u001b[?25h"); // Show the cursor again, whatever happened.
  };

  try {
    if (stdin.isTTY) stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    draw();

    await new Promise<void>((resolve, reject) => {
      const onData = (chunk: string): void => {
        state = reduce(state, chunk, choices.length);
        if (state.cancelled) {
          stdin.off("data", onData);
          reject(new PromptCancelled());
          return;
        }
        if (state.done) {
          stdin.off("data", onData);
          resolve();
          return;
        }
        draw();
      };
      stdin.on("data", onData);
    });
  } finally {
    restore();
  }

  const chosen = choices[state.index]!;
  write(`\u001b[2m  → ${chosen.name}\u001b[0m\n`);
  return chosen.name;
}

/** Ask for a line of text, offering a default. */
export async function text(question: string, fallback: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });

  try {
    const answer = await new Promise<string>((resolve, reject) => {
      rl.question(`\n\u001b[1m?\u001b[0m ${question} \u001b[2m(${fallback})\u001b[0m `, resolve);
      rl.on("SIGINT", () => reject(new PromptCancelled()));
    });
    return answer.trim() === "" ? fallback : answer.trim();
  } finally {
    rl.close();
  }
}

/** Ask something with a yes or no answer. Defaults to no. */
export async function confirm(question: string): Promise<boolean> {
  const answer = await text(`${question} [y/N]`, "n");
  return /^y(es)?$/i.test(answer);
}
