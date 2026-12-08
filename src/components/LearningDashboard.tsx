import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Brain,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  Compass,
  FileText,
  FolderOpen,
  Gamepad2,
  Lock,
  Play,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
  Trophy,
  Video,
  Zap,
} from 'lucide-react';
import { sanitizeUrl } from '../lib/firebase';
import {
  ChallengeItem,
  GradeNumber,
  Lesson,
  LocalQuizResult,
  MaterialItem,
  Quiz,
} from '../types/lms';
import {
  clearAllLocalStudentProgress,
  clearLocalQuizResults,
  getLocalChallengeState,
  getLocalLearningState,
  getLocalQuizResults,
  getPreferredStudentGrade,
  LocalChallengeState,
  LocalLearningState,
  markLocalMaterialViewed,
  recordLocalChallengeWin,
  setPreferredStudentGrade,
  toggleLocalLessonComplete,
} from '../utils/localProgress';
import {
  getQuizTimeLimitMinutes,
  getQuizTotalPoints,
  TIER_META,
} from '../utils/quizGrading';
import {
  AchievementIconKey,
  buildGradeLearningPath,
  computeDashboardStats,
  evaluateStudentAchievements,
  GradeLearningPathStep,
} from '../utils/studentDashboard';
import { ChallengeRunnerModal } from './ChallengeRunnerModal';
import { SimulatorId } from './InteractiveSimulators';
import { LessonViewerModal } from './LessonViewerModal';
import { MaterialsLibrary } from './MaterialsLibrary';
import { QuizRunner } from './QuizRunner';

export type DashboardSection =
  | 'lessons'
  | 'videos'
  | 'simulators'
  | 'materials'
  | 'assessments'
  | 'challenges';

interface LearningDashboardProps {
  lessons: Lesson[];
  materials: MaterialItem[];
  quizzes: Quiz[];
  challenges: ChallengeItem[];
  initialSection?: DashboardSection;
  onOpenSimulator: (simId: SimulatorId) => void;
  onOpenChallengeCenter: () => void;
}

const GRADES: GradeNumber[] = [4, 5, 6, 7, 8, 9];

const SECTIONS: {
  id: DashboardSection;
  label: string;
  icon: React.ReactNode;
  activeClass: string;
}[] = [
  {
    id: 'lessons',
    label: 'Хичээл',
    icon: <BookOpen className="w-4 h-4" />,
    activeClass: 'bg-[#7C3AED] text-white shadow-md shadow-violet-500/25',
  },
  {
    id: 'videos',
    label: 'Видео',
    icon: <Video className="w-4 h-4" />,
    activeClass:
      'bg-gradient-to-r from-blue-600 to-[#7C3AED] text-white shadow-md shadow-blue-500/25',
  },
  {
    id: 'simulators',
    label: 'Симулятор',
    icon: <Gamepad2 className="w-4 h-4" />,
    activeClass:
      'bg-gradient-to-r from-[#7C3AED] to-[#06B6D4] text-white shadow-md shadow-violet-500/25',
  },
  {
    id: 'materials',
    label: 'Нэмэлт материал',
    icon: <FolderOpen className="w-4 h-4" />,
    activeClass: 'bg-[#06B6D4] text-white shadow-md shadow-cyan-500/25',
  },
  {
    id: 'assessments',
    label: 'Өөрийгөө үнэлэх',
    icon: <ClipboardCheck className="w-4 h-4" />,
    activeClass: 'bg-[#F59E0B] text-white shadow-md shadow-amber-500/25',
  },
  {
    id: 'challenges',
    label: 'Challenge',
    icon: <Trophy className="w-4 h-4" />,
    activeClass: 'bg-[#EC4899] text-white shadow-md shadow-pink-500/25',
  },
];

function renderAchievementIcon(key: AchievementIconKey, className = 'w-5 h-5') {
  switch (key) {
    case 'book':
      return <BookOpen className={className} />;
    case 'clipboard':
      return <ClipboardCheck className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'code':
      return <Code2 className={className} />;
    case 'brain':
      return <Brain className={className} />;
    case 'trophy':
    default:
      return <Trophy className={className} />;
  }
}

const STEP_COLOR_META: Record<
  GradeLearningPathStep['key'],
  {
    numberBg: string;
    cardTint: string;
    buttonClass: string;
    icon: React.ReactNode;
  }
> = {
  learn_lesson: {
    numberBg: 'bg-[#7C3AED] text-white',
    cardTint: 'border-violet-200/80 bg-gradient-to-br from-violet-50/70 via-white to-white',
    buttonClass: 'bg-[#7C3AED] hover:bg-violet-700 text-white',
    icon: <BookOpen className="w-4 h-4 text-[#7C3AED]" />,
  },
  explore_materials: {
    numberBg: 'bg-[#06B6D4] text-white',
    cardTint: 'border-cyan-200/80 bg-gradient-to-br from-cyan-50/70 via-white to-white',
    buttonClass: 'bg-[#06B6D4] hover:bg-cyan-600 text-white',
    icon: <FolderOpen className="w-4 h-4 text-[#06B6D4]" />,
  },
  take_quiz: {
    numberBg: 'bg-[#F59E0B] text-white',
    cardTint: 'border-amber-200/80 bg-gradient-to-br from-amber-50/70 via-white to-white',
    buttonClass: 'bg-gradient-to-r from-[#F59E0B] to-orange-500 hover:brightness-105 text-white',
    icon: <ClipboardCheck className="w-4 h-4 text-[#F59E0B]" />,
  },
  try_challenge: {
    numberBg: 'bg-[#EC4899] text-white',
    cardTint: 'border-pink-200/80 bg-gradient-to-br from-pink-50/70 via-white to-white',
    buttonClass: 'bg-[#EC4899] hover:bg-pink-600 text-white',
    icon: <Trophy className="w-4 h-4 text-[#EC4899]" />,
  },
};

