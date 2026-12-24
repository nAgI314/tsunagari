// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import { EventAnswerTopbar } from "./EventAnswerTopbar";

describe("EventAnswerTopbar", () => {
  afterEach(() => {
    cleanup();
  });

  test("回答一覧ページへのリンクを同じタブで表示する", () => {
    render(
      <EventAnswerTopbar
        isLoggedIn={false}
        linkId="sample-link"
        onToggleLogin={() => {}}
        onViewModeChange={() => {}}
        viewMode="week"
      />,
    );

    const link = screen.getByRole("link", { name: "回答一覧を見る" });
    expect(link).toHaveAttribute("href", "/event/sample-link/results");
    expect(link).toHaveAttribute("class", "tsu-today-button");
    expect(link).not.toHaveAttribute("target");
  });

  test("記号を含む linkId をエンコードしてリンク先にする", () => {
    const linkId = "abc/def?x=1&y=日本語";

    render(
      <EventAnswerTopbar
        isLoggedIn={false}
        linkId={linkId}
        onToggleLogin={() => {}}
        onViewModeChange={() => {}}
        viewMode="week"
      />,
    );

    const link = screen.getByRole("link", { name: "回答一覧を見る" });
    expect(link).toHaveAttribute(
      "href",
      `/event/${encodeURIComponent(linkId)}/results`,
    );
  });
});
