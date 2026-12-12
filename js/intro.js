// Intro "stadio": la squadra del FC New Magic Club in maglia stile Ajax (sponsor Magic Bar),
// il capitano alza la coppa e tutti esultano. Sugli spalti tanto pubblico, in tribuna il
// Presidente Erroz, nell'angolo il New Magic Bar con Finca e AleDagna che bevono.
// Giocatori disegnati in stile realistico (luce, ombre, contorni): chi ha una foto ce l'ha
// incollata sulla faccia così com'è. Si entra solo col tasto "Vai a calcetto".
// Modalità: "anim" (animata), "static" (ferma), "off" (nessuna intro).
import { db } from "./store.js";
import { playerStats, dn } from "./stats.js";
import { photoOf, PRESIDENT_FACE } from "./faces.js";

const KEY = "nm-intro-mode";
export const introMode = () => localStorage.getItem(KEY) || "anim";
export const setIntroModeLocal = (m) => localStorage.setItem(KEY, m);

const W = 360, H = 640;
const SKINS = ["#e8b48f", "#d9a27c", "#c98f68", "#efc29f", "#b97c56", "#e2aa84", "#d4a07e"];
const HAIRS = ["#1d140f", "#2a1b12", "#3a271a", "#4b311f", "#16100c", "#5c3d24"];
const STYLES = ["short", "fade", "slick", "curly", "buzz", "short", "fade", "wavy"];
const FACIAL = ["none", "stubble", "beard", "stubble", "none", "goatee"];
const RED = "#d2122e", SHIRT = "#f2f1ed";
const LX = -0.55, LY = -0.83;          // luce principale dall'alto a sinistra
const RIM = "#ff8fc8";                  // controluce rosa da tramonto
// Finca: riccio, pizzetto, baffetto e taglio al sopracciglio
const FINCA = { skin: "#dca37c", hair: "#1b120d", style: "curly", facial: "goatee", mustache: true, browCut: true };

let ctx, S = 1;
const logo = new Image(); logo.src = "assets/logo.png";

// ---------------------------------------------------------------- foto
const imgs = new Map();
function photoEntry(src) {
  if (!src) return null;
  let e = imgs.get(src);
  if (!e) {
    e = { img: new Image(), skin: null };
    e.img.onload = () => { e.skin = sampleSkin(e.img); };
    e.img.src = src; imgs.set(src, e);
  }
  return e.img.complete && e.img.naturalWidth ? e : null;
}
// colore medio della pelle al centro della foto, per collo, braccia e gambe
function sampleSkin(img) {
  try {
    const c = document.createElement("canvas"); c.width = c.height = 24;
    const x = c.getContext("2d"), w = img.naturalWidth, h = img.naturalHeight;
    x.drawImage(img, w * .3, h * .45, w * .4, h * .3, 0, 0, 24, 24);
    const d = x.getImageData(0, 0, 24, 24).data, px = [];
    for (let i = 0; i < d.length; i += 4) {
      const l = d[i] + d[i + 1] + d[i + 2];
      if (l > 150 && l < 700 && d[i] > d[i + 2] + 10) px.push([d[i], d[i + 1], d[i + 2], l]);
    }
    if (px.length < 30) return null;
    px.sort((a, b) => a[3] - b[3]);
    const mid = px.slice(Math.floor(px.length * .3), Math.floor(px.length * .8));
    const avg = [0, 1, 2].map((k) => Math.round(mid.reduce((s, p) => s + p[k], 0) / mid.length));
    return mix("#" + avg.map((v) => v.toString(16).padStart(2, "0")).join(""), "#f0c4a0", .25);
  } catch { return null; }
}

function hash(s) { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }
function rng(seed) { return () => ((seed = (seed * 16807) % 2147483647) / 2147483647); }
function lookFor(id, i) {
  const h = (hash(id) + i) >>> 0;
  return { skin: SKINS[h % SKINS.length], hair: HAIRS[(h >>> 3) % HAIRS.length], style: STYLES[(h >>> 5) % STYLES.length],
    facial: FACIAL[(h >>> 8) % FACIAL.length], mustache: false, browCut: false };
}

// ---------------------------------------------------------------- utilità di disegno
function rgbOf(c) {
  if (c[0] === "#") { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  return c.match(/\d+/g).slice(0, 3).map(Number);
}
function mix(a, b, t) {
  const A = rgbOf(a), B = rgbOf(b);
  return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join("");
}
const shade = (c, amt) => mix(c, amt >= 0 ? "#ffffff" : "#000000", Math.abs(amt));
const rgba = (c, a) => `rgba(${rgbOf(c).join(",")},${a})`;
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
function ink(w = .55, a = .6) { ctx.strokeStyle = `rgba(28,10,14,${a})`; ctx.lineWidth = w; ctx.lineJoin = "round"; ctx.stroke(); }
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v) => Math.max(0, Math.min(1, v));

