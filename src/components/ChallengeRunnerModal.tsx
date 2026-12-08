import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  HelpCircle,
  ListChecks,
  ShieldAlert,
  Sparkles,
  Target,
  Video,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { extractYouTubeEmbedUrl, sanitizeUrl } from '../lib/firebase';
import { ChallengeItem } from '../types/lms';
import {
  CHALLENGE_FORMAT_LABELS,
  DIFFICULTY_BADGE_META,
  evaluateInteractiveChallenge,
  getChallengeCategoryMeta,
  getChallengeEstimatedMinutes,
  getChallengeFormat,
  suggestNextChallenge,
} from '../utils/challengeHelpers';

interface ChallengeRunnerModalProps {
  challenge: ChallengeItem;
  allChallenges?: ChallengeItem[];
  completedIds?: string[];
  onSelectChallenge?: (ch: ChallengeItem) => void;
  onComplete?: (ch: ChallengeItem) => {
    xpEarned: number;
    alreadyCompleted: boolean;
  };
  onClose: () => void;
  previewMode?: boolean;
}

export const ChallengeRunnerModal: React.FC<ChallengeRunnerModalProps> = ({
  challenge,
  allChallenges = [],
  completedIds = [],
  onSelectChallenge,
  onComplete,
  onClose,
  previewMode = false,
}) => {
  const [userAnswer, setUserAnswer] = useState('');
  const [revealedHints, setRevealedHints] = useState(0);
  const [checkedSteps, setCheckedSteps] = useState<number[]>([]);
  const [selfConfirmed, setSelfConfirmed] = useState(false);
  const [externalOpened, setExternalOpened] = useState(false);
  const [imgBroken, setImgBroken] = useState(false);
  const [resultStatus, setResultStatus] = useState<'idle' | 'wrong' | 'completed'>(
    'idle'
  );
  const [earnedXpNotice, setEarnedXpNotice] = useState<{
    xpEarned: number;
    alreadyCompleted: boolean;
  } | null>(null);

  useEffect(() => {
    setUserAnswer('');
    setRevealedHints(0);
    setCheckedSteps([]);
    setSelfConfirmed(false);
    setExternalOpened(false);
    setImgBroken(false);
    setResultStatus('idle');
    setEarnedXpNotice(null);
  }, [challenge.id]);

  const format = getChallengeFormat(challenge);
  const catMeta = getChallengeCategoryMeta(challenge.category);
  const formatMeta = CHALLENGE_FORMAT_LABELS[format];
  const diffMeta = DIFFICULTY_BADGE_META[challenge.difficulty];
  const estimatedMins = getChallengeEstimatedMinutes(challenge);

  const safeImage = sanitizeUrl(challenge.imageUrl);
  const youtubeEmbed = extractYouTubeEmbedUrl(challenge.videoUrl);
  const safeVideoLink = sanitizeUrl(challenge.videoUrl);
  const safeExternalUrl = sanitizeUrl(challenge.externalUrl);
  const safeResourceUrl = sanitizeUrl(challenge.resourceUrl);

  const isAlreadyDone = completedIds.includes(challenge.id);
  const steps = challenge.steps || [];

  const nextSuggestion = useMemo(
    () => suggestNextChallenge(challenge, allChallenges, completedIds),
    [challenge, allChallenges, completedIds]
  );

  const finalizeCompletion = () => {
    if (previewMode) {
      setEarnedXpNotice({ xpEarned: challenge.xpReward, alreadyCompleted: false });
      setResultStatus('completed');
      return;
    }
    const outcome = onComplete
      ? onComplete(challenge)
      : { xpEarned: challenge.xpReward, alreadyCompleted: isAlreadyDone };
    setEarnedXpNotice(outcome);
    setResultStatus('completed');
  };

  const handleInteractiveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (evaluateInteractiveChallenge(challenge, userAnswer)) {
      finalizeCompletion();
    } else {
      setResultStatus('wrong');
    }
  };

  const handleSelfCheckSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selfConfirmed) return;
    finalizeCompletion();
  };

  const toggleStep = (idx: number) => {
    setCheckedSteps((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto bg-white border border-slate-200 shadow-2xl rounded-3xl p-6 sm:p-8 space-y-6 text-[#172033]">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="px-2.5 py-0.5 rounded-lg bg-pink-50 border border-pink-200 font-bold text-[#EC4899]">
                {challenge.grade}-р анги
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-lg border font-bold ${catMeta.chipClass}`}
              >
                {catMeta.label}
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-lg border font-semibold ${formatMeta.badgeClass}`}
              >
                {formatMeta.label}
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-lg border font-semibold ${diffMeta.badgeClass}`}
              >
                {challenge.difficulty}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-600 font-mono font-semibold">
                <Clock className="w-3 h-3" />
                {estimatedMins} мин
              </span>
              <span className="font-mono font-extrabold text-[#EC4899]">
                +{challenge.xpReward} XP
              </span>
            </div>

            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#172033]">
              {challenge.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-[#172033] hover:bg-slate-50 cursor-pointer shrink-0"
            aria-label="Хаах"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {previewMode && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2 text-xs font-semibold text-amber-800">
            Урьдчилан харах горим: Энд гүйцэтгэсэн үйлдэл сурагчийн хөтөчид хадгалагдахгүй.
          </div>
        )}

        {/* Media (Image & Video) */}
        {safeImage && !imgBroken && (
          <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 aspect-[16/9] max-h-72 w-full">
            <img
              src={safeImage}
              alt={challenge.title}
              referrerPolicy="no-referrer"
              onError={() => setImgBroken(true)}
              className="w-full h-full object-cover"
            />
          </div>
        )}

        {youtubeEmbed ? (
          <div className="rounded-2xl overflow-hidden border border-slate-200 bg-black aspect-video w-full">
            <iframe
              src={youtubeEmbed}
              title={challenge.title}
              className="w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        ) : (
          safeVideoLink && (
            <a
              href={safeVideoLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 text-xs sm:text-sm font-semibold hover:bg-blue-100"
            >
              <Video className="w-4 h-4" />
              Заавар видео үзэх
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )
        )}

        {/* Objectives */}
        {challenge.objectives && challenge.objectives.length > 0 && (
          <div className="rounded-2xl bg-violet-50/70 border border-violet-200 p-4 space-y-2">
            <p className="text-xs font-bold text-[#7C3AED] flex items-center gap-1.5">
              <Target className="w-4 h-4" />
              Суралцах зорилтууд
            </p>
            <ul className="space-y-1 text-xs sm:text-sm text-[#172033] list-disc pl-5">
              {challenge.objectives.map((obj, idx) => (
                <li key={idx}>{obj}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Main Prompt & Detailed Instructions */}
        <div className="space-y-3">
          <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200 p-4 sm:p-5 space-y-3">
            <p className="text-sm sm:text-base text-[#172033] leading-relaxed whitespace-pre-wrap font-medium">
              {challenge.prompt}
            </p>
            {challenge.instructions && (
              <div className="pt-3 border-t border-slate-200">
                <p className="text-xs font-bold text-slate-600 mb-1.5">
                  Дэлгэрэнгүй заавар
                </p>
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                  {challenge.instructions}
                </p>
              </div>
            )}
          </div>

          {challenge.starterCode && (
            <pre className="rounded-2xl bg-slate-900 border border-slate-800 p-4 font-mono text-xs sm:text-sm text-cyan-200 overflow-x-auto">
              {challenge.starterCode}
            </pre>
          )}
        </div>

        {/* Step-by-step Tasks */}
        {steps.length > 0 && (
          <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs sm:text-sm font-bold text-[#172033] flex items-center gap-2">
                <ListChecks className="w-4 h-4 text-[#EC4899]" />
                Алхам алхмаар хийх даалгавар ({steps.length})
              </p>
              {format !== 'interactive' && (
                <span className="font-mono text-xs font-bold text-emerald-700">
                  {checkedSteps.length}/{steps.length} шалгасан
                </span>
              )}
            </div>
            <div className="space-y-2">
              {steps.map((step, idx) => {
                const isChecked = checkedSteps.includes(idx);
                if (format === 'interactive') {
                  return (
                    <div
                      key={idx}
                      className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700"
                    >
                      <span className="w-5 h-5 rounded-md bg-pink-50 border border-pink-200 text-[#EC4899] font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                        {idx + 1}
                      </span>
                      <span>{step}</span>
                    </div>
                  );
                }
                return (
                  <label
                    key={idx}
                    className={`flex items-start gap-3 rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm cursor-pointer transition-colors ${
                      isChecked
                        ? 'bg-emerald-50 border-emerald-300 text-[#172033]'
                        : 'bg-[#F8FAFC] border-slate-200 text-slate-700 hover:border-emerald-300'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleStep(idx)}
                      className="mt-0.5 accent-[#10B981]"
                    />
                    <span className={isChecked ? 'line-through opacity-80' : ''}>
                      {idx + 1}. {step}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {/* Expected Result + Downloadable Resource */}
        {(challenge.expectedResult || safeResourceUrl) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {challenge.expectedResult && (
              <div className="rounded-2xl bg-emerald-50/60 border border-emerald-200 p-4 space-y-1">
                <p className="text-xs font-bold text-emerald-800">
                  Хүлээгдэж буй үр дүн
                </p>
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                  {challenge.expectedResult}
                </p>
              </div>
            )}

            {safeResourceUrl && (
              <div className="rounded-2xl bg-cyan-50/60 border border-cyan-200 p-4 flex flex-col justify-between gap-2">
                <p className="text-xs font-bold text-cyan-800">
                  Нэмэлт татах материал
                </p>
                <a
                  href={safeResourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#06B6D4] to-blue-600 text-white text-xs font-semibold hover:brightness-105"
                >
                  <Download className="w-3.5 h-3.5" />
                  {challenge.resourceLabel || 'Материал татах / нээх'}
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}
          </div>
        )}

        {/* Hints */}
        {challenge.hints.length > 0 && (
          <div className="space-y-2">
            {revealedHints > 0 && (
              <div className="space-y-1.5">
                {challenge.hints.slice(0, revealedHints).map((h, i) => (
                  <div
                    key={i}
                    className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2 text-xs text-amber-800 font-medium"
                  >
                    Зөвлөмж {i + 1}: {h}
                  </div>
                ))}
              </div>
            )}
            {revealedHints < challenge.hints.length && (
              <button
                type="button"
                onClick={() => setRevealedHints((n) => n + 1)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600 hover:text-amber-700 cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                Зөвлөмж харах ({revealedHints}/{challenge.hints.length})
              </button>
            )}
          </div>
        )}

        {/* Format-Specific Execution Area */}
        {resultStatus !== 'completed' && (
          <>
            {format === 'interactive' && (
              <form onSubmit={handleInteractiveSubmit} className="space-y-4">
                {challenge.answerType === 'choice' &&
                challenge.options &&
                challenge.options.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {challenge.options.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          setUserAnswer(opt);
                          if (resultStatus === 'wrong') setResultStatus('idle');
                        }}
                        className={`text-left px-4 py-3 rounded-xl border text-sm transition-all cursor-pointer ${
                          userAnswer === opt
                            ? 'bg-pink-50 border-[#EC4899] text-[#172033] font-bold shadow-sm'
                            : 'bg-[#F8FAFC] border-slate-200 text-slate-700 hover:border-pink-300'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                ) : (
                  <input
                    required
                    type="text"
                    value={userAnswer}
                    onChange={(e) => {
                      setUserAnswer(e.target.value);
                      if (resultStatus === 'wrong') setResultStatus('idle');
                    }}
                    placeholder="Хариултаа бичнэ үү..."
                    className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-4 py-3 text-sm text-[#172033] placeholder:text-slate-400 focus:outline-none focus:border-[#EC4899]"
                  />
                )}

                <button
                  type="submit"
                  disabled={!userAnswer.trim()}
                  className="w-full px-5 py-3 rounded-xl btn-gradient-challenge font-semibold text-sm disabled:opacity-40 cursor-pointer"
                >
                  Хариулт шалгах
                </button>
              </form>
            )}

            {format === 'external' && (
              <form
                onSubmit={handleSelfCheckSubmit}
                className="rounded-2xl bg-cyan-50/50 border border-cyan-200 p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-[#172033]">
                      Гадаад платформ дээр дасгал хийх
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {challenge.externalPlatform || 'Гадаад дасгал'}-ийн цонхыг
                      шинээр нээж даалгавраа гүйцэтгэнэ үү.
                    </p>
                  </div>
                  {safeExternalUrl ? (
                    <a
                      href={safeExternalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setExternalOpened(true)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#06B6D4] to-blue-600 text-white text-xs sm:text-sm font-bold shadow-sm hover:brightness-105"
                    >
                      {challenge.externalPlatform || 'Гадаад дасгал'} нээх
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  ) : (
                    <span className="text-xs font-semibold text-amber-700">
                      Гадаад холбоос оруулаагүй байна
                    </span>
                  )}
                </div>

                <div className="rounded-xl bg-white border border-amber-200 px-3.5 py-2.5 flex items-start gap-2 text-xs text-amber-900">
                  <ShieldAlert className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
                  <span>
                    Анхаар: Гадаад платформ дээрх гүйцэтгэлийг систем автоматаар
                    баталгаажуулах боломжгүй. Та дасгалаа бүрэн хийж дуусаад
                    буцаж ирж өөрөө тэмдэглэнэ үү.
                  </span>
                </div>

                <label className="flex items-start gap-2.5 text-xs sm:text-sm font-semibold text-[#172033] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selfConfirmed}
                    onChange={(e) => setSelfConfirmed(e.target.checked)}
                    className="mt-0.5 accent-[#10B981]"
                  />
                  <span>
                    Би {challenge.externalPlatform || 'гадаад платформ'} дээрх
                    дасгалыг өөрөө хийж дуусгасан гэдгээ баталгаажуулж байна.
                    {externalOpened && ' (Холбоос нээгдсэн ✓)'}
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={!selfConfirmed}
                  className="w-full px-5 py-3 rounded-xl bg-gradient-to-r from-[#10B981] to-teal-600 text-white font-bold text-sm disabled:opacity-40 cursor-pointer"
                >
                  Даалгавар дуусгаснаар тэмдэглэх
                </button>
              </form>
            )}

            {format === 'practical' && (
              <form
                onSubmit={handleSelfCheckSubmit}
                className="rounded-2xl bg-emerald-50/50 border border-emerald-200 p-5 space-y-4"
              >
                <p className="text-sm font-bold text-[#172033]">
                  Практик гүйцэтгэлийн өөрийн шалгалт
                </p>
                <label className="flex items-start gap-2.5 text-xs sm:text-sm font-semibold text-[#172033] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selfConfirmed}
                    onChange={(e) => setSelfConfirmed(e.target.checked)}
                    className="mt-0.5 accent-[#10B981]"
                  />
                  <span>
                    Би алхмууд болон хүлээгдэж буй үр дүнг шалгаж даалгавраа
                    амжилттай гүйцэтгэсэн.
                  </span>
                </label>
                <button
                  type="submit"
                  disabled={!selfConfirmed}
                  className="w-full px-5 py-3 rounded-xl bg-gradient-to-r from-[#10B981] to-teal-600 text-white font-bold text-sm disabled:opacity-40 cursor-pointer"
                >
                  Гүйцэтгэснээр тэмдэглэх
                </button>
              </form>
            )}
          </>
        )}

        {resultStatus === 'wrong' && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-700 font-medium">
            Хариулт таарсангүй. Зөвлөмжийг хараад дахин оролдоод үзээрэй!
          </div>
        )}

        {/* Completion Animation & Result Card */}
        <AnimatePresence>
          {resultStatus === 'completed' && (
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 260, damping: 20 }}
              className="rounded-2xl bg-gradient-to-br from-emerald-50 via-white to-pink-50 border border-emerald-200 p-5 sm:p-6 space-y-4 shadow-md"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <motion.div
                    initial={{ rotate: -18, scale: 0.7 }}
                    animate={{ rotate: 0, scale: 1 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 14 }}
                    className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#10B981] to-teal-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-emerald-500/25"
                  >
                    <Sparkles className="w-5 h-5" />
                  </motion.div>
                  <div>
                    <p className="text-xs font-bold text-[#10B981]">
                      Төлөв: Амжилттай дуусгалаа
                    </p>
                    <h3 className="font-display text-lg font-extrabold text-[#172033]">
                      {earnedXpNotice?.alreadyCompleted
                        ? 'Та энэ сорилыг өмнө нь давсан байна'
                        : `+${earnedXpNotice?.xpEarned ?? challenge.xpReward} XP авлаа!`}
                    </h3>
                  </div>
                </div>

                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-800 shrink-0">
                  <Award className="w-4 h-4 text-[#F59E0B]" />
                  Тэмдэг: {challenge.badgeName}
                </span>
              </div>

              {format === 'interactive' && (
                <div className="rounded-xl bg-white border border-emerald-200 px-4 py-2.5 text-xs sm:text-sm font-semibold text-emerald-800 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
                  <span>Зөв хариулт: {challenge.correctAnswer}</span>
                </div>
              )}

              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                <strong>Тайлбар:</strong> {challenge.explanation}
              </p>

              {/* Suggested Next Challenge */}
              {nextSuggestion && onSelectChallenge && (
                <div className="pt-3 border-t border-emerald-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold text-[#EC4899]">
                      Дараагийн санал болгож буй сорил
                    </p>
                    <p className="text-sm font-bold text-[#172033]">
                      {nextSuggestion.title} ({nextSuggestion.grade}-р анги · +
                      {nextSuggestion.xpReward} XP)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectChallenge(nextSuggestion)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl btn-gradient-challenge text-xs font-bold cursor-pointer shrink-0"
                  >
                    <span>Дараагийн сорил</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
