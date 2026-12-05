// Facce della squadra (foto date da Nick, usate così come sono).
// Ordine di priorità per la foto di un giocatore:
//   1. foto caricata sulla scheda dopo questa versione (ha photoAt)
//   2. foto della squadra qui sotto
//   3. eventuale foto vecchia della scheda
const F = "assets/faces/";
export const FACES = {
  "h-danzo": F + "danzo.png",
  "mxafck45xwom1v": F + "fili.png",        // Fili - Filippo Pinciroli
  "mxafanr1563d64": F + "fede-dagna.png",  // FedeDagna - Federico Dagna
  "mxaf9xh96sejzv": F + "lollo.png",       // Lollo - Lorenzo Monti
  "mxafaiutsdejgb": F + "ale-dagna.png",   // AleDagna - Alessio Dagna
  "mxafaf5xaiql7h": F + "ferio.png",       // Ferio - Davide Ferioli
  "mxafb2a57begy4": F + "desa.png",        // Desa - Gabriele De Salvo
  "h-brugno": F + "brugno.png",
  "h-luke": F + "luke.png",
  "h-erroz": F + "erroz.png",              // Erroz, anche il Presidente
};
export const PRESIDENT_FACE = F + "erroz.png";

/** Foto da mostrare per il giocatore (stringa vuota se non c'è). */
export function photoOf(p) {
  if (!p) return "";
  if (p.photo && p.photoAt) return p.photo;
  return FACES[p.id] || p.photo || "";
}