// segmento "muscolo": forma affusolata con luce, ombra e controluce
function seg(x1, y1, x2, y2, w1, w2, base, outline = true) {
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len, an = Math.atan2(ny, nx);
  ctx.beginPath();
  ctx.moveTo(x1 + nx * w1 / 2, y1 + ny * w1 / 2);
  ctx.lineTo(x2 + nx * w2 / 2, y2 + ny * w2 / 2);
  ctx.arc(x2, y2, w2 / 2, an, an - Math.PI, true);
  ctx.lineTo(x1 - nx * w1 / 2, y1 - ny * w1 / 2);
  ctx.arc(x1, y1, w1 / 2, an + Math.PI, an, true);
  ctx.closePath();
  const lit = nx * LX + ny * LY >= 0 ? 1 : -1, w = Math.max(w1, w2) / 2, mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  const g = ctx.createLinearGradient(mx + nx * w * lit, my + ny * w * lit, mx - nx * w * lit, my - ny * w * lit);
  g.addColorStop(0, shade(base, .16)); g.addColorStop(.3, base); g.addColorStop(.72, shade(base, -.25));
  g.addColorStop(.88, shade(base, -.32)); g.addColorStop(1, mix(base, RIM, .5));
  ctx.fillStyle = g; ctx.fill();
  if (outline) ink();
}
// "tubo" morbido lungo una serie di punti [x, y, larghezza]: gambe e braccia in un pezzo solo
function tubePath(pts, capEnd = true) {
  const Lp = [], Rp = [];
  pts.forEach(([x, y, w], i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
    Lp.push([x - dy * w / 2, y + dx * w / 2]); Rp.push([x + dy * w / 2, y - dx * w / 2]);
  });
  const through = (P) => {
    for (let i = 1; i < P.length - 1; i++) ctx.quadraticCurveTo(P[i][0], P[i][1], (P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2);
    ctx.lineTo(P[P.length - 1][0], P[P.length - 1][1]);
  };
  const n = pts.length - 1, [ex, ey, ew] = pts[n], [px, py] = pts[n - 1];
  const dl = Math.hypot(ex - px, ey - py) || 1, ux = (ex - px) / dl, uy = (ey - py) / dl;
  ctx.beginPath(); ctx.moveTo(Lp[0][0], Lp[0][1]); through(Lp);
  if (capEnd) ctx.bezierCurveTo(Lp[n][0] + ux * ew * .6, Lp[n][1] + uy * ew * .6, Rp[n][0] + ux * ew * .6, Rp[n][1] + uy * ew * .6, Rp[n][0], Rp[n][1]);
  else ctx.lineTo(Rp[n][0], Rp[n][1]);
  through(Rp.slice().reverse());
  ctx.closePath();
  return { L: Lp, R: Rp };
}
function tube(pts, base, capEnd = true) {
  const edge = tubePath(pts, capEnd);
  const [x1, y1] = pts[0], [x2, y2] = pts[pts.length - 1];
  const len = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / len, ny = (x2 - x1) / len;
  const lit = nx * LX + ny * LY >= 0 ? 1 : -1, w = Math.max(...pts.map((p) => p[2])) / 2, mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  const g = ctx.createLinearGradient(mx + nx * w * lit, my + ny * w * lit, mx - nx * w * lit, my - ny * w * lit);
  g.addColorStop(0, shade(base, .16)); g.addColorStop(.3, base); g.addColorStop(.72, shade(base, -.25));
  g.addColorStop(.88, shade(base, -.32)); g.addColorStop(1, mix(base, RIM, .5));
  ctx.fillStyle = g; ctx.fill(); ink();
  return edge;
}
const P = (a, b, t, w, off = 0) => [a[0] + (b[0] - a[0]) * t + off, a[1] + (b[1] - a[1]) * t, w];

// luce e ombra sopra una forma piatta (path = funzione che traccia la forma)
function volume(path, x0, x1, y0, y1, k = 1) {
  ctx.save(); path(); ctx.clip();
  let g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, `rgba(255,248,235,${.16 * k})`); g.addColorStop(.38, "rgba(255,255,255,0)");
  g.addColorStop(.74, `rgba(30,12,40,${.26 * k})`); g.addColorStop(.9, `rgba(30,12,40,${.36 * k})`); g.addColorStop(1, `rgba(255,140,200,${.55 * k})`);
  ctx.fillStyle = g; ctx.fillRect(x0 - 3, y0 - 3, x1 - x0 + 6, y1 - y0 + 6);
  g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, "rgba(255,255,255,.1)"); g.addColorStop(1, `rgba(30,12,40,${.28 * k})`);
  ctx.fillStyle = g; ctx.fillRect(x0 - 3, y0 - 3, x1 - x0 + 6, y1 - y0 + 6);
  ctx.restore();
}

// ---------------------------------------------------------------- faccia con foto (incollata così com'è)
function photoHead(img, rx = 12.5, ry = 15.5) {
  ctx.save(); ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.clip();
  const iw = img.naturalWidth, ih = img.naturalHeight, sc = Math.max(2 * rx / iw, 2 * ry / ih);
  ctx.drawImage(img, -iw * sc / 2, -ih * sc / 2, iw * sc, ih * sc);
  ctx.restore();
  ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ink(.7, .7);
}

