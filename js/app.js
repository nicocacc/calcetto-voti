import { CONFIG } from "./config.js";
import {
  db, initStore, uid, saveSettings, savePlayer, deletePlayer, saveMatch, deleteMatch, deleteVotes, addVote, login, logout,
  myPlayerId, isClaimed, claimPlayer, releaseClaim, addBet,
} from "./store.js";
import {
  ROLES, fmt, dn, participants, teamOf, statOf, playerById, score, votingState, matchResults, sortedMatches,
  playerStats, cardTier, pirlaCheck, voteLabel, mvpOf, formOf, monthTeams, MONTH_MIN,
} from "./stats.js";
import { runIntro, introMode, setIntroModeLocal } from "./intro.js";
import { themePref, cycleTheme, themeIcon } from "./theme.js";
import { photoOf } from "./faces.js";
import { phase, matchTimes, romeToday, hhmm, whenLabel, countdown, DEFAULT_TIME, DEFAULT_DURATION } from "./time.js";
import { oddsFor, currentOdds, bettingOpen, pickLabel, wallet, startCoins, isFinal, isInvolved, effectiveOdds, maxStake, FLOOR, RESET, LINES_TOT, LINES_PL,
  legOutcome, legSlot, multiQuote, multiMatchId, halfOdds, MULTI_MAX_LEGS } from "./bets.js";
import { downloadBackup } from "./backup.js";

const $app = document.getElementById("app");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const go = (hash) => { location.hash = hash; };
const route = () => location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
const byName = (a, b) => dn(a).localeCompare(dn(b));

// --------------------------------------------------------------- UTILITY UI
function toast(msg, kind = "") {
  const t = document.createElement("div");
  t.className = "toast " + kind; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.classList.add("show"), 10);
  setTimeout(() => { t.classList.remove("show"); setTimeout(() => t.remove(), 300); }, 3000);
}

function modal(html, buttons) {
  return new Promise((resolve) => {
    const wrap = document.createElement("div");
    wrap.className = "modal-bg";
    wrap.innerHTML = `<div class="modal">${html}<div class="modal-actions">${buttons
      .map((b, i) => `<button class="btn ${b.cls || ""}" data-i="${i}">${esc(b.label)}</button>`).join("")}</div></div>`;
    wrap.addEventListener("click", (e) => {
      const i = e.target.closest("[data-i]")?.dataset.i;
      if (i != null) { wrap.remove(); resolve(buttons[i].value); }
    });
    document.body.appendChild(wrap);
  });
}
const confirmBox = (msg) => modal(`<p>${esc(msg)}</p>`, [{ label: "Annulla", cls: "ghost", value: false }, { label: "Conferma", cls: "danger", value: true }]);

function fmtDate(d, long = false) {
  if (!d) return "";
  return new Date(d + "T12:00").toLocaleDateString("it-IT", long
    ? { weekday: "long", day: "numeric", month: "long" }
    : { weekday: "short", day: "numeric", month: "short" });
}
const initials = (n) => (n || "?").split(/\s+/).map((x) => x[0]).join("").slice(0, 2).toUpperCase();
function textOn(hex) {
  const c = (hex || "#888").replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(c.substr(i, 2), 16) || 0);
  return r * 0.299 + g * 0.587 + b * 0.114 > 150 ? "#111" : "#fff";
}
function avatar(p, color = "#1d3b2c", size = "") {
  const style = `background:${color};color:${textOn(color)}`;
  const ph = photoOf(p);
  return ph
    ? `<span class="avatar ${size}" style="${style}"><img src="${esc(ph)}" alt=""></span>`
    : `<span class="avatar ${size}" style="${style}">${esc(initials(dn(p)))}</span>`;
}
const dot = (c) => `<i class="dot" style="background:${c}"></i>`;
/** Icona dei 67 coins. */
const coin = (size = 18) => `<svg class="coin" width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="cg67" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff4a8"/><stop offset=".45" stop-color="#f5c23a"/><stop offset="1" stop-color="#b9780f"/></linearGradient></defs><circle cx="16" cy="16" r="15" fill="url(#cg67)" stroke="#8a5a06" stroke-width="1.2"/><circle cx="16" cy="16" r="11.6" fill="none" stroke="#fff6c2" stroke-opacity=".75" stroke-width="1.1" stroke-dasharray="2.2 1.6"/><text x="16" y="21.2" text-anchor="middle" font-family="'Barlow Condensed',Inter,sans-serif" font-weight="900" font-size="14.5" fill="#6b4300">67</text></svg>`;
const fmtC = (n) => (Number.isInteger(n) ? String(n) : (Math.round(n * 100) / 100).toFixed(2).replace(".", ","));

async function resizeImage(file, max = 320) {
  const img = await new Promise((res, rej) => {
    const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file);
  });
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.8);
}

// --------------------------------------------------------------- LAYOUT
function layout(content, active = "") {
  const tab = (h, icon, label, key) => `<a href="#/${h}" class="${active === key ? "on" : ""}"><span class="ti">${icon}</span><span>${label}</span></a>`;
  const me = playerById(myPlayerId());
  return `
    <header class="topbar">
      <a href="#/" class="brand"><img class="logo" src="assets/logo.png" alt=""><span>${esc(CONFIG.appName.replace(/\s+app$/i, ""))}<em>${/\s+app$/i.test(CONFIG.appName) ? " App" : ""}</em></span></a>
      <div class="top-right">
        <button class="theme-btn" id="theme-btn" title="Tema: ${themePref()}" aria-label="Cambia tema">${themeIcon()}</button>
        ${me ? `<a class="me-pill" href="#/player/${me.id}">${avatar(me, "#d4ff3a", "xs")}<span>${esc(dn(me))}</span></a>` : ""}
        <a href="#/admin" class="icon-btn ${db.admin ? "on" : ""}" aria-label="Area admin" title="Area admin"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5l-8-3z"/>${db.admin ? '<path d="m8.5 12 2.5 2.5 4.5-5"/>' : '<circle cx="12" cy="11" r="2.2"/><path d="M12 13.2V16"/>'}</svg></a>
      </div>
    </header>
    ${db.mode === "demo" ? `<div class="demo-banner">Modalità demo: i dati restano solo su questo dispositivo.</div>` : ""}
    ${db.authError ? `<div class="demo-banner">Per votare l'admin deve attivare l'accesso "Anonimo" in Firebase (vedi README).</div>` : ""}
    <main>${content}</main>
    <nav class="tabs ${db.admin ? "five" : "four"}">
      ${tab("", "◉", "Partite", "home")}
      ${tab("players", "▣", "Giocatori", "players")}
      ${tab("ranking", "▲", "Classifica", "ranking")}
      ${tab("bar", coin(19), "Sisal Bar", "bar")}
      ${db.admin ? tab("admin", "⚙", "Admin", "admin") : ""}
    </nav>`;
}

// --------------------------------------------------------------- CAMPO
function pitch(m, { voterId = null, ratings = null, results = null } = {}) {
  const tokens = [];
  m.teams.forEach((team, t) => {
    const byRole = { POR: [], DIF: [], CEN: [], ATT: [] };
    team.players.forEach((pid) => { const r = playerById(pid)?.role; (byRole[r] || byRole.CEN).push(pid); });
    // più di 4 nella stessa linea: la spezzo in due
    const rows = Object.values(byRole).flatMap((l) => (l.length > 4 ? [l.slice(0, Math.ceil(l.length / 2)), l.slice(Math.ceil(l.length / 2))] : [l])).filter((l) => l.length);
    rows.forEach((list, ri) => {
      list.forEach((pid, i) => {
        const p = playerById(pid);
        const x = ((i + 1) / (list.length + 1)) * 100;
        const yy = rows.length === 1 ? 25 : 8 + (ri * 34) / (rows.length - 1);
        const y = t === 0 ? yy : 100 - yy;
        const self = pid === voterId;
        let badge = "";
        if (ratings && ratings[pid] != null) badge = `<b class="badge ${cardTier(ratings[pid])}">${fmt(ratings[pid])}</b>`;
        if (results) { const r = results.find((r) => r.pid === pid); if (r?.avg != null) badge = `<b class="badge ${cardTier(r.avg)}">${fmt(r.avg, 2)}</b>`; }
        if (self) badge = `<b class="badge me">TU</b>`;
        const st = statOf(m, pid);
        const icons = "⚽".repeat(Math.min(+st.goals || 0, 6)) + "🔴".repeat(Math.min(+st.ownGoals || 0, 3));
        tokens.push(`<button class="token ${self ? "self" : ""} ${ratings && !self && ratings[pid] == null ? "todo" : ""}"
          data-pid="${pid}" style="left:${x}%;top:${y}%" ${self || !ratings ? "disabled" : ""}>
          ${avatar(p, team.color)}${badge}<span class="tname">${esc(dn(p))}</span>
          ${icons ? `<span class="ticons">${icons}</span>` : ""}</button>`);
      });
    });
  });
  return `<div class="pitch">
      <div class="pl half"></div><div class="pl circle"></div><div class="pl spot"></div>
      <div class="pl pbox pbox-t"></div><div class="pl pbox pbox-b"></div>
      <span class="pteam pteam-t">${dot(m.teams[0].color)}${esc(m.teams[0].name)}</span>
      <span class="pteam pteam-b">${dot(m.teams[1].color)}${esc(m.teams[1].name)}</span>
      ${tokens.join("")}
    </div>`;
}

// --------------------------------------------------------------- HOME
function statusTag(m) {
  const ph = phase(m);
  if (ph === "upcoming") return `<span class="tag soon">${countdown(matchTimes(m).start).replace(/^tra/, "Tra")}</span>`;
  if (ph === "live") return `<span class="tag live"><i></i>In corso</span>`;
  const vs = votingState(m);
  if (m.imported) return `<span class="tag hist">Storico</span>`;
  return vs.resultsVisible ? `<span class="tag ok">Pagelle pronte</span>` : `<span class="tag live"><i></i>Si vota · ${vs.voted.size}/${vs.parts.length}</span>`;
}

