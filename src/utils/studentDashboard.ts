import {
  ChallengeCategory,
  ChallengeItem,
  GradeNumber,
  Lesson,
  LocalQuizResult,
  MaterialItem,
  Quiz,
} from '../types/lms';
import {
  computeGamerLevel,
  LocalChallengeState,
  LocalLearningState,
} from './localProgress';

export type AchievementIconKey =
  | 'book'
  | 'clipboard'
  | 'sparkles'
  | 'code'
  | 'brain'
  | 'trophy';

export interface AchievementBadgeStatus {
  id:
    | 'first-lesson'
    | 'quiz-starter'
    | 'perfect-score'
    | 'coding-explorer'
    | 'logic-master'
    | 'challenge-champion';
  title: string;
  englishTitle: string;
  description: string;
  criteriaText: string;
  earned: boolean;
  progressText: string;
  iconKey: AchievementIconKey;
  accentGradient: string;
  borderClass: string;
  badgeTextClass: string;
}

const CODING_CHALLENGE_CATEGORIES: ChallengeCategory[] = [
  'coding',
  'scratch',
  'codeorg',
  'blockly',
];

export function evaluateStudentAchievements(params: {
  completedLessonIds: string[];
  quizResults: LocalQuizResult[];
  completedChallengeIds: string[];
  challenges: ChallengeItem[];
}): AchievementBadgeStatus[] {
  const { completedLessonIds, quizResults, completedChallengeIds, challenges } =
    params;

  const uniqueCompletedLessons = new Set(completedLessonIds);
  const uniqueCompletedChallenges = new Set(completedChallengeIds);

  const bestQuizPercent =
    quizResults.length > 0
      ? Math.max(...quizResults.map((r) => r.percent))
      : 0;
  const hasPerfectScore = quizResults.some((r) => r.percent >= 100);

  const challengeById = new Map<string, ChallengeItem>();
  challenges.forEach((c) => challengeById.set(c.id, c));

  let codingChallengesDone = 0;
  let logicChallengesDone = 0;

  uniqueCompletedChallenges.forEach((id) => {
    const item = challengeById.get(id);
    if (!item) return;
    if (CODING_CHALLENGE_CATEGORIES.includes(item.category)) {
      codingChallengesDone += 1;
    }
    if (item.category === 'logic') {
      logicChallengesDone += 1;
    }
  });

  const totalChallengesDone = uniqueCompletedChallenges.size;

  return [
    {
      id: 'first-lesson',
      title: 'Анхны хичээл',
      englishTitle: 'First Lesson',
      description: 'Анхны хичээлээ амжилттай судалж дуусгасан.',
      criteriaText: '1 хичээлийг "Дууссан" гэж тэмдэглэх',
      earned: uniqueCompletedLessons.size >= 1,
      progressText: `${Math.min(uniqueCompletedLessons.size, 1)} / 1 хичээл`,
      iconKey: 'book',
      accentGradient: 'from-[#7C3AED] to-indigo-600',
      borderClass: 'border-violet-200 bg-violet-50/70',
      badgeTextClass: 'text-[#7C3AED]',
    },
    {
      id: 'quiz-starter',
      title: 'Сорил эхлүүлэгч',
      englishTitle: 'Quiz Starter',
      description: 'Өөрийгөө үнэлэх анхны сорилоо амжилттай өгсөн.',
      criteriaText: '1 өөрийгөө үнэлэх сорил дуусгах',
      earned: quizResults.length >= 1,
      progressText: `${Math.min(quizResults.length, 1)} / 1 сорил`,
      iconKey: 'clipboard',
      accentGradient: 'from-[#F59E0B] to-orange-500',
      borderClass: 'border-amber-200 bg-amber-50/70',
      badgeTextClass: 'text-amber-700',
    },
    {
      id: 'perfect-score',
      title: 'Төгс оноо',
      englishTitle: 'Perfect Score',
      description: 'Өөрийгөө үнэлэх сорилд 100% үнэлгээ авсан.',
      criteriaText: 'Аль нэг сорилд 100% оноо авах',
      earned: hasPerfectScore,
      progressText: `Шилдэг дүн: ${bestQuizPercent}% / 100%`,
      iconKey: 'sparkles',
      accentGradient: 'from-[#10B981] to-teal-500',
      borderClass: 'border-emerald-200 bg-emerald-50/70',
      badgeTextClass: 'text-emerald-700',
    },
    {
      id: 'coding-explorer',
      title: 'Код судлаач',
      englishTitle: 'Coding Explorer',
      description: 'Кодчилол, Scratch, Code.org эсвэл Blockly даалгавар давсан.',
      criteriaText: 'Кодчиллын ангиллын 1 Challenge давах',
      earned: codingChallengesDone >= 1,
      progressText: `${Math.min(codingChallengesDone, 1)} / 1 код даалгавар`,
      iconKey: 'code',
      accentGradient: 'from-[#06B6D4] to-blue-600',
      borderClass: 'border-cyan-200 bg-cyan-50/70',
      badgeTextClass: 'text-cyan-700',
    },
    {
      id: 'logic-master',
      title: 'Логикийн мастер',
      englishTitle: 'Logic Master',
      description: 'Логик сэтгэлгээний Challenge даалгаврыг амжилттай бодсон.',
      criteriaText: 'Логик (Logic) ангиллын 1 Challenge давах',
      earned: logicChallengesDone >= 1,
      progressText: `${Math.min(logicChallengesDone, 1)} / 1 логик даалгавар`,
      iconKey: 'brain',
      accentGradient: 'from-fuchsia-500 to-[#7C3AED]',
      borderClass: 'border-fuchsia-200 bg-fuchsia-50/70',
      badgeTextClass: 'text-fuchsia-700',
    },
    {
      id: 'challenge-champion',
      title: 'Challenge аварга',
      englishTitle: 'Challenge Champion',
      description: 'Олон сорил даалгавруудыг тууштай амжилттай давсан.',
      criteriaText: 'Нийт 3 Challenge даалгавар амжилттай бодох',
      earned: totalChallengesDone >= 3,
      progressText: `${Math.min(totalChallengesDone, 3)} / 3 даалгавар`,
      iconKey: 'trophy',
      accentGradient: 'from-[#EC4899] to-rose-500',
      borderClass: 'border-pink-200 bg-pink-50/70',
      badgeTextClass: 'text-pink-700',
    },
  ];
}

