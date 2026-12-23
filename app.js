const grid = document.querySelector("#poster-grid");
const status = document.querySelector("#archive-status");
const count = document.querySelector("#archive-count");
const emptyState = document.querySelector("#empty-state");
const dialog = document.querySelector("#session-dialog");
const dialogClose = document.querySelector("#dialog-close");
const dialogPoster = document.querySelector("#dialog-poster");
const posterNote = document.querySelector("#poster-note");
const imageDownloadButton = document.querySelector("#image-download-button");
const pdfDownloadButton = document.querySelector("#pdf-download-button");
const dialogTitle = document.querySelector("#dialog-title");
const selectedFilm = document.querySelector("#selected-film");
const candidateList = document.querySelector("#candidate-list");
const candidateCount = document.querySelector("#candidate-count");
const nextEvent = document.querySelector("#next-event");
const nextEventPoster = document.querySelector("#next-event-poster");
const nextEventTitle = document.querySelector("#next-event-title");
const nextEventDate = document.querySelector("#next-event-date");
const nextEventLocation = document.querySelector("#next-event-location");
const nextEventFilm = document.querySelector("#next-event-film");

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

function createCard(session, isLatest) {
  const button = document.createElement("button");
  button.className = "poster-card";
  button.type = "button";
  button.setAttribute("aria-label", `Ver cartel de ${session.title}. Película elegida: ${session.selected.title}`);

  const imageWrap = document.createElement("span");
  imageWrap.className = "poster-card__image-wrap";

  const image = document.createElement("img");
  image.className = "poster-card__image";
  image.src = session.poster;
  image.alt = `Cartel de ${session.title}`;
  image.loading = "lazy";
  imageWrap.append(image);

  if (isLatest) {
    const badge = document.createElement("span");
    badge.className = "poster-card__badge";
    badge.textContent = "Última sesión";
    imageWrap.append(badge);
  }

  const meta = document.createElement("span");
  meta.className = "poster-card__meta";

  const month = document.createElement("span");
  month.className = "poster-card__month";
  month.textContent = session.title;

  const film = document.createElement("span");
  film.className = "poster-card__film";
  film.textContent = session.selected.title;

  meta.append(month, film);
  button.append(imageWrap, meta);
  button.addEventListener("click", () => openSession(session));
  return button;
}

function createCandidate(film) {
  const item = document.createElement("li");
  const link = document.createElement("a");
  link.className = "candidate-link";
  link.href = film.letterboxd;
  link.target = "_blank";
  link.rel = "noopener noreferrer";

  const title = document.createElement("span");
  title.textContent = film.title;

  const arrow = document.createElement("span");
  arrow.className = "candidate-link__arrow";
  arrow.setAttribute("aria-hidden", "true");
  arrow.textContent = "↗";

  link.append(title, arrow);
  item.append(link);
  return item;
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

function openSession(session) {
  const selected = session.selected;
  dialogPoster.src = session.poster;
  dialogPoster.alt = `Cartel de ${session.title}`;
  imageDownloadButton.href = session.poster;
  const imageExtension = session.poster.split(".").pop();
  imageDownloadButton.download = session.posterIsMockup
    ? `${session.id}-cartel.${imageExtension}`
    : session.poster.split("/").pop();
  pdfDownloadButton.hidden = !session.pdf;
  if (session.pdf) {
    pdfDownloadButton.href = session.pdf;
    pdfDownloadButton.download = session.pdf.split("/").pop();
  } else {
    pdfDownloadButton.removeAttribute("href");
    pdfDownloadButton.removeAttribute("download");
  }
  dialogTitle.textContent = session.title;
  posterNote.hidden = !session.posterNote;
  posterNote.textContent = session.posterNote ?? "";

  const selectedTitle = selectedFilm.querySelector(".selected-film__title");
  selectedTitle.textContent = selected.title;
  selectedFilm.href = selected.letterboxd;

  candidateList.replaceChildren();
  const otherCandidates = session.candidates.filter((film) => film.letterboxd !== selected.letterboxd);
  otherCandidates.forEach((film) => candidateList.append(createCandidate(film)));
  candidateCount.textContent = otherCandidates.length
    ? `${otherCandidates.length} ${otherCandidates.length === 1 ? "otra candidata" : "otras candidatas"}`
    : "sin otras candidatas";

  dialog.showModal();
}

dialogClose.addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) {
    dialog.close();
  }
});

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
    grid.replaceChildren(...sessions.map((session, index) => createCard(session, index === 0)));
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

loadSessions();
