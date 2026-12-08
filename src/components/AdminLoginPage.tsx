import React from 'react';
import { User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Shield,
  ShieldAlert,
} from 'lucide-react';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  FIREBASE_PROJECT_ID,
  FIRESTORE_DATABASE_ID,
  hasFirebaseConfig,
} from '../lib/firebase';

interface AdminLoginPageProps {
  user: User | null;
  isAdmin: boolean;
  signingIn: boolean;
  authError: string;
  onGoogleSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onBackHome?: () => void;
}

export const AdminLoginPage: React.FC<AdminLoginPageProps> = ({
  user,
  isAdmin,
  signingIn,
  authError,
  onGoogleSignIn,
  onSignOut,
  onBackHome,
}) => {
  const configReady = hasFirebaseConfig();

  if (user && !isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 py-14">
        <div className="arena-card rounded-3xl p-8 space-y-6 bg-gradient-to-b from-rose-50/50 via-white to-white">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-bold text-rose-600 uppercase tracking-wide">
                Хандалт хязгаарлагдсан
              </p>
              <h1 className="font-display text-2xl font-extrabold text-[#172033] mt-1">
                Админ эрх баталгаажаагүй байна
              </h1>
            </div>
          </div>

          <p className="text-sm text-slate-600 leading-relaxed">
            Та одоо{' '}
            <span className="font-mono font-bold text-[#7C3AED]">
              {user.email}
            </span>{' '}
            хаягаар нэвтэрсэн байна. Энэхүү удирдлагын хэсэгт зөвхөн зөвшөөрөгдсөн
            имэйл жагсаалтад (allowlist) багтсан админ болон багш нар нэвтрэх эрхтэй.
          </p>

          <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200 p-4 space-y-2 text-xs text-slate-600">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-500">Үндсэн админ:</span>
              <span className="font-mono font-semibold text-[#172033]">
                {BOOTSTRAP_ADMIN_EMAIL}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-500">Таны имэйл баталгаажсан эсэх:</span>
              <span
                className={`font-semibold ${
                  user.emailVerified ? 'text-[#10B981]' : 'text-rose-600'
                }`}
              >
                {user.emailVerified ? 'Тийм' : 'Үгүй'}
              </span>
            </div>
            <div className="pt-2 border-t border-slate-200">
              <span className="font-semibold text-slate-500 block mb-1">
                Таны Firebase UID (шаардлагатай үед админд илгээх):
              </span>
              <span className="font-mono font-semibold text-[#172033] select-all break-all">
                {user.uid}
              </span>
            </div>
          </div>

          <p className="text-xs text-slate-500 leading-relaxed">
            Зөвшөөрөл авахын тулд сургуулийн үндсэн админаас таны{' '}
            <span className="font-mono font-semibold text-[#172033]">
              {user.email}
            </span>{' '}
            имэйлийг Админ Тохиргооны Allowlist хэсэгт нэмэхийг хүснэ үү.
          </p>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            {onBackHome && (
              <button
                type="button"
                onClick={onBackHome}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:border-[#7C3AED] hover:text-[#7C3AED] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Нүүр хуудас руу
              </button>
            )}
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Гарах (Өөр бүртгэлээр нэвтрэх)
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-14">
      <div className="arena-card rounded-3xl p-8 space-y-6 bg-gradient-to-b from-violet-50/70 via-white to-white">
        <div className="text-center space-y-3">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#7C3AED] via-[#2563EB] to-[#06B6D4] text-white flex items-center justify-center mx-auto shadow-lg shadow-violet-500/25">
            <Shield className="w-8 h-8" />
          </div>
          <p className="text-xs font-bold text-[#7C3AED] uppercase tracking-wider">
            LOGARITHM LEARNING · ADMIN PORTAL
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#172033]">
            Админ ба Багшийн Нэвтрэх
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Хичээл, нэмэлт материал, сорил, Challenge болон эцэг эхийн тайланг
            удирдахын тулд эрх бүхий Google бүртгэлээрээ нэвтэрнэ үү.
          </p>
        </div>

        {/* Security & Config Info */}
        <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200 p-4 space-y-2 text-xs">
          <div className="flex items-center gap-2 font-semibold text-[#172033]">
            <Lock className="w-4 h-4 text-[#7C3AED] shrink-0" />
            <span>Firebase Authentication ба Email Allowlist хамгаалалт</span>
          </div>
          <div className="flex items-center justify-between text-slate-600 pt-1">
            <span>Firebase тохиргоо:</span>
            {configReady ? (
              <span className="inline-flex items-center gap-1 font-semibold text-[#10B981]">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Холбогдсон ({FIREBASE_PROJECT_ID})
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-semibold text-rose-600">
                <AlertCircle className="w-3.5 h-3.5" />
                Тохиргоо дутуу
              </span>
            )}
          </div>
          <div className="flex items-center justify-between text-slate-500">
            <span>Firestore DB:</span>
            <span className="font-mono text-[11px]">{FIRESTORE_DATABASE_ID}</span>
          </div>
        </div>

        {authError && (
          <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-700 leading-relaxed flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            <span>{authError}</span>
          </div>
        )}

        <div className="space-y-3">
          <button
            type="button"
            disabled={signingIn || !configReady}
            onClick={onGoogleSignIn}
            className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3.5 rounded-xl btn-gradient-primary font-bold text-sm disabled:opacity-50 cursor-pointer"
          >
            {signingIn ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Нэвтэрч байна...
              </>
            ) : (
              <>
                <LogIn className="w-4 h-4" />
                Google бүртгэлээр нэвтрэх
              </>
            )}
          </button>

          {onBackHome && (
            <button
              type="button"
              onClick={onBackHome}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-600 hover:border-[#7C3AED]/40 hover:text-[#7C3AED] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Сурагчийн нүүр хуудас руу буцах
            </button>
          )}
        </div>

        <p className="text-center text-xs text-slate-500">
          Нууц үгийг код дотор хадгалдаггүй · Сурагчид бүртгэлгүйгээр хичээлээ үзнэ.
        </p>
      </div>
    </div>
  );
};
