import React, { useMemo, useState } from 'react';
import {
  Award,
  Blocks,
  Calendar,
  CheckCircle2,
  Clock,
  Code2,
  Cpu,
  Flame,
  Gamepad2,
  Lightbulb,
  Palette,
  Puzzle,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Trophy,
  Wrench,
} from 'lucide-react';
import {
  ChallengeCategory,
  ChallengeItem,
  DifficultyLevel,
} from '../types/lms';
import {
  CHALLENGE_CATEGORY_LIST,
  CHALLENGE_FORMAT_LABELS,
  DIFFICULTY_BADGE_META,
  getChallengeCategoryMeta,
  getChallengeEstimatedMinutes,
  getChallengeFormat,
  getChallengeShortDescription,
  selectDailyChallenge,
  selectWeeklyChallenge,
} from '../utils/challengeHelpers';
import {
  clearLocalChallengeState,
  computeGamerLevel,
  getLocalChallengeState,
  LocalChallengeState,
  recordLocalChallengeWin,
} from '../utils/localProgress';
import { ChallengeRunnerModal } from './ChallengeRunnerModal';

interface ChallengeCenterProps {
  challenges: ChallengeItem[];
  loading?: boolean;
}

const CATEGORY_ICONS: Record<ChallengeCategory, React.ReactNode> = {
  coding: <Code2 className="w-4 h-4 text-[#7C3AED]" />,
  scratch: <Gamepad2 className="w-4 h-4 text-amber-600" />,
  codeorg: <Blocks className="w-4 h-4 text-[#06B6D4]" />,
  blockly: <Puzzle className="w-4 h-4 text-blue-600" />,
  logic: <Lightbulb className="w-4 h-4 text-[#EC4899]" />,
  knowledge: <Cpu className="w-4 h-4 text-indigo-600" />,
  practical: <Wrench className="w-4 h-4 text-[#10B981]" />,
  creative: <Palette className="w-4 h-4 text-rose-600" />,
};

