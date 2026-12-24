import { useEffect, useMemo, useRef, useState } from "react";
import type { ScheduleEvent, ScheduleResponse } from "../../../../../shared/src";
import { AppShell } from "@/app/AppShell";
import { EventNotFoundError, createEventResponseByLinkId, getEventByLinkId, listEventResponsesByLinkId } from "@/api";
import { useGoogleAuth } from "@/features/auth/GoogleAuthContext";
import { LoginPreviewDialog } from "@/features/auth/LoginPreviewDialog";
import { Button } from "@/components/ui/button";
import { CalendarViewport } from "@/features/scheduler/components/calendar/CalendarViewport";
import { PeriodBar } from "@/features/scheduler/components/common/PeriodBar";
import { CandidateSlotPanel } from "@/features/scheduler/components/sidebar/CandidateSlotPanel";
import { useGoogleCalendarEvents } from "@/features/scheduler/hooks/useGoogleCalendarEvents";
import { useInfiniteMonthScroll } from "@/features/scheduler/hooks/useInfiniteMonthScroll";
import { useInfiniteWeekScroll } from "@/features/scheduler/hooks/useInfiniteWeekScroll";
import type { AnswerStatus, CandidateSlot, ViewMode } from "@/features/scheduler/model/types";
import { SAMPLE_EVENTS } from "@/features/scheduler/model/sampleData";
import { formatMonthLabel, formatWeekPeriod, timeLabel } from "@/features/scheduler/utils/date";
import { shiftAnswer } from "@/features/scheduler/utils/slot";
import { usePageTitle } from "@/features/scheduler/hooks/usePageTitle";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { formatResponseDeadline } from "../utils/responseDeadline";
import { EventAnswerTopbar } from "../components/EventAnswerTopbar";
import { ResponseInfoPanel } from "../components/ResponseInfoPanel";

type EventPageProps = {
  linkId: string;
};

type FetchStatus = "loading" | "ready" | "not-found" | "error";