export interface DashboardProgressSummary {
  availableCounts: {
    lessons: number;
    materials: number;
    quizzes: number;
    challenges: number;
  };
  totalPublishedCounts: {
    lessons: number;
    materials: number;
    quizzes: number;
    challenges: number;
  };
  completedLessonsCount: number;
  viewedMaterialsCount: number;
  quizzesAttemptedCount: number;
  latestQuizResult: LocalQuizResult | null;
  averageQuizPercent: number;
  completedChallengesCount: number;
  totalXp: number;
  gamerLevel: ReturnType<typeof computeGamerLevel>;
}

export function computeDashboardStats(params: {
  lessons: Lesson[];
  materials: MaterialItem[];
  quizzes: Quiz[];
  challenges: ChallengeItem[];
  selectedGrade: number; // 0 = All grades (4-9), or 4..9
  learningState: LocalLearningState;
  quizResults: LocalQuizResult[];
  challengeState: LocalChallengeState;
}): DashboardProgressSummary {
  const {
    lessons,
    materials,
    quizzes,
    challenges,
    selectedGrade,
    learningState,
    quizResults,
    challengeState,
  } = params;

  const pubLessons = lessons.filter((l) => l.published === true);
  const pubMaterials = materials.filter((m) => m.published === true);
  const pubQuizzes = quizzes.filter((q) => q.published === true);
  const pubChallenges = challenges.filter((c) => c.published === true);

  const byGrade = <T extends { grade: GradeNumber }>(arr: T[]) =>
    selectedGrade === 0 ? arr : arr.filter((item) => item.grade === selectedGrade);

  const pubLessonIdSet = new Set(pubLessons.map((l) => l.id));
  const pubMaterialIdSet = new Set(pubMaterials.map((m) => m.id));
  const pubChallengeIdSet = new Set(pubChallenges.map((c) => c.id));

  const completedLessonsCount =
    pubLessons.length > 0
      ? new Set(
          learningState.completedLessonIds.filter((id) => pubLessonIdSet.has(id))
        ).size
      : new Set(learningState.completedLessonIds).size;

  const viewedMaterialsCount =
    pubMaterials.length > 0
      ? new Set(
          learningState.viewedMaterialIds.filter((id) => pubMaterialIdSet.has(id))
        ).size
      : new Set(learningState.viewedMaterialIds).size;

  const completedChallengesCount =
    pubChallenges.length > 0
      ? new Set(
          challengeState.completedIds.filter((id) => pubChallengeIdSet.has(id))
        ).size
      : new Set(challengeState.completedIds).size;

  const averageQuizPercent =
    quizResults.length > 0
      ? Math.round(
          quizResults.reduce((acc, item) => acc + item.percent, 0) /
            quizResults.length
        )
      : 0;

  const latestQuizResult = quizResults.length > 0 ? quizResults[0] : null;
  const totalXp =
    Math.max(0, learningState.lessonXp) + Math.max(0, challengeState.totalXp);

  return {
    availableCounts: {
      lessons: byGrade(pubLessons).length,
      materials: byGrade(pubMaterials).length,
      quizzes: byGrade(pubQuizzes).length,
      challenges: byGrade(pubChallenges).length,
    },
    totalPublishedCounts: {
      lessons: pubLessons.length,
      materials: pubMaterials.length,
      quizzes: pubQuizzes.length,
      challenges: pubChallenges.length,
    },
    completedLessonsCount,
    viewedMaterialsCount,
    quizzesAttemptedCount: quizResults.length,
    latestQuizResult,
    averageQuizPercent,
    completedChallengesCount,
    totalXp,
    gamerLevel: computeGamerLevel(totalXp),
  };
}

