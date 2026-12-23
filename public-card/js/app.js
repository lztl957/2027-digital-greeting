(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  const DEFAULT_CARD = {
    recipient: "亲爱的朋友",
    message: "愿新的一年，所有期待都有回应，所有努力都有收获。愿你眼里有光，心中有爱，所行皆坦途。",
    sender: "你的朋友"
  };

  function decodeCard(encoded) {
    try {
      const normalized = encoded.replace(/-/g, "+").replace(/_/g, "/");
      const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
      const binary = atob(padded);
      const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
      const parsed = JSON.parse(new TextDecoder().decode(bytes));
      if (!parsed || typeof parsed !== "object") return null;
      return {
        recipient: typeof parsed.recipient === "string" ? parsed.recipient.slice(0, 30) : DEFAULT_CARD.recipient,
        message: typeof parsed.message === "string" ? parsed.message.slice(0, 240) : DEFAULT_CARD.message,
        sender: typeof parsed.sender === "string" ? parsed.sender.slice(0, 30) : DEFAULT_CARD.sender
      };
    } catch (_) {
      return null;
    }
  }

  function getCardData() {
    const params = new URLSearchParams(window.location.search);
    const encoded = params.get("card");
    if (encoded) return decodeCard(encoded) || DEFAULT_CARD;

    // Backward-compatible query fields for manual testing.
    return {
      recipient: (params.get("to") || DEFAULT_CARD.recipient).slice(0, 30),
      message: (params.get("message") || DEFAULT_CARD.message).slice(0, 240),
      sender: (params.get("from") || DEFAULT_CARD.sender).slice(0, 30)
    };
  }

  const card = getCardData();
  if (finePointer) document.body.classList.add("has-fine-pointer");

  function splitTextElement(element, text) {
    if (!element) return;
    element.textContent = "";
    [...text].forEach((character, index) => {
      const span = document.createElement("span");
      span.className = "letter";
      span.style.setProperty("--i", index);
      span.textContent = character === " " ? "\u00A0" : character;
      element.appendChild(span);
    });
  }

  function splitSimpleText(element, text, className = "char") {
    if (!element) return;
    element.textContent = "";
    [...text].forEach((character, index) => {
      const span = document.createElement("span");
      span.className = className;
      span.style.setProperty("--i", index);
      span.textContent = character === " " ? "\u00A0" : character;
      element.appendChild(span);
    });
  }

  function populateCard() {
    $$("[data-split]").forEach((element) => {
      splitTextElement(element, element.dataset.split || "");
    });

    const recipient = $("#recipientName");
    const signature = $("#signatureName");
    const message = $("#messageText");

    if (recipient) {
      recipient.setAttribute("aria-label", card.recipient);
      splitSimpleText(recipient, card.recipient, "recipient-char");
    }
    if (signature) {
      signature.setAttribute("aria-label", card.sender);
      splitSimpleText(signature, card.sender, "signature-char");
    }
    if (message) message.textContent = card.message;
  }

  populateCard();

  const openingHero = $("#opening");
  const touchWave = $("#heroTouchWave");

  if (openingHero && !reducedMotion) {
    let touchResetTimer = 0;

    if (finePointer) {
      openingHero.addEventListener("pointermove", (event) => {
        const rect = openingHero.getBoundingClientRect();
        const x = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
        const y = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
        openingHero.style.setProperty("--pointer-x", Math.max(-1, Math.min(1, x)).toFixed(3));
        openingHero.style.setProperty("--pointer-y", Math.max(-1, Math.min(1, y)).toFixed(3));
        openingHero.classList.add("has-pointer-motion");
      }, { passive: true });

      openingHero.addEventListener("pointerleave", () => {
        openingHero.classList.remove("has-pointer-motion");
        openingHero.style.setProperty("--pointer-x", "0");
        openingHero.style.setProperty("--pointer-y", "0");
      }, { passive: true });
    }

    openingHero.addEventListener("pointerdown", (event) => {
      if (event.target.closest("a, button")) return;
      const rect = openingHero.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;

      openingHero.classList.remove("is-touching");
      void openingHero.offsetWidth;
      openingHero.classList.add("is-touching");
      window.clearTimeout(touchResetTimer);
      touchResetTimer = window.setTimeout(() => {
        openingHero.classList.remove("is-touching");
      }, 480);

      if (touchWave) {
        touchWave.style.left = `${x}px`;
        touchWave.style.top = `${y}px`;
        touchWave.classList.remove("is-active");
        void touchWave.offsetWidth;
        touchWave.classList.add("is-active");
      }
    }, { passive: true });
  }

  const sections = $$(".chapter");
  const progressBar = $("#readingProgress");
  const cursor = $("#cursor2027");
  const touchFlash = $("#touchFlash");
  let activeSection = "opening";

  function updateReadingProgress() {
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const progress = scrollable > 0 ? window.scrollY / scrollable : 0;
    if (progressBar) progressBar.style.transform = `scaleX(${Math.min(1, Math.max(0, progress))})`;
  }

  function setSectionActive(section) {
    if (!section) return;
    activeSection = section.id;
    section.classList.add("is-visible");
  }

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting && entry.intersectionRatio > 0.16) {
          setSectionActive(entry.target);
          entry.target.classList.add("has-entered");
          if (entry.target.id === "finale" && !entry.target.dataset.confettiPlayed) {
            entry.target.dataset.confettiPlayed = "true";
            window.setTimeout(() => burstConfetti(), reducedMotion ? 0 : 260);
          }
        }
      });
    }, { threshold: [0.16, 0.3, 0.55] });

    sections.forEach((section) => observer.observe(section));
  } else {
    sections.forEach((section) => section.classList.add("is-visible"));
  }

  window.addEventListener("scroll", updateReadingProgress, { passive: true });
  window.addEventListener("resize", updateReadingProgress, { passive: true });
  updateReadingProgress();

  // Desktop-only custom 2027 pointer. The native pointer remains available elsewhere.
  if (finePointer && cursor) {
    let targetX = -100;
    let targetY = -100;
    let currentX = -100;
    let currentY = -100;
    let cursorFrame = 0;

    function drawCursor() {
      currentX += (targetX - currentX) * 0.2;
      currentY += (targetY - currentY) * 0.2;
      cursor.style.transform = `translate3d(${currentX}px, ${currentY}px, 0) scale(1)`;
      cursorFrame = window.requestAnimationFrame(drawCursor);
    }

    window.addEventListener("mousemove", (event) => {
      targetX = event.clientX;
      targetY = event.clientY;
      if (!cursorFrame) drawCursor();
    }, { passive: true });

    document.addEventListener("pointerdown", () => cursor.classList.add("is-pressed"));
    document.addEventListener("pointerup", () => cursor.classList.remove("is-pressed"));
    window.addEventListener("blur", () => {
      cursor.style.opacity = "0";
    });
    window.addEventListener("focus", () => {
      cursor.style.opacity = "";
    });
  }

  // Touch feedback is short and does not imitate a persistent mouse pointer.
  document.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "touch" || !touchFlash) return;
    touchFlash.style.left = `${event.clientX}px`;
    touchFlash.style.top = `${event.clientY}px`;
    touchFlash.classList.remove("show");
    void touchFlash.offsetWidth;
    touchFlash.classList.add("show");
  }, { passive: true });


  // Optional background music: the control appears only when the bundled licensed MP3 exists.
  const musicButton = $("#musicToggle");
  const musicAudio = $("#backgroundMusic");
  if (musicButton && musicAudio) {
    const musicLabel = $(".music-label", musicButton);
    const showMusicControl = () => {
      musicButton.hidden = false;
      musicButton.setAttribute("aria-label", "Play background music");
    };
    const hideMusicControl = () => {
      musicButton.hidden = true;
    };

    musicAudio.addEventListener("canplay", showMusicControl, { once: true });
    musicAudio.addEventListener("error", hideMusicControl);
    musicAudio.addEventListener("playing", () => {
      musicButton.classList.add("is-playing");
      if (musicLabel) musicLabel.textContent = "MUSIC ON";
      musicButton.setAttribute("aria-label", "Pause background music");
    });
    musicAudio.addEventListener("pause", () => {
      musicButton.classList.remove("is-playing");
      if (musicLabel) musicLabel.textContent = "MUSIC OFF";
      musicButton.setAttribute("aria-label", "Play background music");
    });

    musicButton.addEventListener("click", async () => {
      if (musicAudio.paused) {
        try {
          await musicAudio.play();
        } catch (error) {
          if (musicLabel) musicLabel.textContent = "TAP TO RETRY";
        }
      } else {
        musicAudio.pause();
      }
    });
  }

  // Confetti canvas: one arrival burst plus an explicit replay button.
  const canvas = $("#confettiCanvas");
  const finale = $("#finale");
  const context = canvas ? canvas.getContext("2d") : null;
  let canvasWidth = 0;
  let canvasHeight = 0;
  let pixelRatio = 1;
  let particles = [];
  let confettiFrame = 0;

  const confettiColors = ["#3448d7", "#e96c42", "#eab6d5", "#8bcbd5", "#f0cd58", "#8b70cf", "#f4efe7"];

  function resizeCanvas() {
    if (!canvas || !context || !finale) return;
    const rect = finale.getBoundingClientRect();
    canvasWidth = rect.width;
    canvasHeight = rect.height;
    pixelRatio = Math.min(window.devicePixelRatio || 1, 1.6);
    canvas.width = Math.round(canvasWidth * pixelRatio);
    canvas.height = Math.round(canvasHeight * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  }

  function burstConfetti(clientX, clientY) {
    if (!canvas || !context || reducedMotion) return;
    resizeCanvas();

    const rect = canvas.getBoundingClientRect();
    const originX = Number.isFinite(clientX) ? clientX - rect.left : canvasWidth * 0.5;
    const originY = Number.isFinite(clientY) ? clientY - rect.top : canvasHeight * 0.45;
    const count = window.innerWidth < 600 ? 72 : 128;

    for (let index = 0; index < count; index += 1) {
      const angle = (Math.PI * 2 * index) / count + (Math.random() - 0.5) * 0.7;
      const speed = 2.2 + Math.random() * 6.2;
      particles.push({
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (1.2 + Math.random() * 2.2),
        gravity: 0.075 + Math.random() * 0.08,
        drag: 0.986 + Math.random() * 0.01,
        rotation: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 0.24,
        width: 4 + Math.random() * 7,
        height: 5 + Math.random() * 11,
        color: confettiColors[Math.floor(Math.random() * confettiColors.length)],
        life: 1,
        decay: 0.0035 + Math.random() * 0.004
      });
    }

    if (!confettiFrame) animateConfetti();
  }

  function animateConfetti() {
    if (!context || !canvas) {
      confettiFrame = 0;
      return;
    }

    context.clearRect(0, 0, canvasWidth, canvasHeight);
    particles = particles.filter((particle) => particle.life > 0 && particle.y < canvasHeight + 40);

    particles.forEach((particle) => {
      particle.vx *= particle.drag;
      particle.vy = particle.vy * particle.drag + particle.gravity;
      particle.x += particle.vx;
      particle.y += particle.vy;
      particle.rotation += particle.spin;
      particle.life -= particle.decay;

      context.save();
      context.translate(particle.x, particle.y);
      context.rotate(particle.rotation);
      context.globalAlpha = Math.max(0, particle.life);
      context.fillStyle = particle.color;
      context.fillRect(-particle.width / 2, -particle.height / 2, particle.width, particle.height);
      context.restore();
    });

    if (particles.length > 0) {
      confettiFrame = window.requestAnimationFrame(animateConfetti);
    } else {
      context.clearRect(0, 0, canvasWidth, canvasHeight);
      confettiFrame = 0;
    }
  }

  if (canvas) {
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas, { passive: true });
  }

  const confettiButton = $("#confettiButton");
  if (confettiButton) {
    confettiButton.addEventListener("click", (event) => {
      event.stopPropagation();
      burstConfetti();
    });
  }

  if (finale) {
    finale.addEventListener("pointerdown", (event) => {
      if (event.target.closest("a, button")) return;
      burstConfetti(event.clientX, event.clientY);
    });
  }

  // Replay is a normal anchor. Reset the finale's one-time entry burst after returning to top.
  const replay = $(".replay-link");
  if (replay) {
    replay.addEventListener("click", () => {
      const finaleSection = $("#finale");
      if (finaleSection) delete finaleSection.dataset.confettiPlayed;
    });
  }
})();
