import { describe, it, expect } from "bun:test";
import { greet } from "../src/hello.ts";

describe("greet", () => {
  it("returns a greeting string", () => {
    expect(greet("world")).toBe("Hello, world!");
  });
});
