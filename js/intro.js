// Intro "stadio": la squadra del FC New Magic Club in maglia stile Ajax (sponsor Magic Bar),
// il capitano alza la coppa e tutti esultano. Sugli spalti tanto pubblico, in tribuna il
// Presidente Erroz, nell'angolo il New Magic Bar con due giocatori che bevono.
// Si entra solo col tasto "Vai a calcetto".
// Modalità: "anim" (animata), "static" (ferma), "off" (nessuna intro).
import { db } from "./store.js";
import { playerStats } from "./stats.js";

const KEY = "nm-intro-mode";
export const introMode = () => localStorage.getItem(KEY) || "anim";
export const setIntroModeLocal = (m) => localStorage.setItem(KEY, m);

const W = 360, H = 640;
const SKINS = ["#f1c6a3", "#e9b48f", "#dca17b", "#f3cba9", "#d79b73", "#c98d66", "#eab590"];
const HAIRS = ["#2a1a12", "#1b1310", "#3b2a1e", "#4a2f1d", "#6b4426", "#1e1410", "#5a3a22"];
const STYLES = ["short", "curly", "slick", "wavy", "fluffy", "short", "curly", "slick", "cap"];
const RED = "#d2122e";

let ctx, S = 1;
const logo = new Image(); logo.src = "assets/logo.png";
const photos = new Map();
function photoOf(p) {
  if (!p?.photo) return null;
  let img = photos.get(p.id);
  if (!img || img.src !== p.photo) { img = new Image(); img.src = p.photo; photos.set(p.id, img); }
  return img.complete && img.naturalWidth ? img : null;
}
function hash(s) { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }
function rng(seed) { return () => ((seed = (seed * 16807) % 2147483647) / 2147483647); }
function lookFor(id, i) {
  const h = (hash(id) + i) >>> 0;
  return { skin: SKINS[h % SKINS.length], hair: HAIRS[(h >>> 3) % HAIRS.length], style: STYLES[(h >>> 5) % STYLES.length],
    beard: (h >>> 8) % 3 === 0, glasses: (h >>> 10) % 5 === 0 };
}

// ---------------------------------------------------------------- utilità di disegno
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v + amt * 255)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function ell(x, y, rx, ry, fill) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); }
function limb(x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}
function hgrad(x, w, a, b, c) {
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, a); g.addColorStop(.45, b); g.addColorStop(1, c); return g;
}

