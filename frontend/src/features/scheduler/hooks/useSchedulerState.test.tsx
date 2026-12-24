// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import { buildDate } from "../utils/date";
import { useSchedulerState } from "./useSchedulerState";

describe("useSchedulerState.resizeCandidateSlot", () => {
  afterEach(cleanup);

  test("開始・終了時刻を更新できる", () => {
    const { result } = renderHook(() => useSchedulerState());
    const day = buildDate(2026, 6, 1);

    act(() => {
      result.current.onWeekCellClick(day, 10, 0);
    });

    const slot = result.current.candidateSlots[0];
    const nextStart = buildDate(2026, 6, 1, 10, 30);
    const nextEnd = buildDate(2026, 6, 1, 12, 0);

    act(() => {
      result.current.resizeCandidateSlot(slot.id, nextStart, nextEnd);
    });

    const updated = result.current.candidateSlots.find((s) => s.id === slot.id);
    expect(updated?.start).toEqual(nextStart);
    expect(updated?.end).toEqual(nextEnd);
  });

  test("移動で開始時刻が重なった候補でも、終了時刻は変えられる", () => {
    const { result } = renderHook(() => useSchedulerState());
    const day = buildDate(2026, 6, 1);

    act(() => result.current.onWeekCellClick(day, 10, 0));
    act(() => result.current.onWeekCellClick(day, 11, 0));
    const second = result.current.candidateSlots[1];
    act(() => result.current.moveCandidateSlot(second.id, day, 10, 0));
    act(() =>
      result.current.resizeCandidateSlot(second.id, buildDate(2026, 6, 1, 10, 0), buildDate(2026, 6, 1, 12, 0)),
    );

    expect(result.current.candidateSlots[1].end).toEqual(buildDate(2026, 6, 1, 12, 0));
  });

  test("開始時刻を変えた後、元の時刻に作った候補は別の候補として扱う", () => {
    const { result } = renderHook(() => useSchedulerState());
    const day = buildDate(2026, 6, 1);

    act(() => result.current.onWeekCellClick(day, 10, 0));
    const first = result.current.candidateSlots[0];
    act(() => result.current.resizeCandidateSlot(first.id, buildDate(2026, 6, 1, 10, 30), first.end));
    act(() => result.current.onWeekCellClick(day, 10, 0));
    expect(result.current.candidateSlots).toHaveLength(2);

    act(() => result.current.removeCandidateSlot(first.id));
    expect(result.current.candidateSlots).toHaveLength(1);
    expect(result.current.candidateSlots[0].start).toEqual(buildDate(2026, 6, 1, 10, 0));
  });

  test("開始時刻が別の候補と重なる変更は適用しない", () => {
    const { result } = renderHook(() => useSchedulerState());
    const day = buildDate(2026, 6, 1);

    act(() => {
      result.current.onWeekCellClick(day, 10, 0);
      result.current.onWeekCellClick(day, 11, 0);
    });

    const [first, second] = result.current.candidateSlots;

    act(() => {
      // first の開始時刻を second と同じ 11:00 にしようとする
      result.current.resizeCandidateSlot(first.id, second.start, buildDate(2026, 6, 1, 12, 0));
    });

    const updated = result.current.candidateSlots.find((s) => s.id === first.id);
    expect(updated?.start).toEqual(first.start);
    expect(updated?.end).toEqual(first.end);
  });
});

describe("useSchedulerState.addCandidateSlotRange", () => {
  afterEach(cleanup);

  test("開始・終了時刻で候補を1件追加できる", () => {
    const { result } = renderHook(() => useSchedulerState());

    act(() => {
      result.current.addCandidateSlotRange(
        buildDate(2026, 6, 1, 10, 0),
        buildDate(2026, 6, 1, 11, 30),
      );
    });

    expect(result.current.candidateSlots).toHaveLength(1);
    expect(result.current.candidateSlots[0].start).toEqual(buildDate(2026, 6, 1, 10, 0));
    expect(result.current.candidateSlots[0].end).toEqual(buildDate(2026, 6, 1, 11, 30));
  });

  test("同じ開始時刻の候補があるときは2件目を作らず終了時刻だけ変える", () => {
    const { result } = renderHook(() => useSchedulerState());

    act(() => {
      result.current.addCandidateSlotRange(
        buildDate(2026, 6, 1, 10, 0),
        buildDate(2026, 6, 1, 11, 0),
      );
    });
    const first = result.current.candidateSlots[0];

    act(() => {
      result.current.addCandidateSlotRange(
        buildDate(2026, 6, 1, 10, 0),
        buildDate(2026, 6, 1, 13, 0),
      );
    });

    expect(result.current.candidateSlots).toHaveLength(1);
    expect(result.current.candidateSlots[0].id).toBe(first.id);
    expect(result.current.candidateSlots[0].start).toEqual(buildDate(2026, 6, 1, 10, 0));
    expect(result.current.candidateSlots[0].end).toEqual(buildDate(2026, 6, 1, 13, 0));
  });

  test("開始時刻が違えば別の候補として追加する", () => {
    const { result } = renderHook(() => useSchedulerState());

    act(() => {
      result.current.addCandidateSlotRange(
        buildDate(2026, 6, 1, 10, 0),
        buildDate(2026, 6, 1, 11, 0),
      );
      result.current.addCandidateSlotRange(
        buildDate(2026, 6, 1, 14, 0),
        buildDate(2026, 6, 1, 15, 0),
      );
    });

    expect(result.current.candidateSlots).toHaveLength(2);
  });
});
