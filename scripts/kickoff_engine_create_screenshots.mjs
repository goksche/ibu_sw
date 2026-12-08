/**
 * Kickoff Engine Create screenshots @1440 — Workspace + Simple
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'docs', 'kickoff-engine-create-screenshots');
const FE = process.env.FE_URL || 'http://127.0.0.1:3000';
const API = process.env.API_URL || 'http://localhost:8001/api/v1';

fs.mkdirSync(OUT, { recursive: true });

async function loginToken() {
  const res = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`login ${res.status}: ${JSON.stringify(data)}`);
  return data.access_token || data.token;
}

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const token = await loginToken();

await page.goto(`${FE}/login`, { waitUntil: 'domcontentloaded' });
await page.evaluate((t) => {
  localStorage.setItem('token', t);
  localStorage.setItem('fs-layout-preset', 'kickoff');
}, token);

await page.goto(`${FE}/tournaments/create`, { waitUntil: 'networkidle' });
await page.waitForSelector('.engine-create-page', { timeout: 20000 });
await page.waitForTimeout(800);

const layout = await page.evaluate(() => document.documentElement.dataset.layout);
const hasHatch = await page.evaluate(() => !!document.querySelector('.fs-root'));
const workspaceShot = path.join(OUT, 'kickoff-create-workspace-1440.png');
await page.screenshot({ path: workspaceShot, fullPage: true });

await page.getByRole('button', { name: /^Einfach$/i }).click();
await page.waitForTimeout(500);
const simpleShot = path.join(OUT, 'kickoff-create-simple-1440.png');
await page.screenshot({ path: simpleShot, fullPage: true });

const check = {
  layout,
  hasFsRoot: hasHatch,
  workspace: path.basename(workspaceShot),
  simple: path.basename(simpleShot),
  bodySample: (await page.locator('body').innerText()).slice(0, 240),
};
fs.writeFileSync(path.join(OUT, 'check.json'), JSON.stringify(check, null, 2));
console.log(JSON.stringify(check, null, 2));

await browser.close();

