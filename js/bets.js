// New Sisal Bar: quote, scommesse e portafogli in Erroz dollars (crediti finti, solo per ridere).
//
// Modello delle quote, ricalcolato a ogni partita dallo storico:
//  - gol attesi di ogni giocatore = gol a partita (con un piccolo "prior" verso la media
//    del gruppo per chi ha giocato poco), corretti dalla % di vittorie della squadra;
//  - gol attesi di squadra = somma dei suoi giocatori + metà degli autogol attesi;
//  - "ritmo" della partita condiviso dalle due squadre (gamma): a calcetto le partite
//    da tanti gol sono tante per tutti e due. Quanto varia il ritmo si stima dallo storico
//    (varianza dei gol totali), così le quote over/under seguono le partite vere.
// Il saldo di ognuno si ricalcola sempre dalle giocate e dai risultati.
import { CONFIG } from "./config.js";
import { db } from "./store.js";
import { participants, teamOf, statOf, score, playerStats, dn, playerById, votingState } from "./stats.js";
import { phase, matchTimes, isEnded } from "./time.js";

export const LINES_TOT = Array.from({ length: 15 }, (_, i) => 6.5 + i); // over/under 6.5 … 20.5
export const LINES_PL = [0.5, 1.5, 2.5, 3.5, 4.5];                       // over/under gol marcatore
export const MARKETS = ["1x2", "dc", "gg", "ou", "og", "pou", "scorer", "multi"]; // "scorer" = vecchio "segna sì"
export const MULTI_MAX_LEGS = 10, MULTI_MAX_ODDS = 1000;
const MARGIN = 1.07, MARGIN_PL = 1.1, PRIOR = 2, OG_PRIOR = 10, BETA = 1.2;
const MIN_ODDS = 1.01, MAX_ODDS = 50;
// Regole del banco valide per le giocate fatte da qui in poi (19 dic 2026).
const RULES_FROM = Date.UTC(2026, 11, 19);
const BANK = "mxafa7rphhq8gn", CUT = 0.05;

const ln = (x) => String(x).replace(".", ",");
const r2 = (x) => Math.round(x * 100) / 100;

/** Etichetta leggibile di una giocata. */
export function pickLabel(m, market, pick) {
  const t = (i) => m?.teams?.[i]?.name || (i ? "Squadra B" : "Squadra A");
  switch (market) {
    case "1x2": return pick === "1" ? `1 · vince ${t(0)}` : pick === "2" ? `2 · vince ${t(1)}` : "X · pareggio";
    case "dc": return pick === "1X" ? `1X · ${t(0)} o pareggio` : pick === "X2" ? `X2 · ${t(1)} o pareggio` : `12 · vince qualcuno`;
    case "gg": return pick === "GG" ? "Gol · segnano entrambe" : "No gol · almeno una a secco";
    case "ou": return `${pick[0] === "O" ? "Over" : "Under"} ${ln(pick.slice(1))} gol in partita`;
    case "og": return pick === "SI" ? "Autogol: sì" : "Autogol: no";
    case "pou": { const [pid, k] = pick.split(":"); return `${dn(playerById(pid))} ${k[0] === "O" ? "over" : "under"} ${ln(k.slice(1))} gol`; }
    case "scorer": return `Segna ${dn(playerById(pick))}`;
    case "multi": return `Multipla · ${pick} eventi`;
  }
  return pick;
}

const toOdds = (p, margin) => r2(Math.min(MAX_ODDS, Math.max(MIN_ODDS, 1 / (Math.max(p, 1e-6) * margin))));
function poisson(l, n) { const out = [Math.exp(-l)]; for (let k = 1; k <= n; k++) out.push(out[k - 1] * l / k); return out; }

/** Medie del gruppo e "ritmo" (dispersione dei gol totali) stimati dallo storico. */
function league() {
  let g = 0, og = 0, n = 0;
  for (const p of db.players) { const s = playerStats(p.id); g += s.goals; og += s.ownGoals; n += s.played; }
  const gpg = n ? g / n : 1, ogpg = n ? og / n : 0;
  // metodo dei momenti: (gol veri − attesi)² ≈ attesi + attesi²/k
  let num = 0, den = 0;
  for (const m of db.matches) {
    if (!isEnded(m) || !participants(m).length) continue;
    const [a, c] = score(m), np = participants(m).length;
    const exp = np * (gpg + ogpg);
    num += exp * exp; den += (a + c - exp) ** 2 - exp;
  }
  const k = den > 0 ? Math.min(1000, Math.max(4, num / den)) : 1000;
  return { gpg, ogpg, k };
}

