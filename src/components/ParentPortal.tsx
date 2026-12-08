import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  KeyRound,
  Lock,
  Search,
  Sparkles,
  User,
} from 'lucide-react';
import { DEMO_PARENT_REPORT, GENERATED_IMAGES } from '../data/sampleCurriculum';
import { verifyParentAccessCodeBackend } from '../services/lmsService';
import { ParentReport } from '../types/lms';

const ACCESS_CODE_PATTERN =
  /^LOG-[A-Z0-9]{4,8}-[A-Z0-9]{4,8}(?:-[A-Z0-9]{4,8})?$/;

export const ParentPortal: React.FC = () => {
  const [codeInput, setCodeInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [iamWarning, setIamWarning] = useState('');
  const [report, setReport] = useState<ParentReport | null>(null);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = codeInput.trim().toUpperCase();
    setErrorMsg('');
    setIamWarning('');

    if (!cleaned) {
      setErrorMsg('Эцэг эхийн нэвтрэх кодоо оруулна уу.');
      return;
    }

    if (cleaned === 'DEMO-LOG-2026') {
      setReport(DEMO_PARENT_REPORT);
      return;
    }

    if (!ACCESS_CODE_PATTERN.test(cleaned)) {
      setErrorMsg(
        'Кодын загвар буруу байна. Жишээ нь: LOG-6A7K-9M2P-4Q8R эсвэл DEMO-LOG-2026'
      );
      setReport(null);
      return;
    }

    setLoading(true);
    try {
      const result = await verifyParentAccessCodeBackend(cleaned);
      if (result.ok && result.report) {
        setReport(result.report);
      } else if (result.errorCode === 'BACKEND_IAM_REQUIRED') {
        setIamWarning(
          result.message ||
            'Сервер талын Firestore унших GCP IAM эрх (roles/datastore.user) тохируулагдаагүй тул шууд хайлт түр хязгаарлагдмал байна.'
        );
        setReport(null);
      } else {
        setErrorMsg(
          result.message ||
            'Энэ кодод харгалзах тайлан олдсонгүй. Багшаас авсан кодоо дахин шалгана уу.'
        );
        setReport(null);
      }
    } catch {
      setErrorMsg(
        'Баталгаажуулах сервертэй холбогдож чадсангүй. Түр хүлээгээд дахин оролдоно уу.'
      );
      setReport(null);
    } finally {
      setLoading(false);
    }
  };

  const loadDemoReport = () => {
    setCodeInput('DEMO-LOG-2026');
    setErrorMsg('');
    setIamWarning('');
    setReport(DEMO_PARENT_REPORT);
  };

  const completedActivities =
    report?.activities.filter((a) => a.status === 'completed') || [];
  const incompleteActivities =
    report?.activities.filter((a) => a.status !== 'completed') || [];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Intro & Lookup Card */}
      <div className="arena-card rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 bg-gradient-to-br from-emerald-50/60 via-white to-white">
        <div className="lg:col-span-7 p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-2 text-xs text-[#10B981] font-bold">
            <Lock className="w-4 h-4" />
            <span>Бүртгэлгүй · Сервер талын кодын баталгаажуулалттай хандалт</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#172033]">
            Эцэг эхийн сурлагын ахицын тайлан
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Багшаас олгосон зөвхөн танай хүүхдийн тусгай нууц кодыг оруулж
            Code.org сургалтын дууссан болон дутуу даалгавруудыг харна уу. Бусад
            сурагчдын мэдээлэл хаалттай.
          </p>

          <form onSubmit={handleLookup} className="space-y-3">
            <label className="block text-xs font-bold text-[#172033]">
              Эцэг эхийн хандалтын код
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                  placeholder="Жишээ нь: LOG-6A7K-9M2P-4Q8R"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-white border border-slate-300 font-mono text-sm text-[#172033] placeholder:text-slate-400 focus:outline-none focus:border-[#10B981]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#10B981] to-teal-600 text-white font-semibold text-sm shadow-md shadow-emerald-500/25 hover:brightness-105 disabled:opacity-50 transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                <Search className="w-4 h-4" />
                {loading ? 'Шалгаж байна...' : 'Тайлан харах'}
              </button>
            </div>
          </form>

          <div className="pt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>Системийг туршиж үзэх бол:</span>
            <button
              type="button"
              onClick={loadDemoReport}
              className="font-mono font-bold text-[#7C3AED] hover:text-violet-800 underline cursor-pointer"
            >
              DEMO-LOG-2026 жишээ тайлан ачаалах
            </button>
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {iamWarning && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs sm:text-sm text-amber-800 flex items-start gap-2.5 leading-relaxed">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <span>{iamWarning}</span>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 relative min-h-[220px] bg-slate-100">
          <img
            src={GENERATED_IMAGES.trophyLab}
            alt="Сурагчийн ахицын график"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      {/* Report Result */}
      {report && (
        <div className="arena-card rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#10B981] mb-1">
                <CheckCircle2 className="w-4 h-4" />
                <span>Баталгаажсан тайлан</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">
                  {report.demoCode || report.codeHint}
                </span>
              </div>
              <h2 className="font-display text-2xl font-extrabold text-[#172033]">
                {report.studentName}
              </h2>
              <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-slate-600 mt-1.5">
                <span>
                  {report.grade}-р анги ({report.classGroup})
                </span>
                <span aria-hidden="true">·</span>
                <span>{report.courseName}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-mono text-xs text-slate-500">
                  <User className="w-3.5 h-3.5 text-[#7C3AED]" />
                  {report.studentUsername || 'Мэдээлэл байхгүй'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
              <Calendar className="w-4 h-4 text-[#06B6D4]" />
              <span>
                Сүүлийн идэвх: {report.lastActivityDate || 'Мэдээлэл байхгүй'}
              </span>
            </div>
          </div>

          {/* Key Progress Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-4">
              <p className="text-xs font-semibold text-slate-600">Нийт гүйцэтгэл</p>
              {report.progressPercent >= 0 ? (
                <>
                  <p className="font-mono tabular-nums text-3xl font-extrabold text-[#10B981] mt-1">
                    {report.progressPercent}%
                  </p>
                  <div className="mt-2 h-2 rounded-full bg-emerald-100 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#10B981] to-teal-500 rounded-full"
                      style={{ width: `${report.progressPercent}%` }}
                    />
                  </div>
                </>
              ) : (
                <p className="text-sm font-bold text-slate-600 mt-2">
                  Тооцоолох боломжгүй / Мэдээлэл байхгүй
                </p>
              )}
            </div>

            <div className="rounded-2xl bg-cyan-50/70 border border-cyan-200 p-4">
              <p className="text-xs font-semibold text-slate-600">
                Дуусгасан даалгавар
              </p>
              <p className="font-mono tabular-nums text-3xl font-extrabold text-cyan-700 mt-1">
                {report.completedCount}
              </p>
              <p className="text-xs text-slate-500 mt-1">Амжилттай гүйцэтгэсэн</p>
            </div>

            <div className="rounded-2xl bg-amber-50/70 border border-amber-200 p-4">
              <p className="text-xs font-semibold text-slate-600">
                Дутуу байгаа даалгавар
              </p>
              <p className="font-mono tabular-nums text-3xl font-extrabold text-amber-600 mt-1">
                {report.incompleteCount}
              </p>
              <p className="text-xs text-slate-500 mt-1">Үргэлжлүүлж хийх</p>
            </div>
          </div>

          {/* Completed & Incomplete Activity Breakdown */}
          {report.activities.length > 0 ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Completed Activities */}
              <div className="rounded-2xl bg-[#F8FAFC] border border-emerald-200/80 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#10B981] flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" />
                    Дууссан даалгаврууд ({completedActivities.length})
                  </h3>
                </div>
                {completedActivities.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Одоогоор дууссан даалгавар бүртгэгдээгүй байна.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {completedActivities.map((act, idx) => (
                      <li
                        key={`${act.name}-${idx}`}
                        className="rounded-xl bg-white border border-slate-200 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="font-semibold text-[#172033]">
                          {act.name}
                        </span>
                        <span className="font-mono text-slate-500 shrink-0">
                          {act.completionDate || 'Мэдээлэл байхгүй'}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Incomplete Activities */}
              <div className="rounded-2xl bg-[#F8FAFC] border border-amber-200/80 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-amber-700 flex items-center gap-2">
                    <Clock className="w-4 h-4" />
                    Дутуу байгаа даалгаврууд ({incompleteActivities.length})
                  </h3>
                </div>
                {incompleteActivities.length === 0 ? (
                  <p className="text-xs text-[#10B981] font-semibold">
                    Бүх даалгавар амжилттай дууссан байна!
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {incompleteActivities.map((act, idx) => (
                      <li
                        key={`${act.name}-${idx}`}
                        className="rounded-xl bg-white border border-slate-200 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="font-semibold text-[#172033]">
                          {act.name}
                        </span>
                        <span className="font-semibold text-amber-600 shrink-0">
                          Дутуу
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200 p-4 text-xs text-slate-600">
              Даалгавар бүрийн нарийвчилсан жагсаалт энэ импортын файлд тусгагдаагүй
              байна.
            </div>
          )}

          {/* Teacher Note (only if available) */}
          {report.teacherNote && (
            <div className="rounded-2xl bg-gradient-to-r from-violet-50 to-cyan-50 border border-violet-200 p-5 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold text-[#7C3AED]">
                <Sparkles className="w-4 h-4" />
                <span>Багшийн дүгнэлт ба зөвлөмж</span>
              </div>
              <p className="text-sm text-[#172033] leading-relaxed">
                {report.teacherNote}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
