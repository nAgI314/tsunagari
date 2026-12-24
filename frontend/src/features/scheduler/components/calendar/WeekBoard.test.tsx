// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { buildDate } from "../../utils/date";
import { WeekBoard } from "./WeekBoard";

// jsdom には setPointerCapture が無いため用意する
beforeEach(() => {
  if (!Element.prototype.setPointerCapture) {
    Element.prototype.setPointerCapture = () => {};
  }
  if (!Element.prototype.releasePointerCapture) {
    Element.prototype.releasePointerCapture = () => {};
  }
  if (!Element.prototype.hasPointerCapture) {
    Element.prototype.hasPointerCapture = () => false;
  }
});

describe("WeekBoard.create のドラッグ作成", () => {
  afterEach(cleanup);

  const weekStart = buildDate(2026, 6, 1);
  const now = buildDate(2026, 6, 1, 12, 0);

  function renderBoard(onWeekRangeCreate: (start: Date, end: Date) => void) {
    const onWeekCellClick = vi.fn();
    const utils = render(
      <WeekBoard
        weekStart={weekStart}
        now={now}
        screenMode="create"
        isLoggedIn={false}
        slotByKey={new Map()}
        googleEvents={[]}
        onWeekCellClick={onWeekCellClick}
        onCandidateSlotClickById={() => {}}
        onRemoveCandidateSlot={() => {}}
        onMoveCandidateSlot={() => {}}
        onShiftCandidateSlotByMinutes={() => {}}
        onWeekRangeCreate={onWeekRangeCreate}
      />,
    );
    const cells = utils.container.querySelectorAll<HTMLButtonElement>(".tsu-hour-cell");
    return { ...utils, onWeekCellClick, cells };
  }

  test("押してから5px以上動かすと範囲の候補を作成する", () => {
    const onWeekRangeCreate = vi.fn();
    const { cells } = renderBoard(onWeekRangeCreate);
    const cell = cells[0];

    fireEvent.pointerDown(cell, { pointerId: 1, pointerType: "mouse", button: 0, clientY: 40 });
    fireEvent.pointerMove(cell, { pointerId: 1, pointerType: "mouse", clientY: 120 });
    fireEvent.pointerUp(cell, { pointerId: 1, pointerType: "mouse", clientY: 120 });

    expect(onWeekRangeCreate).toHaveBeenCalledTimes(1);
    expect(onWeekRangeCreate).toHaveBeenCalledWith(
      buildDate(2026, 6, 1, 1, 0),
      buildDate(2026, 6, 1, 3, 0),
    );
  });

  test("5px未満の移動はクリック扱いで1件作成する", () => {
    const onWeekRangeCreate = vi.fn();
    const { cells, onWeekCellClick } = renderBoard(onWeekRangeCreate);
    const cell = cells[0];

    fireEvent.pointerDown(cell, { pointerId: 1, pointerType: "mouse", button: 0, clientY: 40 });
    fireEvent.pointerUp(cell, { pointerId: 1, pointerType: "mouse", clientY: 42 });
    fireEvent.click(cell);

    expect(onWeekRangeCreate).not.toHaveBeenCalled();
    expect(onWeekCellClick).toHaveBeenCalledTimes(1);
  });

  test("ドラッグ作成後の click では2件目を作らない", () => {
    const onWeekRangeCreate = vi.fn();
    const { cells, onWeekCellClick } = renderBoard(onWeekRangeCreate);
    const cell = cells[0];

    fireEvent.pointerDown(cell, { pointerId: 1, pointerType: "mouse", button: 0, clientY: 40 });
    fireEvent.pointerMove(cell, { pointerId: 1, pointerType: "mouse", clientY: 120 });
    fireEvent.pointerUp(cell, { pointerId: 1, pointerType: "mouse", clientY: 120 });
    fireEvent.click(cell);

    expect(onWeekRangeCreate).toHaveBeenCalledTimes(1);
    expect(onWeekCellClick).not.toHaveBeenCalled();
  });

  test("Escape でドラッグ作成を取り消す", () => {
    const onWeekRangeCreate = vi.fn();
    const { cells, onWeekCellClick } = renderBoard(onWeekRangeCreate);
    const cell = cells[0];

    fireEvent.pointerDown(cell, { pointerId: 1, pointerType: "mouse", button: 0, clientY: 40 });
    fireEvent.pointerMove(cell, { pointerId: 1, pointerType: "mouse", clientY: 120 });
    fireEvent.keyDown(document, { key: "Escape" });
    fireEvent.pointerUp(cell, { pointerId: 1, pointerType: "mouse", clientY: 120 });
    fireEvent.click(cell);

    expect(onWeekRangeCreate).not.toHaveBeenCalled();
    expect(onWeekCellClick).not.toHaveBeenCalled();
  });

  test("touch ではドラッグ作成せず、タップのクリック作成は有効", () => {
    const onWeekRangeCreate = vi.fn();
    const { cells, onWeekCellClick } = renderBoard(onWeekRangeCreate);
    const cell = cells[0];

    fireEvent.pointerDown(cell, { pointerId: 1, pointerType: "touch", button: 0, clientY: 40 });
    fireEvent.pointerMove(cell, { pointerId: 1, pointerType: "touch", clientY: 120 });
    fireEvent.pointerUp(cell, { pointerId: 1, pointerType: "touch", clientY: 120 });
    fireEvent.click(cell);

    expect(onWeekRangeCreate).not.toHaveBeenCalled();
    expect(onWeekCellClick).toHaveBeenCalledTimes(1);
  });
});