/** Griglia (punti, pesi) di una gamma con media 1 e forma k. */
function paceGrid(k, n = 41) {
  const sd = 1 / Math.sqrt(k), lo = Math.max(0.02, 1 - 5 * sd), hi = 1 + 6 * sd;
  const pts = [], ws = [];
  for (let i = 0; i < n; i++) { const g = lo + (hi - lo) * i / (n - 1); pts.push(g); ws.push((k - 1) * Math.log(g) - k * g); }
  const mx = Math.max(...ws), e = ws.map((w) => Math.exp(w - mx)), s = e.reduce((a, b) => a + b, 0);
  return { pts, ws: e.map((w) => w / s) };
}

/**
 * Quote di una partita con le squadre già fatte (null se manca una squadra).
 * { markets: { "1x2": { "1": {p, o}, … }, dc, gg, ou, og }, players: [{ pid, team, mu, lines: { "O0.5": {p, o}, … } }], goals, total }
 */
/** Parametri del modello per una partita: gol attesi di ogni giocatore, autogol, ritmo. */
function modelFor(m) {
  if (!m?.teams?.[0]?.players?.length || !m.teams[1].players?.length) return null;
  const Lg = league();
  const info = {};
  const lam = [0, 0], str = [0, 0];
  let lamOg = 0;
  for (const pid of participants(m)) {
    const t = teamOf(m, pid), s = playerStats(pid);
    const gpg = (s.goals + PRIOR * Lg.gpg) / (s.played + PRIOR);
    const wr = (s.wins + .5 * s.draws + PRIOR * .5) / (s.played + PRIOR);
    lamOg += (s.ownGoals + OG_PRIOR * Lg.ogpg) / (s.played + OG_PRIOR); // eventi rari: base più forte
    info[pid] = { t, gpg };
    lam[t] += gpg; str[t] += wr / m.teams[t].players.length;
  }
  // chi vince di più ha un po' più di gol attesi, l'altra un po' meno
  const d = str[0] - str[1];
  const adj = [Math.exp(BETA * d), Math.exp(-BETA * d)];
  const l0 = Math.max(.3, lam[0] * adj[0] + lamOg / 2), l1 = Math.max(.3, lam[1] * adj[1] + lamOg / 2);
  const mus = participants(m).map((pid) => ({ pid, team: info[pid].t, mu: info[pid].gpg * adj[info[pid].t] }));
  return { k: Lg.k, l0, l1, lamOg, mus };
}

export function oddsFor(m) {
  const md = modelFor(m);
  if (!md) return null;
  const { l0, l1, lamOg } = md;
  const { pts, ws } = paceGrid(md.k);
  const gmax = pts[pts.length - 1], lm = Math.max(l0, l1) * gmax;
  const N = Math.min(140, Math.ceil(lm + 8 * Math.sqrt(lm) + 10));
  const tot = new Array(2 * N + 1).fill(0);
  let p1 = 0, pX = 0, pGG = 0;
  for (let gi = 0; gi < pts.length; gi++) {
    const g = pts[gi], w = ws[gi];
    const P0 = poisson(l0 * g, N), P1 = poisson(l1 * g, N);
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
      const q = w * P0[i] * P1[j];
      if (i > j) p1 += q; else if (i === j) pX += q;
      tot[i + j] += q;
    }
    pGG += w * (1 - P0[0]) * (1 - P1[0]);
  }
  const Z = tot.reduce((a, b) => a + b, 0);
  p1 /= Z; pX /= Z;
  const p2 = Math.max(0, 1 - p1 - pX);
  const pk = (p, mg = MARGIN) => ({ p, o: toOdds(p, mg) });
  const markets = {
    "1x2": { "1": pk(p1), X: pk(pX), "2": pk(p2) },
    dc: { "1X": pk(p1 + pX), X2: pk(pX + p2), "12": pk(p1 + p2) },
    gg: { GG: pk(pGG), NG: pk(1 - pGG) },
    og: { SI: pk(1 - Math.exp(-lamOg)), NO: pk(Math.exp(-lamOg)) },
    ou: {},
  };
  for (const L of LINES_TOT) {
    let under = 0;
    for (let n = 0; n < L; n++) under += tot[n] / Z;
    markets.ou["O" + L] = pk(1 - under); markets.ou["U" + L] = pk(under);
  }
  const players = md.mus.map(({ pid, team: t, mu }) => {
    const cdf = new Array(LINES_PL.length).fill(0); // P(gol <= k) per k = 0..4
    for (let gi = 0; gi < pts.length; gi++) {
      const P = poisson(mu * pts[gi], LINES_PL.length);
      let c = 0;
      for (let k = 0; k < LINES_PL.length; k++) { c += P[k]; cdf[k] += ws[gi] * c; }
    }
    const lines = {};
    LINES_PL.forEach((L, k) => { lines["O" + L] = pk(1 - cdf[k], MARGIN_PL); lines["U" + L] = pk(cdf[k], MARGIN_PL); });
    return { pid, team: t, mu, lines };
  }).sort((a, b) => b.mu - a.mu);
  return { markets, players, goals: [l0, l1], total: l0 + l1 };
}

