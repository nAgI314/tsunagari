import { useEffect, useRef, useState } from "react";
import type {
  DragEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from "react";
import { HOUR_HEIGHT, HOURS, START_HOUR, WEEKDAY_SHORT } from "../../model/constants";
import type { AnswerStatus, CandidateSlot, GoogleEvent, ScreenMode } from "../../model/types";
import { addDays, dateKey, sameDay, timeLabel } from "../../utils/date";
import { resizeSlotByPx } from "../../utils/slotResize";
import type { ResizeEdge } from "../../utils/slotResize";
import { slotRangeByPx } from "../../utils/slotRange";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AnswerChoiceButtons } from "../common/AnswerChoiceButtons";
import { GoogleEventLayer } from "./GoogleEventLayer";

let transparentDragCanvas: HTMLCanvasElement | null = null;
function getTransparentDragCanvas(): HTMLCanvasElement {
  if (transparentDragCanvas) {
    return transparentDragCanvas;
  }
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext("2d");
  ctx?.clearRect(0, 0, 1, 1);
  transparentDragCanvas = canvas;
  return canvas;
}

type Props = {
  weekStart: Date;
  now: Date;
  screenMode: ScreenMode;
  isLoggedIn: boolean;
  slotByKey: Map<string, CandidateSlot>;
  googleEvents: GoogleEvent[];
  onWeekCellClick: (day: Date, hour: number, minute: number) => void;
  onCandidateSlotClickById: (slotId: string) => void;
  onRemoveCandidateSlot: (slotId: string) => void;
  onMoveCandidateSlot: (slotId: string, day: Date, hour: number, minute: number) => void;
  onShiftCandidateSlotByMinutes: (slotId: string, diffMinutes: number) => void;
  onResizeCandidateSlot?: (slotId: string, start: Date, end: Date) => void;
  onWeekRangeCreate?: (start: Date, end: Date) => void;
  getSlotAnswer?: (slot: CandidateSlot) => AnswerStatus | undefined;
  onSelectSlotAnswer?: (slotId: string, status: AnswerStatus) => void;
};

function slotStatusLabel(answer: AnswerStatus | undefined): string {
  if (answer === "ng") {
    return "NG";
  }
  if (answer === "maybe") {
    return "未定";
  }
  if (answer === "ok") {
    return "OK";
  }
  return "未回答";
}

function slotStatusClass(
  answer: AnswerStatus | undefined,
  screenMode: ScreenMode,
): "ok" | "maybe" | "ng" | "pending" {
  if (answer === "ng") {
    return "ng";
  }
  if (answer === "maybe") {
    return "maybe";
  }
  if (answer === "ok") {
    return "ok";
  }
  if (screenMode === "answer") {
    return "pending";
  }
  return "ok";
}

function toTopPx(base: Date, target: Date): number {
  const diffMinutes = (target.getTime() - base.getTime()) / (1000 * 60);
  return (diffMinutes / 60) * HOUR_HEIGHT;
}

function toHeightPx(start: Date, end: Date): number {
  const durationMinutes = (end.getTime() - start.getTime()) / (1000 * 60);
  return Math.max(16, (durationMinutes / 60) * HOUR_HEIGHT - 7);
}

function minuteFromClick(event: ReactMouseEvent<HTMLButtonElement>): number {
  const offsetY = event.nativeEvent.offsetY;
  const raw = Math.floor((offsetY / HOUR_HEIGHT) * 12) * 5;
  return Math.max(0, Math.min(55, raw));
}

// カレンダーが途中でスクロールしてもずれないよう、画面ではなく日の列を基準にした位置を使う
function offsetYInDayColumn<T extends HTMLElement>(event: ReactPointerEvent<T>): number {
  const column = event.currentTarget.closest(".tsu-day-col");
  return event.clientY - (column?.getBoundingClientRect().top ?? 0);
}

const DRAG_THRESHOLD_PX = 5;

