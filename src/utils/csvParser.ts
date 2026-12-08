import {
  GradeNumber,
  ParentActivityItem,
  ParentReport,
} from '../types/lms';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * Generates a high-entropy unique access code matching LOG-XXXX-XXXX-XXXX (~60 bits entropy).
 */
export function generateAccessCode(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  const seg = (start: number) =>
    Array.from({ length: 4 }, (_, i) => CODE_ALPHABET[bytes[start + i] % CODE_ALPHABET.length]).join('');
  return `LOG-${seg(0)}-${seg(4)}-${seg(8)}`;
}

export function maskAccessCode(code: string): string {
  const normalized = code.trim().toUpperCase();
  const tail = normalized.slice(-4) || 'XXXX';
  return `LOG-••••-${tail}`;
}

export async function hashAccessCode(code: string): Promise<string> {
  const normalized = code.trim().toUpperCase();
  const bytes = new TextEncoder().encode(normalized);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Generates an ASCII-safe Firestore document ID (^[a-zA-Z0-9_-]{1,128}$) for any Mongolian/Unicode student identifier.
 */
export function buildSafeReportId(grade: GradeNumber, identityKey: string): string {
  let hash = 2166136261;
  for (let i = 0; i < identityKey.length; i++) {
    hash ^= identityKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16).padStart(8, '0');
  const asciiSlug = identityKey
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return asciiSlug ? `rep-g${grade}-${asciiSlug}-${hex}` : `rep-g${grade}-${hex}`;
}

/**
 * RFC 4180 compliant CSV parser (handles quoted commas, escaped quotes, CRLF/LF).
 */
export function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;
  const text = csvText.replace(/^\uFEFF/, '');

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (char === '"' && next === '"') {
        currentCell += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        currentCell += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === ',') {
        currentRow.push(currentCell.trim());
        currentCell = '';
      } else if (char === '\r' && next === '\n') {
        currentRow.push(currentCell.trim());
        if (currentRow.some((c) => c.length > 0)) rows.push(currentRow);
        currentRow = [];
        currentCell = '';
        i++;
      } else if (char === '\n' || char === '\r') {
        currentRow.push(currentCell.trim());
        if (currentRow.some((c) => c.length > 0)) rows.push(currentRow);
        currentRow = [];
        currentCell = '';
      } else {
        currentCell += char;
      }
    }
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell.trim());
    if (currentRow.some((c) => c.length > 0)) rows.push(currentRow);
  }

  return rows;
}

export interface CsvColumnMapping {
  studentNameCol: number;
  usernameCol: number;
  activityCol: number;
  statusCol: number;
  dateCol: number;
  courseCol: number;
  completedCountCol: number;
  totalCountCol: number;
  percentCol: number;
  noteCol: number;
}

export interface CsvInspectionResult {
  headers: string[];
  sampleRows: string[][];
  totalDataRows: number;
  detectedMapping: CsvColumnMapping;
}

function findHeaderIndex(
  headers: string[],
  candidates: string[],
  exclude: number[] = []
): number {
  const normalized = headers.map((h) => h.toLowerCase().trim());
  for (const cand of candidates) {
    const idx = normalized.findIndex(
      (h, i) => !exclude.includes(i) && h.includes(cand)
    );
    if (idx !== -1) return idx;
  }
  return -1;
}