// ---------------------------------------------------------------- faccia disegnata realistica
function facePath() {
  ctx.beginPath();
  ctx.moveTo(0, -13.6);
  ctx.bezierCurveTo(7.2, -13.6, 11, -9, 11, -2.5);
  ctx.bezierCurveTo(11, 3.2, 9.6, 7, 6.6, 10.2);
  ctx.bezierCurveTo(4.6, 12.4, 2.6, 13.7, 0, 13.8);
  ctx.bezierCurveTo(-2.6, 13.7, -4.6, 12.4, -6.6, 10.2);
  ctx.bezierCurveTo(-9.6, 7, -11, 3.2, -11, -2.5);
  ctx.bezierCurveTo(-11, -9, -7.2, -13.6, 0, -13.6);
  ctx.closePath();
}
function hairFill(h) {
  const g = ctx.createLinearGradient(-8, -17, 8, -4);
  g.addColorStop(0, shade(h, .22)); g.addColorStop(.45, h); g.addColorStop(1, shade(h, -.25));
  return g;
}
function curls(h, list, r) {
  for (const [x, y] of list) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    const g = ctx.createRadialGradient(x - r * .4, y - r * .45, r * .1, x, y, r);
    g.addColorStop(0, shade(h, .3)); g.addColorStop(.6, h); g.addColorStop(1, shade(h, -.3));
    ctx.fillStyle = g; ctx.fill(); ink(.3, .45);
  }
}
function drawFace(look, open) {
  const { skin, hair } = look;
  // orecchie
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(s * 10.8, 0.5, 2.3, 3.7, s * .15, 0, Math.PI * 2);
    ctx.fillStyle = shade(skin, s > 0 ? -.15 : -.04); ctx.fill(); ink(.4, .45);
    ctx.beginPath(); ctx.ellipse(s * 11, 0.6, 1, 2, 0, 0, Math.PI * 2); ctx.fillStyle = shade(skin, -.25); ctx.fill();
  }
  // volume dei ricci dietro
  if (look.style === "curly") {
    const pts = [];
    for (let i = 0; i <= 10; i++) { const a = Math.PI * (1.02 + i * .096); pts.push([Math.cos(a) * 13.2, -3 + Math.sin(a) * 13.6]); }
    curls(hair, pts, 3.3);
  }
  // viso
  facePath(); ctx.fillStyle = skin; ctx.fill();
  ctx.save(); facePath(); ctx.clip();
  let g = ctx.createRadialGradient(-4.5, -5, 1, -2, -2, 14);
  g.addColorStop(0, "rgba(255,236,215,.38)"); g.addColorStop(.55, "rgba(255,236,215,0)"); g.addColorStop(1, "rgba(60,20,20,.12)");
  ctx.fillStyle = g; ctx.fillRect(-12, -15, 24, 30);
  g = ctx.createLinearGradient(1, 0, 11.5, 0);
  g.addColorStop(0, "rgba(70,25,20,0)"); g.addColorStop(.6, "rgba(70,25,20,.3)"); g.addColorStop(.88, "rgba(70,25,20,.36)"); g.addColorStop(1, "rgba(255,140,200,.55)");
  ctx.fillStyle = g; ctx.fillRect(0, -15, 12, 30);
  g = ctx.createLinearGradient(0, 4, 0, 14); g.addColorStop(0, "rgba(70,25,20,0)"); g.addColorStop(1, "rgba(70,25,20,.28)");
  ctx.fillStyle = g; ctx.fillRect(-12, 4, 24, 11);
  // zigomi
  ell(-6, 3.2, 2.8, 1.6, "rgba(255,225,205,.22)"); ell(6.2, 3.6, 2.6, 1.6, "rgba(120,40,30,.14)");
  // barba
  if (look.facial === "stubble" || look.facial === "beard") {
    const a = look.facial === "beard" ? .78 : .3;
    ctx.beginPath(); ctx.moveTo(-11, 1); ctx.bezierCurveTo(-9, 6, -6, 7.5, 0, 7.6); ctx.bezierCurveTo(6, 7.5, 9, 6, 11, 1);
    ctx.lineTo(11, 15); ctx.lineTo(-11, 15); ctx.closePath(); ctx.fillStyle = rgba(hair, a); ctx.fill();
    ell(0, 6.2, 4.4, 1.4, rgba(hair, a));
  }
  ctx.restore();
  // occhiaie e orbite
  for (const s of [-1, 1]) ell(s * 4.3, -1.2, 3.3, 2.1, "rgba(90,40,30,.2)");
  // occhi
  for (const s of [-1, 1]) {
    const ex = s * 4.2;
    ell(ex, -.8, 1.95, 1, "#f2ece6");
    ell(ex - .2, -.8, 1, 1, "#3b2516"); ell(ex - .2, -.8, .45, .45, "#0b0705"); ell(ex - .55, -1.15, .28, .28, "#fff");
    ctx.beginPath(); ctx.moveTo(ex - 2.1, -.9); ctx.quadraticCurveTo(ex, -2.3, ex + 2.1, -.9); ctx.strokeStyle = "rgba(30,12,8,.85)"; ctx.lineWidth = .55; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ex - 1.6, .45); ctx.quadraticCurveTo(ex, .9, ex + 1.6, .45); ctx.strokeStyle = "rgba(90,40,30,.35)"; ctx.lineWidth = .35; ctx.stroke();
  }
  // sopracciglia
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(s * 1.7, -3.6); ctx.quadraticCurveTo(s * 4.2, -5.4, s * 7, -4.4);
    ctx.strokeStyle = shade(hair, .05); ctx.lineWidth = 1.25; ctx.lineCap = "round"; ctx.stroke();
  }
  if (look.browCut) { ctx.beginPath(); ctx.moveTo(4.4, -6.2); ctx.lineTo(5.3, -3.1); ctx.strokeStyle = shade(skin, .08); ctx.lineWidth = 1.1; ctx.stroke(); }
  // naso
  ctx.beginPath(); ctx.moveTo(-.4, -1.2); ctx.quadraticCurveTo(-.9, 1.8, -.7, 3.4); ctx.strokeStyle = "rgba(255,240,225,.35)"; ctx.lineWidth = .7; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(1.3, -1); ctx.quadraticCurveTo(2.2, 2.2, 1.9, 4.2); ctx.strokeStyle = "rgba(100,40,28,.3)"; ctx.lineWidth = 1; ctx.stroke();
  ell(0, 4.3, 2, 1.4, shade(skin, -.06)); ell(-.5, 3.9, .8, .5, "rgba(255,240,230,.4)");
  ell(-1.15, 5, .6, .35, "rgba(60,20,15,.65)"); ell(1.15, 5, .6, .35, "rgba(60,20,15,.65)");
  ell(0, 5.9, 2.2, .5, "rgba(90,35,25,.18)");
  // baffetto e pizzetto
  if (look.mustache || look.facial === "goatee") {
    ctx.beginPath(); ctx.moveTo(-3.9, 7.2); ctx.quadraticCurveTo(0, 5.7, 3.9, 7.2); ctx.strokeStyle = rgba(hair, .92); ctx.lineWidth = 1.05; ctx.stroke();
  }
  // bocca
  const lip = mix(skin, "#a0443a", .45);
  if (open) {
    ctx.beginPath(); ctx.ellipse(0, 9.2, 2.9, 1.8, 0, 0, Math.PI * 2); ctx.fillStyle = "#3a0e10"; ctx.fill(); ink(.4, .5);
    ctx.save(); ctx.clip(); ctx.fillStyle = "#ece6dc"; ctx.fillRect(-2.6, 7.3, 5.2, 1.3); ell(0, 10.8, 1.6, .7, "#a8434a"); ctx.restore();
  } else {
    ctx.beginPath(); ctx.moveTo(-3.3, 8.3); ctx.quadraticCurveTo(0, 9.4, 3.3, 8.3); ctx.strokeStyle = shade(lip, -.35); ctx.lineWidth = .75; ctx.stroke();
    ell(0, 9.35, 2.3, .85, lip); ell(-.5, 9.1, 1, .3, "rgba(255,230,220,.35)");
  }
  if (look.facial === "goatee") {
    ctx.beginPath(); ctx.moveTo(-3, 10.4); ctx.quadraticCurveTo(-3.2, 13.6, 0, 14.2); ctx.quadraticCurveTo(3.2, 13.6, 3, 10.4);
    ctx.quadraticCurveTo(0, 11.6, -3, 10.4); ctx.fillStyle = rgba(hair, .9); ctx.fill();
    ell(0, 10.6, .9, .7, rgba(hair, .9));
  }
  facePath(); ink(.55, .6);
  // capelli
  ctx.fillStyle = hairFill(hair);
  const st = look.style;
  if (st === "curly") {
    ctx.beginPath(); ctx.moveTo(-11.4, -1); ctx.bezierCurveTo(-12.5, -12, -6, -17, 0, -17); ctx.bezierCurveTo(6, -17, 12.5, -12, 11.4, -1);
    ctx.bezierCurveTo(9, -7, 5, -9, 0, -9); ctx.bezierCurveTo(-5, -9, -9, -7, -11.4, -1); ctx.fill();
    const pts = [];
    for (let i = 0; i < 8; i++) pts.push([-9.2 + i * 2.65, -9.4 - Math.sin((i / 7) * Math.PI) * 1.6]);
    for (let i = 0; i < 7; i++) pts.push([-8 + i * 2.7, -13.4 - Math.sin((i / 6) * Math.PI) * 2.2]);
    for (let i = 0; i < 4; i++) pts.push([-4.2 + i * 2.8, -17]);
    curls(hair, pts, 2.35);
    return;
  }
  ctx.beginPath();
  if (st === "slick") {
    ctx.moveTo(-11.2, -1.5); ctx.bezierCurveTo(-12.6, -12, -6, -17.6, 1, -17.4); ctx.bezierCurveTo(9, -17.2, 13, -11, 11.2, -1.5);
    ctx.bezierCurveTo(10, -6, 7, -10.5, 1, -10.2); ctx.bezierCurveTo(-4, -10, -8.5, -6.5, -11.2, -1.5);
  } else if (st === "wavy") {
    ctx.moveTo(-11.6, 1); ctx.bezierCurveTo(-13, -12, -6, -17.6, 0.5, -17.4); ctx.bezierCurveTo(8, -17.4, 13.4, -12, 11.6, 1);
    ctx.bezierCurveTo(10, -5, 7, -7, 4, -6.5); ctx.bezierCurveTo(1, -9, -3, -6, -5.5, -8); ctx.bezierCurveTo(-8, -6, -10, -4, -11.6, 1);
  } else {
    const top = st === "buzz" ? -14.6 : -16.4;
    ctx.moveTo(-11.2, -1.5); ctx.bezierCurveTo(-12.4, -11, -7, top, 0.5, top); ctx.bezierCurveTo(8, top, 12.6, -11, 11.2, -1.5);
    ctx.bezierCurveTo(10.6, -4.5, 9.4, -6.8, 7.4, -7.7); ctx.bezierCurveTo(4, -9.2, -2, -9.8, -6, -8.2); ctx.bezierCurveTo(-8.6, -7.2, -10.4, -4.6, -11.2, -1.5);
  }
  ctx.closePath();
  if (st === "buzz") ctx.globalAlpha = .82;
  ctx.fill(); ctx.globalAlpha = 1; ink(.45, .55);
  if (st === "fade") { // lati sfumati
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 10, -3.5, 1.8, 4.2, 0, 0, Math.PI * 2); ctx.fillStyle = rgba(hair, .35); ctx.fill(); }
  }
  // ciocche e riflesso
  ctx.save(); ctx.clip(); ctx.lineCap = "round";
  for (let i = 0; i < 7; i++) {
    const x = -8 + i * 2.6; ctx.beginPath(); ctx.moveTo(x, -16); ctx.quadraticCurveTo(x + 2.5, -13, x + 3, -9);
    ctx.strokeStyle = i % 2 ? rgba(shade(hair, .35), .35) : rgba(shade(hair, -.3), .4); ctx.lineWidth = .45; ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath(); ctx.moveTo(-7.5, -13); ctx.quadraticCurveTo(-4, -16.4, 0, -16); ctx.strokeStyle = "rgba(255,255,255,.22)"; ctx.lineWidth = 1.2; ctx.stroke();
}

