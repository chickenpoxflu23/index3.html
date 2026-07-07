import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

// Extract the markup inside <body> ... </body> so tests run against the real
// DOM structure used by the app (minus the <script> tag).
const bodyMatch = html.match(/<body[^>]*>([\s\S]*)<\/body>/i);
const bodyInner = bodyMatch[1].replace(/<script[\s\S]*?<\/script>/gi, '');

export function renderApp() {
  document.body.innerHTML = bodyInner;
}
