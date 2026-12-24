import { HOUR_HEIGHT } from "../model/constants";

export const RESIZE_MIN_MINUTES = 5;
export const RESIZE_SNAP_MINUTES = 5;

const MINUTES_PER_HOUR = 60;
const MINUTE_MS = 60 * 1000;

export type ResizeEdge = "start" | "end";

export interface ResizeResult {
  start: Date;
  end: Date;
}

/**
 * ドラッグによる候補のリサイズ結果を計算する純粋関数。
 * - edge === "start" のときは開始時刻を動かし、終了時刻を固定する（上端のハンドル）。
 * - edge === "end" のときは終了時刻を動かし、開始時刻を固定する（下端のハンドル）。
 * - deltaPx はポインタの移動量。HOUR_HEIGHT(40px) が 1 時間に相当する。
 * - 5 分刻みにスナップし、最短 5 分。範囲は start の日の 0:00〜24:00。
 */
export function resizeSlotByPx(
  start: Date,
  end: Date,
  edge: ResizeEdge,
  deltaPx: number,
): ResizeResult {
  const dayStartMs = new Date(
    start.getFullYear(),
    start.getMonth(),
    start.getDate(),
    0,
    0,
    0,
    0,
  ).getTime();
  const dayEndMs = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1).getTime();

  const deltaMinutes = (deltaPx / HOUR_HEIGHT) * MINUTES_PER_HOUR;
  const snappedDeltaMinutes =
    Math.round(deltaMinutes / RESIZE_SNAP_MINUTES) * RESIZE_SNAP_MINUTES;
  const deltaMs = snappedDeltaMinutes * MINUTE_MS;
  const minDurationMs = RESIZE_MIN_MINUTES * MINUTE_MS;

  if (edge === "start") {
    const minStartMs = dayStartMs;
    // 日をまたぐ候補でも、開始は元の日の中に収める
    const maxStartMs = Math.min(end.getTime(), dayEndMs) - minDurationMs;
    const nextStartMs = Math.max(minStartMs, Math.min(maxStartMs, start.getTime() + deltaMs));
    return { start: new Date(nextStartMs), end: new Date(end.getTime()) };
  }

  const minEndMs = start.getTime() + minDurationMs;
  const maxEndMs = dayEndMs;
  const nextEndMs = Math.max(minEndMs, Math.min(maxEndMs, end.getTime() + deltaMs));
  return { start: new Date(start.getTime()), end: new Date(nextEndMs) };
}
