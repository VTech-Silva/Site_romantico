"use strict";

const proposal = document.getElementById("proposal");
const celebration = document.getElementById("celebration");
const mainCard = document.getElementById("mainCard");
const title = proposal.querySelector("h1");
const message = proposal.querySelector(".message");
const yesButton = document.getElementById("yesButton");
const noButton = document.getElementById("noButton");
const resetButton = document.getElementById("resetButton");
const effects = document.getElementById("effects");

const noPhrases = [
  "Não 😢",
  "Tem certeza?",
  "Pensa melhor",
  "Tenta de novo",
  "Nem pensar",
  "Escolha errada",
  "Você não vai conseguir",
  "O Sim está logo ali",
  "Por favor 🥺"
];

const SAFE_MARGIN = 16;
const SAFE_GAP = 18;
const CURSOR_DISTANCE = 105;
let lastPhrase = noPhrases[0];
let isMoving = false;
let touchHandledAt = 0;
let effectTimers = [];

function rectanglesOverlap(a, b, gap = 0) {
  return !(
    a.right + gap <= b.left ||
    a.left >= b.right + gap ||
    a.bottom + gap <= b.top ||
    a.top >= b.bottom + gap
  );
}

function getViewportBounds(buttonWidth = 0, buttonHeight = 0) {
  const viewport = window.visualViewport;
  const offsetLeft = viewport?.offsetLeft ?? 0;
  const offsetTop = viewport?.offsetTop ?? 0;
  const width = viewport?.width ?? document.documentElement.clientWidth ?? window.innerWidth;
  const height = viewport?.height ?? document.documentElement.clientHeight ?? window.innerHeight;
  const minX = offsetLeft + SAFE_MARGIN;
  const minY = offsetTop + SAFE_MARGIN;

  return {
    minX,
    minY,
    maxX: Math.max(minX, offsetLeft + width - buttonWidth - SAFE_MARGIN),
    maxY: Math.max(minY, offsetTop + height - buttonHeight - SAFE_MARGIN),
    left: offsetLeft,
    top: offsetTop,
    right: offsetLeft + width,
    bottom: offsetTop + height
  };
}

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(value, maximum));
}

function updateNoButtonMaxWidth() {
  if (!noButton.classList.contains("is-floating")) return;
  const viewportWidth =
    window.visualViewport?.width ??
    document.documentElement.clientWidth ??
    window.innerWidth;
  noButton.style.maxWidth = `${Math.max(0, viewportWidth - SAFE_MARGIN * 2)}px`;
}

function isSafePosition(left, top, width, height) {
  const candidate = {
    left,
    top,
    right: left + width,
    bottom: top + height
  };
  const bounds = getViewportBounds(width, height);

  if (
    candidate.left < bounds.minX ||
    candidate.top < bounds.minY ||
    candidate.right > bounds.right - SAFE_MARGIN ||
    candidate.bottom > bounds.bottom - SAFE_MARGIN
  ) {
    return false;
  }

  const cardRect = mainCard.getBoundingClientRect();
  const yesRect = yesButton.getBoundingClientRect();
  const hasRoomOutsideCard =
    cardRect.left - bounds.left >= width + SAFE_MARGIN + SAFE_GAP ||
    bounds.right - cardRect.right >= width + SAFE_MARGIN + SAFE_GAP ||
    cardRect.top - bounds.top >= height + SAFE_MARGIN + SAFE_GAP ||
    bounds.bottom - cardRect.bottom >= height + SAFE_MARGIN + SAFE_GAP;

  if (hasRoomOutsideCard) {
    return !rectanglesOverlap(candidate, cardRect, SAFE_GAP) &&
      !rectanglesOverlap(candidate, yesRect, SAFE_GAP);
  }

  const protectedAreas = [
    title.getBoundingClientRect(),
    message.getBoundingClientRect(),
    yesRect
  ];
  return protectedAreas.every((area) => !rectanglesOverlap(candidate, area, SAFE_GAP));
}

