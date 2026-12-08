import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  ClipboardCheck,
  Download,
  ExternalLink,
  FileText,
  Gamepad2,
  Search,
  Trophy,
  Video,
} from 'lucide-react';
import { sanitizeUrl } from '../lib/firebase';
import {
  ChallengeItem,
  GradeNumber,
  GradeSection,
  Lesson,
  LessonCategory,
  MaterialItem,
  Quiz,
} from '../types/lms';
import {
  getQuizTimeLimitMinutes,
  getQuizTotalPoints,
} from '../utils/quizGrading';
import { SimulatorId } from './InteractiveSimulators';
import { LessonViewerModal } from './LessonViewerModal';
import { MaterialsLibrary } from './MaterialsLibrary';
import { QuizRunner } from './QuizRunner';

interface GradeExplorerProps {
  grades: GradeSection[];
  lessons: Lesson[];
  materials: MaterialItem[];
  quizzes: Quiz[];
  challenges: ChallengeItem[];
  enabledGrades?: GradeNumber[];
  selectedGrade: GradeNumber;
  onSelectGrade: (grade: GradeNumber) => void;
  onOpenSimulator: (simId: SimulatorId) => void;
  onOpenChallengeCenter: () => void;
}

type FilterTab = 'all' | LessonCategory | 'materials' | 'quiz' | 'challenges';

const FILTER_TABS: { id: FilterTab; label: string }[] = [
  { id: 'all', label: 'Бүгд' },
  { id: 'lesson', label: 'Хичээл' },
  { id: 'video', label: 'Видео' },
  { id: 'simulator', label: 'Симулятор' },
  { id: 'materials', label: 'Нэмэлт материал' },
  { id: 'worksheet', label: 'Ажлын хуудас' },
  { id: 'download', label: 'Татах материал' },
  { id: 'quiz', label: 'Өөрийгөө үнэлэх' },
  { id: 'challenges', label: 'Challenge' },
];

const CATEGORY_ICON: Record<LessonCategory, React.ReactNode> = {
  lesson: <BookOpen className="w-4 h-4 text-[#7C3AED]" />,
  video: <Video className="w-4 h-4 text-blue-600" />,
  simulator: <Gamepad2 className="w-4 h-4 text-indigo-600" />,
  worksheet: <FileText className="w-4 h-4 text-[#10B981]" />,
  download: <Download className="w-4 h-4 text-[#06B6D4]" />,
};

const CATEGORY_NAME: Record<LessonCategory, string> = {
  lesson: 'Хичээл',
  video: 'Видео',
  simulator: 'Симулятор',
  worksheet: 'Ажлын хуудас',
  download: 'Татах файл',
};

const GRADE_PILL_COLOR: Record<GradeNumber, string> = {
  4: 'bg-gradient-to-r from-[#7C3AED] to-indigo-600 text-white shadow-md shadow-violet-500/25',
  5: 'bg-gradient-to-r from-[#06B6D4] to-blue-600 text-white shadow-md shadow-cyan-500/25',
  6: 'bg-gradient-to-r from-[#F59E0B] to-orange-500 text-white shadow-md shadow-amber-500/25',
  7: 'bg-gradient-to-r from-[#10B981] to-teal-600 text-white shadow-md shadow-emerald-500/25',
  8: 'bg-gradient-to-r from-[#EC4899] to-rose-500 text-white shadow-md shadow-pink-500/25',
  9: 'bg-gradient-to-r from-blue-600 to-[#7C3AED] text-white shadow-md shadow-blue-500/25',
};