export const LearningDashboard: React.FC<LearningDashboardProps> = ({
  lessons,
  materials,
  quizzes,
  challenges,
  initialSection = 'lessons',
  onOpenSimulator,
  onOpenChallengeCenter,
}) => {
  const [section, setSection] = useState<DashboardSection>(initialSection);
  const contentAreaRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  const [selectedPathGrade, setSelectedPathGrade] = useState<GradeNumber>(() =>
    getPreferredStudentGrade()
  );
  const [gradeFilter, setGradeFilter] = useState<number>(() =>
    getPreferredStudentGrade()
  );
  const [topicFilter, setTopicFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);
  const [activeChallenge, setActiveChallenge] = useState<ChallengeItem | null>(
    null
  );

  const [localResults, setLocalResults] = useState<LocalQuizResult[]>(() =>
    getLocalQuizResults()
  );
  const [challengeState, setChallengeState] = useState<LocalChallengeState>(() =>
    getLocalChallengeState()
  );
  const [learningState, setLearningState] = useState<LocalLearningState>(() =>
    getLocalLearningState()
  );

  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  // Defensive filter for published content only
  const publishedLessons = useMemo(
    () => lessons.filter((l) => l.published === true),
    [lessons]
  );
  const publishedMaterials = useMemo(
    () => materials.filter((m) => m.published === true),
    [materials]
  );
  const publishedQuizzes = useMemo(
    () => quizzes.filter((q) => q.published === true),
    [quizzes]
  );
  const publishedChallenges = useMemo(
    () => challenges.filter((c) => c.published === true),
    [challenges]
  );

  const handleSelectGrade = (grade: number) => {
    setGradeFilter(grade);
    if (grade >= 4 && grade <= 9) {
      const concrete = grade as GradeNumber;
      setSelectedPathGrade(concrete);
      setPreferredStudentGrade(concrete);
    }
  };

  const handleSelectPathGrade = (grade: GradeNumber) => {
    setSelectedPathGrade(grade);
    setPreferredStudentGrade(grade);
    setGradeFilter(grade);
  };

  const handleToggleLessonComplete = (lesson: Lesson) => {
    const { state } = toggleLocalLessonComplete(lesson.id, lesson.xpReward);
    setLearningState(state);
  };

  const handleOpenMaterial = (item: MaterialItem) => {
    const next = markLocalMaterialViewed(item.id);
    setLearningState(next);
  };

  const handleResetAllProgress = () => {
    const cleared = clearAllLocalStudentProgress();
    setLearningState(cleared.learning);
    setChallengeState(cleared.challenge);
    setLocalResults(cleared.quizzes);
    setConfirmResetOpen(false);
  };

  const scrollToContent = (targetSection: DashboardSection) => {
    setSection(targetSection);
    window.setTimeout(() => {
      contentAreaRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }, 50);
  };

  const launchLearningPathStep = (step: GradeLearningPathStep) => {
    setGradeFilter(selectedPathGrade);
    if (step.key === 'learn_lesson') {
      if (step.nextLesson) {
        setActiveLesson(step.nextLesson);
      } else {
        scrollToContent('lessons');
      }
      return;
    }
    if (step.key === 'explore_materials') {
      scrollToContent('materials');
      return;
    }
    if (step.key === 'take_quiz') {
      if (step.nextQuiz) {
        setActiveQuiz(step.nextQuiz);
      } else {
        scrollToContent('assessments');
      }
      return;
    }
    if (step.key === 'try_challenge') {
      if (step.nextChallenge) {
        setActiveChallenge(step.nextChallenge);
      } else {
        scrollToContent('challenges');
      }
    }
  };

  const dashboardStats = useMemo(
    () =>
      computeDashboardStats({
        lessons: publishedLessons,
        materials: publishedMaterials,
        quizzes: publishedQuizzes,
        challenges: publishedChallenges,
        selectedGrade: gradeFilter,
        learningState,
        quizResults: localResults,
        challengeState,
      }),
    [
      publishedLessons,
      publishedMaterials,
      publishedQuizzes,
      publishedChallenges,
      gradeFilter,
      learningState,
      localResults,
      challengeState,
    ]
  );

  const learningPath = useMemo(
    () =>
      buildGradeLearningPath({
        grade: selectedPathGrade,
        lessons: publishedLessons,
        materials: publishedMaterials,
        quizzes: publishedQuizzes,
        challenges: publishedChallenges,
        completedLessonIds: learningState.completedLessonIds,
        viewedMaterialIds: learningState.viewedMaterialIds,
        quizResults: localResults,
        completedChallengeIds: challengeState.completedIds,
      }),
    [
      selectedPathGrade,
      publishedLessons,
      publishedMaterials,
      publishedQuizzes,
      publishedChallenges,
      learningState.completedLessonIds,
      learningState.viewedMaterialIds,
      localResults,
      challengeState.completedIds,
    ]
  );

  const achievements = useMemo(
    () =>
      evaluateStudentAchievements({
        completedLessonIds: learningState.completedLessonIds,
        quizResults: localResults,
        completedChallengeIds: challengeState.completedIds,
        challenges: publishedChallenges,
      }),
    [
      learningState.completedLessonIds,
      localResults,
      challengeState.completedIds,
      publishedChallenges,
    ]
  );

  const earnedBadgesCount = useMemo(
    () => achievements.filter((a) => a.earned).length,
    [achievements]
  );

  const allTopics = useMemo(() => {
    const set = new Set<string>();
    publishedLessons.forEach((l) => l.topic && set.add(l.topic));
    publishedMaterials.forEach((m) => m.topic && set.add(m.topic));
    publishedQuizzes.forEach((q) => q.topic && set.add(q.topic));
    return Array.from(set).sort();
  }, [publishedLessons, publishedMaterials, publishedQuizzes]);

  const qLower = searchQuery.trim().toLowerCase();

  const filteredLessons = useMemo(() => {
    return publishedLessons
      .filter((l) => {
        if (section === 'lessons') {
          return (
            l.category === 'lesson' ||
            l.category === 'worksheet' ||
            l.category === 'download'
          );
        }
        if (section === 'videos') return l.category === 'video';
        if (section === 'simulators') return l.category === 'simulator';
        return true;
      })
      .filter((l) => (gradeFilter === 0 ? true : l.grade === gradeFilter))
      .filter((l) => (topicFilter === 'ALL' ? true : l.topic === topicFilter))
      .filter((l) =>
        qLower
          ? l.title.toLowerCase().includes(qLower) ||
            l.summary.toLowerCase().includes(qLower)
          : true
      );
  }, [publishedLessons, section, gradeFilter, topicFilter, qLower]);

  const filteredQuizzes = useMemo(() => {
    return publishedQuizzes
      .filter((q) => (gradeFilter === 0 ? true : q.grade === gradeFilter))
      .filter((q) => (topicFilter === 'ALL' ? true : q.topic === topicFilter))
      .filter((q) =>
        qLower
          ? q.title.toLowerCase().includes(qLower) ||
            q.description.toLowerCase().includes(qLower) ||
            (q.subject || '').toLowerCase().includes(qLower) ||
            (q.topic || '').toLowerCase().includes(qLower)
          : true
      );
  }, [publishedQuizzes, gradeFilter, topicFilter, qLower]);

  const filteredChallenges = useMemo(() => {
    return publishedChallenges
      .filter((c) => (gradeFilter === 0 ? true : c.grade === gradeFilter))
      .filter((c) =>
        qLower
          ? c.title.toLowerCase().includes(qLower) ||
            c.prompt.toLowerCase().includes(qLower)
          : true
      );
  }, [publishedChallenges, gradeFilter, qLower]);

  const { availableCounts, totalPublishedCounts, gamerLevel } = dashboardStats;
  const lessonProgressPct =
    totalPublishedCounts.lessons > 0
      ? Math.min(
          100,
          Math.round(
            (dashboardStats.completedLessonsCount /
              totalPublishedCounts.lessons) *
              100
          )
        )
      : 0;
  const challengeProgressPct =
    totalPublishedCounts.challenges > 0
      ? Math.min(
          100,
          Math.round(
            (dashboardStats.completedChallengesCount /
              totalPublishedCounts.challenges) *
              100
          )
        )
      : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      {/* 1. WELCOME BANNER + GRADE SELECTION + AVAILABLE RESOURCES OVERVIEW */}
      <section className="arena-card rounded-3xl p-6 sm:p-8 bg-gradient-to-br from-violet-50/90 via-white to-cyan-50/80 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-[#7C3AED]">
              <Sparkles className="w-4 h-4" />
              <span>Логарифм Сургалтын Төв · Сурагчийн самбар</span>
            </div>
            <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-[#172033] tracking-tight">
              Сайн байна уу! Суралцахад бэлэн үү?
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Ангиа сонгоод хичээл, нэмэлт материал, өөрийгөө үнэлэх сорил болон
              Challenge даалгавраа алхам дараалан гүйцэтгэж XP, ололтын тэмдэг
              цуглуулаарай.
            </p>
          </div>

          {/* Local Privacy + Reset Control */}
          <div className="flex flex-col sm:items-end gap-2.5 shrink-0">
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/90 border border-slate-200 text-xs text-slate-600 shadow-xs">
              <ShieldCheck className="w-4 h-4 text-[#10B981] shrink-0" />
              <span>
                Бүртгэлгүй · Зөвхөн энэ хөтөчид хадгалагдана
              </span>
            </div>

            {!confirmResetOpen ? (
              <button
                type="button"
                onClick={() => setConfirmResetOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:border-rose-300 hover:text-rose-600 transition-colors cursor-pointer self-start sm:self-end"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Миний ахицыг цэвэрлэх
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs">
                <span className="font-semibold text-rose-800">
                  Бүх хичээл, сорил, XP тэглэх үү?
                </span>
                <button
                  type="button"
                  onClick={handleResetAllProgress}
                  className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-bold hover:bg-rose-700 cursor-pointer"
                >
                  Тийм, цэвэрлэх
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(false)}
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  Болих
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Grade Selection (4–9 + All) */}
        <div className="space-y-3 pt-2 border-t border-slate-200/80">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Анги сонгох (4–9)
            </span>
            <span className="text-xs text-slate-500">
              {gradeFilter === 0
                ? 'Бүх 4–9 ангийн нийт агуулга харагдаж байна'
                : `${gradeFilter}-р ангийн агуулга шүүгдсэн байна`}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleSelectGrade(0)}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                gradeFilter === 0
                  ? 'bg-[#172033] text-white shadow-sm'
                  : 'bg-white border border-slate-200 text-slate-700 hover:border-[#7C3AED]'
              }`}
            >
              Бүх анги (4–9)
            </button>
            {GRADES.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => handleSelectGrade(g)}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  gradeFilter === g
                    ? 'bg-gradient-to-r from-[#7C3AED] to-[#06B6D4] text-white shadow-md shadow-violet-500/20'
                    : 'bg-white border border-slate-200 text-slate-700 hover:border-[#7C3AED]'
                }`}
              >
                {g}-р анги
              </button>
            ))}
          </div>
        </div>

        {/* Available Content Counts Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => scrollToContent('lessons')}
            className="text-left rounded-2xl bg-white border border-violet-200/90 p-4 hover:border-[#7C3AED] hover:shadow-md transition-all cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs font-bold text-[#7C3AED] mb-1">
              <span>Нээлттэй хичээл</span>
              <BookOpen className="w-4 h-4" />
            </div>
            <p className="font-mono tabular-nums text-2xl font-extrabold text-[#172033]">
              {availableCounts.lessons}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Видео, симулятор, ажлын хуудас
            </p>
          </button>

          <button
            type="button"
            onClick={() => scrollToContent('materials')}
            className="text-left rounded-2xl bg-white border border-cyan-200/90 p-4 hover:border-[#06B6D4] hover:shadow-md transition-all cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs font-bold text-cyan-700 mb-1">
              <span>Нэмэлт материал</span>
              <FolderOpen className="w-4 h-4 text-[#06B6D4]" />
            </div>
            <p className="font-mono tabular-nums text-2xl font-extrabold text-[#172033]">
              {availableCounts.materials}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              PDF, үзүүлэн, файл ба холбоос
            </p>
          </button>

          <button
            type="button"
            onClick={() => scrollToContent('assessments')}
            className="text-left rounded-2xl bg-white border border-amber-200/90 p-4 hover:border-[#F59E0B] hover:shadow-md transition-all cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs font-bold text-amber-700 mb-1">
              <span>Өөрийгөө үнэлэх</span>
              <ClipboardCheck className="w-4 h-4 text-[#F59E0B]" />
            </div>
            <p className="font-mono tabular-nums text-2xl font-extrabold text-[#172033]">
              {availableCounts.quizzes}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Автомат дүгнэлттэй сорилууд
            </p>
          </button>

          <button
            type="button"
            onClick={() => scrollToContent('challenges')}
            className="text-left rounded-2xl bg-white border border-pink-200/90 p-4 hover:border-[#EC4899] hover:shadow-md transition-all cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs font-bold text-pink-700 mb-1">
              <span>Challenge даалгавар</span>
              <Trophy className="w-4 h-4 text-[#EC4899]" />
            </div>
            <p className="font-mono tabular-nums text-2xl font-extrabold text-[#172033]">
              {availableCounts.challenges}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Кодчилол, логик, бүтээлч бодлого
            </p>
          </button>
        </div>

        {/* 2. QUICK ACCESS SHORTCUTS */}
        <div className="pt-2 border-t border-slate-200/80 space-y-2.5">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Хурдан хандах цэс
          </p>
          <div className="flex flex-wrap gap-2.5">
            {learningPath.suggestedStep && (
              <button
                type="button"
                onClick={() =>
                  launchLearningPathStep(learningPath.suggestedStep!)
                }
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#06B6D4] text-white font-bold text-xs sm:text-sm shadow-md shadow-violet-500/20 hover:brightness-105 transition-all cursor-pointer"
              >
                <Play className="w-4 h-4" />
                Үргэлжлүүлэн суралцах
              </button>
            )}

            <button
              type="button"
              onClick={() => scrollToContent('lessons')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-violet-200 text-[#7C3AED] font-semibold text-xs sm:text-sm hover:bg-violet-50 transition-colors cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              Хичээл үзэх
            </button>

            <button
              type="button"
              onClick={() => scrollToContent('materials')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-cyan-200 text-cyan-700 font-semibold text-xs sm:text-sm hover:bg-cyan-50 transition-colors cursor-pointer"
            >
              <FolderOpen className="w-4 h-4" />
              Нэмэлт материал
            </button>

            <button
              type="button"
              onClick={() => scrollToContent('assessments')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-amber-200 text-amber-700 font-semibold text-xs sm:text-sm hover:bg-amber-50 transition-colors cursor-pointer"
            >
              <ClipboardCheck className="w-4 h-4" />
              Өөрийгөө үнэлэх
            </button>

            <button
              type="button"
              onClick={onOpenChallengeCenter}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl btn-gradient-challenge font-semibold text-xs sm:text-sm cursor-pointer"
            >
              <Trophy className="w-4 h-4" />
              Challenge Төв
            </button>
          </div>
        </div>
      </section>

      {/* 3. MY LEARNING PROGRESS (LOCAL STORAGE ONLY) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#172033]">
              Миний суралцах ахиц
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Ахиц болон оноо зөвхөн энэ төхөөрөмжид хадгалагддаг тул өөр
              төхөөрөмжид шилжихгүй.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-700">
            <Award className="w-4 h-4" />
            {earnedBadgesCount} / {achievements.length} ололтын тэмдэг
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Stat 1: Total XP & Gamer Level */}
          <div className="arena-card rounded-2xl p-5 bg-gradient-to-br from-pink-50/70 via-white to-white space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#EC4899]">
                Нийт XP · Түвшин
              </span>
              <Zap className="w-4 h-4 text-[#EC4899]" />
            </div>
            <p className="font-mono tabular-nums text-2xl font-extrabold text-[#172033]">
              {dashboardStats.totalXp} XP{' '}
              <span className="text-sm font-bold text-[#7C3AED]">
                (Lv.{gamerLevel.level})
              </span>
            </p>
            <div className="h-2 rounded-full bg-pink-100 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#EC4899] to-[#7C3AED] rounded-full transition-all duration-300"
                style={{ width: `${gamerLevel.progressPercent}%` }}
              />
            </div>
            <p className="text-xs text-slate-600 font-medium">
              Цол: <span className="font-bold text-[#172033]">{gamerLevel.rankTitle}</span>
            </p>
          </div>

          {/* Stat 2: Lessons Completed */}
          <div className="arena-card rounded-2xl p-5 bg-gradient-to-br from-violet-50/70 via-white to-white space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#7C3AED]">
                Дуусгасан хичээл
              </span>
              <CheckCircle2 className="w-4 h-4 text-[#7C3AED]" />
            </div>
            <p className="font-mono tabular-nums text-2xl font-extrabold text-[#172033]">
              {dashboardStats.completedLessonsCount}{' '}
              <span className="text-sm font-semibold text-slate-500">
                / {totalPublishedCounts.lessons}
              </span>
            </p>
            <div className="h-2 rounded-full bg-violet-100 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#7C3AED] to-[#06B6D4] rounded-full transition-all duration-300"
                style={{ width: `${lessonProgressPct}%` }}
              />
            </div>
            <p className="text-xs text-slate-600">
              Үзсэн нэмэлт материал:{' '}
              <span className="font-mono font-bold text-[#06B6D4]">
                {dashboardStats.viewedMaterialsCount}
              </span>
            </p>
          </div>

          {/* Stat 3: Quizzes Attempted, Latest & Average Score */}
          <div className="arena-card rounded-2xl p-5 bg-gradient-to-br from-emerald-50/70 via-white to-white space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#10B981]">
                Сорил ба дундаж дүн
              </span>
              <TrendingUp className="w-4 h-4 text-[#10B981]" />
            </div>
            <p className="font-mono tabular-nums text-2xl font-extrabold text-[#172033]">
              {dashboardStats.averageQuizPercent}%{' '}
              <span className="text-sm font-semibold text-slate-500">
                ({dashboardStats.quizzesAttemptedCount} сорил)
              </span>
            </p>
            <div className="h-2 rounded-full bg-emerald-100 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#10B981] to-teal-500 rounded-full transition-all duration-300"
                style={{ width: `${dashboardStats.averageQuizPercent}%` }}
              />
            </div>
            <p className="text-xs text-slate-600 truncate">
              {dashboardStats.latestQuizResult
                ? `Сүүлийн сорил: ${dashboardStats.latestQuizResult.score}/${dashboardStats.latestQuizResult.total} (${dashboardStats.latestQuizResult.percent}%)`
                : 'Сүүлийн сорил: Хараахан өгөөгүй'}
            </p>
          </div>

          {/* Stat 4: Challenges Completed */}
          <div className="arena-card rounded-2xl p-5 bg-gradient-to-br from-amber-50/70 via-white to-white space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-700">
                Давсан Challenge
              </span>
              <Trophy className="w-4 h-4 text-[#F59E0B]" />
            </div>
            <p className="font-mono tabular-nums text-2xl font-extrabold text-[#172033]">
              {dashboardStats.completedChallengesCount}{' '}
              <span className="text-sm font-semibold text-slate-500">
                / {totalPublishedCounts.challenges}
              </span>
            </p>
            <div className="h-2 rounded-full bg-amber-100 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#F59E0B] to-orange-500 rounded-full transition-all duration-300"
                style={{ width: `${challengeProgressPct}%` }}
              />
            </div>
            <p className="text-xs text-slate-600">
              {challengeState.badges.length > 0
                ? `${challengeState.badges.length} сорил цол нээгдсэн`
                : 'Анхны Challenge-ээ эхлүүлээрэй'}
            </p>
          </div>
        </div>
      </section>

      {/* 4. STRUCTURED 4-STEP LEARNING PATH (PER GRADE 4–9) */}
      <section className="arena-card rounded-3xl p-6 sm:p-8 bg-white space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-[#06B6D4]">
              <Compass className="w-4 h-4" />
              <span>Анги бүрийн алхамчилсан суралцах зам</span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#172033]">
              {selectedPathGrade}-р ангийн суралцах зам
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Дараах 4 алхмаар суралцахад мэдлэг тань бүрэн батажна (
              <span className="font-mono font-bold text-[#10B981]">
                {learningPath.completedStepsCount} / {learningPath.activeStepsCount}
              </span>{' '}
              алхам биелсэн · {learningPath.completionPercent}%).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {GRADES.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => handleSelectPathGrade(g)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  selectedPathGrade === g
                    ? 'bg-[#7C3AED] text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-violet-50 hover:text-[#7C3AED]'
                }`}
              >
                {g}-р анги
              </button>
            ))}
          </div>
        </div>

        {/* Recommended Next Activity Callout */}
        {learningPath.suggestedStep && (
          <div className="rounded-2xl p-4 sm:p-5 bg-gradient-to-r from-[#7C3AED]/10 via-cyan-50/80 to-emerald-50/70 border border-violet-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-bold text-[#7C3AED]">
                Санал болгож буй дараагийн алхам · Алхам{' '}
                {learningPath.suggestedStep.stepNumber}
              </p>
              <p className="font-display text-base sm:text-lg font-bold text-[#172033]">
                {learningPath.suggestedStep.title}
              </p>
              <p className="text-xs sm:text-sm text-slate-600">
                {learningPath.suggestedStep.subtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                launchLearningPathStep(learningPath.suggestedStep!)
              }
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl btn-gradient-primary font-bold text-xs sm:text-sm shrink-0 cursor-pointer"
            >
              {learningPath.suggestedStep.actionLabel}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* 4 Steps Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {learningPath.steps.map((step) => {
            const meta = STEP_COLOR_META[step.key];
            const isDone = step.status === 'done';
            const isActive = step.status === 'active';
            const isEmpty = step.status === 'empty';

            return (
              <div
                key={step.key}
                className={`rounded-2xl border p-5 flex flex-col justify-between space-y-4 transition-all ${
                  isDone
                    ? 'border-emerald-300 bg-gradient-to-br from-emerald-50/65 via-white to-white'
                    : isActive
                    ? `${meta.cardTint} ring-2 ring-[#7C3AED]/20 shadow-sm`
                    : meta.cardTint
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`w-7 h-7 rounded-lg font-mono text-xs font-extrabold flex items-center justify-center ${
                        isDone ? 'bg-[#10B981] text-white' : meta.numberBg
                      }`}
                    >
                      {isDone ? '✓' : step.stepNumber}
                    </span>

                    <span
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                        isDone
                          ? 'bg-emerald-100 text-emerald-800'
                          : isActive
                          ? 'bg-violet-100 text-[#7C3AED]'
                          : isEmpty
                          ? 'bg-slate-100 text-slate-500'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {isDone
                        ? 'Биелсэн'
                        : isActive
                        ? 'Одоогийн алхам'
                        : isEmpty
                        ? 'Хоосон'
                        : 'Хүлээгдэж буй'}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5">
                      {meta.icon}
                      <h3 className="font-display text-base font-bold text-[#172033]">
                        {step.title}
                      </h3>
                    </div>
                    <p className="text-xs text-slate-600 line-clamp-2 min-h-[2rem]">
                      {step.subtitle}
                    </p>
                  </div>
                </div>

                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-600">
                    <span>Гүйцэтгэл</span>
                    <span className="font-bold text-[#172033]">
                      {step.doneCount} / {step.totalCount}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={isEmpty}
                    onClick={() => launchLearningPathStep(step)}
                    className={`w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                      isEmpty
                        ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                        : `${meta.buttonClass} cursor-pointer`
                    }`}
                  >
                    {step.actionLabel}
                    {!isEmpty && <ArrowRight className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5. ACHIEVEMENTS SYSTEM (EARNED STRICTLY BY REAL CONDITIONS) */}
      <section className="arena-card rounded-3xl p-6 sm:p-8 bg-white space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#172033]">
              Ололтын тэмдгүүд (Achievements)
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Тэмдэг бүр зөвхөн бодит болзол биелсэн үед автоматаар нээгдэнэ.
            </p>
          </div>
          <span className="font-mono tabular-nums text-sm font-bold text-[#7C3AED]">
            Нээгдсэн: {earnedBadgesCount} / {achievements.length}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {achievements.map((badge) => (
            <div
              key={badge.id}
              className={`rounded-2xl border p-4 flex items-start gap-3.5 transition-all ${
                badge.earned
                  ? `${badge.borderClass} shadow-sm`
                  : 'border-slate-200 bg-slate-50/70 opacity-85'
              }`}
            >
              <div
                className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                  badge.earned
                    ? `bg-gradient-to-br ${badge.accentGradient} text-white shadow-md`
                    : 'bg-slate-200 text-slate-500'
                }`}
              >
                {badge.earned ? (
                  renderAchievementIcon(badge.iconKey, 'w-5 h-5')
                ) : (
                  <Lock className="w-4 h-4" />
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-display text-sm font-bold text-[#172033] truncate">
                    {badge.title}
                  </p>
                  <span
                    className={`text-[11px] font-bold shrink-0 ${
                      badge.earned ? 'text-[#10B981]' : 'text-slate-400'
                    }`}
                  >
                    {badge.earned ? 'Авсан ✓' : 'Түгжээтэй'}
                  </span>
                </div>
                <p className="text-[11px] font-semibold text-slate-500">
                  {badge.englishTitle}
                </p>
                <p className="text-xs text-slate-600 leading-snug">
                  {badge.earned ? badge.description : badge.criteriaText}
                </p>
                <p
                  className={`font-mono text-[11px] font-bold ${
                    badge.earned ? badge.badgeTextClass : 'text-slate-500'
                  }`}
                >
                  {badge.progressText}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Challenge-specific earned badges (earned strictly from solved challenges) */}
        {challengeState.badges.length > 0 && (
          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-600">
              Challenge-аас авсан цолнууд:
            </span>
            {challengeState.badges.map((b) => (
              <span
                key={b}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 text-xs font-bold text-amber-800"
              >
                <Award className="w-3.5 h-3.5 text-[#F59E0B]" />
                {b}
              </span>
            ))}
          </div>
        )}
      </section>

      {/* 6. CONTENT EXPLORER TABS (LESSONS, VIDEOS, SIMULATORS, MATERIALS, QUIZZES, CHALLENGES) */}
      <div ref={contentAreaRef} className="space-y-6 scroll-mt-6">
        <div className="flex flex-wrap gap-2 p-2 rounded-2xl bg-white border border-slate-200 shadow-sm">
          {SECTIONS.map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => setSection(sec.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                section === sec.id
                  ? sec.activeClass
                  : 'text-slate-600 hover:text-[#172033] hover:bg-slate-50'
              }`}
            >
              {sec.icon}
              {sec.label}
            </button>
          ))}
        </div>

        {/* Global Filter Bar (hidden in MaterialsLibrary since it has its own rich filter bar) */}
        {section !== 'materials' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={gradeFilter}
              onChange={(e) => handleSelectGrade(Number(e.target.value))}
              className="rounded-xl bg-white border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-[#172033] shadow-sm focus:outline-none focus:border-[#7C3AED]"
              aria-label="Анги сонгох"
            >
              <option value={0}>Бүх анги (4–9)</option>
              {GRADES.map((g) => (
                <option key={g} value={g}>
                  {g}-р анги
                </option>
              ))}
            </select>

            <select
              value={topicFilter}
              onChange={(e) => setTopicFilter(e.target.value)}
              className="rounded-xl bg-white border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-[#172033] shadow-sm focus:outline-none focus:border-[#7C3AED]"
              aria-label="Сэдэв сонгох"
            >
              <option value="ALL">Бүх сэдэв</option>
              {allTopics.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Нэр эсвэл агуулгаар хайх..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-[#172033] placeholder:text-slate-400 shadow-sm focus:outline-none focus:border-[#7C3AED]"
              />
            </div>
          </div>
        )}

        {/* SECTION: Lessons / Videos / Simulators */}
        {(section === 'lessons' ||
          section === 'videos' ||
          section === 'simulators') && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredLessons.length === 0 ? (
              <div className="col-span-full arena-card rounded-2xl p-10 text-center text-sm text-slate-500">
                Сонгосон анги, сэдэвт тохирох материал олдсонгүй.
              </div>
            ) : (
              filteredLessons.map((lesson) => {
                const safeImg = sanitizeUrl(lesson.imageUrl);
                const isSim = section === 'simulators';
                const isDone = learningState.completedLessonIds.includes(
                  lesson.id
                );
                return (
                  <article
                    key={lesson.id}
                    className={`arena-card rounded-2xl overflow-hidden flex flex-col justify-between ${
                      isDone ? 'ring-2 ring-emerald-300/80' : ''
                    }`}
                  >
                    <div>
                      {safeImg && (
                        <div className="aspect-[16/9] bg-slate-100 overflow-hidden relative">
                          <img
                            src={safeImg}
                            alt={lesson.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                          {isDone && (
                            <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#10B981] text-white text-[11px] font-bold shadow">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Дууссан
                            </span>
                          )}
                        </div>
                      )}
                      <div className="p-6 space-y-2.5">
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                          <div className="flex items-center gap-2 min-w-0">
                            <FileText
                              className={`w-3.5 h-3.5 shrink-0 ${
                                isSim ? 'text-blue-600' : 'text-[#7C3AED]'
                              }`}
                            />
                            <span
                              className={`font-semibold shrink-0 ${
                                isSim ? 'text-blue-700' : 'text-[#7C3AED]'
                              }`}
                            >
                              {lesson.grade}-р анги
                            </span>
                            {lesson.topic && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="truncate">{lesson.topic}</span>
                              </>
                            )}
                          </div>
                          {!safeImg && isDone && (
                            <span className="inline-flex items-center gap-1 text-[#10B981] font-bold shrink-0">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Дууссан
                            </span>
                          )}
                        </div>
                        <h3 className="font-display text-lg font-bold text-[#172033]">
                          {lesson.title}
                        </h3>
                        <p className="text-sm text-slate-600 line-clamp-2">
                          {lesson.summary}
                        </p>
                      </div>
                    </div>

                    <div className="px-6 pb-5 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-[#7C3AED] font-bold tabular-nums">
                        +{lesson.xpReward} XP
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleLessonComplete(lesson)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                            isDone
                              ? 'bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                              : 'bg-slate-100 text-slate-700 hover:bg-emerald-50 hover:text-emerald-700'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {isDone ? 'Дууссан' : 'Тэмдэглэх'}
                        </button>
                        {lesson.simulatorId && (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenSimulator(lesson.simulatorId as SimulatorId)
                            }
                            className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-[#7C3AED] text-white text-xs font-semibold hover:brightness-105 cursor-pointer"
                          >
                            Симулятор
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setActiveLesson(lesson)}
                          className="px-4 py-1.5 rounded-lg bg-[#7C3AED] text-white font-semibold text-xs hover:bg-violet-700 transition-colors cursor-pointer"
                        >
                          Нээх
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        )}

        {/* SECTION: Additional Materials */}
        {section === 'materials' && (
          <MaterialsLibrary
            materials={publishedMaterials}
            externalGrade={gradeFilter}
            viewedIds={learningState.viewedMaterialIds}
            onOpenMaterial={handleOpenMaterial}
          />
        )}

        {/* SECTION: Self-Assessment Quizzes */}
        {section === 'assessments' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {filteredQuizzes.length === 0 ? (
                <div className="col-span-full arena-card rounded-2xl p-10 text-center text-sm text-slate-500">
                  Өөрийгөө үнэлэх сорил олдсонгүй.
                </div>
              ) : (
                filteredQuizzes.map((quiz) => {
                  const limitMins = getQuizTimeLimitMinutes(quiz);
                  const maxPts = getQuizTotalPoints(quiz.questions);
                  const prevResult = localResults.find(
                    (r) => r.quizId === quiz.id
                  );
                  return (
                    <div
                      key={quiz.id}
                      className="arena-card rounded-2xl p-6 flex flex-col justify-between space-y-4 bg-gradient-to-br from-amber-50/50 via-white to-white"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-amber-700 mb-2">
                          <span>{quiz.grade}-р анги</span>
                          {quiz.subject && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#7C3AED]">
                                {quiz.subject}
                              </span>
                            </>
                          )}
                          {quiz.topic && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-slate-600">{quiz.topic}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span>{quiz.difficulty || 'Дунд'}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {quiz.questions.length} асуулт ({maxPts} оноо)
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {limitMins > 0 ? `${limitMins} мин` : 'Хугацаагүй'}
                          </span>
                        </div>
                        <h3 className="font-display text-lg font-bold text-[#172033] mb-1.5">
                          {quiz.title}
                        </h3>
                        <p className="text-sm text-slate-600">
                          {quiz.description}
                        </p>
                        {prevResult && (
                          <p className="mt-2 text-xs font-semibold text-[#10B981]">
                            Өмнөх оролдлого: {prevResult.score}/{prevResult.total}{' '}
                            ({prevResult.percent}%) · {prevResult.tier}
                          </p>
                        )}
                      </div>

                      <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                        <span className="text-xs text-slate-500 font-mono tabular-nums">
                          Тэнцэх босго:{' '}
                          {typeof quiz.passingScorePercent === 'number'
                            ? quiz.passingScorePercent
                            : 70}
                          %
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveQuiz(quiz)}
                          className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#F59E0B] to-orange-500 text-white font-semibold text-xs sm:text-sm shadow-sm shadow-amber-500/25 hover:brightness-105 cursor-pointer"
                        >
                          {prevResult ? 'Дахин өгөх' : 'Үнэлгээ эхлүүлэх'}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Local Assessment History */}
            {localResults.length > 0 && (
              <div className="arena-card rounded-2xl p-6 space-y-4 bg-gradient-to-br from-emerald-50/40 via-white to-white">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#172033]">
                      Миний сүүлийн үнэлгээнүүд (Зөвхөн энэ хөтөчид)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Хувийн мэдээлэл болон дүн серверт хадгалагддаггүй.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      clearLocalQuizResults();
                      setLocalResults([]);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:text-rose-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Сорилын түүх цэвэрлэх
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {localResults.map((r) => (
                    <div
                      key={r.quizId}
                      className="rounded-xl bg-white border border-slate-200 p-4 space-y-2 shadow-sm"
                    >
                      <p className="text-xs font-semibold text-[#7C3AED]">
                        {r.grade}-р анги · {r.tier}
                        {TIER_META[r.tier]?.english
                          ? ` (${TIER_META[r.tier].english})`
                          : ''}
                      </p>
                      <p className="text-sm font-bold text-[#172033] truncate">
                        {r.quizTitle}
                      </p>
                      <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            r.passed ? 'bg-[#10B981]' : 'bg-[#F59E0B]'
                          }`}
                          style={{ width: `${r.percent}%` }}
                        />
                      </div>
                      <p className="font-mono tabular-nums text-xs font-bold text-[#10B981]">
                        {r.score}/{r.total} ({r.percent}%)
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* SECTION: Challenges */}
        {section === 'challenges' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-slate-600">
                Нийт {filteredChallenges.length} сорил даалгавар байна. Эндээс
                шууд бодох эсвэл Challenge Төв рүү орж ангиллаар шүүнэ үү.
              </p>
              <button
                type="button"
                onClick={onOpenChallengeCenter}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl btn-gradient-challenge font-semibold text-xs sm:text-sm cursor-pointer"
              >
                <Award className="w-4 h-4" />
                Challenge Төв нээх
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredChallenges.length === 0 ? (
                <div className="col-span-full arena-card rounded-2xl p-10 text-center text-sm text-slate-500">
                  Сонгосон анги, хайлтад тохирох Challenge олдсонгүй.
                </div>
              ) : (
                filteredChallenges.map((ch) => {
                  const solved = challengeState.completedIds.includes(ch.id);
                  return (
                    <div
                      key={ch.id}
                      className="arena-card rounded-2xl p-6 flex flex-col justify-between space-y-4 bg-gradient-to-br from-pink-50/50 via-white to-white"
                    >
                      <div>
                        <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                          <span className="font-semibold text-pink-700">
                            {ch.grade}-р анги · {ch.difficulty}
                          </span>
                          {solved && (
                            <span className="inline-flex items-center gap-1 text-[#10B981] font-bold">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Бодсон
                            </span>
                          )}
                        </div>
                        <h3 className="font-display text-lg font-bold text-[#172033] mb-1.5">
                          {ch.title}
                        </h3>
                        <p className="text-sm text-slate-600 line-clamp-3">
                          {ch.shortDescription || ch.prompt}
                        </p>
                      </div>
                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-[#EC4899]">
                          +{ch.xpReward} XP · {ch.badgeName}
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveChallenge(ch)}
                          className="px-3.5 py-1.5 rounded-lg bg-[#EC4899] text-white text-xs font-semibold hover:bg-pink-600 cursor-pointer"
                        >
                          {solved ? 'Дахин харах' : 'Бодох'}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      {/* Interactive Modals */}
      {activeLesson && (
        <LessonViewerModal
          lesson={activeLesson}
          isCompleted={learningState.completedLessonIds.includes(
            activeLesson.id
          )}
          onToggleComplete={handleToggleLessonComplete}
          onClose={() => setActiveLesson(null)}
          onOpenSimulator={onOpenSimulator}
        />
      )}

      {activeQuiz && (
        <QuizRunner
          quiz={activeQuiz}
          onClose={() => {
            setActiveQuiz(null);
            setLocalResults(getLocalQuizResults());
          }}
        />
      )}

      {activeChallenge && (
        <ChallengeRunnerModal
          challenge={activeChallenge}
          allChallenges={publishedChallenges}
          completedIds={challengeState.completedIds}
          onSelectChallenge={(nextCh) => setActiveChallenge(nextCh)}
          onComplete={(ch) => {
            const alreadyCompleted = challengeState.completedIds.includes(
              ch.id
            );
            const nextState = recordLocalChallengeWin(
              ch.id,
              ch.xpReward,
              ch.badgeName
            );
            setChallengeState(nextState);
            return {
              xpEarned: alreadyCompleted ? 0 : ch.xpReward,
              alreadyCompleted,
            };
          }}
          onClose={() => {
            setActiveChallenge(null);
            setChallengeState(getLocalChallengeState());
          }}
        />
      )}
    </div>
  );
};
