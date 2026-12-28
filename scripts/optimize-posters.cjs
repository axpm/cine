const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");

const repositoryRoot = path.resolve(__dirname, "..");
const sessionsPath = path.join(repositoryRoot, "data", "sessions.json");

async function main() {
  const { validateSessions } = await import("../data/session-validation.mjs");
  const sessions = JSON.parse(fs.readFileSync(sessionsPath, "utf8"));
  validateSessions(sessions);

  for (const session of sessions) {
    if (!session.poster) {
      continue;
    }
    const source = path.resolve(repositoryRoot, session.poster);
    const preview = path.resolve(repositoryRoot, session.poster.replace(/\.(jpe?g|png)$/i, "-preview.webp"));
    if (!fs.existsSync(source) || !fs.statSync(source).isFile()) {
      throw new Error(`No se encontró el cartel original "${session.poster}".`);
    }
    const image = sharp(source);
    const metadata = await image.metadata();
    if (!metadata.width || !metadata.height) {
      throw new Error(`No se pudieron leer las dimensiones de "${session.poster}".`);
    }

    await image
      .rotate()
      .resize({ width: 640, height: 860, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 78 })
      .toFile(preview);

    const previewSize = fs.statSync(preview).size;
    console.log(`${session.poster} -> ${path.relative(repositoryRoot, preview)} (${previewSize} bytes)`);
  }
}

main().catch((error) => {
  console.error(`No se pudieron generar las vistas previas: ${error.message}`);
  process.exitCode = 1;
});
