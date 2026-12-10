import { CONFIG } from "./config.js";
import {
  db, initStore, uid, saveSettings, savePlayer, deletePlayer, saveMatch, deleteMatch, deleteVotes, addVote, login, logout,
  myPlayerId, isClaimed, claimPlayer, releaseClaim,
} from "./store.js";
import {
  ROLES, fmt, dn, participants, teamOf, statOf, playerById, score, votingState, matchResults, sortedMatches,
  playerStats, cardTier, pirlaCheck, voteLabel, mvpOf,
} from "./stats.js";
import { runIntro, introMode, setIntroModeLocal } from "./intro.js";
import { themePref, cycleTheme, themeIcon } from "./theme.js";
import { photoOf } from "./faces.js";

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
    <nav class="tabs ${db.admin ? "four" : ""}">
      ${tab("", "◉", "Partite", "home")}
      ${tab("players", "▣", "Giocatori", "players")}
      ${tab("ranking", "▲", "Classifica", "ranking")}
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
  const vs = votingState(m);
  if (m.imported) return `<span class="tag hist">Storico</span>`;
  return vs.resultsVisible ? `<span class="tag ok">Pagelle pronte</span>` : `<span class="tag live"><i></i>Si vota · ${vs.voted.size}/${vs.parts.length}</span>`;
}

function heroMatch(m) {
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

function viewHome(all = false) {
  const list = sortedMatches();
  if (!list.length) return layout(`<div class="empty">Nessuna partita ancora.${db.admin ? ` <a href="#/admin/match/new">Creane una</a>` : ""}</div>${adminLink()}`, "home");
  const [first, ...rest] = list;
  const shown = all ? rest : rest.slice(0, CONFIG.recentMatches - 1);
  const top = db.players.map((p) => ({ p, st: playerStats(p.id) })).filter((r) => r.st.avg != null && r.st.ratings.length >= 3)
    .sort((a, b) => b.st.avg - a.st.avg).slice(0, 3);
  return layout(`
    <p class="kicker">Ultima partita</p>
    ${heroMatch(first)}
    ${top.length ? `<div class="sec-head"><h2>I migliori <small class="muted small">(min. 3 partite)</small></h2><a href="#/ranking">Classifica →</a></div>
      <div class="podium">${top.map((r, i) => `<a href="#/player/${r.p.id}" class="pod pod${i + 1}">
        <span class="pod-n">${i + 1}</span>${avatar(r.p, "#163326", "lg")}<b>${esc(dn(r.p))}</b><span class="rate ${cardTier(r.st.avg)}">${fmt(r.st.avg, 2)}</span></a>`).join("")}</div>` : ""}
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
  if (vs.resultsVisible) {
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
        <div class="hs">${s[0]}<em>:</em>${s[1]}</div>
        <div class="ht">${dot(m.teams[1].color)}<span>${esc(m.teams[1].name)}</span></div>
      </div>
      <div class="board-events"><div>${events(0)}</div><div class="r">${events(1)}</div></div>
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

async function claimCard(pid) {
  const p = playerById(pid);
  const ok = await modal(`<div class="big-emoji">📱</div><h2 class="center">Sei davvero ${esc(dn(p))}?</h2>
    <p class="center">Questo dispositivo sarà legato a <b>${esc(dn(p))}</b>: potrai personalizzare la tua carta e votare solo come ${esc(dn(p))}. Per cambiarlo servirà l'admin.</p>`,
    [{ label: "No, indietro", cls: "ghost", value: false }, { label: `Sì, sono ${dn(p)}`, cls: "primary", value: true }]);
  if (!ok) return;
  try { await claimPlayer(pid); go(`#/player/${pid}/edit`); }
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
function playerCard(p, big = false) {
  const st = playerStats(p.id);
  return `<a class="pcard ${cardTier(st.avg)} ${big ? "big" : ""}" href="#/player/${p.id}">
      <div class="pc-shine"></div>
      <div class="pc-top"><div class="pc-rate">${st.avg == null ? "–" : fmt(st.avg)}</div><div class="pc-role">${esc(p.role || "")}</div>
        ${p.number ? `<div class="pc-num">${esc(p.number)}</div>` : ""}</div>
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
    id: uid(), date: new Date().toISOString().slice(0, 10), time: "", place: "", title: "",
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
        <label>Ora<input type="time" data-f="time" value="${esc(m.time)}"></label>
      </div>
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
  else if (r[0] === "match" && r[2] === "who") html = viewWho(r[1]);
  else if (r[0] === "match" && r[2] === "vote") { html = viewVote(r[1], r[3]); kind = "vote"; }
  else if (r[0] === "match") html = viewMatch(r[1]);
  else if (r[0] === "players") html = viewPlayers();
  else if (r[0] === "player" && r[2] === "edit") { html = viewPlayerEdit(r[1], true); kind = "self-edit"; }
  else if (r[0] === "player") html = viewPlayer(r[1]);
  else if (r[0] === "ranking") html = viewRanking();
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
  runIntro(introMode());
}
db.onChange(() => { const m = db.settings?.app?.intro; if (m && m !== introMode()) setIntroModeLocal(m); });
initStore().then(render).catch((err) => {
  console.error(err);
  const anon = /admin-restricted-operation|operation-not-allowed/.test((err.code || "") + err.message);
  $app.innerHTML = `<div class="empty">Impossibile collegarsi al database.<br><small>${esc(err.message)}</small><br>
    ${anon ? "Attiva l'accesso <b>Anonimo</b> in Firebase → Authentication → Metodo di accesso (vedi README)." : "Controlla <code>js/config.js</code> e le regole Firestore (vedi README)."}</div>`;
});
