// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, test } from "vitest";
import type { ViewMode } from "../../model/types";
import { SchedulerTopbar } from "./SchedulerTopbar";

function Harness() {
  const [viewMode, setViewMode] = useState<ViewMode>("week");
  return (
    <SchedulerTopbar
      viewMode={viewMode}
      isLoggedIn={false}
      onViewModeChange={setViewMode}
      onToggleLogin={() => {}}
    />
  );
}

describe("SchedulerTopbar", () => {
  afterEach(() => {
    cleanup();
  });

  test("renders 作成ページ as a pill label next to the brand, not a button", () => {
    render(<Harness />);

    const label = screen.getByText("作成ページ");
    expect(label).toBeInTheDocument();
    expect(label).toHaveClass("tsu-gcal-pill");
    expect(label.tagName).not.toBe("BUTTON");
    expect(label.closest("button")).toBeNull();
    expect(screen.queryByRole("button", { name: "作成" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "作成ページ" })).not.toBeInTheDocument();
  });

  test("switches between week and month views", async () => {
    const user = userEvent.setup();
    render(<Harness />);

    const weekButton = screen.getByRole("button", { name: "週" });
    const monthButton = screen.getByRole("button", { name: "月" });
    expect(weekButton).toHaveClass("active");
    expect(monthButton).not.toHaveClass("active");

    await user.click(monthButton);
    expect(monthButton).toHaveClass("active");
    expect(weekButton).not.toHaveClass("active");

    await user.click(weekButton);
    expect(weekButton).toHaveClass("active");
    expect(monthButton).not.toHaveClass("active");
  });
});
