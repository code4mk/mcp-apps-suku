import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Unmount between tests. Without this, every render accumulates in the
// document and `getByTestId` starts finding several matches.
afterEach(() => {
  cleanup();
});
