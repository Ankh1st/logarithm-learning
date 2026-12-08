import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Activity,
  CheckCircle2,
  Database,
  Globe,
  Layers,
  Loader2,
  Mail,
  Megaphone,
  RefreshCw,
  Save,
  School,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  FIREBASE_PROJECT_ID,
  FIRESTORE_DATABASE_ID,
  sanitizeUrl,
} from '../lib/firebase';
import {
  addAllowlistAdminEmail,
  addAuthorizedTeacher,
  BackendAdminVerifyStatus,
  removeAllowlistAdminEmail,
  removeAuthorizedTeacher,
  saveSiteSettings,
} from '../services/lmsService';
import {
  AdminAllowlistEntry,
  AdminUser,
  ChallengeItem,
  GradeNumber,
  Lesson,
  MaterialItem,
  ParentReport,
  Quiz,
  SiteSettings,
} from '../types/lms';
import { DeploymentGuide } from './DeploymentGuide';

interface AdminSettingsSectionProps {
  user: User;
  siteSettings: SiteSettings;
  backendVerify: BackendAdminVerifyStatus | null;
  firestoreConnected: boolean | null;
  connectionError: string;
  lessons: Lesson[];
  materials: MaterialItem[];
  quizzes: Quiz[];
  challenges: ChallengeItem[];
  reports: ParentReport[];
  admins: AdminUser[];
  allowlist: AdminAllowlistEntry[];
  onRefreshAll: () => Promise<void>;
  onCheckConnection: () => Promise<void>;
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
}

const ALL_GRADES: GradeNumber[] = [4, 5, 6, 7, 8, 9];