// ---------------------------------------------------------------- corpo
function shirtPath(d) {
  ctx.beginPath();
  ctx.moveTo(-5.5, -118 + d);
  ctx.quadraticCurveTo(-12, -117 + d, -17.5, -112.5 + d);
  ctx.quadraticCurveTo(-20.5, -108 + d, -18.6, -97 + d);
  ctx.quadraticCurveTo(-16.2, -86 + d, -15.2, -73.5 + d);
  ctx.quadraticCurveTo(0, -71 + d, 15.2, -73.5 + d);
  ctx.quadraticCurveTo(16.2, -86 + d, 18.6, -97 + d);
  ctx.quadraticCurveTo(20.5, -108 + d, 17.5, -112.5 + d);
  ctx.quadraticCurveTo(12, -117 + d, 5.5, -118 + d);
  ctx.quadraticCurveTo(0, -111.5 + d, -5.5, -118 + d);
  ctx.closePath();
}
function shortsPath(top, hem) {
  const mid = hem - Math.min(8, (hem - top) * .4);
  ctx.beginPath();
  ctx.moveTo(-15, top); ctx.lineTo(15, top);
  ctx.quadraticCurveTo(17.5, (top + hem) / 2, 18, hem);
  ctx.lineTo(1.6, hem + .8); ctx.lineTo(0, mid); ctx.lineTo(-1.6, hem + .8);
  ctx.lineTo(-18, hem);
  ctx.quadraticCurveTo(-17.5, (top + hem) / 2, -15, top);
  ctx.closePath();
}
function boot(x, y) {
  ctx.beginPath(); ctx.moveTo(x - 4.4, y - 1.5);
  ctx.quadraticCurveTo(x - 6.8, y + 6, x - .5, y + 7.3); ctx.quadraticCurveTo(x + 6.8, y + 6.6, x + 4.4, y - 1.5); ctx.closePath();
  const g = ctx.createLinearGradient(x - 6, y, x + 6, y + 6);
  g.addColorStop(0, "#3a3a44"); g.addColorStop(.45, "#141418"); g.addColorStop(1, "#5a3550");
  ctx.fillStyle = g; ctx.fill(); ink(.5, .8);
  ctx.beginPath(); ctx.moveTo(x - 3.6, y + 3.4); ctx.quadraticCurveTo(x, y + 4.6, x + 3.6, y + 3.4); ctx.strokeStyle = "#e8b730"; ctx.lineWidth = .9; ctx.stroke();
  ell(x - 2, y + 1.2, 1.4, .6, "rgba(255,255,255,.35)");
}
function fist(x, y, skin, r = 3.5) {
  ctx.beginPath(); ctx.ellipse(x, y, r, r * 1.08, 0, 0, Math.PI * 2);
  const g = ctx.createRadialGradient(x - r * .4, y - r * .4, r * .2, x, y, r * 1.1);
  g.addColorStop(0, shade(skin, .15)); g.addColorStop(.7, skin); g.addColorStop(1, mix(shade(skin, -.3), RIM, .3));
  ctx.fillStyle = g; ctx.fill(); ink(.45);
  ctx.strokeStyle = "rgba(90,40,30,.35)"; ctx.lineWidth = .35;
  for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(x + i * r * .45, y - r * .2); ctx.lineTo(x + i * r * .45, y + r * .5); ctx.stroke(); }
}
function arm(sx, sy, ex, ey, hx, hy, skin) {
  const Sh = [sx, sy], E = [ex, ey], Hd = [hx, hy];
  tube([[sx, sy, 10], P(Sh, E, .5, 9.6), [ex, ey, 7.4], P(E, Hd, .35, 7.8), P(E, Hd, .88, 5.4), [hx, hy, 5.2]], skin);
  // manica corta con bordino rosso
  const sl = tube([P(Sh, E, -.08, 12.6), P(Sh, E, .28, 11.8), P(Sh, E, .54, 10.8)], SHIRT, false);
  const n = sl.L.length - 1;
  ctx.beginPath(); ctx.moveTo(sl.L[n][0], sl.L[n][1]); ctx.lineTo(sl.R[n][0], sl.R[n][1]); ctx.strokeStyle = RED; ctx.lineWidth = 1.5; ctx.stroke();
  fist(hx, hy, skin);
}
// pose delle braccia: 0 = giù lungo i fianchi, 1 = su in alto. Il braccio ruota sulla spalla
// (un po' in avanti verso chi guarda, per questo la x è accorciata).
function armPose(a) {
  const pu = lerp(.2, 2.65, a), pf = lerp(.08, 2.9, a), fx = .65;
  const ex = 17.2 + Math.sin(pu) * 24 * fx, ey = -110 + Math.cos(pu) * 24;
  return [ex, ey, ex + Math.sin(pf) * 23 * fx, ey + Math.cos(pf) * 23];
}

