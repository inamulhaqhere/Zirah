/**
 * Inline, render-blocking theme bootstrap.
 *
 * Runs before the first paint so the `data-theme` attribute is already on
 * `<html>` when the stylesheet resolves, which avoids a flash of the wrong
 * theme. It is intentionally inline (not a module) so no extra request delays
 * it; the try/catch covers Safari private mode, where `localStorage` throws.
 */
const THEME_SCRIPT = `!function(){try{var s=localStorage.getItem("zirah-theme");var p=window.matchMedia("(prefers-color-scheme: dark)").matches;var t=s==="light"||s==="sepia"||s==="dark"?s:(p?"dark":"light");var r=document.documentElement;r.dataset.theme=t;r.style.colorScheme=t==="dark"?"dark":"light"}catch(e){}}();`;

export function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />;
}