// ---------------------------------------------------------------- testa
function drawHead(cx, cy, r, look, { open = false, photo = null } = {}) {
  if (photo) {
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
    const s = Math.min(photo.naturalWidth, photo.naturalHeight);
    ctx.drawImage(photo, (photo.naturalWidth - s) / 2, (photo.naturalHeight - s) / 2, s, s, cx - r, cy - r, r * 2, r * 2);
    const g = ctx.createRadialGradient(cx - r * .4, cy - r * .5, r * .2, cx, cy, r);
    g.addColorStop(0, "rgba(255,255,255,.18)"); g.addColorStop(1, "rgba(0,0,0,.25)");
    ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.restore();
    ctx.lineWidth = 1.6; ctx.strokeStyle = "#fff"; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    return;
  }
  const { skin, hair, style } = look;
  // capelli dietro (ricci / voluminosi)
  if (style === "fluffy") ell(cx, cy - r * .35, r * 1.18, r * .95, hair);
  if (style === "curly") for (let a = 0; a < 9; a++) {
    const an = Math.PI + (a / 8) * Math.PI;
    ell(cx + Math.cos(an) * r * .95, cy - r * .1 + Math.sin(an) * r * .95, r * .38, r * .38, shade(hair, a % 2 ? .04 : -.02));
  }
  // orecchie
  ell(cx - r * .98, cy + r * .1, r * .2, r * .28, shade(skin, -.06));
  ell(cx + r * .98, cy + r * .1, r * .2, r * .28, shade(skin, -.06));
  // viso con volume
  const g = ctx.createRadialGradient(cx - r * .35, cy - r * .4, r * .15, cx, cy, r * 1.05);
  g.addColorStop(0, shade(skin, .1)); g.addColorStop(.7, skin); g.addColorStop(1, shade(skin, -.14));
  ctx.beginPath(); ctx.ellipse(cx, cy, r * .92, r, 0, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
  // barba
  if (look.beard) {
    ctx.beginPath(); ctx.ellipse(cx, cy + r * .35, r * .82, r * .62, 0, 0, Math.PI); ctx.fillStyle = shade(hair, .05); ctx.globalAlpha = .85; ctx.fill(); ctx.globalAlpha = 1;
  }
  // capelli sopra
  ctx.fillStyle = hair;
  ctx.beginPath();
  switch (style) {
    case "slick":
      ctx.ellipse(cx, cy - r * .42, r * .95, r * .62, -.15, Math.PI * 1.02, Math.PI * 2.02); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx + r * .2, cy - r * .62, r * .55, r * .25, -.3, 0, Math.PI * 2); break;
    case "wavy":
      ctx.ellipse(cx, cy - r * .4, r * 1.0, r * .68, 0, Math.PI, Math.PI * 2); ctx.fill();
      ctx.beginPath(); for (let i = 0; i < 4; i++) ctx.ellipse(cx - r * .6 + i * r * .4, cy - r * .5, r * .25, r * .2, 0, 0, Math.PI * 2); break;
    case "cap":
      ctx.fillStyle = "#d8c9a8"; ctx.ellipse(cx, cy - r * .45, r * 1.0, r * .7, 0, Math.PI, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx + r * .45, cy - r * .42, r * .75, r * .18, 0, 0, Math.PI * 2); ctx.fillStyle = "#c2b18e"; break;
    case "curly": case "fluffy":
      ctx.ellipse(cx, cy - r * .5, r * .95, r * .55, 0, Math.PI, Math.PI * 2); break;
    default:
      ctx.ellipse(cx, cy - r * .42, r * .96, r * .62, 0, Math.PI * 1.03, Math.PI * 1.97);
  }
  ctx.fill();
  // lucido sui capelli
  ell(cx - r * .3, cy - r * .78, r * .3, r * .1, "rgba(255,255,255,.12)");
  // occhi e sopracciglia
  for (const s of [-1, 1]) {
    ell(cx + s * r * .36, cy - r * .02, r * .16, r * .13, "#fff");
    ell(cx + s * r * .36, cy, r * .09, r * .1, "#2a1a12");
    limb(cx + s * r * .2, cy - r * .3, cx + s * r * .52, cy - r * .34, r * .1, shade(look.hair, .05));
  }
  if (look.glasses) {
    ctx.strokeStyle = "#111"; ctx.lineWidth = r * .09;
    for (const s of [-1, 1]) { rr(cx + s * r * .36 - r * .26, cy - r * .2, r * .52, r * .38, r * .1); ctx.stroke(); }
    limb(cx - r * .1, cy - r * .05, cx + r * .1, cy - r * .05, r * .08, "#111");
  }
  // naso e bocca
  ell(cx, cy + r * .22, r * .1, r * .08, shade(skin, -.12));
  if (open) {
    ctx.beginPath(); ctx.ellipse(cx, cy + r * .55, r * .3, r * .24, 0, 0, Math.PI * 2); ctx.fillStyle = "#6e1d1d"; ctx.fill();
    ctx.fillStyle = "#fff"; ctx.fillRect(cx - r * .22, cy + r * .38, r * .44, r * .1);
  } else {
    ctx.strokeStyle = "#7a2a22"; ctx.lineWidth = r * .1; ctx.lineCap = "round";
    ctx.beginPath(); ctx.arc(cx, cy + r * .3, r * .3, .25 * Math.PI, .75 * Math.PI); ctx.stroke();
  }
}

