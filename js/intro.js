// Intro in pixel art stile vecchio videogioco di calcio:
// la squadra in maglia stile Ajax con sponsor Magic Bar, il capitano alza la coppa,
// tutti esultano, poi schermo nero ed entri. Il Presidente Erroz guarda dalla tribuna.
// Modalità: "anim" (animata), "static" (immagine ferma, tocca per entrare), "off".

const KEY = "nm-intro-mode";
export const introMode = () => localStorage.getItem(KEY) || "anim";
export const setIntroModeLocal = (m) => localStorage.setItem(KEY, m);

const W = 160, H = 200;
const C = {
  white: "#f4f4f0", red: "#d2122e", redD: "#9c0b20", shortW: "#e9e9e4", black: "#141414",
  sock: "#f4f4f0", eye: "#1a1a1a", mouth: "#7a2a22", teeth: "#ffffff",
  silver: "#d9dde2", silverL: "#ffffff", silverD: "#8a939c", gold: "#e8b730",
};
// 13 giocatori ispirati alle foto del gruppo
const SQUAD = [
  { skin: "#e9b48f", hair: "#2a1a12", style: "curly" },
  { skin: "#f0c29e", hair: "#1b1310", style: "short" },
  { skin: "#d9a07a", hair: "#3b2a1e", style: "cap", cap: "#d8c9a8" },
  { skin: "#efc09b", hair: "#4a2f1d", style: "slick", beard: true },
  { skin: "#e8b28c", hair: "#1e1410", style: "wavy" },
  { skin: "#f2c7a4", hair: "#3a2618", style: "short", glasses: true },
  { skin: "#c98d66", hair: "#1a120d", style: "curly", beard: true },
  { skin: "#f3cba9", hair: "#7a4a28", style: "wavy" },
  { skin: "#d79b73", hair: "#2b1b12", style: "fluffy" },
  { skin: "#eab590", hair: "#5a3a22", style: "fluffy", beard: true },
  { skin: "#f0c4a0", hair: "#20160f", style: "slick", glasses: true },
  { skin: "#e4ad86", hair: "#6b4426", style: "short", beard: true },
  { skin: "#dca17b", hair: "#2e1d13", style: "curly" },
];
const BACK = 7, CAPTAIN = 3;

let ctx;
const P = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };

// numeri casuali ripetibili (folla e stelle uguali a ogni frame)
function rng(seed) { return () => ((seed = (seed * 16807) % 2147483647) / 2147483647); }

function drawBackground(t, party) {
  // cielo notturno
  const g = ctx.createLinearGradient(0, 0, 0, 120);
  g.addColorStop(0, "#050914"); g.addColorStop(1, "#13233f");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, 120);
  const r = rng(7);
  for (let i = 0; i < 40; i++) P(r() * W, r() * 40, 1, 1, r() > .5 ? "#ffffff" : "#8fa8d8");
  // riflettori
  for (const x of [8, 146]) {
    P(x + 2, 14, 2, 56, "#3a4256");
    P(x - 2, 6, 10, 8, "#2a3040");
    for (let i = 0; i < 4; i++) P(x - 1 + i * 2, 7, 1, 1, "#fffbe0"), P(x - 1 + i * 2, 10, 1, 1, "#fffbe0");
    ctx.fillStyle = "rgba(255,251,210,.06)";
    ctx.beginPath(); ctx.moveTo(x + 3, 10); ctx.lineTo(x < 80 ? 90 : 70, 130); ctx.lineTo(x < 80 ? 40 : 120, 130); ctx.fill();
  }
  // spalti con la folla
  P(0, 44, W, 62, "#1c2233");
  for (let row = 0; row < 9; row++) {
    const y = 48 + row * 6;
    P(0, y + 4, W, 1, "#141826");
    const rr = rng(100 + row);
    for (let x = 1; x < W; x += 3) {
      const cols = ["#d2122e", "#f4f4f0", "#e8b730", "#5d7bd6", "#d2122e", "#f4f4f0"];
      const c = cols[Math.floor(rr() * cols.length)];
      const jump = party && rr() > .5 ? Math.round(Math.sin(t / 90 + x) * 1) : 0;
      P(x, y + jump, 2, 2, c);
      P(x, y + 2 + jump, 2, 1, "#e0b090");
    }
  }
  // tribuna VIP del Presidente
  P(112, 60, 40, 22, "#2a1a10"); P(112, 60, 40, 2, C.gold); P(112, 80, 40, 2, C.gold);
  P(114, 62, 36, 18, "#3d2818");
  // cartelloni pubblicitari (il testo è in HTML sopra)
  P(0, 106, W, 12, "#0b0b0b"); P(0, 106, W, 1, "#333"); P(0, 117, W, 1, "#333");
  // prato a strisce
  for (let i = 0; i < 6; i++) P(0, 118 + i * 14, W, 14, i % 2 ? "#2d8a3e" : "#33994a");
  P(0, 118, W, 1, "#e8f5e9");
}

