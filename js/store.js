// Archivio dati: Firebase (condiviso) oppure localStorage (modalità demo).
// Tiene in memoria giocatori, partite, voti e "claims" (quale dispositivo è
// legato a quale giocatore) e avvisa l'app quando qualcosa cambia.
import { CONFIG } from "./config.js";

const FB = "https://www.gstatic.com/firebasejs/13.4.0/";
const ME_KEY = "calcetto-me";

export const db = {
  mode: "demo",
  players: [],
  matches: [],
  votes: [],
  claims: [],   // [{id: playerId, uid}]
  bets: [],     // New Sisal Bar: [{id, pid, matchId, market, pick, odds, stake, createdAt}]
  settings: {}, // { app: { intro } }
  uid: null,    // identità anonima di questo dispositivo
  admin: false,
  _listeners: [],
  onChange(fn) { this._listeners.push(fn); },
  _emit() { this._listeners.forEach((fn) => fn()); },
};

export const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/** Il giocatore legato a questo dispositivo (o null). */
export function myPlayerId() {
  if (db.mode === "firebase") {
    const c = db.claims.find((c) => c.uid === db.uid);
    if (c) return c.id;
    // l'admin vota con l'identità salvata sul dispositivo
    if (db.admin) return localStorage.getItem(ME_KEY);
    return null;
  }
  return localStorage.getItem(ME_KEY);
}
export const isClaimed = (pid) => db.claims.some((c) => c.id === pid);

let impl;

export async function initStore() {
  impl = CONFIG.firebase ? await firebaseImpl() : demoImpl();
  db.mode = CONFIG.firebase ? "firebase" : "demo";
  await impl.start();
}

export const savePlayer = (p) => impl.put("players", p);
export const saveSettings = (s) => impl.put("settings", { ...(db.settings.app || {}), ...s, id: "app" });
export const deletePlayer = (id) => impl.del("players", id);
export const saveMatch = (m) => impl.put("matches", m);
export const deleteMatch = async (id) => {
  await impl.del("matches", id);
  await deleteVotes(id);
};
export const deleteVotes = async (matchId) => {
  for (const v of db.votes.filter((v) => v.matchId === matchId)) await impl.del("votes", v.id);
};
export async function addVote(vote) {
  vote.id = `${vote.matchId}_${vote.voterId}`;
  if (db.votes.some((v) => v.id === vote.id)) throw new Error("Hai già votato per questa partita.");
  try { await impl.put("votes", vote); }
  catch (e) { console.error(e); throw new Error("Voto rifiutato: questo dispositivo non è legato a questo giocatore, o la votazione è chiusa."); }
}
/** New Sisal Bar: gioca una scommessa (le regole controllano che sia tua e prima del via). */
export async function addBet(bet) {
  bet.id = uid();
  try { await impl.put("bets", bet); }
  catch (e) { console.error(e); throw new Error("Giocata rifiutata: la partita è già iniziata o questo telefono non è legato a te."); }
}
export const deleteBet = (id) => impl.del("bets", id);
/** Lega questo dispositivo a un giocatore (una volta sola). */
export async function claimPlayer(pid) {
  if (isClaimed(pid) && myPlayerId() !== pid) throw new Error("Questo giocatore è già legato a un altro dispositivo. Chiedi all'admin di sbloccarlo.");
  await impl.claim(pid);
  localStorage.setItem(ME_KEY, pid);
}
/** Admin: scollega il dispositivo di un giocatore. */
export const releaseClaim = (pid) => impl.release(pid);
export const login = (u, p) => impl.login(u.trim(), p);
export const logout = () => impl.logout();

// ---------------------------------------------------------------- DEMO
function demoImpl() {
  const KEY = "calcetto-demo-v1";
  const persist = () =>
    localStorage.setItem(KEY, JSON.stringify({ players: db.players, matches: db.matches, votes: db.votes, claims: db.claims, settings: db.settings, bets: db.bets }));
  return {
    async start() {
      const saved = JSON.parse(localStorage.getItem(KEY) || "null");
      Object.assign(db, { claims: [], settings: {}, bets: [] }, saved || seed());
      if (!saved) persist();
      db.uid = "demo-device";
      db.admin = sessionStorage.getItem("calcetto-admin") === "1";
    },
    async put(col, obj) {
      if (col === "settings") { db.settings[obj.id] = obj; persist(); db._emit(); return; }
      const list = db[col];
      const i = list.findIndex((x) => x.id === obj.id);
      if (i >= 0) list[i] = obj; else list.push(obj);
      persist(); db._emit();
    },
    async del(col, id) {
      db[col] = db[col].filter((x) => x.id !== id);
      persist(); db._emit();
    },
    async claim(pid) {
      db.claims = db.claims.filter((c) => c.uid !== db.uid);
      db.claims.push({ id: pid, uid: db.uid });
      persist(); db._emit();
    },
    async release(pid) {
      db.claims = db.claims.filter((c) => c.id !== pid);
      if (localStorage.getItem(ME_KEY) === pid) localStorage.removeItem(ME_KEY);
      persist(); db._emit();
    },
    async login(u, p) {
      if (u !== CONFIG.demoAdmin.username || p !== CONFIG.demoAdmin.password)
        throw new Error("Username o password sbagliati.");
      sessionStorage.setItem("calcetto-admin", "1");
      db.admin = true; db._emit();
    },
    async logout() {
      sessionStorage.removeItem("calcetto-admin");
      db.admin = false; db._emit();
    },
  };
}

