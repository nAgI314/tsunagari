// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { SchedulerPage } from "./SchedulerPage";
import { createEvent } from "@/api";

vi.mock("@/api", () => ({
  createEvent: vi.fn(),
}));

vi.mock("@/features/auth/GoogleAuthContext", () => ({
  useGoogleAuth: () => ({
    isLoggedIn: false,
    isReady: true,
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

vi.mock("@/features/scheduler/hooks/useSchedulerState", () => ({
  useSchedulerState: () => ({
    viewMode: "week",
    screenMode: "create",
    slotDurationMinutes: 60,
    candidateSlots: [
      { id: "slot-1", start: new Date(2026, 3, 20, 10, 0), end: new Date(2026, 3, 20, 10, 30) },
    ],
    slotByKey: new Map(),
    setViewMode: vi.fn(),
    setScreenMode: vi.fn(),
    setSlotDurationMinutes: vi.fn(),
    onWeekCellClick: vi.fn(),
    onMonthDayClick: vi.fn(),
    onCandidateSlotClick: vi.fn(),
    onCandidateSlotClickById: vi.fn(),
    removeCandidateSlot: vi.fn(),
    moveCandidateSlot: vi.fn(),
    shiftCandidateSlotByMinutes: vi.fn(),
    slotSummaryLabel: vi.fn(() => ""),
  }),
}));

vi.mock("@/app/AppShell", () => ({
  AppShell: ({
    topbar,
    body,
    footer,
  }: {
    topbar: ReactNode;
    body: ReactNode;
    footer?: ReactNode;
  }) => (
    <div>
      {topbar}
      {body}
      {footer}
    </div>
  ),
}));

vi.mock("@/features/scheduler/components/calendar/CalendarViewport", () => ({
  CalendarViewport: () => null,
}));

vi.mock("@/features/scheduler/components/common/PeriodBar", () => ({
  PeriodBar: () => null,
}));

vi.mock("@/features/scheduler/components/topbar/SchedulerTopbar", () => ({
  SchedulerTopbar: () => null,
}));

vi.mock("@/features/auth/LoginPreviewDialog", () => ({
  LoginPreviewDialog: () => null,
}));

const createEventMock = vi.mocked(createEvent);

const CREATED_EVENT = {
  id: "event-1",
  linkId: "link-123",
  title: "テスト会議",
  organizerName: "Kenta",
  candidates: [],
  createdAt: "2026-04-01T00:00:00.000Z",
};

function fillRequiredFields() {
  fireEvent.change(screen.getByPlaceholderText("イベントのタイトルを入力してください"), {
    target: { value: "テスト会議" },
  });
  fireEvent.change(screen.getByPlaceholderText("主催者名を入力してください"), {
    target: { value: "Kenta" },
  });
}

describe("SchedulerPage response deadline", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  test("sends the deadline as an ISO string when filled", async () => {
    createEventMock.mockResolvedValue({ event: CREATED_EVENT });

    render(<SchedulerPage />);

    fillRequiredFields();
    fireEvent.change(screen.getByLabelText("回答期限（任意）"), {
      target: { value: "2026-01-05T23:59" },
    });

    fireEvent.click(screen.getByRole("button", { name: "日程調整リンクを作成" }));

    await waitFor(() => expect(createEventMock).toHaveBeenCalled());
    expect(createEventMock).toHaveBeenCalledWith(
      expect.objectContaining({
        responseDeadline: new Date("2026-01-05T23:59").toISOString(),
      }),
    );
  });

  test("omits the deadline when the field is left empty", async () => {
    createEventMock.mockResolvedValue({ event: CREATED_EVENT });

    render(<SchedulerPage />);

    fillRequiredFields();

    fireEvent.click(screen.getByRole("button", { name: "日程調整リンクを作成" }));

    await waitFor(() => expect(createEventMock).toHaveBeenCalled());
    expect(createEventMock.mock.calls[0]?.[0].responseDeadline).toBeUndefined();
  });

  test("stops with a message when only part of the deadline is entered", () => {
    render(<SchedulerPage />);

    fillRequiredFields();
    // ブラウザでは入力途中のとき value が空のまま badInput になる（jsdom では再現されない）
    Object.defineProperty(screen.getByLabelText("回答期限（任意）"), "validity", {
      value: { badInput: true },
    });

    fireEvent.click(screen.getByRole("button", { name: "日程調整リンクを作成" }));

    expect(screen.getByRole("alert")).toHaveTextContent("回答期限は日付と時刻の両方を入力してください。");
    expect(createEventMock).not.toHaveBeenCalled();
  });
});
