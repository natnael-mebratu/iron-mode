import { describe, expect, it } from "vitest";
import { addDays, dateForWeekday, formatWeekRange, fromISODate, toISODate, weekLabel, weekStart, weeksBetween } from "./dates";

describe("training weeks (Saturday to Friday)", () => {
  // Wednesday 4 Nov 2026
  const wed = new Date(2026, 10, 4);

  it("finds the Saturday that starts the week, for every day of it", () => {
    for (let i = 0; i < 7; i++) {
      const d = addDays(new Date(2026, 9, 31), i); // Sat 31 Oct … Fri 6 Nov
      expect(toISODate(weekStart(d)), toISODate(d)).toBe("2026-10-31");
    }
    expect(toISODate(weekStart(new Date(2026, 10, 7)))).toBe("2026-11-07"); // next Saturday starts a new week
  });

  it("maps weekdays to dates inside a given week", () => {
    expect(toISODate(dateForWeekday(6, wed))).toBe("2026-10-31");
    expect(toISODate(dateForWeekday(0, wed))).toBe("2026-11-01");
    expect(toISODate(dateForWeekday(5, wed))).toBe("2026-11-06");
    expect(toISODate(dateForWeekday(3, addDays(wed, -7)))).toBe("2026-10-28");
  });

  it("counts whole weeks between dates, in either direction", () => {
    expect(weeksBetween(wed, wed)).toBe(0);
    expect(weeksBetween(addDays(wed, -7), wed)).toBe(-1);
    expect(weeksBetween(new Date(2026, 9, 25), wed)).toBe(-1); // Sun 25 Oct is in the week that started Sat 24 Oct
    expect(weeksBetween(new Date(2026, 9, 18), wed)).toBe(-2);
    expect(weeksBetween(addDays(wed, 14), wed)).toBe(2);
    expect(weeksBetween(new Date(2026, 10, 6), new Date(2026, 10, 7))).toBe(-1); // Fri vs the next Saturday
  });

  it("copes with month, year and daylight-saving boundaries", () => {
    expect(toISODate(addDays(new Date(2026, 11, 30), 3))).toBe("2027-01-02");
    expect(toISODate(weekStart(new Date(2027, 0, 1)))).toBe("2026-12-26");
    expect(weeksBetween(new Date(2026, 2, 30), new Date(2026, 9, 28))).toBe(-30);
    expect(fromISODate("2026-03-29").getDate()).toBe(29);
  });

  it("labels weeks", () => {
    expect(weekLabel(0, weekStart(wed))).toBe("This week");
    expect(weekLabel(-1, weekStart(wed))).toBe("Last week");
    expect(weekLabel(-3, new Date(2026, 9, 10), "en-GB")).toBe("10 Oct – 16 Oct");
    expect(formatWeekRange(new Date(2026, 9, 31), "en-GB")).toBe("31 Oct – 6 Nov");
  });
});
