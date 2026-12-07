/* -------- CARRUSEL DE TÍTULOS -------- */

const viewport = document.querySelector(".hero__slides");
const track = viewport.querySelector(".hero__track");

const originals = [...track.children];
const total = originals.length;

const DELAY = 10000;
const THRESHOLD = 20;

let index = 1;
let timer;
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

  function recalcular() {
    medirNavbar();
    actualizarNavbar();
  }

  window.addEventListener("scroll", actualizarNavbar, { passive: true });
  window.addEventListener("resize", recalcular);
  // Al terminar de cargar (logo e íconos) se vuelve a medir
  window.addEventListener("load", recalcular);
  recalcular();
});

/* -------- MENÚ DESPLEGABLE -------- */

document.addEventListener("DOMContentLoaded", () => {
  const botonAbrir = document.querySelector(".header__menu-button");
  const menu = document.querySelector(".mobile-menu");
  const botonCerrar = document.querySelector(".mobile-menu__close");
  const fondoOscuro = document.querySelector(".mobile-menu__overlay");

  if (!botonAbrir || !menu || !botonCerrar || !fondoOscuro) return;

  const reducirMovimiento = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  );

  let cerrando = false;

  function abrirMenu() {
    if (!menu.hidden) return;

    menu.hidden = false;
    // Preparar la animación de apertura
    void menu.offsetWidth;
    menu.classList.add("is-open");
    botonAbrir.setAttribute("aria-expanded", "true");
    botonCerrar.focus();
  }

  function cerrarMenu() {
    if (menu.hidden || cerrando) return;

    cerrando = true;
    menu.classList.remove("is-open");
    menu.classList.add("is-closing");
    botonAbrir.setAttribute("aria-expanded", "false");
    botonAbrir.focus();

    if (reducirMovimiento.matches) finalizarCierre();
  }

  function finalizarCierre() {
    menu.hidden = true;
    menu.classList.remove("is-closing");
    cerrando = false;
  }

  menu.addEventListener("animationend", (event) => {
    if (event.target === menu && cerrando) finalizarCierre();
  });

  botonAbrir.addEventListener("click", abrirMenu);
  botonCerrar.addEventListener("click", cerrarMenu);
  fondoOscuro.addEventListener("click", cerrarMenu);

  // Al tocar un enlace del menú, se cierra para ver la sección
  menu.querySelectorAll("a").forEach((enlace) => {
    enlace.addEventListener("click", cerrarMenu);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") cerrarMenu();
  });
});

/* -------- SÍMBOLOS DE CÓDIGO DEL INICIO -------- */

const lienzo = document.querySelector(".inicio__particulas");

if (lienzo) {
  const ctx = lienzo.getContext("2d");
  const simbolos = ["</>", "{ }", ">_", "( )", ";", "=>", "[ ]"];
  const colores = ["#39ff88", "#2ee6d6", "#9b5cff"];
  const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let figuras = [];

  function preparar() {
    lienzo.width = lienzo.offsetWidth;
    lienzo.height = lienzo.offsetHeight;
    // Menos símbolos en pantallas pequeñas
    const cantidad = Math.max(8, Math.min(22, Math.floor(lienzo.width / 70)));
    const columna = lienzo.width / cantidad;
    figuras = Array.from({ length: cantidad }, (_, i) => ({
      // Cada uno en su columna para que no se amontonen
      x: columna * i + Math.random() * columna * 0.6,
      y: Math.random() * lienzo.height,
      velocidad: 0.08 + Math.random() * 0.14,
      tamano: 0.875 + Math.random() * 0.875,
      texto: simbolos[i % simbolos.length],
      color: colores[i % colores.length],
    }));
  }

  function dibujar() {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    ctx.clearRect(0, 0, lienzo.width, lienzo.height);

    figuras.forEach((f) => {
      // Suben despacio y vuelven a entrar por abajo
      f.y -= f.velocidad;
      if (f.y < -2 * rem) f.y = lienzo.height + 2 * rem;

      // Más tenues en el centro para no competir con el título
      const lejos = Math.abs(f.x - lienzo.width / 2) / (lienzo.width / 2);
      ctx.globalAlpha = 0.08 + lejos * 0.3;
      ctx.fillStyle = f.color;
      ctx.font = `700 ${f.tamano * rem}px monospace`;
      ctx.fillText(f.texto, f.x, f.y);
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

/* -------- APARECER AL BAJAR -------- */

const sinMovimiento = window.matchMedia(
  "(prefers-reduced-motion: reduce)",
).matches;

if (!sinMovimiento && "IntersectionObserver" in window) {
  const grupos = {
    texto:
      ".section__inner > .section__label, .section__inner > .section__title, .tools__label",
    tarjeta: ".box, .virtue, .tool",
    panel: ".intro, .proyecto, .cta__card",
  };

  const observador = new IntersectionObserver(
    (entradas) => {
      let turno = 0;

      entradas.forEach(({ isIntersecting, target }) => {
        if (!isIntersecting) return;
        // Los que aparecen juntos salen uno después del otro
        target.style.setProperty("--retraso", `${turno++ * 90}ms`);
        target.classList.add("is-visible");
        observador.unobserve(target);
      });
    },
    { rootMargin: "0px 0px -10% 0px" },
  );

  Object.entries(grupos).forEach(([tipo, selector]) => {
    document.querySelectorAll(selector).forEach((elemento) => {
      const clases = ["revelar", `revelar--${tipo}`];
      elemento.classList.add(...clases);

      // Al terminar se quitan las clases para que el hover funcione normal
      elemento.addEventListener("animationend", (event) => {
        if (event.target !== elemento || event.pseudoElement) return;
        if (!elemento.classList.contains("is-visible")) return;
        elemento.classList.remove(...clases, "is-visible");
      });

      observador.observe(elemento);
    });
  });

  /* -------- TÍTULO DE TECNOLOGÍAS QUE SE DESCIFRA -------- */

  const titulo = document.querySelector(".tools__title");

  if (titulo) {
    const texto = titulo.textContent.trim();
    const simbolos = "<>{}[]/=;01#$";
    const alAzar = () => simbolos[Math.floor(Math.random() * simbolos.length)];
    const letras = [];

    // Los lectores de pantalla leen el título completo
    titulo.setAttribute("aria-label", texto);
    titulo.textContent = "";

    texto.split(" ").forEach((palabra, i) => {
      if (i > 0) titulo.append(" ");
      const grupo = document.createElement("span");
      grupo.className = "codigo__palabra";
      grupo.setAttribute("aria-hidden", "true");

      [...palabra].forEach((caracter) => {
        const letra = document.createElement("span");
        letra.className = "codigo__letra is-cifrada";
        letra.textContent = caracter;
        letra.dataset.simbolo = alAzar();
        grupo.append(letra);
        letras.push(letra);
      });

      titulo.append(grupo);
    });

    const observadorTitulo = new IntersectionObserver(
      ([entrada]) => {
        if (!entrada.isIntersecting) return;
        observadorTitulo.disconnect();

        let paso = 0;
        const reloj = setInterval(() => {
          paso++;
          letras.forEach((letra, i) => {
            if (i < paso - 6) letra.classList.remove("is-cifrada");
            else letra.dataset.simbolo = alAzar();
          });
          if (paso - 6 >= letras.length) clearInterval(reloj);
        }, 50);
      },
      { rootMargin: "0px 0px -15% 0px" },
    );

    observadorTitulo.observe(titulo);
  }
}