export function WeekBoard({
  weekStart,
  now,
  screenMode,
  isLoggedIn,
  slotByKey,
  googleEvents,
  onWeekCellClick,
  onCandidateSlotClickById,
  onRemoveCandidateSlot,
  onMoveCandidateSlot,
  onShiftCandidateSlotByMinutes,
  onResizeCandidateSlot,
  onWeekRangeCreate,
  getSlotAnswer,
  onSelectSlotAnswer,
}: Props) {
  const days = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
  const [draggingSlotId, setDraggingSlotId] = useState<string | null>(null);
  const [dragGrabOffsetPx, setDragGrabOffsetPx] = useState(0);
  const [dragPreview, setDragPreview] = useState<{
    dayKey: string;
    top: number;
    height: number;
    start: Date;
    end: Date;
  } | null>(null);
  const [resizeDrag, setResizeDrag] = useState<{
    slotId: string;
    edge: ResizeEdge;
    pointerId: number;
    startOffsetY: number;
    originalStart: Date;
    originalEnd: Date;
    previewStart: Date;
    previewEnd: Date;
  } | null>(null);
  const [rangeDrag, setRangeDrag] = useState<{
    pointerId: number;
    day: Date;
    dayKey: string;
    startOffsetY: number;
    moved: boolean;
    previewStart: Date;
    previewEnd: Date;
  } | null>(null);
  const suppressNextClickRef = useRef(false);

  const draggedSlot = draggingSlotId
    ? Array.from(slotByKey.values()).find((slot) => slot.id === draggingSlotId) ?? null
    : null;
  const draggedDurationMinutes = draggedSlot
    ? (draggedSlot.end.getTime() - draggedSlot.start.getTime()) / (1000 * 60)
    : 0;
  const draggedHeightPx = draggedSlot ? toHeightPx(draggedSlot.start, draggedSlot.end) : 0;

  useEffect(() => {
    if (screenMode !== "answer" || !onSelectSlotAnswer) {
      return;
    }

    const maybeClosePopup = (target: EventTarget | null) => {
      const element = target as HTMLElement | null;
      if (!element) {
        return;
      }

      if (element.closest(".tsu-candidate-slot")) {
        return;
      }

      const active = document.activeElement;
      if (active instanceof HTMLElement && active.closest(".tsu-candidate-slot")) {
        active.blur();
      }
    };

    const onMouseDown = (event: globalThis.MouseEvent) => {
      maybeClosePopup(event.target);
    };

    const onTouchStart = (event: globalThis.TouchEvent) => {
      maybeClosePopup(event.target);
    };

    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("touchstart", onTouchStart, { passive: true });
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("touchstart", onTouchStart);
    };
  }, [onSelectSlotAnswer, screenMode]);

  useEffect(() => {
    if (!rangeDrag) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        // 取り消した後も離した時の click で2件目が作られないように抑止する
        suppressNextClickRef.current = true;
        setRangeDrag(null);
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [rangeDrag]);

  const getDropPosition = (clientY: number, columnTop: number) => {
    const offsetFromTop = clientY - columnTop - dragGrabOffsetPx;
    const maxY = HOURS * HOUR_HEIGHT - draggedHeightPx;
    const clampedY = Math.max(0, Math.min(maxY, offsetFromTop));
    const totalMinutes = (clampedY / HOUR_HEIGHT) * 60;
    const snappedMinutes = Math.floor(totalMinutes / 5) * 5;
    const snappedTop = (snappedMinutes / 60) * HOUR_HEIGHT;
    const hour = START_HOUR + Math.floor(snappedMinutes / 60);
    const minute = snappedMinutes % 60;
    return { hour, minute, top: snappedTop };
  };

  const buildDragPreviewRange = (day: Date, hour: number, minute: number) => {
    const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute, 0, 0);
    const end = new Date(start.getTime() + draggedDurationMinutes * 60 * 1000);
    return { start, end };
  };

  const onDayDrop = (event: DragEvent<HTMLDivElement>, day: Date) => {
    if (!draggingSlotId || screenMode !== "create") {
      return;
    }

    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    const { hour, minute } = getDropPosition(event.clientY, rect.top);
    onMoveCandidateSlot(draggingSlotId, day, hour, minute);
    setDraggingSlotId(null);
    setDragGrabOffsetPx(0);
    setDragPreview(null);
  };

  const onResizeHandlePointerDown = (
    event: ReactPointerEvent<HTMLDivElement>,
    slot: CandidateSlot,
    edge: ResizeEdge,
  ) => {
    const isResizingExistingSlot = Array.from(slotByKey.values()).some(
      (item) => item.id === resizeDrag?.slotId,
    );
    if (screenMode !== "create" || isResizingExistingSlot) {
      return;
    }
    if (event.button !== 0) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    setResizeDrag({
      slotId: slot.id,
      edge,
      pointerId: event.pointerId,
      startOffsetY: offsetYInDayColumn(event),
      originalStart: slot.start,
      originalEnd: slot.end,
      previewStart: slot.start,
      previewEnd: slot.end,
    });
  };

  const resizedRange = (
    event: ReactPointerEvent<HTMLDivElement>,
    drag: { originalStart: Date; originalEnd: Date; edge: ResizeEdge; startOffsetY: number },
  ) =>
    resizeSlotByPx(
      drag.originalStart,
      drag.originalEnd,
      drag.edge,
      offsetYInDayColumn(event) - drag.startOffsetY,
    );

  const onResizeHandlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!resizeDrag || resizeDrag.pointerId !== event.pointerId) {
      return;
    }
    const { start, end } = resizedRange(event, resizeDrag);
    setResizeDrag({ ...resizeDrag, previewStart: start, previewEnd: end });
  };

  const onResizeHandlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!resizeDrag || resizeDrag.pointerId !== event.pointerId) {
      return;
    }
    const { start, end } = resizedRange(event, resizeDrag);
    onResizeCandidateSlot?.(resizeDrag.slotId, start, end);
    setResizeDrag(null);
  };

  const onResizeHandlePointerCancel = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (resizeDrag?.pointerId === event.pointerId) {
      setResizeDrag(null);
    }
  };

  const onHourCellPointerDown = (event: ReactPointerEvent<HTMLButtonElement>, day: Date) => {
    // 新しい操作を開始したら、直前のドラッグが残したクリック抑止を解除する
    suppressNextClickRef.current = false;

    if (screenMode !== "create" || rangeDrag) {
      return;
    }
    if (event.button !== 0) {
      return;
    }
    // タッチは縦スクロールを優先し、ドラッグ作成はしない（タップでの作成は今まで通り）
    if (event.pointerType === "touch") {
      return;
    }

    const startOffsetY = offsetYInDayColumn(event);
    const { start, end } = slotRangeByPx(day, startOffsetY, startOffsetY);

    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setRangeDrag({
      pointerId: event.pointerId,
      day,
      dayKey: dateKey(day),
      startOffsetY,
      moved: false,
      previewStart: start,
      previewEnd: end,
    });
  };

  const onHourCellPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!rangeDrag || rangeDrag.pointerId !== event.pointerId) {
      return;
    }

    const endOffsetY = offsetYInDayColumn(event);
    if (Math.abs(endOffsetY - rangeDrag.startOffsetY) < DRAG_THRESHOLD_PX) {
      return;
    }

    suppressNextClickRef.current = true;
    const { start, end } = slotRangeByPx(rangeDrag.day, rangeDrag.startOffsetY, endOffsetY);
    setRangeDrag({ ...rangeDrag, moved: true, previewStart: start, previewEnd: end });
  };

  const onHourCellPointerUp = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!rangeDrag || rangeDrag.pointerId !== event.pointerId) {
      return;
    }

    if (suppressNextClickRef.current) {
      const endOffsetY = offsetYInDayColumn(event);
      const { start, end } = slotRangeByPx(rangeDrag.day, rangeDrag.startOffsetY, endOffsetY);
      onWeekRangeCreate?.(start, end);
    }
    setRangeDrag(null);
  };

  const onHourCellPointerCancel = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (rangeDrag?.pointerId === event.pointerId) {
      setRangeDrag(null);
    }
  };

  const onHourCellClick = (
    event: ReactMouseEvent<HTMLButtonElement>,
    day: Date,
    hour: number,
  ) => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    onWeekCellClick(day, hour, minuteFromClick(event));
  };

  return (
    <section className="tsu-week-board">
      <div className="tsu-week-head">
        {days.map((day) => (
          <div className="tsu-day-head" key={dateKey(day)}>
            <span>{WEEKDAY_SHORT[day.getDay()]}</span>
            <strong className={sameDay(day, now) ? "today" : ""}>{day.getDate()}</strong>
          </div>
        ))}
      </div>
      <div className="tsu-week-grid">
        {days.map((day) => {
          const dayStart = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, 0, 0, 0);
          const dayEnd = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1, 0, 0, 0, 0);
          const dayEvents = googleEvents.filter(
            (event) => event.start.getTime() < dayEnd.getTime() && event.end.getTime() > dayStart.getTime(),
          );
          const daySlots = slotByKey
            ? Array.from(slotByKey.values()).filter((slot) => sameDay(slot.start, day))
            : [];
          const dayBase = new Date(
            day.getFullYear(),
            day.getMonth(),
            day.getDate(),
            START_HOUR,
            0,
            0,
            0,
          );

          return (
            <div
              className="tsu-day-col"
              key={dateKey(day)}
              onDragOver={(event) => {
                if (screenMode !== "create") {
                  return;
                }
                event.preventDefault();
                if (!draggingSlotId || !draggedSlot) {
                  return;
                }
                const { hour, minute, top } = getDropPosition(
                  event.clientY,
                  event.currentTarget.getBoundingClientRect().top,
                );
                const { start, end } = buildDragPreviewRange(day, hour, minute);
                setDragPreview({
                  dayKey: dateKey(day),
                  top,
                  height: draggedHeightPx,
                  start,
                  end,
                });
              }}
              onDrop={(event) => onDayDrop(event, day)}
            >
              {Array.from({ length: HOURS }, (_, hourOffset) => {
                const hour = START_HOUR + hourOffset;
                return (
                  <button
                    key={`${dateKey(day)}-${hour}`}
                    className="tsu-hour-cell"
                    onMouseDown={(event) => event.preventDefault()}
                    onPointerDown={(event) => onHourCellPointerDown(event, day)}
                    onPointerMove={onHourCellPointerMove}
                    onPointerUp={onHourCellPointerUp}
                    onPointerCancel={onHourCellPointerCancel}
                    onClick={(event) => onHourCellClick(event, day, hour)}
                    tabIndex={-1}
                    type="button"
                  />
                );
              })}
              <div className="tsu-hour-tail" />
              <div className="tsu-slot-layer" aria-hidden>
                {dragPreview?.dayKey === dateKey(day) && (
                  <div
                    className="tsu-drag-preview"
                    style={{
                      top: dragPreview.top,
                      height: dragPreview.height,
                    }}
                  >
                    <span className="tsu-drag-preview-time">{`${timeLabel(dragPreview.start)} - ${timeLabel(
                      dragPreview.end,
                    )}`}</span>
                  </div>
                )}
                {rangeDrag?.dayKey === dateKey(day) && rangeDrag.moved && (
                  <div
                    className="tsu-drag-preview"
                    style={{
                      top: toTopPx(dayStart, rangeDrag.previewStart),
                      height: toHeightPx(rangeDrag.previewStart, rangeDrag.previewEnd),
                    }}
                  >
                    <span className="tsu-drag-preview-time">{`${timeLabel(rangeDrag.previewStart)} - ${timeLabel(
                      rangeDrag.previewEnd,
                    )}`}</span>
                  </div>
                )}
                {daySlots.map((slot) => (
                  (() => {
                    const answer = getSlotAnswer ? getSlotAnswer(slot) : slot.answer;
                    const slotHeight = toHeightPx(slot.start, slot.end);
                    const isResizing = resizeDrag?.slotId === slot.id;
                    const displayStart = isResizing ? resizeDrag.previewStart : slot.start;
                    const displayEnd = isResizing ? resizeDrag.previewEnd : slot.end;
                    const displayHeight = toHeightPx(displayStart, displayEnd);
                    const useHorizontalShiftButtons = slotHeight < 56;
                    const usePopupAnswerMenu =
                      screenMode === "answer" && !!onSelectSlotAnswer && slotHeight < 44;
                    const isThin = slotHeight < 28;

                    return (
                      <article
                        key={slot.id}
                        className={`tsu-candidate-slot ${slotStatusClass(answer, screenMode)} ${
                          screenMode === "answer" && onSelectSlotAnswer && !usePopupAnswerMenu
                            ? "answer-layout"
                            : ""
                        }${screenMode === "answer" && usePopupAnswerMenu ? " popup-status" : ""}${
                          isThin ? " thin" : ""
                        }${screenMode === "create" ? " editable" : ""}`}
                        draggable={screenMode === "create" && !isResizing}
                        onDragStart={(event) => {
                          event.dataTransfer.effectAllowed = "move";
                          event.dataTransfer.setData("text/plain", slot.id);
                          event.dataTransfer.setDragImage(getTransparentDragCanvas(), 0, 0);
                          setDraggingSlotId(slot.id);
                          setDragGrabOffsetPx(event.nativeEvent.offsetY);
                          setDragPreview({
                            dayKey: dateKey(day),
                            top: toTopPx(dayBase, slot.start),
                            height: toHeightPx(slot.start, slot.end),
                            start: slot.start,
                            end: slot.end,
                          });
                        }}
                        onDragEnd={() => {
                          setDraggingSlotId(null);
                          setDragGrabOffsetPx(0);
                          setDragPreview(null);
                        }}
                        onClick={() => onCandidateSlotClickById(slot.id)}
                        style={{
                          top: toTopPx(dayBase, displayStart),
                          height: displayHeight,
                        }}
                      >
                        {screenMode === "create" && (
                          <>
                            <div
                              className="tsu-slot-resize-handle top"
                              onPointerDown={(event) => onResizeHandlePointerDown(event, slot, "start")}
                              onPointerMove={onResizeHandlePointerMove}
                              onPointerUp={onResizeHandlePointerUp}
                              onPointerCancel={onResizeHandlePointerCancel}
                              onClick={(event) => event.stopPropagation()}
                            />
                            <div
                              className="tsu-slot-resize-handle bottom"
                              onPointerDown={(event) => onResizeHandlePointerDown(event, slot, "end")}
                              onPointerMove={onResizeHandlePointerMove}
                              onPointerUp={onResizeHandlePointerUp}
                              onPointerCancel={onResizeHandlePointerCancel}
                              onClick={(event) => event.stopPropagation()}
                            />
                          </>
                        )}
                        {screenMode === "create" && (
                          <Button
                            className="tsu-slot-delete"
                            onClick={(event) => {
                              event.stopPropagation();
                              onRemoveCandidateSlot(slot.id);
                            }}
                            type="button"
                            variant="ghost"
                          >
                            ✕
                          </Button>
                        )}
                        <div className="tsu-slot-time-row">
                          <span className="tsu-slot-time">{`${timeLabel(displayStart)} - ${timeLabel(
                            displayEnd,
                          )}`}</span>
                          {screenMode === "create" && (
                            <div
                              className={`tsu-slot-shift-controls ${
                                useHorizontalShiftButtons ? "horizontal" : "vertical"
                              }`}
                              onClick={(event) => event.stopPropagation()}
                            >
                              <Button
                                aria-label="候補を5分前に移動"
                                className="tsu-slot-shift"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  onShiftCandidateSlotByMinutes(slot.id, -5);
                                }}
                                onMouseDown={(event) => {
                                  event.preventDefault();
                                  event.stopPropagation();
                                }}
                                type="button"
                                variant="ghost"
                              >
                                <ChevronUp size={12} />
                              </Button>
                              <Button
                                aria-label="候補を5分後に移動"
                                className="tsu-slot-shift"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  onShiftCandidateSlotByMinutes(slot.id, 5);
                                }}
                                onMouseDown={(event) => {
                                  event.preventDefault();
                                  event.stopPropagation();
                                }}
                                type="button"
                                variant="ghost"
                              >
                                <ChevronDown size={12} />
                              </Button>
                            </div>
                          )}
                          {screenMode === "answer" && usePopupAnswerMenu && (
                            <span className="tsu-status">{slotStatusLabel(answer)}</span>
                          )}
                        </div>
                        {screenMode === "answer" && (
                          <>
                            {!onSelectSlotAnswer && <span className="tsu-status">{slotStatusLabel(answer)}</span>}
                            {onSelectSlotAnswer && !usePopupAnswerMenu && (
                              <div className="tsu-slot-answer-row">
                                <AnswerChoiceButtons
                                  onSelect={(status) => onSelectSlotAnswer(slot.id, status)}
                                  value={answer}
                                    // className=""
                                />
                              </div>
                            )}
                            {onSelectSlotAnswer && usePopupAnswerMenu && (
                              <>
                                <div className="tsu-answer-popup" role="menu">
                                  <AnswerChoiceButtons
                                    onSelect={(status) => onSelectSlotAnswer(slot.id, status)}
                                    value={answer}
                                  />
                                </div>
                              </>
                            )}
                          </>
                        )}
                      </article>
                    );
                  })()
                ))}
              </div>
              {isLoggedIn && <GoogleEventLayer events={dayEvents} dayStart={dayStart} dayEnd={dayEnd} />}
            </div>
          );
        })}
      </div>
    </section>
  );
}
