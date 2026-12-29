// Il Presidente Erroz al New Sisal Bar: sta al bancone e commenta le giocate.
import { PRESIDENT_FACE } from "./faces.js";

// Frase al bancone, in cima alla pagina: cambia ogni giorno.
const COUNTER = [
  "Oggi quote sicure. Fidati del presidente.",
  "Quote controllate da me. Stai tranquillo.",
  "Ho visto le squadre. So già tutto.",
  "Si accettano dollars, non lamentele.",
  "Prego, accomodati. Oggi si vince.",
];
// Frasi sulla schedina, in base alla quota (max compreso).
const BY_ODDS = [
  { max: 1.4, lines: ["Quota sicura. Firmo io.", "Questa è già in cassaforte.", "Rischio zero. Parola di presidente."] },
  { max: 2.5, lines: ["Giocata seria. Approvo.", "Ottima scelta, da intenditore.", "L'avrei giocata anch'io."] },
  { max: 6, lines: ["Interessante. Tu vedi lontano.", "Ci vuole fegato. Il presidente apprezza.", "Ne parlavo stamattina col mister."] },
  { max: Infinity, lines: ["Coraggioso. Il bar ringrazia.", "Se esce, il prossimo giro lo offro io.", "Io non ho visto niente."] },
];
const MULTI = ["Una multipla. Finalmente uno serio.", "Tutte sicure, prese una per una.", "Se escono tutte, ti faccio vicepresidente.", "Complimenti. La incornicio al bancone."];

const any = (list) => list[Math.floor(Math.random() * list.length)];
export const lineForOdds = (odds) => any(BY_ODDS.find((b) => odds <= b.max).lines);
export const lineForMulti = () => any(MULTI);

// I gradienti hanno bisogno di id diversi se il presidente è in pagina due volte.
const figure = (id) => `<svg viewBox="0 0 200 214" class="pres-svg" aria-hidden="true"><defs>
<linearGradient id="pres-s${id}" x1="0" x2="1"><stop offset="0" stop-color="#0d1428"/><stop offset=".32" stop-color="#26345c"/><stop offset=".62" stop-color="#1c2747"/><stop offset="1" stop-color="#0a0f20"/></linearGradient>
<linearGradient id="pres-n${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#4a2a20"/><stop offset="1" stop-color="#8f5a45"/></linearGradient>
<linearGradient id="pres-t${id}" x1="0" x2="1"><stop offset="0" stop-color="#8c0e22"/><stop offset=".45" stop-color="#d3203a"/><stop offset="1" stop-color="#7a0b1c"/></linearGradient>
<linearGradient id="pres-c${id}" x1="0" x2="1"><stop offset="0" stop-color="#cdd2e0"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#b9bfd0"/></linearGradient>
<radialGradient id="pres-h${id}" cx=".5" cy=".42" r=".55"><stop offset=".78" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".12"/></radialGradient>
<clipPath id="pres-f${id}"><ellipse cx="100" cy="68" rx="49" ry="58"/></clipPath></defs>
<path d="M4 214C4 172 18 150 50 141L78 131H122L150 141C182 150 196 172 196 214Z" fill="url(#pres-s${id})"/>
<path d="M4 214C4 172 18 150 50 141L78 131" fill="none" stroke="#ff4fa3" stroke-opacity=".55" stroke-width="1.6"/><path d="M196 214C196 172 182 150 150 141L122 131" fill="none" stroke="#8d5bff" stroke-opacity=".6" stroke-width="1.6"/>
<path d="M80 104H120V134L100 152L80 134Z" fill="url(#pres-n${id})"/>
<path d="M78 129L100 214L122 129L100 150Z" fill="url(#pres-c${id})"/>
<path d="M77 126L100 150L86 164L73 133Z" fill="#fff"/><path d="M123 126L100 150L114 164L127 133Z" fill="#dfe3ee"/>
<path d="M94 150H106L109 160L104 166H96L91 160Z" fill="url(#pres-t${id})"/><path d="M96 166H104L110 214H90Z" fill="url(#pres-t${id})"/>
<path d="M72 132L99 214H70L52 176L64 170L54 158Z" fill="#111a33"/><path d="M128 132L101 214H130L148 176L136 170L146 158Z" fill="#0d142a"/>
<path d="M72 132L54 158L64 170L52 176L70 214M128 132L146 158L136 170L148 176L130 214" fill="none" stroke="#48598f" stroke-width="1"/>
<path d="M140 184L160 180L161 184L141 188Z" fill="#f2f4fa"/><circle cx="59" cy="163" r="3" fill="#e8b730"/>
<ellipse cx="100" cy="128" rx="30" ry="9" fill="#000" opacity=".35"/>
<image href="${PRESIDENT_FACE}" x="35.3" y="10" width="117.6" height="133.1" preserveAspectRatio="none" clip-path="url(#pres-f${id})"/><ellipse cx="100" cy="68" rx="49" ry="58" fill="url(#pres-h${id})"/></svg>`;

function bottles() {
  const c = ['#2f7d4a','#a65a24','#c9a23c','#2f5fa8','#8f2433','#5b4ab0'];
  let s = "";
  const H = [44,38,48,40,46,36,44,50,38,45,40,47,42,38];
  for (let i=0;i<14;i++){const x=8+i*25.6,h=H[i],k=c[(i*5+2)%6];s+=`<g transform="translate(${x} ${62-h})"><path d="M5 0H10V${h*.28}C10 ${h*.36} 15 ${h*.36} 15 ${h*.48}V${h}H0V${h*.48}C0 ${h*.36} 5 ${h*.36} 5 ${h*.28}Z" fill="${k}"/><rect x="2" y="${h*.5}" width="2" height="${h*.42}" fill="#fff" opacity=".35"/><rect x="0" y="${h*.62}" width="15" height="${h*.2}" fill="#f7ecd2" opacity=".75"/></g>`}
  return `<svg viewBox="0 0 366 72" preserveAspectRatio="xMidYMid slice" class="pres-shelf"><rect y="0" width="366" height="62" fill="#ff8fd0" opacity=".07"/>${s}<rect y="62" width="366" height="4" fill="#6b4630"/><rect y="66" width="366" height="2" fill="#ffb3dd" opacity=".5"/></svg>`;
}

const bubble = (line) => `<div class="pres-bubble"><p>${line}</p><small>Presidente Erroz</small></div>`;

/** Il bancone in cima al bar. `wallet` è l'HTML del saldo (o vuoto). */
export function presidentCounter(wallet) {
  const line = COUNTER[Math.floor(Date.now() / 864e5) % COUNTER.length];
  return `<div class="pres-scene">${bottles()}<div class="pres-fig">${figure("a")}</div>${bubble(line)}<div class="pres-desk"></div>${wallet}</div>`;
}
/** Il commento dentro la schedina. */
export const presidentSays = (line) => `<div class="pres-says"><div class="pres-av">${figure("b")}</div>${bubble(line)}</div>`;