/**
 * Giocatore "realistico". (x, foot) = punto a terra, k = scala.
 * o: { look, photo, skin, armL, armR (0..1 oppure [ex,ey,hx,hy]), open, jump, seated, shadow }
 */
function figure(x, foot, k, o) {
  const jump = o.jump || 0, d = o.seated ? 22 : 0;
  const skin = o.photo?.skin || o.look.skin;
  if (o.shadow !== false) {
    const g = ctx.createRadialGradient(x, foot + 1, 1, x, foot + 1, 24 * k);
    g.addColorStop(0, "rgba(0,0,0,.42)"); g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, foot + 1, 24 * k, 5.5 * k, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.save(); ctx.translate(x, foot - jump * k); ctx.scale(k, k);
  // gambe
  const L = o.seated
    ? { hip: -48, knee: -36, kx: 11.5, ankle: -11, ax: 10.5, top: -52, hem: -38 }
    : { hip: -70, knee: -37, kx: 9, ankle: -7, ax: 9.6, top: -74, hem: -50 };
  for (const s of [-1, 1]) {
    const Hp = [s * 8.4, L.hip], K = [s * L.kx, L.knee], A = [s * L.ax, L.ankle];
    tube([[Hp[0], Hp[1], 13.6], P(Hp, K, .5, 12.2), [K[0], K[1], 8.8], P(K, A, .3, 10, s * .7), P(K, A, .66, 7.2), [A[0], A[1], 5.4]], skin);
    // calzettone bianco con fascia rossa in alto
    const sock = [P(K, A, .2, 10.4, s * .4), P(K, A, .32, 10.8, s * .7), P(K, A, .66, 8), [A[0], A[1], 6.4]];
    tube(sock, "#f4f3ef");
    ctx.save(); tubePath(sock); ctx.clip();
    ctx.fillStyle = RED; ctx.fillRect(A[0] - 8, sock[0][1] - 2, 16, 4.2);
    ctx.fillStyle = "rgba(30,12,40,.25)"; ctx.fillRect(A[0] + s * 2 - 3, sock[0][1] - 2, 8, 30);
    ctx.restore();
    tubePath(sock); ink();
    boot(A[0], A[1]);
  }
  // pantaloncini
  shortsPath(L.top, L.hem); ctx.fillStyle = SHIRT; ctx.fill();
  ctx.save(); shortsPath(L.top, L.hem); ctx.clip();
  ctx.strokeStyle = "rgba(40,30,60,.18)"; ctx.lineWidth = 1.1;
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 3, L.top + 3); ctx.quadraticCurveTo(s * 9, L.hem - 6, s * 15, L.hem - 1); ctx.stroke(); }
  ctx.fillStyle = RED; ctx.fillRect(-18, L.hem - 1.6, 36, 1.6);
  ctx.restore();
  volume(() => shortsPath(L.top, L.hem), -18, 18, L.top, L.hem + 1);
  shortsPath(L.top, L.hem); ink();
  // braccia: dietro la maglia (spalla coperta), davanti se seduto a bere
  const arms = () => {
    for (const [s, a] of [[-1, o.armL ?? 0], [1, o.armR ?? 0]]) {
      const [ex, ey, hx, hy] = Array.isArray(a) ? a : armPose(a);
      arm(s * 16.4, -110 + d, s * ex, ey + d, s * hx, hy + d, skin);
    }
  };
  if (!o.seated) arms();
  // collo
  seg(0, -127 + d, 0, -112 + d, 9.2, 10.4, skin);
  ell(0, -121.5 + d, 5.4, 2.4, "rgba(50,18,14,.35)");
  // maglia
  shirtPath(d); ctx.fillStyle = SHIRT; ctx.fill();
  ctx.save(); shirtPath(d); ctx.clip();
  const bg = ctx.createLinearGradient(-7, 0, 7, 0); bg.addColorStop(0, "#b50d26"); bg.addColorStop(.4, RED); bg.addColorStop(1, "#a80b22");
  ctx.fillStyle = bg; ctx.fillRect(-6.9, -125 + d, 13.8, 60);
  ctx.strokeStyle = "rgba(40,20,50,.2)"; ctx.lineWidth = 1.2; ctx.lineCap = "round";
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(s * 17, -98 + d); ctx.quadraticCurveTo(s * 9, -90 + d, s * 4, -80 + d); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s * 15, -82 + d); ctx.quadraticCurveTo(s * 8, -78 + d, s * 2, -76 + d); ctx.stroke();
  }
  ctx.strokeStyle = "rgba(255,255,255,.4)"; ctx.lineWidth = .6;
  ctx.beginPath(); ctx.moveTo(-15.5, -95 + d); ctx.quadraticCurveTo(-9, -88 + d, -5, -79 + d); ctx.stroke();
  ctx.restore();
  ctx.font = "900 5.8px 'Barlow Condensed', Inter, sans-serif"; ctx.textAlign = "center";
  ctx.fillStyle = "#14182c"; ctx.fillText("MAGIC BAR", 0, -93 + d);
  if (logo.complete && logo.naturalWidth) {
    ctx.save(); ctx.beginPath(); ctx.arc(10.2, -105 + d, 2.8, 0, Math.PI * 2); ctx.clip(); ctx.drawImage(logo, 7.4, -107.8 + d, 5.6, 5.6); ctx.restore();
  }
  volume(() => shirtPath(d), -20, 20, -118 + d, -71 + d);
  shirtPath(d); ink(.6);
  ctx.beginPath(); ctx.moveTo(-5.6, -117.8 + d); ctx.quadraticCurveTo(0, -111.2 + d, 5.6, -117.8 + d);
  ctx.strokeStyle = RED; ctx.lineWidth = 1.7; ctx.stroke();
  if (o.seated) arms();
  // testa
  ctx.save(); ctx.translate(0, -136 + d);
  if (o.photo) photoHead(o.photo.img); else drawFace(o.look, o.open);
  ctx.restore();
  ctx.restore();
}
function beer(x, y, tilt) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-tilt * 1.1);
  rr(-3.4, -10, 7, 11, 1.6);
  const g = ctx.createLinearGradient(-3.4, 0, 3.6, 0); g.addColorStop(0, "#ffd36b"); g.addColorStop(.5, "#f2a91d"); g.addColorStop(1, "#b9700c");
  ctx.fillStyle = g; ctx.fill(); ink(.4);
  ell(0, -10, 3.8, 1.8, "#fffaf0"); ell(-1.4, -10.6, 1.2, .9, "#ffffff");
  ctx.beginPath(); ctx.arc(4, -5, 2.2, -Math.PI / 2, Math.PI / 2); ctx.strokeStyle = "#e8e2c8"; ctx.lineWidth = .9; ctx.stroke();
  ctx.restore();
}
function drawLabel(cx, y, name) {
  ctx.font = "700 7.5px Inter, sans-serif"; ctx.textAlign = "center";
  const w = ctx.measureText(name).width + 8;
  rr(cx - w / 2, y, w, 11, 5.5); ctx.fillStyle = "rgba(0,0,0,.74)"; ctx.fill();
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

// ---------------------------------------------------------------- campo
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

// ---------------------------------------------------------------- cielo al tramonto
function palm(x, base, h, lean) {
  ctx.strokeStyle = "#1c0c24"; ctx.lineCap = "round";
  ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, base); ctx.quadraticCurveTo(x + lean * .3, base - h * .6, x + lean, base - h); ctx.stroke();
  const tx = x + lean, ty = base - h;
  ctx.lineWidth = 2;
  for (const [dx, dy] of [[-22, 8], [-15, -6], [-4, -12], [10, -10], [20, 2], [24, 12], [-24, 18]]) {
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(tx + dx * .6, ty + dy - 8, tx + dx, ty + dy + 6); ctx.stroke();
  }
}
function drawSky() {
  const g = ctx.createLinearGradient(0, 0, 0, 152);
  g.addColorStop(0, "#130a2b"); g.addColorStop(.42, "#3b1553"); g.addColorStop(.74, "#a3335f"); g.addColorStop(1, "#f28b52");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, 154);
  const sun = ctx.createRadialGradient(180, 158, 4, 180, 158, 130);
  sun.addColorStop(0, "rgba(255,214,140,.75)"); sun.addColorStop(.35, "rgba(255,150,120,.25)"); sun.addColorStop(1, "rgba(255,150,120,0)");
  ctx.fillStyle = sun; ctx.fillRect(0, 20, W, 140);
  const r = rng(3);
  for (let i = 0; i < 40; i++) ell(r() * W, r() * 60, .55, .55, `rgba(255,255,255,${.4 + r() * .5})`);
  palm(70, 152, 62, -8); palm(98, 152, 46, 10); palm(276, 152, 58, 9); palm(300, 152, 40, -6);
  for (const x of [22, 338]) {
    limb(x, 40, x, 150, 4, "#241634");
    rr(x - 16, 24, 32, 18, 3); ctx.fillStyle = "#231a30"; ctx.fill();
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) ell(x - 11 + i * 7.3, 29 + j * 8, 2.6, 2.6, "#fffbe0");
    const lg = ctx.createRadialGradient(x, 33, 2, x, 33, 120);
    lg.addColorStop(0, "rgba(255,250,210,.35)"); lg.addColorStop(1, "rgba(255,250,210,0)");
    ctx.fillStyle = lg; ctx.fillRect(x - 120, 0, 240, 200);
  }
  // tetto della curva
  ctx.fillStyle = "#140f1d"; ctx.fillRect(0, 140, W, 12);
}