function getSafeRandomPosition(buttonWidth, buttonHeight) {
  const bounds = getViewportBounds(buttonWidth, buttonHeight);

  for (let attempt = 0; attempt < 80; attempt += 1) {
    const left = bounds.minX + Math.random() * (bounds.maxX - bounds.minX);
    const top = bounds.minY + Math.random() * (bounds.maxY - bounds.minY);

    if (isSafePosition(left, top, buttonWidth, buttonHeight)) {
      return { left, top };
    }
  }

  const cardRect = mainCard.getBoundingClientRect();
  const fallbackPositions = [
    { left: bounds.minX, top: bounds.minY },
    { left: bounds.maxX, top: bounds.minY },
    { left: bounds.minX, top: bounds.maxY },
    { left: bounds.maxX, top: bounds.maxY },
    {
      left: bounds.minX,
      top: clamp(cardRect.top - buttonHeight - SAFE_GAP, bounds.minY, bounds.maxY)
    },
    {
      left: bounds.maxX,
      top: clamp(cardRect.bottom + SAFE_GAP, bounds.minY, bounds.maxY)
    }
  ];

  return fallbackPositions.find(({ left, top }) =>
    isSafePosition(left, top, buttonWidth, buttonHeight)
  ) || { left: bounds.minX, top: bounds.minY };
}

function applyNoButtonPosition({ left, top }) {
  const rect = noButton.getBoundingClientRect();
  const bounds = getViewportBounds(rect.width, rect.height);
  const safeLeft = clamp(left, bounds.minX, bounds.maxX);
  const safeTop = clamp(top, bounds.minY, bounds.maxY);

  noButton.style.position = "fixed";
  noButton.style.left = `${Math.round(safeLeft)}px`;
  noButton.style.top = `${Math.round(safeTop)}px`;
  noButton.style.right = "auto";
  noButton.style.bottom = "auto";
}

function isFullyInsideViewport(rect, margin = SAFE_MARGIN) {
  const viewport = window.visualViewport;
  const left = viewport?.offsetLeft ?? 0;
  const top = viewport?.offsetTop ?? 0;
  const width = viewport?.width ?? document.documentElement.clientWidth ?? window.innerWidth;
  const height = viewport?.height ?? document.documentElement.clientHeight ?? window.innerHeight;

  return (
    rect.left >= left + margin &&
    rect.top >= top + margin &&
    rect.right <= left + width - margin &&
    rect.bottom <= top + height - margin
  );
}

function ensureNoButtonInsideViewport() {
  if (!noButton.classList.contains("is-floating") || proposal.hidden) return;

  updateNoButtonMaxWidth();
  const rect = noButton.getBoundingClientRect();
  const bounds = getViewportBounds(rect.width, rect.height);
  const currentLeft = Number.parseFloat(noButton.style.left) || rect.left;
  const currentTop = Number.parseFloat(noButton.style.top) || rect.top;
  let horizontalCorrection = 0;
  let verticalCorrection = 0;

  if (rect.left < bounds.minX) {
    horizontalCorrection = bounds.minX - rect.left;
  } else if (rect.right > bounds.right - SAFE_MARGIN) {
    horizontalCorrection = bounds.right - SAFE_MARGIN - rect.right;
  }

  if (rect.top < bounds.minY) {
    verticalCorrection = bounds.minY - rect.top;
  } else if (rect.bottom > bounds.bottom - SAFE_MARGIN) {
    verticalCorrection = bounds.bottom - SAFE_MARGIN - rect.bottom;
  }

  const correctedLeft = clamp(
    currentLeft + horizontalCorrection,
    bounds.minX,
    bounds.maxX
  );
  const correctedTop = clamp(
    currentTop + verticalCorrection,
    bounds.minY,
    bounds.maxY
  );

  applyNoButtonPosition({ left: correctedLeft, top: correctedTop });
}

function changeNoButtonText() {
  const choices = noPhrases.filter((phrase) => phrase !== lastPhrase);
  lastPhrase = choices[Math.floor(Math.random() * choices.length)];
  noButton.textContent = lastPhrase;
  noButton.setAttribute("aria-label", `${lastPhrase}. Esta opção vai fugir.`);
}

function moveNoButton() {
  if (isMoving || proposal.hidden) return;
  isMoving = true;

  if (!noButton.classList.contains("is-floating")) {
    const currentRect = noButton.getBoundingClientRect();
    noButton.classList.add("is-floating");
    noButton.style.left = `${currentRect.left}px`;
    noButton.style.top = `${currentRect.top}px`;
  }

  updateNoButtonMaxWidth();
  changeNoButtonText();
  noButton.classList.add("is-fleeing");

  requestAnimationFrame(() => {
    const buttonRect = noButton.getBoundingClientRect();
    const position = getSafeRandomPosition(buttonRect.width, buttonRect.height);
    applyNoButtonPosition(position);

    requestAnimationFrame(() => {
      if (!isFullyInsideViewport(noButton.getBoundingClientRect())) {
        ensureNoButtonInsideViewport();
      }
    });

    window.setTimeout(() => {
      noButton.classList.remove("is-fleeing");
      ensureNoButtonInsideViewport();
      isMoving = false;
    }, 150);
  });
}

