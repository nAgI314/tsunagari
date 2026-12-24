// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { GoogleAuthProvider } from "@/features/auth/GoogleAuthContext";
import { SchedulerPage } from "./SchedulerPage";

vi.mock("@/api", () => ({
  createEvent: vi.fn(),
  getMe: vi.fn().mockResolvedValue(null),
  logoutAuth: vi.fn().mockResolvedValue(undefined),
  verifyAuth: vi.fn().mockResolvedValue({ user: { id: "1", googleId: "g", email: "a@example.com", name: null } }),
}));

// カレンダー本体は描画が重く、このテストの対象でもないので省く
vi.mock("../components/calendar/CalendarViewport", () => ({
  CalendarViewport: () => null,
}));

function renderPage() {
  return render(
    <GoogleAuthProvider>
      <SchedulerPage />
    </GoogleAuthProvider>,
  );
}

describe("SchedulerPage", () => {
  beforeAll(() => {
    if (!window.matchMedia) {
      window.matchMedia = ((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      })) as typeof window.matchMedia;
    }
    if (typeof globalThis.requestAnimationFrame !== "function") {
      globalThis.requestAnimationFrame = ((callback: FrameRequestCallback) =>
        window.setTimeout(callback, 0)) as typeof requestAnimationFrame;
    }
    if (typeof globalThis.cancelAnimationFrame !== "function") {
      globalThis.cancelAnimationFrame = ((id: number) =>
        window.clearTimeout(id)) as typeof cancelAnimationFrame;
    }
  });

  beforeEach(() => {
    window.localStorage.setItem("tsunagari-login-preview-dismissed", "true");
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  test("renders numbered section headings in order", () => {
    renderPage();

    const eventInfoHeading = screen.getByRole("heading", { name: "1. イベント情報" });
    const slotsHeading = screen.getByRole("heading", { name: "2. 候補日時" });

    expect(eventInfoHeading).toBeInTheDocument();
    expect(slotsHeading).toBeInTheDocument();
    expect(
      eventInfoHeading.compareDocumentPosition(slotsHeading) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  test("reflects typed title input", async () => {
    const user = userEvent.setup();
    renderPage();

    const titleInput = screen.getByLabelText("タイトル");
    await user.type(titleInput, "プロジェクト会議");

    expect(titleInput).toHaveValue("プロジェクト会議");
  });

  test("changes slot duration via picker", async () => {
    const user = userEvent.setup();
    renderPage();

    const trigger = screen.getByRole("button", { name: "候補の長さ" });
    expect(trigger).toHaveTextContent("60分");

    await user.click(trigger);
    await user.click(screen.getByText("30分"));

    expect(screen.getByRole("button", { name: "候補の長さ" })).toHaveTextContent("30分");
  });
});
