// New Sisal Bar: quote, scommesse e portafogli in 67 coins (crediti finti, solo per ridere).
// Le quote si calcolano dalle statistiche dei giocatori (gol a partita, vittorie) con un
// modello di Poisson; il saldo di ognuno si ricalcola sempre dalle giocate e dai risultati.
import { CONFIG } from "./config.js";
import { db } from "./store.js";
import { participants, teamOf, statOf, score, playerStats, dn, playerById } from "./stats.js";
import { phase, matchTimes } from "./time.js";

export const MARKETS = {
  "1x2": { label: "Esito finale", picks: ["1", "X", "2"] },
  dc: { label: "Doppia chance", picks: ["1X", "X2", "12"] },
  gg: { label: "Gol / No gol", picks: ["GG", "NG"] },
  scorer: { label: "Marcatori", picks: [] },
};
const MARGIN = 1.07, MARGIN_SCORER = 1.1, PRIOR = 2, BETA = 1.2;
const MIN_ODDS = 1.01, MAX_ODDS = 50;

/** Etichetta leggibile di una giocata. */
export function pickLabel(m, market, pick) {
  const t = (i) => m?.teams?.[i]?.name || (i ? "Squadra B" : "Squadra A");
  switch (market) {
    case "1x2": return pick === "1" ? `1 · vince ${t(0)}` : pick === "2" ? `2 · vince ${t(1)}` : "X · pareggio";
    case "dc": return pick === "1X" ? `1X · ${t(0)} o pareggio` : pick === "X2" ? `X2 · ${t(1)} o pareggio` : `12 · vince qualcuno`;
    case "gg": return pick === "GG" ? "Gol · segnano entrambe" : "No gol · almeno una a secco";
    case "scorer": return `Segna ${dn(playerById(pick))}`;
  }
  return pick;
}

const toOdds = (p, margin) => Math.round(Math.min(MAX_ODDS, Math.max(MIN_ODDS, 1 / (Math.max(p, 1e-6) * margin))) * 100) / 100;
function poisson(l, n) { const out = [Math.exp(-l)]; for (let k = 1; k <= n; k++) out.push(out[k - 1] * l / k); return out; }

/** Media gol a partita per giocatore in tutto lo storico (serve come base per chi ha giocato poco). */
function leagueGpg() {
  let g = 0, n = 0;
  for (const p of db.players) { const s = playerStats(p.id); g += s.goals; n += s.played; }
  return n ? g / n : 1;
}

/**
 * Quote di una partita con le squadre già fatte.
 * Ritorna null se manca una squadra.
 */
export function oddsFor(m) {
  if (!m?.teams?.[0]?.players?.length || !m.teams[1].players?.length) return null;
  const L = leagueGpg();
  const info = {};
  const lam = [0, 0], str = [0, 0];
  for (const pid of participants(m)) {
    const t = teamOf(m, pid), s = playerStats(pid);
    const gpg = (s.goals + PRIOR * L) / (s.played + PRIOR);
    const wr = (s.wins + .5 * s.draws + PRIOR * .5) / (s.played + PRIOR);
    info[pid] = { t, gpg, wr, played: s.played };
    lam[t] += gpg; str[t] += wr / m.teams[t].players.length;
  }
  // chi vince di più ha un po' più di gol attesi, l'altra un po' meno
  const d = str[0] - str[1];
  const adj = [Math.exp(BETA * d), Math.exp(-BETA * d)];
  const l0 = Math.max(.3, lam[0] * adj[0]), l1 = Math.max(.3, lam[1] * adj[1]);
  const N = Math.ceil(Math.max(l0, l1) * 3 + 15);
  const P0 = poisson(l0, N), P1 = poisson(l1, N);
  let p1 = 0, pX = 0;
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
    const q = P0[i] * P1[j];
    if (i > j) p1 += q; else if (i === j) pX += q;
  }
  const tot = P0.reduce((a, b) => a + b, 0) * P1.reduce((a, b) => a + b, 0);
  p1 /= tot; pX /= tot;
  const p2 = Math.max(0, 1 - p1 - pX);
  const pGG = (1 - Math.exp(-l0)) * (1 - Math.exp(-l1));
  const prob = { "1": p1, X: pX, "2": p2, "1X": p1 + pX, X2: pX + p2, "12": p1 + p2, GG: pGG, NG: 1 - pGG };
  const odds = {};
  for (const [k, p] of Object.entries(prob)) odds[k] = toOdds(p, MARGIN);
  const scorers = participants(m).map((pid) => {
    const { t, gpg } = info[pid];
    const mu = gpg * adj[t];
    const p = 1 - Math.exp(-mu);
    return { pid, team: t, prob: p, odds: toOdds(p, MARGIN_SCORER) };
  }).sort((a, b) => a.odds - b.odds);
  return { prob, odds, scorers, goals: [l0, l1] };
}