function handlePointerMove(event) {
  if (event.pointerType === "touch" || proposal.hidden || isMoving) return;

  const rect = noButton.getBoundingClientRect();
  const closestX = Math.max(rect.left, Math.min(event.clientX, rect.right));
  const closestY = Math.max(rect.top, Math.min(event.clientY, rect.bottom));
  const distance = Math.hypot(event.clientX - closestX, event.clientY - closestY);

  if (distance < CURSOR_DISTANCE) moveNoButton();
}

function handleNoAttempt(event) {
  event.preventDefault();
  event.stopPropagation();
  const now = Date.now();

  if (event.type === "touchstart") {
    touchHandledAt = now;
    moveNoButton();
  } else if (now - touchHandledAt > 650) {
    moveNoButton();
  }
}

function createHearts() {
  const symbols = ["♥", "♡", "💗", "💕"];

  for (let index = 0; index < 24; index += 1) {
    const heart = document.createElement("span");
    heart.className = "effect-heart";
    heart.textContent = symbols[Math.floor(Math.random() * symbols.length)];
    heart.style.left = `${Math.random() * 100}%`;
    heart.style.setProperty("--size", `${18 + Math.random() * 25}px`);
    heart.style.setProperty("--duration", `${3.4 + Math.random() * 2.7}s`);
    heart.style.setProperty("--drift", `${-70 + Math.random() * 140}px`);
    heart.style.animationDelay = `${Math.random() * 1.4}s`;
    effects.appendChild(heart);
  }
}

function createConfetti() {
  const colors = ["#ffffff", "#ffd166", "#ef476f", "#c77dff", "#ff8fab"];

  for (let index = 0; index < 70; index += 1) {
    const piece = document.createElement("span");
    piece.className = "confetti";
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.setProperty("--color", colors[Math.floor(Math.random() * colors.length)]);
    piece.style.setProperty("--duration", `${2.7 + Math.random() * 2.8}s`);
    piece.style.setProperty("--drift", `${-100 + Math.random() * 200}px`);
    piece.style.animationDelay = `${Math.random() * 1.2}s`;
    piece.style.transform = `rotate(${Math.random() * 180}deg)`;
    effects.appendChild(piece);
  }
}

function showCelebration() {
  proposal.hidden = true;
  noButton.classList.remove("is-floating", "is-fleeing");
  noButton.removeAttribute("style");
  celebration.hidden = false;
  celebration.classList.add("is-visible");
  createHearts();
  createConfetti();

  effectTimers.push(window.setTimeout(() => {
    effects.replaceChildren();
  }, 7200));
}

function resetExperience() {
  effectTimers.forEach(window.clearTimeout);
  effectTimers = [];
  effects.replaceChildren();
  celebration.hidden = true;
  celebration.classList.remove("is-visible");
  proposal.hidden = false;
  noButton.classList.remove("is-floating", "is-fleeing");
  noButton.removeAttribute("style");
  noButton.innerHTML = 'Não <span aria-hidden="true">😢</span>';
  noButton.setAttribute("aria-label", "Não aceitar o pedido");
  lastPhrase = noPhrases[0];
  isMoving = false;
  yesButton.focus({ preventScroll: true });
}

document.addEventListener("pointermove", handlePointerMove);
noButton.addEventListener("touchstart", handleNoAttempt, { passive: false });
noButton.addEventListener("pointerdown", handleNoAttempt);
noButton.addEventListener("click", handleNoAttempt);
yesButton.addEventListener("click", showCelebration);
resetButton.addEventListener("click", resetExperience);
window.addEventListener("resize", ensureNoButtonInsideViewport);
window.addEventListener("orientationchange", () =>
  window.setTimeout(ensureNoButtonInsideViewport, 180)
);
window.visualViewport?.addEventListener("resize", ensureNoButtonInsideViewport);
window.visualViewport?.addEventListener("scroll", ensureNoButtonInsideViewport);