function drawTrophy(cx, by) {
  // coppa "dalle grandi orecchie", argento; by = base in basso
  const x = Math.round(cx) - 7, y = Math.round(by) - 18;
  P(x + 3, y + 16, 8, 2, C.silverD); P(x + 4, y + 15, 6, 1, C.silver);          // base
  P(x + 6, y + 11, 2, 4, C.silver); P(x + 6, y + 11, 1, 4, C.silverL);          // stelo
  P(x + 3, y + 1, 8, 10, C.silver); P(x + 2, y + 2, 10, 7, C.silver);           // coppa
  P(x + 4, y + 2, 2, 7, C.silverL); P(x + 10, y + 3, 1, 6, C.silverD);
  P(x + 3, y, 8, 1, C.silverD);
  // orecchie
  for (const s of [-1, 1]) {
    const hx = s < 0 ? x - 1 : x + 13;
    P(hx, y + 1, 2, 1, C.silver); P(s < 0 ? x - 2 : x + 14, y + 2, 1, 6, C.silver);
    P(hx, y + 8, 2, 1, C.silver); P(s < 0 ? x : x + 12, y + 3, 1, 1, C.silverD);
  }
  P(x + 5, y + 5, 4, 2, C.gold); // targhetta
}

function drawPlayer(p, cx, by, { arms = "down", open = false, holding = false } = {}) {
  // sprite 12 x 22, ancorato in basso al centro
  const x = Math.round(cx) - 6, y = Math.round(by) - 22;
  const s = p.skin, h = p.hair;
  // gambe e calzettoni (Ajax: bianco con riga rossa)
  P(x + 3, y + 17, 2, 2, s); P(x + 7, y + 17, 2, 2, s);
  P(x + 3, y + 19, 2, 2, C.sock); P(x + 7, y + 19, 2, 2, C.sock);
  P(x + 3, y + 19, 2, 1, C.red); P(x + 7, y + 19, 2, 1, C.red);
  P(x + 2, y + 21, 3, 1, C.black); P(x + 7, y + 21, 3, 1, C.black);
  // pantaloncini bianchi
  P(x + 2, y + 15, 8, 2, C.shortW); P(x + 5, y + 16, 2, 1, "#c8c8c2");
  // maglia bianca con banda rossa centrale
  P(x + 1, y + 8, 10, 7, C.white);
  P(x + 4, y + 8, 4, 7, C.red); P(x + 4, y + 14, 4, 1, C.redD);
  P(x + 4, y + 10, 4, 1, "#ffe9a8");          // scritta sponsor MAGIC BAR
  P(x + 2, y + 9, 1, 1, C.gold);              // stemma
  P(x + 5, y + 8, 2, 1, s);                   // scollo
  // braccia
  if (arms === "down") {
    P(x, y + 8, 1, 2, C.white); P(x + 11, y + 8, 1, 2, C.white);
    P(x, y + 10, 1, 4, s); P(x + 11, y + 10, 1, 4, s);
  } else {
    P(x, y + 8, 1, 1, C.white); P(x + 11, y + 8, 1, 1, C.white);
    const top = holding ? -3 : 1;
    P(x - 1, y + top, 1, 8 - top, s); P(x + 12, y + top, 1, 8 - top, s);
    P(x, y + 7, 1, 1, s); P(x + 11, y + 7, 1, 1, s);
  }
  // testa
  P(x + 2, y + 1, 8, 7, s);
  P(x + 1, y + 3, 1, 2, s); P(x + 10, y + 3, 1, 2, s); // orecchie
  // occhi e bocca
  P(x + 4, y + 4, 1, 1, C.eye); P(x + 7, y + 4, 1, 1, C.eye);
  if (open) { P(x + 5, y + 6, 2, 1, C.mouth); P(x + 5, y + 5, 2, 1, C.teeth); }
  else { P(x + 4, y + 6, 4, 1, C.mouth); P(x + 4, y + 5, 1, 1, C.mouth); P(x + 7, y + 5, 1, 1, C.mouth); }
  if (p.glasses) { P(x + 3, y + 3, 3, 1, "#111"); P(x + 6, y + 3, 3, 1, "#111"); P(x + 3, y + 4, 1, 1, "#111"); P(x + 8, y + 4, 1, 1, "#111"); }
  if (p.beard) { P(x + 2, y + 6, 2, 2, h); P(x + 8, y + 6, 2, 2, h); P(x + 3, y + 7, 6, 1, h); if (!open) P(x + 4, y + 6, 4, 1, C.mouth); }
  // capelli
  switch (p.style) {
    case "curly":
      P(x + 1, y, 10, 2, h); P(x + 2, y - 1, 2, 1, h); P(x + 5, y - 1, 2, 1, h); P(x + 8, y - 1, 2, 1, h);
      P(x + 1, y + 2, 1, 2, h); P(x + 10, y + 2, 1, 2, h); break;
    case "fluffy":
      P(x + 1, y - 1, 10, 3, h); P(x, y, 1, 3, h); P(x + 11, y, 1, 3, h); P(x + 3, y - 2, 6, 1, h); break;
    case "slick":
      P(x + 2, y, 8, 2, h); P(x + 1, y + 1, 1, 2, h); P(x + 9, y + 2, 1, 1, h); P(x + 3, y, 3, 1, "#ffffff22"); break;
    case "wavy":
      P(x + 2, y, 8, 2, h); P(x + 4, y - 1, 4, 1, h); P(x + 9, y + 2, 1, 3, h); P(x + 2, y + 2, 2, 1, h); break;
    case "cap":
      P(x + 2, y - 1, 8, 3, p.cap); P(x + 6, y + 2, 6, 1, p.cap); P(x + 5, y - 1, 2, 1, "#b8a888"); P(x + 1, y + 2, 1, 2, h); break;
    default:
      P(x + 2, y, 8, 2, h); P(x + 1, y + 1, 1, 2, h); P(x + 10, y + 1, 1, 2, h);
  }
}

