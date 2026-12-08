import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  applicationDefault,
  getApps,
  initializeApp,
  type App as FirebaseAdminApp,
} from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId: string;
}

interface RateLimitBucket {
  failedCount: number;
  windowStartMs: number;
  lockedUntilMs: number;
}

export interface ParentVerifyDeps {
  lookupCodeHash?: (codeHash: string) => Promise<{
    found: boolean;
    revoked: boolean;
    report?: Record<string, unknown>;
  }>;
  verifyIdToken?: (token: string) => Promise<{
    uid: string;
    email?: string;
    email_verified?: boolean;
  }>;
  isFirestoreAdminAllowlisted?: (uid: string, emailLower: string) => Promise<boolean>;
}

const BOOTSTRAP_ADMIN_EMAIL = 'ankhbayar2nk6@moes.edu.mn';
const ACCESS_CODE_REGEX = /^LOG-[A-Z0-9]{4,8}-[A-Z0-9]{4,8}(?:-[A-Z0-9]{4,8})?$/;
const MAX_FAILED_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const LOCKOUT_MS = 15 * 60 * 1000;
const MAX_TRACKED_IPS = 5000;

function loadFirebaseAppletConfig(): FirebaseAppletConfig {
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  const raw = fs.readFileSync(configPath, 'utf-8');
  return JSON.parse(raw) as FirebaseAppletConfig;
}

function getOrInitAdminApp(projectId: string): FirebaseAdminApp {
  const existing = getApps().find(
    (app) => app.name === 'logarithm-server'
  );

  if (existing) return existing;

  return initializeApp(
    {
      credential: applicationDefault(),
      projectId,
    },
    'logarithm-server'
  );
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || req.ip || 'unknown';
}

function pruneRateMap(map: Map<string, RateLimitBucket>, now: number) {
  if (map.size < MAX_TRACKED_IPS) return;
  for (const [ip, entry] of map.entries()) {
    if (entry.lockedUntilMs < now && now - entry.windowStartMs > WINDOW_MS) {
      map.delete(ip);
    }
  }
}

function isIamOrCredentialError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const code = (err as { code?: unknown })?.code;
  return (
    code === 7 ||
    code === 16 ||
    code === 'permission-denied' ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('Could not load the default credentials') ||
    msg.includes('Unable to detect a Project Id') ||
    msg.includes('UNAUTHENTICATED') ||
    msg.includes('does not have permission') ||
    msg.includes('Metadata server') ||
    msg.includes('ECONNREFUSED')
  );
}