/** Quota attuale di una giocata (o null se non disponibile). */
export function currentOdds(m, market, pick) {
  const o = oddsFor(m);
  if (!o) return null;
  if (market === "pou") { const [pid, k] = pick.split(":"); return o.players.find((x) => x.pid === pid)?.lines[k]?.o ?? null; }
  return o.markets[market]?.[pick]?.o ?? null;
}

/** Si può ancora scommettere? Solo prima del fischio d'inizio. */
export const bettingOpen = (m) => phase(m) === "upcoming" && !!oddsFor(m) && Date.now() < matchTimes(m).start;

/**
 * Il risultato è definitivo e le giocate si pagano: quando escono le pagelle
 * (hanno votato tutti o la votazione è chiusa), quando l'admin spunta
 * "Risultato definitivo", o per le partite dello storico.
 */
export const isFinal = (m) => !!m && phase(m) === "ended" && (!!m.final || votingState(m).resultsVisible);

/** Chi gioca la partita su cui scommette vince la metà (niente conflitti di interesse). */
export const isInvolved = (m, pid) => !!m && teamOf(m, pid) >= 0;
export const halfOdds = (odds) => r2(1 + (odds - 1) / 2);
/** Quota che vale davvero per questo giocatore. */
export const effectiveOdds = (m, pid, odds) => (isInvolved(m, pid) ? halfOdds(odds) : odds);

/** Esito di una singola scelta (anche dentro una multipla): "pending" | "won" | "lost" | "void". */
export function legOutcome(b) {
  const m = db.matches.find((x) => x.id === b.matchId);
  if (!m) return "void";
  const who = b.market === "scorer" ? b.pick : b.market === "pou" ? b.pick.split(":")[0] : null;
  if (who && teamOf(m, who) < 0) return "void"; // non ha giocato: rimborso
  if (!isFinal(m)) return "pending";
  const [a, c] = score(m);
  let win;
  switch (b.market) {
    case "1x2": win = b.pick === "1" ? a > c : b.pick === "2" ? c > a : a === c; break;
    case "dc": win = b.pick === "1X" ? a >= c : b.pick === "X2" ? c >= a : a !== c; break;
    case "gg": win = (a > 0 && c > 0) === (b.pick === "GG"); break;
    case "ou": { const L = +b.pick.slice(1); win = b.pick[0] === "O" ? a + c > L : a + c < L; break; }
    case "og": { const any = participants(m).some((p) => (+statOf(m, p).ownGoals || 0) > 0); win = any === (b.pick === "SI"); break; }
    case "pou": { const k = b.pick.split(":")[1], L = +k.slice(1), g = +statOf(m, who).goals || 0; win = k[0] === "O" ? g > L : g < L; break; }
    case "scorer": win = (+statOf(m, b.pick).goals || 0) > 0; break;
    default: return "void";
  }
  return win ? "won" : "lost";
}

/** Multipla: persa appena una scelta è persa, vinta quando sono vinte tutte (le rimborsate non contano). */
function multiOutcome(b) {
  const outs = (b.legs || []).map(legOutcome);
  if (outs.includes("lost")) return "lost";
  if (outs.includes("pending")) return "pending";
  return outs.includes("won") ? "won" : "void";
}
/** "pending" | "won" | "lost" | "void" (rimborsata) */
export const betOutcome = (b) => (b.market === "multi" ? multiOutcome(b) : legOutcome(b));

/** Esito completo di una giocata: quota valida, vincita mostrata e quanto torna davvero. */
export function settle(b) {
  const outcome = betOutcome(b);
  const fresh = (b.createdAt || 0) >= RULES_FROM;
  let base = b.odds, mids = [b.matchId];
  if (b.market === "multi") {
    mids = (b.legs || []).map((l) => l.matchId);
    // le scelte rimborsate escono dal conto
    for (const l of b.legs || []) if (legOutcome(l) === "void") base /= l.odds || 1;
    base = r2(Math.max(MIN_ODDS, base));
  }
  const half = fresh && mids.some((id) => isInvolved(db.matches.find((x) => x.id === id), b.pid));
  const odds = half ? halfOdds(base) : base;
  const gross = r2(b.stake * odds);
  let credit = 0, cut = 0;
  if (outcome === "void") credit = b.stake;
  else if (outcome === "won") {
    cut = fresh && b.pid !== BANK ? r2((gross - b.stake) * CUT) : 0;
    credit = r2(gross - cut);
  }
  return { ...b, outcome, half, effOdds: odds, gross, credit, cut };
}
export const payout = (b) => settle(b).gross;

