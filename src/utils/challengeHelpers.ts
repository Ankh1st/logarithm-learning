import {
  ChallengeCategory,
  ChallengeFormat,
  ChallengeItem,
  DifficultyLevel,
} from '../types/lms';

export interface ChallengeCategoryMeta {
  id: ChallengeCategory;
  label: string;
  englishLabel: string;
  chipClass: string;
  accentText: string;
  accentBg: string;
}

export const CHALLENGE_CATEGORY_LIST: ChallengeCategoryMeta[] = [
  {
    id: 'coding',
    label: 'Кодчилолын сорил',
    englishLabel: 'Coding Challenges',
    chipClass: 'bg-violet-50 border-violet-200 text-[#7C3AED]',
    accentText: 'text-[#7C3AED]',
    accentBg: 'bg-violet-100',
  },
  {
    id: 'scratch',
    label: 'Scratch төсөл',
    englishLabel: 'Scratch Projects',
    chipClass: 'bg-amber-50 border-amber-200 text-amber-700',
    accentText: 'text-amber-700',
    accentBg: 'bg-amber-100',
  },
  {
    id: 'codeorg',
    label: 'Code.org дасгал',
    englishLabel: 'Code.org Activities',
    chipClass: 'bg-cyan-50 border-cyan-200 text-cyan-700',
    accentText: 'text-cyan-700',
    accentBg: 'bg-cyan-100',
  },
  {
    id: 'blockly',
    label: 'Blockly Games',
    englishLabel: 'Blockly Games',
    chipClass: 'bg-blue-50 border-blue-200 text-blue-700',
    accentText: 'text-blue-700',
    accentBg: 'bg-blue-100',
  },
  {
    id: 'logic',
    label: 'Логик сэтгэлгээ',
    englishLabel: 'Logical Thinking',
    chipClass: 'bg-pink-50 border-pink-200 text-[#EC4899]',
    accentText: 'text-[#EC4899]',
    accentBg: 'bg-pink-100',
  },
  {
    id: 'knowledge',
    label: 'Компьютерийн мэдлэг',
    englishLabel: 'Computer Knowledge',
    chipClass: 'bg-indigo-50 border-indigo-200 text-indigo-700',
    accentText: 'text-indigo-700',
    accentBg: 'bg-indigo-100',
  },
  {
    id: 'practical',
    label: 'Практик МХТ даалгавар',
    englishLabel: 'Practical ICT Tasks',
    chipClass: 'bg-emerald-50 border-emerald-200 text-emerald-700',
    accentText: 'text-emerald-700',
    accentBg: 'bg-emerald-100',
  },
  {
    id: 'creative',
    label: 'Бүтээлч төсөл',
    englishLabel: 'Creative Projects',
    chipClass: 'bg-rose-50 border-rose-200 text-rose-700',
    accentText: 'text-rose-700',
    accentBg: 'bg-rose-100',
  },
];

export const CHALLENGE_CATEGORY_MAP: Record<
  ChallengeCategory,
  ChallengeCategoryMeta
> = CHALLENGE_CATEGORY_LIST.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<ChallengeCategory, ChallengeCategoryMeta>
);

export const CHALLENGE_FORMAT_LABELS: Record<
  ChallengeFormat,
  { label: string; badgeClass: string }
> = {
  interactive: {
    label: 'Интерактив асуулт',
    badgeClass: 'bg-violet-50 border-violet-200 text-[#7C3AED]',
  },
  external: {
    label: 'Гадаад дасгал',
    badgeClass: 'bg-cyan-50 border-cyan-200 text-cyan-700',
  },
  practical: {
    label: 'Практик даалгавар',
    badgeClass: 'bg-emerald-50 border-emerald-200 text-emerald-700',
  },
};

export const DIFFICULTY_BADGE_META: Record<
  DifficultyLevel,
  { english: string; badgeClass: string }
> = {
  Анхан: {
    english: 'Easy',
    badgeClass: 'bg-emerald-50 border-emerald-200 text-emerald-700',
  },
  Дунд: {
    english: 'Medium',
    badgeClass: 'bg-amber-50 border-amber-200 text-amber-700',
  },
  Ахисан: {
    english: 'Hard',
    badgeClass: 'bg-rose-50 border-rose-200 text-rose-700',
  },
};

export function getChallengeFormat(ch: ChallengeItem): ChallengeFormat {
  if (ch.challengeFormat) return ch.challengeFormat;
  if (ch.externalUrl && !ch.options?.length && !ch.correctAnswer) {
    return 'external';
  }
  return 'interactive';
}

export function getChallengeCategoryMeta(
  category: ChallengeCategory
): ChallengeCategoryMeta {
  return CHALLENGE_CATEGORY_MAP[category] || CHALLENGE_CATEGORY_MAP.coding;
}

export function getChallengeShortDescription(ch: ChallengeItem): string {
  return ch.shortDescription?.trim() || ch.prompt;
}

export function getChallengeEstimatedMinutes(ch: ChallengeItem): number {
  return typeof ch.estimatedMinutes === 'number' && ch.estimatedMinutes > 0
    ? ch.estimatedMinutes
    : 15;
}

export function normalizeChallengeAnswer(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function evaluateInteractiveChallenge(
  ch: ChallengeItem,
  userAnswer: string
): boolean {
  const actual = normalizeChallengeAnswer(userAnswer);
  if (!actual) return false;
  const expected = normalizeChallengeAnswer(ch.correctAnswer);
  return actual === expected;
}

export function selectDailyChallenge(
  challenges: ChallengeItem[],
  date: Date = new Date()
): ChallengeItem | null {
  const published = challenges.filter((c) => c.published === true);
  if (published.length === 0) return null;

  const flagged = published.find((c) => c.isDaily === true);
  if (flagged) return flagged;

  const startOfYear = new Date(date.getFullYear(), 0, 0);
  const diffMs = date.getTime() - startOfYear.getTime();
  const dayOfYear = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  return published[dayOfYear % published.length];
}

export function selectWeeklyChallenge(
  challenges: ChallengeItem[],
  date: Date = new Date()
): ChallengeItem | null {
  const published = challenges.filter((c) => c.published === true);
  if (published.length === 0) return null;

  const flagged = published.find((c) => c.isWeekly === true);
  if (flagged) return flagged;

  const daily = selectDailyChallenge(published, date);
  const startOfYear = new Date(date.getFullYear(), 0, 0);
  const weekOfYear = Math.floor(
    (date.getTime() - startOfYear.getTime()) / (1000 * 60 * 60 * 24 * 7)
  );
  const candidate = published[(weekOfYear + 2) % published.length];
  if (daily && candidate.id === daily.id && published.length > 1) {
    return published[(weekOfYear + 3) % published.length];
  }
  return candidate;
}

export function suggestNextChallenge(
  current: ChallengeItem,
  challenges: ChallengeItem[],
  completedIds: string[]
): ChallengeItem | null {
  const others = challenges.filter(
    (c) => c.published === true && c.id !== current.id
  );
  if (others.length === 0) return null;

  const scoreCandidate = (c: ChallengeItem): number => {
    let score = 0;
    if (!completedIds.includes(c.id)) score += 100;
    if (c.grade === current.grade) score += 30;
    else if (c.grade === current.grade + 1) score += 15;
    if (c.category === current.category) score += 20;
    if (c.difficulty === current.difficulty) score += 5;
    return score;
  };

  return [...others].sort((a, b) => scoreCandidate(b) - scoreCandidate(a))[0];
}
