import type { SessionRecord } from "./types";

const KEY = "ezoi-sessions";
const MAX_SESSIONS = 50;

export function loadSessions(): SessionRecord[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SessionRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSession(session: SessionRecord): SessionRecord[] {
  const sessions = loadSessions().filter((item) => item.id !== session.id);
  sessions.unshift(session);
  const trimmed = sessions.slice(0, MAX_SESSIONS);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(trimmed));
  } catch {
    // Storage full (large images): retry without images.
    try {
      const light = trimmed.map((item) => ({
        ...item,
        messages: item.messages.map((message) => ({
          ...message,
          image: undefined,
        })),
      }));
      window.localStorage.setItem(KEY, JSON.stringify(light));
      return light;
    } catch {
      return trimmed;
    }
  }
  return trimmed;
}

export function deleteSession(id: string): SessionRecord[] {
  const sessions = loadSessions().filter((item) => item.id !== id);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(sessions));
  } catch {
    // ignore
  }
  return sessions;
}
