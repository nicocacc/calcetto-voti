import { CONFIG } from "./config.js";
import {
  db, initStore, uid, savePlayer, deletePlayer, saveMatch, deleteMatch, deleteVotes, addVote, login, logout,
} from "./store.js";
import {
  ROLES, fmt, participants, teamOf, statOf, playerById, score, votingState, matchResults, sortedMatches,
  playerStats, cardTier, pirlaCheck, voteLabel,
} from "./stats.js";

const $app = document.getElementById("app");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const go = (hash) => { location.hash = hash; };
const route = () => location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
const ME_KEY = "calcetto-me";

// --------------------------------------------------------------- UTILITY UI
function toast(msg, kind = "") {
  const t = document.createElement("div");
  t.className = "toast " + kind; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.classList.add("show"), 10);
  setTimeout(() => { t.classList.remove("show"); setTimeout(() => t.remove(), 300); }, 2600);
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
const confirmBox = (msg) => modal(`<p>${esc(msg)}</p>`, [{ label: "Annulla", value: false }, { label: "Conferma", cls: "danger", value: true }]);

function fmtDate(d) {
  if (!d) return "";
  return new Date(d + "T12:00").toLocaleDateString("it-IT", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}
const initials = (n) => (n || "?").split(/\s+/).map((x) => x[0]).join("").slice(0, 2).toUpperCase();
function textOn(hex) {
  const c = (hex || "#888").replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(c.substr(i, 2), 16) || 0);
  return r * 0.299 + g * 0.587 + b * 0.114 > 150 ? "#111" : "#fff";
}
function avatar(p, color = "#2e7d32", size = "") {
  const style = `background:${color};color:${textOn(color)}`;
  return p?.photo
    ? `<span class="avatar ${size}" style="${style}"><img src="${esc(p.photo)}" alt=""></span>`
    : `<span class="avatar ${size}" style="${style}">${esc(initials(p?.name))}</span>`;
}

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
  const tab = (h, label, key) => `<a href="#/${h}" class="${active === key ? "on" : ""}">${label}</a>`;
  return `
    <header class="topbar">
      <a href="#/" class="brand">⚽ ${esc(CONFIG.appName)}</a>
      ${db.admin ? `<span class="admin-pill">Admin</span>` : ""}
    </header>
    ${db.mode === "demo" ? `<div class="demo-banner">Modalità demo: i dati restano solo su questo dispositivo. Vedi README per attivare Firebase.</div>` : ""}
    <main>${content}</main>
    <nav class="tabs">
      ${tab("", "🏟️<span>Partite</span>", "home")}
      ${tab("players", "🃏<span>Giocatori</span>", "players")}
      ${tab("ranking", "🏆<span>Classifica</span>", "ranking")}
      ${tab("admin", "🔐<span>Admin</span>", "admin")}
    </nav>`;
}

// --------------------------------------------------------------- PITCH
function pitch(m, { voterId = null, ratings = null, results = null } = {}) {
  const tokens = [];
  m.teams.forEach((team, t) => {
    const byRole = { POR: [], DIF: [], CEN: [], ATT: [] };
    team.players.forEach((pid) => { const r = playerById(pid)?.role; (byRole[r] || byRole.CEN).push(pid); });
    const rows = Object.values(byRole).filter((l) => l.length);
    rows.forEach((list, ri) => {
      list.forEach((pid, i) => {
        const p = playerById(pid);
        const x = ((i + 1) / (list.length + 1)) * 100;
        const yy = rows.length === 1 ? 25 : 7 + (ri * 36) / (rows.length - 1);
        const y = t === 0 ? yy : 100 - yy;
        const self = pid === voterId;
        let badge = "";
        if (ratings && ratings[pid] != null) badge = `<b class="badge">${fmt(ratings[pid])}</b>`;
        if (results) { const r = results.find((r) => r.pid === pid); if (r?.avg != null) badge = `<b class="badge">${fmt(r.avg, 2)}</b>`; }
        if (self) badge = `<b class="badge me">TU</b>`;
        const st = statOf(m, pid);
        const icons = "⚽".repeat(Math.min(+st.goals || 0, 5)) + (st.ownGoals ? "🔴" : "");
        tokens.push(`<button class="token ${self ? "self" : ""} ${ratings && !self && ratings[pid] == null ? "todo" : ""}"
          data-pid="${pid}" style="left:${x}%;top:${y}%" ${self || !ratings ? "disabled" : ""}>
          ${avatar(p, team.color)}${badge}<span class="tname">${esc(p?.name || "?")}${icons ? `<i class="ticons">${icons}</i>` : ""}</span></button>`);
      });
    });
  });
  return `<div class="pitch">
      <div class="pline half"></div><div class="pline circle"></div>
      <div class="pline box top"></div><div class="pline box bottom"></div>
      <span class="pteam top" style="--c:${m.teams[0].color}">${esc(m.teams[0].name)}</span>
      <span class="pteam bottom" style="--c:${m.teams[1].color}">${esc(m.teams[1].name)}</span>
      ${tokens.join("")}
    </div>`;
}

