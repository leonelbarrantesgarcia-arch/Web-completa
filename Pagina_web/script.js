const viewport = document.querySelector(".hero__slides");
const track = viewport.querySelector(".hero__track");

const originals = [...track.children];
const total = originals.length;

const DELAY = 10000;
const THRESHOLD = 20;

let index = 1;
let timer;
let autoplayEnabled = true;
let isMoving = false;
let isDragging = false;
let startX = 0;
let startOffset = 0;
let moved = 0;
let dragPercent = 0;

// Numera cada título para poder reconocer a sus copias
originals.forEach((slide, i) => {
  slide.dataset.slide = i;
});

// Copias de los extremos para el bucle infinito
const firstClone = originals[0].cloneNode(true);
const lastClone = originals[total - 1].cloneNode(true);
firstClone.setAttribute("aria-hidden", "true");
lastClone.setAttribute("aria-hidden", "true");
track.append(firstClone);
track.prepend(lastClone);

// Qué título real corresponde a la posición actual
function currentSlide() {
  return (index - 1 + total) % total;
}

// offset: desplazamiento extra (en %) mientras se arrastra
function setPosition(offset = 0) {
  track.style.transform = `translateX(${-index * 100 + offset}%)`;
}

function activate() {
  track
    .querySelectorAll(`[data-slide="${currentSlide()}"]`)
    .forEach((slide) => slide.classList.add("is-active"));
}

function deactivateOthers() {
  track.querySelectorAll(".is-active").forEach((slide) => {
    if (Number(slide.dataset.slide) !== currentSlide()) {
      slide.classList.remove("is-active");
    }
  });
}

// Salto instantáneo, sin animación
function jumpTo(newIndex) {
  track.classList.add("is-jumping");
  index = newIndex;
  setPosition();
  void track.offsetWidth;
  track.classList.remove("is-jumping");
}

// Movimiento con animación
function goTo(newIndex) {
  isMoving = true;
  index = newIndex;
  setPosition();
  activate();
}

function scheduleNext() {
  clearTimeout(timer);
  if (!autoplayEnabled) return;
  timer = setTimeout(() => goTo(index + 1), DELAY);
}

track.addEventListener("transitionend", (event) => {
  if (event.target !== track) return;
  if (index === 0) jumpTo(total);
  if (index === total + 1) jumpTo(1);
  deactivateOthers();
  isMoving = false;
  scheduleNext();
});

// ---------- Arrastre con el mouse ----------

viewport.addEventListener("pointerdown", (event) => {
  if (event.button !== 0) return;

  isDragging = true;
  startX = event.clientX;
  startOffset = 0;
  moved = 0;
  clearTimeout(timer);
  viewport.setPointerCapture(event.pointerId);

  // Se agarra el carrusel en pleno movimiento: se congela donde va
  if (isMoving) {
    const width = viewport.getBoundingClientRect().width;
    const currentX = new DOMMatrixReadOnly(getComputedStyle(track).transform)
      .m41;
    const currentPercent = (currentX / width) * 100;
    const nearest = Math.round(-currentPercent / 100);

    startOffset = currentPercent + nearest * 100;
    index = nearest;
    if (index === 0) index = total;
    if (index === total + 1) index = 1;

    isMoving = false;
    track.classList.add("is-dragging");
    setPosition(startOffset);
  }

  dragPercent = startOffset;
});

viewport.addEventListener("pointermove", (event) => {
  if (!isDragging) return;
  const width = viewport.getBoundingClientRect().width;
  moved = ((event.clientX - startX) / width) * 100;
  if (moved !== 0) {
    track.classList.add("is-dragging");
  }
  dragPercent = startOffset + moved;
  setPosition(dragPercent);
});