// ---------------------------------------------------------------- giocatore in piedi
function drawPlayer(cx, foot, look, { up = false, open = false, jump = 0, photo = null, holding = false, k = 1 } = {}) {
  // ombra a terra (non salta)
  ell(cx, foot + 1, 17 * k, 4 * k, "rgba(0,0,0,.28)");
  ctx.save(); ctx.translate(cx, foot - jump); ctx.scale(k, k);
  const skin = look.skin;
  // gambe: coscia, calzettone Ajax, scarpa
  for (const s of [-1, 1]) {
    limb(s * 6, -34, s * 7, -24, 7.5, shade(skin, -.04));
    limb(s * 7, -23, s * 7.5, -6, 7, "#f1f1ec");
    limb(s * 7, -20, s * 7.3, -16, 7.2, RED);
    ell(s * 8.5, -3, 6.5, 3.6, "#141414"); ell(s * 7.5, -4.6, 2.5, 1, "rgba(255,255,255,.35)");
  }
  // pantaloncini
  rr(-13, -46, 26, 15, 4); ctx.fillStyle = hgrad(-13, 26, "#cfcfc8", "#ffffff", "#c4c4bd"); ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,.12)"; ctx.fillRect(-.6, -38, 1.2, 7);
  // braccia (dietro al busto se giù)
  const arm = (s) => {
    const sx = s * 14, sy = -68;
    const hx = up ? s * (holding ? 9 : 21) : s * 18, hy = up ? (holding ? -103 : -98) : -46;
    const mx = sx + (hx - sx) * .38, my = sy + (hy - sy) * .38;
    limb(sx, sy, mx, my, 7.5, "#efefea");
    limb(mx, my, hx, hy, 6, skin);
    ell(hx, hy, 3.4, 3.4, shade(skin, -.03));
  };
  if (!up) { arm(-1); arm(1); }
  // maglia con volume
  ctx.beginPath();
  ctx.moveTo(-15, -70); ctx.quadraticCurveTo(-17, -66, -14, -46); ctx.lineTo(14, -46); ctx.quadraticCurveTo(17, -66, 15, -70);
  ctx.quadraticCurveTo(0, -74, -15, -70); ctx.closePath();
  ctx.fillStyle = hgrad(-16, 32, "#d6d6cf", "#ffffff", "#c9c9c2"); ctx.fill();
  // banda rossa centrale
  ctx.save(); ctx.clip();
  ctx.fillStyle = hgrad(-7, 14, "#a50d22", RED, "#9c0b20"); ctx.fillRect(-7, -76, 14, 32);
  ctx.restore();
  // sponsor e stemma
  ctx.font = "800 5.2px Inter, sans-serif"; ctx.textAlign = "center";
  ctx.fillStyle = "#fff"; ctx.fillText("MAGIC BAR", 0, -56);
  if (logo.complete && logo.naturalWidth) {
    ctx.save(); ctx.beginPath(); ctx.arc(-10, -64, 3.2, 0, Math.PI * 2); ctx.clip(); ctx.drawImage(logo, -13.2, -67.2, 6.4, 6.4); ctx.restore();
  }
  // collo e colletto
  rr(-3.5, -76, 7, 7, 2); ctx.fillStyle = shade(skin, -.08); ctx.fill();
  ctx.strokeStyle = RED; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, -71, 4.5, .1 * Math.PI, .9 * Math.PI); ctx.stroke();
  if (up) { arm(-1); arm(1); }
  drawHead(0, -86, 12.5, look, { open, photo });
  ctx.restore();
}
function drawLabel(cx, y, name) {
  ctx.font = "700 7.5px Inter, sans-serif"; ctx.textAlign = "center";
  const w = ctx.measureText(name).width + 8;
  rr(cx - w / 2, y, w, 11, 5.5); ctx.fillStyle = "rgba(0,0,0,.72)"; ctx.fill();
  ctx.fillStyle = "#fff"; ctx.fillText(name, cx, y + 8.2);
}

// ---------------------------------------------------------------- coppa
function drawTrophy(cx, base, k = 1) {
  ctx.save(); ctx.translate(cx, base); ctx.scale(k, k);
  const silver = (x, w) => hgrad(x, w, "#8d969f", "#ffffff", "#7c858e");
  rr(-9, -6, 18, 6, 1.5); ctx.fillStyle = "#3a2a1a"; ctx.fill();
  rr(-6, -10, 12, 4, 1); ctx.fillStyle = silver(-6, 12); ctx.fill();
  rr(-2, -20, 4, 10, 1); ctx.fillStyle = silver(-2, 4); ctx.fill();
  // coppa
  ctx.beginPath(); ctx.moveTo(-11, -42); ctx.bezierCurveTo(-11, -24, -5, -20, 0, -20); ctx.bezierCurveTo(5, -20, 11, -24, 11, -42); ctx.closePath();
  ctx.fillStyle = silver(-11, 22); ctx.fill();
  ell(0, -42, 11, 2.6, "#b9c0c7");
  // grandi orecchie
  ctx.strokeStyle = silver(-22, 44); ctx.lineWidth = 2.6;
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(s * 10, -40); ctx.bezierCurveTo(s * 25, -48, s * 25, -24, s * 7, -25); ctx.stroke();
  }
  ell(-4, -33, 1.6, 6, "rgba(255,255,255,.6)");
  ctx.restore();
}

