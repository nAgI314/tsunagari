export type RecentEvent = {
  linkId: string;
  title: string;
  openedAt: string;
};

const STORAGE_KEY = "tsunagari-recent-events";
const MAX_ITEMS = 5;

function readStorage(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStorage(value: string): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, value);
  } catch {
    // localStorage が使えない場合は保存を諦める
  }
}

function isRecentEvent(value: unknown): value is RecentEvent {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return (
    typeof record.linkId === "string" &&
    typeof record.title === "string" &&
    typeof record.openedAt === "string"
  );
}

export function loadRecentEvents(): RecentEvent[] {
  const raw = readStorage();
  if (raw === null) {
    return [];
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }

  if (!Array.isArray(parsed)) {
    return [];
  }

  return parsed.filter(isRecentEvent);
}

export function recordRecentEvent(entry: { linkId: string; title: string }): void {
  const next: RecentEvent = {
    linkId: entry.linkId,
    title: entry.title,
    openedAt: new Date().toISOString(),
  };
  const rest = loadRecentEvents().filter((item) => item.linkId !== entry.linkId);
  writeStorage(JSON.stringify([next, ...rest].slice(0, MAX_ITEMS)));
}

export function removeRecentEvent(linkId: string): void {
  const updated = loadRecentEvents().filter((item) => item.linkId !== linkId);
  writeStorage(JSON.stringify(updated));
}
