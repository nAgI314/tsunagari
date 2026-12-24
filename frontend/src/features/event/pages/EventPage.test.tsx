// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import type { ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import type { ScheduleEvent, ScheduleResponse } from "../../../../../shared/src";
import { EventPage } from "./EventPage";
import { getEventByLinkId, listEventResponsesByLinkId } from "@/api";

vi.mock("@/api", () => ({
  EventNotFoundError: class EventNotFoundError extends Error {},
  getEventByLinkId: vi.fn(),
  listEventResponsesByLinkId: vi.fn(),
  createEventResponseByLinkId: vi.fn(),
}));

vi.mock("@/features/auth/GoogleAuthContext", () => ({
  useGoogleAuth: () => ({
    isLoggedIn: false,
    login: vi.fn(),
    logout: vi.fn(),
    accessToken: null,
  }),
}));

vi.mock("@/features/scheduler/hooks/useGoogleCalendarEvents", () => ({
  useGoogleCalendarEvents: () => ({
    events: [],
    calendars: [],
    setCalendars: vi.fn(),
    loading: false,
  }),
}));

vi.mock("@/features/scheduler/hooks/useInfiniteWeekScroll", () => ({
  useInfiniteWeekScroll: () => ({
    weekOffsets: [0],
    currentWeekStart: new Date(),
    weekScrollerRef: { current: null },
    onWeekScroll: vi.fn(),
    jumpToCurrentWeek: vi.fn(),
  }),
}));

vi.mock("@/features/scheduler/hooks/useInfiniteMonthScroll", () => ({
  useInfiniteMonthScroll: () => ({
    monthOffsets: [0],
    currentMonthStart: new Date(),
    monthScrollerRef: { current: null },
    onMonthScroll: vi.fn(),
    jumpToCurrentMonth: vi.fn(),
  }),
}));

vi.mock("@/features/scheduler/hooks/usePageTitle", () => ({
  usePageTitle: () => {},
}));

vi.mock("@/app/AppShell", () => ({
  AppShell: ({ topbar, body }: { topbar: ReactNode; body: ReactNode }) => (
    <div>
      {topbar}
      {body}
    </div>
  ),
}));

vi.mock("@/features/scheduler/components/calendar/CalendarViewport", () => ({
  CalendarViewport: () => null,
}));

vi.mock("@/features/scheduler/components/common/PeriodBar", () => ({
  PeriodBar: () => null,
}));

vi.mock("@/features/event/components/EventAnswerTopbar", () => ({
  EventAnswerTopbar: () => null,
}));

vi.mock("@/features/auth/LoginPreviewDialog", () => ({
  LoginPreviewDialog: () => null,
}));

vi.mock("@/pages/NotFoundPage", () => ({
  NotFoundPage: () => null,
}));

const EVENT: ScheduleEvent = {
  id: "event-1",
  linkId: "link-123",
  title: "打ち合わせ",
  organizerName: "Kenta",
  candidates: [
    { id: "cand-1", start: "2026-04-20T10:00:00.000Z", end: "2026-04-20T10:30:00.000Z" },
    { id: "cand-2", start: "2026-04-20T11:00:00.000Z", end: "2026-04-20T11:30:00.000Z" },
  ],
  createdAt: "2026-04-01T00:00:00.000Z",
};

const ALICE_RESPONSE: ScheduleResponse = {
  id: "resp-1",
  scheduleId: "event-1",
  responderName: "Alice",
  comment: "こんにちは",
  answers: [
    { candidateId: "cand-1", status: "ok" },
    { candidateId: "cand-2", status: "maybe" },
  ],
  createdAt: "2026-04-02T00:00:00.000Z",
};

function hasActiveAnswer(status: "参加可" | "未定" | "参加不可"): boolean {
  const buttons = screen.getAllByRole("button", { name: status });
  return buttons.some((button) => button.className.includes("active"));
}

describe("EventPage", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    window.history.replaceState({}, "", "/");
  });

  test("switching from an existing responder to a new name clears the loaded comment and answers", async () => {
    window.history.pushState({}, "", "/?responder=Alice");
    vi.mocked(getEventByLinkId).mockResolvedValue({ event: EVENT });
    vi.mocked(listEventResponsesByLinkId).mockResolvedValue({ responses: [ALICE_RESPONSE] });

    render(<EventPage linkId="link-123" />);

    await screen.findByDisplayValue("Alice");
    expect((screen.getByPlaceholderText("コメント（任意）") as HTMLTextAreaElement).value).toBe(
      "こんにちは",
    );
    expect(hasActiveAnswer("参加可")).toBe(true);
    expect(hasActiveAnswer("未定")).toBe(true);

    const nameInput = screen.getByPlaceholderText("あなたの名前") as HTMLInputElement;
    await userEvent.clear(nameInput);
    await userEvent.type(nameInput, "Bob");

    expect((screen.getByPlaceholderText("コメント（任意）") as HTMLTextAreaElement).value).toBe("");
    expect(hasActiveAnswer("参加可")).toBe(false);
    expect(hasActiveAnswer("未定")).toBe(false);
    expect(hasActiveAnswer("参加不可")).toBe(false);
  });

  test("answers picked before typing a new name are kept", async () => {
    window.history.pushState({}, "", "/");
    vi.mocked(getEventByLinkId).mockResolvedValue({ event: EVENT });
    vi.mocked(listEventResponsesByLinkId).mockResolvedValue({ responses: [ALICE_RESPONSE] });

    render(<EventPage linkId="link-123" />);

    const nameInput = (await screen.findByPlaceholderText("あなたの名前")) as HTMLInputElement;
    expect(nameInput.value).toBe("");

    const okButtons = screen.getAllByRole("button", { name: "参加可" });
    expect(okButtons).toHaveLength(2);
    await userEvent.click(okButtons[0]!);
    expect(hasActiveAnswer("参加可")).toBe(true);

    await userEvent.type(nameInput, "Bob");
    expect(nameInput.value).toBe("Bob");
    expect(hasActiveAnswer("参加可")).toBe(true);
  });

  test("shows a formatted response deadline when one is set", async () => {
    window.history.pushState({}, "", "/");
    vi.mocked(getEventByLinkId).mockResolvedValue({
      event: {
        ...EVENT,
        responseDeadline: new Date(2026, 0, 5, 23, 59, 0, 0).toISOString(),
      },
    });
    vi.mocked(listEventResponsesByLinkId).mockResolvedValue({ responses: [] });

    render(<EventPage linkId="link-123" />);

    expect(await screen.findByText("回答期限: 2026/1/5(月) 23:59")).toBeInTheDocument();
  });

  test("shows 未設定 when no response deadline is set", async () => {
    window.history.pushState({}, "", "/");
    vi.mocked(getEventByLinkId).mockResolvedValue({ event: EVENT });
    vi.mocked(listEventResponsesByLinkId).mockResolvedValue({ responses: [] });

    render(<EventPage linkId="link-123" />);

    expect(await screen.findByText("回答期限: 未設定")).toBeInTheDocument();
  });
});
