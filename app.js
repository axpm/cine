const grid = document.querySelector("#poster-grid");
const status = document.querySelector("#archive-status");
const count = document.querySelector("#archive-count");
const emptyState = document.querySelector("#empty-state");
const nextEvent = document.querySelector("#next-event");
const nextEventPoster = document.querySelector("#next-event-poster");
const nextEventTitle = document.querySelector("#next-event-title");
const nextEventDate = document.querySelector("#next-event-date");
const nextEventLocation = document.querySelector("#next-event-location");
const nextEventFilm = document.querySelector("#next-event-film");
const posterReveal = document.querySelector("#poster-reveal");
let observePosterCard = () => {};
let closeRevealedCard = null;

function setupMotion() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }

  document.body.classList.add("motion-ready");

  const parallaxItems = [...document.querySelectorAll("[data-parallax]")];
  let frame = 0;

  function updateParallax() {
    frame = 0;
    const scrollY = window.scrollY;
    const positions = parallaxItems.map((item) =>
      item.getBoundingClientRect().top + scrollY - (parseFloat(item.style.getPropertyValue("--parallax-y")) || 0)
    );
    parallaxItems.forEach((item, index) => {
      const speed = Number(item.dataset.parallax);
      const offset = Math.max(-20, Math.min(20, (scrollY + window.innerHeight / 2 - positions[index]) * speed));
      item.style.setProperty("--parallax-y", `${offset}px`);
    });
  }

  function scheduleParallax() {
    if (!frame) {
      frame = window.requestAnimationFrame(updateParallax);
    }
  }

  window.addEventListener("scroll", scheduleParallax, { passive: true });
  window.addEventListener("resize", scheduleParallax, { passive: true });
  scheduleParallax();

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -35px 0px" });

    observePosterCard = (card, index) => {
      card.classList.add("poster-card--reveal");
      card.style.setProperty("--reveal-delay", `${(index % 6) * 65}ms`);
      observer.observe(card);
    };
  }
}

function isLetterboxdUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && (url.hostname === "letterboxd.com" || url.hostname === "www.letterboxd.com");
  } catch {
    return false;
  }
}

function validateFilm(film, location) {
  if (!film || typeof film.title !== "string" || !film.title.trim() || !isLetterboxdUrl(film.letterboxd)) {
    throw new Error(`${location}: cada película necesita título y un enlace HTTPS de Letterboxd.`);
  }
}

function isValidIsoDate(value) {
  const match = typeof value === "string" ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null;
  if (!match) {
    return false;
  }

  const [year, month, day] = match.slice(1).map(Number);
  if (month < 1 || month > 12 || day < 1) {
    return false;
  }

  const monthEnd = new Date(0);
  monthEnd.setUTCFullYear(year, month, 0);
  return day <= monthEnd.getUTCDate();
}