// ---------------------------------------------------------------- pubblico (pre-disegnato)
function crowdLayer(cheer) {
  const c = document.createElement("canvas");
  c.width = Math.round(W * S); c.height = Math.round(H * S);
  const save = ctx; ctx = c.getContext("2d"); ctx.setTransform(S, 0, 0, S, 0, 0);
  const r = rng(42);
  const tops = [RED, "#ffffff", "#e8b730", "#ff7fb0", "#7aa2ff", RED, "#ffffff", "#b06cff"];
  for (let row = 0; row < 15; row++) {
    const y = 158 + row * 15.5, k = .78 + row * .025;
    ctx.fillStyle = row % 2 ? "#1f2536" : "#252c40"; ctx.fillRect(0, y - 9 * k, W, 15.5);
    for (let x = 6 + (row % 2) * 7; x < W; x += 14 * k) {
      const woman = r() < .78, curly = woman && r() < .4, skin = SKINS[Math.floor(r() * SKINS.length)];
      const hair = woman && r() < .3 ? ["#c98a3a", "#e3c27a", "#8a3b1e"][Math.floor(r() * 3)] : HAIRS[Math.floor(r() * HAIRS.length)];
      const top = tops[Math.floor(r() * tops.length)];
      const jump = cheer && r() < .55 ? -2.5 : 0;
      const hy = y - 6 * k + jump;
      if (cheer && r() < .45) { limb(x - 5 * k, y - 2 * k, x - 7 * k, y - 15 * k + jump, 2.2 * k, skin); limb(x + 5 * k, y - 2 * k, x + 7 * k, y - 15 * k + jump, 2.2 * k, skin); }
      // capelli lunghi dietro
      if (woman && !curly) { rr(x - 5 * k, hy - 3 * k, 10 * k, 11 * k, 4 * k); ctx.fillStyle = hair; ctx.fill(); }
      if (curly) for (let a = 0; a < 8; a++) ell(x + Math.cos(a * .8) * 4.6 * k, hy + Math.sin(a * .8) * 4.2 * k + 1.5 * k, 2.4 * k, 2.4 * k, hair);
      // busto
      rr(x - 6 * k, y - 1 * k + jump, 12 * k, 9 * k, 4 * k); ctx.fillStyle = top; ctx.fill();
      // testa
      ell(x, hy, 3.6 * k, 4 * k, skin);
      ctx.fillStyle = hair; ctx.beginPath(); ctx.ellipse(x, hy - 1.8 * k, 3.8 * k, 2.6 * k, 0, Math.PI, Math.PI * 2); ctx.fill();
      if (woman && !curly && r() < .3) ell(x + 4 * k, hy - 2 * k, 1.6 * k, 1.6 * k, hair); // codino
      if (cheer && r() < .12) { ctx.fillStyle = r() < .5 ? RED : "#fff"; ctx.fillRect(x - 8 * k, hy - 14 * k, 16 * k, 3 * k); } // sciarpa
    }
  }
  ctx = save;
  return c;
}

