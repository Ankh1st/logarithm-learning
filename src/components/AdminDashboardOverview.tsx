import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Database,
  FileSpreadsheet,
  FolderOpen,
  RefreshCw,
  Settings,
  Trophy,
} from 'lucide-react';
import {
  FIREBASE_PROJECT_ID,
  FIRESTORE_DATABASE_ID,
} from '../lib/firebase';
import {
  ChallengeItem,
  GradeNumber,
  Lesson,
  MaterialItem,
  ParentReport,
  Quiz,
} from '../types/lms';

export type AdminSectionTab =
  | 'dashboard'
  | 'lessons'
  | 'materials'
  | 'quizzes'
  | 'challenges'
  | 'grades'
  | 'csv'
  | 'settings';

interface AdminDashboardOverviewProps {
  lessons: Lesson[];
  materials: MaterialItem[];
  quizzes: Quiz[];
  challenges: ChallengeItem[];
  reports: ParentReport[];
  firestoreConnected: boolean | null;
  connectionError: string;
  loadingData: boolean;
  onCheckConnection: () => Promise<void>;
  onSeedCurriculum: () => Promise<void>;
  onNavigateTab: (tab: AdminSectionTab) => void;
}

const GRADES: GradeNumber[] = [4, 5, 6, 7, 8, 9];

