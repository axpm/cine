export const MADRID_TIME_ZONE = "Europe/Madrid";
export const REVEAL_LEAD_MS = 2 * 60 * 60 * 1000;

const madridFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: MADRID_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function getMadridOffsetMs(utcMs) {
  const parts = Object.fromEntries(
    madridFormatter.formatToParts(new Date(utcMs))
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, Number(part.value)])
  );
  const hour = parts.hour === 24 ? 0 : parts.hour;
  const madridAsUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    hour,
    parts.minute,
    parts.second
  );
  return madridAsUtc - utcMs;
}

export function getMadridTimestamp(dateStr, timeStr = "00:00") {
  const dateMatch = typeof dateStr === "string" ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr) : null;
  if (!dateMatch) {
    return null;
  }
  const [, year, month, day] = dateMatch.map(Number);

  let hour = 0;
  let minute = 0;
  if (typeof timeStr === "string" && timeStr.trim()) {
    const timeMatch = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(timeStr.trim());
    if (!timeMatch) {
      return null;
    }
    hour = Number(timeMatch[1]);
    minute = Number(timeMatch[2]);
  }

  const wallUtc = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  const firstPass = wallUtc - getMadridOffsetMs(wallUtc);
  return wallUtc - getMadridOffsetMs(firstPass);
}

export function getRevealTimestamp(entry) {
  if (!entry || !entry.date) {
    return null;
  }
  const eventMs = getMadridTimestamp(entry.date, entry.time);
  if (eventMs === null) {
    return null;
  }
  return eventMs - REVEAL_LEAD_MS;
}

export function isEventRevealed(entry, now = Date.now()) {
  const revealMs = getRevealTimestamp(entry);
  if (revealMs === null) {
    return true;
  }
  return now >= revealMs;
}

export function formatMadridRevealDateTime(revealMs) {
  return new Intl.DateTimeFormat("es-ES", {
    timeZone: MADRID_TIME_ZONE,
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(revealMs));
}

export function resolveZineReleaseEntry(zine, sessions = []) {
  if (!zine || zine.time) {
    return zine;
  }
  const normalizedTitle = typeof zine.title === "string" ? zine.title.trim().toLowerCase() : "";
  const matchedSession = Array.isArray(sessions)
    ? sessions.find((session) =>
        (zine.sessionId && session?.id === zine.sessionId) ||
        (zine.date && session?.date === zine.date) ||
        (normalizedTitle && typeof session?.title === "string" &&
          session.title.trim().toLowerCase() === normalizedTitle)
      )
    : null;
  return matchedSession?.time ? { ...zine, time: matchedSession.time } : zine;
}