// ---------------------------------------------------------------- scena fissa
function drawSky() {
  const g = ctx.createLinearGradient(0, 0, 0, 160);
  g.addColorStop(0, "#04070f"); g.addColorStop(1, "#18284a");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, 170);
  const r = rng(3);
  for (let i = 0; i < 60; i++) ell(r() * W, r() * 120, .6, .6, r() > .5 ? "#fff" : "#9fb4e6");
  for (const x of [22, 338]) {
    limb(x, 40, x, 150, 4, "#2e3446");
    rr(x - 16, 24, 32, 18, 3); ctx.fillStyle = "#2a3040"; ctx.fill();
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) ell(x - 11 + i * 7.3, 29 + j * 8, 2.6, 2.6, "#fffbe0");
    const lg = ctx.createRadialGradient(x, 33, 2, x, 33, 120);
    lg.addColorStop(0, "rgba(255,250,210,.35)"); lg.addColorStop(1, "rgba(255,250,210,0)");
    ctx.fillStyle = lg; ctx.fillRect(x - 120, 0, 240, 200);
  }
  // tetto della curva
  ctx.fillStyle = "#11151f"; ctx.fillRect(0, 140, W, 12);
}
function drawPitch(t) {
  for (let i = 0; i < 8; i++) {
    const y0 = 420 + i * 28;
    ctx.fillStyle = i % 2 ? "#2b8a3d" : "#32984a"; ctx.fillRect(0, y0, W, 28);
  }
  const g = ctx.createLinearGradient(0, 420, 0, 640);
  g.addColorStop(0, "rgba(0,0,0,.25)"); g.addColorStop(.3, "rgba(0,0,0,0)"); ctx.fillStyle = g; ctx.fillRect(0, 420, W, 220);
  ctx.fillStyle = "rgba(255,255,255,.8)"; ctx.fillRect(0, 421, W, 2);
  // tabellone pubblicitario con scritta che scorre
  ctx.fillStyle = "#0b0b0b"; ctx.fillRect(0, 398, W, 22); ctx.fillStyle = "#2a2a2a"; ctx.fillRect(0, 398, W, 1.5);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 399, W, 21); ctx.clip();
  ctx.font = "900 12px 'Barlow Condensed', sans-serif"; ctx.textAlign = "left";
  ctx.shadowColor = "#ffb300"; ctx.shadowBlur = 6; ctx.fillStyle = "#ffd66b";
  const txt = "NEW MAGIC BAR  ·  MAGIC BAR  ·  ", tw = ctx.measureText(txt).width;
  for (let x = -((t / 40) % tw); x < W; x += tw) ctx.fillText(txt, x, 413.5);
  ctx.restore();
}

// ---------------------------------------------------------------- Presidente Erroz
function drawPresident(t, wave) {
  const bx = 236, by = 152;
  rr(bx, by, 116, 66, 6); ctx.fillStyle = "#3a2414"; ctx.fill();
  rr(bx + 4, by + 4, 108, 58, 4); ctx.fillStyle = "#5a3a22"; ctx.fill();
  ctx.fillStyle = "rgba(255,230,160,.15)"; ctx.fillRect(bx + 4, by + 4, 108, 20);
  const cx = bx + 58, cy = by + 60;
  // completo blu doppiopetto
  ctx.beginPath(); ctx.moveTo(cx - 20, cy); ctx.quadraticCurveTo(cx - 21, cy - 24, cx - 12, cy - 28); ctx.lineTo(cx + 12, cy - 28);
  ctx.quadraticCurveTo(cx + 21, cy - 24, cx + 20, cy); ctx.closePath(); ctx.fillStyle = hgrad(cx - 20, 40, "#141b33", "#2a3558", "#11172b"); ctx.fill();
  ctx.beginPath(); ctx.moveTo(cx - 6, cy - 28); ctx.lineTo(cx, cy - 14); ctx.lineTo(cx + 6, cy - 28); ctx.fillStyle = "#fff"; ctx.fill();
  ctx.beginPath(); ctx.moveTo(cx - 2, cy - 27); ctx.lineTo(cx + 2, cy - 27); ctx.lineTo(cx + 1.5, cy - 13); ctx.lineTo(cx, cy - 11); ctx.lineTo(cx - 1.5, cy - 13); ctx.fillStyle = "#c4142c"; ctx.fill();
  ell(cx - 5, cy - 8, 1.2, 1.2, "#c9b25a"); ell(cx + 5, cy - 8, 1.2, 1.2, "#c9b25a");
  // braccio che saluta
  const a = wave ? Math.sin(t / 160) * .35 : 0;
  ctx.save(); ctx.translate(cx + 15, cy - 24); ctx.rotate(-1.1 + a);
  limb(0, 0, 0, -18, 7, "#1d2645"); ell(0, -21, 3.6, 3.8, "#e6a77e"); ctx.restore();
  // testa con sorriso a 32 denti
  const look = { skin: "#e6a77e", hair: "#1d1612", style: "slick" };
  drawHead(cx, cy - 40, 12, look, { open: false });
  ctx.fillStyle = "#fff"; rr(cx - 6, cy - 37, 12, 4.4, 2); ctx.fill();
  ctx.strokeStyle = "#7a2a22"; ctx.lineWidth = .8; ctx.stroke();
  // ringhiera
  ctx.fillStyle = "#e8b730"; ctx.fillRect(bx, by + 62, 116, 4);
  for (let i = 0; i < 8; i++) ctx.fillRect(bx + 4 + i * 15, by + 50, 2, 13);
}