function validateSession(session, index) {
  const location = `Sesión ${index + 1}`;
  if (!session || typeof session.id !== "string" || !session.id.trim()) {
    throw new Error(`${location}: falta un identificador.`);
  }
  if (typeof session.title !== "string" || !session.title.trim()) {
    throw new Error(`${location}: falta el título mensual.`);
  }
  if (!isValidIsoDate(session.date)) {
    throw new Error(`${location}: la fecha debe usar el formato AAAA-MM-DD.`);
  }
  if (typeof session.poster !== "string" || !/^posters\/\d{4}-(0[1-9]|1[0-2])-[a-z0-9]+(?:-[a-z0-9]+)*\.(jpe?g|png)$/i.test(session.poster)) {
    throw new Error(`${location}: el cartel debe seguir el formato posters/AAAA-MM-mes.jpg o .png.`);
  }
  if (session.pdf !== undefined && (typeof session.pdf !== "string" || !/^posters\/[^/]+\.pdf$/i.test(session.pdf))) {
    throw new Error(`${location}: el PDF debe ser un archivo PDF dentro de posters/.`);
  }
  const posterFilename = session.poster.split("/").pop();
  const posterBasename = posterFilename.replace(/\.(jpe?g|png)$/i, "");
  if (!posterBasename.startsWith(`${session.date.slice(0, 7)}-`)) {
    throw new Error(`${location}: el nombre del cartel debe empezar por el año y mes de la sesión.`);
  }
  if (session.pdf !== undefined && session.pdf.split("/").pop().replace(/\.pdf$/i, "") !== posterBasename) {
    throw new Error(`${location}: la imagen y el PDF deben compartir el mismo nombre base.`);
  }
  if (session.posterIsMockup !== undefined && typeof session.posterIsMockup !== "boolean") {
    throw new Error(`${location}: posterIsMockup debe ser verdadero o falso.`);
  }
  if (session.posterNote !== undefined && typeof session.posterNote !== "string") {
    throw new Error(`${location}: la nota del cartel debe ser texto.`);
  }
  if (session.location !== undefined && typeof session.location !== "string") {
    throw new Error(`${location}: el lugar debe ser texto.`);
  }
  validateFilm(session.selected, `${location}, película elegida`);
  if (!Array.isArray(session.candidates) || session.candidates.length === 0) {
    throw new Error(`${location}: añade al menos una película candidata.`);
  }
  session.candidates.forEach((film, filmIndex) => validateFilm(film, `${location}, candidata ${filmIndex + 1}`));
  if (!session.candidates.some((film) => film.letterboxd === session.selected.letterboxd)) {
    throw new Error(`${location}: incluye la película elegida también en la lista de candidatas.`);
  }
}

function createFilmLink(film, isSelected = false) {
  const link = document.createElement("a");
  link.className = isSelected ? "poster-card__selected-film" : "poster-card__candidate";
  link.href = film.letterboxd;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = film.title;
  if (isSelected) {
    const mark = document.createElement("span");
    mark.className = "poster-card__selected-mark";
    mark.setAttribute("aria-hidden", "true");
    mark.textContent = "✓";
    link.prepend(mark);
  }
  return link;
}

function createDownloadLink(url, label, filename, secondary = false) {
  const link = document.createElement("a");
  link.className = `poster-card__download${secondary ? " poster-card__download--secondary" : ""}`;
  link.href = url;
  link.download = filename;
  link.textContent = label;
  return link;
}

function waitForTransition(element, propertyName, timeout) {
  return new Promise((resolve) => {
    const finish = (event) => {
      if (event && (event.target !== element || event.propertyName !== propertyName)) {
        return;
      }
      element.removeEventListener("transitionend", finish);
      window.clearTimeout(timer);
      resolve();
    };

    const timer = window.setTimeout(finish, timeout);
    element.addEventListener("transitionend", finish);
  });
}

function formatSessionDate(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(year, month - 1, day));
}

function renderNextEvent(session) {
  if (!session) {
    nextEvent.hidden = true;
    return;
  }

  nextEventPoster.src = session.poster;
  nextEventPoster.alt = `Cartel de ${session.title}`;
  nextEventTitle.textContent = session.title;
  nextEventDate.textContent = formatSessionDate(session.date);
  nextEventLocation.textContent = session.location?.trim() || "Por confirmar";
  nextEventFilm.textContent = session.selected.title;
  nextEvent.hidden = false;
}