export const AdminSettingsSection: React.FC<AdminSettingsSectionProps> = ({
  user,
  siteSettings,
  backendVerify,
  firestoreConnected,
  connectionError,
  lessons,
  materials,
  quizzes,
  challenges,
  reports,
  admins,
  allowlist,
  onRefreshAll,
  onCheckConnection,
  onFeedback,
  onError,
}) => {
  const [form, setForm] = useState<SiteSettings>(siteSettings);
  const [savingSettings, setSavingSettings] = useState(false);
  const [savingAuth, setSavingAuth] = useState(false);
  const [checkingConn, setCheckingConn] = useState(false);

  const [allowEmail, setAllowEmail] = useState('');
  const [allowName, setAllowName] = useState('');
  const [allowRole, setAllowRole] = useState<'admin' | 'teacher'>('teacher');

  const [newTeacherUid, setNewTeacherUid] = useState('');
  const [newTeacherEmail, setNewTeacherEmail] = useState('');
  const [newTeacherName, setNewTeacherName] = useState('');

  useEffect(() => {
    setForm(siteSettings);
  }, [siteSettings]);

  const toggleGrade = (grade: GradeNumber) => {
    const exists = form.enabledGrades.includes(grade);
    if (exists && form.enabledGrades.length <= 1) {
      onError('Дор хаяж 1 ангийг (4–9) идэвхтэй үлдээх шаардлагатай.');
      return;
    }
    const next = exists
      ? form.enabledGrades.filter((g) => g !== grade)
      : [...form.enabledGrades, grade].sort((a, b) => a - b);
    setForm({ ...form, enabledGrades: next });
  };

  const handleSaveSiteSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    onError('');
    try {
      await saveSiteSettings(form, user.uid);
      onFeedback(
        'Системийн тохиргоо (сургууль, хичээлийн жил, анги, зарлал) Firestore руу хадгалагдлаа.'
      );
      await onRefreshAll();
    } catch (err) {
      onError(
        err instanceof Error ? err.message : 'Тохиргоо хадгалахад алдаа гарлаа.'
      );
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAddAllowlistEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allowEmail.trim()) return;
    setSavingAuth(true);
    onError('');
    try {
      await addAllowlistAdminEmail(
        {
          email: allowEmail.trim().toLowerCase(),
          displayName: allowName.trim() || allowEmail.trim(),
          role: allowRole,
        },
        user.uid
      );
      setAllowEmail('');
      setAllowName('');
      onFeedback('Эрх бүхий имэйл жагсаалтад (Allowlist) амжилттай нэмэгдлээ.');
      await onRefreshAll();
    } catch (err) {
      onError(
        err instanceof Error ? err.message : 'Имэйл нэмэхэд алдаа гарлаа.'
      );
    } finally {
      setSavingAuth(false);
    }
  };

  const handleAddTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTeacherUid.trim() || !newTeacherEmail.trim()) return;
    setSavingAuth(true);
    onError('');
    try {
      await addAuthorizedTeacher({
        uid: newTeacherUid.trim(),
        email: newTeacherEmail.trim(),
        displayName: newTeacherName.trim() || newTeacherEmail.trim(),
        role: 'teacher',
      });
      setNewTeacherUid('');
      setNewTeacherEmail('');
      setNewTeacherName('');
      onFeedback('UID-аар багшийн эрх нэмэгдлээ.');
      await onRefreshAll();
    } catch (err) {
      onError(
        err instanceof Error ? err.message : 'Багш нэмэхэд алдаа гарлаа.'
      );
    } finally {
      setSavingAuth(false);
    }
  };

  const pubLessons = lessons.filter((l) => l.published).length;
  const pubMaterials = materials.filter((m) => m.published).length;
  const pubQuizzes = quizzes.filter((q) => q.published).length;
  const pubChallenges = challenges.filter((c) => c.published).length;
  const safeLogoPreview = sanitizeUrl(form.schoolLogoUrl);

  return (
    <div className="space-y-6">
      {/* 1. School Config, Academic Year, Enabled Grades & Homepage Announcements */}
      <form
        onSubmit={handleSaveSiteSettings}
        className="arena-card rounded-2xl p-6 space-y-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#7C3AED] to-[#06B6D4] text-white flex items-center justify-center shrink-0">
              <School className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-[#172033]">
                Ерөнхий тохиргоо (Сургууль, Анги ба Зарлал)
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Нүүр хуудас, лого, хичээлийн жил, идэвхтэй ангиуд (4–9) болон
                мэдэгдлийн самбарыг удирдана.
              </p>
            </div>
          </div>

          <button
            type="submit"
            disabled={savingSettings}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl btn-gradient-primary font-semibold text-xs sm:text-sm disabled:opacity-50 cursor-pointer"
          >
            {savingSettings ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            {savingSettings ? 'Хадгалж байна...' : 'Тохиргоо хадгалах'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Сургуулийн нэр
            </label>
            <input
              required
              maxLength={120}
              value={form.schoolName}
              onChange={(e) => setForm({ ...form, schoolName: e.target.value })}
              placeholder="Жишээ нь: Логарифм сургууль"
              className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Хичээлийн жил
            </label>
            <input
              required
              maxLength={40}
              value={form.academicYear}
              onChange={(e) =>
                setForm({ ...form, academicYear: e.target.value })
              }
              placeholder="Жишээ нь: 2025–2026"
              className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Сургуулийн лого URL (Заавал биш)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="url"
                maxLength={1000}
                value={form.schoolLogoUrl}
                onChange={(e) =>
                  setForm({ ...form, schoolLogoUrl: e.target.value })
                }
                placeholder="https://example.com/logo.png"
                className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
              />
              {safeLogoPreview && (
                <img
                  src={safeLogoPreview}
                  alt="Лого"
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-lg object-contain border border-slate-200 bg-white shrink-0"
                />
              )}
            </div>
          </div>
        </div>

        {/* Grade Availability Toggles */}
        <div className="space-y-2.5 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-2 text-xs font-bold text-[#172033]">
            <Layers className="w-4 h-4 text-[#06B6D4]" />
            <span>Сурагчдад харагдах ангиудын тохиргоо (4–9 дүгээр анги)</span>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {ALL_GRADES.map((g) => {
              const active = form.enabledGrades.includes(g);
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => toggleGrade(g)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    active
                      ? 'bg-emerald-50 border-emerald-300 text-[#10B981]'
                      : 'bg-slate-50 border-slate-200 text-slate-400'
                  }`}
                >
                  <span>{g}-р анги</span>
                  <span className="text-[11px]">
                    {active ? 'Идэвхтэй' : 'Түр хаасан'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Homepage Announcements */}
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#172033]">
              <Megaphone className="w-4 h-4 text-[#F59E0B]" />
              <span>Нүүр хуудасны зарлал / Мэдэгдэл</span>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.announcementEnabled}
                onChange={(e) =>
                  setForm({ ...form, announcementEnabled: e.target.checked })
                }
                className="w-4 h-4 rounded accent-[#7C3AED]"
              />
              Нүүр хуудсанд зарлал харуулах
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Зарлалын гарчиг
              </label>
              <input
                maxLength={120}
                value={form.announcementTitle}
                onChange={(e) =>
                  setForm({ ...form, announcementTitle: e.target.value })
                }
                placeholder="Мэдэгдлийн гарчиг..."
                className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Зарлалын дэлгэрэнгүй текст
              </label>
              <input
                maxLength={600}
                value={form.announcementText}
                onChange={(e) =>
                  setForm({ ...form, announcementText: e.target.value })
                }
                placeholder="Сурагчид болон эцэг эхчүүдэд харагдах мэдээлэл..."
                className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
              />
            </div>
          </div>
        </div>
      </form>

      {/* 2. System Information, Database Status & Content Statistics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 arena-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-cyan-50 text-[#06B6D4] flex items-center justify-center">
                <Database className="w-5 h-5" />
              </div>
              <h3 className="font-display text-lg font-bold text-[#172033]">
                Системийн мэдээлэл ба Холболт
              </h3>
            </div>
            <button
              type="button"
              disabled={checkingConn}
              onClick={async () => {
                setCheckingConn(true);
                await onCheckConnection();
                setCheckingConn(false);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#172033] hover:border-[#06B6D4] cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${checkingConn ? 'animate-spin' : ''}`}
              />
              Шалгах
            </button>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
              <span className="text-slate-500">Firestore холболт:</span>
              {firestoreConnected ? (
                <span className="inline-flex items-center gap-1 font-bold text-[#10B981]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Идэвхтэй холбогдсон
                </span>
              ) : (
                <span className="font-bold text-rose-600">
                  {connectionError || 'Холбогдоогүй'}
                </span>
              )}
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
              <span className="text-slate-500">Сервер JWT баталгаажуулалт:</span>
              {backendVerify?.tokenValid ? (
                <span className="inline-flex items-center gap-1 font-bold text-[#10B981]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {backendVerify.serverAllowlisted
                    ? `Хүчинтэй (${backendVerify.method})`
                    : 'Токен хүчинтэй (Spark IAM шаардлагатай)'}
                </span>
              ) : (
                <span className="font-semibold text-amber-700">
                  Сервер баталгаажуулалт шалгаагүй
                </span>
              )}
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
              <span className="text-slate-500">Firebase Project ID:</span>
              <span className="font-mono font-semibold text-[#7C3AED]">
                {FIREBASE_PROJECT_ID}
              </span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
              <span className="text-slate-500">Firestore Database ID:</span>
              <span className="font-mono font-semibold text-cyan-700">
                {FIRESTORE_DATABASE_ID}
              </span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
              <span className="text-slate-500">Нэвтэрсэн админ:</span>
              <span className="font-mono text-[#172033]">{user.email}</span>
            </div>
            <div className="flex items-center justify-between py-1.5">
              <span className="text-slate-500">Админ UID:</span>
              <span className="font-mono text-[11px] text-slate-600">
                {user.uid}
              </span>
            </div>
          </div>
        </div>

        {/* Content Statistics */}
        <div className="lg:col-span-6 arena-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-violet-50 text-[#7C3AED] flex items-center justify-center">
              <Activity className="w-5 h-5" />
            </div>
            <h3 className="font-display text-lg font-bold text-[#172033]">
              Өгөгдлийн сангийн агуулгын статистик
            </h3>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3">
              <p className="text-slate-500">Хичээл</p>
              <p className="font-mono text-xl font-extrabold text-[#7C3AED] mt-1">
                {lessons.length}
              </p>
              <p className="text-[11px] text-[#10B981] font-semibold">
                {pubLessons} нийтлэгдсэн
              </p>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3">
              <p className="text-slate-500">Нэмэлт материал</p>
              <p className="font-mono text-xl font-extrabold text-cyan-700 mt-1">
                {materials.length}
              </p>
              <p className="text-[11px] text-[#10B981] font-semibold">
                {pubMaterials} нийтлэгдсэн
              </p>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3">
              <p className="text-slate-500">Сорил тест</p>
              <p className="font-mono text-xl font-extrabold text-amber-600 mt-1">
                {quizzes.length}
              </p>
              <p className="text-[11px] text-[#10B981] font-semibold">
                {pubQuizzes} нийтлэгдсэн
              </p>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3">
              <p className="text-slate-500">Challenge</p>
              <p className="font-mono text-xl font-extrabold text-[#EC4899] mt-1">
                {challenges.length}
              </p>
              <p className="text-[11px] text-[#10B981] font-semibold">
                {pubChallenges} нийтлэгдсэн
              </p>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3">
              <p className="text-slate-500">Эцэг эхийн тайлан</p>
              <p className="font-mono text-xl font-extrabold text-[#10B981] mt-1">
                {reports.length}
              </p>
              <p className="text-[11px] text-slate-500 font-semibold">
                {reports.filter((r) => !r.revoked).length} идэвхтэй код
              </p>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3">
              <p className="text-slate-500">Зөвшөөрөгдсөн эрх</p>
              <p className="font-mono text-xl font-extrabold text-[#172033] mt-1">
                {allowlist.length + admins.length + 1}
              </p>
              <p className="text-[11px] text-slate-500 font-semibold">
                {allowlist.length} allowlist · {admins.length} UID
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-violet-50/70 border border-violet-200 px-3.5 py-2.5 text-xs text-slate-600 flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#7C3AED] shrink-0" />
            <span>
              Бүх өөрчлөлт Firestore Security Rules-ээр зөвхөн баталгаажсан
              админд нээлттэй.
            </span>
          </div>
        </div>
      </div>

      {/* 3. Authorized Email Allowlist */}
      <div className="arena-card rounded-2xl p-6 space-y-5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-violet-100 text-[#7C3AED] flex items-center justify-center shrink-0">
            <Mail className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-[#172033]">
              Зөвшөөрөгдсөн имэйл жагсаалт (Admin Email Allowlist)
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Багш болон админы Google имэйлийг энд нэмснээр тухайн хэрэглэгч
              нэвтэрмэгцээ админ эрхтэй болно. Firestore дүрэм болон сервер тал
              автоматаар шалгана.
            </p>
          </div>
        </div>

        <div className="rounded-xl bg-violet-50/70 border border-violet-200 px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-bold text-[#7C3AED]">Үндсэн админ:</span>{' '}
            <span className="font-mono font-semibold text-[#172033]">
              {BOOTSTRAP_ADMIN_EMAIL}
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
            <Sparkles className="w-3.5 h-3.5" />
            Системийн үндсэн хамгаалалттай (Устгагдахгүй)
          </span>
        </div>

        <form
          onSubmit={handleAddAllowlistEmail}
          className="grid grid-cols-1 sm:grid-cols-4 gap-3"
        >
          <input
            required
            type="email"
            placeholder="Google имэйл (teacher@moes.edu.mn)"
            value={allowEmail}
            onChange={(e) => setAllowEmail(e.target.value)}
            className="rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-xs text-[#172033]"
          />
          <input
            placeholder="Багшийн нэр"
            value={allowName}
            onChange={(e) => setAllowName(e.target.value)}
            className="rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-xs text-[#172033]"
          />
          <select
            value={allowRole}
            onChange={(e) =>
              setAllowRole(e.target.value as 'admin' | 'teacher')
            }
            className="rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-xs text-[#172033]"
          >
            <option value="teacher">Багш (Teacher)</option>
            <option value="admin">Админ (Admin)</option>
          </select>
          <button
            type="submit"
            disabled={savingAuth}
            className="px-4 py-2 rounded-xl btn-gradient-primary font-semibold text-xs disabled:opacity-50 cursor-pointer"
          >
            Имэйл зөвшөөрөх
          </button>
        </form>

        {allowlist.length > 0 && (
          <div className="space-y-2">
            {allowlist.map((entry) => (
              <div
                key={entry.email}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F8FAFC] border border-slate-200 px-4 py-2.5 text-xs"
              >
                <div>
                  <span className="font-bold text-[#172033]">
                    {entry.displayName}
                  </span>{' '}
                  <span className="font-mono text-slate-600">
                    ({entry.email})
                  </span>{' '}
                  <span className="text-[#7C3AED] font-semibold">
                    · {entry.role}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await removeAllowlistAdminEmail(entry.email);
                      onFeedback(`${entry.email} зөвшөөрлийг цуцаллаа.`);
                      await onRefreshAll();
                    } catch (err) {
                      onError(
                        err instanceof Error
                          ? err.message
                          : 'Имэйл хасахад алдаа гарлаа.'
                      );
                    }
                  }}
                  className="inline-flex items-center gap-1 font-semibold text-rose-600 hover:text-rose-700 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Хасах
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 4. UID-based Admins (Legacy/Optional) */}
      <div className="arena-card rounded-2xl p-6 space-y-5">
        <div>
          <h2 className="font-display text-lg font-bold text-[#172033]">
            Firebase UID-аар эрх нэмэх (Нэмэлт)
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            Хэрэглэгчийн Firebase UID мэдэгдэж байгаа тохиолдолд шууд UID бүртгэл
            үүсгэж болно.
          </p>
        </div>

        <form
          onSubmit={handleAddTeacher}
          className="grid grid-cols-1 sm:grid-cols-4 gap-3"
        >
          <input
            required
            placeholder="Firebase UID"
            value={newTeacherUid}
            onChange={(e) => setNewTeacherUid(e.target.value)}
            className="rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-xs text-[#172033] font-mono"
          />
          <input
            required
            type="email"
            placeholder="Багшийн Google имэйл"
            value={newTeacherEmail}
            onChange={(e) => setNewTeacherEmail(e.target.value)}
            className="rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-xs text-[#172033]"
          />
          <input
            placeholder="Нэр"
            value={newTeacherName}
            onChange={(e) => setNewTeacherName(e.target.value)}
            className="rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-xs text-[#172033]"
          />
          <button
            type="submit"
            disabled={savingAuth}
            className="px-4 py-2 rounded-xl border border-[#7C3AED] text-[#7C3AED] bg-violet-50 font-semibold text-xs hover:bg-violet-100 cursor-pointer"
          >
            UID бүртгэх
          </button>
        </form>

        {admins.length > 0 && (
          <div className="space-y-2">
            {admins.map((a) => (
              <div
                key={a.uid}
                className="flex items-center justify-between rounded-xl bg-[#F8FAFC] border border-slate-200 px-4 py-2.5 text-xs"
              >
                <div>
                  <span className="font-bold text-[#172033]">
                    {a.displayName}
                  </span>{' '}
                  <span className="text-slate-500">
                    ({a.email} · <span className="font-mono">{a.uid}</span>)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await removeAuthorizedTeacher(a.uid);
                      onFeedback('Багшийн UID эрх хасагдлаа.');
                      await onRefreshAll();
                    } catch (err) {
                      onError(
                        err instanceof Error
                          ? err.message
                          : 'UID хасахад алдаа гарлаа.'
                      );
                    }
                  }}
                  className="font-semibold text-rose-600 hover:text-rose-700 cursor-pointer"
                >
                  Хасах
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <DeploymentGuide />
    </div>
  );
};
