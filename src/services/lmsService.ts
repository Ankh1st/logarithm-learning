import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  AUTHORIZED_ADMIN_EMAILS,
  db,
  handleFirestoreError,
  OperationType,
  sanitizeUrl,
} from '../lib/firebase';
import {
  DEFAULT_GRADE_SECTIONS,
  DEFAULT_SITE_SETTINGS,
  SAMPLE_CHALLENGES,
  SAMPLE_LESSONS,
  SAMPLE_MATERIALS,
  SAMPLE_QUIZZES,
} from '../data/sampleCurriculum';
import {
  AdminAllowlistEntry,
  AdminUser,
  ChallengeItem,
  GradeNumber,
  GradeSection,
  Lesson,
  MaterialItem,
  ParentAccessCodeRecord,
  ParentReport,
  Quiz,
  SiteSettings,
} from '../types/lms';
import {
  generateAccessCode,
  hashAccessCode,
  maskAccessCode,
} from '../utils/csvParser';

// --- Read Operations (Public Student Access) ---

export async function fetchGradeSections(): Promise<GradeSection[]> {
  try {
    const snap = await getDocs(collection(db, 'grades'));
    if (snap.empty) {
      return DEFAULT_GRADE_SECTIONS;
    }
    const map = new Map<number, GradeSection>();
    DEFAULT_GRADE_SECTIONS.forEach((g) => map.set(g.gradeNumber, g));
    snap.docs.forEach((d) => {
      const data = d.data() as GradeSection;
      if (data.gradeNumber >= 4 && data.gradeNumber <= 9) {
        map.set(data.gradeNumber, { ...data, id: d.id });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.gradeNumber - b.gradeNumber);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'grades');
  }
}

export async function fetchPublishedLessons(): Promise<{
  lessons: Lesson[];
  usingSamples: boolean;
}> {
  try {
    const q = query(collection(db, 'lessons'), where('published', '==', true));
    const snap = await getDocs(q);
    if (snap.empty) {
      return { lessons: SAMPLE_LESSONS, usingSamples: true };
    }
    const items = snap.docs
      .map((d) => ({ ...(d.data() as Lesson), id: d.id }))
      .sort((a, b) => a.grade - b.grade || a.orderIndex - b.orderIndex);
    return { lessons: items, usingSamples: false };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'lessons');
  }
}

export async function fetchPublishedMaterials(): Promise<{
  materials: MaterialItem[];
  usingSamples: boolean;
}> {
  try {
    const q = query(collection(db, 'materials'), where('published', '==', true));
    const snap = await getDocs(q);
    if (snap.empty) {
      return { materials: SAMPLE_MATERIALS, usingSamples: true };
    }
    const items = snap.docs
      .map((d) => ({ ...(d.data() as MaterialItem), id: d.id }))
      .filter((item) => item.published === true)
      .sort(
        (a, b) =>
          a.grade - b.grade ||
          (b.uploadDate || '').localeCompare(a.uploadDate || '')
      );
    return { materials: items, usingSamples: false };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'materials');
  }
}

export async function fetchPublishedQuizzes(): Promise<{
  quizzes: Quiz[];
  usingSamples: boolean;
}> {
  try {
    const q = query(collection(db, 'quizzes'), where('published', '==', true));
    const snap = await getDocs(q);
    if (snap.empty) {
      return { quizzes: SAMPLE_QUIZZES, usingSamples: true };
    }
    const items = snap.docs
      .map((d) => ({ ...(d.data() as Quiz), id: d.id }))
      .filter((qItem) => qItem.published === true)
      .sort((a, b) => a.grade - b.grade);
    return { quizzes: items, usingSamples: false };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'quizzes');
  }
}

export async function fetchPublishedChallenges(): Promise<{
  challenges: ChallengeItem[];
  usingSamples: boolean;
}> {
  try {
    const q = query(collection(db, 'challenges'), where('published', '==', true));
    const snap = await getDocs(q);
    if (snap.empty) {
      return { challenges: SAMPLE_CHALLENGES, usingSamples: true };
    }
    const items = snap.docs
      .map((d) => ({ ...(d.data() as ChallengeItem), id: d.id }))
      .filter((c) => c.published === true)
      .sort((a, b) => a.grade - b.grade);
    return { challenges: items, usingSamples: false };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'challenges');
  }
}

export interface ParentVerifyApiResponse {
  ok: boolean;
  report?: ParentReport;
  status: number;
  errorCode?: string;
  retryAfterSeconds?: number;
  message?: string;
}