export function inspectCsvColumns(csvText: string): CsvInspectionResult {
  const rows = parseCsvRows(csvText);
  if (rows.length === 0) {
    return {
      headers: [],
      sampleRows: [],
      totalDataRows: 0,
      detectedMapping: {
        studentNameCol: -1,
        usernameCol: -1,
        activityCol: -1,
        statusCol: -1,
        dateCol: -1,
        courseCol: -1,
        completedCountCol: -1,
        totalCountCol: -1,
        percentCol: -1,
        noteCol: -1,
      },
    };
  }

  const headers = rows[0];
  const sampleRows = rows.slice(1, 7);

  const studentNameCol = findHeaderIndex(headers, [
    'student name',
    'display name',
    'student',
    'name',
    'сурагч',
    'нэр',
  ]);
  const usernameCol = findHeaderIndex(
    headers,
    ['username', 'user id', 'handle', 'account', 'хэрэглэгч'],
    [studentNameCol]
  );
  const activityCol = findHeaderIndex(
    headers,
    ['activity', 'lesson', 'puzzle', 'stage', 'level name', 'даалгавар', 'сэдэв'],
    [studentNameCol, usernameCol]
  );
  const statusCol = findHeaderIndex(
    headers,
    ['status', 'completion status', 'state', 'result', 'төлөв'],
    [studentNameCol, usernameCol, activityCol]
  );
  const dateCol = findHeaderIndex(
    headers,
    ['completion date', 'completed at', 'last activity', 'last', 'date', 'огноо'],
    [studentNameCol, usernameCol, activityCol, statusCol]
  );
  const courseCol = findHeaderIndex(
    headers,
    ['course', 'unit', 'curriculum', 'курс'],
    [studentNameCol, usernameCol, activityCol, statusCol, dateCol]
  );
  const completedCountCol = findHeaderIndex(
    headers,
    ['levels completed', 'completed levels', 'completed count', 'дууссан'],
    [studentNameCol, usernameCol, activityCol, statusCol, dateCol, courseCol]
  );
  const totalCountCol = findHeaderIndex(
    headers,
    ['total levels', 'total', 'нийт'],
    [studentNameCol, usernameCol, activityCol, statusCol, dateCol, courseCol, completedCountCol]
  );
  const percentCol = findHeaderIndex(
    headers,
    ['percent', 'progress', 'хувь', '%'],
    [studentNameCol, usernameCol, activityCol, statusCol, dateCol, courseCol]
  );
  const noteCol = findHeaderIndex(
    headers,
    ['teacher note', 'note', 'comment', 'тайлбар', 'багшийн'],
    [studentNameCol, usernameCol, activityCol, statusCol, dateCol, courseCol]
  );

  return {
    headers,
    sampleRows,
    totalDataRows: Math.max(0, rows.length - 1),
    detectedMapping: {
      studentNameCol,
      usernameCol,
      activityCol,
      statusCol,
      dateCol,
      courseCol,
      completedCountCol,
      totalCountCol,
      percentCol,
      noteCol,
    },
  };
}

function classifyActivityStatus(rawStatus: string): 'completed' | 'incomplete' {
  const s = rawStatus.trim().toLowerCase();
  if (
    s === 'completed' ||
    s === 'complete' ||
    s === 'done' ||
    s === 'pass' ||
    s === 'passed' ||
    s === 'perfect' ||
    s === 'submitted' ||
    s === 'true' ||
    s === 'yes' ||
    s === '1' ||
    s.includes('дууссан') ||
    s.includes('хийсэн') ||
    s.includes('амжилттай') ||
    s === 'тийм'
  ) {
    return 'completed';
  }
  return 'incomplete';
}

export interface StagedParentReportDraft {
  report: Omit<ParentReport, 'createdAt' | 'updatedAt'>;
  plaintextCode: string | null;
  matchStatus: 'new' | 'update';
  matchedExistingId?: string;
}

export interface CsvBuildResult {
  drafts: StagedParentReportDraft[];
  validationErrors: string[];
  skippedRows: number;
  totalRowsProcessed: number;
}