// ---------------------------------------------------------------- New Magic Bar
const bar = { fall: -1 };
function drawBar(t) {
  const x0 = 4, y0 = 300;
  rr(x0, y0, 150, 98, 8); ctx.fillStyle = "#2b1a10"; ctx.fill();
  // scaffale con bottiglie
  ctx.fillStyle = "#4a2e1a"; ctx.fillRect(x0 + 8, y0 + 34, 134, 3);
  const r = rng(9);
  for (let i = 0; i < 14; i++) {
    const bx = x0 + 12 + i * 9.4, c = ["#2f7d32", "#8a3b1e", "#d9c56a", "#3a5fa8", "#b0272e"][Math.floor(r() * 5)];
    rr(bx, y0 + 20, 6, 14, 1.5); ctx.fillStyle = c; ctx.fill(); ctx.fillRect(bx + 2, y0 + 16, 2, 5);
  }
  // insegna al neon
  ctx.save(); ctx.font = "900 15px 'Barlow Condensed', sans-serif"; ctx.textAlign = "center";
  ctx.shadowColor = "#ff4fa3"; ctx.shadowBlur = 10 + Math.sin(t / 300) * 3; ctx.fillStyle = "#ffd1ea";
  ctx.fillText("NEW MAGIC BAR", x0 + 75, y0 + 14); ctx.restore();
  // bancone
  rr(x0 + 4, y0 + 66, 142, 30, 4); ctx.fillStyle = hgrad(x0, 150, "#6b4426", "#9a6a3f", "#5a3820"); ctx.fill();
  ctx.fillStyle = "#c08a55"; ctx.fillRect(x0 + 4, y0 + 66, 142, 3);
  // due giocatori sugli sgabelli
  const fallT = bar.fall < 0 ? -1 : (t - bar.fall) / 1000;
  if (fallT > 3.2) bar.fall = -1;
  [[x0 + 45, 0], [x0 + 105, 1]].forEach(([sx, i]) => drawDrinker(sx, y0 + 96, i, t, fallT));
}
function drawDrinker(sx, floor, i, t, fallT) {
  const look = i ? { skin: "#e9b48f", hair: "#3b2a1e", style: "curly", beard: true } : { skin: "#f0c29e", hair: "#1b1310", style: "slick" };
  const dir = i ? 1 : -1;
  // caduta: ruota attorno ai piedi dello sgabello
  let ang = 0, drop = 0;
  if (fallT >= 0) {
    const p = Math.min(1, fallT / .45);
    ang = dir * p * p * 1.45; drop = p * 8;
    if (fallT > 2.4) { const q = Math.min(1, (fallT - 2.4) / .6); ang *= 1 - q; drop *= 1 - q; }
  }
  // sgabello
  ctx.save(); ctx.translate(sx, floor); ctx.rotate(ang * .5);
  limb(-6, 0, -4, -20, 2, "#888"); limb(6, 0, 4, -20, 2, "#888");
  ell(0, -21, 9, 3, "#b01e2e");
  ctx.restore();
  ctx.save(); ctx.translate(sx, floor - drop); ctx.rotate(ang); ctx.scale(.62, .62);
  // seduto: busto, gambe in avanti
  for (const s of [-1, 1]) { limb(s * 6, -40, s * 9, -22, 7, "#f1f1ec"); limb(s * 9, -22, s * 9, -6, 6.5, "#f1f1ec"); ell(s * 10, -3, 6, 3.4, "#141414"); }
  rr(-13, -50, 26, 13, 4); ctx.fillStyle = "#f4f4ef"; ctx.fill();
  ctx.beginPath(); ctx.moveTo(-15, -72); ctx.quadraticCurveTo(-17, -66, -14, -48); ctx.lineTo(14, -48); ctx.quadraticCurveTo(17, -66, 15, -72); ctx.closePath();
  ctx.fillStyle = hgrad(-16, 32, "#d6d6cf", "#ffffff", "#c9c9c2"); ctx.fill();
  ctx.save(); ctx.clip(); ctx.fillStyle = RED; ctx.fillRect(-7, -80, 14, 34); ctx.restore();
  // braccio con la birra che va su e giù
  const sip = fallT >= 0 ? 0 : Math.max(0, Math.sin(t / 600 + i * 2));
  const hx = dir * -4 + dir * 10 * (1 - sip), hy = -60 - sip * 22;
  limb(dir * 14, -68, hx, hy, 6, look.skin);
  rr(hx - 4, hy - 12, 9, 13, 2); ctx.fillStyle = "#f2b630"; ctx.fill(); ell(hx + .5, hy - 12, 4.8, 2.4, "#fffbe8");
  limb(-dir * 14, -68, -dir * 17, -50, 6, look.skin);
  drawHead(0, -86, 12.5, look, { open: fallT >= 0 });
  // guance rosse da brillo
  ell(-6, -82, 2.6, 1.6, "rgba(230,60,60,.45)"); ell(6, -82, 2.6, 1.6, "rgba(230,60,60,.45)");
  ctx.restore();
  if (fallT >= 0 && fallT < 2.4) {
    ctx.font = "900 11px 'Barlow Condensed', sans-serif"; ctx.textAlign = "center"; ctx.fillStyle = "#ffe08a";
    ctx.fillText(i ? "HIC!" : "BURP!", sx + dir * 14, floor - 64 - Math.sin(fallT * 6) * 2);
  }
}