function drawPresident(t, wave) {
  // Presidente Erroz: doppiopetto blu, cravatta rossa, sorriso a 32 denti
  const x = 126, y = 62;
  const s = "#e6a77e", suit = "#1b2440";
  P(x + 1, y + 9, 10, 9, suit); P(x + 5, y + 9, 2, 5, "#ffffff"); P(x + 5, y + 10, 2, 4, "#c4142c");
  P(x + 3, y + 11, 1, 1, "#c9b25a"); P(x + 8, y + 11, 1, 1, "#c9b25a");
  P(x + 2, y + 1, 8, 8, s);
  P(x + 2, y, 8, 2, "#1d1612"); P(x + 1, y + 1, 1, 3, "#1d1612"); P(x + 10, y + 1, 1, 2, "#1d1612");
  P(x + 4, y + 4, 1, 1, C.eye); P(x + 7, y + 4, 1, 1, C.eye);
  P(x + 3, y + 6, 6, 2, C.teeth); P(x + 3, y + 6, 6, 1, "#7a2a22");
  // braccio che saluta
  const up = wave ? (Math.sin(t / 140) > 0 ? 0 : 1) : 1;
  P(x + 11, y + 10, 1, 2, suit);
  P(x + 12, y + 3 + up, 1, 7 - up, suit); P(x + 12, y + 1 + up, 2, 2, s);
  P(x, y + 10, 1, 5, suit); P(x, y + 15, 1, 1, s);
  // ringhiera davanti
  P(112, y + 17, 40, 1, C.gold);
}

const confetti = [];
function drawConfetti(dt) {
  const cols = [C.red, C.white, C.gold, "#5d7bd6", "#d4ff3a"];
  if (confetti.length < 90) for (let i = 0; i < 3; i++) confetti.push({ x: Math.random() * W, y: -2, v: 20 + Math.random() * 30, c: cols[i % cols.length], w: Math.random() * 6 });
  for (const c of confetti) { c.y += c.v * dt; c.x += Math.sin(c.y / 8 + c.w) * .3; P(c.x, c.y, 1, 2, c.c); if (c.y > H) c.y = -2; }
}

