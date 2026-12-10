# ⚽ New Magic App

L'app del **FC New Magic Club** per dare i voti ai compagni dopo ogni partita di calcetto, al posto del sondaggio + Excel.

## Installarla sul telefono

Apri il sito, poi:
- **iPhone (Safari):** tasto Condividi → **Aggiungi alla schermata Home**.
- **Android (Chrome):** menu ⋮ → **Installa app** (o "Aggiungi a schermata Home").

Compare l'icona col logo del club e il nome **New Magic App**, e si apre a tutto schermo come un'app.

## Intro e tema

- All'apertura parte un'**intro allo stadio** al tramonto, stile illustrazione realistica: in copertina gli **11 giocatori più presenti** alle partite, su due file, in maglia stile Ajax con sponsor **Magic Bar** e il soprannome sotto. Il capitano (la media più alta tra loro) alza la coppa, tutti esultano, il pubblico (tante tifose, anche ricce) fa festa.
- **Le facce:** la foto del giocatore viene incollata sulla faccia così com'è. Si usa la foto della scheda; per Danzo, Fili, FedeDagna, Lollo, AleDagna, Ferio, Desa, Brugno, Luke ed Erroz ci sono già le foto della squadra (in `assets/faces/`). Una foto caricata dall'admin sulla scheda le sostituisce, anche in copertina. Chi non ha foto viene disegnato.
- **Easter egg:** tocca la targa **Presidente Erroz** in tribuna per il suo messaggio. Al **New Magic Bar** nell'angolo ci sono sempre **Finca** e **AleDagna** a bere: toccali e vedi cosa succede. 🍺
- Si entra solo toccando **VAI A CALCETTO**: l'intro resta finché non lo tocchi.
- L'admin sceglie per tutti, da **Admin → Schermata iniziale**: **Animata**, **Statica** (immagine ferma) o **Nessuna**. L'intro compare una volta ogni volta che si apre l'app.
- Il bottone in alto a destra cambia il **tema**: ◐ come il telefono, ☀ chiaro, ☾ scuro. Vale solo per quel dispositivo.



- L'**admin** entra con username e password e carica la partita: squadre, gol, autogol e campi a piacere (durata, arbitro, quota campo…). L'accesso admin vale solo sul dispositivo dove l'hai fatto, e gli altri non vedono nemmeno la scheda Admin.
- In home ci sono le **ultime 5 partite**.
- Ogni giocatore apre la partita, sceglie il suo nome in **"Chi sei?"** e vota gli altri (non se stesso) toccandoli su un **campo da calcio**.
- **Un dispositivo = un giocatore.** La prima volta che uno sceglie il nome, il suo telefono resta legato a lui: da lì non può votare per altri, e nessun altro telefono può votare al posto suo. Solo l'admin può sbloccare un giocatore (es. se ha cambiato telefono).
- Se mette voti a caso (es. 1 e 10, o tutti uguali) esce **"Ehi, non fare il pirla!"**.
- Quando **hanno votato tutti** compaiono le **pagelle finali**: media togliendo il voto più alto e il più basso, MVP e "Bidone d'oro".
- Ogni giocatore ha una **scheda stile figurina** (oro da 8 in su, argento da 7,2, bronzo sotto) che si aggiorna da sola con voti, gol, autogol, presenze, vittorie e MVP. Nel sito si vede il **soprannome**.
- **Ognuno personalizza la propria carta:** dalla scheda Giocatori tocca **Personalizza la tua carta** (o apri la tua carta e tocca **Modifica la mia carta**) e cambia nome, soprannome, foto, ruolo, numero, piede e descrizione. Si può modificare solo la carta del giocatore legato al proprio telefono. Chi non ha ancora votato apre la sua carta e tocca **È la mia carta** per legare il telefono. Voti, gol e statistiche non si possono toccare. L'admin può modificare tutte le carte.
- **Classifiche automatiche** (scheda Classifica): media voto, vittorie, % vittorie (minimo 3 presenze), sconfitte, pareggi, serie di vittorie di fila (la più lunga e quella in corso), gol, MVP, presenze e autogol. Si aggiornano da sole dopo ogni partita; a pari merito stessa posizione.
- Lo **storico dall'Excel** (partite da settembre a novembre 2026) si importa con un pulsante dall'area admin.

Il sito è fatto solo di file statici (HTML, CSS e JavaScript), senza installare nulla e senza build: va bene per **GitHub Pages**.

---

## Come funziona il calcolo

Per ogni giocatore di una partita si prendono tutti i voti ricevuti, si **scartano il più alto e il più basso** (se i voti sono almeno 3) e si fa la media dei restanti. Nella pagella puoi aprire ogni giocatore e vedere i voti ricevuti in forma anonima, con quelli scartati barrati.

La media che compare sulla scheda è la media delle medie di tutte le partite con risultati pubblicati.

I risultati si sbloccano quando hanno votato **tutti** i giocatori della partita. Se qualcuno non vota, l'admin può mettere la votazione su **"Chiusa"** e i risultati compaiono subito.

