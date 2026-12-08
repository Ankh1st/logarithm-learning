import {
  AchievementTier,
  DifficultyLevel,
  QuestionType,
  Quiz,
  QuizQuestion,
} from '../types/lms';
import { getAchievementTier } from './localProgress';

export type AnswerValue = number | number[] | string;

export const QUESTION_TYPE_LABEL: Record<QuestionType, string> = {
  multiple_choice: 'Нэг сонголттой',
  multiple_select: 'Олон сонголттой',
  true_false: 'Үнэн / Худал',
  short_answer: 'Богино хариулт',
  fill_blank: 'Хоосон зай нөхөх',
};

export const DIFFICULTY_ENGLISH: Record<DifficultyLevel, string> = {
  Анхан: 'Easy',
  Дунд: 'Medium',
  Ахисан: 'Hard',
};

export const TIER_META: Record<
  string,
  {
    english: string;
    badgeClass: string;
    bannerClass: string;
    barClass: string;
    rangeLabel: string;
  }
> = {
  'Маш сайн': {
    english: 'Excellent',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    bannerClass: 'from-emerald-50 via-white to-teal-50 border-emerald-200',
    barClass: 'from-[#10B981] to-teal-500',
    rangeLabel: '90–100%',
  },
  'Тун сайн': {
    english: 'Very Good',
    badgeClass: 'bg-cyan-100 text-cyan-800 border-cyan-200',
    bannerClass: 'from-cyan-50 via-white to-blue-50 border-cyan-200',
    barClass: 'from-[#06B6D4] to-blue-500',
    rangeLabel: '80–89%',
  },
  Сайн: {
    english: 'Good',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
    bannerClass: 'from-amber-50 via-white to-orange-50 border-amber-200',
    barClass: 'from-[#F59E0B] to-orange-500',
    rangeLabel: '60–79%',
  },
  'Давтлага шаардлагатай': {
    english: 'Needs Practice',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
    bannerClass: 'from-rose-50 via-white to-orange-50 border-rose-200',
    barClass: 'from-rose-500 to-orange-500',
    rangeLabel: '0–59%',
  },
  // Legacy localStorage tier fallbacks
  Чадваржсан: {
    english: 'Very Good',
    badgeClass: 'bg-cyan-100 text-cyan-800 border-cyan-200',
    bannerClass: 'from-cyan-50 via-white to-blue-50 border-cyan-200',
    barClass: 'from-[#06B6D4] to-blue-500',
    rangeLabel: '80–89%',
  },
  'Хөгжиж буй': {
    english: 'Good',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
    bannerClass: 'from-amber-50 via-white to-orange-50 border-amber-200',
    barClass: 'from-[#F59E0B] to-orange-500',
    rangeLabel: '60–79%',
  },
  'Анхан шат': {
    english: 'Needs Practice',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
    bannerClass: 'from-rose-50 via-white to-orange-50 border-rose-200',
    barClass: 'from-rose-500 to-orange-500',
    rangeLabel: '0–59%',
  },
};