export async function verifyParentAccessCodeBackend(
  rawCode: string
): Promise<ParentVerifyApiResponse> {
  const accessCode = rawCode.trim().toUpperCase();
  const res = await fetch('/api/parent-reports/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ accessCode }),
  });

  const payload = (await res.json().catch(() => ({}))) as {
    report?: ParentReport;
    errorCode?: string;
    retryAfterSeconds?: number;
    message?: string;
  };

  if (res.ok && payload.report) {
    return { ok: true, report: payload.report, status: res.status };
  }

  return {
    ok: false,
    status: res.status,
    errorCode: payload.errorCode,
    retryAfterSeconds: payload.retryAfterSeconds,
    message:
      payload.message ||
      'Нэвтрэх кодыг шалгахад алдаа гарлаа. Түр хүлээгээд дахин оролдоно уу.',
  };
}

export async function fetchSiteSettings(): Promise<SiteSettings> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'siteConfig'));
    if (!snap.exists()) {
      return DEFAULT_SITE_SETTINGS;
    }
    const data = snap.data() as Partial<SiteSettings>;
    const validGrades = Array.isArray(data.enabledGrades)
      ? data.enabledGrades.filter(
          (g): g is GradeNumber => typeof g === 'number' && g >= 4 && g <= 9
        )
      : DEFAULT_SITE_SETTINGS.enabledGrades;

    return {
      schoolName: data.schoolName?.trim() || DEFAULT_SITE_SETTINGS.schoolName,
      schoolLogoUrl: sanitizeUrl(data.schoolLogoUrl) || '',
      academicYear:
        data.academicYear?.trim() || DEFAULT_SITE_SETTINGS.academicYear,
      enabledGrades:
        validGrades.length > 0 ? validGrades : DEFAULT_SITE_SETTINGS.enabledGrades,
      announcementEnabled:
        typeof data.announcementEnabled === 'boolean'
          ? data.announcementEnabled
          : DEFAULT_SITE_SETTINGS.announcementEnabled,
      announcementTitle:
        data.announcementTitle ?? DEFAULT_SITE_SETTINGS.announcementTitle,
      announcementText:
        data.announcementText ?? DEFAULT_SITE_SETTINGS.announcementText,
      updatedByUid: data.updatedByUid,
      updatedAt: data.updatedAt,
    };
  } catch {
    return DEFAULT_SITE_SETTINGS;
  }
}

// --- Admin Verification & Read Operations ---

export interface BackendAdminVerifyStatus {
  tokenValid: boolean;
  serverAllowlisted: boolean;
  iamRequiredForAllowlist: boolean;
  method?: string;
  message?: string;
}

export async function verifyAdminSessionBackend(
  user: User
): Promise<BackendAdminVerifyStatus> {
  try {
    const token = await user.getIdToken();
    const res = await fetch('/api/admin/verify', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    const data = (await res.json().catch(() => ({}))) as {
      verified?: boolean;
      tokenValid?: boolean;
      iamRequiredForAllowlist?: boolean;
      method?: string;
      message?: string;
    };

    if (res.ok && data.verified) {
      return {
        tokenValid: true,
        serverAllowlisted: true,
        iamRequiredForAllowlist: false,
        method: data.method,
      };
    }

    if (data.iamRequiredForAllowlist) {
      return {
        tokenValid: true,
        serverAllowlisted: false,
        iamRequiredForAllowlist: true,
        message: data.message,
      };
    }

    return {
      tokenValid: res.status !== 401,
      serverAllowlisted: false,
      iamRequiredForAllowlist: false,
      message: data.message,
    };
  } catch {
    return {
      tokenValid: false,
      serverAllowlisted: false,
      iamRequiredForAllowlist: false,
      message: 'Сервертэй холбогдож токен шалгаж чадсангүй.',
    };
  }
}

export async function checkIsVerifiedAdmin(
  uid: string,
  email: string | null,
  emailVerified: boolean
): Promise<boolean> {
  if (!emailVerified) return false;
  const normalizedEmail = email?.trim().toLowerCase() || '';
  if (
    normalizedEmail &&
    AUTHORIZED_ADMIN_EMAILS.some((e) => e.toLowerCase() === normalizedEmail)
  ) {
    return true;
  }
  if (normalizedEmail) {
    try {
      const allowSnap = await getDoc(doc(db, 'adminAllowlist', normalizedEmail));
      if (allowSnap.exists()) {
        return true;
      }
    } catch {
      // Continue to UID-based check
    }
  }
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function fetchAllLessonsAdmin(): Promise<Lesson[]> {
  try {
    const snap = await getDocs(collection(db, 'lessons'));
    return snap.docs
      .map((d) => ({ ...(d.data() as Lesson), id: d.id }))
      .sort((a, b) => a.grade - b.grade || a.orderIndex - b.orderIndex);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'lessons');
  }
}

export async function fetchAllMaterialsAdmin(): Promise<MaterialItem[]> {
  try {
    const snap = await getDocs(collection(db, 'materials'));
    return snap.docs
      .map((d) => ({ ...(d.data() as MaterialItem), id: d.id }))
      .sort(
        (a, b) =>
          a.grade - b.grade ||
          (b.uploadDate || '').localeCompare(a.uploadDate || '')
      );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'materials');
  }
}

