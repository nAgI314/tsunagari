import { describe, expect, test } from "vitest";
import { formatResponseDeadline } from "./responseDeadline";

describe("formatResponseDeadline", () => {
  test("returns 未設定 when the deadline is undefined", () => {
    expect(formatResponseDeadline(undefined)).toBe("回答期限: 未設定");
  });

  test("formats a deadline in the viewer's local time", () => {
    const date = new Date(2026, 0, 5, 23, 59, 0, 0);
    expect(formatResponseDeadline(date.toISOString())).toBe("回答期限: 2026/1/5(月) 23:59");
  });

  test("shows 00:00 for midnight", () => {
    const date = new Date(2026, 0, 5, 0, 0, 0, 0);
    expect(formatResponseDeadline(date.toISOString())).toBe("回答期限: 2026/1/5(月) 00:00");
  });
});
