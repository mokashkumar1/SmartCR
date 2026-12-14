import { describe, expect, it } from "vitest";
import { buildWhatsAppReport, getAutoReportListMode, REPORT_LIST_MODES } from "./shareUtils";

const makeStudents = (count, start = 1) =>
  Array.from({ length: count }, (_, index) => ({
    id: `student-${start + index}`,
    roll_number: `24CS${String(start + index).padStart(3, "0")}`,
    name: `Student ${start + index}`,
  }));

const buildReport = (overrides = {}) =>
  buildWhatsAppReport({
    classInfo: "24CS-2",
    subjectName: "DIP Lab",
    date: "2026-12-14",
    absentees: [],
    presents: [],
    totalStudents: 40,
    presentCount: 40,
    crName: "Ali",
    ...overrides,
  });

describe("getAutoReportListMode", () => {
  it("chooses absentees when fewer students are absent", () => {
    expect(getAutoReportListMode({ presentCount: 37, absentCount: 3 })).toBe(
      REPORT_LIST_MODES.ABSENTEES
    );
  });

  it("chooses presents when fewer students are present", () => {
    expect(getAutoReportListMode({ presentCount: 5, absentCount: 35 })).toBe(
      REPORT_LIST_MODES.PRESENTS
    );
  });

  it("defaults to absentees when both counts are equal", () => {
    expect(getAutoReportListMode({ presentCount: 20, absentCount: 20 })).toBe(
      REPORT_LIST_MODES.ABSENTEES
    );
  });
});

describe("buildWhatsAppReport", () => {
  it("lists absentees and the total when absentees mode is selected", () => {
    const absentees = makeStudents(3);
    const presents = makeStudents(37, 4);
    const text = buildReport({
      absentees,
      presents,
      presentCount: 37,
      listMode: REPORT_LIST_MODES.ABSENTEES,
    });

    expect(text).toContain("Absentees (3):");
    expect(text).toContain("24CS001, 24CS002, 24CS003");
    expect(text).toContain("Total: 40");
    expect(text).not.toContain("Present (37)");
  });

  it("lists presents and the total when presents mode is selected", () => {
    const absentees = makeStudents(35);
    const presents = makeStudents(5, 36);
    const text = buildReport({
      absentees,
      presents,
      presentCount: 5,
      listMode: REPORT_LIST_MODES.PRESENTS,
    });

    expect(text).toContain("Present (5):");
    expect(text).toContain("24CS036, 24CS037, 24CS038, 24CS039, 24CS040");
    expect(text).toContain("Total: 40");
    expect(text).not.toContain("Absentees (35)");
  });

  it("shows an all present message instead of an empty absentees list", () => {
    const text = buildReport({ listMode: REPORT_LIST_MODES.ABSENTEES });

    expect(text).toContain("All present (40/40)");
    expect(text).not.toContain("Absentees (0)");
  });

  it("shows an all absent message instead of an empty presents list", () => {
    const text = buildReport({
      absentees: makeStudents(40),
      presentCount: 0,
      listMode: REPORT_LIST_MODES.PRESENTS,
    });

    expect(text).toContain("All absent (0/40)");
    expect(text).not.toContain("Present (0)");
  });
});
