// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { RecentEventsPanel } from "./RecentEventsPanel";
import { recordRecentEvent } from "@/features/event/utils/recentEvents";

describe("RecentEventsPanel", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  test("0件なら何も表示しない", () => {
    const { container } = render(<RecentEventsPanel />);
    expect(container).toBeEmptyDOMElement();
  });

  test("タイトルと回答一覧へのリンク先が正しい", () => {
    recordRecentEvent({ linkId: "abc/def", title: "飲み会の日程調整" });
    render(<RecentEventsPanel />);

    const titleLink = screen.getByRole("link", { name: "飲み会の日程調整" });
    expect(titleLink).toHaveAttribute("href", "/event/abc%2Fdef");

    const resultsLink = screen.getByRole("link", { name: "回答一覧" });
    expect(resultsLink).toHaveAttribute("href", "/event/abc%2Fdef/results");
  });

  test("✕で一覧から削除される", async () => {
    recordRecentEvent({ linkId: "abc", title: "飲み会" });
    render(<RecentEventsPanel />);

    const removeButton = screen.getByRole("button", { name: "飲み会を一覧から削除" });
    await userEvent.click(removeButton);

    expect(screen.queryByRole("link", { name: "飲み会" })).not.toBeInTheDocument();
  });

  test("別のタブで開いた日程調整も表示に反映される", () => {
    render(<RecentEventsPanel />);
    recordRecentEvent({ linkId: "abc", title: "飲み会" });
    fireEvent(window, new StorageEvent("storage"));

    expect(screen.getByRole("link", { name: "飲み会" })).toBeInTheDocument();
  });
});