export async function fetchAllQuizzesAdmin(): Promise<Quiz[]> {
  try {
    const snap = await getDocs(collection(db, 'quizzes'));
    return snap.docs
      .map((d) => ({ ...(d.data() as Quiz), id: d.id }))
      .sort((a, b) => a.grade - b.grade);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'quizzes');
  }
}

export async function fetchAllChallengesAdmin(): Promise<ChallengeItem[]> {
  try {
    const snap = await getDocs(collection(db, 'challenges'));
    return snap.docs
      .map((d) => ({ ...(d.data() as ChallengeItem), id: d.id }))
      .sort((a, b) => a.grade - b.grade);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'challenges');
  }
}

export async function fetchAllParentReportsAdmin(): Promise<ParentReport[]> {
  try {
    const snap = await getDocs(collection(db, 'parentReports'));
    return snap.docs
      .map((d) => {
        const raw = d.data() as Partial<ParentReport> & {
          studentLabel?: string;
        };
        return {
          id: d.id,
          studentName: raw.studentName || raw.studentLabel || 'Сурагч',
          studentUsername: raw.studentUsername || '',
          grade: (raw.grade || 4) as GradeNumber,
          classGroup: raw.classGroup || '4А',
          courseName: raw.courseName || 'Code.org',
          activities: Array.isArray(raw.activities) ? raw.activities : [],
          completedCount:
            typeof raw.completedCount === 'number' ? raw.completedCount : 0,
          incompleteCount:
            typeof raw.incompleteCount === 'number' ? raw.incompleteCount : 0,
          progressPercent:
            typeof raw.progressPercent === 'number' ? raw.progressPercent : -1,
          lastActivityDate: raw.lastActivityDate || '',
          teacherNote: raw.teacherNote || '',
          activeCodeHash: raw.activeCodeHash || '',
          codeHint: raw.codeHint || 'LOG-••••-••••',
          revoked: Boolean(raw.revoked),
          importedByUid: raw.importedByUid || '',
          createdAt: raw.createdAt,
          updatedAt: raw.updatedAt,
        } satisfies ParentReport;
      })
      .sort(
        (a, b) =>
          a.grade - b.grade || a.studentName.localeCompare(b.studentName)
      );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'parentReports');
  }
}

export async function fetchAllParentAccessCodesAdmin(): Promise<
  ParentAccessCodeRecord[]
> {
  try {
    const snap = await getDocs(collection(db, 'parentAccessCodes'));
    return snap.docs.map((d) => d.data() as ParentAccessCodeRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'parentAccessCodes');
  }
}

export async function fetchAdminsList(): Promise<AdminUser[]> {
  try {
    const snap = await getDocs(collection(db, 'admins'));
    return snap.docs.map((d) => d.data() as AdminUser);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admins');
  }
}

export async function fetchAdminAllowlist(): Promise<AdminAllowlistEntry[]> {
  try {
    const snap = await getDocs(collection(db, 'adminAllowlist'));
    return snap.docs
      .map((d) => d.data() as AdminAllowlistEntry)
      .sort((a, b) => a.email.localeCompare(b.email));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'adminAllowlist');
  }
}

// --- Admin Write Operations ---