export async function buildParentReportsFromMappedCsv(params: {
  csvText: string;
  mapping: CsvColumnMapping;
  defaultGrade: GradeNumber;
  defaultClassGroup: string;
  defaultCourseName: string;
  importedByUid: string;
  existingReports: ParentReport[];
}): Promise<CsvBuildResult> {
  const {
    csvText,
    mapping,
    defaultGrade,
    defaultClassGroup,
    defaultCourseName,
    importedByUid,
    existingReports,
  } = params;

  const rows = parseCsvRows(csvText);
  const validationErrors: string[] = [];

  if (rows.length < 2) {
    validationErrors.push(
      'CSV файлд толгой мөр болон дор хаяж 1 сурагчийн өгөгдөл байх ёстой.'
    );
    return { drafts: [], validationErrors, skippedRows: 0, totalRowsProcessed: 0 };
  }

  if (mapping.studentNameCol < 0 || mapping.studentNameCol >= rows[0].length) {
    validationErrors.push(
      'Сурагчийн нэр (Student Name) баганыг заавал харгалзуулна уу.'
    );
  }

  const hasActivityMode = mapping.activityCol >= 0 && mapping.statusCol >= 0;
  const hasSummaryMode =
    mapping.completedCountCol >= 0 ||
    mapping.totalCountCol >= 0 ||
    mapping.percentCol >= 0;

  const headers = rows[0];
  const stageCols: { idx: number; label: string }[] = [];
  headers.forEach((h, idx) => {
    const lower = h.toLowerCase();
    if (
      ![
        mapping.studentNameCol,
        mapping.usernameCol,
        mapping.activityCol,
        mapping.statusCol,
        mapping.dateCol,
        mapping.courseCol,
        mapping.completedCountCol,
        mapping.totalCountCol,
        mapping.percentCol,
        mapping.noteCol,
      ].includes(idx) &&
      (lower.includes('lesson') ||
        lower.includes('stage') ||
        lower.includes('activity') ||
        lower.includes('сэдэв') ||
        /^\d+\./.test(lower))
    ) {
      stageCols.push({ idx, label: h.slice(0, 80) });
    }
  });

  if (!hasActivityMode && !hasSummaryMode && stageCols.length === 0) {
    validationErrors.push(
      'CSV-ээс даалгавар + төлөвийн багана (Activity & Status) эсвэл гүйцэтгэлийн тоон багана олдсонгүй. Доорх баганын сонголтоос тохируулна уу.'
    );
  }

  if (validationErrors.length > 0) {
    return { drafts: [], validationErrors, skippedRows: 0, totalRowsProcessed: 0 };
  }

  interface GroupedStudent {
    identityKey: string;
    studentName: string;
    studentUsername: string;
    courseName: string;
    activities: ParentActivityItem[];
    summaryCompleted: number | null;
    summaryTotal: number | null;
    summaryPercent: number | null;
    dates: string[];
    notes: string[];
  }

  const groups = new Map<string, GroupedStudent>();
  let skippedRows = 0;

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const studentName = (row[mapping.studentNameCol] || '').trim().slice(0, 120);
    if (!studentName) {
      skippedRows++;
      continue;
    }

    const studentUsername =
      mapping.usernameCol >= 0
        ? (row[mapping.usernameCol] || '').trim().slice(0, 100)
        : '';

    const identityKey = (studentUsername || studentName).toLowerCase();
    const existingGroup = groups.get(identityKey);

    const courseVal =
      mapping.courseCol >= 0 ? (row[mapping.courseCol] || '').trim() : '';
    const dateVal =
      mapping.dateCol >= 0 ? (row[mapping.dateCol] || '').trim().slice(0, 40) : '';
    const noteVal =
      mapping.noteCol >= 0 ? (row[mapping.noteCol] || '').trim().slice(0, 600) : '';

    const group: GroupedStudent = existingGroup || {
      identityKey,
      studentName,
      studentUsername,
      courseName: (courseVal || defaultCourseName || 'Code.org').slice(0, 120),
      activities: [],
      summaryCompleted: null,
      summaryTotal: null,
      summaryPercent: null,
      dates: [],
      notes: [],
    };

    if (!group.studentUsername && studentUsername) {
      group.studentUsername = studentUsername;
    }
    if (courseVal && !existingGroup) {
      group.courseName = courseVal.slice(0, 120);
    }
    if (dateVal) {
      group.dates.push(dateVal);
    }
    if (noteVal && !group.notes.includes(noteVal)) {
      group.notes.push(noteVal);
    }

    if (hasActivityMode) {
      const actName = (row[mapping.activityCol] || '').trim().slice(0, 120);
      const rawStatus = (row[mapping.statusCol] || '').trim();
      if (actName) {
        group.activities.push({
          name: actName,
          status: classifyActivityStatus(rawStatus),
          completionDate: dateVal || '',
        });
      }
    } else if (stageCols.length > 0) {
      for (const sc of stageCols.slice(0, 40)) {
        const cell = (row[sc.idx] || '').trim();
        if (!cell) continue;
        const slash = cell.match(/(\d+)\s*\/\s*(\d+)/);
        if (slash) {
          const done = parseInt(slash[1], 10);
          const tot = parseInt(slash[2], 10);
          group.activities.push({
            name: `${sc.label} (${done}/${tot})`,
            status: tot > 0 && done >= tot ? 'completed' : 'incomplete',
            completionDate: dateVal || '',
          });
        } else {
          const st = classifyActivityStatus(cell);
          group.activities.push({
            name: sc.label,
            status: st,
            completionDate: st === 'completed' ? dateVal || '' : '',
          });
        }
      }
    }

    if (mapping.completedCountCol >= 0 && row[mapping.completedCountCol]) {
      const num = parseInt(row[mapping.completedCountCol], 10);
      if (!Number.isNaN(num) && num >= 0) {
        group.summaryCompleted = Math.min(1000, num);
      }
    }
    if (mapping.totalCountCol >= 0 && row[mapping.totalCountCol]) {
      const num = parseInt(row[mapping.totalCountCol], 10);
      if (!Number.isNaN(num) && num > 0) {
        group.summaryTotal = Math.min(1000, num);
      }
    }
    if (mapping.percentCol >= 0 && row[mapping.percentCol]) {
      const num = parseInt(row[mapping.percentCol].replace('%', ''), 10);
      if (!Number.isNaN(num) && num >= 0 && num <= 100) {
        group.summaryPercent = num;
      }
    }

    groups.set(identityKey, group);
  }

  if (groups.size === 0) {
    validationErrors.push(
      'Зөв бөглөгдсөн сурагчийн мөр олдсонгүй. Сонгосон багануудаа шалгана уу.'
    );
    return {
      drafts: [],
      validationErrors,
      skippedRows,
      totalRowsProcessed: rows.length - 1,
    };
  }

  const drafts: StagedParentReportDraft[] = [];

  for (const g of groups.values()) {
    const computedReportId = buildSafeReportId(defaultGrade, g.identityKey);

    const matchedExisting = existingReports.find((rep) => {
      if (rep.id === computedReportId) return true;
      if (rep.grade !== defaultGrade) return false;
      if (
        g.studentUsername &&
        rep.studentUsername &&
        rep.studentUsername.toLowerCase() === g.studentUsername.toLowerCase()
      ) {
        return true;
      }
      return rep.studentName.toLowerCase() === g.studentName.toLowerCase();
    });

    const trimmedActivities = g.activities.slice(0, 100);
    let completedCount = 0;
    let incompleteCount = 0;
    let progressPercent = -1;

    if (trimmedActivities.length > 0) {
      completedCount = trimmedActivities.filter(
        (a) => a.status === 'completed'
      ).length;
      incompleteCount = trimmedActivities.length - completedCount;
      progressPercent = Math.round(
        (completedCount / trimmedActivities.length) * 100
      );
    } else if (
      g.summaryCompleted !== null &&
      g.summaryTotal !== null &&
      g.summaryTotal > 0
    ) {
      completedCount = Math.min(g.summaryCompleted, g.summaryTotal);
      incompleteCount = Math.max(0, g.summaryTotal - completedCount);
      progressPercent =
        g.summaryPercent !== null
          ? g.summaryPercent
          : Math.round((completedCount / g.summaryTotal) * 100);
    } else if (g.summaryCompleted !== null) {
      completedCount = g.summaryCompleted;
      incompleteCount = 0;
      progressPercent = g.summaryPercent !== null ? g.summaryPercent : -1;
    } else if (g.summaryPercent !== null) {
      progressPercent = g.summaryPercent;
    }

    const sortedDates = [...g.dates].filter(Boolean).sort();
    const lastActivityDate =
      sortedDates.length > 0 ? sortedDates[sortedDates.length - 1] : '';

    let plaintextCode: string | null = null;
    let activeCodeHash: string;
    let codeHint: string;
    let revoked = false;
    let matchStatus: 'new' | 'update' = 'new';

    if (matchedExisting && matchedExisting.activeCodeHash && !matchedExisting.revoked) {
      matchStatus = 'update';
      activeCodeHash = matchedExisting.activeCodeHash;
      codeHint = matchedExisting.codeHint;
      revoked = false;
    } else {
      matchStatus = matchedExisting ? 'update' : 'new';
      plaintextCode = generateAccessCode();
      activeCodeHash = await hashAccessCode(plaintextCode);
      codeHint = maskAccessCode(plaintextCode);
      revoked = false;
    }

    drafts.push({
      report: {
        id: matchedExisting ? matchedExisting.id : computedReportId,
        studentName: g.studentName,
        studentUsername: g.studentUsername,
        grade: defaultGrade,
        classGroup: defaultClassGroup.trim().slice(0, 40) || `${defaultGrade}А`,
        courseName: g.courseName,
        activities: trimmedActivities,
        completedCount,
        incompleteCount,
        progressPercent,
        lastActivityDate,
        teacherNote: g.notes.join(' ').slice(0, 600),
        activeCodeHash,
        codeHint,
        revoked,
        importedByUid,
      },
      plaintextCode,
      matchStatus,
      matchedExistingId: matchedExisting?.id,
    });
  }

  return {
    drafts,
    validationErrors: [],
    skippedRows,
    totalRowsProcessed: rows.length - 1,
  };
}

