// Archivio dati: Firebase (condiviso) oppure localStorage (modalità demo).
// Tiene una copia in memoria di giocatori, partite e voti e avvisa l'app
// quando qualcosa cambia.
import { CONFIG } from "./config.js";

const FB = "https://www.gstatic.com/firebasejs/13.4.0/";

export const db = {
  mode: "demo",
  players: [],
  matches: [],
  votes: [],
  admin: false,
  _listeners: [],
  onChange(fn) { this._listeners.push(fn); },
  _emit() { this._listeners.forEach((fn) => fn()); },
};

export const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

let impl;

export async function initStore() {
  impl = CONFIG.firebase ? await firebaseImpl() : demoImpl();
  db.mode = CONFIG.firebase ? "firebase" : "demo";
  await impl.start();
}

export const savePlayer = (p) => impl.put("players", p);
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
  await impl.put("votes", vote);
}
export const login = (u, p) => impl.login(u.trim(), p);
export const logout = () => impl.logout();

// ---------------------------------------------------------------- DEMO
function demoImpl() {
  const KEY = "calcetto-demo-v1";
  const persist = () =>
    localStorage.setItem(KEY, JSON.stringify({ players: db.players, matches: db.matches, votes: db.votes }));
  return {
    async start() {
      const saved = JSON.parse(localStorage.getItem(KEY) || "null");
      Object.assign(db, saved || seed());
      if (!saved) persist();
      db.admin = sessionStorage.getItem("calcetto-admin") === "1";
      window.addEventListener("storage", (e) => {
        if (e.key === KEY) { Object.assign(db, JSON.parse(e.newValue)); db._emit(); }
      });
    },
    async put(col, obj) {
      const list = db[col];
      const i = list.findIndex((x) => x.id === obj.id);
      if (i >= 0) list[i] = obj; else list.push(obj);
      persist(); db._emit();
    },
    async del(col, id) {
      db[col] = db[col].filter((x) => x.id !== id);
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
  const players = names.map(([name, role], i) => ({ id: "p" + i, name, role, number: i + 1, photo: "", foot: "Destro", bio: "" }));
  const today = new Date().toISOString().slice(0, 10);
  const matches = [{
    id: "demo1", date: today, time: "21:00", place: "Campo comunale", title: "",
    teams: [
      { name: "Bianchi", color: "#f5f5f5", players: ["p0", "p1", "p2", "p3", "p4"] },
      { name: "Neri", color: "#1f2933", players: ["p5", "p6", "p7", "p8", "p9"] },
    ],
    stats: { p3: { goals: 3, assists: 0, ownGoals: 0 }, p2: { goals: 1, assists: 2, ownGoals: 0 },
             p7: { goals: 2, assists: 1, ownGoals: 0 }, p8: { goals: 0, assists: 0, ownGoals: 1 },
             p6: { goals: 1, assists: 1, ownGoals: 0 } },
    score: null, extra: [{ label: "Durata", value: "60'" }], notes: "Partita demo: prova a votare!",
    status: "open", createdAt: Date.now(),
  }];
  return { players, matches, votes: [] };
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
  return {
    start() {
      au.onAuthStateChanged(auth, (u) => { db.admin = !!u; db._emit(); });
      // Ascolta le tre collezioni in tempo reale; risolve quando tutte hanno caricato.
      const cols = ["players", "matches", "votes"];
      return Promise.all(cols.map((col) => new Promise((resolve, reject) => {
        fs.onSnapshot(fs.collection(store, col), (snap) => {
          db[col] = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
          resolve(); db._emit();
        }, (err) => { console.error(err); reject(err); });
      })));
    },
    put(col, obj) {
      const { id, ...data } = obj;
      return fs.setDoc(fs.doc(store, col, id), JSON.parse(JSON.stringify(data)));
    },
    del(col, id) { return fs.deleteDoc(fs.doc(store, col, id)); },
    async login(u, p) {
      const email = u.includes("@") ? u : `${u}@${CONFIG.adminEmailDomain}`;
      try { await au.signInWithEmailAndPassword(auth, email, p); }
      catch { throw new Error("Username o password sbagliati."); }
    },
    logout() { return au.signOut(auth); },
  };
}
