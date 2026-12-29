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
- In fondo all'intro ci sono due tasti: **VAI A CALCETTO** (partite, voti, giocatori) e **VAI AL NEW SISAL BAR** (le scommesse). L'intro resta finché non ne tocchi uno.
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
- **Forma:** sulle carte c'è una freccia: su se le ultime 3 pagelle sono meglio delle precedenti, giù se sono peggio, dritta se è stabile (doppia inclinazione per i cambi grossi).
- **Squadra del mese:** in home i 5 migliori del mese per media voto, da dicembre 2026, e la pagina **Mesi** con tutti i mesi. Si aggiorna da sola con le date delle partite. In classifica entra chi ha almeno 3 partite col voto nel mese; se non bastano per fare 5, la squadra si completa con chi ne ha giocata almeno una.
- **Classifiche automatiche** (scheda Classifica): media voto, vittorie, % vittorie (minimo 3 presenze), sconfitte, pareggi, serie di vittorie di fila (la più lunga e quella in corso), gol, MVP, presenze e autogol. Si aggiornano da sole dopo ogni partita; a pari merito stessa posizione.
- Lo **storico dall'Excel** (partite da settembre a novembre 2026) si importa con un pulsante dall'area admin.
- **Partite in programma:** l'admin può inserire la partita **prima di giocarla**, con data, ora (di Roma) e durata. Fino al fischio d'inizio in home compare come **Prossima partita**; le **votazioni si aprono da sole a fine partita** (inizio + durata, 60 minuti di base). Resta tutta modificabile dall'admin, prima e dopo.
- **New Sisal Bar** 🎰: il simulatore di scommesse sulle partite in programma, in **Erroz dollars** 💵 (vedi sotto).

## New Sisal Bar

- Ci si arriva dal tasto **VAI AL NEW SISAL BAR** nell'intro o dalla scheda **Sisal Bar** in basso.
- Al bancone c'è il **Presidente Erroz**: ha una frase del giorno e commenta ogni schedina in base alla quota. Le frasi sono in cima a `js/president.js`.
- Si gioca col **proprio giocatore**: lo stesso telefono legato per votare. Chi non l'ha ancora fatto sceglie il nome in **Chi sei?**.
- Ognuno parte con **100 dollars**, **Caccinho 500**. La puntata minima è **1 dollar**. L'admin può cambiare i dollars di partenza di chiunque da **Admin → giocatore → New Sisal Bar**.
- **Quanto giocare:** scrivi i dollars a mano nella schedina (o tocca 1, 5, 10, 20, 50). Una giocata va da 1 a 1000 dollars.
- **Si può andare sotto zero** e continuare a giocare per risalire, fino a **−999**. Se le giocate perse ti portano a −999 si riparte da **−100**. Il ripescaggio scatta solo quando le giocate sono pagate, quindi le puntate ancora in corso restano dovute: chi è a −999 con giocate aperte aspetta che si chiudano.
- **Quote automatiche** appena la partita ha le squadre, ricalcolate ogni volta dallo storico: gol a partita e percentuale di vittorie di ogni giocatore, più quanto variano i gol totali nelle nostre partite (le partite da tanti gol sono tante per tutte e due le squadre):
  - **1 / X / 2**: vince la squadra A, pareggio, vince la squadra B
  - **Doppia chance 1X / X2 / 12**
  - **Gol / No gol**: "Gol" se segnano tutte e due le squadre (a calcetto succede quasi sempre, quindi la quota del Gol è bassissima)
  - **Over / Under gol partita**, da 6,5 a 20,5: gol totali, autogol compresi. In vista le 5 linee più equilibrate, le altre sotto "Tutte le linee"
  - **Ci sarà un autogol?** Sì / No
  - **Over / Under gol marcatore**: tocchi un giocatore e scegli over/under 0,5, 1,5, 2,5, 3,5 o 4,5 gol suoi (gli autogol non contano)