function seed() {
  const names = [
    ["Marco", "POR"], ["Luca", "DIF"], ["Andrea", "CEN"], ["Matteo", "ATT"], ["Simone", "DIF"],
    ["Davide", "POR"], ["Fede", "CEN"], ["Ale", "ATT"], ["Giorgio", "DIF"], ["Paolo", "CEN"],
  ];
  const players = names.map(([name, role], i) => ({ id: "p" + i, name, nickname: "", role, number: i + 1, photo: "", foot: "Destro", bio: "" }));
  const today = new Date().toISOString().slice(0, 10);
  const matches = [{
    id: "demo1", date: today, time: "21:00", place: "Campo comunale", title: "",
    teams: [
      { name: "Bianchi", color: "#f5f5f5", players: ["p0", "p1", "p2", "p3", "p4"] },
      { name: "Neri", color: "#1f2933", players: ["p5", "p6", "p7", "p8", "p9"] },
    ],
    stats: { p3: { goals: 3, ownGoals: 0 }, p2: { goals: 1, ownGoals: 0 },
             p7: { goals: 2, ownGoals: 0 }, p8: { goals: 0, ownGoals: 1 }, p6: { goals: 1, ownGoals: 0 } },
    score: null, extra: [{ label: "Durata", value: "60'" }], notes: "Partita demo: prova a votare!",
    status: "open", createdAt: Date.now(),
  }];
  return { players, matches, votes: [], claims: [] };
}

// ---------------------------------------------------------------- FIREBASE
async function firebaseImpl() {
  const [{ initializeApp }, fs, au] = await Promise.all([
    import(FB + "firebase-app.js"),
    import(FB + "firebase-firestore.js"),
    import(FB + "firebase-auth.js"),
  ]);
  const app = initializeApp(CONFIG.firebase);
  const store = fs.getFirestore(app);
  const auth = au.getAuth(app);
  const ref = (col, id) => fs.doc(store, col, id);

  // Lega in un'unica scrittura: claims/{giocatore} e devices/{uid}
  async function writeClaim(pid) {
    const b = fs.writeBatch(store);
    b.set(ref("claims", pid), { uid: auth.currentUser.uid, at: Date.now() });
    b.set(ref("devices", auth.currentUser.uid), { pid });
    await b.commit();
  }
  async function deleteClaim(pid) {
    const c = db.claims.find((c) => c.id === pid);
    const b = fs.writeBatch(store);
    b.delete(ref("claims", pid));
    if (c) b.delete(ref("devices", c.uid));
    await b.commit();
  }

  return {
    start() {
      // Ogni dispositivo ha un'identità anonima Firebase; l'admin invece entra con email.
      const authReady = new Promise((resolve) => {
        au.onAuthStateChanged(auth, (u) => {
          if (!u) {
            au.signInAnonymously(auth).catch((e) => {
              // Accesso anonimo non attivo: il sito si vede lo stesso, ma non si può votare.
              console.error(e); db.authError = e.code || e.message; resolve(); db._emit();
            });
            return;
          }
          db.authError = null;
          db.uid = u.uid;
          db.admin = !u.isAnonymous;
          resolve(); db._emit();
        });
      });
      const cols = ["players", "matches", "votes", "claims"];
      const data = Promise.all(cols.map((col) => new Promise((resolve, reject) => {
        fs.onSnapshot(fs.collection(store, col), (snap) => {
          db[col] = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
          resolve(); db._emit();
        }, (err) => { console.error(col, err); reject(err); });
      })));
      // impostazioni (intro) e scommesse: se le regole non le permettono ancora, si va avanti lo stesso
      fs.onSnapshot(fs.collection(store, "settings"), (snap) => {
        db.settings = Object.fromEntries(snap.docs.map((d) => [d.id, d.data()])); db._emit();
      }, (err) => console.warn("settings", err.code));
      fs.onSnapshot(fs.collection(store, "bets"), (snap) => {
        db.bets = snap.docs.map((d) => ({ ...d.data(), id: d.id })); db._emit();
      }, (err) => { console.warn("bets", err.code); db.betsError = err.code; db._emit(); });
      return Promise.all([authReady, data]);
    },
    put(col, obj) {
      const { id, ...data } = obj;
      return fs.setDoc(ref(col, id), JSON.parse(JSON.stringify(data)));
    },
    del(col, id) { return fs.deleteDoc(ref(col, id)); },
    async claim(pid) {
      try { await writeClaim(pid); }
      catch (e) { console.error(e); throw new Error("Non riesco a legare il dispositivo: forse questo giocatore o questo dispositivo sono già associati."); }
    },
    release: deleteClaim,
    async login(u, p) {
      const email = u.includes("@") ? u : `${u}@${CONFIG.adminEmailDomain}`;
      try { await au.signInWithEmailAndPassword(auth, email, p); }
      catch { throw new Error("Username o password sbagliati."); }
    },
    async logout() {
      // Uscendo, il dispositivo riceve una nuova identità anonima:
      // spostiamo il legame col giocatore su quella nuova.
      const me = localStorage.getItem("calcetto-me");
      if (me && db.claims.some((c) => c.id === me)) await deleteClaim(me).catch(console.error);
      await au.signOut(auth);
      await new Promise((r) => { const off = au.onAuthStateChanged(auth, (u) => { if (u?.isAnonymous) { off(); r(); } }); });
      if (me && !db.claims.some((c) => c.id === me)) await writeClaim(me).catch(console.error);
    },
  };
}
