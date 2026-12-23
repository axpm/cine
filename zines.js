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
  const downloads = dialog.querySelector(".zine-downloads__links");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let current = null;
  let spread = 0;
  let turning = false;
  let timer = 0;
  let startX = null;
  let suppressClick = false;

  function showPage(container, number) {
    container.replaceChildren();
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
    previous.disabled = spread === 0 || turning;
    next.disabled = spread === 4 || turning;
    position.textContent = spread === 0 ? "Portada · 1 / 8" :
      spread === 4 ? "Contraportada · 8 / 8" : `${spread * 2}–${spread * 2 + 1} / 8`;
  }

  function turn(direction) {
    const target = spread + direction;
    if (turning || target < 0 || target > 4) return;
    if (reducedMotion.matches) {
      spread = target;
      update();
      return;
    }

    turning = true;
    update();
    if (direction > 0) {
      showPage(front, spread * 2 + 1);
      showPage(back, target * 2);
      showPage(right, target === 4 ? 0 : target * 2 + 1);
      leaf.classList.remove("is-turned");
    } else {
      showPage(front, target * 2 + 1);
      showPage(back, spread * 2);
      showPage(left, target === 0 ? 0 : target * 2);
      leaf.classList.add("is-turned");
    }
    leaf.classList.add("is-visible");
    // Force the initial face to be painted before starting the transition.
    void leaf.offsetWidth;
    leaf.classList.toggle("is-turned", direction > 0);
    timer = window.setTimeout(() => {
      spread = target;
      turning = false;
      leaf.classList.remove("is-visible", "is-turned");
      update();
    }, 500);
  }

  function openZine(zine) {
    current = zine;
    spread = 0;
    title.textContent = zine.title;
    downloads.replaceChildren();
    [[zine.pdf, "PDF"], ...zine.pages.map((url, index) => [url, `Página ${index + 1} · PNG`])]
      .forEach(([url, label]) => {
        const link = document.createElement("a");
        link.href = url;
        link.download = url.split("/").pop();
        link.textContent = label;
        downloads.append(link);
      });
    dialog.querySelector(".zine-downloads").open = false;
    update();
    dialog.showModal();
  }

  previous.addEventListener("click", () => turn(-1));
  next.addEventListener("click", () => turn(1));
  dialog.querySelector(".zine-dialog__close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    window.clearTimeout(timer);
    turning = false;
    leaf.classList.remove("is-visible", "is-turned");
  });
  dialog.addEventListener("keydown", (event) => {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      turn(event.key === "ArrowRight" ? 1 : -1);
    }
  });
  stage.addEventListener("pointerdown", (event) => {
    if (event.isPrimary && event.button === 0) {
      suppressClick = false;
      startX = event.clientX;
    }
  });
  stage.addEventListener("pointerup", (event) => {
    if (startX === null) return;
    const distance = event.clientX - startX;
    startX = null;
    if (Math.abs(distance) >= 45) {
      suppressClick = true;
      turn(distance < 0 ? 1 : -1);
    }
  });
  stage.addEventListener("pointercancel", () => { startX = null; });
  stage.addEventListener("click", (event) => {
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    const bounds = stage.getBoundingClientRect();
    turn(event.clientX < bounds.left + bounds.width / 2 ? -1 : 1);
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
            zine.pages.some((page) => typeof page !== "string")) {
          throw new Error("Hay un zine con datos incompletos.");
        }
        const button = document.createElement("button");
        button.type = "button";
        button.className = "zine-card";
        const image = document.createElement("img");
        image.src = zine.pages[0];
        image.alt = `Portada de ${zine.title}`;
        image.loading = "lazy";
        const label = document.createElement("span");
        label.textContent = zine.title;
        button.append(image, label);
        button.addEventListener("click", () => openZine(zine));
        grid.append(button);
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
