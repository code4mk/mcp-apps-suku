import { SukuError } from "./errors.js";
import type { CallToolResult } from "./types.js";

/**
 * Checks a tool result's shape, for both transports.
 *
 * Without this the two transports disagree about what a result may be.
 * The bridge returns whatever the SDK hands back, and the mock returns
 * whatever a fixture holds — so a fixture could take a shape no real
 * server would ever produce, the UI could be built against it, and the
 * mismatch would only appear against a live server. That is exactly the
 * class of bug the mock layer exists to prevent, so the same check runs
 * on both sides. See docs/suku-spec.md §13.13.
 *
 * It is deliberately narrow. It rejects what is definitely malformed
 * and allows everything the MCP schema permits, because a check
 * stricter than the protocol would reject working servers — a far worse
 * failure than the one it prevents. In particular `content` may be
 * absent: servers returning only `structuredContent` exist.
 */
export function validateToolResult(name: string, value: unknown): CallToolResult {
  const where = `Tool "${name}" returned`;

  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new SukuError(
      "tool_call_failed",
      `${where} ${describe(value)}, not a result object.`,
    );
  }

  const result = value as Record<string, unknown>;

  if ("content" in result && result["content"] !== undefined) {
    if (!Array.isArray(result["content"])) {
      throw new SukuError(
        "tool_call_failed",
        `${where} a "content" that is ${describe(result["content"])}, not an array.`,
      );
    }
    result["content"].forEach((block, index) => {
      validateBlock(where, block, index);
    });
  }

  const structured = result["structuredContent"];
  if (structured !== undefined) {
    if (typeof structured !== "object" || structured === null || Array.isArray(structured)) {
      throw new SukuError(
        "tool_call_failed",
        `${where} a "structuredContent" that is ${describe(structured)}, not an object.`,
      );
    }
  }

  if (result["isError"] !== undefined && typeof result["isError"] !== "boolean") {
    throw new SukuError(
      "tool_call_failed",
      `${where} an "isError" that is ${describe(result["isError"])}, not a boolean.`,
    );
  }

  return value as CallToolResult;
}

function validateBlock(where: string, block: unknown, index: number): void {
  if (typeof block !== "object" || block === null || Array.isArray(block)) {
    throw new SukuError(
      "tool_call_failed",
      `${where} a content block at index ${index} that is ${describe(block)}, not an object.`,
    );
  }

  const type = (block as Record<string, unknown>)["type"];
  if (typeof type !== "string") {
    throw new SukuError(
      "tool_call_failed",
      `${where} a content block at index ${index} with no "type" string.`,
    );
  }

  // Only `text` is checked further. A host that understands a block
  // type this package has never heard of should still receive it.
  if (type === "text" && typeof (block as Record<string, unknown>)["text"] !== "string") {
    throw new SukuError(
      "tool_call_failed",
      `${where} a text block at index ${index} with no "text" string.`,
    );
  }
}

function describe(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "an array";
  const kind = typeof value;
  return `${"aeiou".includes(kind[0] ?? "") ? "an" : "a"} ${kind}`;
}