function buildLessonPayload(
  input: Omit<Lesson, 'id' | 'createdAt' | 'updatedAt' | 'authorUid'>,
  authorUid: string,
  isUpdate: boolean
) {
  const payload: Record<string, unknown> = {
    grade: Math.min(9, Math.max(4, Math.round(input.grade))) as GradeNumber,
    category: input.category,
    title: input.title.trim().slice(0, 160),
    summary: input.summary.trim().slice(0, 500),
    content: input.content.trim().slice(0, 20000),
    durationMinutes: Math.min(300, Math.max(1, Math.round(input.durationMinutes))),
    xpReward: Math.min(1000, Math.max(10, Math.round(input.xpReward))),
    difficulty: input.difficulty,
    published: Boolean(input.published),
    orderIndex: Math.min(1000, Math.max(0, Math.round(input.orderIndex))),
    authorUid,
  };

  const assignOptionalString = (key: string, val?: string, maxLen = 100) => {
    const trimmed = val?.trim();
    if (trimmed) {
      payload[key] = trimmed.slice(0, maxLen);
    } else if (isUpdate) {
      payload[key] = deleteField();
    }
  };

  const assignOptionalUrl = (key: string, val?: string) => {
    const safe = sanitizeUrl(val);
    if (safe) {
      payload[key] = safe.slice(0, 1000);
    } else if (isUpdate) {
      payload[key] = deleteField();
    }
  };

  assignOptionalString('topic', input.topic, 100);

  const cleanObjectives = (input.objectives || [])
    .map((o) => o.trim().slice(0, 200))
    .filter(Boolean)
    .slice(0, 15);
  if (cleanObjectives.length > 0) {
    payload.objectives = cleanObjectives;
  } else if (isUpdate) {
    payload.objectives = deleteField();
  }

  assignOptionalUrl('imageUrl', input.imageUrl);
  assignOptionalUrl('videoUrl', input.videoUrl);
  assignOptionalUrl('downloadUrl', input.downloadUrl);
  assignOptionalString('downloadLabel', input.downloadLabel, 120);
  assignOptionalUrl('externalUrl', input.externalUrl);
  assignOptionalString('externalPlatform', input.externalPlatform, 60);
  assignOptionalString('simulatorId', input.simulatorId, 80);

  return payload;
}

export async function createOrUpdateLesson(
  lessonId: string | null,
  input: Omit<Lesson, 'id' | 'createdAt' | 'updatedAt' | 'authorUid'>,
  uid: string
): Promise<string> {
  const id =
    lessonId && /^[a-zA-Z0-9_-]{1,128}$/.test(lessonId)
      ? lessonId
      : `lesson-g${input.grade}-${Date.now()}`;
  const ref = doc(db, 'lessons', id);

  try {
    const existing = lessonId ? await getDoc(ref) : null;
    if (existing && existing.exists()) {
      const existingData = existing.data() as Lesson;
      const payload = buildLessonPayload(input, existingData.authorUid, true);
      delete payload.authorUid;
      await updateDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    } else {
      const payload = buildLessonPayload(input, uid, false);
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `lessons/${id}`);
  }
}

