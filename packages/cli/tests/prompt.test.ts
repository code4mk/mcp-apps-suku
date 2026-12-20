import { describe, expect, it } from "vitest";

import { isInteractive, KEY, reduce, render, type SelectState } from "../src/prompt.js";

const START: SelectState = { index: 0, done: false, cancelled: false };

/**
 * The keypress logic is a pure function precisely so it can be tested
 * without a terminal. Everything below runs in an ordinary process.
 */
describe("reduce", () => {
  it("moves down", () => {
    expect(reduce(START, KEY.down, 5).index).toBe(1);
  });

  it("moves up", () => {
    expect(reduce({ ...START, index: 2 }, KEY.up, 5).index).toBe(1);
  });

  /** A list you cannot get back to the top of punishes overshooting. */
  it("wraps past the end", () => {
    expect(reduce({ ...START, index: 4 }, KEY.down, 5).index).toBe(0);
  });

  it("wraps before the start", () => {
    expect(reduce(START, KEY.up, 5).index).toBe(4);
  });

  it("accepts vim keys", () => {
    expect(reduce(START, "j", 5).index).toBe(1);
    expect(reduce(START, "k", 5).index).toBe(4);
  });

  it.each([KEY.enter, KEY.newline])("finishes on %j", (key) => {
    const next = reduce({ ...START, index: 3 }, key, 5);

    expect(next.done).toBe(true);
    expect(next.index).toBe(3);
  });

  it.each([KEY.ctrlC, KEY.ctrlD, KEY.escape])("cancels on %j", (key) => {
    expect(reduce(START, key, 5).cancelled).toBe(true);
  });

  it("jumps to a numbered entry and finishes", () => {
    const next = reduce(START, "3", 5);

    expect(next).toEqual({ index: 2, done: true, cancelled: false });
  });

  it("ignores a number past the end", () => {
    expect(reduce(START, "9", 5)).toEqual(START);
  });

  it("ignores anything else", () => {
    expect(reduce(START, "z", 5)).toEqual(START);
  });

  /** Once an answer is settled, a stray keypress must not change it. */
  it("is inert after it is done", () => {
    const done = { index: 1, done: true, cancelled: false };

    expect(reduce(done, KEY.down, 5)).toEqual(done);
  });

  it("is inert after it is cancelled", () => {
    const cancelled = { index: 1, done: false, cancelled: true };

    expect(reduce(cancelled, KEY.enter, 5)).toEqual(cancelled);
  });
});

describe("render", () => {
  const choices = [
    { name: "basic", summary: "One tool" },
    { name: "dashboard", summary: "Many states" },
  ];

  it("marks the active line and no other", () => {
    const lines = render(choices, 1);

    expect(lines[0]).not.toContain("❯");
    expect(lines[1]).toContain("❯");
  });

  it("writes one line per choice, naming each", () => {
    const lines = render(choices, 0);

    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain("basic");
    expect(lines[0]).toContain("One tool");
  });

  it("pads names into a column", () => {
    // Built from a char code: a literal escape in a regex trips
    // no-control-regex, and disabling the rule would hide real ones.
    const colour = new RegExp(`${String.fromCharCode(27)}\\[[\\d;]*m`, "g");
    const lines = render(choices, 0).map((line) => line.replace(colour, ""));

    // "basic" is padded to "dashboard"'s width, so both summaries align.
    expect(lines[0]!.indexOf("One tool")).toBe(lines[1]!.indexOf("Many states"));
  });
});

describe("isInteractive", () => {
  /**
   * Under vitest, stdin is not a terminal. This is the property that
   * keeps CI from hanging forever on a question nobody can answer, so
   * it is worth asserting rather than assuming.
   */
  it("is false when there is no terminal to answer", () => {
    expect(isInteractive()).toBe(false);
  });
});
