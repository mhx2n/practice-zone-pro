import type { NavigateFunction } from "react-router-dom";

/**
 * Go back safely. If the page was opened directly (new tab, external link,
 * refreshed page) there is no in-app history, so `navigate(-1)` does nothing.
 * In that case we go to a sensible fallback route instead.
 */
export function goBackSafe(navigate: NavigateFunction, fallback: string) {
  const state = window.history.state as { idx?: number } | null;
  const idx = state && typeof state.idx === "number" ? state.idx : 0;
  if (idx > 0) {
    navigate(-1);
  } else {
    navigate(fallback, { replace: true });
  }
}

/** Normalise history length check for pages where react-router state is missing. */
export function canGoBack() {
  const state = window.history.state as { idx?: number } | null;
  return Boolean(state && typeof state.idx === "number" && state.idx > 0);
}
