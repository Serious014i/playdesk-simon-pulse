(() => {
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const roundEl = document.getElementById("roundVal");
  const statEl = document.getElementById("statVal");
  const bestEl = document.getElementById("bestVal");
  const muteBtn = document.getElementById("muteBtn");
  const overlay = document.getElementById("overlay");
  const ovTitle = document.getElementById("ovTitle");
  const ovSub = document.getElementById("ovSub");
  const playBtn = document.getElementById("playBtn");
  const adBtn = document.getElementById("adBtn");

  const THUMB_MODE = new URLSearchParams(location.search).get("thumb") === "1";
  const PADS = [
    { color: "#10b981", lit: "#6ee7b7", freq: 329.6, a0: Math.PI, a1: Math.PI * 1.5 },
    { color: "#f43f5e", lit: "#fda4af", freq: 440.0, a0: Math.PI * 1.5, a1: Math.PI * 2 },
    { color: "#facc15", lit: "#fef08a", freq: 554.4, a0: Math.PI * 0.5, a1: Math.PI },
    { color: "#38bdf8", lit: "#bae6fd", freq: 659.3, a0: 0, a1: Math.PI * 0.5 }
  ];

  let W = 1280, H = 720, dpr = 1, cx = 640, cy = 360, R = 210;
  let state = "menu", seq = [], inputIdx = 0, showIdx = 0, showTimer = 0, litPad = -1, litTimer = 0;
  let best = 0, muted = false, audioCtx = null, usedAd = false;

  try { best = parseInt(localStorage.getItem("simon_pulse_best") || "0", 10) || 0; } catch (_) {}
  bestEl.textContent = String(best);

  function saveBest() {
    const sc = Math.max(0, seq.length - 1);
    if (sc > best) {
      best = sc;
      bestEl.textContent = String(best);
      try { localStorage.setItem("simon_pulse_best", String(best)); } catch (_) {}
    }
  }

  function initAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
  }

  function playTone(freq, dur, type) {
    if (muted || !audioCtx) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.connect(g); g.connect(audioCtx.destination);
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.start(now); osc.stop(now + dur + 0.02);
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth || window.innerWidth || 1280;
    H = canvas.clientHeight || window.innerHeight || 720;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx = W * 0.5; cy = H * 0.53;
    R = Math.min(W * 0.36, H * 0.38, 240);
  }

  function startShow() {
    state = "showing";
    showIdx = 0;
    showTimer = 0.55;
    inputIdx = 0;
    roundEl.textContent = String(seq.length);
    statEl.textContent = "WATCH";
  }

  function resetGame() {
    seq = [Math.floor(Math.random() * 4)];
    usedAd = false;
    startShow();
  }

  function pressPad(idx) {
    if (state !== "input") return;
    initAudio();
    litPad = idx;
    litTimer = 0.24;
    playTone(PADS[idx].freq, 0.22, "triangle");
    if (seq[inputIdx] === idx) {
      inputIdx++;
      if (inputIdx >= seq.length) {
        seq.push(Math.floor(Math.random() * 4));
        saveBest();
        startShow();
      }
    } else {
      playTone(130, 0.35, "sawtooth");
      state = "gameover";
      saveBest();
      ovTitle.textContent = "WRONG TONE!";
      ovSub.textContent = "Reached Round " + seq.length + "  |  Best: " + best;
      playBtn.textContent = "TRY AGAIN";
      adBtn.classList.toggle("hidden", usedAd);
      overlay.classList.remove("hidden");
      if (window.PlayDeskAds) window.PlayDeskAds.onNaturalTransition();
    }
  }

  function update(dt) {
    if (litTimer > 0) {
      litTimer -= dt;
      if (litTimer <= 0) litPad = -1;
    }
    if (state === "showing") {
      showTimer -= dt;
      if (showTimer <= 0) {
        if (showIdx < seq.length) {
          const idx = seq[showIdx];
          litPad = idx;
          const stepDur = Math.max(0.24, 0.56 - seq.length * 0.02);
          litTimer = stepDur * 0.65;
          playTone(PADS[idx].freq, litTimer, "triangle");
          showIdx++;
          showTimer = stepDur;
        } else {
          state = "input";
          statEl.textContent = "YOUR TURN";
        }
      }
    }
  }

  function render() {
    const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, Math.max(W, H) * 0.72);
    bg.addColorStop(0, "#171d3a");
    bg.addColorStop(1, "#070914");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const gap = 0.06;
    PADS.forEach((p, idx) => {
      const isLit = litPad === idx;
      ctx.beginPath();
      ctx.arc(cx, cy, R, p.a0 + gap, p.a1 - gap);
      ctx.arc(cx, cy, R * 0.44, p.a1 - gap, p.a0 + gap, true);
      ctx.closePath();
      ctx.fillStyle = isLit ? p.lit : p.color;
      ctx.globalAlpha = isLit ? 1 : 0.48;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = isLit ? "#fff" : p.color;
      ctx.lineWidth = isLit ? 5 : 2;
      ctx.stroke();
    });

    ctx.fillStyle = "#0f172a";
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.36, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#818cf8"; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.font = "900 32px system-ui"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(String(seq.length || 1), cx, cy - 6);
    ctx.fillStyle = "#94a3b8";
    ctx.font = "700 11px system-ui";
    ctx.fillText(state === "input" ? "REPEAT" : "LISTEN", cx, cy + 20);
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (state !== "input") return;
    const r = canvas.getBoundingClientRect();
    const dx = e.clientX - r.left - cx, dy = e.clientY - r.top - cy;
    const dist = Math.hypot(dx, dy);
    if (dist < R * 0.4 || dist > R * 1.08) return;
    let ang = Math.atan2(dy, dx);
    if (ang < 0) ang += Math.PI * 2;
    const idx = PADS.findIndex((p) => ang >= p.a0 && ang < p.a1);
    if (idx >= 0) pressPad(idx);
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "1" || e.code === "ArrowUp") pressPad(0);
    if (e.key === "2" || e.code === "ArrowRight") pressPad(1);
    if (e.key === "3" || e.code === "ArrowLeft") pressPad(2);
    if (e.key === "4" || e.code === "ArrowDown") pressPad(3);
  });

  muteBtn.addEventListener("click", () => { muted = !muted; muteBtn.textContent = muted ? "MUTE" : "SFX"; });
  playBtn.addEventListener("click", () => { initAudio(); resetGame(); overlay.classList.add("hidden"); });
  adBtn.addEventListener("click", () => {
    if (usedAd) return;
    const go = () => { usedAd = true; overlay.classList.add("hidden"); startShow(); };
    if (window.PlayDeskAds) window.PlayDeskAds.requestRewarded(go, go); else go();
  });

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!THUMB_MODE) update(dt);
    render();
    requestAnimationFrame(loop);
  }

  window.addEventListener("resize", resize);
  resize();

  if (THUMB_MODE) {
    state = "input";
    overlay.classList.add("hidden");
    seq = [0, 1, 3, 2, 1, 0, 3, 2, 1];
    litPad = 3;
    roundEl.textContent = "9";
    statEl.textContent = "YOUR TURN";
  }

  requestAnimationFrame(loop);
})();
