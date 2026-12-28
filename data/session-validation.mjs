const posterPattern = /^posters\/(\d{4})\/(0[1-9]|1[0-2])-([a-z0-9]+(?:-[a-z0-9]+)*)\/\1-\2-\3\.(jpe?g|png)$/i;

function isValidIsoDate(value) {
  const match = typeof value === "string" ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null;
  if (!match) {
    return false;
  }

  const [, year, month, day] = match.map(Number);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
}

function validateFilm(film, location) {
  if (!film || typeof film.title !== "string" || !film.title.trim()) {
    throw new Error(`${location}: cada película necesita un título.`);
  }

  try {
    const url = new URL(film.letterboxd);
    if (url.protocol !== "https:" || !["letterboxd.com", "www.letterboxd.com", "boxd.it"].includes(url.hostname)) {
      throw new Error();
    }
  } catch {
    throw new Error(`${location}: cada película necesita un enlace HTTPS de Letterboxd.`);
  }
}

function validateSession(session, index, ids) {
  const location = `Sesión ${index + 1}`;
  if (!session || typeof session.id !== "string" || !session.id.trim()) {
    throw new Error(`${location}: falta un identificador.`);
  }
  if (ids.has(session.id)) {
    throw new Error(`${location}: el identificador "${session.id}" está duplicado.`);
  }
  ids.add(session.id);
  if (typeof session.title !== "string" || !session.title.trim()) {
    throw new Error(`${location}: falta el título.`);
  }
  if (!isValidIsoDate(session.date)) {
    throw new Error(`${location}: la fecha debe ser válida y usar el formato AAAA-MM-DD.`);
  }

  if (session.time !== undefined &&
      (typeof session.time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(session.time))) {
    throw new Error(`${location}: la hora debe usar el formato HH:MM.`);
  }

  const hasPoster = session.poster !== undefined;
  if (hasPoster) {
    const posterMatch = typeof session.poster === "string" ? posterPattern.exec(session.poster) : null;
    if (!posterMatch || `${posterMatch[1]}-${posterMatch[2]}` !== session.date.slice(0, 7)) {
      throw new Error(`${location}: el cartel debe estar en posters/AAAA/MM-evento/AAAA-MM-evento.jpg o .png, con el año/mes de la sesión.`);
    }
    if (session.pdf !== undefined &&
        (typeof session.pdf !== "string" ||
         session.pdf !== session.poster.replace(/\.(jpe?g|png)$/i, ".pdf"))) {
      throw new Error(`${location}: el PDF debe estar junto al cartel y compartir su nombre base.`);
    }
  } else if (session.pdf !== undefined) {
    throw new Error(`${location}: no puedes incluir un PDF sin un cartel.`);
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

  if (hasPoster || session.selected !== undefined) {
    validateFilm(session.selected, `${location}, película elegida`);
  }
  if (hasPoster || session.candidates !== undefined) {
    if (!Array.isArray(session.candidates) || (hasPoster && session.candidates.length === 0)) {
      throw new Error(`${location}: añade al menos una película candidata.`);
    }
    session.candidates.forEach((film, filmIndex) => validateFilm(film, `${location}, candidata ${filmIndex + 1}`));
  }
  if (session.selected !== undefined && Array.isArray(session.candidates) &&
      !session.candidates.some((film) => film.letterboxd === session.selected.letterboxd)) {
    throw new Error(`${location}: incluye la película elegida también en la lista de candidatas.`);
  }
}

export function validateSessions(sessions) {
  if (!Array.isArray(sessions)) {
    throw new Error("data/sessions.json debe contener una lista de sesiones.");
  }

  const ids = new Set();
  sessions.forEach((session, index) => validateSession(session, index, ids));
}
