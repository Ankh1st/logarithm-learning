import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createServerApp, sha256Hex } from '../server.ts';
import {
  buildParentReportsFromMappedCsv,
  generateAccessCode,
  hashAccessCode,
  inspectCsvColumns,
  SAMPLE_CODEORG_ACTIVITY_CSV,
} from '../src/utils/csvParser.ts';

async function startTestServer(deps = {}) {
  const app = createServerApp(deps);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as { port: number };
  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

test('CSV inspection and multi-row student activity grouping', async () => {
  const inspection = inspectCsvColumns(SAMPLE_CODEORG_ACTIVITY_CSV);
  assert.equal(inspection.headers.length, 7);
  assert.equal(inspection.totalDataRows, 10);
  assert.ok(inspection.detectedMapping.studentNameCol >= 0);
  assert.ok(inspection.detectedMapping.usernameCol >= 0);
  assert.ok(inspection.detectedMapping.activityCol >= 0);
  assert.ok(inspection.detectedMapping.statusCol >= 0);

  const built = await buildParentReportsFromMappedCsv({
    csvText: SAMPLE_CODEORG_ACTIVITY_CSV,
    mapping: inspection.detectedMapping,
    defaultGrade: 5,
    defaultClassGroup: '5А',
    defaultCourseName: 'CS Fundamentals Course D',
    importedByUid: 'admin-test-uid',
    existingReports: [],
  });

  assert.equal(built.validationErrors.length, 0);
  assert.equal(built.drafts.length, 3);

  const temuulen = built.drafts.find((d) =>
    d.report.studentName.includes('Тэмүүлэн')
  );
  assert.ok(temuulen);
  assert.equal(temuulen.report.studentUsername, 'temuulen_5a');
  assert.equal(temuulen.report.completedCount, 3);
  assert.equal(temuulen.report.incompleteCount, 1);
  assert.equal(temuulen.report.progressPercent, 75);
  assert.ok(temuulen.plaintextCode?.startsWith('LOG-'));
  assert.equal(
    temuulen.report.activeCodeHash,
    await hashAccessCode(temuulen.plaintextCode!)
  );

  const bilguun = built.drafts.find((d) =>
    d.report.studentName.includes('Билгүүн')
  );
  assert.ok(bilguun);
  assert.equal(bilguun.report.studentUsername, '');
  assert.equal(bilguun.report.progressPercent, 50);
});

test('CSV validation rejects missing required mappings and preserves -1 uncalculable progress', async () => {
  const csvMissingTotal = `Student Name,Username,Course,Completed Levels\nБат,bat_4a,Course A,5`;
  const inspected = inspectCsvColumns(csvMissingTotal);
  const built = await buildParentReportsFromMappedCsv({
    csvText: csvMissingTotal,
    mapping: inspected.detectedMapping,
    defaultGrade: 4,
    defaultClassGroup: '4А',
    defaultCourseName: 'Course A',
    importedByUid: 'admin-1',
    existingReports: [],
  });
  assert.equal(built.validationErrors.length, 0);
  assert.equal(built.drafts[0].report.progressPercent, -1);

  const invalidBuild = await buildParentReportsFromMappedCsv({
    csvText: csvMissingTotal,
    mapping: { ...inspected.detectedMapping, studentNameCol: -1 },
    defaultGrade: 4,
    defaultClassGroup: '4А',
    defaultCourseName: 'Course A',
    importedByUid: 'admin-1',
    existingReports: [],
  });
  assert.ok(invalidBuild.validationErrors.length > 0);
});

test('Parent access code entropy and SHA-256 consistency between Web Crypto and Node crypto', async () => {
  const c1 = generateAccessCode();
  const c2 = generateAccessCode();
  assert.notEqual(c1, c2);
  assert.match(c1, /^LOG-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  assert.equal(await hashAccessCode(c1), sha256Hex(c1));
});

test('Backend /api/admin/verify enforces Firebase ID token + verified email + allowlist', async () => {
  const srv = await startTestServer({
    verifyIdToken: async (tok: string) => {
      if (tok === 'admin-valid') {
        return {
          uid: 'u1',
          email: 'ankhbayar2nk6@moes.edu.mn',
          email_verified: true,
        };
      }
      if (tok === 'admin-unverified') {
        return {
          uid: 'u2',
          email: 'ankhbayar2nk6@moes.edu.mn',
          email_verified: false,
        };
      }
      if (tok === 'student-valid') {
        return {
          uid: 'u3',
          email: 'student@example.com',
          email_verified: true,
        };
      }
      throw new Error('Invalid token');
    },
    isFirestoreAdminAllowlisted: async () => false,
  });

  try {
    const noToken = await fetch(`${srv.baseUrl}/api/admin/verify`, {
      method: 'POST',
    });
    assert.equal(noToken.status, 401);

    const unverified = await fetch(`${srv.baseUrl}/api/admin/verify`, {
      method: 'POST',
      headers: { Authorization: 'Bearer admin-unverified' },
    });
    assert.equal(unverified.status, 403);

    const student = await fetch(`${srv.baseUrl}/api/admin/verify`, {
      method: 'POST',
      headers: { Authorization: 'Bearer student-valid' },
    });
    assert.equal(student.status, 403);

    const okAdmin = await fetch(`${srv.baseUrl}/api/admin/verify`, {
      method: 'POST',
      headers: { Authorization: 'Bearer admin-valid' },
    });
    assert.equal(okAdmin.status, 200);
    const body = (await okAdmin.json()) as { verified: boolean };
    assert.equal(body.verified, true);
  } finally {
    await srv.close();
  }
});

test('Backend /api/parent-reports/verify isolates single student, rejects revoked codes, and enforces rate-limit lockout', async () => {
  const validCode = 'LOG-AB23-CD45-EF67';
  const revokedCode = 'LOG-ZZ99-YY88-XX77';
  const validHash = sha256Hex(validCode);
  const revokedHash = sha256Hex(revokedCode);

  const srv = await startTestServer({
    lookupCodeHash: async (hash: string) => {
      if (hash === validHash) {
        return {
          found: true,
          revoked: false,
          report: {
            id: 'rep-g5-test',
            studentName: 'С. Оюун',
            studentUsername: 'oyun_5a',
            grade: 5,
            classGroup: '5А',
            courseName: 'Course D',
            activities: [
              { name: 'Lesson 1', status: 'completed', completionDate: '2026-12-01' },
            ],
            completedCount: 1,
            incompleteCount: 0,
            progressPercent: 100,
            lastActivityDate: '2026-12-01',
            teacherNote: '',
            codeHint: 'LOG-••••-EF67',
          },
        };
      }
      if (hash === revokedHash) {
        return { found: true, revoked: true };
      }
      return { found: false, revoked: false };
    },
  });

  try {
    // 1. Valid code returns sanitized single student report
    const okRes = await fetch(`${srv.baseUrl}/api/parent-reports/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.0.0.1' },
      body: JSON.stringify({ accessCode: validCode }),
    });
    assert.equal(okRes.status, 200);
    const okJson = (await okRes.json()) as {
      report: { studentName: string; progressPercent: number };
    };
    assert.equal(okJson.report.studentName, 'С. Оюун');
    assert.equal(okJson.report.progressPercent, 100);

    // 2. Revoked code is rejected with 403 CODE_REVOKED
    const revRes = await fetch(`${srv.baseUrl}/api/parent-reports/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.0.0.2' },
      body: JSON.stringify({ accessCode: revokedCode }),
    });
    assert.equal(revRes.status, 403);

    // 3. Brute-force / rate-limit lockout after 5 invalid attempts from same IP
    for (let i = 0; i < 5; i++) {
      const failRes = await fetch(`${srv.baseUrl}/api/parent-reports/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.0.0.99' },
        body: JSON.stringify({ accessCode: 'LOG-WRONG-CODE-0001' }),
      });
      assert.ok(failRes.status === 400 || failRes.status === 404);
    }
    const lockedRes = await fetch(`${srv.baseUrl}/api/parent-reports/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.0.0.99' },
      body: JSON.stringify({ accessCode: validCode }),
    });
    assert.equal(lockedRes.status, 429);
    const lockedJson = (await lockedRes.json()) as { errorCode: string };
    assert.equal(lockedJson.errorCode, 'RATE_LIMITED');
  } finally {
    await srv.close();
  }
});