export function createServerApp(deps: ParentVerifyDeps = {}) {
  const config = loadFirebaseAppletConfig();
  const adminApp = getOrInitAdminApp(config.projectId);
  const adminAuth = getAuth(adminApp);
  const adminDb = getFirestore(adminApp, config.firestoreDatabaseId);

  const app = express();
  const rateLimitMap = new Map<string, RateLimitBucket>();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use('/api', (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  const extraAllowlist = new Set(
    (process.env.ADMIN_EMAIL_ALLOWLIST || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
  extraAllowlist.add(BOOTSTRAP_ADMIN_EMAIL.toLowerCase());

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      projectId: config.projectId,
      firestoreDatabaseId: config.firestoreDatabaseId,
      nodeVersion: process.version,
      timestamp: new Date().toISOString(),
    });
  });

  /**
   * Verifies a Firebase Authentication ID token on the backend.
   * `verifyIdToken` requires zero GCP IAM and works on any Spark/Starter project.
   */
  app.post('/api/admin/verify', async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        verified: false,
        errorCode: 'MISSING_TOKEN',
        message: 'Баталгаажуулалтын Bearer токен дутуу байна.',
      });
      return;
    }

    const idToken = authHeader.slice('Bearer '.length).trim();
    if (!idToken || idToken.length > 8192) {
      res.status(401).json({
        verified: false,
        errorCode: 'INVALID_TOKEN_FORMAT',
        message: 'Токены формат хүчингүй байна.',
      });
      return;
    }

    try {
      const decoded = deps.verifyIdToken
        ? await deps.verifyIdToken(idToken)
        : await adminAuth.verifyIdToken(idToken);

      if (decoded.email_verified !== true) {
        res.status(403).json({
          verified: false,
          errorCode: 'EMAIL_NOT_VERIFIED',
          message: 'Google бүртгэлийн имэйл баталгаажаагүй байна.',
        });
        return;
      }

      const emailLower = (decoded.email || '').trim().toLowerCase();
      if (emailLower && extraAllowlist.has(emailLower)) {
        res.json({
          verified: true,
          uid: decoded.uid,
          email: emailLower,
          method:
            emailLower === BOOTSTRAP_ADMIN_EMAIL
              ? 'bootstrap_allowlist'
              : 'env_allowlist',
        });
        return;
      }

      try {
        let firestoreAllowed = false;
        if (deps.isFirestoreAdminAllowlisted) {
          firestoreAllowed = await deps.isFirestoreAdminAllowlisted(
            decoded.uid,
            emailLower
          );
        } else {
          if (emailLower) {
            const allowSnap = await adminDb
              .collection('adminAllowlist')
              .doc(emailLower)
              .get();
            if (allowSnap.exists) firestoreAllowed = true;
          }
          if (!firestoreAllowed) {
            const uidSnap = await adminDb
              .collection('admins')
              .doc(decoded.uid)
              .get();
            if (uidSnap.exists) firestoreAllowed = true;
          }
        }

        if (firestoreAllowed) {
          res.json({
            verified: true,
            uid: decoded.uid,
            email: emailLower,
            method: 'firestore_allowlist',
          });
          return;
        }

        res.status(403).json({
          verified: false,
          errorCode: 'NOT_ALLOWLISTED',
          message:
            'Энэ имэйл админы зөвшөөрөгдсөн жагсаалтад (allowlist) бүртгэлгүй байна.',
        });
      } catch (dbErr) {
        if (isIamOrCredentialError(dbErr)) {
          res.status(200).json({
            verified: false,
            tokenValid: true,
            iamRequiredForAllowlist: true,
            uid: decoded.uid,
            email: emailLower,
            errorCode: 'BACKEND_IAM_REQUIRED',
            message:
              'ID токен хүчинтэй боловч сервер талын Firestore allowlist шалгахад GCP IAM (roles/datastore.user) эрх шаардлагатай.',
          });
          return;
        }
        throw dbErr;
      }
    } catch {
      res.status(401).json({
        verified: false,
        errorCode: 'TOKEN_VERIFICATION_FAILED',
        message: 'Firebase ID токеныг баталгаажуулж чадсангүй.',
      });
    }
  });

  /**
   * Verifies a Parent Access Code by SHA-256 hash lookup with IP rate limiting & lockout.
   * Never exposes other students' reports, raw CSVs, or plaintext access codes.
   */
  app.post('/api/parent-reports/verify', async (req: Request, res: Response) => {
    const ip = getClientIp(req);
    const now = Date.now();
    pruneRateMap(rateLimitMap, now);

    const bucket = rateLimitMap.get(ip) || {
      failedCount: 0,
      windowStartMs: now,
      lockedUntilMs: 0,
    };

    if (bucket.lockedUntilMs > now) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((bucket.lockedUntilMs - now) / 1000)
      );
      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.status(429).json({
        errorCode: 'RATE_LIMITED',
        retryAfterSeconds,
        message: `Хэт олон буруу оролдлого хийгдсэн тул ${Math.ceil(
          retryAfterSeconds / 60
        )} минутын дараа дахин оролдоно уу.`,
      });
      return;
    }

    if (now - bucket.windowStartMs > WINDOW_MS) {
      bucket.failedCount = 0;
      bucket.windowStartMs = now;
    }

    const recordFailure = () => {
      bucket.failedCount += 1;
      if (bucket.failedCount >= MAX_FAILED_ATTEMPTS) {
        bucket.lockedUntilMs = now + LOCKOUT_MS;
      }
      rateLimitMap.set(ip, bucket);
    };

    const rawCode =
      typeof req.body?.accessCode === 'string'
        ? req.body.accessCode.trim().toUpperCase()
        : '';

    if (!rawCode || !ACCESS_CODE_REGEX.test(rawCode)) {
      recordFailure();
      res.status(400).json({
        errorCode: 'INVALID_CODE_FORMAT',
        remainingAttempts: Math.max(0, MAX_FAILED_ATTEMPTS - bucket.failedCount),
        message:
          'Нэвтрэх кодын загвар буруу байна. Жишээ нь: LOG-6A7K-9M2P-4Q8R',
      });
      return;
    }

    const codeHash = sha256Hex(rawCode);

    try {
      let lookupResult: {
        found: boolean;
        revoked: boolean;
        report?: Record<string, unknown>;
      };

      if (deps.lookupCodeHash) {
        lookupResult = await deps.lookupCodeHash(codeHash);
      } else {
        const codeSnap = await adminDb
          .collection('parentAccessCodes')
          .doc(codeHash)
          .get();

        if (!codeSnap.exists) {
          lookupResult = { found: false, revoked: false };
        } else {
          const codeData = codeSnap.data() as {
            reportId?: string;
            revoked?: boolean;
          };
          if (codeData.revoked === true || !codeData.reportId) {
            lookupResult = { found: true, revoked: true };
          } else {
            const reportSnap = await adminDb
              .collection('parentReports')
              .doc(codeData.reportId)
              .get();
            if (!reportSnap.exists) {
              lookupResult = { found: false, revoked: false };
            } else {
              const repData = reportSnap.data() as Record<string, unknown>;
              if (repData.revoked === true) {
                lookupResult = { found: true, revoked: true };
              } else {
                lookupResult = {
                  found: true,
                  revoked: false,
                  report: repData,
                };
              }
            }
          }
        }
      }

      if (!lookupResult.found) {
        recordFailure();
        res.status(404).json({
          errorCode: 'CODE_NOT_FOUND',
          remainingAttempts: Math.max(0, MAX_FAILED_ATTEMPTS - bucket.failedCount),
          message:
            'Оруулсан кодод тохирох тайлан олдсонгүй. Багшаас авсан кодоо шалгана уу.',
        });
        return;
      }

      if (lookupResult.revoked || !lookupResult.report) {
        recordFailure();
        res.status(403).json({
          errorCode: 'CODE_REVOKED',
          remainingAttempts: Math.max(0, MAX_FAILED_ATTEMPTS - bucket.failedCount),
          message:
            'Энэ нэвтрэх кодыг админ хүчингүй болгосон эсвэл шинэчилсэн байна.',
        });
        return;
      }

      // Reset failure counter on valid code lookup
      rateLimitMap.delete(ip);

      const rep = lookupResult.report;
      // Return strictly sanitized single-student report (no codeHash/internal audit fields leaked unnecessarily)
      res.json({
        report: {
          id: rep.id,
          studentName: rep.studentName,
          studentUsername: rep.studentUsername || '',
          grade: rep.grade,
          classGroup: rep.classGroup,
          courseName: rep.courseName,
          activities: Array.isArray(rep.activities) ? rep.activities : [],
          completedCount:
            typeof rep.completedCount === 'number' ? rep.completedCount : 0,
          incompleteCount:
            typeof rep.incompleteCount === 'number' ? rep.incompleteCount : 0,
          progressPercent:
            typeof rep.progressPercent === 'number' ? rep.progressPercent : -1,
          lastActivityDate: rep.lastActivityDate || '',
          teacherNote: rep.teacherNote || '',
          codeHint: rep.codeHint || '',
          revoked: false,
          activeCodeHash: '',
          importedByUid: 'verified-server',
        },
      });
    } catch (err) {
      if (isIamOrCredentialError(err)) {
        res.status(503).json({
          errorCode: 'BACKEND_IAM_REQUIRED',
          message:
            'Энэ орчин нь Spark / Starter Tier дээр ажиллаж байгаа тул сервер талын Firebase Admin SDK Firestore руу унших GCP IAM (roles/datastore.user) эрх идэвхжээгүй байна. Админ самбар дотор тайланг шалгах боломжтой бөгөөд эцэг эхийн шууд шалгалтад жишээ код (DEMO-LOG-2026) ашиглаж болно.',
        });
        return;
      }
      res.status(500).json({
        errorCode: 'SERVER_ERROR',
        message: 'Серверийн дотоод алдаа гарлаа. Түр хүлээгээд дахин оролдоно уу.',
      });
    }
  });

  return app;
}

async function startServer() {
  const app = createServerApp();
  const port = process.env.PORT ? Number(process.env.PORT) : 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (isProd) {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`LOGARITHM LEARNING server listening on http://0.0.0.0:${port}`);
  });
}

const isMainEntry =
  typeof process.argv[1] === 'string' &&
  path.basename(process.argv[1]).startsWith('server.');

if (isMainEntry) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