// ---------------------------------------------------------------- Presidente Erroz
function drawPresident(t, wave) {
  const bx = 236, by = 152;
  rr(bx, by, 116, 66, 6); ctx.fillStyle = "#3a2414"; ctx.fill();
  rr(bx + 4, by + 4, 108, 58, 4); ctx.fillStyle = "#5a3a22"; ctx.fill();
  ctx.fillStyle = "rgba(255,230,160,.15)"; ctx.fillRect(bx + 4, by + 4, 108, 20);
  const cx = bx + 58, cy = by + 62;
  const face = photoEntry(PRESIDENT_FACE), skin = face?.skin || "#e2a27a";
  // collo
  seg(cx, cy - 36, cx, cy - 27, 7.4, 8.4, skin);
  // completo blu doppiopetto
  const suit = () => { ctx.beginPath(); ctx.moveTo(cx - 21, cy); ctx.quadraticCurveTo(cx - 22, cy - 22, cx - 13, cy - 29); ctx.lineTo(cx + 13, cy - 29); ctx.quadraticCurveTo(cx + 22, cy - 22, cx + 21, cy); ctx.closePath(); };
  suit(); ctx.fillStyle = "#1e2848"; ctx.fill();
  ctx.beginPath(); ctx.moveTo(cx - 6.5, cy - 29); ctx.lineTo(cx, cy - 14); ctx.lineTo(cx + 6.5, cy - 29); ctx.fillStyle = "#f4f4f4"; ctx.fill();
  ctx.beginPath(); ctx.moveTo(cx - 2, cy - 28); ctx.lineTo(cx + 2, cy - 28); ctx.lineTo(cx + 1.6, cy - 14); ctx.lineTo(cx, cy - 12); ctx.lineTo(cx - 1.6, cy - 14); ctx.fillStyle = "#c4142c"; ctx.fill();
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx + s * 6.5, cy - 29); ctx.lineTo(cx + s * 1, cy - 10); ctx.lineTo(cx + s * 9, cy - 22); ctx.fillStyle = "#151d36"; ctx.fill(); }
  ell(cx - 5, cy - 8, 1.1, 1.1, "#c9b25a"); ell(cx + 5, cy - 8, 1.1, 1.1, "#c9b25a");
  volume(suit, cx - 21, cx + 21, cy - 29, cy);
  suit(); ink(.6);
  // braccio che saluta
  const th = .45 + (wave ? Math.sin(t / 160) * .35 : 0);
  const hx = cx + 15 + Math.sin(th) * 16, hy = cy - 25 - Math.cos(th) * 16;
  seg(cx + 15, cy - 25, hx, hy, 6.6, 5.6, "#1e2848");
  fist(hx, hy - 2.5, skin, 3);
  // faccia: la foto del presidente
  ctx.save(); ctx.translate(cx, cy - 44);
  if (face) photoHead(face.img, 11, 13.5);
  else drawFace({ skin, hair: "#1d1612", style: "slick", facial: "none" }, true);
  ctx.restore();
  // ringhiera
  ctx.fillStyle = "#e8b730"; ctx.fillRect(bx, by + 62, 116, 4);
  for (let i = 0; i < 8; i++) ctx.fillRect(bx + 4 + i * 15, by + 50, 2, 13);
}

