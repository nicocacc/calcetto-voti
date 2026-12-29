// Calcoli: media voti (senza il più alto e il più basso), risultati, schede.
import { CONFIG } from "./config.js";
import { db } from "./store.js";
import { isEnded } from "./time.js";

export const ROLES = { POR: "Portiere", DIF: "Difensore", CEN: "Centrocampista", ATT: "Attaccante" };

/** Media togliendo il voto più alto e il più basso (se ci sono almeno 3 voti). */
export function trimmedMean(values) {
  if (!values.length) return null;
  const v = [...values].sort((a, b) => a - b);
  const used = v.length >= 3 ? v.slice(1, -1) : v;
  return used.reduce((s, x) => s + x, 0) / used.length;
}

export const fmt = (n, d = 1) => (n == null || isNaN(n) ? "–" : n.toFixed(d).replace(".", ","));

export const participants = (m) => [...(m.teams[0].players || []), ...(m.teams[1].players || [])];
export const teamOf = (m, pid) => (m.teams[0].players.includes(pid) ? 0 : m.teams[1].players.includes(pid) ? 1 : -1);
export const statOf = (m, pid) => ({ goals: 0, ownGoals: 0, ...(m.stats?.[pid] || {}) });
/** Nome mostrato: soprannome se c'è, altrimenti nome. */
export const dn = (p) => (p ? p.nickname || p.name : "?");
export const playerById = (id) => db.players.find((p) => p.id === id);
export const matchVotes = (m) => db.votes.filter((v) => v.matchId === m.id);

export function score(m) {
  if (m.score && m.score[0] !== "" && m.score[0] != null) return m.score.map(Number);
  const s = [0, 0];
  for (const pid of participants(m)) {
    const t = teamOf(m, pid), st = statOf(m, pid);
    s[t] += +st.goals || 0;
    s[1 - t] += +st.ownGoals || 0;
  }
  return s;
}

export function votingState(m) {
  const parts = participants(m);
  const votes = matchVotes(m);
  const voted = new Set(votes.map((v) => v.voterId));
  const allVoted = parts.length > 0 && parts.every((p) => voted.has(p));
  const resultsVisible = allVoted || m.status === "closed" || !!m.imported;
  // si vota solo a partita finita (orario di Roma)
  const ended = isEnded(m);
  return { parts, votes, voted, allVoted, resultsVisible, ended, open: ended && m.status !== "closed" && !allVoted };
}

/** Classifica della partita: [{pid, avg, votes:[...], team}] ordinata per media. */
export function matchResults(m) {
  const votes = matchVotes(m);
  const useAvgs = m.imported || m.manual;
  return participants(m)
    .map((pid) => {
      const received = votes.map((v) => v.ratings?.[pid]).filter((x) => typeof x === "number");
      const override = useAvgs && m.avgs && typeof m.avgs[pid] === "number" ? m.avgs[pid] : null;
      return { pid, team: teamOf(m, pid), votes: received, avg: override ?? trimmedMean(received), imported: !!m.imported, manual: override != null };
    })
    .sort((a, b) => (b.avg ?? -1) - (a.avg ?? -1));
}

/** MVP: quello scelto dall'admin (o dall'Excel), altrimenti la media più alta. */
export function mvpOf(m) {
  if (m.mvp && participants(m).includes(m.mvp)) return m.mvp;
  if (m.imported) return null;
  return matchResults(m).find((r) => r.avg != null)?.pid ?? null;
}

export const sortedMatches = () =>
  [...db.matches].sort((a, b) => (b.date + (b.time || "")).localeCompare(a.date + (a.time || "")) || b.createdAt - a.createdAt);

/** Scheda giocatore: presenze, gol, assist, media voto, MVP, ultimi voti. */
export function playerStats(pid) {
  const s = { played: 0, goals: 0, ownGoals: 0, wins: 0, draws: 0, losses: 0, mvp: 0, ratings: [], avg: null, best: null, curStreak: 0, bestStreak: 0 };
  for (const m of sortedMatches().reverse()) {
    const t = teamOf(m, pid);
    if (t < 0 || !isEnded(m)) continue; // le partite non ancora giocate non contano
    s.played++;
    const st = statOf(m, pid);
    s.goals += +st.goals || 0; s.ownGoals += +st.ownGoals || 0;
    const sc = score(m);
    if (sc[t] > sc[1 - t]) s.wins++; else if (sc[t] < sc[1 - t]) s.losses++; else s.draws++;
    // serie di vittorie di fila (dalla più vecchia alla più recente)
    s.curStreak = sc[t] > sc[1 - t] ? s.curStreak + 1 : 0;
    s.bestStreak = Math.max(s.bestStreak, s.curStreak);
    if (!votingState(m).resultsVisible) continue;
    const res = matchResults(m);
    const mine = res.find((r) => r.pid === pid);
    if (mine?.avg != null) {
      s.ratings.push({ matchId: m.id, date: m.date, avg: mine.avg });
      if (mvpOf(m) === pid) s.mvp++;
    }
  }
  if (s.ratings.length) {
    s.avg = s.ratings.reduce((a, r) => a + r.avg, 0) / s.ratings.length;
    s.best = Math.max(...s.ratings.map((r) => r.avg));
  }
  return s;
}