export function normalizeShortAnswer(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function getQuizTimeLimitMinutes(
  quiz: Pick<Quiz, 'timeLimitMinutes'>
): number {
  return typeof quiz.timeLimitMinutes === 'number' ? quiz.timeLimitMinutes : 15;
}

export function getQuizTotalPoints(questions: QuizQuestion[]): number {
  return questions.reduce((sum, q) => sum + Math.max(1, q.points || 1), 0);
}

export function isQuestionAnswered(
  q: QuizQuestion,
  answer: AnswerValue | undefined
): boolean {
  if (answer === undefined || answer === null) return false;
  const qType = q.type || 'multiple_choice';
  if (qType === 'multiple_choice' || qType === 'true_false') {
    return typeof answer === 'number' && answer >= 0;
  }
  if (qType === 'multiple_select') {
    return Array.isArray(answer) && answer.length > 0;
  }
  if (qType === 'short_answer' || qType === 'fill_blank') {
    return typeof answer === 'string' && answer.trim().length > 0;
  }
  return false;
}

export function evaluateQuestion(
  q: QuizQuestion,
  answer: AnswerValue | undefined
): boolean {
  const qType = q.type || 'multiple_choice';
  if (answer === undefined || answer === null) return false;

  if (qType === 'multiple_choice' || qType === 'true_false') {
    return typeof answer === 'number' && answer === q.correctIndex;
  }

  if (qType === 'multiple_select') {
    if (!Array.isArray(answer)) return false;
    const expected = [...new Set(q.correctIndices || [q.correctIndex])].sort(
      (a, b) => a - b
    );
    const actual = [...new Set(answer)].sort((a, b) => a - b);
    return (
      expected.length > 0 &&
      expected.length === actual.length &&
      expected.every((val, i) => val === actual[i])
    );
  }

  if (qType === 'short_answer' || qType === 'fill_blank') {
    if (typeof answer !== 'string') return false;
    const norm = normalizeShortAnswer(answer);
    if (!norm) return false;
    const accepted = (q.acceptedAnswers || [])
      .map(normalizeShortAnswer)
      .filter(Boolean);
    return accepted.includes(norm);
  }

  return false;
}

export function formatStudentAnswer(
  q: QuizQuestion,
  answer: AnswerValue | undefined
): string {
  if (!isQuestionAnswered(q, answer)) {
    return 'Хариулаагүй';
  }
  const qType = q.type || 'multiple_choice';
  if (qType === 'multiple_choice' || qType === 'true_false') {
    return q.options[answer as number] ?? 'Хариулаагүй';
  }
  if (qType === 'multiple_select') {
    const selected = [...(answer as number[])]
      .sort((a, b) => a - b)
      .map((i) => q.options[i])
      .filter(Boolean);
    return selected.length > 0 ? selected.join(', ') : 'Хариулаагүй';
  }
  return (answer as string).trim() || 'Хариулаагүй';
}

export function formatCorrectAnswer(q: QuizQuestion): string {
  const qType = q.type || 'multiple_choice';
  if (qType === 'multiple_select') {
    const indices = [...new Set(q.correctIndices || [q.correctIndex])].sort(
      (a, b) => a - b
    );
    return indices.map((i) => q.options[i]).filter(Boolean).join(', ');
  }
  if (qType === 'short_answer' || qType === 'fill_blank') {
    return (q.acceptedAnswers || []).filter(Boolean).join(' / ');
  }
  return q.options[q.correctIndex] || '';
}

export interface TopicBreakdownItem {
  topic: string;
  correct: number;
  total: number;
  earnedPoints: number;
  totalPoints: number;
  percent: number;
  needsPractice: boolean;
}

export interface QuizEvaluation {
  correctCount: number;
  incorrectCount: number;
  earnedPoints: number;
  totalPoints: number;
  percent: number;
  tier: AchievementTier;
  passed: boolean;
  passingPercent: number;
  topicBreakdown: TopicBreakdownItem[];
  weakTopics: string[];
}

export function gradeQuiz(
  quiz: Quiz,
  answers: Record<number, AnswerValue>
): QuizEvaluation {
  const questions = quiz.questions;
  const total = questions.length;
  const passingPercent =
    typeof quiz.passingScorePercent === 'number' ? quiz.passingScorePercent : 70;

  let correctCount = 0;
  let earnedPoints = 0;
  let totalPoints = 0;

  const topicMap = new Map<
    string,
    {
      topic: string;
      correct: number;
      total: number;
      earnedPoints: number;
      totalPoints: number;
    }
  >();

  questions.forEach((q, idx) => {
    const pts = Math.max(1, q.points || 1);
    totalPoints += pts;
    const ok = evaluateQuestion(q, answers[idx]);
    if (ok) {
      correctCount++;
      earnedPoints += pts;
    }
    const tName = q.topic?.trim() || quiz.topic?.trim() || quiz.subject?.trim() || 'Ерөнхий';
    const cur = topicMap.get(tName) || {
      topic: tName,
      correct: 0,
      total: 0,
      earnedPoints: 0,
      totalPoints: 0,
    };
    cur.total += 1;
    cur.totalPoints += pts;
    if (ok) {
      cur.correct += 1;
      cur.earnedPoints += pts;
    }
    topicMap.set(tName, cur);
  });

  const percent =
    totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0;
  const tier = getAchievementTier(percent);
  const passed = percent >= passingPercent;

  const practiceThreshold = Math.max(60, passingPercent);
  const topicBreakdown: TopicBreakdownItem[] = Array.from(topicMap.values()).map(
    (t) => {
      const topicPercent =
        t.totalPoints > 0 ? Math.round((t.earnedPoints / t.totalPoints) * 100) : 0;
      return {
        ...t,
        percent: topicPercent,
        needsPractice: topicPercent < practiceThreshold,
      };
    }
  );

  const weakTopics = topicBreakdown
    .filter((t) => t.needsPractice)
    .map((t) => t.topic);

  return {
    correctCount,
    incorrectCount: total - correctCount,
    earnedPoints,
    totalPoints,
    percent,
    tier,
    passed,
    passingPercent,
    topicBreakdown,
    weakTopics,
  };
}