function endDrag() {
  if (!isDragging) return;
  isDragging = false;
  track.classList.remove("is-dragging");

  // Solo fue un clic sobre el carrusel quieto: se reanuda el autoplay
  if (moved === 0 && startOffset === 0) {
    scheduleNext();
    return;
  }

  // Posición actual medida en "títulos" (por ejemplo, 2.25)
  const position = index - dragPercent / 100;
  const ratio = THRESHOLD / 100;
  let target;

  if (moved < 0) {
    target =
      position - Math.floor(position) >= ratio
        ? Math.ceil(position)
        : Math.floor(position);
  } else if (moved > 0) {
    target =
      Math.ceil(position) - position >= ratio
        ? Math.floor(position)
        : Math.ceil(position);
  } else {
    target = Math.round(position);
  }

  goTo(Math.max(0, Math.min(total + 1, target)));
}

viewport.addEventListener("pointerup", endDrag);
viewport.addEventListener("pointercancel", endDrag);

jumpTo(1);
activate();
scheduleNext();

/* -------- NAVBAR FIJO AL HACER SCROLL -------- */

document.addEventListener("DOMContentLoaded", () => {
  const navbar = document.querySelector(".header__main-nav");

  if (!navbar) return;

  // Conserva el espacio del navbar cuando pasa a fixed.
  const espacio = document.createElement("div");
  navbar.after(espacio);

  const fuenteBase = parseFloat(
    getComputedStyle(document.documentElement).fontSize,
  );

  let alturaOriginal = 0;
  let posicionOriginal = 0;

  // Mide el navbar sin fijar (alto + margen superior)
  function medirNavbar() {
    navbar.classList.remove("is-fixed");
    espacio.style.height = "0";

    const margenSuperior = parseFloat(getComputedStyle(navbar).marginTop);

    alturaOriginal = navbar.getBoundingClientRect().height + margenSuperior;
    posicionOriginal = navbar.getBoundingClientRect().top + scrollY;
  }

  function actualizarNavbar() {
    const fijar = scrollY >= posicionOriginal;

    navbar.classList.toggle("is-fixed", fijar);

    espacio.style.height = fijar ? `${alturaOriginal / fuenteBase}rem` : "0";
  }

  window.addEventListener("scroll", actualizarNavbar, { passive: true });

  window.addEventListener("resize", () => {
    medirNavbar();
    actualizarNavbar();
  });

  // Al terminar de cargar (logo e íconos) se vuelve a medir
  window.addEventListener("load", () => {
    medirNavbar();
    actualizarNavbar();
  });

  medirNavbar();
  actualizarNavbar();
});

/* -------- EFECTO PARALLAX DEL HERO -------- */

const hero = document.querySelector(".hero");

if (hero) {
  let pendiente = false;
  // Verdadero hasta el primer scroll
  let recienCargada = true;

  function actualizarFondo() {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    // El fondo se desplaza según el alto de la ventana
    const factor = 267.3 / (innerHeight + 3767);
    // Ajuste extra al cargar
    const extra = recienCargada ? 0.414 + innerHeight * 0.001228 : 0;
    const desplazamiento = 0.92 - (scrollY + innerHeight) * factor - extra;

    hero.style.setProperty("--hero-parallax", `${desplazamiento / rem}rem`);
    pendiente = false;
  }

  function pedirActualizacion() {
    if (pendiente) return;
    pendiente = true;
    requestAnimationFrame(actualizarFondo);
  }

  // "once": se ejecuta solo con el primer scroll
  window.addEventListener("scroll", () => (recienCargada = false), {
    once: true,
  });
  window.addEventListener("scroll", pedirActualizacion, { passive: true });
  window.addEventListener("resize", pedirActualizacion);
  actualizarFondo();
}

/* -------- MENÚ LATERAL MÓVIL -------- */

