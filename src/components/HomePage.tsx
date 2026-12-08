import React from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  Code2,
  Cpu,
  ExternalLink,
  FolderOpen,
  Gamepad2,
  Megaphone,
  Rocket,
  ShieldCheck,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import {
  DEFAULT_SITE_SETTINGS,
  GENERATED_IMAGES,
} from '../data/sampleCurriculum';
import {
  ChallengeItem,
  GradeNumber,
  GradeSection,
  Lesson,
  MaterialItem,
  Quiz,
  SiteSettings,
} from '../types/lms';
import { DashboardSection } from './LearningDashboard';
import { ActivePage } from './Navbar';

interface HomePageProps {
  grades: GradeSection[];
  lessons: Lesson[];
  materials?: MaterialItem[];
  quizzes: Quiz[];
  challenges?: ChallengeItem[];
  siteSettings?: SiteSettings;
  onSelectGrade: (grade: GradeNumber) => void;
  onNavigate: (page: ActivePage) => void;
  onOpenDashboardSection?: (section: DashboardSection) => void;
  onOpenSimulator: (simId: 'robot-maze' | 'binary-logic' | 'algorithm-lab') => void;
}

const GRADE_CARD_THEMES: Record<
  GradeNumber,
  {
    gradientBg: string;
    badgeBg: string;
    accentText: string;
    borderHover: string;
    linkColor: string;
  }
> = {
  4: {
    gradientBg: 'from-violet-50 via-white to-white',
    badgeBg: 'bg-gradient-to-br from-[#7C3AED] to-indigo-600 text-white shadow-md shadow-violet-500/25',
    accentText: 'text-[#7C3AED]',
    borderHover: 'hover:border-violet-300',
    linkColor: 'text-[#7C3AED] group-hover:text-violet-700',
  },
  5: {
    gradientBg: 'from-cyan-50 via-white to-white',
    badgeBg: 'bg-gradient-to-br from-[#06B6D4] to-blue-500 text-white shadow-md shadow-cyan-500/25',
    accentText: 'text-cyan-700',
    borderHover: 'hover:border-cyan-300',
    linkColor: 'text-cyan-700 group-hover:text-cyan-800',
  },
  6: {
    gradientBg: 'from-amber-50 via-white to-white',
    badgeBg: 'bg-gradient-to-br from-[#F59E0B] to-orange-500 text-white shadow-md shadow-amber-500/25',
    accentText: 'text-amber-700',
    borderHover: 'hover:border-amber-300',
    linkColor: 'text-amber-700 group-hover:text-amber-800',
  },
  7: {
    gradientBg: 'from-emerald-50 via-white to-white',
    badgeBg: 'bg-gradient-to-br from-[#10B981] to-teal-600 text-white shadow-md shadow-emerald-500/25',
    accentText: 'text-emerald-700',
    borderHover: 'hover:border-emerald-300',
    linkColor: 'text-emerald-700 group-hover:text-emerald-800',
  },
  8: {
    gradientBg: 'from-pink-50 via-white to-white',
    badgeBg: 'bg-gradient-to-br from-[#EC4899] to-rose-500 text-white shadow-md shadow-pink-500/25',
    accentText: 'text-pink-700',
    borderHover: 'hover:border-pink-300',
    linkColor: 'text-pink-700 group-hover:text-pink-800',
  },
  9: {
    gradientBg: 'from-indigo-50 via-violet-50/40 to-white',
    badgeBg: 'bg-gradient-to-br from-blue-600 to-[#7C3AED] text-white shadow-md shadow-blue-500/25',
    accentText: 'text-blue-700',
    borderHover: 'hover:border-blue-300',
    linkColor: 'text-blue-700 group-hover:text-[#7C3AED]',
  },
};

