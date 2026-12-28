import assert from "node:assert/strict";
import test from "node:test";
import { validateSessions } from "../data/session-validation.mjs";

function createSession(overrides = {}) {
  const film = {
    title: "Película de ejemplo",
    letterboxd: "https://letterboxd.com/film/example/",
  };
  return {
    id: "enero-2026",
    title: "Enero 2026",
    date: "2026-01-15",
    poster: "posters/2026/01-enero/2026-01-enero.png",
    selected: film,
    candidates: [film],
    ...overrides,
  };
}

test("accepts a valid session with the selected film among candidates", () => {
  assert.doesNotThrow(() => validateSessions([createSession()]));
});

test("rejects duplicate session IDs", () => {
  assert.throws(() => validateSessions([createSession(), createSession()]), /duplicado/);
});

test("rejects impossible dates and poster paths for another month", () => {
  assert.throws(() => validateSessions([createSession({ date: "2026-02-30" })]), /fecha/);
  assert.throws(() => validateSessions([createSession({
    poster: "posters/2026/02-enero/2026-02-enero.png",
  })]), /año\/mes/);
});

test("requires the selected film to remain in candidates", () => {
  assert.throws(() => validateSessions([createSession({ candidates: [] })]), /candidata/);
});

test("rejects Letterboxd lookalike domains", () => {
  const film = { title: "Película de ejemplo", letterboxd: "https://letterboxd.com.example.org/" };
  assert.throws(() => validateSessions([createSession({ selected: film, candidates: [film] })]), /Letterboxd/);
});

test("accepts a pending session without poster or film yet", () => {
  assert.doesNotThrow(() => validateSessions([{
    id: "2027-01",
    title: "Enero 2027",
    date: "2027-01-30",
    time: "19:30",
    location: "Sala por determinar",
  }]));
});

test("rejects invalid time format and PDF without poster", () => {
  assert.throws(() => validateSessions([{
    id: "2027-01",
    title: "Enero 2027",
    date: "2027-01-30",
    time: "25:99",
  }]), /hora/);
  assert.throws(() => validateSessions([{
    id: "2027-01",
    title: "Enero 2027",
    date: "2027-01-30",
    pdf: "posters/2027/01-enero/2027-01-enero.pdf",
  }]), /PDF/);
});

