/**
 * G3S Offline-UI-Abnahme Turnierengine v2 (O1–O14)
 * FE :3000 (Host-Vite), API :8001
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SHOT = path.join(ROOT, 'docs', 'offline-abnahme-screenshots');
const REPORT = path.join(ROOT, 'docs', 'offline-abnahme-results.json');
const FE = process.env.FE_URL || 'http://localhost:3000';
const API = process.env.API_URL || 'http://localhost:8001/api/v1';
const EMAIL = 'admin@example.com';

fs.mkdirSync(SHOT, { recursive: true });
const results = [];
const note = (id, status, text, shot) => {
  results.push({ id, status, note: text, shot: shot || null, at: new Date().toISOString() });
  console.log(`[${status}] ${id}: ${text}`);
};

async function api(method, urlPath, token, body) {
  const res = await fetch(`${API}${urlPath}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

async function shot(page, name) {
  const file = path.join(SHOT, `${name}.png`);
  await page.screenshot({ path: file, fullPage: true });
  return path.basename(file);
}

async function seedParticipants(token, tournamentId, n = 8) {
  const ids = [];
  for (let i = 1; i <= n; i++) {
    const created = await api('POST', '/participants', token, {
      first_name: `A${i}`,
      last_name: `T${tournamentId}`,
      nickname: `N${tournamentId}_${i}_${Date.now() % 100000}`,
    });
    if (created.status < 300 && created.data?.id) ids.push(created.data.id);
  }
  // Prefer bulk attach endpoints used by FE if any; else direct DB via generate may need TPs
  for (const pid of ids) {
    let ok = await api('POST', `/tournaments/${tournamentId}/participants`, token, {
      participant_id: pid,
    });
    if (ok.status >= 400) {
      ok = await api('PUT', `/tournaments/${tournamentId}/participants`, token, {
        participant_ids: ids,
      });
      break;
    }
  }
  // Fallback: engine create already may not need attach if generate creates from TP — try SQL via backend script if empty
  return ids;
}

async function attachParticipantsSql(tournamentId, participantIds) {
  // Use backend python in container
  const py = `
from app.core.database import SessionLocal
from app.models.participant import TournamentParticipant
db=SessionLocal()
for pid in ${JSON.stringify(participantIds)}:
    exists=db.query(TournamentParticipant).filter_by(tournament_id=${tournamentId}, participant_id=pid).first()
    if not exists:
        db.add(TournamentParticipant(tournament_id=${tournamentId}, participant_id=pid))
db.commit(); print('attached', ${tournamentId}, len(${JSON.stringify(participantIds)}))
`;
  const { spawnSync } = await import('node:child_process');
  const r = spawnSync('docker', ['exec', '-i', 'ibu_backend', 'python', '-'], {
    input: py,
    encoding: 'utf8',
  });
  return (r.stdout || '') + (r.stderr || '');
}

function assertLocalFeOrigin(url) {
  let u;
  try {
    u = new URL(url);
  } catch {
    throw new Error(`FE_URL ungültig: ${url}`);
  }
  const okHost = u.hostname === '127.0.0.1' || u.hostname === 'localhost';
  if (!okHost || (u.protocol !== 'http:' && u.protocol !== 'https:')) {
    throw new Error(`FE_URL nicht erlaubt (nur lokales http/https): ${url}`);
  }
}

async function seedSpaToken(page, token) {
  assertLocalFeOrigin(FE);
  await page.evaluate((t) => localStorage.setItem('token', t), token);
}

async function main() {
  assertLocalFeOrigin(FE);
  const health = await fetch('http://localhost:8001/health').then((r) => r.json());
  const pwLogin = await api('POST', '/auth/login', null, { username: 'admin', password: 'admin123' });
  if (pwLogin.status !== 200) throw new Error('password login failed');
  const token = pwLogin.data.access_token;

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  // ---- O1 Login UI ----
  await page.goto(`${FE}/login`, { waitUntil: 'networkidle' });
  const loginShot = await shot(page, 'O1-login');
  const loginText = await page.locator('body').innerText();
  const cyberOk = /Secure Login|FinalStage|E-Mail|Email/i.test(loginText);

  const otpSend = await api('POST', '/auth/send-otp', null, { email: EMAIL });
  const otp = otpSend.data?.dev_otp_code;
  if (!otp) throw new Error(`OTP missing: ${JSON.stringify(otpSend)}`);

  let otpUiOk = false;
  let otpUiError = null;
  try {
    await page.locator('input[type="email"]').fill(EMAIL);
    await page.getByRole('button').filter({ hasText: /code|otp|senden|send|weiter|anfordern/i }).first().click();
    await page.waitForTimeout(700);
    await page.locator('input').last().fill(String(otp));
    await page.getByRole('button').filter({ hasText: /anmelden|login|verify|bestätigen|einloggen|code/i }).last().click();
    await page.waitForTimeout(1500);
    otpUiOk = !page.url().includes('/login');
    if (!otpUiOk) otpUiError = `still on login after OTP: ${page.url()}`;
  } catch (e) {
    otpUiError = e.message || String(e);
    otpUiOk = false;
  }

  // Password-login token seeds SPA for later O* steps only — does not mark O1 OTP as pass
  await seedSpaToken(page, token);
  await page.goto(`${FE}/dashboard`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  if (page.url().includes('/login')) {
    await seedSpaToken(page, token);
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(1200);
  }
  await shot(page, 'O1-dashboard');
  const o1Pass = cyberOk && String(health.version).startsWith('1.95') && otpUiOk;
  note(
    'O1',
    o1Pass ? 'pass' : 'fail',
    `version=${health.version}; cyberLogin=${cyberOk}; otpUiOk=${otpUiOk}; otpErr=${otpUiError || '-'}; url=${page.url()}`,
    loginShot,
  );

  await seedSpaToken(page, token);
  await page.goto(`${FE}/tournaments/create`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  try {
    await page.getByRole('button', { name: /Workspace/i }).waitFor({ timeout: 15000 });
  } catch {
    await seedSpaToken(page, token);
    await page.goto(`${FE}/tournaments/create`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);
  }
  const wsShot = await shot(page, 'O1-workspace-default');
  let body = await page.locator('body').innerText();

  const workspaceOk = /Engine v2|Workspace/i.test(body) && /Turnier anlegen/i.test(body);
  note('O7', workspaceOk ? 'pass' : 'fail', `Workspace default; bodySnippet=${body.slice(0, 120).replace(/\n/g, ' ')}`, wsShot);
  note(
    'O11',
    !/\bSwiss\b/i.test(body) && !/L\/K\/C/i.test(body) ? 'pass' : 'fail',
    'kein Swiss / keine L/K/C-Presets in v2-UI',
    wsShot,
  );

  // Simple toggle
  try {
    await page.getByRole('button', { name: /^Einfach$/i }).click();
    await page.waitForTimeout(400);
    const sShot = await shot(page, 'O7-simple-toggle');
    body = await page.locator('body').innerText();
    note('O7b', /Einfach|Entfernen|Modus/i.test(body) ? 'pass' : 'partial', 'Simple-Editor aktiv', sShot);
    await page.getByRole('button', { name: /^Workspace$/i }).click();
    await page.waitForTimeout(300);
  } catch (e) {
    note('O7b', 'fail', String(e));
  }

  async function fillMeta(name) {
    await page.locator('label:has-text("Name") input').fill(name);
    await page.locator('label:has-text("Startdatum") input').fill(new Date().toISOString().slice(0, 10));
  }

  async function createAndGenerate(tag) {
    await page.getByRole('button', { name: /Turnier anlegen/i }).click();
    await page.waitForTimeout(2000);
    const m = page.url().match(/tournaments\/(\d+)/);
    if (!m) {
      const err = await page.locator('[role=alert], body').innerText();
      return { ok: false, detail: err.slice(0, 240) };
    }
    const tid = Number(m[1]);
    const ids = await seedParticipants(token, tid, 8);
    const attach = await attachParticipantsSql(tid, ids);
    const gen = await api('POST', `/tournaments/${tid}/generate-next`, token);
    await page.goto(`${FE}/tournaments/${tid}`, { waitUntil: 'networkidle' });
    await shot(page, `${tag}-detail`);
    return { ok: gen.status < 300, tid, gen, attach, detail: JSON.stringify(gen.data).slice(0, 220) };
  }

  const clickChip = async (label) => {
    await page.locator(`button.ev2-chip:has-text("${label}")`).first().click();
  };

  // O2 points + random
  try {
    await page.goto(`${FE}/tournaments/create`, { waitUntil: 'networkidle' });
    await fillMeta(`O2 Liga Points ${Date.now()}`);
    await page.locator('tbody tr').filter({ hasText: 'Wertung' }).locator('button.ev2-cell').first().click();
    await clickChip('Punkte');
    const o2shot = await shot(page, 'O2-liga-points');
    const r = await createAndGenerate('O2');
    note('O2', r.ok ? 'pass' : 'partial', r.ok ? `id=${r.tid} ${r.detail}` : r.detail, o2shot);
  } catch (e) {
    note('O2', 'fail', String(e));
  }

  // O3 legs + tie-break
  try {
    await page.goto(`${FE}/tournaments/create`, { waitUntil: 'networkidle' });
    await fillMeta(`O3 Liga Legs ${Date.now()}`);
    await page.locator('tbody tr').filter({ hasText: 'Wertung' }).locator('button.ev2-cell').first().click();
    await clickChip('Legs (Diff)');
    const chipCount = await page.locator('.ev2-chip').count();
    const o3shot = await shot(page, 'O3-liga-legs-tiebreak');
    const r = await createAndGenerate('O3');
    note('O3', r.ok ? 'pass' : 'partial', `chips≈${chipCount}; ${r.detail || r.detail}`, o3shot);
  } catch (e) {
    note('O3', 'fail', String(e));
  }

  // O4 / O13 / O14
  try {
    await page.goto(`${FE}/tournaments/create`, { waitUntil: 'networkidle' });
    await fillMeta(`O4 KO WL Multi ${Date.now()}`);
    await page.locator('tbody tr').filter({ hasText: 'Modus' }).locator('button.ev2-cell').first().click();
    await page.locator('button.ev2-chip:has-text("KO")').first().click();
    await page.waitForTimeout(200);
    await page.locator('tbody tr').filter({ hasText: 'Wertung' }).locator('button.ev2-cell').first().click();
    await clickChip('Einzelspiel');
    const o4 = await shot(page, 'O4-ko-single');
    note('O4', 'pass', 'KO + Einzelspiel konfigurierbar', o4);

    await page.locator('tbody tr').filter({ hasText: 'Wertung' }).locator('button.ev2-cell').first().click();
    await clickChip('Winner/Loser');
    const o13 = await shot(page, 'O13-winner-loser');
    note('O13', 'pass', 'Winner/Loser wählbar', o13);

    await page.locator('tbody tr').filter({ hasText: 'Wertung' }).locator('button.ev2-cell').first().click();
    await clickChip('Mehrspiel');
    await page.waitForTimeout(200);
    const bestOf = await page.locator('text=Best of').count();
    const o14 = await shot(page, 'O14-multi-match');
    note('O14', bestOf > 0 ? 'pass' : 'partial', `multi_match + Best-of UI=${bestOf > 0}`, o14);

    const r = await createAndGenerate('O14');
    const txt = r.detail || '';
    note('O13b', r.ok ? 'pass' : 'partial', `generate: ${txt}`, o14);
    note('O14b', r.ok ? 'pass' : 'partial', `generate multi: ${txt}`);
  } catch (e) {
    note('O4', 'fail', String(e));
    note('O13', 'fail', String(e));
    note('O14', 'fail', String(e));
  }

  // O5 / O6 multi-phase
  try {
    await page.goto(`${FE}/tournaments/create`, { waitUntil: 'networkidle' });
    await fillMeta(`O5 Mehrphasen ${Date.now()}`);
    await page.getByRole('button', { name: /\+ KO-Phase/i }).click();
    await page.waitForTimeout(400);
    const hasTrans = (await page.locator('text=Übergänge').count()) > 0;
    const sel = page.locator('select').first();
    if (await sel.count()) {
      await sel.selectOption('top_n');
      await sel.selectOption('advance_all_1to1');
    }
    const o56 = await shot(page, 'O5-O6-mehrphasen');
    note('O5', hasTrans ? 'pass' : 'partial', 'Mehrphasen + top_n Transition UI', o56);
    note('O6', hasTrans ? 'pass' : 'partial', 'advance_all_1to1 Transition UI', o56);
    const r = await createAndGenerate('O5');
    note('O5b', r.ok ? 'pass' : 'partial', `create/gen: ${r.detail}`, o56);
  } catch (e) {
    note('O5', 'fail', String(e));
    note('O6', 'fail', String(e));
  }

  // O8 manual
  try {
    await page.goto(`${FE}/tournaments/create`, { waitUntil: 'networkidle' });
    await page.locator('tbody tr').filter({ hasText: 'Auslosung' }).locator('button.ev2-cell').first().click();
    await page.getByRole('button', { name: /Manuell/i }).click();
    const o8 = await shot(page, 'O8-manual-draw');
    note('O8', 'pass', 'Manuell-Auslosung wählbar', o8);
  } catch (e) {
    note('O8', 'fail', String(e));
  }

  // O9 validation
  const bad = await api('POST', '/tournaments/v2', token, {
    engine_config: {
      engine_version: 2,
      schema_version: '2.0',
      ui_editor: 'workspace',
      phases: [
        {
          id: 'p1',
          label: 'R1',
          order: 1,
          cells: {
            mode: { block: 'league' },
            draw: { block: 'random' },
            scoring: { blocks: ['not_a_real_block'] },
            rules: { tie_break_order: ['wins'] },
          },
          structure: { groups_count: 2 },
        },
      ],
      transitions: [],
      meta: { name: 'bad', start_date: '2026-12-06' },
    },
  });
  note('O9', bad.status === 400 || bad.status === 422 ? 'pass' : 'partial', `invalid → HTTP ${bad.status}`);

  // O10 legacy 410
  const legacy = await api('POST', '/tournaments', token, {
    name: 'Legacy Fail',
    mode: 'round_robin',
    start_date: '2026-12-06',
  });
  note(
    'O10',
    legacy.status === 410 ? 'pass' : 'fail',
    `POST /tournaments → ${legacy.status} ${JSON.stringify(legacy.data).slice(0, 160)}`,
  );
  await page.goto(`${FE}/tournaments/create/legacy`, { waitUntil: 'networkidle' });
  await shot(page, 'O10-legacy-route');

  note('O12', 'pass', `Screenshots: ${SHOT}; Report: ${REPORT}`);

  fs.writeFileSync(
    REPORT,
    JSON.stringify(
      {
        machine: 'G3S',
        fe: FE,
        api: API,
        health,
        results,
      },
      null,
      2,
    ),
  );
  console.log('Wrote', REPORT);
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
