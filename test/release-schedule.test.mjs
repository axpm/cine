import assert from "node:assert/strict";
import test from "node:test";
import {
  formatMadridRevealDateTime,
  getMadridTimestamp,
  getRevealTimestamp,
  isEventRevealed,
  resolveZineReleaseEntry,
} from "../data/release-schedule.mjs";

test("converts Madrid winter (CET, UTC+1) and reveals 2 hours before", () => {
  const session = { date: "2027-01-30", time: "19:30" };
  const eventMs = getMadridTimestamp(session.date, session.time);
  const revealMs = getRevealTimestamp(session);

  assert.equal(eventMs, Date.UTC(2027, 0, 30, 18, 30));
  assert.equal(revealMs, Date.UTC(2027, 0, 30, 16, 30));
  assert.equal(isEventRevealed(session, revealMs - 1), false);
  assert.equal(isEventRevealed(session, revealMs), true);
  assert.match(formatMadridRevealDateTime(revealMs), /30 de enero.*17:30/);
});

test("converts Madrid summer (CEST, UTC+2) and reveals 2 hours before", () => {
  const session = { date: "2027-07-15", time: "19:30" };
  const eventMs = getMadridTimestamp(session.date, session.time);
  const revealMs = getRevealTimestamp(session);

  assert.equal(eventMs, Date.UTC(2027, 6, 15, 17, 30));
  assert.equal(revealMs, Date.UTC(2027, 6, 15, 15, 30));
  assert.equal(isEventRevealed(session, revealMs - 1), false);
  assert.equal(isEventRevealed(session, revealMs), true);
});

test("handles Madrid DST spring-forward boundary accurately", () => {
  const session = { date: "2027-03-28", time: "03:30" };
  const eventMs = getMadridTimestamp(session.date, session.time);
  const revealMs = getRevealTimestamp(session);

  assert.equal(eventMs, Date.UTC(2027, 2, 28, 1, 30));
  assert.equal(revealMs, Date.UTC(2027, 2, 27, 23, 30));
});

test("resolves zine release time from matching session when zine omits time", () => {
  const sessions = [
    { id: "2027-01", title: "Enero 2027", date: "2027-01-30", time: "19:30" },
  ];

  const byDate = resolveZineReleaseEntry({ date: "2027-01-30", title: "Otra" }, sessions);
  assert.equal(byDate.time, "19:30");

  const byTitle = resolveZineReleaseEntry({ date: "2027-01-29", title: "enero 2027" }, sessions);
  assert.equal(byTitle.time, "19:30");

  const explicit = resolveZineReleaseEntry({ date: "2027-01-30", time: "21:00", title: "Enero 2027" }, sessions);
  assert.equal(explicit.time, "21:00");
});