/** Coins di partenza: 100 a testa, con eccezioni (config o impostazioni dell'admin). */
export function startCoins(pid) {
  const set = db.settings?.app?.coinsStart?.[pid];
  if (typeof set === "number") return set;
  return CONFIG.coins?.special?.[pid] ?? CONFIG.coins?.start ?? 100;
}

// ---------------------------------------------------------------- MULTIPLE
// Quota di una multipla = prodotto delle quote. Le scelte della STESSA partita però sono
// legate (es. "vince Bianchi" e "over 14,5"): per quelle la quota si corregge con la
// probabilità che escano davvero insieme, simulata col modello (stesso seme = stesso risultato).
function rng(seed) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hash = (str) => { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return h >>> 0; };
function gammaMean1(k, rnd) { // Marsaglia-Tsang, forma k, media 1
  const d = k - 1 / 3, c = 1 / Math.sqrt(9 * d);
  for (;;) {
    let x, v;
    do { const u1 = rnd() || 1e-12, u2 = rnd(); x = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2); v = 1 + c * x; } while (v <= 0);
    v = v * v * v; const u = rnd();
    if (u < 1 - 0.0331 * x ** 4 || Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return (d * v) / k;
  }
}
function poissonDraw(mu, rnd) { const L = Math.exp(-mu); let k = 0, p = rnd(); while (p > L) { k++; p *= rnd(); } return k; }

/** Una partita simulata: gol di ognuno, autogol per squadra, punteggio. */
function legWins(l, sim) {
  const [a, c] = sim.score;
  switch (l.market) {
    case "1x2": return l.pick === "1" ? a > c : l.pick === "2" ? c > a : a === c;
    case "dc": return l.pick === "1X" ? a >= c : l.pick === "X2" ? c >= a : a !== c;
    case "gg": return (a > 0 && c > 0) === (l.pick === "GG");
    case "ou": { const L = +l.pick.slice(1); return l.pick[0] === "O" ? a + c > L : a + c < L; }
    case "og": return (sim.og[0] + sim.og[1] > 0) === (l.pick === "SI");
    case "pou": { const [pid, k] = l.pick.split(":"), g = sim.goals[pid] || 0, L = +k.slice(1); return k[0] === "O" ? g > L : g < L; }
  }
  return false;
}
const jointCache = new Map();
/** Correzione per le scelte di una stessa partita: P(singole) / P(tutte insieme). */
function sameMatchFactor(m, legs) {
  if (legs.length < 2) return 1;
  const md = modelFor(m);
  if (!md) return null;
  const key = m.id + JSON.stringify(md) + legs.map((l) => l.market + l.pick).sort().join(",");
  if (jointCache.has(key)) return jointCache.get(key);
  const rnd = rng(hash(key)), N = 20000;
  const hits = new Array(legs.length).fill(0);
  let all = 0;
  for (let n = 0; n < N; n++) {
    const g = gammaMean1(md.k, rnd), goals = {}, score = [0, 0];
    for (const x of md.mus) { const k = poissonDraw(x.mu * g, rnd); goals[x.pid] = k; score[x.team] += k; }
    const og = [poissonDraw(md.lamOg / 2 * g, rnd), poissonDraw(md.lamOg / 2 * g, rnd)];
    score[0] += og[1]; score[1] += og[0];
    const sim = { goals, og, score };
    let ok = true;
    legs.forEach((l, i) => { if (legWins(l, sim)) hits[i]++; else ok = false; });
    if (ok) all++;
  }
  // meno di 3 casi su 20.000: non possono (quasi) uscire insieme
  const f = all < 3 ? 0 : hits.reduce((a, h) => a * (h / N), 1) / (all / N);
  if (jointCache.size > 200) jointCache.clear();
  jointCache.set(key, f);
  return f;
}
/** Le due scelte si escludono a vicenda nello stesso "posto" (stesso mercato, stesso giocatore). */
export const legSlot = (l) => `${l.matchId}|${l.market === "dc" ? "1x2" : l.market}${l.market === "pou" ? "|" + l.pick.split(":")[0] : ""}`;