export async function toggleLessonPublished(lesson: Lesson): Promise<void> {
  const path = `lessons/${lesson.id}`;
  try {
    await updateDoc(doc(db, 'lessons', lesson.id), {
      published: !lesson.published,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteLessonById(lessonId: string): Promise<void> {
  const path = `lessons/${lessonId}`;
  try {
    await deleteDoc(doc(db, 'lessons', lessonId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Materials CRUD ---

function buildMaterialPayload(
  input: Omit<MaterialItem, 'id' | 'createdAt' | 'updatedAt' | 'authorUid'>,
  safeUrl: string,
  isUpdate: boolean
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    grade: Math.min(9, Math.max(4, Math.round(input.grade))) as GradeNumber,
    topic: input.topic.trim().slice(0, 100) || 'Ерөнхий',
    fileType: input.fileType,
    title: input.title.trim().slice(0, 160),
    description: input.description.trim().slice(0, 800),
    url: safeUrl.slice(0, 1000),
    uploadDate: (input.uploadDate || new Date().toISOString().slice(0, 10)).slice(
      0,
      30
    ),
    published: Boolean(input.published),
  };

  const cleanSubject = input.subject?.trim();
  if (cleanSubject) {
    payload.subject = cleanSubject.slice(0, 100);
  } else if (isUpdate) {
    payload.subject = deleteField();
  }

  const safeThumb = sanitizeUrl(input.thumbnailUrl);
  if (safeThumb) {
    payload.thumbnailUrl = safeThumb.slice(0, 1000);
  } else if (isUpdate) {
    payload.thumbnailUrl = deleteField();
  }

  return payload;
}

export async function createOrUpdateMaterial(
  materialId: string | null,
  input: Omit<MaterialItem, 'id' | 'createdAt' | 'updatedAt' | 'authorUid'>,
  uid: string
): Promise<string> {
  const safeUrl = sanitizeUrl(input.url);
  if (!safeUrl) {
    throw new Error('Файлын эсвэл Google Drive-ийн хүчинтэй URL хаяг оруулна уу.');
  }
  const id =
    materialId && /^[a-zA-Z0-9_-]{1,128}$/.test(materialId)
      ? materialId
      : `mat-g${input.grade}-${Date.now()}`;
  const ref = doc(db, 'materials', id);

  try {
    const existing = materialId ? await getDoc(ref) : null;
    if (existing && existing.exists()) {
      const payload = buildMaterialPayload(input, safeUrl, true);
      await updateDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    } else {
      const payload = buildMaterialPayload(input, safeUrl, false);
      await setDoc(ref, {
        ...payload,
        authorUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `materials/${id}`);
  }
}

export async function toggleMaterialPublished(item: MaterialItem): Promise<void> {
  const path = `materials/${item.id}`;
  try {
    await updateDoc(doc(db, 'materials', item.id), {
      published: !item.published,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMaterialById(materialId: string): Promise<void> {
  const path = `materials/${materialId}`;
  try {
    await deleteDoc(doc(db, 'materials', materialId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Grade Section ---

export async function saveGradeSection(
  section: GradeSection,
  uid: string
): Promise<void> {
  const id = `grade-${section.gradeNumber}`;
  const path = `grades/${id}`;
  try {
    await setDoc(doc(db, 'grades', id), {
      gradeNumber: section.gradeNumber,
      title: section.title.trim().slice(0, 120),
      subtitle: section.subtitle.trim().slice(0, 200),
      description: section.description.trim().slice(0, 1000),
      focusArea: section.focusArea.trim().slice(0, 120),
      accentColor: section.accentColor,
      externalResources: section.externalResources.slice(0, 10).map((r) => ({
        name: r.name.trim().slice(0, 100),
        platform: r.platform,
        url: sanitizeUrl(r.url) || 'https://code.org',
        description: r.description.trim().slice(0, 250),
      })),
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Quizzes CRUD ---

export async function createOrUpdateQuiz(
  quizId: string | null,
  input: Omit<Quiz, 'id' | 'createdAt' | 'updatedAt' | 'authorUid'>,
  uid: string
): Promise<string> {
  const id =
    quizId && /^[a-zA-Z0-9_-]{1,128}$/.test(quizId)
      ? quizId
      : `quiz-g${input.grade}-${Date.now()}`;
  const ref = doc(db, 'quizzes', id);
  const cleanQuestions = input.questions.slice(0, 200).map((q, idx) => ({
    id: q.id || `q-${idx + 1}`,
    type: q.type || 'multiple_choice',
    topic: (q.topic || input.topic || 'Ерөнхий').trim().slice(0, 100),
    points: Math.max(1, Math.min(100, Math.round(q.points || 1))),
    prompt: q.prompt.trim().slice(0, 400),
    options: (q.options || [])
      .slice(0, 6)
      .map((opt) => opt.trim().slice(0, 200)),
    correctIndex: Math.max(
      0,
      Math.min(Math.max(0, (q.options?.length || 1) - 1), q.correctIndex || 0)
    ),
    correctIndices: (q.correctIndices || []).slice(0, 6),
    acceptedAnswers: (q.acceptedAnswers || [])
      .map((a) => a.trim().slice(0, 200))
      .filter(Boolean),
    explanation: q.explanation.trim().slice(0, 500),
  }));

  const rawTime =
    typeof input.timeLimitMinutes === 'number' ? input.timeLimitMinutes : 15;
  const normalizedTime =
    rawTime <= 0 ? 0 : Math.min(180, Math.max(1, Math.round(rawTime)));

  const payload: Record<string, unknown> = {
    grade: Math.min(9, Math.max(4, Math.round(input.grade))) as GradeNumber,
    topic: (input.topic || 'Ерөнхий').trim().slice(0, 100),
    difficulty: input.difficulty || 'Дунд',
    timeLimitMinutes: normalizedTime,
    passingScorePercent: Math.min(
      100,
      Math.max(10, Math.round(input.passingScorePercent || 70))
    ),
    title: input.title.trim().slice(0, 160),
    description: input.description.trim().slice(0, 500),
    xpReward: Math.min(1000, Math.max(10, Math.round(input.xpReward))),
    published: Boolean(input.published),
    questions: cleanQuestions,
  };

  try {
    const existing = quizId ? await getDoc(ref) : null;
    const isUpdate = Boolean(existing && existing.exists());
    const cleanSubject = input.subject?.trim();
    if (cleanSubject) {
      payload.subject = cleanSubject.slice(0, 100);
    } else if (isUpdate) {
      payload.subject = deleteField();
    }

    if (isUpdate) {
      await updateDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        authorUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `quizzes/${id}`);
  }
}

export async function toggleQuizPublished(quiz: Quiz): Promise<void> {
  const path = `quizzes/${quiz.id}`;
  try {
    await updateDoc(doc(db, 'quizzes', quiz.id), {
      published: !quiz.published,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteQuizById(quizId: string): Promise<void> {
  const path = `quizzes/${quizId}`;
  try {
    await deleteDoc(doc(db, 'quizzes', quizId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Challenges CRUD ---

export async function createOrUpdateChallenge(
  challengeId: string | null,
  input: Omit<ChallengeItem, 'id' | 'createdAt' | 'updatedAt' | 'authorUid'>,
  uid: string
): Promise<string> {
  const id =
    challengeId && /^[a-zA-Z0-9_-]{1,128}$/.test(challengeId)
      ? challengeId
      : `chal-g${input.grade}-${Date.now()}`;
  const ref = doc(db, 'challenges', id);

  try {
    const existing = challengeId ? await getDoc(ref) : null;
    const isUpdate = Boolean(existing && existing.exists());

    const challengeFormat = input.challengeFormat || 'interactive';
    const cleanExplanation =
      input.explanation.trim() ||
      input.expectedResult?.trim() ||
      'Даалгаврыг амжилттай гүйцэтгэлээ.';
    const cleanCorrectAnswer =
      input.correctAnswer.trim() || 'Өөрөө шалгаж дуусгах';

    const payload: Record<string, unknown> = {
      grade: Math.min(9, Math.max(4, Math.round(input.grade))) as GradeNumber,
      category: input.category,
      challengeFormat,
      difficulty: input.difficulty,
      estimatedMinutes: Math.min(
        300,
        Math.max(1, Math.round(input.estimatedMinutes || 15))
      ),
      title: input.title.trim().slice(0, 160),
      prompt: input.prompt.trim().slice(0, 3000),
      hints: input.hints.slice(0, 5).map((h) => h.trim().slice(0, 300)).filter(Boolean),
      answerType: input.answerType,
      correctAnswer: cleanCorrectAnswer.slice(0, 300),
      explanation: cleanExplanation.slice(0, 1000),
      xpReward: Math.min(500, Math.max(10, Math.round(input.xpReward))),
      badgeName: input.badgeName.trim().slice(0, 60) || 'Сорил ялагч',
      isDaily: Boolean(input.isDaily),
      isWeekly: Boolean(input.isWeekly),
      published: Boolean(input.published),
    };

    const setOptionalString = (
      key: string,
      val: string | undefined,
      maxLen: number
    ) => {
      const trimmed = val?.trim();
      if (trimmed) {
        payload[key] = trimmed.slice(0, maxLen);
      } else if (isUpdate) {
        payload[key] = deleteField();
      }
    };

    const setOptionalUrl = (key: string, val: string | undefined) => {
      const safe = sanitizeUrl(val);
      if (safe) {
        payload[key] = safe.slice(0, 1000);
      } else if (isUpdate) {
        payload[key] = deleteField();
      }
    };

    setOptionalString('shortDescription', input.shortDescription, 400);
    setOptionalString('instructions', input.instructions, 4000);
    setOptionalString('starterCode', input.starterCode, 2000);
    setOptionalUrl('imageUrl', input.imageUrl);
    setOptionalUrl('videoUrl', input.videoUrl);
    setOptionalUrl('externalUrl', input.externalUrl);
    setOptionalString('externalPlatform', input.externalPlatform, 60);
    setOptionalUrl('resourceUrl', input.resourceUrl);
    setOptionalString('resourceLabel', input.resourceLabel, 120);
    setOptionalString('expectedResult', input.expectedResult, 1000);

    const cleanObjectives = (input.objectives || [])
      .slice(0, 15)
      .map((o) => o.trim().slice(0, 240))
      .filter(Boolean);
    if (cleanObjectives.length > 0) {
      payload.objectives = cleanObjectives;
    } else if (isUpdate) {
      payload.objectives = deleteField();
    }

    const cleanSteps = (input.steps || [])
      .slice(0, 20)
      .map((s) => s.trim().slice(0, 300))
      .filter(Boolean);
    if (cleanSteps.length > 0) {
      payload.steps = cleanSteps;
    } else if (isUpdate) {
      payload.steps = deleteField();
    }

    if (
      challengeFormat === 'interactive' &&
      input.answerType === 'choice' &&
      input.options &&
      input.options.length > 0
    ) {
      payload.options = input.options
        .slice(0, 6)
        .map((o) => o.trim().slice(0, 200))
        .filter(Boolean);
    } else if (isUpdate) {
      payload.options = deleteField();
    }

    if (isUpdate) {
      await updateDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        authorUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `challenges/${id}`);
  }
}

export async function toggleChallengePublished(item: ChallengeItem): Promise<void> {
  const path = `challenges/${item.id}`;
  try {
    await updateDoc(doc(db, 'challenges', item.id), {
      published: !item.published,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteChallengeById(challengeId: string): Promise<void> {
  const path = `challenges/${challengeId}`;
  try {
    await deleteDoc(doc(db, 'challenges', challengeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Parent Reports, Hashed Access Codes & Site Settings ---

export async function saveParentReportWithCode(
  report: Omit<ParentReport, 'createdAt' | 'updatedAt'>,
  plaintextCode: string | null,
  uid: string
): Promise<void> {
  const reportId = report.id.trim();
  const reportPath = `parentReports/${reportId}`;
  const reportRef = doc(db, 'parentReports', reportId);

  const cleanActivities = report.activities.slice(0, 100).map((act) => ({
    name: act.name.trim().slice(0, 120),
    status: act.status === 'completed' ? ('completed' as const) : ('incomplete' as const),
    completionDate: (act.completionDate || '').trim().slice(0, 40),
  }));

  const coreData = {
    studentName: report.studentName.trim().slice(0, 120),
    studentUsername: report.studentUsername.trim().slice(0, 100),
    grade: Math.min(9, Math.max(4, Math.round(report.grade))) as GradeNumber,
    classGroup: report.classGroup.trim().slice(0, 40) || `${report.grade}А`,
    courseName: report.courseName.trim().slice(0, 120) || 'Code.org',
    activities: cleanActivities,
    completedCount: Math.max(0, Math.min(1000, Math.round(report.completedCount))),
    incompleteCount: Math.max(0, Math.min(1000, Math.round(report.incompleteCount))),
    progressPercent: Math.max(-1, Math.min(100, Math.round(report.progressPercent))),
    lastActivityDate: report.lastActivityDate.trim().slice(0, 40),
    teacherNote: report.teacherNote.trim().slice(0, 600),
    activeCodeHash: report.activeCodeHash,
    codeHint: report.codeHint.trim().slice(0, 24),
    revoked: Boolean(report.revoked),
  };

  try {
    const existing = await getDoc(reportRef);
    if (existing.exists()) {
      await updateDoc(reportRef, {
        ...coreData,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(reportRef, {
        id: reportId,
        ...coreData,
        importedByUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (plaintextCode && /^[a-f0-9]{64}$/.test(report.activeCodeHash)) {
      const codeRef = doc(db, 'parentAccessCodes', report.activeCodeHash);
      const codeSnap = await getDoc(codeRef);
      if (!codeSnap.exists()) {
        await setDoc(codeRef, {
          codeHash: report.activeCodeHash,
          reportId,
          codeHint: coreData.codeHint,
          grade: coreData.grade,
          revoked: false,
          createdByUid: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, reportPath);
  }
}

export async function regenerateParentAccessCode(
  report: ParentReport,
  uid: string
): Promise<{ plaintextCode: string; newHash: string; codeHint: string }> {
  const plaintextCode = generateAccessCode();
  const newHash = await hashAccessCode(plaintextCode);
  const codeHint = maskAccessCode(plaintextCode);

  const reportRef = doc(db, 'parentReports', report.id);
  try {
    // 1. Mark previous access code doc as revoked if present
    if (report.activeCodeHash && /^[a-f0-9]{64}$/.test(report.activeCodeHash)) {
      const oldCodeRef = doc(db, 'parentAccessCodes', report.activeCodeHash);
      const oldSnap = await getDoc(oldCodeRef);
      if (oldSnap.exists()) {
        await updateDoc(oldCodeRef, {
          revoked: true,
          updatedAt: serverTimestamp(),
        });
      }
    }

    // 2. Update parentReport with new activeCodeHash & codeHint
    await updateDoc(reportRef, {
      activeCodeHash: newHash,
      codeHint,
      revoked: false,
      updatedAt: serverTimestamp(),
    });

    // 3. Create new parentAccessCodes record (passes exists(parentReports/reportId))
    await setDoc(doc(db, 'parentAccessCodes', newHash), {
      codeHash: newHash,
      reportId: report.id,
      codeHint,
      grade: report.grade,
      revoked: false,
      createdByUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return { plaintextCode, newHash, codeHint };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `parentReports/${report.id}`);
  }
}

export async function setParentAccessCodeRevoked(
  report: ParentReport,
  revoked: boolean
): Promise<void> {
  try {
    await updateDoc(doc(db, 'parentReports', report.id), {
      revoked,
      updatedAt: serverTimestamp(),
    });
    if (report.activeCodeHash && /^[a-f0-9]{64}$/.test(report.activeCodeHash)) {
      const codeRef = doc(db, 'parentAccessCodes', report.activeCodeHash);
      const codeSnap = await getDoc(codeRef);
      if (codeSnap.exists()) {
        await updateDoc(codeRef, {
          revoked,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `parentReports/${report.id}`);
  }
}

export async function deleteParentReportAndCodes(
  report: ParentReport
): Promise<void> {
  const reportPath = `parentReports/${report.id}`;
  try {
    const codesQuery = query(
      collection(db, 'parentAccessCodes'),
      where('reportId', '==', report.id)
    );
    const codeSnaps = await getDocs(codesQuery);
    for (const d of codeSnaps.docs) {
      await deleteDoc(doc(db, 'parentAccessCodes', d.id));
    }
    if (report.activeCodeHash && /^[a-f0-9]{64}$/.test(report.activeCodeHash)) {
      await deleteDoc(doc(db, 'parentAccessCodes', report.activeCodeHash)).catch(
        () => {}
      );
    }
    await deleteDoc(doc(db, 'parentReports', report.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, reportPath);
  }
}

export async function saveSiteSettings(
  settings: SiteSettings,
  uid: string
): Promise<void> {
  const path = 'settings/siteConfig';
  const cleanGrades = Array.from(
    new Set(
      settings.enabledGrades.filter(
        (g): g is GradeNumber => g >= 4 && g <= 9
      )
    )
  ).sort((a, b) => a - b);

  if (cleanGrades.length === 0) {
    throw new Error('Дор хаяж 1 ангийг (4–9) идэвхтэй үлдээнэ үү.');
  }

  const payload = {
    schoolName: settings.schoolName.trim().slice(0, 120) || 'Логарифм сургууль',
    schoolLogoUrl: sanitizeUrl(settings.schoolLogoUrl)?.slice(0, 1000) || '',
    academicYear: settings.academicYear.trim().slice(0, 40) || '2025–2026',
    enabledGrades: cleanGrades,
    announcementEnabled: Boolean(settings.announcementEnabled),
    announcementTitle: settings.announcementTitle.trim().slice(0, 120),
    announcementText: settings.announcementText.trim().slice(0, 600),
    updatedByUid: uid,
    updatedAt: serverTimestamp(),
  };

  try {
    const ref = doc(db, 'settings', 'siteConfig');
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function addAllowlistAdminEmail(
  entry: Omit<AdminAllowlistEntry, 'createdAt' | 'addedByUid'>,
  addedByUid: string
): Promise<void> {
  const email = entry.email.trim().toLowerCase().slice(0, 200);
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email)) {
    throw new Error('Хүчинтэй имэйл хаяг оруулна уу.');
  }
  const path = `adminAllowlist/${email}`;
  try {
    await setDoc(doc(db, 'adminAllowlist', email), {
      email,
      displayName: (entry.displayName.trim() || email).slice(0, 120),
      role: entry.role,
      addedByUid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeAllowlistAdminEmail(email: string): Promise<void> {
  const normalized = email.trim().toLowerCase();
  const path = `adminAllowlist/${normalized}`;
  try {
    await deleteDoc(doc(db, 'adminAllowlist', normalized));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addAuthorizedTeacher(
  teacher: Omit<AdminUser, 'createdAt'>
): Promise<void> {
  const uid = teacher.uid.trim();
  const path = `admins/${uid}`;
  try {
    await setDoc(doc(db, 'admins', uid), {
      uid,
      email: teacher.email.trim().slice(0, 200),
      displayName: teacher.displayName.trim().slice(0, 120),
      role: teacher.role,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeAuthorizedTeacher(uid: string): Promise<void> {
  const path = `admins/${uid}`;
  try {
    await deleteDoc(doc(db, 'admins', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedSampleCurriculumToFirestore(uid: string): Promise<{
  gradesCount: number;
  lessonsCount: number;
  materialsCount: number;
  quizzesCount: number;
  challengesCount: number;
}> {
  for (const grade of DEFAULT_GRADE_SECTIONS) {
    await saveGradeSection(grade, uid);
  }
  for (const lesson of SAMPLE_LESSONS) {
    await createOrUpdateLesson(lesson.id, lesson, uid);
  }
  for (const mat of SAMPLE_MATERIALS) {
    await createOrUpdateMaterial(mat.id, mat, uid);
  }
  for (const quiz of SAMPLE_QUIZZES) {
    await createOrUpdateQuiz(quiz.id, quiz, uid);
  }
  for (const chal of SAMPLE_CHALLENGES) {
    await createOrUpdateChallenge(chal.id, chal, uid);
  }
  return {
    gradesCount: DEFAULT_GRADE_SECTIONS.length,
    lessonsCount: SAMPLE_LESSONS.length,
    materialsCount: SAMPLE_MATERIALS.length,
    quizzesCount: SAMPLE_QUIZZES.length,
    challengesCount: SAMPLE_CHALLENGES.length,
  };
}
