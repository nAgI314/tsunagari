// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { PeriodBar } from "./PeriodBar";

describe("PeriodBar", () => {
  afterEach(() => {
    cleanup();
  });

  test("renders label and calls onJumpToToday when 今日に戻る is clicked", async () => {
    const onJumpToToday = vi.fn();
    render(
      <PeriodBar
        calendars={[]}
        label="2026年12月21日 - 27日"
        loadingCalendars={false}
        onJumpToToday={onJumpToToday}
        onToggleCalendar={() => {}}
      />,
    );

    expect(screen.getByText("2026年12月21日 - 27日")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "今日に戻る" }));

    expect(onJumpToToday).toHaveBeenCalledTimes(1);
  });

  test("does not render scroll hint text", () => {
    render(
      <PeriodBar
        calendars={[]}
        label="2026年12月"
        loadingCalendars={false}
        onJumpToToday={() => {}}
        onToggleCalendar={() => {}}
      />,
    );

    expect(screen.queryByText(/左右スクロールで/)).not.toBeInTheDocument();
    expect(screen.queryByText(/上下スクロールで/)).not.toBeInTheDocument();
  });
});