function heroUpcoming(m) {
  const s = score(m), ph = phase(m), { start, end } = matchTimes(m);
  return `<a class="hero soon" href="#/match/${m.id}">
      <div class="hero-top"><span>${fmtDate(m.date, true)} · ${esc(m.time)}${m.place ? " · " + esc(m.place) : ""}</span>${statusTag(m)}</div>
      <div class="hero-score">
        <div class="ht">${dot(m.teams[0].color)}<span>${esc(m.teams[0].name)}</span></div>
        <div class="hs ${ph === "live" ? "" : "vs"}">${ph === "live" ? `${s[0]}<em>:</em>${s[1]}` : "VS"}</div>
        <div class="ht">${dot(m.teams[1].color)}<span>${esc(m.teams[1].name)}</span></div>
      </div>
      <div class="hero-when">${ph === "live" ? "Si sta giocando" : `Fischio d'inizio ${countdown(start)}`} · si vota dalle <b>${hhmm(end)}</b></div>
    </a>
    ${bettingOpen(m) ? `<a class="btn bar block" href="#/bar">${coin(20)} Quote al New Sisal Bar</a>` : ""}`;
}

function heroMatch(m) {
  if (phase(m) !== "ended") return heroUpcoming(m);
  const s = score(m), vs = votingState(m);
  const me = myPlayerId();
  const canVote = vs.open && (!me || (teamOf(m, me) >= 0 && !vs.voted.has(me)));
  const mvp = vs.resultsVisible ? mvpOf(m) : null;
  return `<a class="hero" href="#/match/${m.id}">
      <div class="hero-top"><span>${fmtDate(m.date, true)}${m.place ? " · " + esc(m.place) : ""}</span>${statusTag(m)}</div>
      <div class="hero-score">
        <div class="ht">${dot(m.teams[0].color)}<span>${esc(m.teams[0].name)}</span></div>
        <div class="hs">${s[0]}<em>:</em>${s[1]}</div>
        <div class="ht">${dot(m.teams[1].color)}<span>${esc(m.teams[1].name)}</span></div>
      </div>
      ${canVote ? `<span class="btn primary block big">Vota i compagni →</span>` : ""}
      ${mvp ? `<div class="hero-mvp">${avatar(playerById(mvp), "#d4ff3a", "sm")}<span>MVP <b>${esc(dn(playerById(mvp)))}</b></span></div>` : ""}
    </a>`;
}

function matchRow(m) {
  const s = score(m);
  const d = new Date(m.date + "T12:00");
  return `<a class="mrow" href="#/match/${m.id}">
      <div class="mr-date"><b>${d.getDate()}</b><small>${d.toLocaleDateString("it-IT", { month: "short" })}</small></div>
      <div class="mr-teams"><div>${dot(m.teams[0].color)}<span>${esc(m.teams[0].name)}</span><b>${s[0]}</b></div><div>${dot(m.teams[1].color)}<span>${esc(m.teams[1].name)}</span><b>${s[1]}</b></div></div>
      ${statusTag(m)}
    </a>`;
}

const adminLink = () => "";

// --------------------------------------------------------------- SQUADRA DEL MESE
const capFirst = (s) => s.charAt(0).toUpperCase() + s.slice(1);
function monthTeam(M) {
  return `<div class="motm">${M.team.map((r, i) => { const p = playerById(r.pid); return p ? `<a class="motm-p ${i === 0 ? "first" : ""}" href="#/player/${p.id}">
      <span class="motm-n">${i + 1}</span>${avatar(p, "#163326", "lg")}<b>${esc(dn(p))}</b><span class="rate ${cardTier(r.avg)}">${fmt(r.avg, 2)}</span>
      <small>${r.n} ${r.n === 1 ? "partita" : "partite"}${r.fill ? "*" : ""}</small></a>` : ""; }).join("")}</div>
    ${M.team.some((r) => r.fill) ? `<p class="muted small">* meno di ${MONTH_MIN} partite nel mese: entra in squadra ma non in classifica.</p>` : ""}`;
}
function monthBlock() {
  const months = monthTeams().filter((M) => M.team.length);
  if (!months.length) return "";
  const M = months[0], live = M.key === romeToday().slice(0, 7);
  return `<div class="sec-head"><h2>Squadra del mese</h2><a href="#/month">Mesi →</a></div>
    <p class="muted small motm-sub">${capFirst(M.label)} · ${live ? "in corso" : "finale"} · ${M.matches} ${M.matches === 1 ? "partita" : "partite"}</p>
    ${monthTeam(M)}`;
}
function viewMonths() {
  const months = monthTeams();
  const now = romeToday().slice(0, 7);
  return layout(`<a href="#/" class="back">← Partite</a><h1>Squadra del mese</h1>
    <p class="muted small">Si aggiorna da sola con le pagelle del mese. In classifica entra chi ha almeno ${MONTH_MIN} partite col voto nel mese; in squadra vanno i 5 migliori (se non bastano, anche chi ne ha giocata una).</p>
    ${months.map((M) => `<section class="month">
      <div class="sec-head"><h2>${capFirst(M.label)}</h2><span class="tag ${M.key === now ? "live" : "hist"}">${M.key === now ? "<i></i>In corso" : "Finale"} · ${M.matches} ${M.matches === 1 ? "partita" : "partite"}</span></div>
      ${M.team.length ? monthTeam(M) : `<p class="muted">Pagelle non ancora uscite.</p>`}
      ${M.ranked.length ? `<div class="ltable mrank"><div class="lrow lhead"><span>#</span><span>Giocatore</span><span>Media</span><span>PG</span><span>Gol</span><span>MVP</span></div>
        ${M.ranked.map((r, i) => { const p = playerById(r.pid); return p ? `<a class="lrow" href="#/player/${p.id}"><span class="pos">${i + 1}</span><span class="tp">${avatar(p, "#163326", "sm")}<span>${esc(dn(p))}</span></span><span><b class="mainv">${fmt(r.avg, 2)}</b></span><span>${r.n}</span><span>${r.goals}</span><span>${r.mvp}</span></a>` : ""; }).join("")}</div>`
        : `<p class="muted small">Ancora nessuno con ${MONTH_MIN} partite col voto in questo mese.</p>`}
    </section>`).join("") || `<div class="empty">Le squadre del mese partono da dicembre 2026.</div>`}
  `, "home");
}

function viewHome(all = false) {
  const all_ = sortedMatches();
  if (!all_.length) return layout(`<div class="empty">Nessuna partita ancora.${db.admin ? ` <a href="#/admin/match/new">Creane una</a>` : ""}</div>${adminLink()}`, "home");
  const next = all_.filter((m) => phase(m) !== "ended").reverse(); // la più vicina per prima
  const list = all_.filter((m) => phase(m) === "ended");
  const [first, ...rest] = list;
  const shown = all ? rest : rest.slice(0, CONFIG.recentMatches - 1);
  const top = db.players.map((p) => ({ p, st: playerStats(p.id) })).filter((r) => r.st.avg != null && r.st.ratings.length >= 3)
    .sort((a, b) => b.st.avg - a.st.avg).slice(0, 3);
  return layout(`
    ${next.length ? `<p class="kicker">${next.length > 1 ? "Prossime partite" : "Prossima partita"}</p>${next.map(heroUpcoming).join("")}` : ""}
    ${first ? `<p class="kicker">Ultima partita</p>${heroMatch(first)}` : ""}
    ${top.length ? `<div class="sec-head"><h2>I migliori <small class="muted small">(min. 3 partite)</small></h2><a href="#/ranking">Classifica →</a></div>
      <div class="podium">${top.map((r, i) => `<a href="#/player/${r.p.id}" class="pod pod${i + 1}">
        <span class="pod-n">${i + 1}</span>${avatar(r.p, "#163326", "lg")}<b>${esc(dn(r.p))}</b><span class="rate ${cardTier(r.st.avg)}">${fmt(r.st.avg, 2)}</span></a>`).join("")}</div>` : ""}
    ${all ? "" : monthBlock()}
    <div class="sec-head"><h2>${all ? "Tutte le partite" : "Partite precedenti"}</h2>${!all && rest.length > shown.length ? `<a href="#/matches">Tutte (${list.length}) →</a>` : ""}</div>
    <div class="mlist">${shown.map(matchRow).join("") || `<p class="muted">Nessun'altra partita.</p>`}</div>
    ${adminLink()}
  `, "home");
}

// --------------------------------------------------------------- PARTITA
function viewMatch(id) {
  const m = db.matches.find((x) => x.id === id);
  if (!m) return layout(`<div class="empty">Partita non trovata.</div>`);
  const s = score(m), vs = votingState(m);
  const me = myPlayerId();
  const events = (t) => m.teams[t].players
    .map((pid) => ({ pid, st: statOf(m, pid) }))
    .filter((e) => e.st.goals || e.st.ownGoals)
    .map((e) => {
      const parts = [];
      if (e.st.goals) parts.push(`⚽${e.st.goals > 1 ? " ×" + e.st.goals : ""}`);
      if (e.st.ownGoals) parts.push(`🔴 aut.${e.st.ownGoals > 1 ? " ×" + e.st.ownGoals : ""}`);
      return `<div>${esc(dn(playerById(e.pid)))} <span class="muted">${parts.join(" ")}</span></div>`;
    }).join("") || `<div class="muted">–</div>`;

  let block;
  const ph = phase(m), { start, end } = matchTimes(m);
  if (ph !== "ended") {
    block = `
      <div class="sec-head"><h2>${ph === "live" ? "Partita in corso" : "In programma"}</h2></div>
      <div class="note-ok">⏱ Le votazioni si aprono da sole <b>${whenLabel(end)}</b>, a fine partita (ora di Roma).</div>
      ${bettingOpen(m) ? `<a class="btn bar block big" href="#/bar">${coin(22)} Scommetti al New Sisal Bar</a>`
        : ph === "upcoming" ? `<p class="muted small">Le quote del New Sisal Bar escono appena ci sono le squadre.</p>` : ""}
      ${participants(m).length ? pitch(m) : `<p class="muted">Squadre ancora da fare.</p>`}`;
  } else if (vs.resultsVisible) {
    const res = matchResults(m);
    const rated = res.filter((r) => r.avg != null);
    const mvpId = mvpOf(m);
    const mvp = rated.find((r) => r.pid === mvpId);
    const flop = rated.length > 1 ? rated[rated.length - 1] : null;
    block = `
      <div class="sec-head"><h2>Pagelle</h2></div>
      ${m.imported ? `<p class="muted small">Partita dallo storico Excel: ci sono solo le medie finali, non i singoli voti.</p>` : ""}
      ${m.status === "closed" && !m.imported && !vs.allVoted ? `<p class="muted small">Votazione chiusa dall'admin (${vs.voted.size}/${vs.parts.length} hanno votato).</p>` : ""}
      ${rated.length ? `<div class="awards">
        ${mvp ? `<div class="award mvp">${avatar(playerById(mvp.pid), m.teams[mvp.team].color, "lg")}<div><small>MVP</small><b>${esc(dn(playerById(mvp.pid)))}</b><span>${fmt(mvp.avg, 2)}</span></div></div>` : ""}
        ${flop ? `<div class="award flop">${avatar(playerById(flop.pid), m.teams[flop.team].color, "lg")}<div><small>Bidone d'oro</small><b>${esc(dn(playerById(flop.pid)))}</b><span>${fmt(flop.avg, 2)}</span></div></div>` : ""}
      </div>` : ""}
      ${pitch(m, { results: res })}
      <div class="ranking">
        ${res.map((r, i) => { const p = playerById(r.pid); return `
          <details class="rank-row">
            <summary><span class="pos">${i + 1}</span>${avatar(p, m.teams[r.team].color)}
              <span class="rname">${esc(dn(p))}${r.pid === mvpId ? ` <em class="mvp-mini">MVP</em>` : ""}</span>
              ${r.imported || r.manual ? "" : `<span class="muted small">${r.votes.length} voti</span>`}
              <span class="rate ${cardTier(r.avg)}">${fmt(r.avg, 2)}</span></summary>
            <div class="vote-list">
              ${r.imported || r.manual ? (r.manual && !r.imported ? `<div class="muted small">Media inserita dall'admin.</div>` : "") : `Voti ricevuti: ${r.votes.slice().sort((a, b) => a - b).map((v, j, a) =>
                `<span class="${a.length >= 3 && (j === 0 || j === a.length - 1) ? "cut" : ""}">${fmt(v)}</span>`).join(" ") || "nessuno"}
                ${r.votes.length >= 3 ? `<div class="muted small">Barrati il voto più alto e il più basso, esclusi dalla media.</div>` : ""}`}
              <a href="#/player/${r.pid}">Apri la scheda →</a>
            </div>
          </details>`; }).join("")}
      </div>`;
  } else {
    const canVote = !me || (teamOf(m, me) >= 0 && !vs.voted.has(me));
    block = `
      <div class="sec-head"><h2>Votazione</h2><span class="muted small">${vs.voted.size}/${vs.parts.length}</span></div>
      <div class="progress"><div style="width:${vs.parts.length ? (vs.voted.size / vs.parts.length) * 100 : 0}%"></div></div>
      <p class="muted small">Le pagelle escono quando hanno votato tutti.</p>
      <div class="chips">${vs.parts.map((pid) => `<span class="chip ${vs.voted.has(pid) ? "done" : ""}">${vs.voted.has(pid) ? "✓ " : ""}${esc(dn(playerById(pid)))}</span>`).join("")}</div>
      ${canVote ? `<a class="btn primary block big" href="#/match/${m.id}/who">Vota i compagni →</a>`
        : vs.voted.has(me) ? `<div class="note-ok">✓ Hai già votato. Aspettiamo gli altri.</div>`
        : `<div class="note-ok muted">Questo dispositivo è di ${esc(dn(playerById(me)))}, che non ha giocato questa partita.</div>`}
      ${pitch(m)}`;
  }

  return layout(`
    <a href="#/" class="back">← Partite</a>
    <section class="board">
      <div class="board-meta">${fmtDate(m.date, true)}${m.time ? " · " + esc(m.time) : ""}${m.place ? " · " + esc(m.place) : ""}</div>
      ${m.title ? `<div class="board-title">${esc(m.title)}</div>` : ""}
      <div class="hero-score">
        <div class="ht">${dot(m.teams[0].color)}<span>${esc(m.teams[0].name)}</span></div>
        <div class="hs ${phase(m) === "upcoming" ? "vs" : ""}">${phase(m) === "upcoming" ? "VS" : `${s[0]}<em>:</em>${s[1]}`}</div>
        <div class="ht">${dot(m.teams[1].color)}<span>${esc(m.teams[1].name)}</span></div>
      </div>
      ${phase(m) === "upcoming" ? "" : `<div class="board-events"><div>${events(0)}</div><div class="r">${events(1)}</div></div>`}
      ${(m.extra || []).filter((x) => x.label).length ? `<dl class="extra">${m.extra.filter((x) => x.label).map((x) => `<dt>${esc(x.label)}</dt><dd>${esc(x.value)}</dd>`).join("")}</dl>` : ""}
      ${m.notes ? `<p class="notes">${esc(m.notes)}</p>` : ""}
      ${db.admin ? `<a class="btn ghost small" href="#/admin/match/${m.id}">Modifica partita</a>` : ""}
    </section>
    ${block}
  `, "home");
}