function createCard(session, isLatest) {
  const card = document.createElement("article");
  card.className = "poster-card";

  const flip = document.createElement("div");
  flip.className = "poster-card__flip";

  const flipInner = document.createElement("div");
  flipInner.className = "poster-card__flip-inner";

  const edges = ["left", "right", "top", "bottom"].map((side) => {
    const edge = document.createElement("span");
    edge.className = `poster-card__edge poster-card__edge--${side}`;
    edge.setAttribute("aria-hidden", "true");
    return edge;
  });

  const front = document.createElement("button");
  front.className = "poster-card__face poster-card__front";
  front.type = "button";
  front.setAttribute("aria-expanded", "false");
  front.setAttribute("aria-controls", `session-info-${session.id}`);
  front.setAttribute("aria-label", `Abrir cartel de ${session.title}`);

  const image = document.createElement("img");
  image.className = "poster-card__image";
  image.src = session.poster;
  image.alt = `Cartel de ${session.title}`;
  image.loading = "lazy";
  image.draggable = false;
  front.append(image);

  if (isLatest) {
    front.id = "cartel-reciente";
    const badge = document.createElement("span");
    badge.className = "poster-card__badge";
    badge.textContent = "Última sesión";
    front.append(badge);
  }

  const flipFront = document.createElement("button");
  flipFront.className = "poster-card__flip-front";
  flipFront.type = "button";
  flipFront.setAttribute("aria-label", `Dar la vuelta al cartel de ${session.title}`);
  flipFront.setAttribute("aria-controls", `session-info-${session.id}`);
  flipFront.setAttribute("aria-expanded", "false");
  flipFront.textContent = "↻";
  flipFront.hidden = true;

  const back = document.createElement("div");
  back.className = "poster-card__face poster-card__back";
  back.id = `session-info-${session.id}`;
  back.setAttribute("aria-hidden", "true");
  back.inert = true;

  const backHeader = document.createElement("div");
  backHeader.className = "poster-card__back-header";

  const title = document.createElement("h3");
  title.className = "poster-card__back-title";
  title.id = `session-title-${session.id}`;
  title.textContent = session.title;

  const flipBack = document.createElement("button");
  flipBack.className = "poster-card__flip-back";
  flipBack.type = "button";
  flipBack.setAttribute("aria-label", `Volver al cartel de ${session.title}`);
  flipBack.textContent = "↻";
  backHeader.append(title, flipBack);

  const selectedLabel = document.createElement("p");
  selectedLabel.className = "poster-card__label";
  selectedLabel.textContent = "La elegida";

  const selected = createFilmLink(session.selected, true);

  const candidateLabel = document.createElement("p");
  candidateLabel.className = "poster-card__label poster-card__label--candidates";
  candidateLabel.textContent = "También estuvieron sobre la mesa";

  const candidates = document.createElement("ul");
  candidates.className = "poster-card__candidates";
  session.candidates
    .filter((film) => film.letterboxd !== session.selected.letterboxd)
    .forEach((film) => {
      const item = document.createElement("li");
      item.append(createFilmLink(film));
      candidates.append(item);
    });

  const downloads = document.createElement("div");
  downloads.className = "poster-card__downloads";
  const imageExtension = session.poster.split(".").pop();
  const imageFilename = session.posterIsMockup
    ? `${session.id}-cartel.${imageExtension}`
    : session.poster.split("/").pop();
  downloads.append(createDownloadLink(session.poster, "↓ Imagen", imageFilename));
  if (session.pdf) {
    downloads.append(createDownloadLink(session.pdf, "↓ PDF", session.pdf.split("/").pop(), true));
  }

  back.append(backHeader, selectedLabel, selected, candidateLabel, candidates);
  if (session.posterNote) {
    const note = document.createElement("p");
    note.className = "poster-card__note";
    note.textContent = session.posterNote;
    back.append(note);
  }
  back.append(downloads);
  flipInner.append(...edges, front, flipFront, back);
  flip.append(flipInner);

  const meta = document.createElement("div");
  meta.className = "poster-card__meta";
  const month = document.createElement("span");
  month.className = "poster-card__month";
  month.textContent = session.title;
  const film = document.createElement("span");
  film.className = "poster-card__film";
  film.textContent = session.selected.title;
  meta.append(month, film);

  let placeholder;
  let isClosing = false;
  let openingAnimation;
  let gestureStart;
  let suppressClick = false;
  let rotation = 0;
  let lastDirection = 1;
  let scrollPosition;

  function setFlipped(isFlipped, direction = isFlipped ? 1 : -1, targetRotation = rotation + direction * 180) {
    if (isClosing) {
      return;
    }
    if (targetRotation !== rotation) {
      lastDirection = Math.sign(targetRotation - rotation);
    }
    rotation = targetRotation;
    flipInner.style.setProperty("--flip-rotation", `${rotation}deg`);
    flipInner.style.removeProperty("--tilt-x");
    card.classList.toggle("is-flipped", isFlipped);
    front.inert = isFlipped;
    front.setAttribute("aria-hidden", String(isFlipped));
    flipFront.inert = isFlipped;
    flipFront.setAttribute("aria-hidden", String(isFlipped));
    flipFront.setAttribute("aria-expanded", String(isFlipped));
    back.inert = !isFlipped;
    back.setAttribute("aria-hidden", String(!isFlipped));
    (isFlipped ? flipBack : flipFront).focus({ preventScroll: true });
  }

  function openCard() {
    if (!posterReveal.open) {
      const origin = flip.getBoundingClientRect();
      scrollPosition = { x: window.scrollX, y: window.scrollY };
      document.body.style.setProperty("--poster-scroll-top", `${-scrollPosition.y}px`);
      document.body.style.setProperty(
        "--poster-scrollbar-width",
        `${window.innerWidth - document.documentElement.clientWidth}px`
      );
      document.documentElement.classList.add("poster-scroll-locked");
      document.body.classList.add("poster-scroll-locked");
      placeholder = document.createElement("div");
      placeholder.className = "poster-card-placeholder";
      placeholder.setAttribute("aria-hidden", "true");
      placeholder.inert = true;
      placeholder.style.height = `${card.offsetHeight}px`;
      card.replaceWith(placeholder);

      card.classList.add("is-visible");
      front.setAttribute("aria-expanded", "true");
      front.setAttribute("aria-label", `Dar la vuelta al cartel de ${session.title}`);
      flipFront.hidden = false;
      posterReveal.setAttribute("aria-label", session.title);
      posterReveal.replaceChildren(card);
      closeRevealedCard = closeCard;
      posterReveal.showModal();
      flipFront.focus({ preventScroll: true });
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const destination = flip.getBoundingClientRect();
        const deltaX = origin.left + origin.width / 2 - (destination.left + destination.width / 2);
        const deltaY = origin.top + origin.height / 2 - (destination.top + destination.height / 2);
        openingAnimation = card.animate([
          {
            opacity: .85,
            transform: `translate(${deltaX}px, ${deltaY}px) scale(${origin.width / destination.width}, ${origin.height / destination.height}) rotate(-3deg)`,
          },
          {
            opacity: 1,
            transform: "translate(0px, 0px) scale(1, 1) rotate(0deg)",
          },
        ], {
          duration: 680,
          easing: "cubic-bezier(.16, 1, .3, 1)",
        });
      }
    }
  }

  async function closeCard() {
    if (isClosing) {
      return;
    }
    isClosing = true;
    gestureStart = null;
    flip.classList.remove("is-dragging");
    flipInner.style.removeProperty("--tilt-x");
    flipInner.style.setProperty("--flip-rotation", `${rotation}deg`);
    if (openingAnimation) {
      openingAnimation.finish();
      openingAnimation = null;
    }

    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      if (card.classList.contains("is-flipped")) {
        const flipTransition = waitForTransition(flipInner, "transform", 800);
        rotation += lastDirection * 180;
        flipInner.style.setProperty("--flip-rotation", `${rotation}deg`);
        card.classList.add("is-closing");
        await flipTransition;
      }

      if (placeholder?.isConnected) {
        const start = card.getBoundingClientRect();
        const slot = placeholder.getBoundingClientRect();
        const targetWidth = slot.width;
        const targetHeight = targetWidth * 4 / 3;
        const deltaX = slot.left + targetWidth / 2 - (start.left + start.width / 2);
        const deltaY = slot.top + targetHeight / 2 - (start.top + start.height / 2);
        const returnTransition = waitForTransition(card, "transform", 500);
        card.classList.add("is-returning");
        card.style.setProperty("--return-transform", "translate(0px, 0px) scale(1)");
        void card.offsetWidth;
        card.style.setProperty(
          "--return-transform",
          `translate(${deltaX}px, ${deltaY}px) scale(${targetWidth / start.width})`
        );
        posterReveal.classList.add("is-closing");
        await returnTransition;
      }
    }

    posterReveal.close();
    posterReveal.classList.remove("is-closing");
    posterReveal.removeAttribute("aria-label");
    flipInner.style.transition = "none";
    card.classList.remove("is-flipped", "is-closing", "is-returning");
    rotation = 0;
    lastDirection = 1;
    flipInner.style.removeProperty("--flip-rotation");
    flipInner.style.removeProperty("--tilt-x");
    flipInner.style.removeProperty("--shine-x");
    flipInner.style.removeProperty("--shine-y");
    void flipInner.offsetWidth;
    flipInner.style.removeProperty("transition");
    card.style.removeProperty("--return-transform");
    front.setAttribute("aria-expanded", "false");
    front.setAttribute("aria-label", `Abrir cartel de ${session.title}`);
    front.removeAttribute("aria-hidden");
    front.inert = false;
    flipFront.hidden = true;
    flipFront.inert = false;
    flipFront.removeAttribute("aria-hidden");
    flipFront.setAttribute("aria-expanded", "false");
    back.setAttribute("aria-hidden", "true");
    back.inert = true;
    if (placeholder?.isConnected) {
      placeholder.replaceWith(card);
    }
    placeholder = null;
    isClosing = false;
    closeRevealedCard = null;
    document.documentElement.classList.remove("poster-scroll-locked");
    document.body.classList.remove("poster-scroll-locked");
    document.body.style.removeProperty("--poster-scroll-top");
    document.body.style.removeProperty("--poster-scrollbar-width");
    window.scrollTo({ left: scrollPosition.x, top: scrollPosition.y, behavior: "instant" });
    scrollPosition = null;
    front.focus({ preventScroll: true });
  }

  front.addEventListener("click", () => {
    if (posterReveal.open) {
      setFlipped(true);
    } else {
      openCard();
    }
  });
  flipFront.addEventListener("click", () => setFlipped(true));
  flipBack.addEventListener("click", () => setFlipped(false));

  flip.addEventListener("pointerdown", (event) => {
    if (posterReveal.open && !isClosing && event.isPrimary && event.button === 0 &&
        !event.target.closest(".poster-card__flip-front, .poster-card__flip-back") &&
        !(event.pointerType === "mouse" && event.target.closest(".poster-card__back a"))) {
      gestureStart = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        active: false,
        reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      };
    }
  });
  flip.addEventListener("pointermove", (event) => {
    if (posterReveal.open && event.pointerType === "mouse" && !card.classList.contains("is-flipped")) {
      const bounds = flip.getBoundingClientRect();
      flipInner.style.setProperty("--shine-x", `${Math.max(0, Math.min(100, (event.clientX - bounds.left) / bounds.width * 100))}%`);
      flipInner.style.setProperty("--shine-y", `${Math.max(0, Math.min(100, (event.clientY - bounds.top) / bounds.height * 100))}%`);
    }
    if (!gestureStart || gestureStart.id !== event.pointerId) {
      return;
    }
    const dx = event.clientX - gestureStart.x;
    const dy = event.clientY - gestureStart.y;
    if (!gestureStart.active && Math.hypot(dx, dy) >= 10) {
      gestureStart.active = true;
      if (!flip.hasPointerCapture(event.pointerId)) {
        flip.setPointerCapture(event.pointerId);
      }
      flip.classList.add("is-dragging");
    }
    if (gestureStart.active && !gestureStart.reducedMotion) {
      flipInner.style.setProperty("--flip-rotation", `${rotation + dx * 1.5}deg`);
      flipInner.style.setProperty("--tilt-x", `${Math.max(-35, Math.min(35, -dy * 0.3))}deg`);
      const bounds = flip.getBoundingClientRect();
      flipInner.style.setProperty("--shine-x", `${Math.max(0, Math.min(100, (event.clientX - bounds.left) / bounds.width * 100))}%`);
      flipInner.style.setProperty("--shine-y", `${Math.max(0, Math.min(100, (event.clientY - bounds.top) / bounds.height * 100))}%`);
    }
  });
  flip.addEventListener("pointerup", (event) => {
    if (!gestureStart || gestureStart.id !== event.pointerId) {
      return;
    }
    const dx = event.clientX - gestureStart.x;
    const dy = event.clientY - gestureStart.y;
    const active = gestureStart.active;
    const reducedMotion = gestureStart.reducedMotion;
    gestureStart = null;
    flip.classList.remove("is-dragging");
    if (active) {
      suppressClick = true;
      window.setTimeout(() => { suppressClick = false; }, 0);
      const target = reducedMotion
        ? rotation + (Math.abs(dx) >= 55 && Math.abs(dx) > Math.abs(dy) * 1.5 ? Math.sign(dx) * 180 : 0)
        : Math.round((rotation + dx * 1.5) / 180) * 180;
      const isFlipped = Math.abs(target / 180 % 2) === 1;
      setFlipped(isFlipped, Math.sign(dx) || lastDirection, target);
    }
  });
  flip.addEventListener("pointercancel", (event) => {
    if (!gestureStart || gestureStart.id !== event.pointerId) {
      return;
    }
    gestureStart = null;
    flip.classList.remove("is-dragging");
    flipInner.style.setProperty("--flip-rotation", `${rotation}deg`);
    flipInner.style.removeProperty("--tilt-x");
  });
  flip.addEventListener("click", (event) => {
    if (suppressClick) {
      suppressClick = false;
      event.preventDefault();
      event.stopPropagation();
    }
  }, true);

  card.append(flip, meta);
  return card;
}

