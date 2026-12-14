import { describe, expect, it } from "vitest";
import { parseStudentCSV } from "./csvParser";

describe("student import parser", () => {
  it("parses common roll-number and name formats", () => {
    expect(parseStudentCSV("24CS001, Ayesha Khan\n24-CS-002 - Bilal Ahmed").students).toEqual([
      { roll_number: "24CS001", name: "Ayesha Khan" },
      { roll_number: "24-CS-002", name: "Bilal Ahmed" },
    ]);
  });

  it("skips duplicate roll numbers without changing case sensitivity", () => {
    const result = parseStudentCSV("24CS001, Ayesha\n24cs001, Duplicate");
    expect(result.students).toEqual([{ roll_number: "24CS001", name: "Ayesha" }]);
    expect(result.skipped).toBe(1);
  });

  it("uses a visible fallback when a roll number has no name", () => {
    expect(parseStudentCSV("24CS001").students[0].name).toBe("No Name");
  });
});
