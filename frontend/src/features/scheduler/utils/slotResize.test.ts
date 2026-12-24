import { describe, expect, test } from "vitest";
import { buildDate } from "./date";
import { resizeSlotByPx } from "./slotResize";

describe("resizeSlotByPx", () => {
  test("下端を下にドラッグすると終了時刻が延び、開始時刻は固定される", () => {
    const start = buildDate(2026, 6, 1, 10, 0);
    const end = buildDate(2026, 6, 1, 11, 0);

    // 40px = 1時間
    const result = resizeSlotByPx(start, end, "end", 40);

    expect(result.start).toEqual(start);
    expect(result.end).toEqual(buildDate(2026, 6, 1, 12, 0));
  });

  test("上端を上にドラッグすると開始時刻が早まり、終了時刻は固定される", () => {
    const start = buildDate(2026, 6, 1, 10, 0);
    const end = buildDate(2026, 6, 1, 11, 0);

    // 20px = 30分
    const result = resizeSlotByPx(start, end, "start", -20);

    expect(result.start).toEqual(buildDate(2026, 6, 1, 9, 30));
    expect(result.end).toEqual(end);
  });

  test("5分刻みにスナップする", () => {
    const start = buildDate(2026, 6, 1, 10, 0);
    const end = buildDate(2026, 6, 1, 11, 0);

    // 4px = 6分 → 5分にスナップ
    expect(resizeSlotByPx(start, end, "end", 4).end).toEqual(buildDate(2026, 6, 1, 11, 5));
    // 8px = 12分 → 10分にスナップ
    expect(resizeSlotByPx(start, end, "end", 8).end).toEqual(buildDate(2026, 6, 1, 11, 10));
  });

  test("反対側の端を越えても最短5分で止まる", () => {
    const start = buildDate(2026, 6, 1, 10, 0);
    const end = buildDate(2026, 6, 1, 10, 30);

    // 上端を大きく下へ動かして終了時刻を越えようとしても end - 5分 で止まる
    const result = resizeSlotByPx(start, end, "start", 1000);

    expect(result.start).toEqual(buildDate(2026, 6, 1, 10, 25));
    expect(result.end).toEqual(end);
  });

  test("終了時刻はその日の24:00を越えない", () => {
    const start = buildDate(2026, 6, 1, 23, 0);
    const end = buildDate(2026, 6, 1, 23, 30);

    const result = resizeSlotByPx(start, end, "end", 1000);

    expect(result.end).toEqual(buildDate(2026, 6, 2, 0, 0));
  });

  test("日をまたぐ候補でも、開始時刻は元の日の中に収まる", () => {
    const start = buildDate(2026, 6, 1, 23, 0);
    const end = buildDate(2026, 6, 2, 0, 30);

    const result = resizeSlotByPx(start, end, "start", 1000);

    expect(result.start).toEqual(buildDate(2026, 6, 1, 23, 55));
    expect(result.end).toEqual(end);
  });

  test("開始時刻はその日の0:00を下回らない", () => {
    const start = buildDate(2026, 6, 1, 0, 30);
    const end = buildDate(2026, 6, 1, 1, 0);

    const result = resizeSlotByPx(start, end, "start", -1000);

    expect(result.start).toEqual(buildDate(2026, 6, 1, 0, 0));
  });
});