export function EventPage({ linkId }: EventPageProps) {
  const now = useMemo(() => new Date(), []);
  const [status, setStatus] = useState<FetchStatus>("loading");
  const [event, setEvent] = useState<ScheduleEvent | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("week");
  const [responderName, setResponderName] = useState("");
  const [comment, setComment] = useState("");
  const [answerByCandidateId, setAnswerByCandidateId] = useState<Map<string, AnswerStatus>>(new Map());
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [responses, setResponses] = useState<ScheduleResponse[]>([]);
  const [existingResponse, setExistingResponse] = useState<ScheduleResponse | null>(null);
  const [showLoginPreview, setShowLoginPreview] = useState(false);
  const loginPreviewDismissed = useRef(false);
  const filledFromExistingResponse = useRef(false);
  const { isLoggedIn, login, logout, accessToken } = useGoogleAuth();

  useEffect(() => {
    if (!isLoggedIn && !loginPreviewDismissed.current) {
      const dismissed = window.localStorage.getItem("tsunagari-login-preview-dismissed");
      if (dismissed !== "true") {
        setShowLoginPreview(true);
      }
    }
  }, [isLoggedIn]);

  const {
    weekOffsets,
    currentWeekStart,
    weekScrollerRef,
    onWeekScroll,
    jumpToCurrentWeek,
  } = useInfiniteWeekScroll(now);
  const { monthOffsets, currentMonthStart, monthScrollerRef, onMonthScroll, jumpToCurrentMonth } =
    useInfiniteMonthScroll(now);
  const { events: googleEvents, calendars, setCalendars, loading: loadingCalendars } = useGoogleCalendarEvents(
    accessToken,
    isLoggedIn,
    () => {
      void login();
    },
  );

  const selectedCalendarIds = useMemo(
    () => new Set(calendars.filter((c) => c.selected).map((c) => c.id)),
    [calendars],
  );

  const filteredEvents = useMemo(
    () => googleEvents.filter((e) => selectedCalendarIds.has(e.calendarId)),
    [googleEvents, selectedCalendarIds],
  );

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        setStatus("loading");
        setError(null);
        setSubmitError(null);
        setSubmitMessage(null);
        const [eventResult, responsesResult] = await Promise.all([
          getEventByLinkId(linkId),
          listEventResponsesByLinkId(linkId),
        ]);
        if (!active) {
          return;
        }
        setEvent(eventResult.event);
        setResponses(responsesResult.responses);

        const params = new URLSearchParams(window.location.search);
        const initialResponder = params.get("responder") ?? "";
        setResponderName(initialResponder);

        if (initialResponder.trim()) {
          const found = responsesResult.responses.find(
            (r) => r.responderName === initialResponder.trim()
          );
          if (found) {
            filledFromExistingResponse.current = true;
            setExistingResponse(found);
            setComment(found.comment ?? "");
            const map = new Map<string, AnswerStatus>();
            for (const answer of found.answers) {
              map.set(answer.candidateId, answer.status);
            }
            setAnswerByCandidateId(map);
          } else {
            filledFromExistingResponse.current = false;
            setExistingResponse(null);
            setComment("");
            setAnswerByCandidateId(new Map());
          }
        } else {
          filledFromExistingResponse.current = false;
          setExistingResponse(null);
          setComment("");
          setAnswerByCandidateId(new Map());
        }

        setStatus("ready");
      } catch (err) {
        if (!active) {
          return;
        }
        if (err instanceof EventNotFoundError) {
          setStatus("not-found");
          return;
        }
        setStatus("error");
        setError(err instanceof Error ? err.message : "読み込みに失敗しました。");
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [linkId]);

  const candidateSlots = useMemo<CandidateSlot[]>(() => {
    if (!event) {
      return [];
    }
    return event.candidates.map((candidate) => ({
      id: candidate.id,
      start: new Date(candidate.start),
      end: new Date(candidate.end),
      answer: answerByCandidateId.get(candidate.id),
    }));
  }, [answerByCandidateId, event]);

  const slotByKey = useMemo(() => {
    const map = new Map<string, CandidateSlot>();
    for (const slot of candidateSlots) {
      map.set(slot.id, slot);
    }
    return map;
  }, [candidateSlots]);

  const slotSummaryLabel = (slot: CandidateSlot) => {
    const day = `${slot.start.getMonth() + 1}/${slot.start.getDate()}`;
    return (
      <span className="tsu-slot-summary-two-line">
        <span>{day}</span>
        <span className="tsu-slot-time-range-inline">
          <span>{timeLabel(slot.start)}</span>
          <span>-</span>
          <span>{timeLabel(slot.end)}</span>
        </span>
      </span>
    );
  };

  const setAnswer = (slotId: string, next: AnswerStatus) => {
    setAnswerByCandidateId((prev) => {
      const map = new Map(prev);
      map.set(slotId, next);
      return map;
    });
  };

  const onCycleAnswer = (slotId: string) => {
    setAnswerByCandidateId((prev) => {
      const map = new Map(prev);
      map.set(slotId, shiftAnswer(map.get(slotId)));
      return map;
    });
  };

  useEffect(() => {
    if (!event || responses.length === 0) {
      return;
    }
    const trimmedName = responderName.trim();
    if (!trimmedName) {
      if (filledFromExistingResponse.current) {
        setComment("");
        setAnswerByCandidateId(new Map());
        filledFromExistingResponse.current = false;
      }
      setExistingResponse(null);
      return;
    }
    const found = responses.find((r) => r.responderName === trimmedName);
    if (found) {
      filledFromExistingResponse.current = true;
      setExistingResponse(found);
      setComment(found.comment ?? "");
      const map = new Map<string, AnswerStatus>();
      for (const answer of found.answers) {
        map.set(answer.candidateId, answer.status);
      }
      setAnswerByCandidateId(map);
    } else if (filledFromExistingResponse.current) {
      filledFromExistingResponse.current = false;
      setComment("");
      setAnswerByCandidateId(new Map());
      setExistingResponse(null);
    } else {
      setExistingResponse(null);
    }
  }, [responderName, responses, event]);

  const hasAnsweredAll = event ? event.candidates.every((candidate) => answerByCandidateId.has(candidate.id)) : false;
  const responseDeadlineLabel = formatResponseDeadline(event?.responseDeadline);
  const activeGoogleEvents = isLoggedIn ? filteredEvents : [];

  usePageTitle(event?.title);

  const onAutoFillByGoogleCalendar = () => {
    setSubmitError(null);
    setSubmitMessage(null);
    if (!event) {
      return;
    }
    if (!isLoggedIn) {
      setSubmitError("Googleでログインすると自動判定できます。");
      return;
    }

    const next = new Map<string, AnswerStatus>();
    for (const candidate of event.candidates) {
      const candidateStart = new Date(candidate.start).getTime();
      const candidateEnd = new Date(candidate.end).getTime();
      const hasOverlap = activeGoogleEvents.some((googleEvent) => {
        const googleStart = googleEvent.start.getTime();
        const googleEnd = googleEvent.end.getTime();
        return candidateStart < googleEnd && googleStart < candidateEnd;
      });
      next.set(candidate.id, hasOverlap ? "ng" : "ok");
    }
    setAnswerByCandidateId(next);
    setSubmitMessage("Googleカレンダーとの重なりで自動判定しました。");
  };

  const onSubmitResponse = async () => {
    setSubmitError(null);
    setSubmitMessage(null);
    if (!responderName.trim()) {
      setSubmitError("名前を入力してください。");
      return;
    }
    if (!event || !hasAnsweredAll) {
      setSubmitError("すべての候補に回答してください。");
      return;
    }

    try {
      setSubmitting(true);
      await createEventResponseByLinkId(linkId, {
        responderName: responderName.trim(),
        comment: comment.trim() ? comment.trim() : undefined,
        answers: event.candidates.map((candidate) => ({
          candidateId: candidate.id,
          status: answerByCandidateId.get(candidate.id) ?? "ok",
        })),
      });
      setSubmitMessage("回答を送信しました。");
      window.location.assign(`/event/${encodeURIComponent(linkId)}/results`);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "回答の送信に失敗しました。");
    } finally {
      setSubmitting(false);
    }
  };

  if (status === "not-found") {
    return <NotFoundPage />;
  }

  if (status === "loading") {
    return (
      <main className="min-h-[70svh] flex items-center justify-center px-6 text-sm text-muted-foreground">
        読み込み中...
      </main>
    );
  }

  if (status === "error" || !event) {
    return (
      <main className="min-h-[70svh] flex flex-col items-center justify-center gap-3 px-6 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">読み込みに失敗しました</h1>
        <p className="text-sm text-muted-foreground">{error ?? "時間をおいて再度お試しください。"}</p>
      </main>
    );
  }

  return (
    <>
      {showLoginPreview && (
        <LoginPreviewDialog
          onClose={() => {
            window.localStorage.setItem("tsunagari-login-preview-dismissed", "true");
            loginPreviewDismissed.current = true;
            setShowLoginPreview(false);
          }}
          onLogin={() => {
            window.localStorage.setItem("tsunagari-login-preview-dismissed", "true");
            loginPreviewDismissed.current = true;
            setShowLoginPreview(false);
            void login();
          }}
        />
      )}
      <AppShell
      topbar={
        <EventAnswerTopbar
          isLoggedIn={isLoggedIn}
          onToggleLogin={() => {
            if (isLoggedIn) {
              logout();
              return;
            }
            void login();
          }}
          onViewModeChange={setViewMode}
          viewMode={viewMode}
        />
      }
      body={
        <section className="tsu-body tsu-body-response">
          <div className="tsu-calendar-area">
            <PeriodBar
              calendars={calendars}
              hint={
                viewMode === "week"
                  ? "左右スクロールで週を移動"
                  : "上下スクロールで月を移動"
              }
              label={viewMode === "week" ? formatWeekPeriod(currentWeekStart) : formatMonthLabel(currentMonthStart)}
              loadingCalendars={loadingCalendars}
              onJumpToToday={viewMode === "week" ? jumpToCurrentWeek : jumpToCurrentMonth}
              onToggleCalendar={(id) => {
                setCalendars((prev) =>
                  prev.map((c) => (c.id === id ? { ...c, selected: !c.selected } : c)),
                );
              }}
            />
            <div className="tsu-calendar-viewport">
              <CalendarViewport
                candidateSlots={candidateSlots}
                getSlotAnswer={(slot) => answerByCandidateId.get(slot.id)}
                googleEvents={isLoggedIn ? filteredEvents : SAMPLE_EVENTS}
                isLoggedIn={isLoggedIn}
                monthOffsets={monthOffsets}
                monthScrollerRef={monthScrollerRef}
                now={now}
                onCandidateSlotClickById={onCycleAnswer}
                onMonthDayClick={() => {}}
                onMonthScroll={onMonthScroll}
                onMoveCandidateSlot={() => {}}
                onRemoveCandidateSlot={() => {}}
                onShiftCandidateSlotByMinutes={() => {}}
                onSelectSlotAnswer={setAnswer}
                onWeekCellClick={() => {}}
                onWeekScroll={onWeekScroll}
                screenMode="answer"
                slotByKey={slotByKey}
                viewMode={viewMode}
                weekOffsets={weekOffsets}
                weekScrollerRef={weekScrollerRef}
              />
            </div>
          </div>
          <aside className="tsu-side tsu-side-response">
            <ResponseInfoPanel
              comment={comment}
              description={event.description}
              onCommentChange={setComment}
              onResponderNameChange={setResponderName}
              organizerName={event.organizerName}
              responseDeadlineLabel={responseDeadlineLabel}
              responderName={responderName}
              title={event.title}
            />
            <CandidateSlotPanel
              candidateSlots={candidateSlots}
              className="tsu-candidate-scroll-panel"
              getSlotAnswer={(slot) => answerByCandidateId.get(slot.id)}
              onSelectSlotAnswer={setAnswer}
              onSlotClick={(slot) => onCycleAnswer(slot.id)}
              screenMode="answer"
              slotSummaryLabel={slotSummaryLabel}
            />
            <section className="tsu-panel tsu-response-submit-panel">
              <div className="tsu-create-result" role={submitError ? "alert" : "status"}>
                {submitError && <span className="error">{submitError}</span>}
                {!submitError && submitMessage && <span>{submitMessage}</span>}
              </div>
              <Button
                onClick={onAutoFillByGoogleCalendar}
                type="button"
                variant="outline"
              >
                Google予定で自動判定<br/>（重複なし=○ / 重複あり=×）
              </Button>
              <Button
                className="tsu-submit-primary"
                disabled={submitting}
                onClick={() => void onSubmitResponse()}
                type="button"
                variant="ghost"
              >
                {submitting ? "送信中..." : existingResponse ? "回答を更新" : "回答を送信"}
              </Button>
            </section>
          </aside>
        </section>
      }
    />
    </>
  );
}