---

## Perché serve Firebase (e perché è gratis)

GitHub Pages pubblica solo file statici: non può salvare i voti di dieci persone diverse. Serve un piccolo database online. Ho scelto **Firebase (Google)**, piano gratuito **Spark**:

- non serve la carta di credito;
- non c'è niente da programmare: copi due cose nel sito e basta;
- il limite gratuito (50.000 letture e 20.000 scritture al giorno) è molto più di quanto serve a un gruppo di calcetto;
- le foto sono ridotte e salvate direttamente nel database, quindi non serve Firebase Storage, che è a pagamento.

**Senza Firebase il sito funziona in modalità demo.** I dati restano solo nel browser di chi lo usa: va bene per provarlo, non per votare davvero in gruppo. In demo l'admin è `admin` con password `calcetto`.

---

## Setup (circa 10 minuti, una volta sola)

### 1. Crea il progetto Firebase

1. Vai su <https://console.firebase.google.com> ed entra con un account Google.
2. Clicca **Crea un progetto**, chiamalo per esempio `calcetto` e disattiva Google Analytics, che non serve.
3. Nella pagina del progetto clicca l'icona **`</>` (Web)** per aggiungere un'app web. Il nome è libero e **non** serve spuntare Firebase Hosting.
4. Firebase ti mostra un blocco `const firebaseConfig = { ... }`. **Copia il contenuto fra le graffe.**

### 2. Attiva il database

1. Nel menu a sinistra apri **Build → Firestore Database → Crea database**.
2. Scegli una località europea (es. `europe-west`) e avvia in **modalità produzione**.
3. Apri la scheda **Regole**, cancella tutto, incolla il contenuto del file [`firestore.rules`](firestore.rules) di questo repository e clicca **Pubblica**.

### 3. Crea l'utente admin e attiva l'accesso anonimo

1. Apri **Build → Authentication → Inizia**.
2. Nella scheda **Metodo di accesso** abilita **Email/password** e anche **Anonimo**. L'accesso anonimo serve a dare a ogni telefono un'identità invisibile, così un dispositivo resta legato a un solo giocatore. Senza, il sito mostra un errore.
3. Nella scheda **Utenti** clicca **Aggiungi utente**:
   - email: `admin@calcetto.app` (non serve che esista davvero);
   - password: quella che vuoi.
4. Sul sito entrerai con username **`admin`** e quella password. Il sito aggiunge da solo `@calcetto.app`.

Se il tuo utente admin ha un'altra email (non `admin@calcetto.app`), scrivila nella lista dentro `firestore.rules`, altrimenti l'admin non potrà salvare nulla.

Per avere **più admin** crea altri utenti, per esempio `nick@calcetto.app`, e aggiungi la loro email nella lista dentro `firestore.rules`:

```
request.auth.token.email in ['admin@calcetto.app', 'nick@calcetto.app'];
```

Poi ripubblica le regole.

### 4. Collega il sito a Firebase

Apri [`js/config.js`](js/config.js) (su GitHub basta la matita ✏️ per modificarlo) e sostituisci `firebase: null,` con i dati copiati al punto 1:

```js
firebase: {
  apiKey: "AIza...",
  authDomain: "calcetto-xxxx.firebaseapp.com",
  projectId: "calcetto-xxxx",
  storageBucket: "calcetto-xxxx.firebasestorage.app",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abcdef",
},
```

Salva con **Commit changes**. Questi dati possono stare in un repository pubblico: per Firebase non sono segreti, e la sicurezza la fanno le regole del punto 2.

### 5. Pubblica su GitHub Pages

1. Su GitHub, in **Settings → General → Danger Zone → Change visibility**, rendi il repository **pubblico**. GitHub Pages è gratis solo per i repository pubblici; con GitHub Pro funziona anche da privato.
2. Vai in **Settings → Pages**.
3. In **Source** scegli **Deploy from a branch**, poi branch **`main`** e cartella **`/ (root)`**, e salva.
4. Dopo un minuto circa il sito è online su **`https://nicocacc.github.io/calcetto-voti/`**.

Ogni modifica salvata su `main` si ripubblica da sola.

---

## Uso di tutti i giorni

**Prima volta: importa lo storico.** Entra come admin: in cima all'area admin c'è il riquadro **Importa lo storico dall'Excel**. Apri "Chi è chi" per controllare gli abbinamenti, poi premi **Importa**. Le partite già inserite e i loro voti non vengono toccati; puoi premere il pulsante anche più volte senza creare doppioni. I dati stanno in [`data/storico.json`](data/storico.json).

Per lo storico ci sono solo le medie finali dell'Excel, non i singoli voti, quindi in quelle partite le pagelle mostrano le medie e l'MVP scritto nell'Excel.

**Entrare come admin:** tocca l'**icona a scudo** in alto a destra. Una volta dentro lo scudo diventa giallo e compare la scheda Admin, solo su quel dispositivo.

