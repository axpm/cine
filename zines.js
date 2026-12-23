(() => {
  const section = document.querySelector("#zines");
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
  const pdfDownload = dialog.querySelector(".zine-dialog__pdf");
  const pngDownloads = dialog.querySelector(".zine-dialog__page-links");
  const pngDetails = dialog.querySelector(".zine-dialog__pages");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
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

  function createSheet(zine) {
    const sheet = document.createElement("div");
    sheet.className = "zine-sheet";
    sheet.setAttribute("aria-hidden", "true");
    const layout = zine.layout || defaultLayout;
    [layout.slice(0, 4), layout.slice(4)].forEach((numbers, rowIndex) => {
      const row = document.createElement("div");
      row.className = `zine-sheet__row zine-sheet__row--${rowIndex === 0 ? "top" : "bottom"}`;
      for (let halfIndex = 0; halfIndex < 2; halfIndex++) {
        const half = document.createElement("div");
        half.className = `zine-sheet__half zine-sheet__half--${halfIndex === 0 ? "left" : "right"}`;
        for (let panelIndex = 0; panelIndex < 2; panelIndex++) {
          const column = halfIndex * 2 + panelIndex;
          const panel = document.createElement("div");
          panel.className = `zine-sheet__panel zine-sheet__panel--${panelIndex === 0 ? "first" : "second"}`;
          if (column === 0) panel.classList.add("zine-sheet__panel--outer-left");
          if (column === 3) panel.classList.add("zine-sheet__panel--outer-right");
          const image = document.createElement("img");
          image.src = zine.pages[numbers[column] - 1];
          image.alt = "";
          image.draggable = false;
          panel.append(image);
          half.append(panel);
        }
        row.append(half);
      }
      sheet.append(row);
    });
    const cover = document.createElement("img");
    cover.className = "zine-sheet__cover";
    cover.src = zine.pages[0];
    cover.alt = "";
    sheet.append(cover);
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

  function coverSheetRect(rect) {
    return {
      left: rect.left - rect.width,
      top: rect.top - rect.height,
      width: rect.width * 4,
      height: rect.height * 2,
    };
  }

  function centeredCoverRect() {
    const width = Math.min(window.innerWidth * .4, window.innerHeight * .54 / 1.414, 300);
    const height = width * 1.414;
    return coverSheetRect({
      left: (window.innerWidth - width) / 2,
      top: (window.innerHeight - height) / 2,
      width,
      height,
    });
  }

  async function moveSheet(sheet, from, to) {
    const frame = (rect) => ({
      left: `${rect.left}px`, top: `${rect.top}px`,
      width: `${rect.width}px`, height: `${rect.height}px`,
    });
    const animation = sheet.animate([frame(from), frame(to)], {
      duration: 400, easing: "cubic-bezier(.25,.6,.25,1)", fill: "forwards",
    });
    await animation.finished;
    Object.assign(sheet.style, frame(to));
    animation.cancel();
  }

  function waitForFold() {
    return new Promise((resolve) => window.setTimeout(resolve, 1100));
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
    pdfDownload.href = zine.pdf;
    pdfDownload.download = zine.pdf.split("/").pop();
    pdfDownload.setAttribute("aria-label", `Descargar ${zine.title} en PDF`);
    pngDetails.open = false;
    pngDownloads.replaceChildren();
    zine.pages.forEach((url, index) => {
      const link = document.createElement("a");
      link.href = url;
      link.download = url.split("/").pop();
      link.textContent = `Página ${index + 1}`;
      pngDownloads.append(link);
    });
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
        card.classList.add("is-in-transition");
        await moveSheet(sheet, initialRect, centeredSheetRect());
        sheet.classList.add("is-folded");
        await waitForFold();
        await moveSheet(sheet, centeredSheetRect(), centeredCoverRect());
      }
      dialog.showModal();
      phase = "reading";
      if (overlay) overlay.remove();
    } catch (error) {
      if (overlay) overlay.remove();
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

    const cover = right.querySelector("img").getBoundingClientRect();
    let overlay;
    try {
      if (!reducedMotion.matches) {
        const transition = makeTransition(activeCard);
        overlay = transition.overlay;
        const sheet = transition.sheet;
        sheet.classList.add("is-folded");
        const from = coverSheetRect(cover);
        Object.assign(sheet.style, {
          left: `${from.left}px`, top: `${from.top}px`,
          width: `${from.width}px`, height: `${from.height}px`,
        });
        void sheet.offsetWidth;
        dialog.close();
        await moveSheet(sheet, from, centeredSheetRect());
        sheet.classList.add("is-unfolding");
        sheet.classList.remove("is-folded");
        await waitForFold();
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
    if (!gesture || gesture.id !== event.pointerId) return;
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

  fetch("data/zines.json")
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    })
    .then((zines) => {
      if (!Array.isArray(zines)) throw new Error("El índice de zines debe ser un array.");
      zines.forEach((zine) => {
        if (!zine || typeof zine.title !== "string" || typeof zine.pdf !== "string" ||
            !Array.isArray(zine.pages) || zine.pages.length !== 8 ||
            zine.pages.some((page) => typeof page !== "string") ||
            (zine.layout !== undefined && (!Array.isArray(zine.layout) || zine.layout.length !== 8 ||
              zine.layout.some((number) => !Number.isInteger(number) || number < 1 || number > 8) ||
              new Set(zine.layout).size !== 8))) {
          throw new Error("Hay un zine con datos incompletos.");
        }
        const item = document.createElement("article");
        item.className = "zine-item";
        const button = document.createElement("button");
        button.type = "button";
        button.className = "zine-card";
        const label = document.createElement("span");
        label.textContent = zine.title;
        button.setAttribute("aria-label", `Abrir zine ${zine.title}`);
        button.append(createSheet(zine), label);
        button.addEventListener("click", () => openZine(zine, button));
        item.append(button);
        grid.append(item);
      });
      section.hidden = zines.length === 0;
    })
    .catch((error) => {
      console.error("No se pudieron cargar los zines:", error);
      section.hidden = false;
      const status = section.querySelector(".zines__status");
      status.textContent = "No se pudieron cargar los zines. Inténtalo de nuevo más tarde.";
      status.hidden = false;
    });
})();