export const GradeExplorer: React.FC<GradeExplorerProps> = ({
  grades,
  lessons,
  materials,
  quizzes,
  challenges,
  enabledGrades = [4, 5, 6, 7, 8, 9],
  selectedGrade,
  onSelectGrade,
  onOpenSimulator,
  onOpenChallengeCenter,
}) => {
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);

  const visibleGradeNumbers =
    enabledGrades.length > 0 ? enabledGrades : ([4, 5, 6, 7, 8, 9] as GradeNumber[]);
  const currentGrade =
    grades.find((g) => g.gradeNumber === selectedGrade) || grades[0];

  const gradeLessons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return lessons
      .filter((l) => l.grade === selectedGrade)
      .filter((l) =>
        activeTab === 'all' ||
        activeTab === 'materials' ||
        activeTab === 'quiz' ||
        activeTab === 'challenges'
          ? true
          : l.category === activeTab
      )
      .filter((l) =>
        q
          ? l.title.toLowerCase().includes(q) ||
            l.summary.toLowerCase().includes(q)
          : true
      )
      .sort((a, b) => a.orderIndex - b.orderIndex);
  }, [lessons, selectedGrade, activeTab, searchQuery]);

  const gradeQuizzes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return quizzes
      .filter((qz) => qz.published === true && qz.grade === selectedGrade)
      .filter((qz) =>
        q
          ? qz.title.toLowerCase().includes(q) ||
            qz.description.toLowerCase().includes(q) ||
            (qz.subject || '').toLowerCase().includes(q) ||
            (qz.topic || '').toLowerCase().includes(q)
          : true
      );
  }, [quizzes, selectedGrade, searchQuery]);

  const gradeChallenges = useMemo(() => {
    return challenges.filter((c) => c.grade === selectedGrade);
  }, [challenges, selectedGrade]);

  const showLessons =
    activeTab !== 'quiz' &&
    activeTab !== 'materials' &&
    activeTab !== 'challenges';
  const showMaterials = activeTab === 'all' || activeTab === 'materials';
  const showQuizzes = activeTab === 'all' || activeTab === 'quiz';
  const showChallenges = activeTab === 'all' || activeTab === 'challenges';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Grade 4-9 Switcher Strip */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {visibleGradeNumbers.map((g) => {
            const isSelected = g === selectedGrade;
            return (
              <button
                key={g}
                type="button"
                onClick={() => {
                  onSelectGrade(g);
                  setActiveTab('all');
                }}
                className={`px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  isSelected
                    ? GRADE_PILL_COLOR[g]
                    : 'bg-white border border-slate-200 text-slate-700 hover:border-[#7C3AED]/50 hover:text-[#7C3AED]'
                }`}
              >
                {g}-р анги
              </button>
            );
          })}
        </div>

        {/* Selected Grade Header */}
        {currentGrade && (
          <div className="arena-card rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 bg-gradient-to-br from-violet-50/70 via-white to-cyan-50/60">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-bold text-[#7C3AED]">
                {currentGrade.focusArea}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#172033]">
                {currentGrade.title}: {currentGrade.subtitle}
              </h1>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                {currentGrade.description}
              </p>
            </div>

            <div className="flex flex-wrap gap-3 shrink-0">
              {currentGrade.externalResources.map((res) => {
                const safe = sanitizeUrl(res.url);
                if (!safe) return null;
                return (
                  <a
                    key={res.name}
                    href={safe}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-[#172033] shadow-sm hover:border-[#06B6D4] hover:text-cyan-700 transition-colors"
                  >
                    <span>{res.platform}</span>
                    <ExternalLink className="w-3.5 h-3.5 text-[#06B6D4]" />
                  </a>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Category Filter Bar + Search */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-white border border-slate-200 shadow-sm">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-gradient-to-r from-[#7C3AED] to-[#06B6D4] text-white shadow-sm'
                  : 'text-slate-600 hover:text-[#172033] hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full xl:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Хичээл хайх..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-[#172033] placeholder:text-slate-400 shadow-sm focus:outline-none focus:border-[#7C3AED]"
          />
        </div>
      </div>

      {/* Lessons Grid (Purple Color-Coded) */}
      {showLessons && (
        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-[#172033]">
            Сургалтын материалууд ({gradeLessons.length})
          </h2>

          {gradeLessons.length === 0 ? (
            <div className="arena-card rounded-2xl p-10 text-center text-sm text-slate-500">
              Энэ ангилалд тохирох хичээл одоогоор алга байна.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {gradeLessons.map((lesson) => {
                const safeImg = sanitizeUrl(lesson.imageUrl);
                return (
                  <article
                    key={lesson.id}
                    className="arena-card rounded-2xl overflow-hidden flex flex-col justify-between"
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
                        </div>
                      )}
                      <div className="p-6 space-y-3">
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          {CATEGORY_ICON[lesson.category]}
                          <span className="font-semibold text-[#7C3AED]">
                            {CATEGORY_NAME[lesson.category]}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{lesson.difficulty}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {lesson.durationMinutes} мин
                          </span>
                        </div>
                        <h3 className="font-display text-lg font-bold text-[#172033] leading-snug">
                          {lesson.title}
                        </h3>
                        <p className="text-sm text-slate-600 leading-relaxed line-clamp-3">
                          {lesson.summary}
                        </p>
                      </div>
                    </div>

                    <div className="px-6 pb-6 pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                      <span className="font-mono tabular-nums text-xs text-[#7C3AED] font-bold">
                        +{lesson.xpReward} XP
                      </span>
                      <div className="flex items-center gap-2">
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
              })}
            </div>
          )}
        </section>
      )}

      {/* Additional Materials Section per Grade (Cyan Color-Coded) */}
      {showMaterials && (
        <section className="space-y-4 pt-2">
          <h2 className="font-display text-xl font-bold text-[#172033]">
            {selectedGrade}-р ангийн Нэмэлт материал
          </h2>
          <MaterialsLibrary materials={materials} fixedGrade={selectedGrade} />
        </section>
      )}

      {/* Self-Assessment Quizzes Grid (Orange Color-Coded) */}
      {showQuizzes && (
        <section className="space-y-4 pt-2">
          <h2 className="font-display text-xl font-bold text-[#172033]">
            Өөрийгөө үнэлэх сорилууд ({gradeQuizzes.length})
          </h2>

          {gradeQuizzes.length === 0 ? (
            <div className="arena-card rounded-2xl p-8 text-center text-sm text-slate-500">
              Энэ ангид нэмэгдсэн сорил одоогоор алга байна.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {gradeQuizzes.map((quiz) => {
                const limitMins = getQuizTimeLimitMinutes(quiz);
                const maxPts = getQuizTotalPoints(quiz.questions);
                return (
                  <div
                    key={quiz.id}
                    className="arena-card rounded-2xl p-6 flex flex-col justify-between space-y-4 bg-gradient-to-br from-amber-50/50 via-white to-white"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-amber-700 mb-2">
                        <ClipboardCheck className="w-4 h-4 text-[#F59E0B]" />
                        {quiz.subject && (
                          <>
                            <span className="text-[#7C3AED]">{quiz.subject}</span>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
                        {quiz.topic && (
                          <>
                            <span className="text-slate-600">{quiz.topic}</span>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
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
                      <p className="text-sm text-slate-600 leading-relaxed">
                        {quiz.description}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                      <span className="font-mono tabular-nums text-xs text-amber-700 font-bold">
                        +{quiz.xpReward} XP · Босго{' '}
                        {typeof quiz.passingScorePercent === 'number'
                          ? quiz.passingScorePercent
                          : 70}
                        %
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveQuiz(quiz)}
                        className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#F59E0B] to-orange-500 text-white font-semibold text-xs sm:text-sm shadow-sm shadow-amber-500/20 hover:brightness-105 transition-all cursor-pointer"
                      >
                        Үнэлгээ эхлүүлэх
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Challenges Section per Grade (Pink Color-Coded) */}
      {showChallenges && gradeChallenges.length > 0 && (
        <section className="space-y-4 pt-2">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-xl font-bold text-[#172033]">
              {selectedGrade}-р ангийн Challenge даалгавар ({gradeChallenges.length})
            </h2>
            <button
              type="button"
              onClick={onOpenChallengeCenter}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#EC4899] hover:text-pink-700 cursor-pointer"
            >
              <Trophy className="w-4 h-4" />
              Challenge Төв рүү орох
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {gradeChallenges.map((ch) => (
              <div
                key={ch.id}
                className="arena-card rounded-2xl p-6 flex flex-col justify-between space-y-4 bg-gradient-to-br from-pink-50/50 via-white to-white"
              >
                <div>
                  <p className="text-xs font-semibold text-pink-700 mb-1.5">
                    {ch.difficulty} · +{ch.xpReward} XP · {ch.badgeName}
                  </p>
                  <h3 className="font-display text-lg font-bold text-[#172033] mb-1">
                    {ch.title}
                  </h3>
                  <p className="text-sm text-slate-600 line-clamp-2">{ch.prompt}</p>
                </div>
                <button
                  type="button"
                  onClick={onOpenChallengeCenter}
                  className="w-full py-2 rounded-xl btn-gradient-challenge text-xs font-semibold cursor-pointer"
                >
                  Challenge Төв дээр бодох
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* External Resources Detailed Section */}
      {currentGrade && currentGrade.externalResources.length > 0 && (
        <section className="space-y-4 pt-4">
          <h2 className="font-display text-xl font-bold text-[#172033]">
            {currentGrade.title}-ийн гадаад сургалтын холбоосууд
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {currentGrade.externalResources.map((ext) => {
              const safe = sanitizeUrl(ext.url);
              if (!safe) return null;
              return (
                <a
                  key={ext.name}
                  href={safe}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="arena-card rounded-2xl p-5 flex flex-col justify-between gap-3 hover:border-[#06B6D4]"
                >
                  <div>
                    <p className="text-xs font-bold text-cyan-700 mb-1">
                      {ext.platform}
                    </p>
                    <h3 className="font-bold text-[#172033] text-base mb-1">
                      {ext.name}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {ext.description}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-cyan-700">
                    Талбар руу орох
                    <ExternalLink className="w-3.5 h-3.5" />
                  </span>
                </a>
              );
            })}
          </div>
        </section>
      )}

      {activeLesson && (
        <LessonViewerModal
          lesson={activeLesson}
          onClose={() => setActiveLesson(null)}
          onOpenSimulator={onOpenSimulator}
        />
      )}

      {activeQuiz && (
        <QuizRunner quiz={activeQuiz} onClose={() => setActiveQuiz(null)} />
      )}
    </div>
  );
};
