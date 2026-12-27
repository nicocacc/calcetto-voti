// New Sisal Bar: quote, scommesse e portafogli in 67 coins (crediti finti, solo per ridere).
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
export const MARKETS = ["1x2", "dc", "gg", "ou", "og", "pou", "scorer"]; // "scorer" = vecchio "segna sì"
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
export function oddsFor(m) {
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

  const { pts, ws } = paceGrid(Lg.k);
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
  const players = participants(m).map((pid) => {
    const { t, gpg } = info[pid];
    const mu = gpg * adj[t];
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

/** "pending" | "won" | "lost" | "void" (rimborsata) */
export function betOutcome(b) {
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

/** Esito completo di una giocata: quota valida, vincita mostrata e quanto torna davvero. */
export function settle(b) {
  const outcome = betOutcome(b);
  const m = db.matches.find((x) => x.id === b.matchId);
  const fresh = (b.createdAt || 0) >= RULES_FROM;
  const half = fresh && isInvolved(m, b.pid);
  const odds = half ? halfOdds(b.odds) : b.odds;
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

// Saldo: si può andare sotto zero e continuare a giocare, fino a −999. Se le giocate
// perse portano a −999 (o sotto) si riparte da −100. Il ripescaggio scatta solo sulle
// perdite vere, a partita pagata: le puntate ancora in corso non si cancellano.
export const FLOOR = -999, RESET = -100, MAX_STAKE = 1000;
/** Puntata massima con questo saldo (0 = per ora non si può giocare). */
export const maxStake = (balance) => Math.max(0, Math.min(MAX_STAKE, Math.floor(balance - FLOOR + 1e-9)));
const paidAt = (b) => { const m = db.matches.find((x) => x.id === b.matchId); return Math.max(m ? matchTimes(m).end : 0, b.createdAt || 0); };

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