export const HomePage: React.FC<HomePageProps> = ({
  grades,
  lessons,
  materials = [],
  quizzes,
  challenges = [],
  siteSettings = DEFAULT_SITE_SETTINGS,
  onSelectGrade,
  onNavigate,
  onOpenDashboardSection,
  onOpenSimulator,
}) => {
  const enabledGrades =
    siteSettings.enabledGrades.length > 0
      ? siteSettings.enabledGrades
      : DEFAULT_SITE_SETTINGS.enabledGrades;
  const visibleGrades = grades.filter((g) =>
    enabledGrades.includes(g.gradeNumber)
  );
  const firstEnabledGrade = enabledGrades[0] || 4;

  const openGrade = (gradeNum: GradeNumber) => {
    onSelectGrade(gradeNum);
    onNavigate('grades');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goPage = (page: ActivePage) => {
    onNavigate(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goDashboardSection = (sec: DashboardSection) => {
    if (onOpenDashboardSection) {
      onOpenDashboardSection(sec);
    } else {
      goPage('dashboard');
    }
  };

  const featureCards = [
    {
      title: 'Хичээлүүд',
      subtitle: 'Интерактив агуулга',
      description: '4–9 дүгээр ангийн онол, видео, симуляторт суурилсан цогц хичээлүүд.',
      countText: `${lessons.length} хичээл`,
      icon: <BookOpen className="w-6 h-6 text-white" />,
      iconBox: 'bg-gradient-to-br from-[#7C3AED] to-indigo-600 shadow-lg shadow-violet-500/25',
      cardTint: 'from-violet-50/70 via-white to-white hover:border-violet-300',
      textAccent: 'text-[#7C3AED]',
      onClick: () => goDashboardSection('lessons'),
    },
    {
      title: 'Нэмэлт материал',
      subtitle: 'Файл ба Гарын авлага',
      description: 'PDF, DOCX, PPTX, зураг, ZIP багц болон гадаад сургалтын холбоосууд.',
      countText: `${materials.length} материал`,
      icon: <FolderOpen className="w-6 h-6 text-white" />,
      iconBox: 'bg-gradient-to-br from-[#06B6D4] to-sky-600 shadow-lg shadow-cyan-500/25',
      cardTint: 'from-cyan-50/70 via-white to-white hover:border-cyan-300',
      textAccent: 'text-cyan-700',
      onClick: () => goDashboardSection('materials'),
    },
    {
      title: 'Өөрийгөө үнэлэх',
      subtitle: '5 төрлийн сорил тест',
      description: 'Хугацаатай шалгалт өгч түвшин, сэдвийн зөвлөмж болон хэвлэх дүнгээ хараарай.',
      countText: `${quizzes.length} сорил`,
      icon: <ClipboardCheck className="w-6 h-6 text-white" />,
      iconBox: 'bg-gradient-to-br from-[#F59E0B] to-orange-500 shadow-lg shadow-amber-500/25',
      cardTint: 'from-amber-50/70 via-white to-white hover:border-amber-300',
      textAccent: 'text-amber-700',
      onClick: () => goDashboardSection('assessments'),
    },
    {
      title: 'Challenge Төв',
      subtitle: 'Кодчилол ба Таавар',
      description: 'Логик таавар, кодчилолын даалгавар бодож XP болон ололтын тэмдэг цуглуул.',
      countText: `${challenges.length} даалгавар`,
      icon: <Trophy className="w-6 h-6 text-white" />,
      iconBox: 'bg-gradient-to-br from-[#EC4899] to-rose-500 shadow-lg shadow-pink-500/25',
      cardTint: 'from-pink-50/70 via-white to-white hover:border-pink-300',
      textAccent: 'text-pink-700',
      onClick: () => goPage('challenges'),
    },
    {
      title: 'Суралцах явц',
      subtitle: 'Ахиц ба Эцэг эх',
      description: 'Хөтөчийн хувийн ахиц, хэвлэх тайлан болон эцэг эхийн кодын хяналт.',
      countText: 'Шууд хяналт',
      icon: <TrendingUp className="w-6 h-6 text-white" />,
      iconBox: 'bg-gradient-to-br from-[#10B981] to-teal-600 shadow-lg shadow-emerald-500/25',
      cardTint: 'from-emerald-50/70 via-white to-white hover:border-emerald-300',
      textAccent: 'text-emerald-700',
      onClick: () => goDashboardSection('assessments'),
    },
  ];

  return (
    <div className="space-y-20 pb-10">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-arena-grid">
        {/* Lightweight subtle animated background shapes */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 right-12 w-56 h-56 rounded-full bg-[#06B6D4]/15 blur-2xl animate-float-slow"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-6 left-10 w-64 h-64 rounded-full bg-[#7C3AED]/12 blur-2xl animate-float-slower"
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14 lg:py-16">
          {siteSettings.announcementEnabled &&
            (siteSettings.announcementTitle || siteSettings.announcementText) && (
              <div className="mb-8 rounded-2xl border border-violet-200/80 bg-white/90 backdrop-blur-sm px-4 py-3.5 shadow-sm flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="inline-flex items-center gap-2 text-xs font-bold text-[#7C3AED] shrink-0">
                  <Megaphone className="w-4 h-4 text-[#F59E0B]" />
                  <span>{siteSettings.announcementTitle || 'Мэдэгдэл'}</span>
                </div>
                {siteSettings.announcementText && (
                  <p className="text-xs sm:text-sm text-slate-600">
                    {siteSettings.announcementText}
                  </p>
                )}
              </div>
            )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 flex flex-col justify-center space-y-6"
            >
              <p className="text-xs sm:text-sm font-bold text-[#7C3AED] tracking-wide">
                {siteSettings.schoolName} · {siteSettings.academicYear} · Мэдээлэл зүй
              </p>

              <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold text-[#172033] leading-[1.15] [text-wrap:balance]">
                <span className="bg-gradient-to-r from-[#7C3AED] via-[#2563EB] to-[#06B6D4] bg-clip-text text-transparent">
                  LOGARITHM LEARNING
                </span>{' '}
                — Ирээдүйн инженерүүдийн сургалтын талбар
              </h1>

              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                4–9 дүгээр ангийн сурагчдад зориулсан өнгөлөг интерактив хичээл,
                нэмэлт материал, симулятор, өөрийгөө үнэлэх сорил болон Challenge
                даалгаврын нэгдсэн платформ. Бүртгэлгүйгээр шууд суралцаарай.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => goPage('dashboard')}
                  className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-xl btn-gradient-primary font-bold text-sm sm:text-base cursor-pointer"
                >
                  <Rocket className="w-4 h-4" />
                  Суралцаж эхлэх
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => openGrade(firstEnabledGrade)}
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl border border-slate-300 bg-white text-[#172033] font-semibold text-sm sm:text-base hover:border-[#7C3AED]/50 hover:text-[#7C3AED] shadow-sm transition-colors cursor-pointer"
                >
                  Анги сонгох (4–9)
                </button>
              </div>
            </motion.div>

            {/* Right Visual Showcase */}
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 p-2 rounded-3xl bg-gradient-to-br from-[#7C3AED]/20 via-[#06B6D4]/20 to-[#EC4899]/20 shadow-xl shadow-violet-500/10"
            >
              <div className="relative h-full rounded-2xl overflow-hidden bg-white border border-white/80 min-h-[260px] lg:min-h-[380px]">
                <img
                  src={GENERATED_IMAGES.heroBright}
                  alt="LOGARITHM LEARNING сургалтын орчин"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover lg:h-full"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#172033]/85 via-[#172033]/10 to-transparent" />
                <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="text-xs text-cyan-200 font-semibold">
                      4–9 дүгээр ангийн нэгдсэн хөтөлбөр
                    </p>
                    <p className="font-display text-lg font-bold text-white">
                      Блок кодчилолоос O(log n) алгоритм хүртэл
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>

          {/* 4-Column KPI Strip below hero split */}
          <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="arena-card rounded-2xl p-4 sm:p-5 bg-gradient-to-br from-violet-50/70 to-white">
              <p className="font-mono tabular-nums text-2xl sm:text-3xl font-extrabold text-[#7C3AED]">
                {visibleGrades.length} анги
              </p>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                4-р ангиас 9-р анги хүртэл шаталсан хөтөлбөр
              </p>
            </div>
            <div className="arena-card rounded-2xl p-4 sm:p-5 bg-gradient-to-br from-cyan-50/70 to-white">
              <p className="font-mono tabular-nums text-2xl sm:text-3xl font-extrabold text-cyan-700">
                {lessons.length + materials.length} материал
              </p>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                Хичээл, видео, PDF, ажлын хуудас ба татах файл
              </p>
            </div>
            <div className="arena-card rounded-2xl p-4 sm:p-5 bg-gradient-to-br from-amber-50/70 to-white">
              <p className="font-mono tabular-nums text-2xl sm:text-3xl font-extrabold text-amber-600">
                3 симулятор
              </p>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                Хөтөч дээр шууд ажиллах интерактив лаборатори
              </p>
            </div>
            <div className="arena-card rounded-2xl p-4 sm:p-5 bg-gradient-to-br from-emerald-50/70 to-white">
              <p className="font-mono tabular-nums text-2xl sm:text-3xl font-extrabold text-[#10B981]">
                {quizzes.length + challenges.length} сорил
              </p>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                Бүртгэлгүй шууд бодож дүнгээ шалгах тест ба сорил
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Color-Coded 5 Core Feature Cards */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <p className="text-xs font-bold text-[#7C3AED] mb-1">
            Өнгөөр ялгасан ухаалаг бүтэц
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#172033]">
            Сургалтын үндсэн 5 чиглэл
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-2 max-w-2xl">
            Хичээл, материал, өөрийгөө үнэлэх сорил, Challenge даалгавар болон
            ахицаа нэг дор хялбар удирдаарай.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {featureCards.map((fc) => (
            <button
              key={fc.title}
              type="button"
              onClick={fc.onClick}
              className={`group text-left arena-card rounded-2xl p-5 bg-gradient-to-b ${fc.cardTint} hover:-translate-y-1 flex flex-col justify-between space-y-5 cursor-pointer`}
            >
              <div className="space-y-3.5">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${fc.iconBox}`}>
                  {fc.icon}
                </div>
                <div>
                  <p className={`text-xs font-bold ${fc.textAccent}`}>
                    {fc.subtitle}
                  </p>
                  <h3 className="font-display text-lg font-bold text-[#172033] mt-0.5">
                    {fc.title}
                  </h3>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {fc.description}
                </p>
              </div>
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold">
                <span className={`font-mono tabular-nums ${fc.textAccent}`}>
                  {fc.countText}
                </span>
                <ArrowRight className={`w-4 h-4 transition-transform group-hover:translate-x-1 ${fc.textAccent}`} />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Grade 4-9 Selection Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#172033]">
              Ангиа сонгоод суралцаж эхэл
            </h2>
            <p className="text-sm sm:text-base text-slate-600 mt-2 max-w-2xl">
              Анги бүр өөрийн нас, түвшинд тохирсон хичээл, нэмэлт материал,
              симулятор, ажлын хуудас болон сорилуудтай.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openGrade(firstEnabledGrade)}
            className="text-sm font-bold text-[#7C3AED] hover:text-violet-700 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Бүх ангийг харах
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {visibleGrades.map((grade) => {
            const theme = GRADE_CARD_THEMES[grade.gradeNumber] || GRADE_CARD_THEMES[4];
            const gradeLessonsCount = lessons.filter(
              (l) => l.grade === grade.gradeNumber
            ).length;
            const gradeQuizzesCount = quizzes.filter(
              (q) => q.grade === grade.gradeNumber
            ).length;

            return (
              <button
                key={grade.id}
                type="button"
                onClick={() => openGrade(grade.gradeNumber)}
                className={`group text-left arena-card rounded-2xl p-6 bg-gradient-to-br ${theme.gradientBg} ${theme.borderHover} hover:-translate-y-1 cursor-pointer flex flex-col justify-between`}
              >
                <div>
                  <div className="flex items-center justify-between gap-3 mb-4">
                    <div className={`w-11 h-11 rounded-xl flex items-center justify-center font-display text-lg font-extrabold ${theme.badgeBg}`}>
                      {grade.gradeNumber}
                    </div>
                    <span className="text-xs font-mono font-semibold text-slate-500 tabular-nums">
                      Түвшин 0{grade.gradeNumber - 3} · {grade.focusArea}
                    </span>
                  </div>

                  <h3 className="font-display text-2xl font-bold text-[#172033] mb-1.5">
                    {grade.title}
                  </h3>
                  <p className={`text-sm font-semibold mb-2 ${theme.accentText}`}>
                    {grade.subtitle}
                  </p>
                  <p className="text-sm text-slate-600 leading-relaxed mb-5">
                    {grade.description}
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4 text-xs">
                  <div className="flex items-center gap-2 text-slate-500 font-mono tabular-nums">
                    <span>{gradeLessonsCount} хичээл</span>
                    <span aria-hidden="true">·</span>
                    <span>{gradeQuizzesCount} сорил</span>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 font-bold ${theme.linkColor}`}
                  >
                    Нэвтрэх
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Coding Activities & Interactive Simulators Showcase (Blue/Purple Gradient Theme) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl p-6 sm:p-10 bg-gradient-to-br from-blue-600 via-[#7C3AED] to-indigo-700 text-white shadow-xl shadow-violet-500/20 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold text-cyan-200 mb-1">
                Кодчилолын дадлага ба Симулятор лаборатори
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                Суурилагдсан интерактив симуляторууд
              </h2>
              <p className="text-sm sm:text-base text-blue-100 mt-2 max-w-2xl">
                Нэмэлт програм суулгахгүйгээр хөтөч дээрээ алгоритм, логик
                хэлхээ, блок кодчилолыг туршиж суралцаарай.
              </p>
            </div>
            <button
              type="button"
              onClick={() => goPage('simulators')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-[#172033] font-bold text-sm hover:bg-cyan-50 transition-colors cursor-pointer shrink-0"
            >
              <Code2 className="w-4 h-4 text-[#7C3AED]" />
              Бүх симулятор нээх
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="rounded-2xl bg-white text-[#172033] overflow-hidden shadow-lg flex flex-col">
              <div className="aspect-[4/3] bg-slate-100 overflow-hidden relative">
                <img
                  src={GENERATED_IMAGES.blocks}
                  alt="Робот замчлагч блок симулятор"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold text-cyan-700 mb-2">
                    <span>4–5 дугаар анги</span>
                    <span aria-hidden="true">·</span>
                    <span>Блок кодчилол</span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#172033] mb-2">
                    Робот замчлагч симулятор
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Дараалал, эргэлт, 2x давталтын блокууд угсарч роботыг саадыг
                    тойруулан болорт хүргэнэ.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenSimulator('robot-maze')}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#06B6D4] to-blue-600 text-white font-semibold text-sm hover:brightness-105 transition-all cursor-pointer"
                >
                  <Gamepad2 className="w-4 h-4" />
                  Симулятор нээх
                </button>
              </div>
            </div>

            <div className="rounded-2xl bg-white text-[#172033] overflow-hidden shadow-lg flex flex-col">
              <div className="aspect-[4/3] bg-slate-100 overflow-hidden relative">
                <img
                  src={GENERATED_IMAGES.simLab}
                  alt="Хоёртын систем ба логик хаалга симулятор"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#7C3AED] mb-2">
                    <span>6–7 дугаар анги</span>
                    <span aria-hidden="true">·</span>
                    <span>Дижитал логик</span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#172033] mb-2">
                    Хоёртын тоолол ба Логик хаалга
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    8-битийн унтраалгаар аравтын тоо ба ASCII үсэг үүсгэж, AND/OR/XOR
                    хэлхээг шалгана.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenSimulator('binary-logic')}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-[#7C3AED] text-white font-semibold text-sm hover:brightness-105 transition-all cursor-pointer"
                >
                  <Cpu className="w-4 h-4" />
                  Симулятор нээх
                </button>
              </div>
            </div>

            <div className="rounded-2xl bg-white text-[#172033] overflow-hidden shadow-lg flex flex-col">
              <div className="aspect-[4/3] bg-slate-100 overflow-hidden relative">
                <img
                  src={GENERATED_IMAGES.algoCore}
                  alt="Алгоритмын хурд ба эрэмбэлэлтийн лаборатори"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold text-pink-600 mb-2">
                    <span>8–9 дүгээр анги</span>
                    <span aria-hidden="true">·</span>
                    <span>Алгоритм O(log n)</span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#172033] mb-2">
                    Эрэмбэлэлт ба Хоёртын хайлт
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Bubble Sort, Insertion Sort ба O(log n) Binary Search алгоритмыг
                    бодит цагт харьцуулна.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenSimulator('algorithm-lab')}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white font-semibold text-sm hover:brightness-105 transition-all cursor-pointer"
                >
                  <Code2 className="w-4 h-4" />
                  Симулятор нээх
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* External Educational Platforms + Parent Report Spotlight */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* External Platforms */}
        <div className="lg:col-span-6 arena-card rounded-2xl p-6 sm:p-8 flex flex-col justify-between space-y-6 bg-gradient-to-br from-cyan-50/50 via-white to-white">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-cyan-700 mb-2">
              <BookOpen className="w-4 h-4" />
              <span>Олон улсын нээлттэй талбарууд</span>
            </div>
            <h2 className="font-display text-2xl font-bold text-[#172033] mb-3">
              Code.org, Scratch ба Blockly Games
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed mb-6">
              Логарифм сургуулийн анги бүрийн хөтөлбөрт дэлхийн шилдэг сургалтын
              платформуудын албан ёсны дасгалуудыг уялдуулсан.
            </p>
          </div>

          <div className="space-y-3">
            {[
              {
                name: 'Code.org Studio',
                desc: '4–9 дүгээр ангийн суурь кодчилол, App Lab ба Web Lab',
                url: 'https://studio.code.org/courses',
              },
              {
                name: 'MIT Scratch',
                desc: 'Хөдөлгөөнт тоглоом, анимаци, интерактив төсөл угсрах',
                url: 'https://scratch.mit.edu/projects/editor/',
              },
              {
                name: 'Blockly Games',
                desc: 'Блокоос JavaScript текст бичвэр рүү шилжих бодлогууд',
                url: 'https://blockly.games/',
              },
            ].map((ext) => (
              <a
                key={ext.name}
                href={ext.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-4 p-4 rounded-xl border border-slate-200 bg-white hover:border-[#06B6D4] hover:shadow-sm transition-all"
              >
                <div>
                  <p className="font-bold text-[#172033] text-sm">{ext.name}</p>
                  <p className="text-xs text-slate-600 mt-0.5">{ext.desc}</p>
                </div>
                <ExternalLink className="w-4 h-4 text-[#06B6D4] shrink-0" />
              </a>
            ))}
          </div>
        </div>

        {/* Parent Portal Spotlight (Emerald Green Progress Color-Coded) */}
        <div className="lg:col-span-6 arena-card rounded-2xl overflow-hidden flex flex-col sm:flex-row bg-gradient-to-br from-emerald-50/60 via-white to-white">
          <div className="sm:w-2/5 relative min-h-[200px] bg-slate-100">
            <img
              src={GENERATED_IMAGES.trophyLab}
              alt="Эцэг эхийн тайлан ба ололтын систем"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="sm:w-3/5 p-6 sm:p-8 flex flex-col justify-between space-y-5">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-[#10B981] mb-2">
                <ShieldCheck className="w-4 h-4" />
                <span>Нууцлал хамгаалагдсан тайлан</span>
              </div>
              <h2 className="font-display text-2xl font-bold text-[#172033] mb-3">
                Эцэг эхийн ахицын тайлан
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Багшаас олгосон зөвхөн танай хүүхдэд хамаарах дахин давтагдашгүй
                кодоор Code.org гүйцэтгэл болон багшийн зөвлөмжийг шалгана уу. Бусад
                сурагчдын мэдээлэл харагдахгүй.
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={() => goPage('parent')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#10B981] to-teal-600 text-white font-semibold text-sm shadow-md shadow-emerald-500/25 hover:brightness-105 transition-all cursor-pointer"
              >
                Тайлан шалгах
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
