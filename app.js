const grid = document.querySelector("#poster-grid");
const status = document.querySelector("#archive-status");
const count = document.querySelector("#archive-count");
const emptyState = document.querySelector("#empty-state");
const dialog = document.querySelector("#session-dialog");
const dialogClose = document.querySelector("#dialog-close");
const dialogPoster = document.querySelector("#dialog-poster");
const posterNote = document.querySelector("#poster-note");
const downloadButton = document.querySelector("#download-button");
const dialogTitle = document.querySelector("#dialog-title");
const selectedFilm = document.querySelector("#selected-film");
const candidateList = document.querySelector("#candidate-list");
const candidateCount = document.querySelector("#candidate-count");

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
  if (typeof session.poster !== "string" || !session.poster.startsWith("posters/") || session.poster.includes("..")) {
    throw new Error(`${location}: el cartel debe estar dentro de la carpeta posters/.`);
  }
  if (session.posterIsMockup !== undefined && typeof session.posterIsMockup !== "boolean") {
    throw new Error(`${location}: posterIsMockup debe ser verdadero o falso.`);
  }
  if (session.posterNote !== undefined && typeof session.posterNote !== "string") {
    throw new Error(`${location}: la nota del cartel debe ser texto.`);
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

function createCandidate(film, isSelected) {
  const item = document.createElement("li");
  const link = document.createElement("a");
  link.className = "candidate-link";
  if (isSelected) {
    link.classList.add("candidate-link--selected");
  }
  link.href = film.letterboxd;
  link.target = "_blank";
  link.rel = "noopener noreferrer";

  const title = document.createElement("span");
  title.textContent = film.title;

  const arrow = document.createElement("span");
  arrow.className = "candidate-link__arrow";
  arrow.setAttribute("aria-hidden", "true");
  arrow.textContent = "↗";

  link.append(title);
  if (isSelected) {
    const status = document.createElement("span");
    status.className = "candidate-link__status";
    status.textContent = "Elegida";
    link.append(status);
  }
  link.append(arrow);
  item.append(link);
  return item;
}

function openSession(session) {
  const selected = session.selected;
  dialogPoster.src = session.poster;
  dialogPoster.alt = `Cartel de ${session.title}`;
  downloadButton.href = session.poster;
  downloadButton.download = session.posterIsMockup
    ? `${session.id}-cartel.png`
    : session.poster.split("/").pop();
  dialogTitle.textContent = session.title;
  posterNote.hidden = !session.posterNote;
  posterNote.textContent = session.posterNote ?? "";

  const selectedTitle = selectedFilm.querySelector(".selected-film__title");
  selectedTitle.textContent = selected.title;
  selectedFilm.href = selected.letterboxd;

  candidateList.replaceChildren();
  session.candidates.forEach((film) => {
    const isSelected = film.letterboxd === selected.letterboxd;
    candidateList.append(createCandidate(film, isSelected));
  });
  candidateCount.textContent = `${session.candidates.length} ${
    session.candidates.length === 1 ? "película" : "películas"
  }`;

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
