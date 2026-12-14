import { describe, expect, it } from "vitest";
import { formatAttendancePercent, getAttendanceStats, getSubjectStatsForAllStudents } from "./calculations";

const sessions = [
  { id: "s1", subject_id: "math", completed: true },
  { id: "s2", subject_id: "math", completed: true },
  { id: "s3", subject_id: "math", completed: false },
  { id: "s4", subject_id: "physics", completed: true },
];

describe("attendance calculations", () => {
  it("counts only completed sessions for the selected subject", () => {
    const records = [{ session_id: "s1", student_id: "student-1", status: "absent" }];
    expect(getAttendanceStats(sessions, records, "student-1", "math")).toEqual({
      attended: 1,
      total: 2,
      percentage: 50,
      isBelowThreshold: true,
    });
  });

  it("returns no percentage when a subject has no completed sessions", () => {
    expect(getAttendanceStats([], [], "student-1", "math")).toEqual({
      attended: 0,
      total: 0,
      percentage: null,
      isBelowThreshold: false,
    });
  });

  it("maps the same subject calculation across students", () => {
    const students = [{ id: "student-1" }, { id: "student-2" }];
    const records = [{ session_id: "s1", student_id: "student-2", status: "absent" }];
    const result = getSubjectStatsForAllStudents(students, sessions, records, "math");
    expect(result.map(({ attended, percentage }) => ({ attended, percentage }))).toEqual([
      { attended: 2, percentage: 100 },
      { attended: 1, percentage: 50 },
    ]);
  });

  it("formats percentages consistently", () => {
    expect(formatAttendancePercent(74.6)).toBe("75%");
    expect(formatAttendancePercent(null)).toBe("N/A");
  });
});