export const AdminDashboardOverview: React.FC<AdminDashboardOverviewProps> = ({
  lessons,
  materials,
  quizzes,
  challenges,
  reports,
  firestoreConnected,
  connectionError,
  loadingData,
  onCheckConnection,
  onSeedCurriculum,
  onNavigateTab,
}) => {
  const pubLessons = lessons.filter((x) => x.published).length;
  const pubMaterials = materials.filter((x) => x.published).length;
  const pubQuizzes = quizzes.filter((x) => x.published).length;
  const pubChallenges = challenges.filter((x) => x.published).length;

  const totalItems =
    lessons.length + materials.length + quizzes.length + challenges.length;
  const totalPublished =
    pubLessons + pubMaterials + pubQuizzes + pubChallenges;
  const totalUnpublished = totalItems - totalPublished;

  const statCards = [
    {
      label: 'Нийт хичээл',
      total: lessons.length,
      published: pubLessons,
      unpublished: lessons.length - pubLessons,
      tab: 'lessons' as AdminSectionTab,
      icon: <BookOpen className="w-5 h-5 text-white" />,
      iconBox: 'bg-gradient-to-br from-[#7C3AED] to-indigo-600 shadow-violet-500/25',
      cardTint: 'from-violet-50/70 via-white to-white hover:border-violet-300',
      accentText: 'text-[#7C3AED]',
    },
    {
      label: 'Нийт нэмэлт материал',
      total: materials.length,
      published: pubMaterials,
      unpublished: materials.length - pubMaterials,
      tab: 'materials' as AdminSectionTab,
      icon: <FolderOpen className="w-5 h-5 text-white" />,
      iconBox: 'bg-gradient-to-br from-[#06B6D4] to-blue-600 shadow-cyan-500/25',
      cardTint: 'from-cyan-50/70 via-white to-white hover:border-cyan-300',
      accentText: 'text-cyan-700',
    },
    {
      label: 'Нийт сорил',
      total: quizzes.length,
      published: pubQuizzes,
      unpublished: quizzes.length - pubQuizzes,
      tab: 'quizzes' as AdminSectionTab,
      icon: <ClipboardCheck className="w-5 h-5 text-white" />,
      iconBox: 'bg-gradient-to-br from-[#F59E0B] to-orange-500 shadow-amber-500/25',
      cardTint: 'from-amber-50/70 via-white to-white hover:border-amber-300',
      accentText: 'text-amber-700',
    },
    {
      label: 'Нийт Challenge',
      total: challenges.length,
      published: pubChallenges,
      unpublished: challenges.length - pubChallenges,
      tab: 'challenges' as AdminSectionTab,
      icon: <Trophy className="w-5 h-5 text-white" />,
      iconBox: 'bg-gradient-to-br from-[#EC4899] to-rose-500 shadow-pink-500/25',
      cardTint: 'from-pink-50/70 via-white to-white hover:border-pink-300',
      accentText: 'text-pink-700',
    },
  ];

  const isFirestoreEmpty = totalItems === 0;

  return (
    <div className="space-y-6">
      {/* Firebase Connection & Empty DB Banner */}
      <div className="arena-card rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-gradient-to-r from-emerald-50/60 via-white to-cyan-50/60">
        <div className="flex items-start gap-3.5">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              firestoreConnected
                ? 'bg-emerald-100 text-[#10B981]'
                : 'bg-amber-100 text-amber-700'
            }`}
          >
            {firestoreConnected ? (
              <CheckCircle2 className="w-5 h-5" />
            ) : (
              <AlertTriangle className="w-5 h-5" />
            )}
          </div>
          <div className="space-y-1">
            <p className="text-sm font-bold text-[#172033]">
              {firestoreConnected === null
                ? 'Firestore холболтыг шалгаж байна...'
                : firestoreConnected
                ? 'Cloud Firestore шууд холбогдсон байна'
                : 'Firestore холболтод анхаарах зүйл илэрлээ'}
            </p>
            <p className="text-xs text-slate-600">
              Project:{' '}
              <span className="font-mono font-semibold text-[#7C3AED]">
                {FIREBASE_PROJECT_ID}
              </span>{' '}
              · DB:{' '}
              <span className="font-mono font-semibold text-cyan-700">
                {FIRESTORE_DATABASE_ID}
              </span>
            </p>
            {connectionError && (
              <p className="text-xs text-rose-600 font-semibold">
                {connectionError}
              </p>
            )}
            {isFirestoreEmpty && (
              <p className="text-xs text-amber-700 font-medium">
                Анхаар: Firestore өгөгдлийн сан хоосон байгаа тул сурагчдын хуудас
                одоогоор анхдагч жишээ өгөгдөл харуулж байна. Бодит удирдлага эхлүүлэх бол
                "Жишээ агуулга суулгах" товчийг дарна уу.
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={loadingData}
            onClick={onCheckConnection}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#172033] hover:border-[#06B6D4] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
            Холболт шалгах
          </button>
          {isFirestoreEmpty && (
            <button
              type="button"
              disabled={loadingData}
              onClick={onSeedCurriculum}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl btn-gradient-primary text-xs font-semibold cursor-pointer"
            >
              <Database className="w-3.5 h-3.5" />
              Жишээ агуулга суулгах
            </button>
          )}
        </div>
      </div>

      {/* 4 Main Content Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={() => onNavigateTab(card.tab)}
            className={`group text-left arena-card rounded-2xl p-5 bg-gradient-to-br ${card.cardTint} space-y-4 cursor-pointer`}
          >
            <div className="flex items-center justify-between">
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center shadow-md ${card.iconBox}`}
              >
                {card.icon}
              </div>
              <ArrowRight
                className={`w-4 h-4 transition-transform group-hover:translate-x-1 ${card.accentText}`}
              />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500">
                {card.label}
              </p>
              <p className={`font-mono tabular-nums text-3xl font-extrabold mt-1 ${card.accentText}`}>
                {card.total}
              </p>
            </div>
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-medium">
              <span className="text-[#10B981] font-semibold">
                Нийтлэгдсэн: {card.published}
              </span>
              <span className="text-amber-600 font-semibold">
                Ноорог: {card.unpublished}
              </span>
            </div>
          </button>
        ))}
      </div>

      {/* Published vs Unpublished Overview + Parent Reports & Quick Navigation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Published / Unpublished Summary + Grade Breakdown */}
        <div className="lg:col-span-8 arena-card rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#172033]">
                Агуулгын төлөв ба Анги бүрийн хуваарилалт
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Нийт {totalItems} бүртгэл · {totalPublished} нийтлэгдсэн ·{' '}
                {totalUnpublished} ноорог (нийтлэгдээгүй)
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs font-bold">
              <span className="px-3 py-1 rounded-lg bg-emerald-50 text-[#10B981] border border-emerald-200 font-mono tabular-nums">
                Нийтлэгдсэн: {totalPublished}
              </span>
              <span className="px-3 py-1 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 font-mono tabular-nums">
                Ноорог: {totalUnpublished}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4">Анги</th>
                  <th className="py-2 pr-4">Хичээл</th>
                  <th className="py-2 pr-4">Материал</th>
                  <th className="py-2 pr-4">Сорил</th>
                  <th className="py-2 pr-4">Challenge</th>
                  <th className="py-2 text-right">Нийт</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {GRADES.map((g) => {
                  const gl = lessons.filter((x) => x.grade === g).length;
                  const gm = materials.filter((x) => x.grade === g).length;
                  const gq = quizzes.filter((x) => x.grade === g).length;
                  const gc = challenges.filter((x) => x.grade === g).length;
                  return (
                    <tr key={g} className="text-[#172033]">
                      <td className="py-2.5 pr-4 font-bold">{g}-р анги</td>
                      <td className="py-2.5 pr-4 font-mono text-[#7C3AED] font-semibold">
                        {gl}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-cyan-700 font-semibold">
                        {gm}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-amber-600 font-semibold">
                        {gq}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-[#EC4899] font-semibold">
                        {gc}
                      </td>
                      <td className="py-2.5 text-right font-mono font-bold">
                        {gl + gm + gq + gc}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Parent Reports & Quick Shortcuts */}
        <div className="lg:col-span-4 space-y-4">
          <div className="arena-card rounded-2xl p-6 bg-gradient-to-br from-emerald-50/70 via-white to-white space-y-4">
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#10B981] to-teal-600 text-white flex items-center justify-center shadow-md shadow-emerald-500/20">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <span className="font-mono text-2xl font-extrabold text-[#10B981]">
                {reports.length}
              </span>
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-[#172033]">
                Эцэг эхийн тайлангууд
              </h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Зөвхөн нууц кодоор хандах боломжтой Code.org сурагчийн тайлангийн сан.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('csv')}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#10B981] to-teal-600 text-white text-xs font-semibold hover:brightness-105 cursor-pointer"
            >
              Тайлан & CSV удирдах
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="arena-card rounded-2xl p-6 space-y-3">
            <h3 className="font-display text-base font-bold text-[#172033]">
              Түргэн үйлдэл
            </h3>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => onNavigateTab('lessons')}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs font-semibold text-[#172033] hover:border-[#7C3AED] hover:text-[#7C3AED] cursor-pointer"
              >
                <span>Хичээл нэмэх / засах</span>
                <BookOpen className="w-4 h-4 text-[#7C3AED]" />
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('materials')}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs font-semibold text-[#172033] hover:border-[#06B6D4] hover:text-cyan-700 cursor-pointer"
              >
                <span>Материал (PDF / Drive) нэмэх</span>
                <FolderOpen className="w-4 h-4 text-[#06B6D4]" />
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('quizzes')}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs font-semibold text-[#172033] hover:border-[#F59E0B] hover:text-amber-700 cursor-pointer"
              >
                <span>Шинэ сорил үүсгэх</span>
                <ClipboardCheck className="w-4 h-4 text-[#F59E0B]" />
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('settings')}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs font-semibold text-[#172033] hover:border-slate-400 cursor-pointer"
              >
                <span>Админ имэйл эрх & Тохиргоо</span>
                <Settings className="w-4 h-4 text-slate-600" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
