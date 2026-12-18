/** Date questions: a picked day is written out plainly, and the calendar opens on the day already typed. */
import { describe, expect, it } from "vitest";
import { formatPicked, isoOf } from "../src/components/remember/DateField";

describe("DateField", () => {
  it("writes a picked day out, without a time-zone shift", () => {
    expect(formatPicked("2024-03-03")).toBe("March 3, 2024");
    expect(formatPicked("2025-12-31")).toBe("December 31, 2025");
    expect(formatPicked("2026-01-01")).toBe("January 1, 2026");
  });
  it("opens the calendar on the typed day; approximate dates stay as typed", () => {
    expect(isoOf("March 3, 2024")).toBe("2024-03-03");
    expect(isoOf("September 14, 2023")).toBe("2023-09-14");
    expect(isoOf("Summer 2024")).toBe("");
    expect(isoOf("March 2026")).toBe("");
    expect(isoOf("")).toBe("");
  });
});