// --------------------------------------------------------------- CHI SEI?
function viewWho(id) {
  const m = db.matches.find((x) => x.id === id);
  if (!m) return layout(`<div class="empty">Partita non trovata.</div>`);
  const vs = votingState(m);
  const me = myPlayerId();
  if (!vs.open) { setTimeout(() => go(`#/match/${id}`)); return ""; }
  // Dispositivo già legato: si vota solo come quel giocatore.
  if (me) { setTimeout(() => go(teamOf(m, me) >= 0 && !vs.voted.has(me) ? `#/match/${id}/vote/${me}` : `#/match/${id}`)); return ""; }
  const btn = (pid) => {
    const p = playerById(pid), taken = isClaimed(pid);
    return `<button class="who" data-who="${pid}" ${taken ? "disabled" : ""}>
      ${avatar(p, m.teams[teamOf(m, pid)].color, "lg")}<span>${esc(dn(p))}</span>
      ${taken ? `<small>già su un altro telefono</small>` : ""}</button>`;
  };
  return layout(`
    <a href="#/match/${id}" class="back">← Partita</a>
    <h1 class="center">Chi sei?</h1>
    <p class="center muted">Scegli il tuo nome. Questo dispositivo resterà legato a te: nessun altro potrà votare al tuo posto, e tu non potrai votare per altri.</p>
    ${m.teams.map((t) => `<h3 class="team-h">${dot(t.color)}${esc(t.name)}</h3>
      <div class="who-grid">${t.players.map(btn).join("")}</div>`).join("")}
  `, "home");
}

async function chooseIdentity(matchId, pid) {
  const p = playerById(pid);
  const ok = await modal(`<div class="big-emoji">📱</div><h2 class="center">Sei davvero ${esc(dn(p))}?</h2>
    <p class="center">Da adesso questo dispositivo sarà legato a <b>${esc(dn(p))}</b> per tutte le partite. Per cambiarlo servirà l'admin.</p>`,
    [{ label: "No, indietro", cls: "ghost", value: false }, { label: `Sì, sono ${dn(p)}`, cls: "primary", value: true }]);
  if (!ok) return;
  try { await claimPlayer(pid); go(`#/match/${matchId}/vote/${pid}`); }
  catch (e) { toast(e.message, "err"); }
}

async function claimCard(pid, next = null) {
  const p = playerById(pid);
  const ok = await modal(`<div class="big-emoji">📱</div><h2 class="center">Sei davvero ${esc(dn(p))}?</h2>
    <p class="center">Questo dispositivo sarà legato a <b>${esc(dn(p))}</b>: potrai personalizzare la tua carta e votare solo come ${esc(dn(p))}. Per cambiarlo servirà l'admin.</p>`,
    [{ label: "No, indietro", cls: "ghost", value: false }, { label: `Sì, sono ${dn(p)}`, cls: "primary", value: true }]);
  if (!ok) return;
  try { await claimPlayer(pid); if (next) { toast(`Ciao ${dn(p)}!`); rerender(); } else go(`#/player/${pid}/edit`); }
  catch (e) { toast(e.message, "err"); }
}

// --------------------------------------------------------------- VOTO
let voteDraft = { key: "", ratings: {} };
function viewVote(id, voterId) {
  const m = db.matches.find((x) => x.id === id);
  if (!m) return layout(`<div class="empty">Partita non trovata.</div>`);
  const vs = votingState(m);
  if (!vs.open || vs.voted.has(voterId) || teamOf(m, voterId) < 0 || myPlayerId() !== voterId) { setTimeout(() => go(`#/match/${id}`)); return ""; }
  const key = id + voterId;
  if (voteDraft.key !== key) voteDraft = { key, ratings: {} };
  const toRate = participants(m).filter((p) => p !== voterId);
  const done = toRate.filter((p) => voteDraft.ratings[p] != null).length;
  return layout(`
    <a href="#/match/${id}" class="back">← Partita</a>
    <h1>Ciao ${esc(dn(playerById(voterId)))}</h1>
    <p class="muted">Tocca ogni compagno sul campo e dagli il voto.</p>
    <div class="sec-head"><div class="progress grow"><div style="width:${(done / toRate.length) * 100}%"></div></div><b class="small">${done}/${toRate.length}</b></div>
    ${pitch(m, { voterId, ratings: voteDraft.ratings })}
    <button class="btn primary block big" id="send-vote" ${done < toRate.length ? "disabled" : ""}>${done < toRate.length ? `Mancano ${toRate.length - done} voti` : "Invia i voti"}</button>
  `, "home");
}

function openVoteSheet(m, pid, onDone) {
  const p = playerById(pid);
  const { min, max, step } = CONFIG.vote;
  let v = voteDraft.ratings[pid] ?? 6;
  const bg = document.createElement("div");
  bg.className = "sheet-bg";
  bg.innerHTML = `<div class="sheet">
      <div class="grab"></div>
      <div class="sheet-head">${avatar(p, m.teams[teamOf(m, pid)].color, "lg")}<div><b>${esc(dn(p))}</b><div class="muted small">${ROLES[p?.role] || ""}</div></div></div>
      <div class="big-vote"></div>
      <div class="center muted vlabel"></div>
      <div class="slider-row"><button class="btn round" data-d="-1">−</button>
        <input type="range" min="${min}" max="${max}" step="${step}" value="${v}" id="vslider">
        <button class="btn round" data-d="1">+</button></div>
      <div class="quick">${[4, 5, 6, 7, 8, 9].map((q) => `<button class="btn ghost" data-q="${q}">${q}</button>`).join("")}</div>
      <button class="btn primary block big" data-ok>Conferma</button>
    </div>`;
  const draw = () => {
    const big = bg.querySelector(".big-vote");
    big.className = "big-vote " + cardTier(v); big.textContent = fmt(v);
    bg.querySelector(".vlabel").textContent = voteLabel(v);
    bg.querySelector("#vslider").value = v;
  };
  draw();
  const set = (x) => { v = Math.min(max, Math.max(min, Math.round(x / step) * step)); draw(); };
  bg.addEventListener("input", (e) => { if (e.target.id === "vslider") set(+e.target.value); });
  bg.addEventListener("click", (e) => {
    if (e.target === bg) return bg.remove();
    const d = e.target.closest("[data-d]")?.dataset.d, q = e.target.closest("[data-q]")?.dataset.q;
    if (d) set(v + d * step);
    else if (q) set(+q);
    else if (e.target.closest("[data-ok]")) {
      voteDraft.ratings[pid] = v; bg.remove();
      if (v <= CONFIG.pirla.lowVote || v >= CONFIG.pirla.highVote) toast("Mmh... sicuro? 🤨", "warn");
      onDone();
    }
  });
  document.body.appendChild(bg);
}

async function submitVote(m, voterId) {
  const ratings = { ...voteDraft.ratings };
  const reasons = pirlaCheck(ratings);
  if (reasons.length) {
    const ok = await modal(`<div class="big-emoji shake">🤨</div><h2 class="center">Ehi, non fare il pirla!</h2>
      <ul>${reasons.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>
      <p class="muted small">Se sei serio puoi confermare, ma tutti ti guarderanno male.</p>`,
      [{ label: "Sono serio, invia", cls: "ghost", value: true }, { label: "Correggo", cls: "primary", value: false }]);
    if (!ok) return;
  }
  try {
    await addVote({ matchId: m.id, voterId, ratings, createdAt: Date.now() });
    voteDraft = { key: "", ratings: {} };
    await modal(`<div class="big-emoji">✅</div><h2 class="center">Voti inviati!</h2><p class="center">Le pagelle escono quando avranno votato tutti.</p>`, [{ label: "Ok", cls: "primary", value: true }]);
    go(`#/match/${m.id}`);
  } catch (e) { toast(e.message || "Errore nell'invio", "err"); }
}

// --------------------------------------------------------------- GIOCATORI
const FORM = { 2: "in grande forma", 1: "in crescita", 0: "stabile", "-1": "in calo", "-2": "in crisi" };
const formArrow = (f, cls = "pc-form") => (f ? `<div class="${cls} f${f.level < 0 ? "m" + -f.level : f.level}" title="Forma: ${FORM[f.level]}"><i>➜</i></div>` : "");
function playerCard(p, big = false) {
  const st = playerStats(p.id);
  return `<a class="pcard ${cardTier(st.avg)} ${big ? "big" : ""}" href="#/player/${p.id}">
      <div class="pc-shine"></div>
      <div class="pc-top"><div class="pc-rate">${st.avg == null ? "–" : fmt(st.avg)}</div><div class="pc-role">${esc(p.role || "")}</div>
        ${p.number ? `<div class="pc-num">${esc(p.number)}</div>` : ""}${formArrow(formOf(p.id, st))}</div>
      <div class="pc-photo">${photoOf(p) ? `<img src="${esc(photoOf(p))}" alt="">` : `<span>${esc(initials(dn(p)))}</span>`}</div>
      <div class="pc-name">${esc(dn(p))}</div>
      <div class="pc-stats">
        <div><b>${st.played}</b><small>PG</small></div><div><b>${st.goals}</b><small>GOL</small></div>
        <div><b>${st.ownGoals}</b><small>AUT</small></div><div><b>${st.mvp}</b><small>MVP</small></div>
      </div></a>`;
}

function viewPlayers() {
  const list = [...db.players].sort((a, b) => (playerStats(b.id).avg ?? 0) - (playerStats(a.id).avg ?? 0) || byName(a, b));
  return layout(`
    <div class="sec-head"><h1>Giocatori</h1>${db.admin ? `<a class="btn ghost small" href="#/admin/player/new">+ Nuovo</a>` : ""}</div>
    ${playerById(myPlayerId())
      ? `<a class="self-cta" href="#/player/${myPlayerId()}/edit"><span>✏️</span><span><b>Personalizza la tua carta</b><small>Nome, foto, ruolo, numero, piede e descrizione</small></span></a>`
      : `<p class="small muted">Per personalizzare la tua carta aprila e tocca <b>È la mia carta</b>.</p>`}
    <div class="card-grid">${list.map((p) => playerCard(p)).join("") || `<div class="empty">Nessun giocatore.</div>`}</div>
  `, "players");
}