// --------------------------------------------------------------- HOME
function matchCard(m) {
  const s = score(m), vs = votingState(m);
  const status = vs.resultsVisible
    ? `<span class="tag ok">Risultati pronti</span>`
    : `<span class="tag live">Votazione aperta · ${vs.voted.size}/${vs.parts.length}</span>`;
  return `<a class="match-card" href="#/match/${m.id}">
      <div class="mc-head"><span>${fmtDate(m.date)}${m.time ? " · " + esc(m.time) : ""}</span>${status}</div>
      ${m.title ? `<div class="mc-title">${esc(m.title)}</div>` : ""}
      <div class="mc-score">
        <span class="team"><i style="background:${m.teams[0].color}"></i>${esc(m.teams[0].name)}</span>
        <strong>${s[0]} – ${s[1]}</strong>
        <span class="team r">${esc(m.teams[1].name)}<i style="background:${m.teams[1].color}"></i></span>
      </div>
      ${m.place ? `<div class="muted small">📍 ${esc(m.place)}</div>` : ""}
    </a>`;
}

function viewHome(all = false) {
  const list = sortedMatches();
  const shown = all ? list : list.slice(0, CONFIG.recentMatches);
  return layout(`
    <h1>${all ? "Tutte le partite" : "Ultime partite"}</h1>
    ${shown.length ? shown.map(matchCard).join("") : `<div class="empty">Nessuna partita ancora.${db.admin ? ` <a href="#/admin/match/new">Creane una</a>` : " L'admin deve caricarne una."}</div>`}
    ${!all && list.length > shown.length ? `<a class="btn ghost block" href="#/matches">Mostra tutte (${list.length})</a>` : ""}
  `, "home");
}

