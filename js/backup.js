// Backup Excel per l'admin. Il primo foglio ha lo stesso formato dello storico
// ("Da compilare": Data, Giocatore, Squadra, Voto, Gol, Autogol, Risultato, MVP);
// gli altri fogli tengono tutto il resto, e "Backup completo" ha i dati grezzi
// (JSON a pezzi) per poter rimettere il database com'era.
import { db } from "./store.js";
import { participants, teamOf, statOf, score, votingState, matchResults, mvpOf, sortedMatches, playerStats, dn, playerById } from "./stats.js";
import { isEnded } from "./time.js";
import { settle, pickLabel, wallet } from "./bets.js";
import { buildXlsx } from "./xlsx.js";

const day = (s) => { if (!s) return ""; const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const name = (pid) => (playerById(pid) ? dn(playerById(pid)) : pid);
const r2 = (x) => (x == null ? "" : Math.round(x * 100) / 100);
const OUT = { pending: "In gioco", won: "Vinta", lost: "Persa", void: "Rimborsata" };
const TYPE = { "1x2": "Esito finale", dc: "Doppia chance", gg: "Gol/No gol", ou: "Over/Under", og: "Autogol", pou: "Gol marcatore", scorer: "Marcatore", multi: "Multipla" };

function storicoSheet() {
  const rows = [["Data", "Giocatore", "Squadra", "Voto", "Gol", "Autogol", "Risultato", "MVP"]];
  for (const m of sortedMatches().reverse()) {
    if (!isEnded(m) || !participants(m).length) continue;
    const sc = score(m), vis = votingState(m).resultsVisible;
    const avg = Object.fromEntries(vis ? matchResults(m).map((r) => [r.pid, r.avg]) : []);
    const mvp = vis ? mvpOf(m) : null;
    for (const t of [0, 1]) for (const pid of m.teams[t].players) {
      const st = statOf(m, pid);
      const res = sc[t] > sc[1 - t] ? "Vittoria" : sc[t] < sc[1 - t] ? "Sconfitta" : "Pareggio";
      rows.push([day(m.date), name(pid), t ? "B" : "A", r2(avg[pid]), +st.goals || 0, +st.ownGoals || 0, res, mvp === pid ? 1 : 0]);
    }
  }
  return { name: "Da compilare", cols: [11, 16, 9, 8, 6, 8, 11, 6], rows };
}

function matchesSheet() {
  const rows = [["ID", "Data", "Ora", "Durata (min)", "Campo", "Titolo", "Squadra A", "Squadra B", "Gol A", "Gol B", "Votazione", "Pagelle", "MVP", "Giocatori A", "Giocatori B", "Note", "Dallo storico"]];
  for (const m of sortedMatches().reverse()) {
    const sc = score(m), vis = votingState(m).resultsVisible;
    rows.push([m.id, day(m.date), m.time || "", m.duration || "", m.place || "", m.title || "", m.teams[0].name, m.teams[1].name,
      isEnded(m) ? sc[0] : "", isEnded(m) ? sc[1] : "", m.status === "closed" ? "Chiusa" : "Aperta", vis ? "Sì" : "No",
      vis && mvpOf(m) ? name(mvpOf(m)) : "", m.teams[0].players.map(name).join(", "), m.teams[1].players.map(name).join(", "),
      m.notes || "", m.imported ? "Sì" : "No"]);
  }
  return { name: "Partite", cols: [16, 11, 7, 8, 12, 14, 12, 12, 6, 6, 9, 8, 12, 40, 40, 20, 9], rows };
}

function playersSheet() {
  const rows = [["ID", "Nome", "Soprannome", "Ruolo", "Numero", "Piede", "Presenze", "Gol", "Autogol", "Vittorie", "Pareggi", "Sconfitte", "Media voto", "MVP", "Telefono legato", "Erroz dollars"]];
  for (const p of [...db.players].sort((a, b) => dn(a).localeCompare(dn(b)))) {
    const s = playerStats(p.id);
    rows.push([p.id, p.name || "", p.nickname || "", p.role || "", p.number || "", p.foot || "", s.played, s.goals, s.ownGoals,
      s.wins, s.draws, s.losses, r2(s.avg), s.mvp, db.claims.some((c) => c.id === p.id) ? "Sì" : "No", wallet(p.id).balance]);
  }
  return { name: "Giocatori", cols: [16, 22, 14, 7, 7, 9, 9, 6, 8, 8, 8, 9, 10, 6, 14, 10], rows };
}

function votesSheet() {
  const rows = [["Data", "Partita", "Chi vota", "Votato", "Voto"]];
  const byId = Object.fromEntries(db.matches.map((m) => [m.id, m]));
  for (const v of [...db.votes].sort((a, b) => (byId[a.matchId]?.date || "").localeCompare(byId[b.matchId]?.date || ""))) {
    for (const [pid, x] of Object.entries(v.ratings || {})) rows.push([day(byId[v.matchId]?.date), v.matchId, name(v.voterId), name(pid), x]);
  }
  return { name: "Voti", cols: [11, 16, 14, 14, 6], rows };
}

function betsSheet() {
  const rows = [["Giocata il", "Giocatore", "Partita", "Tipo", "Giocata", "Quota", "Puntata", "Esito", "Vincita"]];
  const byId = Object.fromEntries(db.matches.map((m) => [m.id, m]));
  for (const b of [...db.bets].sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))) {
    const s = settle(b), m = byId[b.matchId];
    const what = b.market === "multi"
      ? (b.legs || []).map((l) => `${pickLabel(byId[l.matchId], l.market, l.pick)} (${l.odds})`).join(" + ")
      : pickLabel(m, b.market, b.pick);
    rows.push([b.createdAt ? new Date(b.createdAt) : "", name(b.pid), m ? `${m.date} ${m.teams[0].name}-${m.teams[1].name}` : b.matchId,
      TYPE[b.market] || b.market, what, b.odds, b.stake, OUT[s.outcome], s.outcome === "won" ? s.gross : 0]);
  }
  return { name: "Scommesse", cols: [11, 14, 26, 9, 50, 7, 8, 11, 9], rows };
}

function rawSheet() {
  const rows = [["Collezione", "Parte", "Dati (JSON)"]];
  const CH = 30000; // limite di una cella Excel: 32.767 caratteri
  const cols = { players: db.players, matches: db.matches, votes: db.votes, bets: db.bets, claims: db.claims, settings: db.settings };
  for (const [k, v] of Object.entries(cols)) {
    const json = JSON.stringify(v ?? null);
    for (let i = 0, n = 1; i < json.length || i === 0; i += CH, n++) rows.push([k, n, json.slice(i, i + CH)]);
  }
  return { name: "Backup completo", cols: [12, 7, 120], rows };
}

export function backupBytes() {
  return buildXlsx([storicoSheet(), matchesSheet(), playersSheet(), votesSheet(), betsSheet(), rawSheet()]);
}

export function downloadBackup() {
  const blob = new Blob([backupBytes()], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const a = document.createElement("a");
  const d = new Date(), pad = (n) => String(n).padStart(2, "0");
  a.href = URL.createObjectURL(blob);
  a.download = `new-magic-backup-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.xlsx`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
