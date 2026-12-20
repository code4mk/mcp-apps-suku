/**
 * A failure whose message is the whole point.
 *
 * The CLI prints these without a stack: "that directory is not empty"
 * needs no trace, and a trace buries the sentence that helps.
 */
export class SukuCliError extends Error {
  override readonly name = "SukuCliError";
}