document.addEventListener("DOMContentLoaded", () => {
  const botonAbrir = document.querySelector(".header__menu-button");
  const menu = document.querySelector(".mobile-menu");
  const panel = document.querySelector(".mobile-menu__panel");
  const botonCerrar = document.querySelector(".mobile-menu__close");
  const fondoOscuro = document.querySelector(".mobile-menu__overlay");

  if (!botonAbrir || !menu || !panel || !botonCerrar || !fondoOscuro) {
    return;
  }

  const reducirMovimiento = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  );

  let estado = "cerrado";

  function abrirMenu() {
    if (estado !== "cerrado") return;

    estado = "abriendo";
    menu.hidden = false;

    // Preparar la animación de apertura
    void menu.offsetWidth;

    menu.classList.add("is-open");
    botonAbrir.setAttribute("aria-expanded", "true");
    botonCerrar.focus();

    if (reducirMovimiento.matches) {
      estado = "abierto";
    }
  }

  function cerrarMenu() {
    if (estado === "cerrado" || estado === "cerrando") return;

    estado = "cerrando";

    // Activar la animación en reversa
    menu.classList.remove("is-open");
    menu.classList.add("is-closing");

    botonAbrir.setAttribute("aria-expanded", "false");
    botonAbrir.focus();

    if (reducirMovimiento.matches) {
      finalizarCierre();
    }
  }

  function finalizarCierre() {
    menu.hidden = true;
    menu.classList.remove("is-closing");
    estado = "cerrado";
  }

  // Detectar cuando termina la apertura
  panel.addEventListener("animationend", (event) => {
    if (
      event.target === panel &&
      event.animationName === "mobile-slide-in-right" &&
      estado === "abriendo"
    ) {
      estado = "abierto";
    }
  });

  // Detectar cuando termina el cierre
  menu.addEventListener("animationend", (event) => {
    if (
      event.target === menu &&
      event.animationName === "mobile-menu-close" &&
      estado === "cerrando"
    ) {
      finalizarCierre();
    }
  });

  botonAbrir.addEventListener("click", abrirMenu);
  botonCerrar.addEventListener("click", cerrarMenu);
  fondoOscuro.addEventListener("click", cerrarMenu);
  // Al tocar un enlace del menú, se cierra para ver la sección
  menu.querySelectorAll("a").forEach((enlace) => {
    enlace.addEventListener("click", cerrarMenu);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !menu.hidden) {
      cerrarMenu();
    }
  });
});
/* -------- PARTÍCULAS DEL INICIO -------- */

const lienzo = document.querySelector(".hero__particles");

if (lienzo) {
  const ctx = lienzo.getContext("2d");
  const colores = ["#39ff88", "#2ee6d6", "#9b5cff", "#4d7cff"];
  const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let puntos = [];

  function preparar() {
    lienzo.width = lienzo.offsetWidth;
    lienzo.height = lienzo.offsetHeight;
    // Menos puntos en pantallas pequeñas
    const cantidad = Math.min(90, Math.floor(lienzo.width / 16));
    puntos = Array.from({ length: cantidad }, (_, i) => ({
      x: Math.random() * lienzo.width,
      y: Math.random() * lienzo.height,
      vx: (Math.random() - 0.5) * 0.35,
      vy: (Math.random() - 0.5) * 0.35,
      color: colores[i % colores.length],
    }));
  }

  function dibujar() {
    ctx.clearRect(0, 0, lienzo.width, lienzo.height);

    puntos.forEach((p, i) => {
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0 || p.x > lienzo.width) p.vx *= -1;
      if (p.y < 0 || p.y > lienzo.height) p.vy *= -1;

      // Líneas entre puntos cercanos
      puntos.slice(i + 1).forEach((q) => {
        const distancia = Math.hypot(p.x - q.x, p.y - q.y);
        if (distancia > 120) return;
        ctx.globalAlpha = (1 - distancia / 120) * 0.35;
        ctx.strokeStyle = "#8ff5ea";
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(q.x, q.y);
        ctx.stroke();
      });

      ctx.globalAlpha = 0.8;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2, 0, Math.PI * 2);
      ctx.fill();
    });

    if (!quieto) requestAnimationFrame(dibujar);
  }

  preparar();
  dibujar();
  window.addEventListener("resize", () => {
    preparar();
    if (quieto) dibujar();
  });
}

/* -------- PADS DE LA CONSOLA DE DJ -------- */

// Cada toque enciende o apaga el pad
document.querySelectorAll(".pad").forEach((pad) => {
  pad.addEventListener("click", () => {
    const encendido = pad.getAttribute("aria-pressed") === "true";
    pad.setAttribute("aria-pressed", String(!encendido));
  });
});