export const ChallengeCenter: React.FC<ChallengeCenterProps> = ({
  challenges,
  loading = false,
}) => {
  const [gradeFilter, setGradeFilter] = useState<number>(0);
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [difficultyFilter, setDifficultyFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const [localState, setLocalState] = useState<LocalChallengeState>(() =>
    getLocalChallengeState()
  );
  const [activeChallenge, setActiveChallenge] = useState<ChallengeItem | null>(
    null
  );

  const publishedChallenges = useMemo(
    () => challenges.filter((c) => c.published === true),
    [challenges]
  );

  const levelInfo = computeGamerLevel(localState.totalXp);

  const completedCount = useMemo(
    () =>
      publishedChallenges.filter((c) => localState.completedIds.includes(c.id))
        .length,
    [publishedChallenges, localState.completedIds]
  );

  const overallProgressPct = useMemo(() => {
    if (publishedChallenges.length === 0) return 0;
    return Math.min(
      100,
      Math.round((completedCount / publishedChallenges.length) * 100)
    );
  }, [completedCount, publishedChallenges.length]);

  const dailyChallenge = useMemo(
    () => selectDailyChallenge(publishedChallenges),
    [publishedChallenges]
  );

  const weeklyChallenge = useMemo(
    () => selectWeeklyChallenge(publishedChallenges),
    [publishedChallenges]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return publishedChallenges
      .filter((c) => (gradeFilter === 0 ? true : c.grade === gradeFilter))
      .filter((c) =>
        categoryFilter === 'ALL' ? true : c.category === categoryFilter
      )
      .filter((c) =>
        difficultyFilter === 'ALL' ? true : c.difficulty === difficultyFilter
      )
      .filter((c) => {
        if (!q) return true;
        return (
          c.title.toLowerCase().includes(q) ||
          c.prompt.toLowerCase().includes(q) ||
          (c.shortDescription || '').toLowerCase().includes(q) ||
          c.badgeName.toLowerCase().includes(q)
        );
      });
  }, [
    publishedChallenges,
    gradeFilter,
    categoryFilter,
    difficultyFilter,
    searchQuery,
  ]);

  const handleCompleteChallenge = (ch: ChallengeItem) => {
    const alreadyCompleted = localState.completedIds.includes(ch.id);
    const next = recordLocalChallengeWin(ch.id, ch.xpReward, ch.badgeName);
    setLocalState(next);
    return {
      xpEarned: alreadyCompleted ? 0 : ch.xpReward,
      alreadyCompleted,
    };
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Gamer Level, Progress & Badges Header (Pink + Purple Color-Coded) */}
      <div className="arena-card rounded-3xl p-6 sm:p-8 space-y-6 bg-gradient-to-br from-pink-50/80 via-white to-violet-50/70">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <p className="text-xs font-bold text-[#EC4899]">
              Challenge Төв · Бүртгэлгүй тоглоомын түвшин
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#172033]">
              Кодчилол, Бүтээлч төсөл ба Логикийн Сорил Төв
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Анги, ангилал болон хүндрэлийн түвшингээ сонгоод сорилуудыг гүйцэтгэж
              XP цуглуулж, тусгай тэмдгүүдийг нээгээрэй.
            </p>
            <div className="flex items-start gap-2 rounded-xl bg-white/80 border border-pink-200/80 px-3.5 py-2 text-xs text-slate-600">
              <ShieldCheck className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
              <span>
                Бүртгэл шаардахгүй. Таны XP болон гүйцэтгэлийн ахиц зөвхөн одоогийн
                хөтөч болон төхөөрөмж дээр хадгалагдах тул өөр төхөөрөмж рүү
                автоматаар синк хийгдэхгүй.
              </span>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-pink-200 shadow-sm p-5 min-w-[290px] space-y-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#EC4899] to-[#7C3AED] text-white flex items-center justify-center shadow-sm">
                  <Trophy className="w-4 h-4" />
                </div>
                <div>
                  <span className="font-display font-bold text-[#172033] block leading-tight">
                    Түвшин {levelInfo.level}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500">
                    {levelInfo.rankTitle}
                  </span>
                </div>
              </div>
              <span className="font-mono tabular-nums text-sm text-[#EC4899] font-extrabold">
                {localState.totalXp} XP
              </span>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px] text-slate-500 font-mono">
                <span>Дараагийн түвшин</span>
                <span>{levelInfo.progressPercent}%</span>
              </div>
              <div className="h-2.5 rounded-full bg-pink-100 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#EC4899] to-[#7C3AED] rounded-full transition-all"
                  style={{ width: `${levelInfo.progressPercent}%` }}
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px] text-slate-500 font-mono">
                <span>Нийт сорилын ахиц</span>
                <span>
                  {completedCount}/{publishedChallenges.length} ({overallProgressPct}
                  %)
                </span>
              </div>
              <div className="h-2 rounded-full bg-emerald-100 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#10B981] to-teal-500 rounded-full transition-all"
                  style={{ width: `${overallProgressPct}%` }}
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-100">
              <span>Тэмдэг: {localState.badges.length}</span>
              {confirmReset ? (
                <span className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setLocalState(clearLocalChallengeState());
                      setConfirmReset(false);
                    }}
                    className="text-rose-600 font-bold hover:underline cursor-pointer"
                  >
                    Тэглэх (Тийм)
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="text-slate-500 hover:underline cursor-pointer"
                  >
                    Болих
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-1 text-slate-500 hover:text-rose-600 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Ахиц тэглэх
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Earned Badges Bar */}
        {localState.badges.length > 0 && (
          <div className="pt-4 border-t border-pink-200/60 flex flex-wrap items-center gap-2.5">
            <span className="text-xs font-semibold text-slate-600">
              Нээсэн ололтын тэмдгүүд:
            </span>
            {localState.badges.map((b) => (
              <span
                key={b}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white border border-amber-200 text-xs font-bold text-amber-800 shadow-sm"
              >
                <Award className="w-3.5 h-3.5 text-[#F59E0B]" />
                {b}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Daily Challenge & Weekly Featured Challenge */}
      {(dailyChallenge || weeklyChallenge) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {dailyChallenge && (
            <div className="arena-card rounded-2xl p-6 bg-gradient-to-br from-amber-50/80 via-white to-pink-50/60 border-amber-200/80 flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-gradient-to-r from-[#F59E0B] to-orange-500 text-white text-xs font-bold shadow-sm">
                    <Flame className="w-3.5 h-3.5" />
                    Өдрийн сорил
                  </span>
                  <span className="text-xs font-mono font-bold text-amber-700">
                    {dailyChallenge.grade}-р анги ·{' '}
                    {getChallengeEstimatedMinutes(dailyChallenge)} мин · +
                    {dailyChallenge.xpReward} XP
                  </span>
                </div>
                <h2 className="font-display text-lg font-extrabold text-[#172033]">
                  {dailyChallenge.title}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 line-clamp-2">
                  {getChallengeShortDescription(dailyChallenge)}
                </p>
              </div>
              <div className="flex items-center justify-between gap-3 pt-3 border-t border-amber-200/60">
                <span className="text-xs font-semibold text-slate-600">
                  {getChallengeCategoryMeta(dailyChallenge.category).label} ·{' '}
                  {dailyChallenge.badgeName}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveChallenge(dailyChallenge)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#F59E0B] to-orange-500 text-white text-xs font-bold shadow-sm hover:brightness-105 cursor-pointer"
                >
                  {localState.completedIds.includes(dailyChallenge.id) ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Дахин үзэх
                    </>
                  ) : (
                    'Сорил эхлүүлэх'
                  )}
                </button>
              </div>
            </div>
          )}

          {weeklyChallenge && (
            <div className="arena-card rounded-2xl p-6 bg-gradient-to-br from-violet-50/80 via-white to-cyan-50/70 border-violet-200/80 flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-gradient-to-r from-[#7C3AED] to-[#06B6D4] text-white text-xs font-bold shadow-sm">
                    <Calendar className="w-3.5 h-3.5" />
                    Долоо хоногийн онцлох сорил
                  </span>
                  <span className="text-xs font-mono font-bold text-[#7C3AED]">
                    {weeklyChallenge.grade}-р анги ·{' '}
                    {getChallengeEstimatedMinutes(weeklyChallenge)} мин · +
                    {weeklyChallenge.xpReward} XP
                  </span>
                </div>
                <h2 className="font-display text-lg font-extrabold text-[#172033]">
                  {weeklyChallenge.title}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 line-clamp-2">
                  {getChallengeShortDescription(weeklyChallenge)}
                </p>
              </div>
              <div className="flex items-center justify-between gap-3 pt-3 border-t border-violet-200/60">
                <span className="text-xs font-semibold text-slate-600">
                  {getChallengeCategoryMeta(weeklyChallenge.category).label} ·{' '}
                  {weeklyChallenge.badgeName}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveChallenge(weeklyChallenge)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl btn-gradient-primary text-xs font-bold cursor-pointer"
                >
                  {localState.completedIds.includes(weeklyChallenge.id) ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Дахин үзэх
                    </>
                  ) : (
                    'Сорил эхлүүлэх'
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 8 Category Selector Chips + Grade / Difficulty / Search Filters */}
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2 p-2 rounded-2xl bg-white border border-slate-200 shadow-sm">
          <button
            type="button"
            onClick={() => setCategoryFilter('ALL')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-all ${
              categoryFilter === 'ALL'
                ? 'bg-gradient-to-r from-[#EC4899] to-[#7C3AED] text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-50 hover:text-[#172033]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Бүх ангилал ({publishedChallenges.length})
          </button>

          {CHALLENGE_CATEGORY_LIST.map((cat) => {
            const count = publishedChallenges.filter(
              (c) => c.category === cat.id
            ).length;
            const active = categoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-all ${
                  active
                    ? 'bg-gradient-to-r from-[#EC4899] to-[#7C3AED] text-white shadow-sm'
                    : 'text-slate-700 hover:bg-slate-50 border border-slate-200/70'
                }`}
              >
                {!active && CATEGORY_ICONS[cat.id]}
                <span>{cat.label}</span>
                <span
                  className={`font-mono text-[11px] ${
                    active ? 'text-white/90' : 'text-slate-400'
                  }`}
                >
                  ({count})
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select
            value={gradeFilter}
            onChange={(e) => setGradeFilter(Number(e.target.value))}
            aria-label="Анги сонгох"
            className="rounded-xl bg-white border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-[#172033] shadow-sm focus:outline-none focus:border-[#EC4899]"
          >
            <option value={0}>Бүх анги (4–9)</option>
            {[4, 5, 6, 7, 8, 9].map((g) => (
              <option key={g} value={g}>
                {g}-р анги
              </option>
            ))}
          </select>

          <select
            value={difficultyFilter}
            onChange={(e) => setDifficultyFilter(e.target.value)}
            aria-label="Хүндрэл сонгох"
            className="rounded-xl bg-white border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-[#172033] shadow-sm focus:outline-none focus:border-[#EC4899]"
          >
            <option value="ALL">Бүх хүндрэл</option>
            {(['Анхан', 'Дунд', 'Ахисан'] as DifficultyLevel[]).map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Гарчиг эсвэл тэмдгээр хайх..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-[#172033] placeholder:text-slate-400 shadow-sm focus:outline-none focus:border-[#EC4899]"
            />
          </div>
        </div>
      </div>

      {/* Challenges Grid */}
      {loading ? (
        <div className="arena-card rounded-2xl p-10 text-center text-sm text-slate-500">
          Даалгавруудыг ачаалж байна...
        </div>
      ) : filtered.length === 0 ? (
        <div className="arena-card rounded-2xl p-10 text-center space-y-3">
          <p className="text-sm text-slate-600 font-medium">
            Сонгосон анги, ангилал болон шүүлтүүрт тохирох Challenge даалгавар одоогоор алга байна.
          </p>
          <button
            type="button"
            onClick={() => {
              setGradeFilter(0);
              setCategoryFilter('ALL');
              setDifficultyFilter('ALL');
              setSearchQuery('');
            }}
            className="px-4 py-2 rounded-xl border border-pink-200 bg-pink-50 text-xs font-bold text-[#EC4899] cursor-pointer"
          >
            Бүх сорилыг харах
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((ch) => {
            const catMeta = getChallengeCategoryMeta(ch.category);
            const format = getChallengeFormat(ch);
            const formatMeta = CHALLENGE_FORMAT_LABELS[format];
            const diffMeta = DIFFICULTY_BADGE_META[ch.difficulty];
            const estimatedMinutes = getChallengeEstimatedMinutes(ch);
            const isSolved = localState.completedIds.includes(ch.id);

            return (
              <article
                key={ch.id}
                className="arena-card rounded-2xl p-6 flex flex-col justify-between space-y-5 bg-gradient-to-b from-pink-50/30 via-white to-white"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg border font-bold ${catMeta.chipClass}`}
                    >
                      {CATEGORY_ICONS[ch.category]}
                      {catMeta.label}
                    </span>
                    <span className="font-mono font-bold text-slate-700">
                      {ch.grade}-р анги
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span
                      className={`px-2 py-0.5 rounded-md border font-semibold ${diffMeta.badgeClass}`}
                    >
                      {ch.difficulty}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md border font-semibold ${formatMeta.badgeClass}`}
                    >
                      {formatMeta.label}
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-500 font-mono font-semibold">
                      <Clock className="w-3 h-3" />
                      {estimatedMinutes} мин
                    </span>
                  </div>

                  <h2 className="font-display text-lg font-bold text-[#172033]">
                    {ch.title}
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed line-clamp-3">
                    {getChallengeShortDescription(ch)}
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                  <div className="text-xs font-mono tabular-nums">
                    <span className="text-[#EC4899] font-bold">
                      +{ch.xpReward} XP
                    </span>
                    <span className="text-slate-500"> · {ch.badgeName}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveChallenge(ch)}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 ${
                      isSolved
                        ? 'bg-emerald-50 border border-emerald-300 text-emerald-700 hover:bg-emerald-100'
                        : 'btn-gradient-challenge'
                    }`}
                  >
                    {isSolved ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Дахин үзэх
                      </>
                    ) : (
                      'Сорил эхлүүлэх'
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {activeChallenge && (
        <ChallengeRunnerModal
          challenge={activeChallenge}
          allChallenges={publishedChallenges}
          completedIds={localState.completedIds}
          onSelectChallenge={(next) => setActiveChallenge(next)}
          onComplete={handleCompleteChallenge}
          onClose={() => setActiveChallenge(null)}
        />
      )}
    </div>
  );
};
