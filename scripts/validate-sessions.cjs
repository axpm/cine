const fs = require("node:fs");
const path = require("node:path");

const repositoryRoot = path.resolve(__dirname, "..");
const sessionsPath = path.join(repositoryRoot, "data", "sessions.json");

function validateAsset(relativePath, label) {
  const absolutePath = path.resolve(repositoryRoot, relativePath);
  const relativeToRoot = path.relative(repositoryRoot, absolutePath);
  if (relativeToRoot.startsWith("..") || path.isAbsolute(relativeToRoot)) {
    throw new Error(`${label}: la ruta debe permanecer dentro del repositorio.`);
  }
  if (!fs.existsSync(absolutePath) || !fs.statSync(absolutePath).isFile()) {
    throw new Error(`${label}: no se encontró el archivo "${relativePath}".`);
  }
}

async function main() {
  const { validateSessions } = await import("../data/session-validation.mjs");
  const sessions = JSON.parse(fs.readFileSync(sessionsPath, "utf8"));
  validateSessions(sessions);

  for (const session of sessions) {
    if (session.poster) {
      validateAsset(session.poster, `Sesión "${session.id}", cartel`);
      validateAsset(session.poster.replace(/\.(jpe?g|png)$/i, "-preview.webp"), `Sesión "${session.id}", vista previa`);
    }
    if (session.pdf) {
      validateAsset(session.pdf, `Sesión "${session.id}", PDF`);
    }
  }

  console.log(`Archivo válido: ${sessions.length} sesiones y todos sus archivos están presentes.`);
}

main().catch((error) => {
  console.error(`Error al validar el archivo: ${error.message}`);
  process.exitCode = 1;
});
