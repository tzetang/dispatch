import { describe, it, expect } from "bun:test";
import { currentTime } from "../src/time.ts";

describe("currentTime", () => {
  it("returns a string matching the ISO 8601 datetime format (YYYY-MM-DDTHH:mm:ss.sssZ)", () => {
    // AC-1
    const result = currentTime();
    
    // ISO 8601 regex pattern
    const iso8601Pattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
    
    expect(result).toMatch(iso8601Pattern);
  });

  it("returns a value close to the actual current time (within 1 second)", () => {
    // AC-2
    const result = currentTime();
    const now = new Date();
    const resultTime = new Date(result);
    
    // Check that the parsed time is within 1 second of current time
    const timeDiff = Math.abs(resultTime.getTime() - now.getTime());
    expect(timeDiff).toBeLessThan(1000); // 1000ms = 1 second
  });

  it("is exported from target/src/time.ts and importable by consumers", () => {
    // AC-3
    // This test verifies the import works and returns a valid time string
    expect(typeof currentTime).toBe("function");
    
    // Call the function and verify it returns a string
    const result = currentTime();
    expect(typeof result).toBe("string");
    
    // Additional check: should not return the stub value
    expect(result).not.toBe("not a valid time");
  });
});