posterReveal.addEventListener("cancel", (event) => {
  event.preventDefault();
  closeRevealedCard?.();
});

let pointerDownTarget = null;

document.addEventListener("pointerdown", (event) => {
  pointerDownTarget = event.target;
});

document.addEventListener("click", (event) => {
  const clickedBackdrop = event.target === posterReveal && pointerDownTarget === posterReveal;
  pointerDownTarget = null;
  if (clickedBackdrop) {
    closeRevealedCard?.();
  }
}, true);

async function loadSessions() {
  try {
    const response = await fetch("./data/sessions.json", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`No se pudo cargar data/sessions.json (HTTP ${response.status}).`);
    }
    const sessions = await response.json();
    if (!Array.isArray(sessions)) {
      throw new Error("data/sessions.json debe contener una lista de sesiones.");
    }
    sessions.forEach(validateSession);
    sessions.sort((a, b) => b.date.localeCompare(a.date));

    renderNextEvent(sessions[0]);
    grid.replaceChildren(...sessions.map((session, index) => {
      const card = createCard(session, index === 0);
      observePosterCard(card, index);
      return card;
    }));
    count.textContent = `${sessions.length} ${sessions.length === 1 ? "sesión" : "sesiones"}`;
    emptyState.hidden = sessions.length > 0;
    status.textContent = "";
  } catch (error) {
    status.classList.add("archive__status--error");
    status.textContent = `No se pudo mostrar el archivo: ${error.message}`;
    count.textContent = "";
    emptyState.hidden = true;
  }
}

setupMotion();
loadSessions();
