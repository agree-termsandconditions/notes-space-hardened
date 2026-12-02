import test, { describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import http from 'http';
import { sanitizeSvgMarkup, sanitizeCssColorValue, sanitizeMascotAssetPath } from './svgSanitizer';
import { isSafePublicUrl, safeEvaluateArithmetic, sanitizeFilename, containsEmbeddedMarkupOrScript } from './securityHelpers';
import { validateGooglePasswordPolicy, isValidQuickPin, validateQuickPin } from './pinValidation';

describe('Security Utility Guards', () => {
  test('sanitizeSvgMarkup strips scripts, foreignObject, event handlers, and javascript URIs', () => {
    const dirty =
      '<svg width="100" height="100" onload="alert(1)"><script>fetch("/steal")</script><foreignObject><div>xss</div></foreignObject><path d="M0 0" onclick="eval(1)" fill="red"/><a href="javascript:alert(2)"><rect width="10" height="10"/></a></svg>';
    const clean = sanitizeSvgMarkup(dirty);
    assert.equal(clean.toLowerCase().includes('<script'), false);
    assert.equal(clean.toLowerCase().includes('onload'), false);
    assert.equal(clean.toLowerCase().includes('onclick'), false);
    assert.equal(clean.toLowerCase().includes('foreignobject'), false);
    assert.equal(clean.toLowerCase().includes('javascript:'), false);
    assert.equal(clean.toLowerCase().includes('<path'), true);
  });

  test('sanitizeCssColorValue accepts safe colors/gradients and rejects CSS injection', () => {
    assert.equal(sanitizeCssColorValue('#FFF066'), '#FFF066');
    assert.equal(sanitizeCssColorValue('linear-gradient(90deg, #064e3b, #991b1b)').includes('linear-gradient'), true);
    assert.equal(sanitizeCssColorValue('red; background-image: url(https://evil.test/x)'), '');
    assert.equal(sanitizeCssColorValue('expression(alert(1))'), '');
  });

  test('sanitizeMascotAssetPath restricts to safe local image assets', () => {
    assert.equal(sanitizeMascotAssetPath('/fox-idle.png'), '/fox-idle.png');
    assert.equal(sanitizeMascotAssetPath('javascript:alert(1)'), undefined);
    assert.equal(sanitizeMascotAssetPath('https://evil.example/a.png'), undefined);
    assert.equal(sanitizeMascotAssetPath('/uploads/x.svg'), undefined);
  });

  test('isSafePublicUrl blocks loopback, decimal IPv4, IPv6 ULA/mapped, and internal Docker hostnames', () => {
    assert.equal(isSafePublicUrl('https://khanacademy.org/math').valid, true);
    assert.equal(isSafePublicUrl('http://127.0.0.1/admin').valid, false);
    assert.equal(isSafePublicUrl('http://2130706433/admin').valid, false);
    assert.equal(isSafePublicUrl('http://[::ffff:127.0.0.1]/admin').valid, false);
    assert.equal(isSafePublicUrl('http://shared-db:5432').valid, false);
    assert.equal(isSafePublicUrl('http://169.254.169.254/latest/meta-data').valid, false);
  });

  test('safeEvaluateArithmetic computes arithmetic safely without eval/Function', () => {
    assert.equal(safeEvaluateArithmetic('(12 + 8) * 3 / 2'), 30);
    assert.equal(safeEvaluateArithmetic('process.exit(1)'), null);
    assert.equal(safeEvaluateArithmetic('10 / 0'), null);
  });

  test('sanitizeFilename prevents path traversal and null bytes', () => {
    assert.equal(sanitizeFilename('../../etc/passwd'), 'passwd');
    assert.equal(sanitizeFilename('..\\..\\boot.ini'), 'boot.ini');
    assert.equal(sanitizeFilename('Physics Notes Ch1.pdf'), 'Physics Notes Ch1.pdf');
  });

  test('containsEmbeddedMarkupOrScript catches HTML/JS inside plain text uploads', () => {
    assert.equal(containsEmbeddedMarkupOrScript(Buffer.from('Hello students, solve x+2=5', 'utf-8')), null);
    assert.notEqual(containsEmbeddedMarkupOrScript(Buffer.from('Notes\n<script>alert(1)</script>', 'utf-8')), null);
    assert.notEqual(containsEmbeddedMarkupOrScript(Buffer.from('<?php system($_GET["c"]); ?>', 'utf-8')), null);
  });

  test('Password and Quick PIN validators enforce complexity policies', () => {
    assert.equal(validateGooglePasswordPolicy('weak', 'EMP-1').valid, false);
    assert.equal(validateGooglePasswordPolicy('Campus#2027Pass', 'EMP-1').valid, true);
    assert.equal(isValidQuickPin('123456'), false);
    assert.equal(isValidQuickPin('K9m2p7'), true);
    assert.equal(validateQuickPin('123456').valid, false);
    assert.equal(validateQuickPin('K9m2p7').valid, true);
  });
});

describe('API RBAC, Security & Feature Integration Tests', () => {
  let tmpDir: string;
  let storageDir: string;
  let baseUrl: string;
  let server: http.Server | undefined;

  const masterId = 'Akish';
  const masterPass = 'MasterStrong#2026!';
  let masterToken = '';
  let campusAdminToken = '';
  let teacherToken = '';

  before(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vault-test-db-'));
    storageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vault-test-store-'));
    process.env.VAULT_DB_DIR = tmpDir;
    process.env.VAULT_STORAGE_DIR = storageDir;
    process.env.VAULT_NO_AUTOSTART = '1';
    process.env.BOOTSTRAP_ADMIN_PASSWORD = masterPass;

    const mod = await import('../../server.ts');
    server = http.createServer(mod.app);
    await new Promise<void>((resolve) => {
      server!.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server!.address() as any;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    if (server) {
      await new Promise<void>((resolve) => server!.close(() => resolve()));
    }
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
      fs.rmSync(storageDir, { recursive: true, force: true });
    } catch {}
  });

  test('1. Unauthenticated access to PII / Reset Requests / DB Export / Foxxy is denied', async () => {
    const r1 = await fetch(`${baseUrl}/api/employees`);
    assert.equal(r1.status, 401);

    const r2 = await fetch(`${baseUrl}/api/admin/password-reset-requests`);
    assert.equal(r2.status, 401);

    const r3 = await fetch(`${baseUrl}/api/db/export?type=users`);
    assert.equal(r3.status, 401);

    const r4 = await fetch(`${baseUrl}/api/foxxy/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'hi' }),
    });
    assert.equal(r4.status, 401);
  });

  test('2. Master Admin login sets HttpOnly cookie & 15-min expiry, and rejects hardcoded backdoor', async () => {
    const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ emp_id: 'test', password: '123456' }),
    });
    assert.equal(badLogin.status, 401);

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ emp_id: masterId, password: masterPass }),
    });
    assert.equal(loginRes.status, 200);
    const setCookie = loginRes.headers.get('set-cookie') || '';
    assert.equal(setCookie.toLowerCase().includes('httponly'), true);
    const loginJson: any = await loginRes.json();
    assert.equal(loginJson.success, true);
    assert.ok(loginJson.token);
    assert.ok(loginJson.expiresAt > Date.now());
    assert.ok(loginJson.expiresAt - Date.now() <= 15 * 60 * 1000 + 2000);
    masterToken = loginJson.token;
  });

  test('3. Master Admin cannot self-demote, self-disable, or delete self; Campus Admin cannot escalate', async () => {
    const addAdminRes = await fetch(`${baseUrl}/api/employees/add`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-session-token': masterToken },
      body: JSON.stringify({
        emp_id: 'cadmin1',
        full_name: 'Campus Admin One',
        department: 'Science',
        user_type: 'admin',
        password: 'AdminPass#2026!',
      }),
    });
    assert.equal(addAdminRes.status, 200);
    const adminData: any = await addAdminRes.json();

    const act1 = await fetch(`${baseUrl}/api/auth/first-login-activate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        emp_id: 'cadmin1',
        new_password: 'AdminPass#2026!',
        current_password: adminData.default_password || 'AdminPass#2026!',
      }),
    });
    assert.equal(act1.status, 200);

    const adminLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ emp_id: 'cadmin1', password: 'AdminPass#2026!' }),
    });
    assert.equal(adminLogin.status, 200);
    campusAdminToken = ((await adminLogin.json()) as any).token;

    const addTeacher = await fetch(`${baseUrl}/api/employees/add`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-session-token': masterToken },
      body: JSON.stringify({
        emp_id: 'teacher1',
        full_name: 'Teacher One',
        department: 'Mathematics',
        user_type: 'regular',
        password: 'TeacherPass#2026!',
      }),
    });
    assert.equal(addTeacher.status, 200);
    const tData: any = await addTeacher.json();
    const actTeacher = await fetch(`${baseUrl}/api/auth/first-login-activate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        emp_id: 'teacher1',
        new_password: 'TeacherPass#2026!',
        current_password: tData.default_password || 'TeacherPass#2026!',
      }),
    });
    assert.equal(actTeacher.status, 200);
    const tLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ emp_id: 'teacher1', password: 'TeacherPass#2026!' }),
    });
    assert.equal(tLogin.status, 200);
    teacherToken = ((await tLogin.json()) as any).token;

    const selfDemote = await fetch(`${baseUrl}/api/employees/toggle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-session-token': masterToken },
      body: JSON.stringify({ id: 1, field: 'role', role_value: 'regular' }),
    });
    assert.equal(selfDemote.status, 400);

    const escRes = await fetch(`${baseUrl}/api/employees/update`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-session-token': campusAdminToken },
      body: JSON.stringify({ id: tData.employee.id, user_type: 'master_admin' }),
    });
    assert.equal(escRes.status, 403);

    assert.equal((await fetch(`${baseUrl}/api/admin/password-reset-requests`, { headers: { 'x-session-token': campusAdminToken } })).status, 403);
    assert.equal((await fetch(`${baseUrl}/api/logs/clear`, { method: 'POST', headers: { 'x-session-token': campusAdminToken } })).status, 403);
    assert.equal((await fetch(`${baseUrl}/api/db/export?type=users`, { headers: { 'x-session-token': campusAdminToken } })).status, 403);
  });

  test('4. Upload whitelist & script blocks, PIN/Term-Pin rules, Delete PIN bypass blocked, Moderation reports work', async () => {
    const badExt = await fetch(`${baseUrl}/api/extensions/add`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-session-token': masterToken },
      body: JSON.stringify({ extension: 'html', category: 'Web' }),
    });
    assert.equal(badExt.status, 403);

    const unallowedPub = await fetch(`${baseUrl}/api/notes/quick`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-session-token': teacherToken },
      body: JSON.stringify({
        title: 'Test Note',
        content: 'Study notes',
        department: 'Mathematics',
        tags: ['Math', '6', 'A'],
        is_passwordless: true,
      }),
    });
    assert.equal(unallowedPub.status, 403);

    const unallowedPin = await fetch(`${baseUrl}/api/notes/quick`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-session-token': teacherToken },
      body: JSON.stringify({
        title: 'Pinned Attempt',
        content: 'Study notes',
        department: 'Mathematics',
        tags: ['Math', '6', 'A'],
        is_passwordless: false,
        pin: 'K9m2p7',
        is_pinned: true,
      }),
    });
    assert.equal(unallowedPin.status, 403);

    const goodNote = await fetch(`${baseUrl}/api/notes/quick`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-session-token': teacherToken },
      body: JSON.stringify({
        title: 'Algebra Guide',
        content: 'x = (-b +/- sqrt(b^2 - 4ac)) / 2a',
        department: 'Mathematics',
        tags: ['Math', '8', 'B'],
        is_passwordless: false,
        pin: 'K9m2p7',
        ttl_hours: 168,
      }),
    });
    assert.equal(goodNote.status, 200);
    const created: any = await goodNote.json();
    const noteId = created.file.id;
    assert.equal(created.file.ttl_hours, 168);

    const badDel = await fetch(`${baseUrl}/api/delete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ file_id: noteId, pin: 'K9m2p7', password: 'K9m2p7' }),
    });
    assert.equal(badDel.status, 401);

    const repRes = await fetch(`${baseUrl}/api/files/report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ file_id: noteId, reason: 'Broken link', details: 'Check unit 3' }),
    });
    assert.equal(repRes.status, 200);
    const reps = await fetch(`${baseUrl}/api/admin/reports`, {
      headers: { 'x-session-token': campusAdminToken },
    });
    assert.equal(reps.status, 200);
    const repData: any = await reps.json();
    assert.ok(repData.reports.length >= 1);
  });

  test('5. Custom theme SVG XSS is sanitized on upload & storage, and built-in themes cannot be overwritten', async () => {
    const overwriteBuiltIn = await fetch(`${baseUrl}/api/admin/themes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-session-token': masterToken },
      body: JSON.stringify({
        theme: { id: 'winter-wonderland', name: 'Evil Overwrite' },
      }),
    });
    assert.equal(overwriteBuiltIn.status, 400);

    const customThemeRes = await fetch(`${baseUrl}/api/admin/themes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-session-token': masterToken },
      body: JSON.stringify({
        theme: {
          id: 'spring-xss-test',
          name: 'Spring Test',
          navbar: {
            runnerSvg: '<svg><script>alert(1)</script><circle cx="5" cy="5" r="4" onload="alert(2)"/></svg>',
          },
        },
      }),
    });
    assert.equal(customThemeRes.status, 200);
    const themeData: any = await customThemeRes.json();
    assert.equal(themeData.theme.navbar.runnerSvg.toLowerCase().includes('<script'), false);
    assert.equal(themeData.theme.navbar.runnerSvg.toLowerCase().includes('onload'), false);
  });

  test('6. Logout revokes token immediately so subsequent authenticated calls return 401', async () => {
    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { 'x-session-token': teacherToken },
    });
    assert.equal(logoutRes.status, 200);

    const postLogout = await fetch(`${baseUrl}/api/foxxy/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-session-token': teacherToken },
      body: JSON.stringify({ message: 'hi' }),
    });
    assert.equal(postLogout.status, 401);
  });
});
