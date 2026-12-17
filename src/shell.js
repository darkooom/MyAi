/**
 * The page itself. Used twice: by the build, and by the app when it wraps a
 * finished AI into a file of its own. The policy forbids every connection, so
 * nothing anyone teaches can leave the device.
 */
const POLICY =
  "default-src 'none'; script-src 'unsafe-inline' blob:; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; " +
  "media-src blob:; worker-src blob:; connect-src 'none'; base-uri 'none'; form-action 'none'";

const text = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export const shell = ({ title, css, js, carried = "" }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${POLICY}">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="dark">
<meta name="theme-color" content="#0b1a20">
<meta name="description" content="Train your own AI. In the browser, on your device, without any prior knowledge.">
<title>${text(title)}</title>
<style id="look">${css}</style>
</head>
<body>
<canvas id="stage" aria-hidden="true"></canvas>
<div id="names" aria-hidden="true"></div>
<div id="app"></div>
<noscript>MyAi needs JavaScript.</noscript>
<script type="application/json" id="carried">${carried.replace(/</g, "\\u003c")}</script>
<script id="core">${js}</script>
</body>
</html>
`;