export type LearningPathStepKey =
  | 'learn_lesson'
  | 'explore_materials'
  | 'take_quiz'
  | 'try_challenge';

export type LearningPathStepStatus = 'done' | 'active' | 'pending' | 'empty';

export interface GradeLearningPathStep {
  stepNumber: 1 | 2 | 3 | 4;
  key: LearningPathStepKey;
  title: string;
  subtitle: string;
  doneCount: number;
  totalCount: number;
  status: LearningPathStepStatus;
  actionLabel: string;
  nextLesson?: Lesson;
  nextMaterial?: MaterialItem;
  nextQuiz?: Quiz;
  nextChallenge?: ChallengeItem;
}

export interface GradeLearningPath {
  grade: GradeNumber;
  steps: GradeLearningPathStep[];
  completedStepsCount: number;
  activeStepsCount: number;
  completionPercent: number;
  suggestedStep: GradeLearningPathStep | null;
}

export function buildGradeLearningPath(params: {
  grade: GradeNumber;
  lessons: Lesson[];
  materials: MaterialItem[];
  quizzes: Quiz[];
  challenges: ChallengeItem[];
  completedLessonIds: string[];
  viewedMaterialIds: string[];
  quizResults: LocalQuizResult[];
  completedChallengeIds: string[];
}): GradeLearningPath {
  const {
    grade,
    lessons,
    materials,
    quizzes,
    challenges,
    completedLessonIds,
    viewedMaterialIds,
    quizResults,
    completedChallengeIds,
  } = params;

  const gradeLessons = lessons
    .filter((l) => l.published === true && l.grade === grade)
    .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
  const gradeMaterials = materials.filter(
    (m) => m.published === true && m.grade === grade
  );
  const gradeQuizzes = quizzes.filter(
    (q) => q.published === true && q.grade === grade
  );
  const gradeChallenges = challenges.filter(
    (c) => c.published === true && c.grade === grade
  );

  const doneLessonSet = new Set(completedLessonIds);
  const viewedMaterialSet = new Set(viewedMaterialIds);
  const attemptedQuizSet = new Set(quizResults.map((r) => r.quizId));
  const doneChallengeSet = new Set(completedChallengeIds);

  const lessonsDone = gradeLessons.filter((l) => doneLessonSet.has(l.id)).length;
  const materialsDone = gradeMaterials.filter((m) =>
    viewedMaterialSet.has(m.id)
  ).length;
  const quizzesDone = gradeQuizzes.filter((q) =>
    attemptedQuizSet.has(q.id)
  ).length;
  const challengesDone = gradeChallenges.filter((c) =>
    doneChallengeSet.has(c.id)
  ).length;

  const nextLesson =
    gradeLessons.find((l) => !doneLessonSet.has(l.id)) || gradeLessons[0];
  const nextMaterial =
    gradeMaterials.find((m) => !viewedMaterialSet.has(m.id)) ||
    gradeMaterials[0];
  const nextQuiz =
    gradeQuizzes.find((q) => !attemptedQuizSet.has(q.id)) || gradeQuizzes[0];
  const nextChallenge =
    gradeChallenges.find((c) => !doneChallengeSet.has(c.id)) ||
    gradeChallenges[0];

  const rawSteps: Omit<GradeLearningPathStep, 'status'>[] = [
    {
      stepNumber: 1,
      key: 'learn_lesson',
      title: 'Хичээлээ судлах',
      subtitle: nextLesson
        ? `Дараагийн хичээл: ${nextLesson.title}`
        : `${grade}-р ангийн хичээл ороогүй байна`,
      doneCount: lessonsDone,
      totalCount: gradeLessons.length,
      actionLabel:
        lessonsDone === 0
          ? 'Хичээл эхлүүлэх'
          : lessonsDone < gradeLessons.length
          ? 'Дараагийн хичээл'
          : 'Дахин үзэх',
      nextLesson,
    },
    {
      stepNumber: 2,
      key: 'explore_materials',
      title: 'Нэмэлт материал судлах',
      subtitle: nextMaterial
        ? `Санал болгох файл: ${nextMaterial.title}`
        : `${grade}-р ангийн нэмэлт материал ороогүй байна`,
      doneCount: materialsDone,
      totalCount: gradeMaterials.length,
      actionLabel:
        materialsDone === 0 ? 'Материал үзэх' : 'Материалын сан нээх',
      nextMaterial,
    },
    {
      stepNumber: 3,
      key: 'take_quiz',
      title: 'Өөрийгөө үнэлэх сорил өгөх',
      subtitle: nextQuiz
        ? `Сорил: ${nextQuiz.title}`
        : `${grade}-р ангийн сорил ороогүй байна`,
      doneCount: quizzesDone,
      totalCount: gradeQuizzes.length,
      actionLabel: quizzesDone === 0 ? 'Сорил эхлүүлэх' : 'Өөр сорил өгөх',
      nextQuiz,
    },
    {
      stepNumber: 4,
      key: 'try_challenge',
      title: 'Challenge даалгавар турших',
      subtitle: nextChallenge
        ? `Даалгавар: ${nextChallenge.title}`
        : `${grade}-р ангийн Challenge ороогүй байна`,
      doneCount: challengesDone,
      totalCount: gradeChallenges.length,
      actionLabel:
        challengesDone === 0 ? 'Challenge турших' : 'Дараагийн Challenge',
      nextChallenge,
    },
  ];

  let assignedActive = false;
  const steps: GradeLearningPathStep[] = rawSteps.map((s) => {
    if (s.totalCount === 0) {
      return { ...s, status: 'empty' };
    }
    if (s.doneCount >= 1) {
      return { ...s, status: 'done' };
    }
    if (!assignedActive) {
      assignedActive = true;
      return { ...s, status: 'active' };
    }
    return { ...s, status: 'pending' };
  });

  const nonEmptySteps = steps.filter((s) => s.status !== 'empty');
  const completedStepsCount = nonEmptySteps.filter(
    (s) => s.status === 'done'
  ).length;
  const activeStepsCount = nonEmptySteps.length;
  const completionPercent =
    activeStepsCount > 0
      ? Math.round((completedStepsCount / activeStepsCount) * 100)
      : 0;

  // Suggest first active/pending non-empty step; if all done, suggest first step that still has uncompleted items!
  const firstActive = steps.find(
    (s) => s.status === 'active' || s.status === 'pending'
  );
  const firstWithRemaining = steps.find(
    (s) => s.totalCount > 0 && s.doneCount < s.totalCount
  );
  const firstAvailable = steps.find((s) => s.totalCount > 0) || null;
  const suggestedStep = firstActive || firstWithRemaining || firstAvailable;

  return {
    grade,
    steps,
    completedStepsCount,
    activeStepsCount,
    completionPercent,
    suggestedStep,
  };
}