**Admin, dopo la partita:**
1. Apri **Admin**, entra e clicca **+ Nuova partita**.
2. Metti data, ora e campo, poi assegna ogni giocatore a una squadra con i pulsanti accanto al nome.
3. Usa i contatori − / + per ⚽ gol e 🔴 autogol. Il risultato si calcola da solo, contando anche gli autogol per l'altra squadra; se serve puoi scriverlo a mano.
4. Se vuoi aggiungi **campi personalizzati** e note, poi clicca **Salva**.
5. Manda il link della partita nel gruppo WhatsApp.

Se manca un giocatore puoi aggiungerlo al volo dalla stessa schermata. Foto, ruolo e gli altri dati li sistemi dopo da **Admin → Giocatori**.

**Giocatori:**
1. Aprono il link oppure la home e toccano la partita.
2. Toccano **Vota i compagni**. La prima volta scelgono il proprio nome in **Chi sei?** e confermano: da lì il telefono è legato a loro e le volte dopo si va dritti al voto.
3. Toccano ogni compagno sul campo e scelgono il voto (da 1 a 10, anche col mezzo voto).
4. Toccano **Invia voti**. Si può votare una volta sola per partita.

**L'admin può correggere tutto, anche le partite passate:** apri la partita → **Modifica partita**. Puoi cambiare squadre, gol, autogol, risultato e campi personalizzati. In **Pagelle e MVP** spunta "Inserisco io le medie" per scrivere le medie a mano (sostituiscono quelle calcolate; lasciando vuoto resta la media dei voti) e scegli l'MVP. Per pubblicare subito le pagelle metti la votazione su **Chiusa**.

**Se qualcuno sbaglia:** l'admin può **azzerare tutti i voti** della partita dalla sua pagina di modifica.

**Se qualcuno cambia telefono o ha scelto il nome sbagliato:** Admin → tocca il giocatore (🔒 = già legato) → **Sblocca dispositivo**. Alla votazione dopo potrà scegliere di nuovo il nome.

---

## Impostazioni (`js/config.js`)

| Voce | A cosa serve |
|---|---|
| `appName` | Nome in alto nel sito |
| `firebase` | Collegamento al database (vedi setup) |
| `adminEmailDomain` | Dominio aggiunto allo username admin (`admin` → `admin@calcetto.app`) |
| `demoAdmin` | Username e password della sola modalità demo |
| `recentMatches` | Quante partite mostrare in home (5) |
| `vote` | Voto minimo, massimo e passo (1, 10, 0.5) |
| `pirla.lowVote` / `highVote` | Voti sotto/sopra cui scatta l'alert (3 e 10) |
| `pirla.maxSpread` | Differenza massima tra il voto più alto e il più basso prima dell'alert (5) |
| `pirla.sameVotesMin` | Alert se dai a tutti lo stesso voto, con almeno N giocatori da votare (4) |

L'alert "non fare il pirla" avvisa ma non blocca: chi è sicuro del voto può confermare.

---

## Limiti da sapere

- **Il primo che sceglie un nome se lo prende**: se qualcuno sceglie il tuo nome prima di te, l'admin lo sblocca e azzera i voti di quella partita.
- Se uno cancella i dati del browser o usa la navigazione in incognito perde il legame, e serve l'admin per sbloccarlo.
- Ognuno può modificare solo la propria carta, e solo nome, soprannome, foto, ruolo, numero, piede e descrizione: lo controllano le regole del database. Se qualcuno lega per sbaglio il telefono alla carta di un altro, l'admin lo sblocca da **Admin → giocatore → Sblocca dispositivo**.
- **Dopo ogni aggiornamento di `firestore.rules`** ricopia il file in Firebase → Firestore Database → Regole → **Pubblica**, altrimenti le nuove funzioni (es. modificare la propria carta) danno errore.
- I voti sono anonimi nel sito, ma l'admin li vede nel database Firebase.

---

## Struttura dei file

```
index.html         pagina unica
css/style.css      grafica
js/config.js       ⚙️ impostazioni (l'unico file da toccare)
js/store.js        salvataggio dati (Firebase oppure demo locale)
js/stats.js        calcoli: medie, risultati, schede, controllo "pirla"
data/storico.json  partite passate dall'Excel, da importare dall'area admin
js/app.js          schermate e navigazione
js/intro.js        intro allo stadio (squadra, coppa, pubblico, presidente, bar)
js/faces.js        foto della squadra abbinate ai giocatori
assets/faces/      le foto delle facce
js/theme.js        tema chiaro / scuro / sistema
manifest.webmanifest, sw.js, assets/   per installarla come app (icone e logo)
firestore.rules    regole di sicurezza da copiare in Firebase
```

Per provarlo sul computer: `python3 -m http.server` nella cartella, poi apri <http://localhost:8000>.

**Se compare "Impossibile collegarsi al database"**, controlla che `js/config.js` sia copiato bene e che le regole siano pubblicate. Se l'errore parla di `firebasejs`, in `js/store.js` cambia il numero di versione nella riga `const FB = ".../firebasejs/13.4.0/"` con una versione recente (la trovi su <https://firebase.google.com/support/release-notes/js>).