/**
 * Quota di una multipla con le quote attuali.
 * { ok, odds, legs: [{ ...leg, odds, open }], reason }
 */
export function multiQuote(legs) {
  const out = legs.map((l) => { const m = db.matches.find((x) => x.id === l.matchId); return { ...l, odds: m ? currentOdds(m, l.market, l.pick) : null, open: !!m && bettingOpen(m) }; });
  if (out.length < 2) return { ok: false, odds: out[0]?.odds || 0, legs: out, reason: "Aggiungi almeno 2 giocate" };
  if (out.length > MULTI_MAX_LEGS) return { ok: false, odds: 0, legs: out, reason: `Massimo ${MULTI_MAX_LEGS} giocate` };
  if (out.some((l) => !l.open || !l.odds)) return { ok: false, odds: 0, legs: out, reason: "Una partita è già iniziata: togli quella giocata" };
  let odds = out.reduce((a, l) => a * l.odds, 1);
  const byMatch = {};
  for (const l of out) (byMatch[l.matchId] ||= []).push(l);
  for (const [mid, ls] of Object.entries(byMatch)) {
    const f = sameMatchFactor(db.matches.find((x) => x.id === mid), ls);
    if (!f) return { ok: false, odds: 0, legs: out, reason: "Queste giocate non possono uscire insieme" };
    odds *= f;
  }
  odds = r2(Math.min(MULTI_MAX_ODDS, Math.max(MIN_ODDS, odds)));
  return { ok: true, odds, legs: out, linked: Object.values(byMatch).some((ls) => ls.length > 1) };
}
/** Partita da cui parte la multipla (la prima che inizia): lì si chiudono le giocate. */
export const multiMatchId = (legs) => [...legs].sort((a, b) => matchTimes(db.matches.find((x) => x.id === a.matchId)).start - matchTimes(db.matches.find((x) => x.id === b.matchId)).start)[0]?.matchId;

// Saldo: si può andare sotto zero e continuare a giocare, fino a −999. Se le giocate
// perse portano a −999 (o sotto) si riparte da −100. Il ripescaggio scatta solo sulle
// perdite vere, a partita pagata: le puntate ancora in corso non si cancellano.
export const FLOOR = -999, RESET = -100, MAX_STAKE = 1000;
/** Puntata massima con questo saldo (0 = per ora non si può giocare). */
export const maxStake = (balance) => Math.max(0, Math.min(MAX_STAKE, Math.floor(balance - FLOOR + 1e-9)));
const endOf = (id) => { const m = db.matches.find((x) => x.id === id); return m ? matchTimes(m).end : 0; };
function paidAt(b) {
  if (b.market !== "multi") return Math.max(endOf(b.matchId), b.createdAt || 0);
  const legs = b.legs || [], lost = legs.filter((l) => legOutcome(l) === "lost");
  const ends = (lost.length ? lost : legs).map((l) => endOf(l.matchId));
  return Math.max(lost.length ? Math.min(...ends) : Math.max(...ends), b.createdAt || 0);
}

/**
 * Portafoglio di un giocatore, sempre ricalcolato da zero rifacendo la storia in ordine
 * di tempo. "realized" = coins con solo le giocate già pagate; il saldo che si vede
 * toglie anche le puntate ancora in corso.
 */
export function wallet(pid) {
  const bets = db.bets.filter((b) => b.pid === pid).map(settle);
  const start = startCoins(pid);
  let won = 0, lost = 0, nWon = 0, nLost = 0, pending = 0, best = 0;
  const ev = [];
  for (const b of bets) {
    if (b.outcome === "void") continue;
    if (b.outcome === "pending") pending += b.stake;
    else if (b.outcome === "won") { ev.push({ t: paidAt(b), d: b.credit - b.stake }); won += b.credit - b.stake; nWon++; best = Math.max(best, b.credit - b.stake); }
    else { ev.push({ t: paidAt(b), d: -b.stake }); lost += b.stake; nLost++; }
  }
  if (pid === BANK) for (const b of db.bets) if (b.pid !== BANK) { const s = settle(b); if (s.cut) { ev.push({ t: paidAt(b), d: s.cut }); won += s.cut; } }
  ev.sort((a, b) => a.t - b.t);
  let realized = start, resets = 0;
  for (const e of ev) { realized += e.d; if (realized - FLOOR < 1) { realized = RESET; resets++; } }
  return { pid, start, balance: r2(realized - pending), won: r2(won), lost, net: r2(won - lost), resets,
    nWon, nLost, settled: nWon + nLost, count: bets.length, pending, best: r2(best),
    bets: bets.sort((a, b) => b.createdAt - a.createdAt) };
}
