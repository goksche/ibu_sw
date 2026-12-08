import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

const OUT = path.resolve('docs/offline-abnahme-screenshots');
const BASE = 'http://127.0.0.1:3000';
const API = 'http://127.0.0.1:8001';

fs.mkdirSync(OUT, { recursive: true });

async function ensureLogin(page) {
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
  // Dev bypass button or auto
  const bypass = page.getByRole('button', { name: /bypass|dev|ohne otp|weiter ohne/i }).first();
  if (await bypass.count()) {
    await bypass.click();
    await page.waitForTimeout(800);
  }
  // If still on login, try programmatic
  if (page.url().includes('/login')) {
    await page.evaluate(async (api) => {
      const res = await fetch(`${api}/api/v1/auth/dev-bypass`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      const data = await res.json();
      if (data?.access_token) {
        localStorage.setItem('token', data.access_token);
        localStorage.setItem('access_token', data.access_token);
      }
    }, API);
    await page.goto(`${BASE}/tournaments`, { waitUntil: 'networkidle' });
  }
}

async function pickTournamentId(page) {
  await page.goto(`${BASE}/tournaments`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  const link = page.locator('a[href*="/tournaments/"]').first();
  if (await link.count()) {
    const href = await link.getAttribute('href');
    const m = href && href.match(/\/tournaments\/(\d+)/);
    if (m) return m[1];
  }
  // fallback via API with token from storage
  const id = await page.evaluate(async (api) => {
    const token = localStorage.getItem('token') || localStorage.getItem('access_token');
    const res = await fetch(`${api}/api/v1/tournaments`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    const data = await res.json();
    const list = Array.isArray(data) ? data : data?.items || data?.tournaments || [];
    return list[0]?.id || 1;
  }, API);
  return String(id);
}

async function shot(page, name, width) {
  await page.setViewportSize({ width, height: width <= 400 ? 844 : 1100 });
  await page.waitForTimeout(600);
  // measure computed styles for report
  const metrics = await page.evaluate(() => {
    const h2 = document.querySelector('.kickoff-tab-h2, .kickoff-tab-h2-sm, h2');
    const card = document.querySelector('.kickoff-tab-card, .kickoff-detail-panel');
    const btn = document.querySelector('.kickoff-tab-btn-primary, .kickoff-tab-btn-cyan, .kickoff-tab-toggle-btn, .kickoff-detail-btn-primary');
    const nameEl = document.querySelector('.kickoff-tab-participant-name, .kickoff-tab-match-player, .kickoff-tab-standings-player, .kickoff-tab-group-member-name');
    const grid = document.querySelector('.kickoff-tab-participant-grid, .kickoff-tab-groups-grid, .kickoff-tab-tables-grid');
    const cs = (el) => (el ? getComputedStyle(el) : null);
    const h2cs = cs(h2);
    const cardcs = cs(card);
    const btncs = cs(btn);
    const namecs = cs(nameEl);
    const gridcs = cs(grid);
    return {
      h2Size: h2cs?.fontSize || null,
      cardBorderTop: cardcs?.borderTopColor || null,
      cardPadding: cardcs ? `${cardcs.paddingTop} ${cardcs.paddingRight} ${cardcs.paddingBottom} ${cardcs.paddingLeft}` : null,
      btnHeight: btncs?.height || null,
      nameSize: namecs?.fontSize || null,
      gridGap: gridcs?.gap || gridcs?.rowGap || null,
      scrollOk: document.scrollingElement
        ? document.scrollingElement.scrollWidth <= window.innerWidth + 1
        : null,
    };
  });
  const file = path.join(OUT, `${name}-${width}.png`);
  await page.screenshot({ path: file, fullPage: true });
  return { file, metrics };
}

const tabs = [
  { key: 'k4-teilnehmer', tab: 'participants' },
  { key: 'k5-gruppen', tab: 'groups' },
  { key: 'k6-gruppenspiele', tab: 'group_matches' },
  { key: 'k7-tabellen', tab: 'tables' },
  { key: 'k8-ko', tab: 'ko' },
];

const report = [];

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
try {
  await ensureLogin(page);
  const tid = await pickTournamentId(page);
  console.log('tournament', tid);

  for (const t of tabs) {
    await page.goto(`${BASE}/tournaments/${tid}?tab=${t.tab}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(900);
    const r1440 = await shot(page, `kickoff-tabs-${t.key}`, 1440);
    const r390 = await shot(page, `kickoff-tabs-${t.key}`, 390);
    report.push({ tab: t.key, tournamentId: tid, desktop: r1440, mobile: r390 });
    console.log('done', t.key);
  }
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  await browser.close();
}

fs.writeFileSync(path.join(OUT, 'kickoff-tabs-k4-k8-metrics.json'), JSON.stringify(report, null, 2));
console.log('wrote metrics');