/** Quota attuale di una giocata (o null se non disponibile). */
export function currentOdds(m, market, pick) {
  const o = oddsFor(m);
  if (!o) return null;
  if (market === "scorer") return o.scorers.find((s) => s.pid === pick)?.odds ?? null;
  return o.odds[pick] ?? null;
}

/** Si può ancora scommettere? Solo prima del fischio d'inizio. */
export const bettingOpen = (m) => phase(m) === "upcoming" && !!oddsFor(m) && Date.now() < matchTimes(m).start;

/** Il risultato è definitivo (paga le scommesse): spunta dell'admin, partita chiusa o dallo storico. */
export const isFinal = (m) => !!m && phase(m) === "ended" && (!!m.final || m.status === "closed" || !!m.imported);

/** "pending" | "won" | "lost" | "void" (rimborsata) */
export function betOutcome(b) {
  const m = db.matches.find((x) => x.id === b.matchId);
  if (!m) return "void";
  if (b.market === "scorer" && teamOf(m, b.pick) < 0) return "void"; // non ha giocato: rimborso
  if (!isFinal(m)) return "pending";
  const [a, c] = score(m);
  let win;
  switch (b.market) {
    case "1x2": win = b.pick === "1" ? a > c : b.pick === "2" ? c > a : a === c; break;
    case "dc": win = b.pick === "1X" ? a >= c : b.pick === "X2" ? c >= a : a !== c; break;
    case "gg": win = (a > 0 && c > 0) === (b.pick === "GG"); break;
    case "scorer": win = (+statOf(m, b.pick).goals || 0) > 0; break;
    default: return "void";
  }
  return win ? "won" : "lost";
}
export const payout = (b) => Math.round(b.stake * b.odds * 100) / 100;

/** Coins di partenza: 100 a testa, con eccezioni (config o impostazioni dell'admin). */
export function startCoins(pid) {
  const set = db.settings?.app?.coinsStart?.[pid];
  if (typeof set === "number") return set;
  return CONFIG.coins?.special?.[pid] ?? CONFIG.coins?.start ?? 100;
}

/** Portafoglio di un giocatore, sempre ricalcolato da zero. */
export function wallet(pid) {
  const bets = db.bets.filter((b) => b.pid === pid).map((b) => ({ ...b, outcome: betOutcome(b) }));
  const start = startCoins(pid);
  let balance = start, won = 0, lost = 0, nWon = 0, nLost = 0, pending = 0, best = 0;
  for (const b of bets) {
    if (b.outcome === "void") continue;
    balance -= b.stake;
    if (b.outcome === "pending") pending += b.stake;
    else if (b.outcome === "won") { const w = payout(b); balance += w; won += w - b.stake; nWon++; best = Math.max(best, w - b.stake); }
    else { lost += b.stake; nLost++; }
  }
  balance = Math.round(balance * 100) / 100;
  return { pid, start, balance, won: Math.round(won * 100) / 100, lost, net: Math.round((won - lost) * 100) / 100,
    nWon, nLost, settled: nWon + nLost, count: bets.length, pending, best: Math.round(best * 100) / 100,
    bets: bets.sort((a, b) => b.createdAt - a.createdAt) };
}