export function cardTier(avg) {
  if (avg == null) return "none";
  if (avg >= 8) return "gold";
  if (avg >= 7.2) return "silver";
  return "bronze";
}

/** Controllo "non fare il pirla": restituisce l'elenco dei motivi sospetti. */
export function pirlaCheck(ratings) {
  const P = CONFIG.pirla;
  const entries = Object.entries(ratings);
  const vals = entries.map(([, v]) => v);
  const reasons = [];
  const name = (id) => dn(playerById(id));
  const low = entries.filter(([, v]) => v <= P.lowVote);
  const high = entries.filter(([, v]) => v >= P.highVote);
  if (low.length) reasons.push(`Voti bassissimi a ${low.map(([id, v]) => `${name(id)} (${fmt(v)})`).join(", ")}`);
  if (high.length) reasons.push(`Voti da Pallone d'Oro a ${high.map(([id, v]) => `${name(id)} (${fmt(v)})`).join(", ")}`);
  if (vals.length >= 2 && Math.max(...vals) - Math.min(...vals) > P.maxSpread)
    reasons.push(`Tra il voto più alto e il più basso ci sono ${fmt(Math.max(...vals) - Math.min(...vals))} punti`);
  if (vals.length >= P.sameVotesMin && new Set(vals).size === 1)
    reasons.push(`Hai dato a tutti lo stesso voto (${fmt(vals[0])})`);
  return reasons;
}

export const voteLabel = (v) =>
  v == null ? "" : v < 4 ? "Disastro" : v < 5 ? "Gravemente insufficiente" : v < 6 ? "Insufficiente" :
  v < 6.5 ? "Sufficiente" : v < 7 ? "Discreto" : v < 8 ? "Buono" : v < 9 ? "Ottimo" : v < 10 ? "Fenomeno" : "Leggenda";

/**
 * Forma del giocatore: media delle ultime 3 pagelle contro le precedenti
 * (o contro la media di sempre se ne ha poche). level da -2 (crollo) a +2 (in forma).
 */
export function formOf(pid, st = playerStats(pid)) {
  const r = st.ratings.map((x) => x.avg);
  if (r.length < 3) return null;
  const last = r.slice(-3), before = r.slice(0, -3);
  const recent = last.reduce((a, b) => a + b, 0) / 3;
  const base = before.length >= 2 ? before.reduce((a, b) => a + b, 0) / before.length : st.avg;
  const d = recent - base;
  const level = d >= 0.5 ? 2 : d >= 0.15 ? 1 : d <= -0.5 ? -2 : d <= -0.15 ? -1 : 0;
  return { level, delta: d, recent, base };
}

// ---------------------------------------------------------------- SQUADRA DEL MESE
export const MONTH_FROM = "2026-12";
export const MONTH_MIN = 3; // partite col voto nel mese per entrare in classifica
const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
export const monthLabel = (key) => { const [y, mo] = key.split("-"); return `${MESI[+mo - 1]} ${y}`; };

/**
 * Mesi da dicembre 2026 in poi con almeno una partita giocata, dal più recente.
 * Per ogni mese: classifica (chi ha almeno 3 partite col voto) e squadra del mese
 * (i 5 migliori; se in classifica sono meno di 5 si completa con chi ne ha almeno 1).
 */
export function monthTeams() {
  const months = {};
  for (const m of db.matches) {
    const key = (m.date || "").slice(0, 7);
    if (key < MONTH_FROM || !isEnded(m)) continue;
    const M = (months[key] ||= { key, label: monthLabel(key), matches: 0, rated: 0, rows: {} });
    M.matches++;
    if (!votingState(m).resultsVisible) continue;
    M.rated++;
    for (const r of matchResults(m)) {
      if (r.avg == null) continue;
      const row = (M.rows[r.pid] ||= { pid: r.pid, n: 0, sum: 0, goals: 0, mvp: 0 });
      row.n++; row.sum += r.avg; row.goals += +statOf(m, r.pid).goals || 0;
      if (mvpOf(m) === r.pid) row.mvp++;
    }
  }
  const order = (a, b) => b.avg - a.avg || b.n - a.n || b.goals - a.goals;
  return Object.values(months).sort((a, b) => b.key.localeCompare(a.key)).map((M) => {
    const rows = Object.values(M.rows).map((r) => ({ ...r, avg: r.sum / r.n }));
    const ranked = rows.filter((r) => r.n >= MONTH_MIN).sort(order);
    const rest = rows.filter((r) => r.n < MONTH_MIN).sort(order);
    const team = [...ranked, ...rest.map((r) => ({ ...r, fill: true }))].slice(0, 5);
    return { key: M.key, label: M.label, matches: M.matches, rated: M.rated, ranked, team };
  });
}