// ---------------------------------------------------------------- squadra
function roster() {
  const list = db.players.map((p) => ({ p, st: playerStats(p.id) }))
    .sort((a, b) => b.st.played - a.st.played || (b.st.avg ?? 0) - (a.st.avg ?? 0)).slice(0, 13);
  if (!list.length) return [];
  const cap = list.reduce((a, b) => ((b.st.avg ?? 0) > (a.st.avg ?? 0) ? b : a));
  const rest = list.filter((x) => x !== cap);
  const back = rest.slice(0, 6); back.splice(Math.min(3, back.length), 0, cap);
  return [back, rest.slice(6)].map((row) => row.map((x) => x.p));
}
const confetti = [];
function drawConfetti(dt) {
  const cols = [RED, "#fff", "#e8b730", "#ff7fb0", "#d4ff3a"];
  if (dt > 0 && confetti.length < 140) for (let i = 0; i < 3; i++) confetti.push({ x: Math.random() * W, y: -4, v: 40 + Math.random() * 60, c: cols[(confetti.length + i) % 5], a: Math.random() * 6 });
  for (const c of confetti) {
    c.y += c.v * dt; c.a += dt * 6; if (c.y > H) c.y = -4;
    ctx.save(); ctx.translate(c.x + Math.sin(c.a) * 4, c.y); ctx.rotate(c.a); ctx.fillStyle = c.c; ctx.fillRect(-1.5, -3, 3, 6); ctx.restore();
  }
}

let crowd = null;
function drawScene(t, dt, mode) {
  const party = mode === "static" || t > 1900;
  const pt = mode === "static" ? 2600 : t;
  const lift = mode === "static" ? 1 : Math.min(1, Math.max(0, (t - 800) / 1000));
  ctx.clearRect(0, 0, W, H);
  drawSky();
  ctx.fillStyle = "#1a1f2e"; ctx.fillRect(0, 150, W, 250);
  if (crowd) ctx.drawImage(crowd[party && mode !== "static" && Math.floor(t / 260) % 2 ? 1 : 0], 0, 0, W, H);
  drawPresident(t, true);
  drawPitch(mode === "static" ? 0 : t);
  drawBar(t);
  const rows = roster();
  const lines = [{ y: 528, list: rows[0] || [] }, { y: 612, list: rows[1] || [] }];
  let trophy = null; const labels = [];
  lines.forEach((ln, ri) => {
    const n = ln.list.length, step = Math.min(48, 330 / Math.max(1, n));
    ln.list.forEach((p, i) => {
      const cx = W / 2 + (i - (n - 1) / 2) * step;
      const captain = ri === 0 && i === Math.min(3, n - 1);
      const ph = pt / 120 + i * 1.7 + ri * 2;
      const jump = party ? (mode === "static" ? (i % 2) * 3 : Math.max(0, Math.sin(ph)) * 9) : 0;
      const up = captain ? lift > .45 : party && (mode === "static" || Math.sin(ph) > -.3);
      const look = lookFor(p.id, i);
      drawPlayer(cx, ln.y, look, { up, open: party || (captain && lift > .5), jump, photo: photoOf(p), holding: captain && up });
      labels.push([cx, ri === 0 ? ln.y - 34 : ln.y + 4, p.nickname || p.name]);
      if (captain) trophy = { cx, base: ln.y - jump - 50 - Math.min(1, lift / .45) * 50 };
    });
  });
  if (trophy) drawTrophy(trophy.cx, trophy.base, 1.15);
  for (const l of labels) drawLabel(...l);
  if (party) drawConfetti(mode === "static" ? 0 : dt);
}

