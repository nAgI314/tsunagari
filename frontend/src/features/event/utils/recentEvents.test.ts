// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import {
  loadRecentEvents,
  recordRecentEvent,
  removeRecentEvent,
} from "./recentEvents";

const STORAGE_KEY = "tsunagari-recent-events";

describe("recentEvents", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  test("重複する linkId は1件にまとめて先頭へ", () => {
    recordRecentEvent({ linkId: "a", title: "A" });
    recordRecentEvent({ linkId: "b", title: "B" });
    recordRecentEvent({ linkId: "a", title: "A" });

    const events = loadRecentEvents();
    expect(events.map((e) => e.linkId)).toEqual(["a", "b"]);
  });

  test("最大5件まで保持する", () => {
    for (const linkId of ["a", "b", "c", "d", "e", "f"]) {
      recordRecentEvent({ linkId, title: linkId.toUpperCase() });
    }

    const events = loadRecentEvents();
    expect(events).toHaveLength(5);
    expect(events.map((e) => e.linkId)).toEqual(["f", "e", "d", "c", "b"]);
  });

  test("壊れたJSONは無視して空配列を返す", () => {
    window.localStorage.setItem(STORAGE_KEY, "{not-json");
    expect(loadRecentEvents()).toEqual([]);
  });

  test("型の合わない要素は除外して正しい要素だけ返す", () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([
        { linkId: "a", title: "A", openedAt: "2026-01-01T00:00:00.000Z" },
        { linkId: 123, title: "B", openedAt: "2026-01-01T00:00:00.000Z" },
        { linkId: "c", title: 42, openedAt: "2026-01-01T00:00:00.000Z" },
        { linkId: "d", title: "D" },
        null,
        "not-an-object",
      ]),
    );

    expect(loadRecentEvents()).toEqual([
      { linkId: "a", title: "A", openedAt: "2026-01-01T00:00:00.000Z" },
    ]);
  });

  test("localStorage が例外を投げても例外を投げない", () => {
    const original = window.localStorage;
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      get: () => {
        throw new Error("SecurityError");
      },
    });

    try {
      expect(loadRecentEvents()).toEqual([]);
      expect(() => recordRecentEvent({ linkId: "a", title: "A" })).not.toThrow();
      expect(() => removeRecentEvent("a")).not.toThrow();
    } finally {
      Object.defineProperty(window, "localStorage", {
        configurable: true,
        value: original,
      });
    }
  });

  test("removeRecentEvent で指定した linkId だけ削除する", () => {
    recordRecentEvent({ linkId: "a", title: "A" });
    recordRecentEvent({ linkId: "b", title: "B" });
    removeRecentEvent("a");

    expect(loadRecentEvents().map((e) => e.linkId)).toEqual(["b"]);
  });
});
