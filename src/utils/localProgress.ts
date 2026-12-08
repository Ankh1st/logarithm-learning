import { AchievementTier, GradeNumber, LocalQuizResult } from '../types/lms';

const QUIZ_RESULTS_KEY = 'logarithm_local_quiz_results_v1';
const CHALLENGE_STATE_KEY = 'logarithm_local_challenge_state_v1';
const LEARNING_STATE_KEY = 'logarithm_local_learning_state_v1';
const SELECTED_GRADE_KEY = 'logarithm_selected_grade_v1';

export interface LocalChallengeState {
  completedIds: string[];
  totalXp: number;
  badges: string[];
}

export interface LocalLearningState {
  completedLessonIds: string[];
  viewedMaterialIds: string[];
  lessonXpMap: Record<string, number>;
  lessonXp: number;
}

function getSafeStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore unavailable localStorage
  }
  return null;
}

export function getAchievementTier(percent: number): AchievementTier {
  if (percent >= 90) return 'Маш сайн';
  if (percent >= 80) return 'Тун сайн';
  if (percent >= 60) return 'Сайн';
  return 'Давтлага шаардлагатай';
}

export function getLocalQuizResults(): LocalQuizResult[] {
  const storage = getSafeStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(QUIZ_RESULTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalQuizResult(result: LocalQuizResult): LocalQuizResult[] {
  const existing = getLocalQuizResults().filter(
    (item) => item.quizId !== result.quizId
  );
  const next = [result, ...existing].slice(0, 30);
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.setItem(QUIZ_RESULTS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }
  return next;
}

export function clearLocalQuizResults(): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.removeItem(QUIZ_RESULTS_KEY);
  } catch {
    // Ignore
  }
}

export function getLocalChallengeState(): LocalChallengeState {
  const storage = getSafeStorage();
  if (!storage) return { completedIds: [], totalXp: 0, badges: [] };
  try {
    const raw = storage.getItem(CHALLENGE_STATE_KEY);
    if (!raw) return { completedIds: [], totalXp: 0, badges: [] };
    const parsed = JSON.parse(raw);
    return {
      completedIds: Array.isArray(parsed.completedIds) ? parsed.completedIds : [],
      totalXp: typeof parsed.totalXp === 'number' ? parsed.totalXp : 0,
      badges: Array.isArray(parsed.badges) ? parsed.badges : [],
    };
  } catch {
    return { completedIds: [], totalXp: 0, badges: [] };
  }
}

export function recordLocalChallengeWin(
  challengeId: string,
  xpReward: number,
  badgeName: string
): LocalChallengeState {
  const current = getLocalChallengeState();
  if (current.completedIds.includes(challengeId)) {
    return current;
  }
  const next: LocalChallengeState = {
    completedIds: [...current.completedIds, challengeId],
    totalXp: current.totalXp + xpReward,
    badges: current.badges.includes(badgeName)
      ? current.badges
      : [...current.badges, badgeName],
  };
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.setItem(CHALLENGE_STATE_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  }
  return next;
}

export function clearLocalChallengeState(): LocalChallengeState {
  const empty: LocalChallengeState = { completedIds: [], totalXp: 0, badges: [] };
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.removeItem(CHALLENGE_STATE_KEY);
    } catch {
      // Ignore
    }
  }
  return empty;
}

function sumXpMap(map: Record<string, number>): number {
  return Object.values(map).reduce(
    (sum, val) => sum + (typeof val === 'number' && val > 0 ? val : 0),
    0
  );
}

export function getLocalLearningState(): LocalLearningState {
  const empty: LocalLearningState = {
    completedLessonIds: [],
    viewedMaterialIds: [],
    lessonXpMap: {},
    lessonXp: 0,
  };
  const storage = getSafeStorage();
  if (!storage) return empty;

  try {
    const raw = storage.getItem(LEARNING_STATE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw);
    const completedLessonIds = Array.isArray(parsed.completedLessonIds)
      ? parsed.completedLessonIds.filter((id: unknown): id is string => typeof id === 'string')
      : [];
    const viewedMaterialIds = Array.isArray(parsed.viewedMaterialIds)
      ? parsed.viewedMaterialIds.filter((id: unknown): id is string => typeof id === 'string')
      : [];
    const lessonXpMap: Record<string, number> =
      parsed.lessonXpMap && typeof parsed.lessonXpMap === 'object'
        ? parsed.lessonXpMap
        : {};
    const computedXp = sumXpMap(lessonXpMap);
    const lessonXp =
      computedXp > 0
        ? computedXp
        : typeof parsed.lessonXp === 'number' && parsed.lessonXp > 0
        ? parsed.lessonXp
        : 0;

    return {
      completedLessonIds,
      viewedMaterialIds,
      lessonXpMap,
      lessonXp,
    };
  } catch {
    return empty;
  }
}