/** Mostra l'intro; si entra nell'app col tasto "Vai a calcetto". */
export function runIntro(mode = introMode()) {
  if (mode === "off") return Promise.resolve();
  return new Promise((resolve) => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches && mode === "anim") mode = "static";
    const el = document.createElement("div");
    el.className = "intro";
    el.innerHTML = `
      <div class="intro-col">
      <div class="intro-stage">
        <canvas></canvas>
        <div class="intro-title"><span>FC NEW MAGIC CLUB</span><b>NEW MAGIC APP</b></div>
        <button class="intro-pres-tag" aria-label="Presidente Erroz">PRESIDENTE ERROZ</button>
        <button class="intro-pres" aria-label="Presidente Erroz"></button>
        <button class="intro-bar" aria-label="New Magic Bar"></button>
        <div class="intro-bubble" hidden>Bravi, un camion di signorine prossima settimana!</div>
        <div class="intro-champ" ${mode === "static" ? "" : "hidden"}>CAMPIONI!</div>
      </div>
      <div class="intro-foot"><button class="intro-go">VAI A CALCETTO ⚽</button></div>
      </div>
      <div class="intro-black"></div>`;
    document.body.appendChild(el);
    const stage = el.querySelector(".intro-stage"), canvas = el.querySelector("canvas");
    const fit = () => {
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      canvas.width = Math.round(stage.clientWidth * dpr); canvas.height = Math.round(stage.clientHeight * dpr);
      S = canvas.width / W;
      ctx = canvas.getContext("2d"); ctx.setTransform(S, 0, 0, S, 0, 0);
      crowd = [crowdLayer(false), crowdLayer(true)];
      ctx.setTransform(S, 0, 0, S, 0, 0);
    };
    fit();
    window.addEventListener("resize", fit);
    const champ = el.querySelector(".intro-champ"), black = el.querySelector(".intro-black");
    const start = performance.now(); let last = start, raf, done = false;
    confetti.length = 0; bar.fall = -1;
    if (mode === "static") for (let i = 0; i < 90; i++) confetti.push({ x: Math.random() * W, y: Math.random() * 420, v: 0, c: [RED, "#fff", "#e8b730", "#ff7fb0"][i % 4], a: Math.random() * 6 });

    const frame = (now) => {
      const t = now - start, dt = Math.min(.05, (now - last) / 1000); last = now;
      drawScene(t, dt, mode);
      if (mode === "anim") champ.hidden = t < 2000;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    el.querySelector(".intro-go").addEventListener("click", () => {
      if (done) return; done = true;
      black.classList.add("on");
      setTimeout(() => el.classList.add("out"), 450);
      setTimeout(() => { cancelAnimationFrame(raf); window.removeEventListener("resize", fit); el.remove(); resolve(); }, 900);
    });
    const bubble = el.querySelector(".intro-bubble");
    let bt;
    const pres = () => { bubble.hidden = false; clearTimeout(bt); bt = setTimeout(() => { bubble.hidden = true; }, 3000); };
    el.querySelector(".intro-pres").addEventListener("click", pres);
    el.querySelector(".intro-pres-tag").addEventListener("click", pres);
    el.querySelector(".intro-bar").addEventListener("click", () => { if (bar.fall < 0) bar.fall = performance.now() - start; });
  });
}
