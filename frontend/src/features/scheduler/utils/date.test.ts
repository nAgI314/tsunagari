import { describe, expect, it } from "vitest";
import { formatMonthDayWithWeekday } from "./date";

describe("formatMonthDayWithWeekday", () => {
  it("7曜日すべてに曜日を付ける", () => {
    const expected = [
      [new Date(2026, 10, 22), "11/22(日)"],
      [new Date(2026, 10, 23), "11/23(月)"],
      [new Date(2026, 10, 24), "11/24(火)"],
      [new Date(2026, 10, 25), "11/25(水)"],
      [new Date(2026, 10, 26), "11/26(木)"],
      [new Date(2026, 10, 27), "11/27(金)"],
      [new Date(2026, 10, 28), "11/28(土)"],
    ] as const;

    for (const [date, label] of expected) {
      expect(formatMonthDayWithWeekday(date)).toBe(label);
    }
  });

  it("月またぎでも正しい月日と曜日を返す", () => {
    expect(formatMonthDayWithWeekday(new Date(2026, 10, 29))).toBe("11/29(日)");
    expect(formatMonthDayWithWeekday(new Date(2026, 10, 30))).toBe("11/30(月)");
    expect(formatMonthDayWithWeekday(new Date(2026, 11, 1))).toBe("12/1(火)");
    expect(formatMonthDayWithWeekday(new Date(2026, 11, 31))).toBe("12/31(木)");
    expect(formatMonthDayWithWeekday(new Date(2027, 0, 1))).toBe("1/1(金)");
  });
});