- La quota resta quella del momento in cui giochi. Si gioca **fino al fischio d'inizio**, poi si chiude.
- **Dimezzatore:** chi gioca la partita su cui scommette vince la metà (la quota conta solo per metà del guadagno: 2,00 diventa 1,50). Così non c'è conflitto di interessi. Vale per le giocate dal 19 dicembre 2026.
- **Le vincite arrivano da sole appena escono le pagelle**: quando hanno votato tutti o l'admin chiude la votazione. Se serve pagare prima, l'admin spunta **Paga subito le scommesse** nella modifica partita. Una giocata su un giocatore che poi non è in squadra viene rimborsata, e anche le giocate su una partita cancellata.
- **Multiple:** nella schedina tocca **＋ Aggiungi alla multipla**; in basso compare la barra della multipla con la quota totale. Da 2 a 10 giocate, anche della stessa partita (in una "casella" ne va una sola: per esempio un solo esito, una sola linea di over/under, una sola linea per giocatore). La quota è il prodotto delle quote; se le giocate sono della stessa partita si corregge perché sono legate tra loro (es. "vince Bianchi" e "over 14,5"), e quelle che non possono uscire insieme non si possono giocare. Vince se escono tutte; una giocata rimborsata esce dal conto. Si chiude al fischio d'inizio della prima partita.
- **Classifica del bar:** saldo, più vinto, più perso, più giocate, % di giocate prese (minimo 3) e colpo grosso.
- I dollars sono finti: niente soldi veri, è solo per ridere.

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
1. Apri **Admin**, entra e clicca **+ Nuova partita**. Puoi farlo anche giorni prima: appena ci sono le squadre il bar calcola le quote.
2. Metti data, ora (di Roma), durata e campo, poi assegna ogni giocatore a una squadra con i pulsanti accanto al nome. Sotto la durata vedi fino a quando si scommette e da quando si vota.
3. Usa i contatori − / + per ⚽ gol e 🔴 autogol. Il risultato si calcola da solo, contando anche gli autogol per l'altra squadra; se serve puoi scriverlo a mano.
4. Se vuoi aggiungi **campi personalizzati** e note, poi clicca **Salva**.
5. A partita finita inserisci gol e autogol: il New Sisal Bar paga le giocate da solo quando escono le pagelle. Per pagare prima spunta **Paga subito le scommesse**.
6. Manda il link della partita nel gruppo WhatsApp.

Se manca un giocatore puoi aggiungerlo al volo dalla stessa schermata. Foto, ruolo e gli altri dati li sistemi dopo da **Admin → Giocatori**.

**Giocatori:**
1. Aprono il link oppure la home e toccano la partita.
2. Toccano **Vota i compagni**. La prima volta scelgono il proprio nome in **Chi sei?** e confermano: da lì il telefono è legato a loro e le volte dopo si va dritti al voto.
3. Toccano ogni compagno sul campo e scelgono il voto (da 1 a 10, anche col mezzo voto).
4. Toccano **Invia voti**. Si può votare una volta sola per partita.

**L'admin può correggere tutto, anche le partite passate:** apri la partita → **Modifica partita**. Puoi cambiare squadre, gol, autogol, risultato e campi personalizzati. In **Pagelle e MVP** spunta "Inserisco io le medie" per scrivere le medie a mano (sostituiscono quelle calcolate; lasciando vuoto resta la media dei voti) e scegli l'MVP. Per pubblicare subito le pagelle metti la votazione su **Chiusa**.

**Backup:** Admin → **Scarica backup Excel**. Il primo foglio ("Da compilare") ha lo stesso formato dell'Excel dello storico: Data, Giocatore, Squadra, Voto, Gol, Autogol, Risultato, MVP. Poi ci sono i fogli Partite, Giocatori, Voti, Scommesse e "Backup completo", che contiene tutto il database (anche foto, telefoni legati e impostazioni) per poterlo rimettere com'era. Conviene scaricarlo ogni tanto.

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
| `coins.start` | Erroz dollars di partenza per tutti al New Sisal Bar (100) |
| `coins.special` | Eccezioni per giocatore (Caccinho 500). Si possono cambiare anche da Admin → giocatore |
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
- **Dopo ogni aggiornamento di `firestore.rules`** ricopia il file in Firebase → Firestore Database → Regole → **Pubblica**, altrimenti le nuove funzioni (es. modificare la propria carta o scommettere al New Sisal Bar) danno errore.
- Le regole del database controllano che ognuno giochi solo col proprio giocatore, prima del fischio d'inizio, con puntate intere da 1 a 1000 e quote tra 1,01 e 50. Il saldo invece lo controlla l'app.
- I voti sono anonimi nel sito, ma l'admin li vede nel database Firebase.

---

## Struttura dei file

```
index.html         pagina unica
css/style.css      grafica
js/config.js       ⚙️ impostazioni (l'unico file da toccare)
js/store.js        salvataggio dati (Firebase oppure demo locale)
js/stats.js        calcoli: medie, risultati, schede, controllo "pirla"
js/time.js         orari in fuso di Roma: prima, durante e dopo la partita
js/president.js    il Presidente Erroz al bancone del bar e le sue frasi
js/bets.js         New Sisal Bar: quote, multiple, esiti delle giocate, saldi in Erroz dollars
js/backup.js       backup Excel per l'admin
js/xlsx.js         scrive i file Excel (senza librerie)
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
