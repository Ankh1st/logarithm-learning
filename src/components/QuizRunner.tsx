import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Eye,
  Printer,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import { Quiz } from '../types/lms';
import { saveLocalQuizResult } from '../utils/localProgress';
import {
  AnswerValue,
  DIFFICULTY_ENGLISH,
  evaluateQuestion,
  formatCorrectAnswer,
  formatStudentAnswer,
  getQuizTimeLimitMinutes,
  getQuizTotalPoints,
  gradeQuiz,
  isQuestionAnswered,
  QUESTION_TYPE_LABEL,
  TIER_META,
} from '../utils/quizGrading';

interface QuizRunnerProps {
  quiz: Quiz;
  onClose: () => void;
}

type QuizPhase = 'intro' | 'taking' | 'review' | 'result';

export const QuizRunner: React.FC<QuizRunnerProps> = ({ quiz, onClose }) => {
  const questions = quiz.questions;
  const total = questions.length;
  const timeLimitMinutes = getQuizTimeLimitMinutes(quiz);
  const hasTimeLimit = timeLimitMinutes > 0;
  const timeLimitSec = hasTimeLimit ? timeLimitMinutes * 60 : 0;
  const passingPercent =
    typeof quiz.passingScorePercent === 'number' ? quiz.passingScorePercent : 70;
  const totalPoints = useMemo(() => getQuizTotalPoints(questions), [questions]);

  const [phase, setPhase] = useState<QuizPhase>('intro');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, AnswerValue>>({});
  const [secondsLeft, setSecondsLeft] = useState(timeLimitSec);
  const [timeExpired, setTimeExpired] = useState(false);

  const submittedOnceRef = useRef(false);

  const evaluation = useMemo(() => gradeQuiz(quiz, answers), [quiz, answers]);

  const answeredCount = useMemo(
    () =>
      questions.reduce(
        (count, q, idx) => (isQuestionAnswered(q, answers[idx]) ? count + 1 : count),
        0
      ),
    [questions, answers]
  );

  const submitQuiz = useCallback(
    (expired = false) => {
      if (submittedOnceRef.current) return;
      submittedOnceRef.current = true;
      setTimeExpired(expired);
      setPhase('result');
      saveLocalQuizResult({
        quizId: quiz.id,
        quizTitle: quiz.title,
        grade: quiz.grade,
        score: evaluation.earnedPoints,
        total: evaluation.totalPoints,
        percent: evaluation.percent,
        tier: evaluation.tier,
        passed: evaluation.passed,
        completedAt: new Date().toISOString(),
      });
    },
    [quiz.id, quiz.title, quiz.grade, evaluation]
  );

  useEffect(() => {
    if (!hasTimeLimit) return;
    if (phase !== 'taking' && phase !== 'review') return;

    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(id);
  }, [hasTimeLimit, phase]);

  useEffect(() => {
    if (
      hasTimeLimit &&
      secondsLeft === 0 &&
      (phase === 'taking' || phase === 'review')
    ) {
      submitQuiz(true);
    }
  }, [hasTimeLimit, secondsLeft, phase, submitQuiz]);

  const handleStart = () => {
    submittedOnceRef.current = false;
    setAnswers({});
    setCurrentIndex(0);
    setSecondsLeft(timeLimitSec);
    setTimeExpired(false);
    setPhase('taking');
  };

  const handleRetry = () => {
    submittedOnceRef.current = false;
    setAnswers({});
    setCurrentIndex(0);
    setSecondsLeft(timeLimitSec);
    setTimeExpired(false);
    setPhase('taking');
  };

  const toggleMultiOption = (optIdx: number) => {
    const current = Array.isArray(answers[currentIndex])
      ? (answers[currentIndex] as number[])
      : [];
    const next = current.includes(optIdx)
      ? current.filter((i) => i !== optIdx)
      : [...current, optIdx];
    setAnswers((prev) => ({ ...prev, [currentIndex]: next }));
  };

  const activeQ = questions[currentIndex];
  const activeType = activeQ?.type || 'multiple_choice';
  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const tierInfo = TIER_META[evaluation.tier] || TIER_META['Сайн'];
  const difficultyLabel = quiz.difficulty || 'Дунд';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto bg-white border border-slate-200 shadow-2xl rounded-3xl p-6 sm:p-8 space-y-6 text-[#172033] print-only-container">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-amber-700">
              <span>{quiz.grade}-р анги</span>
              {quiz.subject && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#7C3AED]">{quiz.subject}</span>
                </>
              )}
              {quiz.topic && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{quiz.topic}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>
                {difficultyLabel} ({DIFFICULTY_ENGLISH[difficultyLabel]})
              </span>
              <span aria-hidden="true">·</span>
              <span>Тэнцэх босго: {passingPercent}%</span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#172033]">
              {quiz.title}
            </h2>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 no-print">
            {(phase === 'taking' || phase === 'review') && (
              hasTimeLimit ? (
                <div
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-mono tabular-nums text-xs font-bold ${
                    secondsLeft < 60
                      ? 'bg-rose-50 border-rose-200 text-rose-700 animate-pulse'
                      : 'bg-amber-50 border-amber-200 text-amber-800'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>
                    {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
                  </span>
                </div>
              ) : (
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border bg-slate-50 border-slate-200 text-slate-600 text-xs font-semibold">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  <span>Хугацаагүй</span>
                </div>
              )
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-[#172033] hover:bg-slate-50 cursor-pointer"
              aria-label="Хаах"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Empty Quiz Safety Guard */}
        {total === 0 ? (
          <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200 p-8 text-center space-y-4">
            <p className="text-sm text-slate-600">
              Энэ сорилд одоогоор асуулт нэмэгдээгүй байна.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#172033] cursor-pointer"
            >
              Хаах
            </button>
          </div>
        ) : phase === 'intro' ? (
          /* PHASE 1: INTRO / INSTRUCTIONS SCREEN */
          <div className="space-y-6">
            {quiz.description && (
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                {quiz.description}
              </p>
            )}

            {/* Key Quiz Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-2xl bg-amber-50/70 border border-amber-200 p-4">
                <p className="text-[11px] font-bold text-amber-700">Нийт асуулт</p>
                <p className="font-mono tabular-nums text-lg font-extrabold text-[#172033] mt-1">
                  {total} асуулт
                </p>
              </div>
              <div className="rounded-2xl bg-violet-50/70 border border-violet-200 p-4">
                <p className="text-[11px] font-bold text-[#7C3AED]">Нийт оноо</p>
                <p className="font-mono tabular-nums text-lg font-extrabold text-[#172033] mt-1">
                  {totalPoints} оноо
                </p>
              </div>
              <div className="rounded-2xl bg-cyan-50/70 border border-cyan-200 p-4">
                <p className="text-[11px] font-bold text-cyan-700">Хугацаа</p>
                <p className="font-mono tabular-nums text-lg font-extrabold text-[#172033] mt-1">
                  {hasTimeLimit ? `${timeLimitMinutes} мин` : 'Хугацаагүй'}
                </p>
              </div>
              <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-4">
                <p className="text-[11px] font-bold text-[#10B981]">Тэнцэх босго</p>
                <p className="font-mono tabular-nums text-lg font-extrabold text-[#172033] mt-1">
                  {passingPercent}%
                </p>
              </div>
            </div>

            {/* Instructions */}
            <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200 p-5 space-y-3">
              <h3 className="text-sm font-bold text-[#172033] flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-[#F59E0B]" />
                Сорил өгөх заавар
              </h3>
              <ul className="space-y-2 text-xs sm:text-sm text-slate-600 list-disc pl-5">
                <li>
                  Асуултуудын хооронд чөлөөтэй шилжиж, хариултаа хүссэн үедээ
                  өөрчлөх боломжтой.
                </li>
                <li>
                  {hasTimeLimit
                    ? `Энэхүү сорил ${timeLimitMinutes} минутын хугацаатай бөгөөд эхлүүлэх товч дарснаас хойш тоологдоно.`
                    : 'Энэхүү сорил хугацааны хязгааргүй тул тайван бодож хариулаарай.'}
                </li>
                <li>
                  Сорилыг илгээхийн өмнө бүх хариултаа нэгтгэн хянах хэсэг гарч
                  ирнэ.
                </li>
                <li>
                  Илгээсний дараа зөв хариулт, таны хариулт, тайлбар болон сэдвийн
                  зөвлөмжийг шууд харуулна.
                </li>
              </ul>
            </div>

            {/* Achievement Scale Legend */}
            <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2.5">
              <p className="text-xs font-bold text-slate-700">Үнэлгээний түвшин:</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                {(
                  [
                    'Маш сайн',
                    'Тун сайн',
                    'Сайн',
                    'Давтлага шаардлагатай',
                  ] as const
                ).map((tierKey) => {
                  const meta = TIER_META[tierKey];
                  return (
                    <div
                      key={tierKey}
                      className={`rounded-xl border px-3 py-2 ${meta.badgeClass}`}
                    >
                      <p className="font-mono font-bold text-[11px]">
                        {meta.rangeLabel}
                      </p>
                      <p className="font-bold">{tierKey}</p>
                      <p className="text-[11px] opacity-80">{meta.english}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-500">
              <ShieldCheck className="w-4 h-4 text-[#10B981] shrink-0" />
              <span>
                Нууцлал: Нэр болон хувийн мэдээлэл шаардахгүй, үр дүн сервер рүү
                илгээгдэхгүй.
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Буцах
              </button>
              <button
                type="button"
                onClick={handleStart}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#F59E0B] to-orange-500 text-white font-bold text-sm shadow-md shadow-amber-500/25 hover:brightness-105 cursor-pointer"
              >
                <span>Сорил эхлүүлэх</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : phase === 'taking' && activeQ ? (
          /* PHASE 2: TAKING QUIZ */
          <div className="space-y-6">
            {/* Progress & Question Number Navigator */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 font-mono tabular-nums">
                <span>
                  Асуулт {currentIndex + 1} / {total} ·{' '}
                  <strong className="text-[#172033]">
                    {QUESTION_TYPE_LABEL[activeType]}
                  </strong>{' '}
                  · {Math.max(1, activeQ.points || 1)} оноо
                  {activeQ.topic ? ` · ${activeQ.topic}` : ''}
                </span>
                <span className="font-bold text-amber-700">
                  Хариулсан: {answeredCount}/{total} · +{quiz.xpReward} XP
                </span>
              </div>

              <div className="h-2 rounded-full bg-amber-100 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#F59E0B] to-orange-500 rounded-full transition-all"
                  style={{ width: `${((currentIndex + 1) / total) * 100}%` }}
                />
              </div>

              {/* Clickable Question Grid */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {questions.map((qItem, idx) => {
                  const isCurrent = idx === currentIndex;
                  const answered = isQuestionAnswered(qItem, answers[idx]);
                  return (
                    <button
                      key={qItem.id || idx}
                      type="button"
                      onClick={() => setCurrentIndex(idx)}
                      className={`w-8 h-8 rounded-lg text-xs font-mono font-bold border transition-all cursor-pointer ${
                        isCurrent
                          ? 'bg-gradient-to-r from-[#F59E0B] to-orange-500 border-[#F59E0B] text-white shadow-sm'
                          : answered
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-700 hover:bg-emerald-100'
                            : 'bg-white border-slate-200 text-slate-600 hover:border-amber-300'
                      }`}
                      title={`Асуулт ${idx + 1}`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Question Body */}
            <div className="space-y-4">
              <h3 className="text-base sm:text-lg font-bold text-[#172033] leading-relaxed">
                {currentIndex + 1}. {activeQ.prompt}
              </h3>

              {(activeType === 'multiple_choice' || activeType === 'true_false') && (
                <div className="space-y-2.5">
                  {activeQ.options.map((opt, optIdx) => {
                    const isSelected = answers[currentIndex] === optIdx;
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() =>
                          setAnswers((prev) => ({ ...prev, [currentIndex]: optIdx }))
                        }
                        className={`w-full text-left px-4 py-3.5 rounded-xl border text-sm transition-all cursor-pointer flex items-center gap-3 ${
                          isSelected
                            ? 'bg-amber-50 border-[#F59E0B] text-[#172033] font-semibold shadow-sm'
                            : 'bg-[#F8FAFC] border-slate-200 text-slate-700 hover:border-amber-300'
                        }`}
                      >
                        <span
                          className={`font-mono text-xs w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 font-bold ${
                            isSelected
                              ? 'bg-[#F59E0B] border-[#F59E0B] text-white'
                              : 'bg-white border-slate-300 text-slate-500'
                          }`}
                        >
                          {String.fromCharCode(65 + optIdx)}
                        </span>
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {activeType === 'multiple_select' && (
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-[#7C3AED]">
                    Зөв гэж үзсэн бүх хувилбарыг чагтална уу:
                  </p>
                  {activeQ.options.map((opt, optIdx) => {
                    const selectedList = Array.isArray(answers[currentIndex])
                      ? (answers[currentIndex] as number[])
                      : [];
                    const isChecked = selectedList.includes(optIdx);
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() => toggleMultiOption(optIdx)}
                        className={`w-full text-left px-4 py-3.5 rounded-xl border text-sm transition-all cursor-pointer flex items-center gap-3 ${
                          isChecked
                            ? 'bg-violet-50 border-[#7C3AED] text-[#172033] font-semibold'
                            : 'bg-[#F8FAFC] border-slate-200 text-slate-700 hover:border-violet-300'
                        }`}
                      >
                        <span
                          className={`w-5 h-5 rounded-md border flex items-center justify-center text-xs shrink-0 font-bold ${
                            isChecked
                              ? 'bg-[#7C3AED] border-[#7C3AED] text-white'
                              : 'bg-white border-slate-300'
                          }`}
                        >
                          {isChecked ? '✓' : ''}
                        </span>
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {(activeType === 'short_answer' || activeType === 'fill_blank') && (
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-amber-700">
                    {activeType === 'fill_blank'
                      ? 'Хоосон зайд тохирох үг эсвэл тоог бичнэ үү:'
                      : 'Богино хариултаа бичнэ үү:'}
                  </label>
                  <input
                    type="text"
                    value={
                      typeof answers[currentIndex] === 'string'
                        ? (answers[currentIndex] as string)
                        : ''
                    }
                    onChange={(e) =>
                      setAnswers((prev) => ({
                        ...prev,
                        [currentIndex]: e.target.value,
                      }))
                    }
                    placeholder="Хариулт..."
                    className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-4 py-3 text-sm text-[#172033] placeholder:text-slate-400 focus:outline-none focus:border-[#F59E0B]"
                  />
                </div>
              )}
            </div>

            {/* Navigation Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200 no-print">
              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 disabled:opacity-40 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Өмнөх
              </button>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setPhase('review')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-amber-200 bg-amber-50 text-amber-800 text-sm font-semibold hover:bg-amber-100 cursor-pointer"
                >
                  <Eye className="w-4 h-4" />
                  Хариултаа шалгах
                </button>

                {currentIndex < total - 1 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setCurrentIndex((i) => Math.min(total - 1, i + 1))
                    }
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#F59E0B] to-orange-500 text-white font-semibold text-sm shadow-sm hover:brightness-105 cursor-pointer"
                  >
                    <span>Дараагийн асуулт</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setPhase('review')}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#10B981] to-teal-600 text-white font-semibold text-sm shadow-sm hover:brightness-105 cursor-pointer"
                  >
                    <span>Хянаад илгээх</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : phase === 'review' ? (
          /* PHASE 3: REVIEW ANSWERS BEFORE SUBMITTING */
          <div className="space-y-5">
            <div className="rounded-2xl bg-amber-50/70 border border-amber-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-[#172033]">
                  Илгээхийн өмнөх хариултын хяналт
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                  Нийт {total} асуултаас{' '}
                  <strong className="text-[#172033]">{answeredCount}</strong>{' '}
                  асуултад хариулсан байна.
                </p>
              </div>
              {answeredCount < total && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold shrink-0">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>{total - answeredCount} хариулаагүй асуулт байна</span>
                </div>
              )}
            </div>

            <div className="space-y-2.5 max-h-[45vh] overflow-y-auto pr-1">
              {questions.map((q, idx) => {
                const answered = isQuestionAnswered(q, answers[idx]);
                const studentAnsText = formatStudentAnswer(q, answers[idx]);
                return (
                  <div
                    key={q.id || idx}
                    className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      answered
                        ? 'bg-[#F8FAFC] border-slate-200'
                        : 'bg-rose-50/50 border-rose-200'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-[#172033]">
                          #{idx + 1}
                        </span>
                        <span className="text-slate-500">
                          {QUESTION_TYPE_LABEL[q.type || 'multiple_choice']}
                        </span>
                        <span className="font-mono text-amber-700 font-semibold">
                          {Math.max(1, q.points || 1)} оноо
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-[#172033] line-clamp-1">
                        {q.prompt}
                      </p>
                      <p
                        className={`text-xs ${
                          answered
                            ? 'text-emerald-700 font-medium'
                            : 'text-rose-600 font-semibold'
                        }`}
                      >
                        Таны хариулт: {studentAnsText}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setCurrentIndex(idx);
                        setPhase('taking');
                      }}
                      className="px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#7C3AED] hover:border-[#7C3AED] shrink-0 cursor-pointer"
                    >
                      {answered ? 'Засах' : 'Хариулах'}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setPhase('taking')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Сорил руу буцах
              </button>

              <button
                type="button"
                onClick={() => submitQuiz(false)}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#10B981] to-teal-600 text-white font-bold text-sm shadow-md shadow-emerald-500/25 hover:brightness-105 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                Сорил илгээх (Үнэлгээ авах)
              </button>
            </div>
          </div>
        ) : (
          /* PHASE 4: RESULTS & AUTOMATIC EVALUATION */
          <div className="space-y-6">
            {timeExpired && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-xs font-semibold text-amber-800 flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#F59E0B] shrink-0" />
                <span>Хугацаа дууссан тул таны хариултууд автоматаар илгээгдэж үнэлэгдлээ.</span>
              </div>
            )}

            {/* Summary Banner */}
            <div
              className={`rounded-2xl bg-gradient-to-br ${tierInfo.bannerClass} border p-6 space-y-5`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#10B981] to-teal-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-emerald-500/25">
                    <Award className="w-6 h-6" />
                  </div>
                  <div>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg border text-xs font-bold mb-1 ${tierInfo.badgeClass}`}
                    >
                      {evaluation.tier} ({tierInfo.english})
                    </span>
                    <p className="font-mono tabular-nums text-2xl sm:text-3xl font-extrabold text-[#172033]">
                      {evaluation.earnedPoints} / {evaluation.totalPoints} оноо ({evaluation.percent}%)
                    </p>
                  </div>
                </div>

                <div className="text-left sm:text-right space-y-1">
                  <span
                    className={`inline-block px-3 py-1 rounded-xl text-xs sm:text-sm font-bold ${
                      evaluation.passed
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {evaluation.passed
                      ? `Тэнцсэн (+${quiz.xpReward} XP)`
                      : `Тэнцээгүй (Босго: ${evaluation.passingPercent}%)`}
                  </span>
                  <p className="text-xs text-slate-600 font-medium">
                    Зөв: <strong className="text-emerald-700">{evaluation.correctCount}</strong> · Буруу:{' '}
                    <strong className="text-rose-600">{evaluation.incorrectCount}</strong> (Нийт {total})
                  </p>
                </div>
              </div>

              <div className="h-3 rounded-full bg-slate-200 overflow-hidden">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${tierInfo.barClass}`}
                  style={{ width: `${evaluation.percent}%` }}
                />
              </div>

              <p className="text-xs text-slate-600">
                Нууцлал: Энэхүү үр дүн зөвхөн таны төхөөрөмжийн хөтөчид хадгалагдах
                бөгөөд сервер рүү хувийн бичлэг илгээгдэхгүй.
              </p>
            </div>

            {/* Weak Topics Recommendation Banner */}
            {evaluation.weakTopics.length > 0 && (
              <div className="rounded-2xl bg-violet-50/70 border border-violet-200 p-4 space-y-2">
                <p className="text-xs sm:text-sm font-bold text-[#7C3AED] flex items-center gap-2">
                  <BookOpen className="w-4 h-4 shrink-0" />
                  Давтах шаардлагатай сэдвүүдийн зөвлөмж
                </p>
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                  Дараах сэдвүүдийн хичээл болон нэмэлт материалыг сэргээн давтахыг зөвлөж байна:{' '}
                  <strong className="text-[#172033]">
                    {evaluation.weakTopics.join(', ')}
                  </strong>
                  .
                </p>
              </div>
            )}

            {/* Topic-Based Feedback & Breakdown */}
            <div className="space-y-3">
              <h4 className="text-sm font-bold text-[#172033] flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#7C3AED]" />
                Сэдэв бүрийн шинжилгээ
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {evaluation.topicBreakdown.map((t) => (
                  <div
                    key={t.topic}
                    className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-[#172033]">{t.topic}</span>
                      <span
                        className={`font-mono tabular-nums font-bold ${
                          t.needsPractice ? 'text-amber-700' : 'text-[#10B981]'
                        }`}
                      >
                        {t.correct}/{t.total} асуулт · {t.earnedPoints}/{t.totalPoints} оноо ({t.percent}%)
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {!t.needsPractice
                        ? 'Энэ сэдвийн ойлголт сайн байна. Дараагийн сорил эсвэл Challenge даалгавар руу шилжиж болно.'
                        : `"${t.topic}" сэдвийн хичээл болон нэмэлт материалыг дахин давтах шаардлагатай.`}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Question Review */}
            <div className="space-y-3">
              <h4 className="text-sm font-bold text-[#172033]">
                Асуулт бүрийн хариулт ба тайлбар
              </h4>
              {questions.map((q, idx) => {
                const isCorrect = evaluateQuestion(q, answers[idx]);
                const pts = Math.max(1, q.points || 1);
                const studentAns = formatStudentAnswer(q, answers[idx]);
                const correctAns = formatCorrectAnswer(q);
                return (
                  <div
                    key={q.id || idx}
                    className={`rounded-xl border p-4 space-y-2 ${
                      isCorrect
                        ? 'bg-emerald-50/40 border-emerald-200'
                        : 'bg-rose-50/30 border-rose-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        {isCorrect ? (
                          <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                        ) : (
                          <XCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                        )}
                        <div className="space-y-1">
                          <p className="text-sm font-semibold text-[#172033]">
                            {idx + 1}. {q.prompt}
                          </p>
                          <p
                            className={`text-xs font-semibold ${
                              isCorrect ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            Таны хариулт: {studentAns}
                          </p>
                          <p className="text-xs font-semibold text-emerald-700">
                            Зөв хариулт: {correctAns}
                          </p>
                          {q.explanation && (
                            <p className="text-xs text-slate-600 pt-0.5">
                              Тайлбар: {q.explanation}
                            </p>
                          )}
                        </div>
                      </div>
                      <span
                        className={`font-mono text-xs font-bold shrink-0 ${
                          isCorrect ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        {isCorrect ? pts : 0}/{pts} оноо
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Footer Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#172033] hover:border-[#7C3AED] cursor-pointer"
              >
                <Printer className="w-4 h-4 text-[#7C3AED]" />
                Дүн хэвлэх / PDF
              </button>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleRetry}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#172033] hover:border-[#F59E0B] cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4 text-[#F59E0B]" />
                  Дахин өгөх
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2 rounded-xl btn-gradient-primary font-semibold text-sm cursor-pointer"
                >
                  Дуусгах
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
