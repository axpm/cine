import {
  formatMadridRevealDateTime,
  getRevealTimestamp,
  isEventRevealed,
  resolveZineReleaseEntry,
} from "./data/release-schedule.mjs?v=20261228-2";
import { createScrollReveal } from "./scroll-reveal.js";

(() => {
  const section = document.querySelector("#zines");
  const exploreZines = document.querySelector("#explore-zines");
  const grid = document.querySelector("#zines-grid");
  const dialog = document.querySelector("#zine-dialog");
  const title = document.querySelector("#zine-dialog-title");
  const book = dialog.querySelector(".zine-book");
  const stage = dialog.querySelector(".zine-stage");
  const left = book.querySelector(".zine-book__page--left");
  const right = book.querySelector(".zine-book__page--right");
  const leaf = book.querySelector(".zine-book__leaf");
  const front = leaf.querySelector(".zine-book__face--front");
  const back = leaf.querySelector(".zine-book__face--back");
  const previous = dialog.querySelector(".zine-controls__previous");
  const next = dialog.querySelector(".zine-controls__next");
  const position = dialog.querySelector(".zine-controls__position");
  const download = dialog.querySelector(".zine-dialog__download");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const observeZine = createScrollReveal("zine-item--reveal");
  const defaultLayout = [7, 6, 5, 4, 8, 1, 2, 3];
  const rightAngle = -7;
  const leftAngle = -173;
  let current = null;
  let spread = 0;
  let turning = false;
  let timer = 0;
  let turnEndHandler = null;
  let turnFinished = Promise.resolve();
  let gesture = null;
  let suppressClick = false;
  let phase = "grid";
  let activeCard = null;
  let previousOverflow = "";

  function getCoverIndex(zine) {
    return (zine.layout || defaultLayout).indexOf(1);
  }

  function createSheet(zine) {
    const sheet = document.createElement("div");
    sheet.className = "zine-sheet";
    sheet.setAttribute("aria-hidden", "true");
    const layout = zine.layout || defaultLayout;
    const coverIndex = getCoverIndex(zine);
    const coverRow = Math.floor(coverIndex / 4);
    const coverColumn = coverIndex % 4;
    const foldOrder = [0, 1, 2, 3].filter((column) => column !== coverColumn)
      .sort((a, b) => Math.abs(b - coverColumn) - Math.abs(a - coverColumn));
    sheet.classList.toggle("zine-sheet--cover-top", coverRow === 0);
    sheet.style.setProperty("--cover-origin", `${coverColumn * 25 + 12.5}%`);
    [layout.slice(0, 4), layout.slice(4)].forEach((numbers, rowIndex) => {
      const row = document.createElement("div");
      row.className = `zine-sheet__row zine-sheet__row--${rowIndex === 0 ? "top" : "bottom"}`;
      if (rowIndex !== coverRow) row.classList.add("zine-sheet__row--fold");
      row.dataset.row = rowIndex;

      function addPanel(parent, column, left, width) {
        const panel = document.createElement("div");
        panel.className = "zine-sheet__panel";
        panel.dataset.column = column;
        panel.style.left = `${left}%`;
        panel.style.width = `${width}%`;
        const image = document.createElement("img");
        image.src = zine.pages[numbers[column] - 1];
        image.alt = "";
        image.draggable = false;
        panel.append(image);
        parent.append(panel);
      }

      // Each flap contains the remaining paper beyond its crease.
      function addFlap(parent, column, direction, count, parentColumns) {
        if (!count) return;
        const flap = document.createElement("div");
        flap.className = `zine-sheet__flap zine-sheet__flap--${direction < 0 ? "left" : "right"}`;
        flap.dataset.column = column;
        flap.style.width = `${count / parentColumns * 100}%`;
        flap.style.left = `${direction < 0 ? 0 : (parentColumns - count) / parentColumns * 100}%`;
        const step = foldOrder.indexOf(column);
        if (step === 0) flap.classList.add("zine-sheet__flap--peek");
        flap.style.setProperty("--fold-delay", `${step * .35}s`);
        flap.style.setProperty("--unfold-delay", `${(3 - step + (coverRow === 0 ? 1 : 0)) * .3}s`);
        // Each folded stack must stay behind the panel it folds onto.
        flap.style.setProperty("--fold-depth", `${.25 * 2 ** (count - 1)}px`);
        addPanel(flap, column, direction < 0 ? (count - 1) / count * 100 : 0, 100 / count);
        addFlap(flap, column + direction, direction, count - 1, count);
        parent.append(flap);
      }

      addPanel(row, coverColumn, coverColumn * 25, 25);
      addFlap(row, coverColumn - 1, -1, coverColumn, 4);
      addFlap(row, coverColumn + 1, 1, 3 - coverColumn, 4);
      sheet.append(row);
    });
    return sheet;
  }

  function makeTransition(card) {
    const overlay = document.createElement("div");
    overlay.className = "zine-transition";
    overlay.setAttribute("aria-hidden", "true");
    const sheet = card.querySelector(".zine-sheet").cloneNode(true);
    overlay.append(sheet);
    document.body.append(overlay);
    return { overlay, sheet };
  }

  function centeredSheetRect() {
    const width = Math.min(window.innerWidth * .84, window.innerHeight * .72 * 1.414, 900);
    const height = width / 1.414;
    return { left: (window.innerWidth - width) / 2, top: (window.innerHeight - height) / 2, width, height };
  }

  function coverSheetRect(rect, zine) {
    const coverIndex = getCoverIndex(zine);
    return {
      left: rect.left - rect.width * (coverIndex % 4),
      top: rect.top - rect.height * Math.floor(coverIndex / 4),
      width: rect.width * 4,
      height: rect.height * 2,
    };
  }

  async function moveSheet(sheet, from, to, duration = 400) {
    const frame = (rect) => ({
      left: `${rect.left}px`, top: `${rect.top}px`,
      width: `${rect.width}px`, height: `${rect.height}px`,
    });
    const animation = sheet.animate([frame(from), frame(to)], {
      duration, easing: "cubic-bezier(.25,.6,.25,1)", fill: "forwards",
    });
    await animation.finished;
    Object.assign(sheet.style, frame(to));
    animation.cancel();
  }

  function waitForFold(zine, unfolding = false) {
    const coverIndex = getCoverIndex(zine);
    const duration = unfolding ? (coverIndex < 4 ? 1550 : 1250) : (coverIndex < 4 ? 1800 : 1450);
    return new Promise((resolve) => window.setTimeout(resolve, duration));
  }

  function unlockPage() {
    document.documentElement.style.overflow = previousOverflow;
  }

  function showPage(container, number) {
    container.replaceChildren();
    container.classList.toggle("has-page", number >= 1 && number <= 8);
    if (number < 1 || number > 8) return;
    const image = document.createElement("img");
    image.src = current.pages[number - 1];
    image.alt = `Página ${number} de ${current.title}`;
    image.draggable = false;
    container.append(image);
  }

  function update() {
    showPage(left, spread === 0 ? 0 : spread * 2);
    showPage(right, spread === 4 ? 0 : spread * 2 + 1);
    book.classList.toggle("is-cover", spread === 0);
    book.classList.toggle("is-back", spread === 4);
    previous.setAttribute("aria-disabled", String(spread === 0 || turning));
    next.setAttribute("aria-disabled", String(spread === 4 || turning));
    position.textContent = spread === 0 ? "Portada · 1 / 8" :
      spread === 4 ? "Contraportada · 8 / 8" : `${spread * 2}–${spread * 2 + 1} / 8`;
  }

  function prepareTurn(direction, target) {
    turning = true;
    update();
    if (direction > 0) {
      showPage(front, spread * 2 + 1);
      showPage(back, target * 2);
      showPage(right, target === 4 ? 0 : target * 2 + 1);
    } else {
      showPage(front, target * 2 + 1);
      showPage(back, spread * 2);
      showPage(left, target === 0 ? 0 : target * 2);
    }
    leaf.classList.add("is-visible", "is-dragging");
    leaf.style.transform = `translateZ(1px) rotateY(${direction > 0 ? rightAngle : leftAngle}deg) rotateX(0deg)`;
    let resolveTurn;
    turnFinished = new Promise((resolve) => { resolveTurn = resolve; });
    return resolveTurn;
  }

  function settleTurn(direction, target, commit, resolveTurn) {
    const angle = direction > 0
      ? (commit ? leftAngle : rightAngle)
      : (commit ? rightAngle : leftAngle);
    const finishTurn = () => {
      window.clearTimeout(timer);
      leaf.removeEventListener("transitionend", turnEndHandler);
      turnEndHandler = null;
      if (commit) spread = target;
      turning = false;
      leaf.classList.remove("is-visible", "is-dragging");
      leaf.style.removeProperty("transform");
      stage.classList.remove("is-dragging");
      update();
      resolveTurn();
    };
    turnEndHandler = (event) => {
      if (event.target === leaf && event.propertyName === "transform") finishTurn();
    };
    leaf.addEventListener("transitionend", turnEndHandler);
    void leaf.offsetWidth;
    leaf.classList.remove("is-dragging");
    leaf.style.transform = `translateZ(1px) rotateY(${angle}deg) rotateX(0deg)`;
    if (commit) {
      book.classList.toggle("is-cover", target === 0);
      book.classList.toggle("is-back", target === 4);
    }
    timer = window.setTimeout(finishTurn, 1000);
  }

  function turn(direction, target = spread + direction, closing = false) {
    if (turning || (!closing && phase !== "reading") || target < 0 || target > 4) {
      return Promise.resolve();
    }
    if (reducedMotion.matches) {
      spread = target;
      update();
      return Promise.resolve();
    }
    const resolveTurn = prepareTurn(direction, target);
    settleTurn(direction, target, true, resolveTurn);
    return turnFinished;
  }

  async function openZine(zine, card) {
    if (phase !== "grid") return;
    phase = "opening";
    activeCard = card;
    current = zine;
    spread = 0;
    title.textContent = zine.title;
    const source = zine.pdf || zine.image;
    download.href = source;
    download.download = source.split("/").pop();
    download.setAttribute("aria-label", `Descargar zine ${zine.title}`);
    update();
    previousOverflow = document.documentElement.style.overflow;
    const initialRect = card.querySelector(".zine-sheet").getBoundingClientRect();
    document.documentElement.style.overflow = "hidden";
    let overlay;
    try {
      if (!reducedMotion.matches) {
        const transition = makeTransition(card);
        overlay = transition.overlay;
        const sheet = transition.sheet;
        const sourceFlaps = card.querySelectorAll(".zine-sheet__flap--peek");
        sheet.querySelectorAll(".zine-sheet__flap--peek").forEach((flap, index) => {
          const transform = getComputedStyle(sourceFlaps[index]).transform;
          if (transform !== "none") {
            flap.animate([{ transform }, { transform: "none" }], {
              duration: 150, easing: "ease-out",
            });
          }
        });
        card.classList.add("is-in-transition");
        await moveSheet(sheet, initialRect, centeredSheetRect(), 280);
        sheet.classList.add("is-folded");
        await waitForFold(zine);
        dialog.classList.add("is-flat", "is-handoff");
        dialog.append(overlay);
        dialog.showModal();
        const cover = right.querySelector("img").getBoundingClientRect();
        await moveSheet(sheet, centeredSheetRect(), coverSheetRect(cover, zine));
        overlay.remove();
        dialog.classList.remove("is-handoff");
        void book.offsetWidth;
        dialog.classList.remove("is-flat");
        phase = "reading";
        (next.getClientRects().length ? next : download).focus({ preventScroll: true });
      } else {
        dialog.showModal();
        phase = "reading";
      }
    } catch (error) {
      if (overlay) overlay.remove();
      if (dialog.open) dialog.close();
      dialog.classList.remove("is-flat", "is-handoff");
      card.classList.remove("is-in-transition");
      unlockPage();
      phase = "grid";
      console.error("No se pudo abrir el zine:", error);
      section.querySelector(".zines__status").textContent = "No se pudo abrir el zine. Inténtalo de nuevo.";
      section.querySelector(".zines__status").hidden = false;
    }
  }

  async function closeZine() {
    if (phase !== "reading") return;
    phase = "closing";
    book.style.removeProperty("--tilt-x");
    book.style.removeProperty("--tilt-y");
    if (gesture) {
      const activeGesture = gesture;
      gesture = null;
      if (activeGesture.active && !reducedMotion.matches) {
        settleTurn(activeGesture.direction, activeGesture.target, false, activeGesture.resolve);
      }
      if (stage.hasPointerCapture(activeGesture.id)) stage.releasePointerCapture(activeGesture.id);
    }
    await turnFinished;
    if (spread > 0) await turn(-1, 0, true);

    let overlay;
    try {
      if (!reducedMotion.matches) {
        dialog.classList.add("is-flat");
        await new Promise((resolve) => window.setTimeout(resolve, 800));
        const cover = right.querySelector("img").getBoundingClientRect();
        const transition = makeTransition(activeCard);
        overlay = transition.overlay;
        const sheet = transition.sheet;
        sheet.classList.add("is-folded");
        const from = coverSheetRect(cover, current);
        Object.assign(sheet.style, {
          left: `${from.left}px`, top: `${from.top}px`,
          width: `${from.width}px`, height: `${from.height}px`,
        });
        void sheet.offsetWidth;
        dialog.close();
        await moveSheet(sheet, from, centeredSheetRect());
        sheet.classList.add("is-unfolding");
        sheet.classList.remove("is-folded");
        await waitForFold(current, true);
        await moveSheet(sheet, centeredSheetRect(), activeCard.querySelector(".zine-sheet").getBoundingClientRect());
      } else {
        dialog.close();
      }
    } catch (error) {
      if (dialog.open) dialog.close();
      console.error("No se pudo completar el desplegado del zine:", error);
      section.querySelector(".zines__status").textContent = "No se pudo completar la animación del zine.";
      section.querySelector(".zines__status").hidden = false;
    } finally {
      if (overlay) overlay.remove();
      dialog.classList.remove("is-flat", "is-handoff");
      activeCard.classList.remove("is-in-transition");
      unlockPage();
      phase = "grid";
      activeCard.focus({ preventScroll: true });
    }
  }

  previous.addEventListener("click", () => turn(-1));
  next.addEventListener("click", () => turn(1));
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeZine();
  });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) closeZine();
  });
  dialog.addEventListener("close", () => {
    window.clearTimeout(timer);
    if (turnEndHandler) leaf.removeEventListener("transitionend", turnEndHandler);
    turnEndHandler = null;
    turning = false;
    leaf.classList.remove("is-visible", "is-dragging");
    leaf.style.removeProperty("transform");
    stage.classList.remove("is-dragging");
  });
  dialog.addEventListener("keydown", (event) => {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      turn(event.key === "ArrowRight" ? 1 : -1);
    }
  });
  stage.addEventListener("pointerdown", (event) => {
    if (event.isPrimary && event.button === 0) suppressClick = false;
    if (phase === "reading" && !turning && event.isPrimary && event.button === 0 &&
        event.target.closest(".zine-book__page, .zine-book__leaf")) {
      gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, active: false };
    }
  });
  stage.addEventListener("pointermove", (event) => {
    if (!gesture && !turning && event.pointerType === "mouse" && !reducedMotion.matches) {
      const bounds = stage.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width - .5;
      const y = (event.clientY - bounds.top) / bounds.height - .5;
      book.style.setProperty("--tilt-x", `${Math.max(-4, Math.min(4, -y * 8))}deg`);
      book.style.setProperty("--tilt-y", `${Math.max(-6, Math.min(6, x * 12))}deg`);
    }
    if (!gesture || gesture.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (!gesture.active && Math.abs(dx) >= 10 && Math.abs(dx) > Math.abs(dy)) {
      gesture.moved = true;
      const direction = dx < 0 ? 1 : -1;
      const target = spread + direction;
      if (target < 0 || target > 4) return;
      gesture.active = true;
      gesture.direction = direction;
      gesture.target = target;
      gesture.progress = 0;
      if (event.isTrusted) stage.setPointerCapture(event.pointerId);
      if (!reducedMotion.matches) {
        gesture.resolve = prepareTurn(direction, target);
        stage.classList.add("is-dragging");
      }
    }
    if (gesture.active) {
      gesture.progress = Math.max(0, Math.min(1, -dx * gesture.direction / (stage.clientWidth / 2)));
      if (!reducedMotion.matches) {
        const angle = gesture.direction > 0
          ? rightAngle + (leftAngle - rightAngle) * gesture.progress
          : leftAngle + (rightAngle - leftAngle) * gesture.progress;
        const tilt = Math.max(-8, Math.min(8, -dy * .12));
        leaf.style.transform = `translateZ(1px) rotateY(${angle}deg) rotateX(${tilt}deg)`;
      }
    }
  });
  stage.addEventListener("pointerleave", () => {
    if (!gesture) {
      book.style.removeProperty("--tilt-x");
      book.style.removeProperty("--tilt-y");
    } else if (!gesture.active) {
      gesture = null;
    }
  });
  stage.addEventListener("pointerup", (event) => {
    if (!gesture || gesture.id !== event.pointerId) return;
    if (gesture.moved) suppressClick = true;
    if (gesture.active) {
      const distance = (gesture.x - event.clientX) * gesture.direction;
      const commit = distance >= Math.min(stage.clientWidth * .1, 45);
      if (reducedMotion.matches) {
        if (commit) turn(gesture.direction);
      } else {
        settleTurn(gesture.direction, gesture.target, commit, gesture.resolve);
      }
    }
    gesture = null;
  });
  stage.addEventListener("pointercancel", (event) => {
    if (!gesture || gesture.id !== event.pointerId) return;
    if (gesture.active && !reducedMotion.matches) {
      settleTurn(gesture.direction, gesture.target, false, gesture.resolve);
    }
    gesture = null;
  });
  stage.addEventListener("lostpointercapture", (event) => {
    if (event.target !== stage || !gesture || gesture.id !== event.pointerId) return;
    if (gesture.active && !reducedMotion.matches) {
      settleTurn(gesture.direction, gesture.target, false, gesture.resolve);
    }
    gesture = null;
  });
  stage.addEventListener("click", (event) => {
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    if (!event.target.closest(".zine-book__page, .zine-book__leaf")) {
      closeZine();
      return;
    }
    const bounds = stage.getBoundingClientRect();
    const direction = spread === 0 ? 1 : spread === 4 ? -1 :
      event.clientX < bounds.left + bounds.width / 2 ? -1 : 1;
    turn(direction);
  });

  function createLockedSheet(revealMs) {
    const sheet = document.createElement("div");
    sheet.className = "zine-sheet zine-sheet--locked";
    const eyebrow = document.createElement("span");
    eyebrow.className = "zine-sheet__locked-eyebrow";
    eyebrow.textContent = "Próximamente";
    const star = document.createElement("span");
    star.className = "zine-sheet__locked-star";
    star.setAttribute("aria-hidden", "true");
    star.textContent = "✳";
    const titleText = document.createElement("span");
    titleText.className = "zine-sheet__locked-title";
    titleText.textContent = "Zine oculto";
    const hint = document.createElement("span");
    hint.className = "zine-sheet__locked-time";
    hint.textContent = revealMs !== null
      ? `Disponible el ${formatMadridRevealDateTime(revealMs)} (Madrid)`
      : "Disponible 2 h antes de la sesión";
    sheet.append(eyebrow, star, titleText, hint);
    return sheet;
  }

  Promise.all([
    fetch("data/zines.json", { cache: "no-store" }).then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    }),
    fetch("data/sessions.json", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : []))
      .catch(() => []),
  ])
    .then(([zines, sessions]) => {
      if (!Array.isArray(zines)) throw new Error("El índice de zines debe ser un array.");
      zines.forEach((zine, index) => {
        if (!zine || typeof zine.title !== "string" ||
            typeof (zine.pdf || zine.image) !== "string" || !(zine.pdf || zine.image).trim() ||
            !Array.isArray(zine.pages) || zine.pages.length !== 8 ||
            zine.pages.some((page) => typeof page !== "string") ||
            (zine.layout !== undefined && (!Array.isArray(zine.layout) || zine.layout.length !== 8 ||
              zine.layout.some((number) => !Number.isInteger(number) || number < 1 || number > 8) ||
              new Set(zine.layout).size !== 8))) {
          throw new Error("Hay un zine con datos incompletos.");
        }
        const releaseEntry = resolveZineReleaseEntry(zine, sessions);
        const revealed = isEventRevealed(releaseEntry);
        const item = document.createElement("article");
        item.className = `zine-item${revealed ? "" : " zine-item--locked"}`;
        const label = document.createElement("span");
        label.textContent = zine.title;
        const frame = document.createElement("span");
        frame.className = "zine-card__frame";

        if (revealed) {
          const button = document.createElement("button");
          button.type = "button";
          button.className = "zine-card";
          frame.append(createSheet(zine));
          button.setAttribute("aria-label", `Abrir zine ${zine.title}`);
          button.append(frame, label);
          button.addEventListener("click", () => openZine(zine, button));
          item.append(button);
        } else {
          const card = document.createElement("div");
          card.className = "zine-card-locked";
          card.setAttribute("aria-disabled", "true");
          frame.append(createLockedSheet(getRevealTimestamp(releaseEntry)));
          card.append(frame, label);
          item.append(card);
        }

        observeZine(item, index);
        grid.append(item);
      });
      section.hidden = zines.length === 0;
      exploreZines.hidden = section.hidden;
    })
    .catch((error) => {
      console.error("No se pudieron cargar los zines:", error);
      section.hidden = false;
      exploreZines.hidden = false;
      const status = section.querySelector(".zines__status");
      status.textContent = "No se pudieron cargar los zines. Inténtalo de nuevo más tarde.";
      status.hidden = false;
    });
})();