// --------------------------------------------------------------- MATCH
function viewMatch(id) {
  const m = db.matches.find((x) => x.id === id);
  if (!m) return layout(`<div class="empty">Partita non trovata.</div>`);
  const s = score(m), vs = votingState(m);
  const events = participants(m)
    .map((pid) => ({ pid, t: teamOf(m, pid), st: statOf(m, pid) }))
    .filter((e) => e.st.goals || e.st.assists || e.st.ownGoals);
  const evCol = (t) => events.filter((e) => e.t === t).map((e) => {
    const p = playerById(e.pid);
    const parts = [];
    if (e.st.goals) parts.push(`⚽${e.st.goals > 1 ? "×" + e.st.goals : ""}`);
    if (e.st.assists) parts.push(`👟${e.st.assists > 1 ? "×" + e.st.assists : ""}`);
    if (e.st.ownGoals) parts.push(`🔴 autogol${e.st.ownGoals > 1 ? "×" + e.st.ownGoals : ""}`);
    return `<div>${esc(p?.name || "?")} <span class="muted">${parts.join(" ")}</span></div>`;
  }).join("") || `<div class="muted">–</div>`;

  let votingBlock;
  if (vs.resultsVisible) {
    const res = matchResults(m);
    const rated = res.filter((r) => r.avg != null);
    const mvp = rated[0], flop = rated.length > 1 ? rated[rated.length - 1] : null;
    votingBlock = `
      <h2>Pagelle finali</h2>
      ${m.status === "closed" && !vs.allVoted ? `<p class="muted small">Votazione chiusa dall'admin (${vs.voted.size}/${vs.parts.length} hanno votato).</p>` : ""}
      ${mvp ? `<div class="awards">
        <div class="award mvp">${avatar(playerById(mvp.pid), m.teams[mvp.team].color, "lg")}<div><small>MVP</small><b>${esc(playerById(mvp.pid)?.name)}</b><span>${fmt(mvp.avg, 2)}</span></div></div>
        ${flop ? `<div class="award flop">${avatar(playerById(flop.pid), m.teams[flop.team].color, "lg")}<div><small>Bidone d'oro</small><b>${esc(playerById(flop.pid)?.name)}</b><span>${fmt(flop.avg, 2)}</span></div></div>` : ""}
      </div>` : ""}
      ${pitch(m, { results: res })}
      <div class="ranking">
        ${res.map((r, i) => { const p = playerById(r.pid); return `
          <details class="rank-row">
            <summary><span class="pos">${i + 1}</span>${avatar(p, m.teams[r.team].color)}
              <a href="#/player/${r.pid}" class="rname">${esc(p?.name || "?")}</a>
              <span class="muted small">${r.votes.length} voti</span>
              <span class="rate ${cardTier(r.avg)}">${fmt(r.avg, 2)}</span></summary>
            <div class="vote-list">Voti ricevuti: ${r.votes.slice().sort((a, b) => a - b).map((v, j, a) =>
              `<span class="${a.length >= 3 && (j === 0 || j === a.length - 1) ? "cut" : ""}">${fmt(v)}</span>`).join(" ") || "nessuno"}
              ${r.votes.length >= 3 ? `<div class="muted small">Barrati: voto più alto e più basso, esclusi dalla media.</div>` : ""}</div>
          </details>`; }).join("")}
      </div>`;
  } else {
    votingBlock = `
      <h2>Votazione</h2>
      <p>${vs.voted.size} su ${vs.parts.length} hanno votato. I risultati compaiono quando votano tutti.</p>
      <div class="progress"><div style="width:${vs.parts.length ? (vs.voted.size / vs.parts.length) * 100 : 0}%"></div></div>
      <div class="chips">${vs.parts.map((pid) => `<span class="chip ${vs.voted.has(pid) ? "done" : ""}">${vs.voted.has(pid) ? "✓ " : ""}${esc(playerById(pid)?.name || "?")}</span>`).join("")}</div>
      <a class="btn primary block big" href="#/match/${m.id}/who">🗳️ Vota ora</a>
      ${pitch(m)}`;
  }

  return layout(`
    <a href="#/" class="back">← Partite</a>
    <div class="scoreboard">
      <div class="muted small">${fmtDate(m.date)}${m.time ? " · " + esc(m.time) : ""}${m.place ? " · 📍 " + esc(m.place) : ""}</div>
      ${m.title ? `<div class="mc-title">${esc(m.title)}</div>` : ""}
      <div class="sb-row">
        <div class="sb-team"><i style="background:${m.teams[0].color}"></i>${esc(m.teams[0].name)}</div>
        <div class="sb-score">${s[0]}<span>–</span>${s[1]}</div>
        <div class="sb-team"><i style="background:${m.teams[1].color}"></i>${esc(m.teams[1].name)}</div>
      </div>
      <div class="sb-events"><div>${evCol(0)}</div><div class="r">${evCol(1)}</div></div>
      ${(m.extra || []).filter((x) => x.label).length ? `<dl class="extra">${m.extra.filter((x) => x.label).map((x) => `<dt>${esc(x.label)}</dt><dd>${esc(x.value)}</dd>`).join("")}</dl>` : ""}
      ${m.notes ? `<p class="notes">${esc(m.notes)}</p>` : ""}
      ${db.admin ? `<a class="btn ghost small" href="#/admin/match/${m.id}">✏️ Modifica partita</a>` : ""}
    </div>
    ${votingBlock}
  `, "home");
}

// --------------------------------------------------------------- CHI SEI?
function viewWho(id) {
  const m = db.matches.find((x) => x.id === id);
  if (!m) return layout(`<div class="empty">Partita non trovata.</div>`);
  const vs = votingState(m);
  if (!vs.open) { setTimeout(() => go(`#/match/${id}`)); return ""; }
  const me = localStorage.getItem(ME_KEY);
  const btn = (pid) => {
    const p = playerById(pid), done = vs.voted.has(pid);
    return `<button class="who ${pid === me ? "last" : ""}" data-who="${pid}" ${done ? "disabled" : ""}>
      ${avatar(p, m.teams[teamOf(m, pid)].color, "lg")}<span>${esc(p?.name || "?")}</span>
      ${done ? `<small>ha già votato ✓</small>` : pid === me ? `<small>sei tu?</small>` : ""}</button>`;
  };
  return layout(`
    <a href="#/match/${id}" class="back">← Partita</a>
    <h1 class="center">Chi sei? 🤔</h1>
    <p class="center muted">Scegli il tuo nome. Non potrai votare te stesso.</p>
    ${m.teams.map((t) => `<h3 class="team-h"><i style="background:${t.color}"></i>${esc(t.name)}</h3>
      <div class="who-grid">${t.players.map(btn).join("")}</div>`).join("")}
  `, "home");
}

// --------------------------------------------------------------- VOTO
let voteDraft = { key: "", ratings: {} };
function viewVote(id, voterId) {
  const m = db.matches.find((x) => x.id === id);
  if (!m) return layout(`<div class="empty">Partita non trovata.</div>`);
  const vs = votingState(m);
  if (!vs.open || vs.voted.has(voterId) || teamOf(m, voterId) < 0) { setTimeout(() => go(`#/match/${id}`)); return ""; }
  const key = id + voterId;
  if (voteDraft.key !== key) voteDraft = { key, ratings: {} };
  const toRate = participants(m).filter((p) => p !== voterId);
  const done = toRate.filter((p) => voteDraft.ratings[p] != null).length;
  return layout(`
    <a href="#/match/${id}/who" class="back">← Chi sei?</a>
    <h1>Ciao ${esc(playerById(voterId)?.name)} 👋</h1>
    <p class="muted">Tocca ogni giocatore sul campo per dargli il voto.</p>
    <div class="progress"><div style="width:${(done / toRate.length) * 100}%"></div></div>
    <p class="small center">${done}/${toRate.length} votati</p>
    ${pitch(m, { voterId, ratings: voteDraft.ratings })}
    <button class="btn primary block big" id="send-vote" ${done < toRate.length ? "disabled" : ""}>Invia voti</button>
  `, "home");
}

function openVoteSheet(m, pid, onDone) {
  const p = playerById(pid);
  const { min, max, step } = CONFIG.vote;
  let v = voteDraft.ratings[pid] ?? 6;
  const bg = document.createElement("div");
  bg.className = "sheet-bg";
  bg.innerHTML = `<div class="sheet">
      <div class="sheet-head">${avatar(p, m.teams[teamOf(m, pid)].color, "lg")}<div><b>${esc(p?.name)}</b><div class="muted small">${ROLES[p?.role] || ""}</div></div></div>
      <div class="big-vote"></div>
      <div class="center muted vlabel"></div>
      <div class="slider-row"><button class="btn round" data-d="-1">−</button>
        <input type="range" min="${min}" max="${max}" step="${step}" value="${v}" id="vslider">
        <button class="btn round" data-d="1">+</button></div>
      <div class="quick">${[4, 5, 6, 7, 8, 9].map((q) => `<button class="btn ghost" data-q="${q}">${q}</button>`).join("")}</div>
      <button class="btn primary block big" data-ok>Conferma voto</button>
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
    const ok = await modal(`<div class="pirla">🤨</div><h2 class="center">Ehi, non fare il pirla!</h2>
      <ul>${reasons.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>
      <p class="muted small">Se sei serio puoi confermare, ma tutti ti guarderanno male.</p>`,
      [{ label: "Correggo 😅", cls: "primary", value: false }, { label: "Sono serio, invia", value: true }]);
    if (!ok) return;
  }
  try {
    await addVote({ matchId: m.id, voterId, ratings, createdAt: Date.now() });
    localStorage.setItem(ME_KEY, voterId);
    voteDraft = { key: "", ratings: {} };
    await modal(`<div class="pirla">✅</div><h2 class="center">Voti inviati!</h2><p class="center">Grazie. I risultati appariranno quando avranno votato tutti.</p>`, [{ label: "Ok", cls: "primary", value: true }]);
    go(`#/match/${m.id}`);
  } catch (e) { toast(e.message || "Errore nell'invio", "err"); }
}

// --------------------------------------------------------------- GIOCATORI
function playerCard(p, big = false) {
  const st = playerStats(p.id);
  return `<a class="pcard ${cardTier(st.avg)} ${big ? "big" : ""}" href="#/player/${p.id}">
      <div class="pc-top"><div class="pc-rate">${st.avg == null ? "–" : fmt(st.avg)}</div><div class="pc-role">${esc(p.role || "")}</div>
        ${p.number ? `<div class="pc-num">#${esc(p.number)}</div>` : ""}</div>
      <div class="pc-photo">${p.photo ? `<img src="${esc(p.photo)}" alt="">` : `<span>${esc(initials(p.name))}</span>`}</div>
      <div class="pc-name">${esc(p.nickname || p.name)}</div>
      <div class="pc-stats">
        <div><b>${st.played}</b><small>PG</small></div><div><b>${st.goals}</b><small>GOL</small></div>
        <div><b>${st.assists}</b><small>AST</small></div><div><b>${st.mvp}</b><small>MVP</small></div>
      </div></a>`;
}

function viewPlayers() {
  const list = [...db.players].sort((a, b) => (playerStats(b.id).avg ?? 0) - (playerStats(a.id).avg ?? 0) || a.name.localeCompare(b.name));
  return layout(`
    <h1>Giocatori</h1>
    ${db.admin ? `<a class="btn ghost small" href="#/admin/player/new">+ Nuovo giocatore</a>` : ""}
    <div class="card-grid">${list.map((p) => playerCard(p)).join("") || `<div class="empty">Nessun giocatore.</div>`}</div>
  `, "players");
}

function viewPlayer(id) {
  const p = playerById(id);
  if (!p) return layout(`<div class="empty">Giocatore non trovato.</div>`);
  const st = playerStats(id);
  const history = sortedMatches().filter((m) => teamOf(m, id) >= 0);
  const maxBars = st.ratings.slice(-10);
  return layout(`
    <a href="#/players" class="back">← Giocatori</a>
    <div class="player-hero">${playerCard(p, true)}
      <div class="pinfo">
        <h1>${esc(p.name)}</h1>
        ${p.nickname ? `<div class="muted">"${esc(p.nickname)}"</div>` : ""}
        <div>${ROLES[p.role] || ""}${p.foot ? " · Piede " + esc(p.foot.toLowerCase()) : ""}</div>
        ${p.bio ? `<p class="notes">${esc(p.bio)}</p>` : ""}
        ${db.admin ? `<a class="btn ghost small" href="#/admin/player/${id}">✏️ Modifica scheda</a>` : ""}
      </div>
    </div>
    <div class="stat-grid">
      <div><b>${fmt(st.avg, 2)}</b><small>Media voto</small></div>
      <div><b>${fmt(st.best, 2)}</b><small>Miglior voto</small></div>
      <div><b>${st.played}</b><small>Presenze</small></div>
      <div><b>${st.goals}</b><small>Gol</small></div>
      <div><b>${st.assists}</b><small>Assist</small></div>
      <div><b>${st.ownGoals}</b><small>Autogol</small></div>
      <div><b>${st.wins}-${st.draws}-${st.losses}</b><small>V-N-P</small></div>
      <div><b>${st.mvp}</b><small>MVP</small></div>
    </div>
    ${maxBars.length ? `<h2>Andamento voti</h2><div class="bars">${maxBars.map((r) =>
      `<a href="#/match/${r.matchId}" class="bar ${cardTier(r.avg)}" style="height:${r.avg * 10}%"><span>${fmt(r.avg)}</span></a>`).join("")}</div>` : ""}
    <h2>Partite</h2>
    ${history.map((m) => {
      const t = teamOf(m, id), s = score(m), stx = statOf(m, id);
      const vs = votingState(m);
      const r = vs.resultsVisible ? matchResults(m).find((x) => x.pid === id) : null;
      const res = s[t] > s[1 - t] ? "V" : s[t] < s[1 - t] ? "P" : "N";
      return `<a class="hist" href="#/match/${m.id}"><span class="res ${res}">${res}</span>
        <span>${fmtDate(m.date)}<br><small class="muted">${s[t]}-${s[1 - t]} con ${esc(m.teams[t].name)}${stx.goals ? " · ⚽" + stx.goals : ""}${stx.assists ? " · 👟" + stx.assists : ""}</small></span>
        <span class="rate ${cardTier(r?.avg)}">${r ? fmt(r.avg, 2) : "…"}</span></a>`;
    }).join("") || `<div class="muted">Nessuna partita.</div>`}
  `, "players");
}

// --------------------------------------------------------------- CLASSIFICA
let rankBy = "avg";
function viewRanking() {
  const rows = db.players.map((p) => ({ p, st: playerStats(p.id) })).filter((r) => r.st.played);
  const key = { avg: (r) => r.st.avg ?? -1, goals: (r) => r.st.goals, assists: (r) => r.st.assists, mvp: (r) => r.st.mvp, played: (r) => r.st.played };
  rows.sort((a, b) => key[rankBy](b) - key[rankBy](a));
  const opt = (k, l) => `<button class="seg ${rankBy === k ? "on" : ""}" data-rank="${k}">${l}</button>`;
  return layout(`
    <h1>Classifica</h1>
    <div class="segmented">${opt("avg", "Media")}${opt("goals", "Gol")}${opt("assists", "Assist")}${opt("mvp", "MVP")}${opt("played", "Presenze")}</div>
    <table class="table"><thead><tr><th>#</th><th>Giocatore</th><th>Media</th><th>PG</th><th>Gol</th><th>Ast</th><th>MVP</th></tr></thead>
    <tbody>${rows.map((r, i) => `<tr data-href="#/player/${r.p.id}"><td>${i + 1}</td><td class="tp">${avatar(r.p, "#2e7d32", "sm")} ${esc(r.p.name)}</td>
      <td><b class="rate ${cardTier(r.st.avg)}">${fmt(r.st.avg, 2)}</b></td><td>${r.st.played}</td><td>${r.st.goals}</td><td>${r.st.assists}</td><td>${r.st.mvp}</td></tr>`).join("")}</tbody></table>
    ${rows.length ? "" : `<div class="empty">Ancora nessun dato.</div>`}
    <p class="muted small">La media di ogni partita esclude il voto più alto e il più basso. La media generale è la media delle partite con risultati pubblicati.</p>
  `, "ranking");
}

// --------------------------------------------------------------- ADMIN
function viewAdmin() {
  if (!db.admin) {
    return layout(`
      <h1>Area admin</h1>
      <form id="login" class="form card">
        <label>Username<input name="u" autocomplete="username" required></label>
        <label>Password<input name="p" type="password" autocomplete="current-password" required></label>
        <button class="btn primary block">Entra</button>
        ${db.mode === "demo" ? `<p class="muted small">Demo: username <b>${esc(CONFIG.demoAdmin.username)}</b>, password <b>${esc(CONFIG.demoAdmin.password)}</b></p>` : ""}
      </form>`, "admin");
  }
  return layout(`
    <h1>Area admin</h1>
    <div class="row-btns">
      <a class="btn primary" href="#/admin/match/new">+ Nuova partita</a>
      <a class="btn" href="#/admin/player/new">+ Nuovo giocatore</a>
    </div>
    <h2>Partite</h2>
    ${sortedMatches().map((m) => { const s = score(m), vs = votingState(m); return `<a class="list-row" href="#/admin/match/${m.id}">
      <span>${fmtDate(m.date)} · ${esc(m.teams[0].name)} ${s[0]}-${s[1]} ${esc(m.teams[1].name)}</span>
      <span class="muted small">${vs.voted.size}/${vs.parts.length} voti ${m.status === "closed" ? "· chiusa" : ""}</span></a>`; }).join("") || `<p class="muted">Nessuna partita.</p>`}
    <h2>Giocatori</h2>
    <div class="chips">${[...db.players].sort((a, b) => a.name.localeCompare(b.name)).map((p) => `<a class="chip" href="#/admin/player/${p.id}">${esc(p.name)}</a>`).join("")}</div>
    <hr>
    <button class="btn ghost" id="logout">Esci</button>
    ${db.mode === "demo" ? `<button class="btn ghost danger" id="demo-reset">Reset dati demo</button>` : ""}
  `, "admin");
}

// ---- editor partita
let mDraft = null;
function newMatch() {
  return {
    id: uid(), date: new Date().toISOString().slice(0, 10), time: "", place: "", title: "",
    teams: [{ name: "Bianchi", color: "#f5f5f5", players: [] }, { name: "Neri", color: "#1f2933", players: [] }],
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
    return (ta < 0) - (tb < 0) || ta - tb || a.name.localeCompare(b.name);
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
      <label>Campo / luogo<input data-f="place" value="${esc(m.place)}" placeholder="es. Centro sportivo"></label>
      <label>Titolo (facoltativo)<input data-f="title" value="${esc(m.title)}" placeholder="es. Derby del giovedì"></label>
      <div class="grid2">${m.teams.map((t, i) => `
        <div class="team-edit"><label>Squadra ${i ? "B" : "A"}<input data-team="${i}|name" value="${esc(t.name)}"></label>
        <label class="color">Colore<input type="color" data-team="${i}|color" value="${esc(t.color)}"></label></div>`).join("")}</div>
    </div>

    <h2>Formazioni e statistiche</h2>
    <p class="muted small">Assegna ogni giocatore a una squadra, poi segna gol, assist e autogol.</p>
    <div class="roster">
      ${players.map((p) => { const t = teamOf(m, p.id); return `
        <div class="roster-row ${t >= 0 ? "in" : ""}">
          <div class="rr-name">${avatar(p, t >= 0 ? m.teams[t].color : "#555", "sm")} ${esc(p.name)} <small class="muted">${esc(p.role || "")}</small></div>
          <div class="seg3">
            <button type="button" class="${t < 0 ? "on" : ""}" data-assign="${p.id}|-1">—</button>
            <button type="button" class="${t === 0 ? "on" : ""}" data-assign="${p.id}|0">${esc(m.teams[0].name.slice(0, 8))}</button>
            <button type="button" class="${t === 1 ? "on" : ""}" data-assign="${p.id}|1">${esc(m.teams[1].name.slice(0, 8))}</button>
          </div>
          ${t >= 0 ? `<div class="rr-stats"><span>⚽ ${counter(p.id, "goals")}</span><span>👟 ${counter(p.id, "assists")}</span><span>🔴 ${counter(p.id, "ownGoals")}</span></div>` : ""}
        </div>`; }).join("")}
      <div class="quick-add"><input id="qa-name" placeholder="Nuovo giocatore al volo (nome)"><button type="button" class="btn" id="qa-btn">Aggiungi</button></div>
    </div>

    <div class="form card">
      <div class="score-auto">Risultato calcolato: <b>${auto[0]} – ${auto[1]}</b></div>
      <label class="check"><input type="checkbox" id="manual-score" ${manual ? "checked" : ""}> Inserisci il risultato a mano</label>
      ${manual ? `<div class="grid2"><label>${esc(m.teams[0].name)}<input type="number" min="0" data-score="0" value="${esc(m.score[0])}"></label>
        <label>${esc(m.teams[1].name)}<input type="number" min="0" data-score="1" value="${esc(m.score[1])}"></label></div>` : ""}
    </div>

    <h2>Campi personalizzati</h2>
    <p class="muted small">Aggiungi quello che vuoi: durata, arbitro, quota campo, meteo, "migliore in campo secondo l'admin"...</p>
    <div class="form card">
      ${(m.extra || []).map((x, i) => `<div class="extra-row"><input data-extra="${i}|label" value="${esc(x.label)}" placeholder="Nome campo">
        <input data-extra="${i}|value" value="${esc(x.value)}" placeholder="Valore"><button type="button" class="btn ghost" data-extra-del="${i}">✕</button></div>`).join("")}
      <button type="button" class="btn ghost small" id="extra-add">+ Aggiungi campo</button>
      <label>Note<textarea data-f="notes" rows="3">${esc(m.notes)}</textarea></label>
    </div>

    <h2>Votazione</h2>
    <div class="form card">
      <label>Stato<select data-f="status">
        <option value="open" ${m.status !== "closed" ? "selected" : ""}>Aperta (risultati quando votano tutti)</option>
        <option value="closed" ${m.status === "closed" ? "selected" : ""}>Chiusa (mostra subito i risultati)</option></select></label>
      ${!isNew ? `<p class="small">${vs.voted.size}/${vs.parts.length} hanno votato. Mancano: ${vs.parts.filter((p) => !vs.voted.has(p)).map((p) => esc(playerById(p)?.name)).join(", ") || "nessuno"}</p>
        <button type="button" class="btn ghost danger small" id="reset-votes">Azzera tutti i voti</button>` : ""}
    </div>

    <div class="sticky-actions">
      <button type="button" class="btn primary big" id="save-match">💾 Salva partita</button>
      ${!isNew ? `<button type="button" class="btn ghost danger" id="del-match">Elimina</button>` : ""}
    </div>
  `, "admin");
}