function viewPlayer(id) {
  const p = playerById(id);
  if (!p) return layout(`<div class="empty">Giocatore non trovato.</div>`);
  const st = playerStats(id);
  const history = sortedMatches().filter((m) => teamOf(m, id) >= 0);
  const bars = st.ratings.slice(-12);
  return layout(`
    <a href="#/players" class="back">← Giocatori</a>
    <div class="player-hero">${playerCard(p, true)}
      <div class="pinfo">
        <h1>${esc(dn(p))}</h1>
        ${p.nickname && p.nickname !== p.name ? `<div class="muted">${esc(p.name)}</div>` : ""}
        <div class="small">${ROLES[p.role] || ""}${p.foot ? " · piede " + esc(p.foot.toLowerCase()) : ""}</div>
        ${(() => { const f = formOf(id, st); return f ? `<div class="form-line">${formArrow(f, "form-ic")}<span><b>Forma: ${FORM[f.level]}</b><small>ultime 3 pagelle ${fmt(f.recent, 2)} · prima ${fmt(f.base, 2)}</small></span></div>` : ""; })()}
        ${p.bio ? `<p class="notes">${esc(p.bio)}</p>` : ""}
        <div class="pactions">
          ${myPlayerId() === id ? `<a class="btn primary small" href="#/player/${id}/edit">✏️ Modifica la mia carta</a>` : ""}
          ${!myPlayerId() && !isClaimed(id) ? `<button type="button" class="btn ghost small" id="claim-card" data-pid="${id}">È la mia carta</button>` : ""}
          ${db.admin ? `<a class="btn ghost small" href="#/admin/player/${id}">Modifica scheda (admin)</a>` : ""}
        </div>
      </div>
    </div>
    <div class="stat-grid">
      <div class="hl"><b>${fmt(st.avg, 2)}</b><small>Media voto</small></div>
      <div><b>${fmt(st.best, 2)}</b><small>Miglior voto</small></div>
      <div><b>${st.played}</b><small>Presenze</small></div>
      <div><b>${st.goals}</b><small>Gol</small></div>
      <div><b>${st.played ? fmt(st.goals / st.played, 1) : "–"}</b><small>Gol a partita</small></div>
      <div><b>${st.ownGoals}</b><small>Autogol</small></div>
      <div><b>${st.wins}-${st.draws}-${st.losses}</b><small>V-N-P</small></div>
      <div><b>${st.mvp}</b><small>MVP</small></div>
    </div>
    ${bars.length ? `<h2>Andamento voti</h2><div class="bars">${bars.map((r) =>
      `<a href="#/match/${r.matchId}" class="bar ${cardTier(r.avg)}" style="height:${Math.max(8, ((r.avg - 4) / 6) * 100)}%"><span>${fmt(r.avg)}</span></a>`).join("")}</div>` : ""}
    <h2>Partite</h2>
    ${history.map((m) => {
      const t = teamOf(m, id), s = score(m), stx = statOf(m, id);
      const vs = votingState(m);
      const r = vs.resultsVisible ? matchResults(m).find((x) => x.pid === id) : null;
      const res = s[t] > s[1 - t] ? "V" : s[t] < s[1 - t] ? "P" : "N";
      return `<a class="hist" href="#/match/${m.id}"><span class="res ${res}">${res}</span>
        <span>${fmtDate(m.date)}<br><small class="muted">${s[t]}-${s[1 - t]} con ${esc(m.teams[t].name)}${stx.goals ? " · ⚽ " + stx.goals : ""}${stx.ownGoals ? " · 🔴 " + stx.ownGoals : ""}</small></span>
        <span class="rate ${cardTier(r?.avg)}">${r?.avg != null ? fmt(r.avg, 2) : "…"}</span></a>`;
    }).join("") || `<div class="muted">Nessuna partita.</div>`}
  `, "players");
}

// --------------------------------------------------------------- CLASSIFICA
let rankBy = "avg";
// Classifiche: tutte calcolate in automatico dalle partite (risultato, gol, pagelle).
const pct = (a, b) => (b ? Math.round((a / b) * 100) + "%" : "–");
const col = (label, key) => [label, (s) => s[key]];
const PG = col("PG", "played"), V = col("V", "wins"), N = col("N", "draws"), Ps = col("P", "losses");
const GOL = col("Gol", "goals"), MVP = col("MVP", "mvp"), AUT = col("Aut", "ownGoals"), PV = ["%V", (s) => pct(s.wins, s.played)];
const RANKS = {
  avg: { label: "Media", short: "Media", main: (s) => s.avg, show: (s) => fmt(s.avg, 2), cols: [PG, GOL, V, MVP], need: (s) => s.avg != null,
    note: "La media di ogni partita esclude il voto più alto e il più basso. La media generale è la media delle partite con le pagelle uscite." },
  wins: { label: "Vittorie", short: "V", main: (s) => s.wins, cols: [PG, N, Ps, PV] },
  winrate: { label: "% Vittorie", short: "%V", main: (s) => s.wins / s.played, show: (s) => pct(s.wins, s.played), cols: [PG, V, N, Ps],
    need: (s) => s.played >= 3, note: "Solo chi ha almeno 3 presenze." },
  losses: { label: "Sconfitte", short: "P", main: (s) => s.losses, cols: [PG, V, N, ["%P", (s) => pct(s.losses, s.played)]] },
  draws: { label: "Pareggi", short: "N", main: (s) => s.draws, cols: [PG, V, Ps, PV] },
  streak: { label: "Serie vittorie", short: "Serie", main: (s) => s.bestStreak, cols: [col("Ora", "curStreak"), PG, V, PV],
    note: "Serie = più vittorie di fila. «Ora» è la serie ancora in corso." },
  goals: { label: "Gol", short: "Gol", main: (s) => s.goals, cols: [PG, ["G/P", (s) => (s.played ? fmt(s.goals / s.played, 1) : "–")], AUT, MVP] },
  mvp: { label: "MVP", short: "MVP", main: (s) => s.mvp, cols: [PG, ["Med", (s) => fmt(s.avg, 1)], GOL, V] },
  played: { label: "Presenze", short: "PG", main: (s) => s.played, cols: [V, N, Ps, GOL] },
  ownGoals: { label: "Autogol", short: "Aut", main: (s) => s.ownGoals, cols: [PG, GOL, V, Ps] },
};
function viewRanking() {
  const R = RANKS[rankBy] || RANKS.avg;
  const rows = db.players.map((p) => ({ p, st: playerStats(p.id) })).filter((r) => r.st.played && (!R.need || R.need(r.st)));
  rows.forEach((r) => { r.v = R.main(r.st) ?? -1; });
  rows.sort((a, b) => b.v - a.v || (b.st.avg ?? 0) - (a.st.avg ?? 0) || byName(a.p, b.p));
  const pos = (r) => 1 + rows.filter((x) => x.v > r.v).length; // a pari merito stessa posizione
  const opt = (k) => `<button class="seg ${rankBy === k ? "on" : ""}" data-rank="${k}">${RANKS[k].label}</button>`;
  const main = (r) => rankBy === "avg"
    ? `<b class="rate ${cardTier(r.st.avg)}">${fmt(r.st.avg, 2)}</b>`
    : `<b class="mainv">${R.show ? R.show(r.st) : R.main(r.st)}</b>`;
  return layout(`
    <h1>Classifica</h1>
    <div class="segmented wrap">${Object.keys(RANKS).map(opt).join("")}</div>
    <div class="ltable">
      <div class="lrow lhead"><span>#</span><span>Giocatore</span><span>${R.short}</span>${R.cols.map(([l]) => `<span>${l}</span>`).join("")}</div>
      ${rows.map((r) => `<a class="lrow" href="#/player/${r.p.id}"><span class="pos">${pos(r)}</span><span class="tp">${avatar(r.p, "#163326", "sm")}<span>${esc(dn(r.p))}</span></span>
        <span>${main(r)}</span>${R.cols.map(([, f]) => `<span>${f(r.st)}</span>`).join("")}</a>`).join("")}
    </div>
    ${rows.length ? "" : `<div class="empty">Ancora nessun dato.</div>`}
    <p class="muted small">Si aggiorna da sola dopo ogni partita. ${R.note || ""}</p>
  `, "ranking");
}

