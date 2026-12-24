import { describe, expect, test } from "vitest";
import { buildDate } from "./date";
import { minutesFromOffsetY, slotRangeByPx } from "./slotRange";

describe("slotRangeByPx", () => {
  const day = buildDate(2026, 6, 1);

  test("下方向のドラッグは押した位置を起点に終了時刻を延ばす", () => {
    // 40px = 1時間。押した位置 1:00、離した位置 3:00。
    const result = slotRangeByPx(day, 40, 120);

    expect(result.start).toEqual(buildDate(2026, 6, 1, 1, 0));
    expect(result.end).toEqual(buildDate(2026, 6, 1, 3, 0));
  });

  test("上方向のドラッグは起点が終了側になる", () => {
    // 押した位置 3:00、離した位置 1:00。開始 1:00、終了 3:00 になる。
    const result = slotRangeByPx(day, 120, 40);

    expect(result.start).toEqual(buildDate(2026, 6, 1, 1, 0));
    expect(result.end).toEqual(buildDate(2026, 6, 1, 3, 0));
  });

  test("押した位置は5分刻みに切り捨て、離した位置は5分刻みにスナップする", () => {
    // 42px = 63分 → 起点は 1:00（切り捨て）。43px = 64.5分 → 離した位置は 1:05（スナップ）。
    const result = slotRangeByPx(day, 42, 43);

    expect(result.start).toEqual(buildDate(2026, 6, 1, 1, 0));
    expect(result.end).toEqual(buildDate(2026, 6, 1, 1, 5));
  });

  test("離した位置のスナップは5分単位に丸める", () => {
    // 40px = 60分 → 起点 1:00。44px = 66分 → 1:05 に丸める。
    expect(slotRangeByPx(day, 40, 44).end).toEqual(buildDate(2026, 6, 1, 1, 5));
    // 41px = 61.5分 → 1:00 に丸める（起動点と同じなので最短5分で 1:05）。
    expect(slotRangeByPx(day, 40, 41).end).toEqual(buildDate(2026, 6, 1, 1, 5));
  });

  test("移動がなくても最短5分になる", () => {
    const result = slotRangeByPx(day, 40, 40);

    expect(result.start).toEqual(buildDate(2026, 6, 1, 1, 0));
    expect(result.end).toEqual(buildDate(2026, 6, 1, 1, 5));
  });

  test("開始時刻はその日の0:00を下回らない", () => {
    const result = slotRangeByPx(day, 40, -1000);

    expect(result.start).toEqual(buildDate(2026, 6, 1, 0, 0));
    expect(result.end).toEqual(buildDate(2026, 6, 1, 1, 0));
  });

  test("終了時刻はその日の24:00を越えない", () => {
    // 押した位置 23:00（920px）、離した位置は大きく下。
    const result = slotRangeByPx(day, 920, 10000);

    expect(result.start).toEqual(buildDate(2026, 6, 1, 23, 0));
    expect(result.end).toEqual(buildDate(2026, 6, 2, 0, 0));
  });
});

describe("minutesFromOffsetY", () => {
  test("40px を1時間として分に変換する", () => {
    expect(minutesFromOffsetY(40)).toBe(60);
    expect(minutesFromOffsetY(20)).toBe(30);
    expect(minutesFromOffsetY(0)).toBe(0);
  });
});