// ---- editor giocatore
let pDraft = null;
function viewPlayerEdit(id) {
  if (!db.admin) { setTimeout(() => go("#/admin")); return ""; }
  if (!pDraft || pDraft._for !== id) {
    const ex = playerById(id);
    pDraft = ex ? { ...ex } : { id: uid(), name: "", nickname: "", role: "CEN", number: "", foot: "Destro", photo: "", bio: "" };
    pDraft._for = id;
  }
  const p = pDraft;
  return layout(`
    <a href="#/admin" class="back">← Admin</a>
    <h1>${playerById(id) ? "Modifica giocatore" : "Nuovo giocatore"}</h1>
    <div class="form card">
      <div class="photo-edit">${avatar(p, "#2e7d32", "xl")}
        <div><label class="btn small">📷 Carica foto<input type="file" accept="image/*" id="photo" hidden></label>
        ${p.photo ? `<button type="button" class="btn ghost small" id="photo-del">Rimuovi</button>` : ""}</div></div>
      <label>Nome<input data-p="name" value="${esc(p.name)}" required></label>
      <label>Soprannome (mostrato sulla card)<input data-p="nickname" value="${esc(p.nickname)}"></label>
      <div class="grid2">
        <label>Ruolo<select data-p="role">${Object.entries(ROLES).map(([k, v]) => `<option value="${k}" ${p.role === k ? "selected" : ""}>${v}</option>`).join("")}</select></label>
        <label>Numero<input type="number" data-p="number" value="${esc(p.number)}"></label>
      </div>
      <label>Piede<select data-p="foot">${["Destro", "Sinistro", "Ambidestro"].map((f) => `<option ${p.foot === f ? "selected" : ""}>${f}</option>`).join("")}</select></label>
      <label>Descrizione<textarea data-p="bio" rows="3" placeholder="es. Fa solo tunnel, non passa mai la palla">${esc(p.bio)}</textarea></label>
    </div>
    <div class="sticky-actions">
      <button type="button" class="btn primary big" id="save-player">💾 Salva</button>
      ${playerById(id) ? `<button type="button" class="btn ghost danger" id="del-player">Elimina</button>` : ""}
    </div>
  `, "admin");
}