function drawScene(t, dt, mode) {
  // fasi: 0-900 squadra ferma, 900-1900 il capitano alza la coppa, 1900+ festa
  const party = mode === "static" || t > 1900;
  const lift = mode === "static" ? 1 : Math.min(1, Math.max(0, (t - 900) / 1000));
  drawBackground(t, party);
  drawPresident(t, true);
  const rows = [
    { list: SQUAD.slice(0, BACK), y: 160, x0: 20, step: 20 },
    { list: SQUAD.slice(BACK), y: 190, x0: 30, step: 20 },
  ];
  let trophyAt = null;
  rows.forEach((row, ri) => row.list.forEach((p, i) => {
    const cx = row.x0 + i * row.step;
    const captain = ri === 0 && i === CAPTAIN;
    let by = row.y, arms = "down", open = false;
    if (party) {
      const ph = t / 110 + i * 1.7 + ri;
      by -= mode === "static" ? (i % 2) * 2 : Math.max(0, Math.sin(ph)) * 5;
      arms = captain || mode === "static" || Math.sin(ph) > -0.3 ? "up" : "down";
      open = true;
    }
    if (captain) { arms = lift > .45 ? "up" : arms; open = open || lift > .5; }
    // ombra
    ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.fillRect(cx - 5, row.y - 1, 10, 2);
    drawPlayer(p, cx, by, { arms, open, holding: captain && arms === "up" });
    // il capitano tiene la coppa davanti al petto, poi la alza sopra la testa
    if (captain) trophyAt = { cx, by: by - 3 - Math.min(1, lift / .45) * 21 };
  }));
  if (trophyAt) drawTrophy(trophyAt.cx, trophyAt.by);
  if (party) {
    drawConfetti(dt);
  }
}

/** Mostra l'intro. Restituisce una promise che si risolve quando l'utente entra nell'app. */
export function runIntro(mode = introMode()) {
  if (mode === "off") return Promise.resolve();
  return new Promise((resolve) => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce && mode === "anim") mode = "static";
    const el = document.createElement("div");
    el.className = "intro";
    el.innerHTML = `
      <div class="intro-stage">
        <canvas width="${W}" height="${H}"></canvas>
        <div class="intro-title"><span>FC NEW MAGIC CLUB</span><b>NEW MAGIC APP</b></div>
        <div class="intro-board"><div>MAGIC BAR · MAGIC BAR · MAGIC BAR · MAGIC BAR · MAGIC BAR · MAGIC BAR · MAGIC BAR · MAGIC BAR ·</div></div>
        <button class="intro-pres" aria-label="Il Presidente"></button>
        <div class="intro-pres-tag">PRES. ERROZ</div>
        <div class="intro-bubble" hidden>Mi consenta!</div>
        <div class="intro-champ" ${mode === "static" ? "" : "hidden"}>CAMPIONI!</div>
      </div>
      <button class="intro-skip">${mode === "static" ? "ENTRA ▶" : "SALTA ▶"}</button>
      <div class="intro-black"></div>`;
    document.body.appendChild(el);
    const canvas = el.querySelector("canvas");
    ctx = canvas.getContext("2d");
    const champ = el.querySelector(".intro-champ"), black = el.querySelector(".intro-black");
    let start = performance.now(), last = start, raf, done = false;
    confetti.length = 0;

    const finish = () => {
      if (done) return; done = true;
      black.classList.add("on");
      setTimeout(() => { el.classList.add("out"); }, 450);
      setTimeout(() => { cancelAnimationFrame(raf); el.remove(); resolve(); }, 900);
    };
    const frame = (now) => {
      const t = now - start, dt = Math.min(.05, (now - last) / 1000); last = now;
      drawScene(t, dt, mode);
      if (mode === "anim") {
        champ.hidden = t < 2000;
        if (t > 4600) return finish();
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    el.querySelector(".intro-skip").addEventListener("click", finish);
    if (mode === "static") el.querySelector("canvas").addEventListener("click", finish);
    el.querySelector(".intro-pres").addEventListener("click", (e) => {
      e.stopPropagation();
      const b = el.querySelector(".intro-bubble"); b.hidden = false;
      setTimeout(() => { b.hidden = true; }, 1800);
    });
  });
}
