// =====================================================================
//  CONFIGURAZIONE — l'unico file che devi modificare (vedi README.md)
// =====================================================================

export const CONFIG = {
  // Nome mostrato in alto nel sito
  appName: "New Magic App",

  // ---------------------------------------------------------------
  //  FIREBASE (database gratuito per condividere voti e partite)
  //  Lascia `firebase: null` per usare la MODALITÀ DEMO: i dati restano
  //  solo nel browser di chi usa il sito (utile per provarlo).
  //  Incolla qui l'oggetto `firebaseConfig` preso dalla console Firebase.
  // ---------------------------------------------------------------
  
  firebase: {
  apiKey: "AIzaSyBqsw53qbhNP1quCFJABaDHLcCyWLNWmpQ",
  authDomain: "voti-calcetto-b6ea9.firebaseapp.com",
  projectId: "voti-calcetto-b6ea9",
  storageBucket: "voti-calcetto-b6ea9.firebasestorage.app",
  messagingSenderId: "284678752365",
  appId: "1:284678752365:web:2d16fa7c01dcb91c0e5764"
  },
  
    // firebase: null,
  /* esempio:
  firebase: {
    apiKey: "AIza....",
    authDomain: "calcetto-xxxx.firebaseapp.com",
    projectId: "calcetto-xxxx",
    storageBucket: "calcetto-xxxx.firebasestorage.app",
    messagingSenderId: "1234567890",
    appId: "1:1234567890:web:abcdef",
  */

  // Gli admin entrano con "username" + password.
  // Con Firebase, lo username diventa l'email `username@<adminEmailDomain>`
  // (es. "admin" -> "admin@calcetto.app"). Crea quell'utente in Firebase > Authentication.
  adminEmailDomain: "calcetto.app",

  // Credenziali admin della sola MODALITÀ DEMO (ignorate con Firebase)
  demoAdmin: { username: "admin", password: "calcetto" },

  // New Sisal Bar: Erroz dollars di partenza per ognuno (eccezioni per id giocatore)
  coins: {
    start: 100,
    special: { mxafa7rphhq8gn: 500 }, // Caccinho
  },

  // Quante partite mostrare in home
  recentMatches: 5,

  // Scala voti
  vote: { min: 1, max: 10, step: 0.5 },

  // Regole dell'alert "Ehi, non fare il pirla"
  pirla: {
    lowVote: 3,        // un voto <= di questo è sospetto
    highVote: 10,      // un voto >= di questo è sospetto
    maxSpread: 5,      // differenza max-min oltre la quale è sospetto
    sameVotesMin: 4,   // tutti voti identici con almeno N giocatori = sospetto
  },
};
