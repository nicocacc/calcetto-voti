// Tema chiaro / scuro / come il sistema. La scelta resta sul dispositivo.
const KEY = "nm-theme";
const ORDER = ["system", "light", "dark"];
const mq = window.matchMedia("(prefers-color-scheme: light)");

export const themePref = () => localStorage.getItem(KEY) || "system";
export const themeIcon = () => ({ system: "◐", light: "☀", dark: "☾" })[themePref()];

export function applyTheme() {
  const pref = themePref();
  const resolved = pref === "system" ? (mq.matches ? "light" : "dark") : pref;
  document.documentElement.dataset.theme = resolved;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", resolved === "light" ? "#f2f6f0" : "#07120d");
}
export function cycleTheme() {
  const next = ORDER[(ORDER.indexOf(themePref()) + 1) % ORDER.length];
  localStorage.setItem(KEY, next);
  applyTheme();
  return next;
}
mq.addEventListener?.("change", applyTheme);
applyTheme();