// ---------------------------------------------------------------- New Magic Bar (Finca e AleDagna)
const bar = { fall: -1 };
const BAR_IDS = ["h-finca", "mxafaiutsdejgb"], BAR_NAMES = ["finca", "aledagna"];
function barGuys() {
  return [0, 1].map((i) => db.players.find((p) => p.id === BAR_IDS[i]) ||
    db.players.find((p) => dn(p).replace(/\s+/g, "").toLowerCase() === BAR_NAMES[i]) || null);
}
function drawBar(t, labels) {
  const x0 = 4, y0 = 300;
  rr(x0, y0, 150, 98, 8); ctx.fillStyle = "#2b1a10"; ctx.fill();
  const lamp = ctx.createRadialGradient(x0 + 75, y0 + 20, 5, x0 + 75, y0 + 40, 90);
  lamp.addColorStop(0, "rgba(255,120,190,.25)"); lamp.addColorStop(1, "rgba(255,120,190,0)");
  ctx.fillStyle = lamp; ctx.fillRect(x0, y0, 150, 98);
  // scaffale con bottiglie
  ctx.fillStyle = "#4a2e1a"; ctx.fillRect(x0 + 8, y0 + 34, 134, 3);
  const r = rng(9);
  for (let i = 0; i < 14; i++) {
    const bx = x0 + 12 + i * 9.4, c = ["#2f7d32", "#8a3b1e", "#d9c56a", "#3a5fa8", "#b0272e"][Math.floor(r() * 5)];
    rr(bx, y0 + 20, 6, 14, 1.5); ctx.fillStyle = hgrad(bx, 6, shade(c, .25), c, shade(c, -.3)); ctx.fill(); ctx.fillStyle = c; ctx.fillRect(bx + 2, y0 + 16, 2, 5);
  }
  // insegna al neon
  ctx.save(); ctx.font = "900 15px 'Barlow Condensed', sans-serif"; ctx.textAlign = "center";
  ctx.shadowColor = "#ff4fa3"; ctx.shadowBlur = 10 + Math.sin(t / 300) * 3; ctx.fillStyle = "#ffd1ea";
  ctx.fillText("NEW MAGIC BAR", x0 + 75, y0 + 14); ctx.restore();
  // bancone
  rr(x0 + 4, y0 + 58, 142, 38, 4); ctx.fillStyle = hgrad(x0, 150, "#6b4426", "#9a6a3f", "#5a3820"); ctx.fill();
  ctx.fillStyle = "#c08a55"; ctx.fillRect(x0 + 4, y0 + 58, 142, 3);
  // due giocatori sugli sgabelli
  const fallT = bar.fall < 0 ? -1 : (t - bar.fall) / 1000;
  if (fallT > 3.2) bar.fall = -1;
  const guys = barGuys();
  [[x0 + 42, 0], [x0 + 108, 1]].forEach(([sx, i]) => {
    drawDrinker(sx, y0 + 96, i, t, fallT, guys[i]);
    if (guys[i]) labels.push([sx, y0 + 86, dn(guys[i])]);
  });
}
function drawDrinker(sx, floor, i, t, fallT, p) {
  const dir = i ? 1 : -1, k = .52;
  let ang = 0, drop = 0;
  if (fallT >= 0) {
    const q = Math.min(1, fallT / .45);
    ang = dir * q * q * 1.45; drop = q * 6;
    if (fallT > 2.4) { const u = Math.min(1, (fallT - 2.4) / .6); ang *= 1 - u; drop *= 1 - u; }
  }
  // sgabello
  ctx.save(); ctx.translate(sx, floor); ctx.rotate(ang * .5);
  limb(-6, 0, -4, -22, 1.8, "#9aa0a8"); limb(6, 0, 4, -22, 1.8, "#9aa0a8"); limb(-5, -9, 5, -9, 1.2, "#9aa0a8");
  ell(0, -23, 9, 2.8, "#b01e2e"); ell(-2, -23.8, 4, 1, "rgba(255,255,255,.3)");
  ctx.restore();
  // giocatore seduto che beve
  const look = i === 0 ? FINCA : lookFor(p?.id || "bar" + i, i);
  const ph = p ? photoEntry(photoOf(p)) : null;
  const sip = fallT >= 0 ? 0 : clamp(Math.sin(t / 650 + i * 2.2) * 1.4);
  const drink = [lerp(20, 17, sip), lerp(-72, -92, sip), lerp(13, 9, sip), lerp(-58, -106, sip)];
  const rest = [20, -78, 14, -58];
  ctx.save(); ctx.translate(sx, floor - drop); ctx.rotate(ang);
  figure(0, 0, k, { look, photo: ph, seated: true, shadow: false, open: fallT >= 0,
    armL: i === 0 ? rest : drink, armR: i === 0 ? drink : rest, beer: 0 });
  // boccale nella mano che beve
  const s = i === 0 ? 1 : -1;
  beer(s * drink[2] * k, (drink[3] + 22) * k, sip * s * .9);
  ctx.restore();
  if (fallT >= 0 && fallT < 2.4) {
    ctx.font = "900 11px 'Barlow Condensed', sans-serif"; ctx.textAlign = "center"; ctx.fillStyle = "#ffe08a";
    ctx.fillText(i ? "HIC!" : "BURP!", sx + dir * 16, floor - 62 - Math.sin(fallT * 6) * 2);
  }
}