export const SAMPLE_CODEORG_ACTIVITY_CSV = `Student Name,Username,Course,Activity,Status,Completion Date,Teacher Note
Б. Тэмүүлэн,temuulen_5a,CS Fundamentals Course D,Lesson 1: Graph Paper Programming,Completed,2026-11-18,Алгоритм болон давталтын бодлогыг маш сайн гүйцэтгэсэн.
Б. Тэмүүлэн,temuulen_5a,CS Fundamentals Course D,Lesson 2: Maze Sequencing,Completed,2026-11-22,
Б. Тэмүүлэн,temuulen_5a,CS Fundamentals Course D,Lesson 3: Artist Loops,Completed,2026-11-28,
Б. Тэмүүлэн,temuulen_5a,CS Fundamentals Course D,Lesson 4: Conditionals with Bee,Incomplete,,
Э. Анужин,anujin_5a,CS Fundamentals Course D,Lesson 1: Graph Paper Programming,Completed,2026-11-18,Бүх даалгавраа хугацаанаас нь өмнө амжилттай дуусгалаа.
Э. Анужин,anujin_5a,CS Fundamentals Course D,Lesson 2: Maze Sequencing,Completed,2026-11-21,
Э. Анужин,anujin_5a,CS Fundamentals Course D,Lesson 3: Artist Loops,Completed,2026-11-25,
Э. Анужин,anujin_5a,CS Fundamentals Course D,Lesson 4: Conditionals with Bee,Completed,2026-12-01,
Г. Билгүүн,,CS Fundamentals Course D,Lesson 1: Graph Paper Programming,Completed,2026-11-20,Давталт ба нөхцөлт алгоритмын дасгал дээр нэмэлт давталт хийх шаардлагатай.
Г. Билгүүн,,CS Fundamentals Course D,Lesson 2: Maze Sequencing,Incomplete,,`;

export const SAMPLE_CODEORG_CSV = `Student Name,Username,Course,Completed Levels,Total Levels,Progress,Lesson 1: Sequencing,Lesson 2: Loops,Lesson 3: Events,Last Activity,Teacher Note
Б. Тэмүүлэн,temuulen_5a,CS Fundamentals Course D,38,45,84%,12/12,15/18,11/15,2026-12-01,Алгоритм болон давталтын бодлогыг маш сайн гүйцэтгэсэн.
Э. Анужин,anujin_5a,CS Fundamentals Course D,43,45,96%,12/12,18/18,13/15,2026-12-02,Бүх даалгавраа хугацаанаас нь өмнө амжилттай дуусгалаа.
Г. Билгүүн,bilguun_5a,CS Fundamentals Course D,27,45,60%,10/12,10/18,7/15,2026-11-29,Давталт ба нөхцөлт алгоритмын дасгал дээр нэмэлт давталт хийх шаардлагатай.`;

/**
 * Triggers a clean browser download for a generated worksheet or teacher code-sheet.
 */
export function triggerTextDownload(
  filename: string,
  content: string,
  mimeType = 'text/plain;charset=utf-8'
) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
