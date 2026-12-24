import test from "node:test";
import assert from "node:assert/strict";
import { createScrollReveal } from "../scroll-reveal.js";

test("reveals observed cards once they enter the viewport", () => {
  const previousWindow = globalThis.window;
  const previousObserver = globalThis.IntersectionObserver;
  let observer;
  globalThis.window = { matchMedia: () => ({ matches: false }), IntersectionObserver: true };
  globalThis.IntersectionObserver = class {
    constructor(callback, options) {
      this.callback = callback;
      this.options = options;
      observer = this;
    }
    observe(element) { this.observed = element; }
    unobserve(element) { this.unobserved = element; }
  };
  try {
    const classes = new Set();
    const styles = new Map();
    const card = {
      classList: { add: (name) => classes.add(name) },
      style: { setProperty: (name, value) => styles.set(name, value) },
    };
    createScrollReveal("zine-item--reveal")(card, 2);
    assert.equal(observer.observed, card);
    assert.equal(styles.get("--reveal-delay"), "130ms");
    assert.equal(observer.options.threshold, 0.12);
    observer.callback([{ target: card, isIntersecting: false }]);
    assert.equal(classes.has("is-visible"), false);
    observer.callback([{ target: card, isIntersecting: true }]);
    assert.equal(classes.has("is-visible"), true);
    assert.equal(observer.unobserved, card);
  } finally {
    globalThis.window = previousWindow;
    globalThis.IntersectionObserver = previousObserver;
  }
});

test("does not hide cards when motion is reduced or observers are unavailable", () => {
  const previousWindow = globalThis.window;
  try {
    for (const window of [
      { matchMedia: () => ({ matches: true }), IntersectionObserver: true },
      { matchMedia: () => ({ matches: false }) },
    ]) {
      globalThis.window = window;
      assert.doesNotThrow(() => createScrollReveal("reveal")({}, 0));
    }
  } finally {
    globalThis.window = previousWindow;
  }
});
