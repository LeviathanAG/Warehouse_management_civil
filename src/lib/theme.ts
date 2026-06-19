export type Theme = "dark" | "light";
const KEY = "cw.theme";

export function getTheme(): Theme {
  return (localStorage.getItem(KEY) as Theme) || "dark";
}

export function applyTheme(t: Theme) {
  document.documentElement.setAttribute("data-theme", t);
  localStorage.setItem(KEY, t);
}

export function initTheme() {
  applyTheme(getTheme());
}