// --------------------------------------------------------------- ROUTER
const LIVE_SKIP = new Set(["vote", "admin-edit"]);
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
  else if (r[0] === "player") html = viewPlayer(r[1]);
  else if (r[0] === "ranking") html = viewRanking();
  else if (r[0] === "admin" && r[1] === "match") { html = viewMatchEdit(r[2]); kind = "admin-edit"; }
  else if (r[0] === "admin" && r[1] === "player") { html = viewPlayerEdit(r[2]); kind = "admin-edit"; }
  else if (r[0] === "admin") html = viewAdmin();
  else html = viewHome();
  current = kind;
  $app.innerHTML = html;
}

window.addEventListener("hashchange", () => {
  const r = route();
  if (r[0] !== "admin" || !r[1]) { mDraft = null; pDraft = null; }
  render(); window.scrollTo(0, 0);
});
db.onChange(() => { if (!LIVE_SKIP.has(current) || (current === "admin-edit" && !db.admin)) render(); });

// --------------------------------------------------------------- EVENTI
const rerender = () => { const y = window.scrollY; render(); window.scrollTo(0, y); };

$app.addEventListener("click", async (e) => {
  const el = e.target.closest("button, [data-href]");
  if (!el) return;
  const r = route();

  if (el.dataset.href) return go(el.dataset.href);
  if (el.dataset.who) return go(`#/match/${r[1]}/vote/${el.dataset.who}`);
  if (el.dataset.rank) { rankBy = el.dataset.rank; return rerender(); }

  // voto
  if (r[0] === "match" && r[2] === "vote") {
    const m = db.matches.find((x) => x.id === r[1]);
    if (el.classList.contains("token")) return openVoteSheet(m, el.dataset.pid, rerender);
    if (el.id === "send-vote") return submitVote(m, r[3]);
  }

  // admin generale
  if (el.id === "logout") return logout();
  if (el.id === "demo-reset" && await confirmBox("Cancellare tutti i dati demo?")) {
    localStorage.removeItem("calcetto-demo-v1"); location.reload();
  }

  // editor partita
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
      // pulisce statistiche di chi non gioca
      const parts = new Set(participants(m));
      Object.keys(m.stats).forEach((pid) => { if (!parts.has(pid)) delete m.stats[pid]; });
      try { await saveMatch(m); toast("Partita salvata ✓"); const id = m.id; mDraft = null; go(`#/match/${id}`); }
      catch (err) { toast("Errore: " + err.message, "err"); }
    }
  }

  // editor giocatore
  if (pDraft && r[1] === "player") {
    if (el.id === "photo-del") { pDraft.photo = ""; return rerender(); }
    if (el.id === "del-player" && await confirmBox("Eliminare il giocatore? Resterà come \"?\" nelle partite passate.")) {
      await deletePlayer(pDraft.id); pDraft = null; return go("#/players");
    }
    if (el.id === "save-player") {
      if (!pDraft.name.trim()) return toast("Inserisci il nome", "err");
      const { _for, ...p } = pDraft;
      try { await savePlayer(p); toast("Giocatore salvato ✓"); pDraft = null; go(`#/player/${p.id}`); }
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
  if (t.id === "manual-score" && mDraft) { mDraft.score = t.checked ? score({ ...mDraft, score: null }) : null; rerender(); }
  if (t.id === "photo" && pDraft && t.files[0]) {
    try { pDraft.photo = await resizeImage(t.files[0]); rerender(); } catch { toast("Immagine non valida", "err"); }
  }
});

$app.addEventListener("submit", async (e) => {
  if (e.target.id !== "login") return;
  e.preventDefault();
  const f = new FormData(e.target);
  try { await login(f.get("u"), f.get("p")); toast("Benvenuto admin 👋"); render(); }
  catch (err) { toast(err.message, "err"); }
});

// --------------------------------------------------------------- AVVIO
document.title = CONFIG.appName;
initStore().then(render).catch((err) => {
  console.error(err);
  $app.innerHTML = `<div class="empty">Impossibile collegarsi al database.<br><small>${esc(err.message)}</small><br>Controlla <code>js/config.js</code> e le regole Firestore (vedi README).</div>`;
});
