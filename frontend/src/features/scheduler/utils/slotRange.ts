import { HOUR_HEIGHT } from "../model/constants";

export const RANGE_MIN_MINUTES = 5;
export const RANGE_SNAP_MINUTES = 5;

const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 24 * MINUTES_PER_HOUR;
const MINUTE_MS = 60 * 1000;

export interface SlotRangeResult {
  start: Date;
  end: Date;
}

/**
 * 日の列を基準にした縦位置（px）を分に変換する。HOUR_HEIGHT(40px) が 1 時間に相当する。
 */
export function minutesFromOffsetY(offsetY: number): number {
  return (offsetY / HOUR_HEIGHT) * MINUTES_PER_HOUR;
}

/**
 * 指定した日と、押した位置・離した位置の列基準オフセット（px）から、ドラッグ作成する候補の
 * 範囲を求める純粋関数。
 * - 押した位置は5分刻みに切り捨てた時刻を起点にする。
 * - 離した位置は5分刻みにスナップし、上にも下にもドラッグできる（上なら起点が終了側になる）。
 * - 最短5分。範囲はその日の 0:00〜24:00 に収める。
 */
export function slotRangeByPx(
  day: Date,
  startOffsetY: number,
  endOffsetY: number,
): SlotRangeResult {
  const dayStartMs = new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    0,
    0,
    0,
    0,
  ).getTime();

  const originMinutes =
    Math.floor(minutesFromOffsetY(startOffsetY) / RANGE_SNAP_MINUTES) * RANGE_SNAP_MINUTES;
  const releaseMinutes =
    Math.round(minutesFromOffsetY(endOffsetY) / RANGE_SNAP_MINUTES) * RANGE_SNAP_MINUTES;

  let startMinutes = Math.min(originMinutes, releaseMinutes);
  let endMinutes = Math.max(originMinutes, releaseMinutes);

  startMinutes = Math.max(0, Math.min(MINUTES_PER_DAY, startMinutes));
  endMinutes = Math.max(0, Math.min(MINUTES_PER_DAY, endMinutes));

  if (endMinutes - startMinutes < RANGE_MIN_MINUTES) {
    if (startMinutes + RANGE_MIN_MINUTES <= MINUTES_PER_DAY) {
      endMinutes = startMinutes + RANGE_MIN_MINUTES;
    } else {
      startMinutes = MINUTES_PER_DAY - RANGE_MIN_MINUTES;
      endMinutes = MINUTES_PER_DAY;
    }
  }

  return {
    start: new Date(dayStartMs + startMinutes * MINUTE_MS),
    end: new Date(dayStartMs + endMinutes * MINUTE_MS),
  };
}