// ---------------------------------------------------------------- squadra
let rosterMemo = { key: null, val: null };
function roster() {
  if (rosterMemo.key === db.players && rosterMemo.mk === db.matches) return rosterMemo.val;
  const bars = barGuys();
  let list = db.players.filter((p) => !bars.includes(p)).map((p) => ({ p, st: playerStats(p.id) }));
  if (list.some((x) => x.st.played > 0)) list = list.filter((x) => x.st.played > 0);
  list = list.sort((a, b) => b.st.played - a.st.played || (b.st.avg ?? 0) - (a.st.avg ?? 0)).slice(0, 11);
  let val = { back: [], front: [], cap: null };
  if (list.length) {
    const cap = list.reduce((a, b) => ((b.st.avg ?? 0) > (a.st.avg ?? 0) ? b : a));
    const rest = list.filter((x) => x !== cap);
    const front = rest.slice(0, 4); front.splice(Math.min(2, front.length), 0, cap);
    val = { front: front.map((x) => x.p), back: rest.slice(4, 10).map((x) => x.p), cap: cap.p };
  }
  rosterMemo = { key: db.players, mk: db.matches, val };
  return val;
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
  const stat = mode === "static";
  const party = stat || t > 1900;
  const pt = stat ? 2600 : t;
  const lift = stat ? 1 : clamp((t - 800) / 1000);
  ctx.clearRect(0, 0, W, H);
  drawSky();
  ctx.fillStyle = "#1a1f2e"; ctx.fillRect(0, 150, W, 250);
  if (crowd) ctx.drawImage(crowd[party && !stat && Math.floor(t / 260) % 2 ? 1 : 0], 0, 0, W, H);
  drawPresident(t, true);
  drawPitch(stat ? 0 : t);
  const labels = [];
  drawBar(t, labels);
  const { back, front, cap } = roster();
  const rows = [{ list: back, y: 546, k: .88 }, { list: front, y: 618, k: 1 }];
  let trophy = null;
  rows.forEach((row, ri) => {
    const n = row.list.length;
    row.list.forEach((p, i) => {
      const x = W / 2 + (i - (n - 1) / 2) * 58;
      const ph = pt / 130 + i * 1.9 + ri * 2.3;
      const jump = party ? (stat ? (i % 2) * 3 : Math.max(0, Math.sin(ph)) * 8) : 0;
      const o = { look: lookFor(p.id, i), photo: photoEntry(photoOf(p)), jump, open: party };
      if (p === cap) {
        const hy = lerp(-74, -163, lift), ey = lerp(-90, -140, lift);
        o.armL = o.armR = [lerp(19, 21, lift), ey, lerp(7.5, 8, lift), hy];
        o.open = lift > .5;
        trophy = { x, base: row.y + (hy + 3 - jump) * row.k, k: row.k * lerp(1, 1.12, lift) };
      } else if (party) {
        const kind = (i + ri) % 3, w = stat ? 1 : .5 + .5 * Math.sin(ph * 1.3);
        if (kind === 0) { o.armL = o.armR = .78 + .22 * w; }
        else if (kind === 1) { o.armR = .75 + .25 * w; o.armL = .06; }
        else { o.armL = .7 + .3 * w; o.armR = .7 + .3 * (1 - w); }
      }
      figure(x, row.y, row.k, o);
      labels.push(ri === 0 ? [x, row.y - 152 * row.k - 12, dn(p)] : [x, row.y + 3, dn(p)]);
    });
  });
  if (trophy) drawTrophy(trophy.x, trophy.base, 1.1 * trophy.k);
  for (const l of labels) drawLabel(...l);
  if (party) drawConfetti(stat ? 0 : dt);
}

/** Mostra l'intro; si entra nell'app col tasto "Vai a calcetto". */
export function runIntro(mode = introMode()) {
  if (mode === "off") return Promise.resolve("calcetto");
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
      <div class="intro-foot">
        <button class="intro-go" data-go="calcetto"><small>VAI A</small>CALCETTO ⚽</button>
        <button class="intro-go bar" data-go="bar"><small>VAI AL</small>NEW SISAL BAR 🎰</button>
      </div>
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

    el.querySelectorAll(".intro-go").forEach((b) => b.addEventListener("click", () => {
      if (done) return; done = true;
      black.classList.add("on");
      setTimeout(() => el.classList.add("out"), 450);
      setTimeout(() => { cancelAnimationFrame(raf); window.removeEventListener("resize", fit); el.remove(); resolve(b.dataset.go); }, 900);
    }));
    const bubble = el.querySelector(".intro-bubble");
    let bt;
    const pres = () => { bubble.hidden = false; clearTimeout(bt); bt = setTimeout(() => { bubble.hidden = true; }, 3000); };
    el.querySelector(".intro-pres").addEventListener("click", pres);
    el.querySelector(".intro-pres-tag").addEventListener("click", pres);
    el.querySelector(".intro-bar").addEventListener("click", () => { if (bar.fall < 0) bar.fall = performance.now() - start; });
  });
}