// --------------------------------------------------------------- NEW SISAL BAR
function barHeader(sub) {
  const me = myPlayerId(), w = playerById(me) ? wallet(me) : null;
  const tab = (h, l, k) => `<a href="#/bar${h}" class="seg ${sub === k ? "on" : ""}">${l}</a>`;
  return `<section class="sisal">
      <div class="sisal-sign">NEW SISAL BAR</div>
      <div class="sisal-sub">Scommesse sul calcetto, solo per ridere: si gioca in 67 coins</div>
      ${w ? `<div class="wallet">${coin(30)}<div><b>${fmtC(w.balance)}</b><small>67 coins${w.pending ? ` · ${fmtC(w.pending)} in gioco` : ""}</small></div></div>` : ""}
    </section>
    ${db.betsError ? `<div class="note-ok">Per giocare l'admin deve pubblicare le nuove regole del database (vedi README).</div>` : ""}
    <div class="segmented">${tab("", "Quote", "odds")}${tab("/mine", "Le mie giocate", "mine")}${tab("/ranking", "Classifica", "ranking")}</div>`;
}
function barWho() {
  const free = db.players.filter((p) => !isClaimed(p.id)).sort(byName);
  return `<section class="card who-bar"><h2>Chi sei?</h2>
    <p class="muted small">Si scommette col proprio giocatore. Scegli il tuo nome: il telefono resta legato a te, lo stesso che usi per votare.</p>
    <div class="who-grid compact">${free.map((p) => `<button class="who" data-claimbar="${p.id}">${avatar(p, "#163326")}<span>${esc(dn(p))}</span></button>`).join("")}</div></section>`;
}
const pctOf = (p) => (p < 0.01 ? "<1%" : p > 0.99 ? ">99%" : Math.round(p * 100) + "%");
let barSel = {}; // partita -> giocatore aperto in "over/under gol marcatore"
// Multipla in costruzione: resta su questo telefono finché non la giochi.
const MULTI_KEY = "nm-multi";
const multiLegs = () => { try { return JSON.parse(localStorage.getItem(MULTI_KEY) || "[]").filter((l) => l && l.matchId && l.market && l.pick); } catch { return []; } };
const setMulti = (legs) => localStorage.setItem(MULTI_KEY, JSON.stringify(legs));
const inMulti = (mid, market, pick) => multiLegs().some((l) => l.matchId === mid && l.market === market && l.pick === pick);
function addToMulti(leg) {
  const legs = multiLegs(), slot = legSlot(leg);
  const same = legs.find((l) => legSlot(l) === slot);
  if (!same && legs.length >= MULTI_MAX_LEGS) return toast(`Massimo ${MULTI_MAX_LEGS} giocate in una multipla`, "err");
  setMulti([...legs.filter((l) => legSlot(l) !== slot), leg]);
  toast(same ? "Sostituita nella multipla" : `Aggiunta alla multipla (${legs.length + (same ? 0 : 1)})`);
}
function multiBar() {
  // via le giocate di partite già iniziate o cancellate
  const legs = multiLegs().filter((l) => { const m = db.matches.find((x) => x.id === l.matchId); return m && bettingOpen(m); });
  if (legs.length !== multiLegs().length) setMulti(legs);
  if (!legs.length) return "";
  const q = multiQuote(legs);
  return `<button class="multi-bar" data-multiopen><span class="mb-ic">🧾</span><span><b>Multipla · ${legs.length} ${legs.length === 1 ? "giocata" : "giocate"}</b>
    <small>${legs.length < 2 ? "Aggiungine almeno un'altra" : q.ok ? `Quota ${fmt(q.odds, 2)}` : esc(q.reason)}</small></span><span class="mb-go">Apri ›</span></button>`;
}
const ln = (x) => String(x).replace(".", ",");
function betCard(m) {
  const o = oddsFor(m), { start } = matchTimes(m), me = myPlayerId();
  const head = `<div class="bc-head"><div><b>${dot(m.teams[0].color)}${esc(m.teams[0].name)} – ${dot(m.teams[1].color)}${esc(m.teams[1].name)}</b>
      <small>${fmtDate(m.date)} · ${esc(m.time)}${m.place ? " · " + esc(m.place) : ""} · <span class="nw">chiude ${countdown(start)}</span></small></div>
      <a href="#/match/${m.id}" class="small">Squadre →</a></div>`;
  if (!o) return `<section class="betcard">${head}<p class="muted small">Le quote escono appena l'admin fa le squadre.</p></section>`;
  const odd = (market, pick, label, x = o.markets[market][pick]) =>
    `<button class="odd ${inMulti(m.id, market, pick) ? "inmulti" : ""}" data-bet="${m.id}|${market}|${pick}"><small>${label}</small><b>${fmt(x.o, 2)}</b><em>${pctOf(x.p)}</em></button>`;
  const row = (market, picks, names = {}) => `<div class="odds-row n${picks.length}">${picks.map((k) => odd(market, k, names[k] || k)).join("")}</div>`;
  const ouRow = (L) => `<div class="ou-row"><span>${ln(L)}</span>${odd("ou", "O" + L, "Over")}${odd("ou", "U" + L, "Under")}</div>`;
  // le 5 linee più equilibrate in vista, le altre dentro "tutte le linee"
  const near = [...LINES_TOT].sort((a, b) => Math.abs(o.markets.ou["O" + a].p - .5) - Math.abs(o.markets.ou["O" + b].p - .5)).slice(0, 5).sort((a, b) => a - b);
  const rest = LINES_TOT.filter((L) => !near.includes(L));
  const sel = o.players.find((x) => x.pid === barSel[m.id]);
  const plOdd = (x, k, label) => `<button class="odd ${inMulti(m.id, "pou", x.pid + ":" + k) ? "inmulti" : ""}" data-bet="${m.id}|pou|${x.pid}:${k}"><small>${label}</small><b>${fmt(x.lines[k].o, 2)}</b><em>${pctOf(x.lines[k].p)}</em></button>`;
  const involved = me && isInvolved(m, me);
  return `<section class="betcard">${head}
    ${involved ? `<div class="half-note"><b>½</b><span>Giochi questa partita: per evitare conflitti di interesse le tue vincite qui sono <b>dimezzate</b>.</span></div>` : ""}
    <div class="mk">Esito finale <span>1 = ${esc(m.teams[0].name)} · X = pareggio · 2 = ${esc(m.teams[1].name)}</span></div>${row("1x2", ["1", "X", "2"])}
    <div class="mk">Doppia chance</div>${row("dc", ["1X", "X2", "12"])}
    <div class="mk">Gol / No gol <span>gol = segnano entrambe le squadre</span></div>${row("gg", ["GG", "NG"], { GG: "Gol", NG: "No gol" })}
    <div class="mk">Over / Under gol partita <span>gol totali, autogol compresi · attesi ${fmt(o.total, 1)}</span></div>
    <div class="ou">${near.map(ouRow).join("")}</div>
    <details class="ou-more"><summary>Tutte le linee (da 6,5 a 20,5)</summary><div class="ou">${rest.map(ouRow).join("")}</div></details>
    <div class="mk">Ci sarà un autogol?</div>${row("og", ["SI", "NO"], { SI: "Sì", NO: "No" })}
    <div class="mk">Over / Under gol marcatore <span>scegli un giocatore (gli autogol non valgono)</span></div>
    <div class="pl-pick">${[...o.players].sort((a, b) => a.team - b.team || b.mu - a.mu).map((x) => { const p = playerById(x.pid); return `<button class="pchip ${sel?.pid === x.pid ? "on" : ""}" data-pousel="${m.id}|${x.pid}">${avatar(p, m.teams[x.team].color, "sm")}<span>${esc(dn(p))}</span><em>${fmt(x.mu, 1)}</em></button>`; }).join("")}</div>
    ${sel ? `<div class="pl-lines"><div class="pl-title">${avatar(playerById(sel.pid), m.teams[sel.team].color, "sm")}<b>${esc(dn(playerById(sel.pid)))}</b><small>${fmt(sel.mu, 1)} gol attesi</small></div>
      ${LINES_PL.map((L) => `<div class="ou-row"><span>${ln(L)}</span>${plOdd(sel, "O" + L, "Over")}${plOdd(sel, "U" + L, "Under")}</div>`).join("")}</div>`
      : `<p class="muted small center">Tocca un giocatore per vedere le quote dei suoi gol.</p>`}
    <div class="muted small xg">Gol attesi: ${esc(m.teams[0].name)} ${fmt(o.goals[0], 1)} · ${esc(m.teams[1].name)} ${fmt(o.goals[1], 1)}</div>
  </section>`;
}
function viewBar() {
  const me = myPlayerId();
  const all = sortedMatches();
  const ups = all.filter((m) => phase(m) === "upcoming").reverse();
  const live = all.filter((m) => phase(m) === "live");
  return layout(`${barHeader("odds")}
    ${playerById(me) ? "" : barWho()}
    ${live.map((m) => `<div class="note-ok">⚽ ${esc(m.teams[0].name)} – ${esc(m.teams[1].name)} è in corso: scommesse chiuse.</div>`).join("")}
    ${ups.map(betCard).join("") || `<div class="empty">Nessuna partita in programma.<br><small>Quando l'admin inserisce la prossima con le squadre, qui escono le quote.</small></div>`}
    ${playerById(me) ? multiBar() : ""}
    <p class="muted small">Le quote si calcolano da sole dallo storico: gol e vittorie di ogni giocatore e quanti gol si fanno di solito nelle nostre partite. Si gioca fino al fischio d'inizio, minimo 1 coin. Chi gioca la partita vince la metà. Le vincite arrivano appena escono le pagelle (o l'admin chiude la partita).</p>
  `, "bar");
}
const OUT = { pending: "In gioco", won: "Vinta", lost: "Persa", void: "Rimborsata" };
const LEG_IC = { pending: "⏳", won: "✓", lost: "✗", void: "↺" };
const multiLegsList = (b) => `<ul class="mlist-legs">${(b.legs || []).map((l) => { const m = db.matches.find((x) => x.id === l.matchId), o = legOutcome(l);
  return `<li class="${o}"><i>${LEG_IC[o]}</i>${esc(pickLabel(m, l.market, l.pick))} <em>${fmt(l.odds, 2)}</em></li>`; }).join("")}</ul>`;
function viewBarMine() {
  const me = myPlayerId();
  if (!playerById(me)) return layout(`${barHeader("mine")}${barWho()}`, "bar");
  const w = wallet(me);
  return layout(`${barHeader("mine")}
    <div class="stat-grid">
      <div class="hl"><b>${fmtC(w.balance)}</b><small>Saldo</small></div>
      <div><b>${w.count}</b><small>Giocate</small></div>
      <div><b>+${fmtC(w.won)}</b><small>Vinti</small></div>
      <div><b>−${fmtC(w.lost)}</b><small>Persi</small></div>
    </div>
    <h2>Le mie giocate</h2>
    <div class="slips">${w.bets.map((b) => { const m = db.matches.find((x) => x.id === b.matchId); return `
      <div class="slip-row ${b.outcome}">
        <div><b>${esc(pickLabel(m, b.market, b.pick))}</b>${b.market === "multi" ? multiLegsList(b) : `<small>${m ? `${esc(m.teams[0].name)} – ${esc(m.teams[1].name)} · ${fmtDate(m.date)}` : "Partita eliminata"}</small>`}</div>
        <div class="r"><span class="tag ${b.outcome}">${b.half ? "½ " : ""}${OUT[b.outcome]}</span><small>${b.stake} × ${fmt(b.effOdds, 2)}${b.outcome === "won" ? ` = <b>${fmtC(b.gross)}</b>` : b.outcome === "pending" ? ` → ${fmtC(b.gross)}` : ""}</small></div>
      </div>`; }).join("") || `<div class="empty">Nessuna giocata. Vai su <a href="#/bar">Quote</a> e tenta la fortuna.</div>`}</div>
    <p class="muted small">Si parte con ${fmtC(w.start)} 67 coins. Si può giocare anche sotto zero, fino a ${FLOOR}; se le giocate perse ti portano lì si riparte da ${RESET}.${w.resets ? ` Ti è già successo ${w.resets === 1 ? "una volta" : w.resets + " volte"}.` : ""} ½ = giocata su una partita in cui giochi: vincita dimezzata.</p>
  `, "bar");
}
let barRankBy = "balance";
const BAR_RANKS = {
  balance: { label: "Saldo", v: (w) => w.balance, show: (w) => fmtC(w.balance) },
  won: { label: "Più vinto", v: (w) => w.won, show: (w) => "+" + fmtC(w.won) },
  lost: { label: "Più perso", v: (w) => w.lost, show: (w) => "−" + fmtC(w.lost) },
  count: { label: "Più giocate", v: (w) => w.count, show: (w) => w.count },
  acc: { label: "% prese", v: (w) => (w.settled ? w.nWon / w.settled : -1), show: (w) => pct(w.nWon, w.settled), need: (w) => w.settled >= 3 },
  best: { label: "Colpo grosso", v: (w) => w.best, show: (w) => "+" + fmtC(w.best) },
};
function viewBarRanking() {
  const R = BAR_RANKS[barRankBy];
  const rows = db.players.map((p) => ({ p, w: wallet(p.id) }))
    .filter((r) => (r.w.count || isClaimed(r.p.id)) && (!R.need || R.need(r.w)));
  rows.forEach((r) => { r.v = R.v(r.w); });
  rows.sort((a, b) => b.v - a.v || b.w.balance - a.w.balance || byName(a.p, b.p));
  const pos = (r) => 1 + rows.filter((x) => x.v > r.v).length;
  return layout(`${barHeader("ranking")}
    <div class="segmented wrap">${Object.entries(BAR_RANKS).map(([k, x]) => `<button class="seg ${barRankBy === k ? "on" : ""}" data-barrank="${k}">${x.label}</button>`).join("")}</div>
    <div class="ltable barrank">
      <div class="lrow lhead"><span>#</span><span>Giocatore</span><span>${R.label.replace("Più ", "")}</span><span title="Giocate">G</span><span title="Giocate prese">✓</span><span>Vinti</span><span>Persi</span></div>
      ${rows.map((r) => `<a class="lrow" href="#/player/${r.p.id}"><span class="pos">${pos(r)}</span><span class="tp">${avatar(r.p, "#163326", "sm")}<span>${esc(dn(r.p))}</span></span>
        <span><b class="mainv coinv">${R.show(r.w)}</b></span><span>${r.w.count}</span><span>${r.w.nWon}</span><span>${fmtC(r.w.won)}</span><span>${fmtC(r.w.lost)}</span></a>`).join("")}
    </div>
    ${rows.length ? "" : `<div class="empty">Ancora nessuno ha giocato.</div>`}
    <p class="muted small">G = giocate, ✓ = giocate prese. Vinti = guadagno netto delle giocate vinte. Persi = coins delle giocate perse. ${R.need ? "Solo chi ha almeno 3 giocate concluse." : ""}</p>
  `, "bar");
}
function openBetSlip(m, market, pick) {
  const me = myPlayerId();
  if (!m) return;
  if (!playerById(me)) { toast("Prima dimmi chi sei", "warn"); document.querySelector(".who-bar")?.scrollIntoView({ behavior: "smooth" }); return; }
  const odds = currentOdds(m, market, pick);
  if (!odds || !bettingOpen(m)) return toast("Scommesse chiuse per questa partita", "err");
  const eff = effectiveOdds(m, me, odds), half = eff !== odds;
  const w0 = wallet(me), max = maxStake(w0.balance);
  if (max < 1) return toast(`Sei a ${fmtC(w0.balance)}: aspetta che si chiudano le tue giocate in corso`, "warn");
  const bg = document.createElement("div");
  bg.className = "sheet-bg";
  bg.innerHTML = `<div class="sheet slip">
      <div class="grab"></div>
      <div class="slip-head"><small>${esc(m.teams[0].name)} – ${esc(m.teams[1].name)} · ${fmtDate(m.date)} ${esc(m.time)}</small><b>${esc(pickLabel(m, market, pick))}</b></div>
      <div class="slip-odds">Quota ${half ? `<s>${fmt(odds, 2)}</s> <b>${fmt(eff, 2)}</b><small class="half-why">½ giochi questa partita: vincita dimezzata</small>` : `<b>${fmt(odds, 2)}</b>`}</div>
      <label class="stake">${coin(34)}<input id="stake" type="number" inputmode="numeric" pattern="[0-9]*" min="1" max="${max}" step="1" value="1" aria-label="Coins da giocare"></label>
      <div class="quick">${[1, 5, 10, 20, 50].map((q) => `<button class="btn ghost" data-sq="${q}">${q}</button>`).join("")}</div>
      <div class="slip-win">Vincita possibile <b>${coin(18)} <span id="slip-win"></span></b></div>
      <div class="muted small center" id="slip-bal"></div>
      <button class="btn bar block big" data-play></button>
      <button class="btn ghost block" data-addmulti>＋ Aggiungi alla multipla${multiLegs().length ? ` (${multiLegs().length})` : ""}</button>
    </div>`;
  const $in = bg.querySelector("#stake"), $btn = bg.querySelector("[data-play]");
  const read = () => { const v = $in.value.trim(); return /^\d+$/.test(v) ? +v : NaN; };
  const update = () => {
    const st = read(), ok = st >= 1 && st <= max;
    bg.querySelector("#slip-win").textContent = fmtC(ok ? Math.round(st * eff * 100) / 100 : 0);
    bg.querySelector("#slip-bal").textContent = `Saldo: ${fmtC(w0.balance)} 67 coins${ok ? ` · dopo la giocata: ${fmtC(Math.round((w0.balance - st) * 100) / 100)}` : ""}`;
    bg.querySelectorAll("[data-sq]").forEach((x) => x.classList.toggle("on", +x.dataset.sq === st));
    $btn.disabled = !ok;
    $btn.textContent = ok ? `Gioca ${st} ${st === 1 ? "coin" : "coins"}` : !(st >= 1) ? "Scrivi quanti coins" : `Massimo ${max} coins`;
  };
  $in.addEventListener("input", update);
  $in.addEventListener("focus", () => $in.select());
  update();
  bg.addEventListener("click", async (e) => {
    if (e.target === bg) return bg.remove();
    const sq = e.target.closest("[data-sq]")?.dataset.sq;
    if (sq) { $in.value = Math.min(max, +sq); update(); }
    else if (e.target.closest("[data-addmulti]")) { addToMulti({ matchId: m.id, market, pick }); bg.remove(); rerender(); }
    else if (e.target.closest("[data-play]")) {
      const stake = read();
      if (!(stake >= 1 && stake <= max)) return toast(`Puoi giocare da 1 a ${max} coins`, "err");
      $btn.disabled = true;
      try {
        await addBet({ pid: me, matchId: m.id, market, pick, odds, stake, createdAt: Date.now() });
        bg.remove(); toast(`Giocata! Se vinci prendi ${fmtC(Math.round(stake * eff * 100) / 100)} 67 coins`);
      } catch (err) { $btn.disabled = false; toast(err.message, "err"); }
    }
  });
  document.body.appendChild(bg);
}

function openMultiSlip() {
  const me = myPlayerId();
  if (!playerById(me)) return toast("Prima dimmi chi sei", "warn");
  let stakeVal = "1";
  const bg = document.createElement("div");
  bg.className = "sheet-bg";
  const draw = () => {
    const legs = multiLegs();
    if (!legs.length) { bg.remove(); rerender(); return; }
    const q = multiQuote(legs);
    const involved = q.legs.some((l) => isInvolved(db.matches.find((x) => x.id === l.matchId), me));
    const eff = involved ? halfOdds(q.odds) : q.odds;
    const w0 = wallet(me), max = maxStake(w0.balance);
    bg.innerHTML = `<div class="sheet slip multi">
      <div class="grab"></div>
      <div class="slip-head"><small>Multipla · vince se escono tutte</small><b>${legs.length} ${legs.length === 1 ? "giocata" : "giocate"}</b></div>
      <div class="mlegs">${q.legs.map((l, i) => { const m = db.matches.find((x) => x.id === l.matchId); return `<div class="mleg ${l.open ? "" : "closed"}">
        <div><b>${esc(pickLabel(m, l.market, l.pick))}</b><small>${m ? `${esc(m.teams[0].name)} – ${esc(m.teams[1].name)} · ${fmtDate(m.date)}` : "Partita eliminata"}${l.open ? "" : " · chiusa"}</small></div>
        <span class="mleg-o">${l.odds ? fmt(l.odds, 2) : "–"}</span><button class="mleg-x" data-mrm="${i}" aria-label="Togli">✕</button></div>`; }).join("")}</div>
      ${q.ok ? `<div class="slip-odds">Quota multipla ${involved ? `<s>${fmt(q.odds, 2)}</s> <b>${fmt(eff, 2)}</b><small class="half-why">½ giochi una di queste partite: vincita dimezzata</small>` : `<b>${fmt(q.odds, 2)}</b>`}
        ${q.linked ? `<small class="half-why muted">Giocate della stessa partita legate tra loro: quota corretta</small>` : ""}</div>`
        : `<div class="slip-odds warn">${esc(q.reason)}</div>`}
      <label class="stake">${coin(34)}<input id="stake" type="number" inputmode="numeric" pattern="[0-9]*" min="1" max="${max}" step="1" value="${esc(stakeVal)}" aria-label="Coins da giocare"></label>
      <div class="quick">${[1, 5, 10, 20, 50].map((x) => `<button class="btn ghost" data-sq="${x}">${x}</button>`).join("")}</div>
      <div class="slip-win">Vincita possibile <b>${coin(18)} <span id="slip-win"></span></b></div>
      <div class="muted small center" id="slip-bal"></div>
      <button class="btn bar block big" data-play></button>
      <button class="btn ghost danger block" data-mclear>Svuota multipla</button>
    </div>`;
    const $in = bg.querySelector("#stake"), $btn = bg.querySelector("[data-play]");
    const read = () => { const v = $in.value.trim(); return /^\d+$/.test(v) ? +v : NaN; };
    const update = () => {
      stakeVal = $in.value;
      const st = read(), ok = q.ok && st >= 1 && st <= max;
      bg.querySelector("#slip-win").textContent = fmtC(ok ? Math.round(st * eff * 100) / 100 : 0);
      bg.querySelector("#slip-bal").textContent = `Saldo: ${fmtC(w0.balance)} 67 coins${ok ? ` · dopo la giocata: ${fmtC(Math.round((w0.balance - st) * 100) / 100)}` : ""}`;
      bg.querySelectorAll("[data-sq]").forEach((x) => x.classList.toggle("on", +x.dataset.sq === st));
      $btn.disabled = !ok;
      $btn.textContent = !q.ok ? "Multipla non valida" : max < 1 ? "Aspetta che si chiudano le giocate in corso" : ok ? `Gioca la multipla · ${st} ${st === 1 ? "coin" : "coins"}` : !(st >= 1) ? "Scrivi quanti coins" : `Massimo ${max} coins`;
    };
    $in.addEventListener("input", update);
    $in.addEventListener("focus", () => $in.select());
    update();
    bg._q = q; bg._read = read; bg._max = max; bg._eff = eff;
  };
  draw();
  bg.addEventListener("click", async (e) => {
    if (e.target === bg) { bg.remove(); return rerender(); }
    const rm = e.target.closest("[data-mrm]")?.dataset.mrm;
    const sq = e.target.closest("[data-sq]")?.dataset.sq;
    if (rm != null) { const legs = multiLegs(); legs.splice(+rm, 1); setMulti(legs); draw(); }
    else if (sq) { stakeVal = String(Math.max(1, Math.min(bg._max, +sq))); draw(); }
    else if (e.target.closest("[data-mclear]")) { setMulti([]); bg.remove(); rerender(); toast("Multipla svuotata"); }
    else if (e.target.closest("[data-play]")) {
      const q = bg._q, stake = bg._read();
      if (!q.ok || !(stake >= 1 && stake <= bg._max)) return;
      const btn = e.target.closest("[data-play]"); btn.disabled = true;
      try {
        const legs = q.legs.map(({ matchId, market, pick, odds }) => ({ matchId, market, pick, odds }));
        await addBet({ pid: me, matchId: multiMatchId(legs), market: "multi", pick: String(legs.length), odds: q.odds, stake, legs, createdAt: Date.now() });
        setMulti([]); bg.remove(); rerender();
        toast(`Multipla giocata! Se escono tutte prendi ${fmtC(Math.round(stake * bg._eff * 100) / 100)} 67 coins`);
      } catch (err) { btn.disabled = false; toast(err.message, "err"); }
    }
  });
  document.body.appendChild(bg);
}

// --------------------------------------------------------------- ADMIN
let storico = null;
async function loadStorico() {
  if (storico) return storico;
  storico = await fetch("data/storico.json", { cache: "no-store" }).then((r) => r.json()).catch(() => null);
  return storico;
}

function importBlock() {
  if (!storico) { loadStorico().then((s) => s && current === "admin" && render()); return ""; }
  const missing = storico.matches.filter((m) => !db.matches.some((x) => x.id === m.id));
  const newPlayers = storico.players.filter((p) => !p.existing && !playerById(p.id));
  const renames = storico.players.filter((p) => p.existing && playerById(p.id) && playerById(p.id).nickname !== p.nickname);
  if (!missing.length && !newPlayers.length && !renames.length) return "";
  return `<section class="card import">
    <h2>Importa lo storico dall'Excel</h2>
    <p class="small">${missing.length} partite, dal ${fmtDate(storico.matches[0].date)} al ${fmtDate(storico.matches.at(-1).date)}, con medie, gol, autogol e MVP. Le partite e i voti già presenti non vengono toccati: la partita del 3 dicembre c'è già, quindi la salto.</p>
    <details><summary>Chi è chi (controlla prima di importare)</summary>
      <ul class="small">${storico.players.filter((p) => p.existing).map((p) => `<li><b>${esc(p.excel)}</b> → ${esc(playerById(p.id)?.name || "?")}</li>`).join("")}</ul>
      <p class="small">Giocatori nuovi: ${storico.players.filter((p) => !p.existing).map((p) => esc(p.excel)).join(", ")}</p>
    </details>
    <button class="btn primary" id="do-import">Importa ${missing.length} partite</button>
  </section>`;
}

async function doImport() {
  const s = await loadStorico();
  for (const p of s.players) {
    const { existing, excel, ...data } = p;
    const cur = playerById(p.id);
    if (existing) { if (cur && cur.nickname !== p.nickname) await savePlayer({ ...cur, nickname: p.nickname }); }
    else if (!cur) await savePlayer(data);
  }
  let n = 0;
  for (const m of s.matches) if (!db.matches.some((x) => x.id === m.id)) { await saveMatch({ ...m, createdAt: Date.now() }); n++; }
  toast(`Importate ${n} partite`);
  render();
}

function viewAdmin() {
  if (!db.admin) {
    return layout(`
      <a href="#/" class="back">← Partite</a>
      <h1>Area admin</h1>
      <form id="login" class="form card">
        <label>Username<input name="u" autocomplete="username" autocapitalize="off" required></label>
        <label>Password<input name="p" type="password" autocomplete="current-password" required></label>
        <button class="btn primary block">Entra</button>
        <p class="muted small">L'accesso vale solo su questo dispositivo. Si entra sempre dallo scudo in alto a destra.${db.mode === "demo" ? ` Demo: <b>${esc(CONFIG.demoAdmin.username)}</b> / <b>${esc(CONFIG.demoAdmin.password)}</b>` : ""}</p>
      </form>`, "admin");
  }
  return layout(`
    <h1>Area admin</h1>
    <div class="row-btns">
      <a class="btn primary" href="#/admin/match/new">+ Nuova partita</a>
      <a class="btn" href="#/admin/player/new">+ Nuovo giocatore</a>
    </div>
    ${importBlock()}
    <h2>Partite</h2>
    ${sortedMatches().map((m) => { const s = score(m), vs = votingState(m); return `<a class="list-row" href="#/admin/match/${m.id}">
      <span>${fmtDate(m.date)} · ${esc(m.teams[0].name)} ${s[0]}-${s[1]} ${esc(m.teams[1].name)}</span>
      <span class="muted small">${m.imported ? "storico" : `${vs.voted.size}/${vs.parts.length} voti${m.status === "closed" ? " · chiusa" : ""}`}</span></a>`; }).join("") || `<p class="muted">Nessuna partita.</p>`}
    <h2>Backup</h2>
    <div class="card">
      <p class="small">Scarica tutti i dati in un file Excel: il primo foglio ha lo stesso formato dello storico (una riga per giocatore e partita), poi partite, giocatori, voti, scommesse e una copia completa del database per poterlo rimettere com'era.</p>
      <button class="btn primary" id="backup-xlsx">⬇ Scarica backup Excel</button>
    </div>
    <h2>Schermata iniziale</h2>
    <div class="card">
      <div class="segmented">${[["anim", "Animata"], ["static", "Statica"], ["off", "Nessuna"]].map(([k, l]) =>
        `<button class="seg ${introMode() === k ? "on" : ""}" data-intro="${k}">${l}</button>`).join("")}</div>
      <p class="muted small">Vale per tutti. L'intro parte una volta ogni volta che si apre l'app.</p>
      <button class="btn ghost small" id="intro-preview">Guarda l'intro</button>
    </div>
    <h2>Giocatori e dispositivi</h2>
    <p class="muted small">🔒 = giocatore già legato a un dispositivo.</p>
    <div class="chips">${[...db.players].sort(byName).map((p) => `<a class="chip" href="#/admin/player/${p.id}">${isClaimed(p.id) ? "🔒 " : ""}${esc(dn(p))}</a>`).join("")}</div>
    <hr>
    <button class="btn ghost" id="logout">Esci da admin</button>
    ${db.mode === "demo" ? `<button class="btn ghost danger" id="demo-reset">Reset dati demo</button>` : ""}
  `, "admin");
}

// ---- editor partita
let mDraft = null;
function newMatch() {
  return {
    id: uid(), date: romeToday(), time: DEFAULT_TIME, duration: DEFAULT_DURATION, place: "", title: "",
    teams: [{ name: "Bianchi", color: "#ffffff", players: [] }, { name: "Neri", color: "#121212", players: [] }],
    stats: {}, score: null, extra: [], notes: "", status: "open", createdAt: Date.now(),
  };
}
function viewMatchEdit(id) {
  if (!db.admin) { setTimeout(() => go("#/admin")); return ""; }
  if (!mDraft || (id !== "new" && mDraft.id !== id) || (id === "new" && db.matches.some((m) => m.id === mDraft.id))) {
    const existing = db.matches.find((m) => m.id === id);
    mDraft = existing ? JSON.parse(JSON.stringify(existing)) : newMatch();
  }
  const m = mDraft, auto = score({ ...m, score: null }), manual = !!m.score;
  const isNew = !db.matches.some((x) => x.id === m.id);
  const players = [...db.players].sort((a, b) => {
    const ta = teamOf(m, a.id), tb = teamOf(m, b.id);
    return (ta < 0) - (tb < 0) || ta - tb || byName(a, b);
  });
  const counter = (pid, k) => `<span class="counter"><button type="button" data-cnt="${pid}|${k}|-1">−</button><b>${statOf(m, pid)[k] || 0}</b><button type="button" data-cnt="${pid}|${k}|1">+</button></span>`;
  const vs = votingState(m);
  return layout(`
    <a href="#/admin" class="back">← Admin</a>
    <h1>${isNew ? "Nuova partita" : "Modifica partita"}</h1>
    <div class="form card">
      <div class="grid2">
        <label>Data<input type="date" data-f="date" value="${esc(m.date)}"></label>
        <label>Ora (Roma)<input type="time" data-f="time" value="${esc(m.time)}"></label>
      </div>
      ${m.imported ? "" : `<label>Durata (minuti)<input type="number" min="10" max="300" step="5" data-f="duration" value="${esc(m.duration ?? DEFAULT_DURATION)}"></label>
      ${m.time ? `<p class="small muted when-info">🎰 Scommesse fino a <b>${whenLabel(matchTimes(m).start)}</b><br>🗳 Votazioni da <b>${whenLabel(matchTimes(m).end)}</b> (si aprono da sole)</p>` : `<p class="small muted">Metti l'ora: serve per aprire da sole le votazioni a fine partita.</p>`}`}
      <label>Campo<input data-f="place" value="${esc(m.place)}" placeholder="es. Skorpion"></label>
      <label>Titolo (facoltativo)<input data-f="title" value="${esc(m.title)}" placeholder="es. Derby del mercoledì"></label>
      <div class="grid2">${m.teams.map((t, i) => `
        <div><label>Squadra ${i ? "B" : "A"}<input data-team="${i}|name" value="${esc(t.name)}"></label>
        <label class="color">Colore<input type="color" data-team="${i}|color" value="${esc(t.color)}"></label></div>`).join("")}</div>
    </div>

    <h2>Formazioni, gol e autogol</h2>
    <div class="roster">
      ${players.map((p) => { const t = teamOf(m, p.id); return `
        <div class="roster-row ${t >= 0 ? "in" : ""}">
          <div class="rr-name">${avatar(p, t >= 0 ? m.teams[t].color : "#333", "sm")} ${esc(dn(p))}</div>
          <div class="seg3">
            <button type="button" class="${t < 0 ? "on" : ""}" data-assign="${p.id}|-1">—</button>
            <button type="button" class="${t === 0 ? "on" : ""}" data-assign="${p.id}|0">${esc(m.teams[0].name.slice(0, 8))}</button>
            <button type="button" class="${t === 1 ? "on" : ""}" data-assign="${p.id}|1">${esc(m.teams[1].name.slice(0, 8))}</button>
          </div>
          ${t >= 0 ? `<div class="rr-stats"><span>⚽ Gol ${counter(p.id, "goals")}</span><span>🔴 Autogol ${counter(p.id, "ownGoals")}</span></div>` : ""}
        </div>`; }).join("")}
      <div class="quick-add"><input id="qa-name" placeholder="Nuovo giocatore al volo"><button type="button" class="btn" id="qa-btn">Aggiungi</button></div>
    </div>

    <div class="form card">
      <div class="score-auto">Risultato calcolato: <b>${auto[0]} – ${auto[1]}</b> <span class="muted small">(gli autogol contano per l'altra squadra)</span></div>
      <label class="check"><input type="checkbox" id="manual-score" ${manual ? "checked" : ""}> Inserisci il risultato a mano</label>
      ${manual ? `<div class="grid2"><label>${esc(m.teams[0].name)}<input type="number" min="0" data-score="0" value="${esc(m.score[0])}"></label>
        <label>${esc(m.teams[1].name)}<input type="number" min="0" data-score="1" value="${esc(m.score[1])}"></label></div>` : ""}
      ${m.imported ? "" : `<label class="check"><input type="checkbox" id="final" ${m.final ? "checked" : ""}> <span><b>Paga subito le scommesse</b><br><small class="muted">Il New Sisal Bar paga da solo quando escono le pagelle (hanno votato tutti o la votazione è chiusa). Spunta qui per pagare prima, se gol e autogol sono già giusti.</small></span></label>`}
    </div>

    <h2>Campi personalizzati</h2>
    <div class="form card">
      ${(m.extra || []).map((x, i) => `<div class="extra-row"><input data-extra="${i}|label" value="${esc(x.label)}" placeholder="Nome campo">
        <input data-extra="${i}|value" value="${esc(x.value)}" placeholder="Valore"><button type="button" class="btn ghost" data-extra-del="${i}">✕</button></div>`).join("")}
      <button type="button" class="btn ghost small" id="extra-add">+ Aggiungi campo</button>
      <label>Note<textarea data-f="notes" rows="3">${esc(m.notes)}</textarea></label>
    </div>

    <h2>Pagelle e MVP</h2>
    <div class="form card">
      <label class="check"><input type="checkbox" id="manual-avgs" ${m.imported || m.manual ? "checked" : ""} ${m.imported ? "disabled" : ""}> Inserisco io le medie${m.imported ? " (partita dallo storico)" : ""}</label>
      ${m.imported || m.manual ? `<p class="muted small">Le medie che scrivi qui sostituiscono quelle calcolate dai voti. Lascia vuoto per usare quella calcolata.</p>
        <div class="avg-grid">${participants(m).map((pid) => {
          const calc = matchResults({ ...m, manual: false, imported: false }).find((r) => r.pid === pid)?.avg;
          return `<label>${esc(dn(playerById(pid)))}<input type="number" inputmode="decimal" min="1" max="10" step="0.01" data-avg="${pid}"
            value="${m.avgs?.[pid] ?? ""}" placeholder="${calc != null ? fmt(calc, 2).replace(",", ".") : "–"}"></label>`;
        }).join("")}</div>` : ""}
      <label>MVP<select data-f="mvp"><option value="">${m.imported ? "Nessuno" : "Automatico (media più alta)"}</option>
        ${participants(m).map((pid) => `<option value="${pid}" ${m.mvp === pid ? "selected" : ""}>${esc(dn(playerById(pid)))}</option>`).join("")}</select></label>
    </div>

    ${m.imported ? "" : `<h2>Votazione</h2>
    <div class="form card">
      <label>Stato<select data-f="status">
        <option value="open" ${m.status !== "closed" ? "selected" : ""}>Aperta (pagelle quando votano tutti)</option>
        <option value="closed" ${m.status === "closed" ? "selected" : ""}>Chiusa (mostra subito le pagelle)</option></select></label>
      ${!isNew ? `<p class="small">${vs.voted.size}/${vs.parts.length} hanno votato. Mancano: ${vs.parts.filter((p) => !vs.voted.has(p)).map((p) => esc(dn(playerById(p)))).join(", ") || "nessuno"}</p>
        <button type="button" class="btn ghost danger small" id="reset-votes">Azzera tutti i voti</button>` : ""}
    </div>`}

    <div class="sticky-actions">
      <button type="button" class="btn primary big" id="save-match">Salva partita</button>
      ${!isNew ? `<button type="button" class="btn ghost danger" id="del-match">Elimina</button>` : ""}
    </div>
  `, "admin");
}

// ---- editor giocatore
let pDraft = null;
// Campi che ognuno può cambiare sulla propria carta (gli stessi ammessi da firestore.rules).
const SELF_KEYS = ["name", "nickname", "photo", "photoAt", "role", "number", "foot", "bio"];
function viewPlayerEdit(id, self = false) {
  if (self ? myPlayerId() !== id || !playerById(id) : !db.admin) { setTimeout(() => go(self ? `#/player/${id}` : "#/admin")); return ""; }
  const key = (self ? "me:" : "") + id;
  if (!pDraft || pDraft._for !== key) {
    const ex = playerById(id);
    pDraft = ex ? { ...ex } : { id: uid(), name: "", nickname: "", role: "CEN", number: "", foot: "Destro", photo: "", bio: "" };
    pDraft._for = key;
  }
  const p = pDraft, exists = !!playerById(id);
  return layout(`
    ${self ? `<a href="#/player/${id}" class="back">← La mia carta</a>` : `<a href="#/admin" class="back">← Admin</a>`}
    <h1>${self ? "La mia carta" : exists ? "Modifica giocatore" : "Nuovo giocatore"}</h1>
    ${self ? `<p class="muted">Personalizzala come vuoi: le modifiche si vedono subito sulla figurina e nella schermata iniziale. Voti, gol e statistiche restano quelli delle partite.</p>` : ""}
    <div class="form card">
      <div class="photo-edit">${avatar(p, "#163326", "xl")}
        <div><label class="btn small">Carica foto<input type="file" accept="image/*" id="photo" hidden></label>
        ${p.photo ? `<button type="button" class="btn ghost small" id="photo-del">Rimuovi</button>` : ""}</div></div>
      <label>Nome e cognome<input data-p="name" value="${esc(p.name)}" maxlength="60" required></label>
      <label>Soprannome (è il nome mostrato nel sito)<input data-p="nickname" value="${esc(p.nickname)}" maxlength="24"></label>
      <div class="grid2">
        <label>Ruolo<select data-p="role">${Object.entries(ROLES).map(([k, v]) => `<option value="${k}" ${p.role === k ? "selected" : ""}>${v}</option>`).join("")}</select></label>
        <label>Numero<input type="number" data-p="number" value="${esc(p.number)}"></label>
      </div>
      <label>Piede<select data-p="foot">${["Destro", "Sinistro", "Ambidestro"].map((f) => `<option ${p.foot === f ? "selected" : ""}>${f}</option>`).join("")}</select></label>
      <label>Descrizione<textarea data-p="bio" rows="3" maxlength="300" placeholder="es. Non passa mai la palla">${esc(p.bio)}</textarea></label>
    </div>
    ${exists && !self ? `<div class="form card"><b>New Sisal Bar</b>
      <label>67 coins di partenza<input type="number" min="0" max="100000" id="coins-start" value="${startCoins(id)}"></label></div>` : ""}
    ${exists && !self ? `<div class="form card"><b>Dispositivo</b>
      <p class="small">${isClaimed(id) ? "🔒 Legato a un dispositivo. Sbloccalo se ha cambiato telefono o ha scelto il nome sbagliato." : "Nessun dispositivo legato: alla prossima votazione potrà scegliere il suo nome."}</p>
      ${isClaimed(id) ? `<button type="button" class="btn ghost danger small" id="release">Sblocca dispositivo</button>` : ""}</div>` : ""}
    <div class="sticky-actions">
      <button type="button" class="btn primary big" id="save-player">Salva</button>
      ${exists && !self ? `<button type="button" class="btn ghost danger" id="del-player">Elimina</button>` : ""}
    </div>
  `, self ? "players" : "admin");
}

// --------------------------------------------------------------- ROUTER
const LIVE_SKIP = new Set(["vote", "admin-edit", "self-edit"]);
let current = "";
function render() {
  const r = route();
  let html, kind = r[0] || "home";
  if (!r.length) html = viewHome();
  else if (r[0] === "matches") html = viewHome(true);
  else if (r[0] === "month") html = viewMonths();
  else if (r[0] === "match" && r[2] === "who") html = viewWho(r[1]);
  else if (r[0] === "match" && r[2] === "vote") { html = viewVote(r[1], r[3]); kind = "vote"; }
  else if (r[0] === "match") html = viewMatch(r[1]);
  else if (r[0] === "players") html = viewPlayers();
  else if (r[0] === "player" && r[2] === "edit") { html = viewPlayerEdit(r[1], true); kind = "self-edit"; }
  else if (r[0] === "player") html = viewPlayer(r[1]);
  else if (r[0] === "ranking") html = viewRanking();
  else if (r[0] === "bar" && r[1] === "mine") { html = viewBarMine(); kind = "bar"; }
  else if (r[0] === "bar" && r[1] === "ranking") { html = viewBarRanking(); kind = "bar"; }
  else if (r[0] === "bar") { html = viewBar(); kind = "bar"; }
  else if (r[0] === "admin" && r[1] === "match") { html = viewMatchEdit(r[2]); kind = "admin-edit"; }
  else if (r[0] === "admin" && r[1] === "player") { html = viewPlayerEdit(r[2]); kind = "admin-edit"; }
  else if (r[0] === "admin") html = viewAdmin();
  else html = viewHome();
  current = kind;
  $app.innerHTML = html;
}
function rerender() { const y = window.scrollY; render(); window.scrollTo(0, y); }

window.addEventListener("hashchange", () => {
  const r = route();
  if ((r[0] !== "admin" || !r[1]) && !(r[0] === "player" && r[2] === "edit")) { mDraft = null; pDraft = null; }
  render(); window.scrollTo(0, 0);
});
db.onChange(() => { if (!LIVE_SKIP.has(current) || (current === "admin-edit" && !db.admin)) rerender(); });

// --------------------------------------------------------------- EVENTI
$app.addEventListener("click", async (e) => {
  const el = e.target.closest("button");
  if (!el) return;
  const r = route();

  if (el.id === "theme-btn") { const t = cycleTheme(); toast({ system: "Tema: come il telefono", light: "Tema chiaro", dark: "Tema scuro" }[t]); return rerender(); }
  if (el.dataset.who) return chooseIdentity(r[1], el.dataset.who);
  if (el.id === "claim-card") return claimCard(el.dataset.pid);
  if (el.dataset.rank) { rankBy = el.dataset.rank; return rerender(); }
  if (el.dataset.barrank) { barRankBy = el.dataset.barrank; return rerender(); }
  if (el.dataset.claimbar) return claimCard(el.dataset.claimbar, "#/bar");
  if (el.hasAttribute("data-multiopen")) return openMultiSlip();
  if (el.dataset.pousel) { const [mid, pid] = el.dataset.pousel.split("|"); barSel[mid] = barSel[mid] === pid ? null : pid; return rerender(); }
  if (el.dataset.bet) {
    const [mid, market, pick] = el.dataset.bet.split("|");
    return openBetSlip(db.matches.find((x) => x.id === mid), market, pick);
  }

  if (r[0] === "match" && r[2] === "vote") {
    const m = db.matches.find((x) => x.id === r[1]);
    if (el.classList.contains("token")) return openVoteSheet(m, el.dataset.pid, rerender);
    if (el.id === "send-vote") return submitVote(m, r[3]);
  }

  if (el.dataset.intro) {
    setIntroModeLocal(el.dataset.intro);
    try { await saveSettings({ intro: el.dataset.intro }); toast("Intro aggiornata"); } catch (err) { toast("Errore: " + err.message, "err"); }
    return rerender();
  }
  if (el.id === "intro-preview") return runIntro(introMode() === "off" ? "anim" : introMode());
  if (el.id === "backup-xlsx") { try { downloadBackup(); toast("Backup scaricato"); } catch (err) { console.error(err); toast("Backup non riuscito: " + err.message, "err"); } return; }
  if (el.id === "logout") { await logout(); toast("Sei uscito da admin"); return go("#/"); }
  if (el.id === "do-import") {
    el.disabled = true; el.textContent = "Importo…";
    try { await doImport(); } catch (err) { toast("Errore: " + err.message, "err"); el.disabled = false; }
    return;
  }
  if (el.id === "demo-reset" && await confirmBox("Cancellare tutti i dati demo?")) {
    localStorage.removeItem("calcetto-demo-v1"); localStorage.removeItem("calcetto-me"); location.reload();
  }

  if (mDraft && r[1] === "match") {
    const m = mDraft;
    if (el.dataset.assign) {
      const [pid, t] = el.dataset.assign.split("|");
      m.teams.forEach((team) => { team.players = team.players.filter((x) => x !== pid); });
      if (+t >= 0) m.teams[+t].players.push(pid);
      return rerender();
    }
    if (el.dataset.cnt) {
      const [pid, k, d] = el.dataset.cnt.split("|");
      const st = statOf(m, pid);
      st[k] = Math.max(0, (+st[k] || 0) + +d);
      m.stats[pid] = st;
      return rerender();
    }
    if (el.id === "qa-btn") {
      const name = document.getElementById("qa-name").value.trim();
      if (!name) return;
      await savePlayer({ id: uid(), name, nickname: "", role: "CEN", number: "", foot: "Destro", photo: "", bio: "" });
      return rerender();
    }
    if (el.id === "extra-add") { m.extra = [...(m.extra || []), { label: "", value: "" }]; return rerender(); }
    if (el.dataset.extraDel != null) { m.extra.splice(+el.dataset.extraDel, 1); return rerender(); }
    if (el.id === "reset-votes" && await confirmBox("Cancellare tutti i voti di questa partita?")) {
      await deleteVotes(m.id); toast("Voti azzerati"); return rerender();
    }
    if (el.id === "del-match" && await confirmBox("Eliminare la partita e i suoi voti?")) {
      await deleteMatch(m.id); mDraft = null; toast("Partita eliminata"); return go("#/admin");
    }
    if (el.id === "save-match") {
      if (!m.teams[0].players.length || !m.teams[1].players.length) return toast("Metti almeno un giocatore per squadra", "err");
      const parts = new Set(participants(m));
      Object.keys(m.stats).forEach((pid) => { if (!parts.has(pid)) delete m.stats[pid]; });
      if (!m.imported) {
        if (!m.time) m.time = DEFAULT_TIME;
        m.duration = Math.max(10, +m.duration || DEFAULT_DURATION);
        const { start, end } = matchTimes(m);
        m.startsAtMs = start; m.endsAtMs = end; // servono alle regole: scommesse prima, voti dopo
      }
      try { await saveMatch(m); toast("Partita salvata"); const id = m.id; mDraft = null; go(`#/match/${id}`); }
      catch (err) { toast("Errore: " + err.message, "err"); }
    }
  }

  if (pDraft && (r[1] === "player" || (r[0] === "player" && r[2] === "edit"))) {
    if (el.id === "photo-del") { pDraft.photo = ""; delete pDraft.photoAt; return rerender(); }
    if (el.id === "release" && await confirmBox("Sbloccare il dispositivo di questo giocatore? Alla prossima votazione potrà scegliere di nuovo il nome.")) {
      try { await releaseClaim(pDraft.id); toast("Dispositivo sbloccato"); } catch (err) { toast("Errore: " + err.message, "err"); }
      return rerender();
    }
    if (el.id === "del-player" && await confirmBox("Eliminare il giocatore? Resterà come \"?\" nelle partite passate.")) {
      await deletePlayer(pDraft.id); pDraft = null; return go("#/players");
    }
    if (el.id === "save-player" && r[2] === "edit") {
      if (!pDraft.name.trim()) return toast("Inserisci il nome", "err");
      const p = { ...playerById(pDraft.id) };
      SELF_KEYS.forEach((k) => { if (k in pDraft) p[k] = pDraft[k]; else delete p[k]; });
      try { await savePlayer(p); toast("Carta aggiornata"); pDraft = null; go(`#/player/${p.id}`); }
      catch (err) { console.error(err); toast("Non salvata: questo dispositivo deve essere legato a te. Se hai cambiato telefono chiedi all'admin.", "err"); }
      return;
    }
    if (el.id === "save-player") {
      if (!pDraft.name.trim()) return toast("Inserisci il nome", "err");
      const { _for, ...p } = pDraft;
      const cs = document.getElementById("coins-start");
      if (cs && cs.value !== "" && +cs.value !== startCoins(p.id)) {
        try { await saveSettings({ coinsStart: { ...(db.settings.app?.coinsStart || {}), [p.id]: Math.max(0, Math.round(+cs.value)) } }); }
        catch (err) { toast("Coins non salvati: " + err.message, "err"); }
      }
      try { await savePlayer(p); toast("Giocatore salvato"); pDraft = null; go(`#/player/${p.id}`); }
      catch (err) { toast("Errore: " + err.message, "err"); }
    }
  }
});

$app.addEventListener("input", (e) => {
  const t = e.target, d = t.dataset;
  if (mDraft) {
    if (d.f) mDraft[d.f] = t.value;
    if (d.team) { const [i, k] = d.team.split("|"); mDraft.teams[+i][k] = t.value; }
    if (d.extra) { const [i, k] = d.extra.split("|"); mDraft.extra[+i][k] = t.value; }
    if (d.score) mDraft.score[+d.score] = t.value === "" ? "" : +t.value;
  }
  if (pDraft && d.p) pDraft[d.p] = t.value;
});

$app.addEventListener("change", async (e) => {
  const t = e.target;
  if (t.id === "manual-avgs" && mDraft) { mDraft.manual = t.checked; if (t.checked) { mDraft.avgs = mDraft.avgs || {}; mDraft.status = "closed"; } rerender(); }
  if (t.dataset.avg && mDraft) {
    mDraft.avgs = mDraft.avgs || {};
    if (t.value === "") delete mDraft.avgs[t.dataset.avg];
    else mDraft.avgs[t.dataset.avg] = Math.min(10, Math.max(1, Math.round(parseFloat(t.value.replace(",", ".")) * 100) / 100));
  }
  if (mDraft && ["date", "time", "duration"].includes(t.dataset.f)) rerender();
  if (t.id === "final" && mDraft) mDraft.final = t.checked;
  if (t.id === "manual-score" && mDraft) { mDraft.score = t.checked ? score({ ...mDraft, score: null }) : null; rerender(); }
  if (t.id === "photo" && pDraft && t.files[0]) {
    try { pDraft.photo = await resizeImage(t.files[0]); pDraft.photoAt = Date.now(); rerender(); } catch { toast("Immagine non valida", "err"); }
  }
});

$app.addEventListener("submit", async (e) => {
  if (e.target.id !== "login") return;
  e.preventDefault();
  const f = new FormData(e.target);
  try { await login(f.get("u"), f.get("p")); toast("Benvenuto admin"); render(); }
  catch (err) { toast(err.message, "err"); }
});

// --------------------------------------------------------------- AVVIO
document.title = CONFIG.appName;
if (!sessionStorage.getItem("nm-intro-done")) {
  sessionStorage.setItem("nm-intro-done", "1");
  runIntro(introMode()).then((choice) => { if (choice === "bar") go("#/bar"); });
}
// ogni tanto ridisegna: countdown, partite che iniziano/finiscono, votazioni che si aprono
setInterval(() => {
  if (LIVE_SKIP.has(current) || document.querySelector(".sheet-bg, .modal-bg")) return;
  if (["home", "match", "bar"].includes(current)) rerender();
}, 30000);
db.onChange(() => { const m = db.settings?.app?.intro; if (m && m !== introMode()) setIntroModeLocal(m); });
initStore().then(render).catch((err) => {
  console.error(err);
  const anon = /admin-restricted-operation|operation-not-allowed/.test((err.code || "") + err.message);
  $app.innerHTML = `<div class="empty">Impossibile collegarsi al database.<br><small>${esc(err.message)}</small><br>
    ${anon ? "Attiva l'accesso <b>Anonimo</b> in Firebase → Authentication → Metodo di accesso (vedi README)." : "Controlla <code>js/config.js</code> e le regole Firestore (vedi README)."}</div>`;
});