function saveLocalLearningState(state: LocalLearningState): LocalLearningState {
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.setItem(LEARNING_STATE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota issues
    }
  }
  return state;
}

export function toggleLocalLessonComplete(
  lessonId: string,
  xpReward: number
): { state: LocalLearningState; nowCompleted: boolean } {
  const current = getLocalLearningState();
  const isAlreadyDone = current.completedLessonIds.includes(lessonId);
  const safeXp = Math.max(0, Math.round(xpReward || 0));

  if (isAlreadyDone) {
    const nextMap = { ...current.lessonXpMap };
    delete nextMap[lessonId];
    const nextState: LocalLearningState = {
      ...current,
      completedLessonIds: current.completedLessonIds.filter((id) => id !== lessonId),
      lessonXpMap: nextMap,
      lessonXp: sumXpMap(nextMap),
    };
    return { state: saveLocalLearningState(nextState), nowCompleted: false };
  }

  const nextMap: Record<string, number> = {
    ...current.lessonXpMap,
    [lessonId]: safeXp,
  };
  const nextState: LocalLearningState = {
    ...current,
    completedLessonIds: [...current.completedLessonIds, lessonId],
    lessonXpMap: nextMap,
    lessonXp: sumXpMap(nextMap),
  };
  return { state: saveLocalLearningState(nextState), nowCompleted: true };
}

export function markLocalMaterialViewed(materialId: string): LocalLearningState {
  const current = getLocalLearningState();
  if (current.viewedMaterialIds.includes(materialId)) {
    return current;
  }
  const nextState: LocalLearningState = {
    ...current,
    viewedMaterialIds: [...current.viewedMaterialIds, materialId],
  };
  return saveLocalLearningState(nextState);
}

export function clearLocalLearningState(): LocalLearningState {
  const empty: LocalLearningState = {
    completedLessonIds: [],
    viewedMaterialIds: [],
    lessonXpMap: {},
    lessonXp: 0,
  };
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.removeItem(LEARNING_STATE_KEY);
    } catch {
      // Ignore
    }
  }
  return empty;
}

export function getPreferredStudentGrade(): GradeNumber {
  const storage = getSafeStorage();
  if (!storage) return 4;
  try {
    const raw = Number(storage.getItem(SELECTED_GRADE_KEY));
    if (raw >= 4 && raw <= 9) return raw as GradeNumber;
  } catch {
    // Ignore
  }
  return 4;
}

export function setPreferredStudentGrade(grade: GradeNumber): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.setItem(SELECTED_GRADE_KEY, String(grade));
  } catch {
    // Ignore
  }
}

export function clearAllLocalStudentProgress(): {
  learning: LocalLearningState;
  challenge: LocalChallengeState;
  quizzes: LocalQuizResult[];
} {
  clearLocalQuizResults();
  const challenge = clearLocalChallengeState();
  const learning = clearLocalLearningState();
  return {
    learning,
    challenge,
    quizzes: [],
  };
}

export function computeGamerLevel(xp: number): {
  level: number;
  rankTitle: string;
  nextLevelXp: number;
  progressPercent: number;
} {
  const safeXp = Math.max(0, Math.round(xp));
  const level = Math.floor(safeXp / 250) + 1;
  const currentFloor = (level - 1) * 250;
  const nextLevelXp = level * 250;
  const progressPercent = Math.min(
    100,
    Math.round(((safeXp - currentFloor) / 250) * 100)
  );

  const ranks = [
    'Шинэ тоглогч',
    'Логик судлаач',
    'Код угсрагч',
    'Систем хөгжүүлэгч',
    'Алгоритм мастер',
    'Логарифм домог',
  ];
  const rankTitle = ranks[Math.min(ranks.length - 1, level - 1)];

  return { level, rankTitle, nextLevelXp, progressPercent };
}
