// Orari delle partite, sempre col fuso di Roma (anche se il telefono è altrove).
// Una partita ha data + ora di inizio (ora di Roma) + durata in minuti.
//   prima dell'inizio  -> "upcoming" (in programma: si scommette)
//   durante            -> "live"     (in corso)
//   dopo la fine       -> "ended"    (finita: si vota)
export const TZ = "Europe/Rome";
export const DEFAULT_TIME = "21:00";
export const DEFAULT_DURATION = 60;

const fmtParts = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
});
function offsetAt(utcMs) {
  const p = Object.fromEntries(fmtParts.formatToParts(new Date(utcMs)).map((x) => [x.type, x.value]));
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
  return asUtc - Math.floor(utcMs / 1000) * 1000;
}
/** "2026-12-13" + "21:00" (ora di Roma) -> millisecondi UTC. */
export function romeToUtc(date, time) {
  const [y, mo, d] = String(date).split("-").map(Number);
  const [h, mi] = String(time || "00:00").split(":").map(Number);
  const guess = Date.UTC(y, mo - 1, d, h || 0, mi || 0);
  const first = guess - offsetAt(guess);
  return guess - offsetAt(first);
}
/** Oggi a Roma, "YYYY-MM-DD". */
export function romeToday() {
  const p = Object.fromEntries(fmtParts.formatToParts(new Date()).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}

/** Inizio e fine della partita in ms. Senza ora: inizia e finisce a mezzanotte di quel giorno. */
export function matchTimes(m) {
  if (!m?.date) return { start: 0, end: 0 };
  const start = romeToUtc(m.date, m.time || "00:00");
  const dur = m.time ? (+m.duration || DEFAULT_DURATION) : 0;
  return { start, end: start + dur * 60000 };
}
export function phase(m, now = Date.now()) {
  if (m?.imported) return "ended";
  const { start, end } = matchTimes(m);
  return now < start ? "upcoming" : now < end ? "live" : "ended";
}
export const isEnded = (m) => phase(m) === "ended";

/** Ora in formato "21:00" (fuso di Roma). */
export const hhmm = (ms) => new Date(ms).toLocaleTimeString("it-IT", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
/** "sab 13 dic, 22:00" (fuso di Roma). */
export const whenLabel = (ms) =>
  new Date(ms).toLocaleDateString("it-IT", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" }) + ", " + hhmm(ms);
/** "tra 2 g 3 h", "tra 45 min" */
export function countdown(ms, now = Date.now()) {
  let s = Math.max(0, Math.round((ms - now) / 60000));
  const d = Math.floor(s / 1440); s -= d * 1440;
  const h = Math.floor(s / 60); const mi = s - h * 60;
  if (d) return `tra ${d} g${h ? " " + h + " h" : ""}`;
  if (h) return `tra ${h} h${mi ? " " + mi + " min" : ""}`;
  return mi ? `tra ${mi} min` : "a momenti";
}
