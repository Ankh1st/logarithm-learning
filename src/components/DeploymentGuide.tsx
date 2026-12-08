import React from 'react';
import { FIREBASE_PROJECT_ID, FIRESTORE_DATABASE_ID } from '../lib/firebase';

export const DeploymentGuide: React.FC = () => {
  return (
    <div className="arena-card rounded-2xl p-6 sm:p-8 space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-[#172033]">
          Firebase Spark (Үнэгүй) & Hosting байршуулах заавар
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Төслийг ZIP хэлбэрээр татаж аваад Node.js сервергүйгээр Firebase Hosting
          дээр үнэгүй байршуулах алхмууд.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4">
          <p className="text-slate-500 font-semibold">Firebase Project ID</p>
          <p className="font-mono font-bold text-[#7C3AED] mt-1">
            {FIREBASE_PROJECT_ID}
          </p>
        </div>
        <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4">
          <p className="text-slate-500 font-semibold">Firestore Database ID</p>
          <p className="font-mono font-bold text-cyan-700 mt-1">
            {FIRESTORE_DATABASE_ID}
          </p>
        </div>
      </div>

      <ol className="space-y-4 text-sm text-slate-700 list-decimal pl-5 leading-relaxed">
        <li>
          <strong className="text-[#172033]">Төслийг ZIP-ээр татах:</strong> AI Studio
          дээрх Export / Download ZIP товчоор бүх эх кодыг компьютертоо татаж
          задлана.
        </li>
        <li>
          <strong className="text-[#172033]">Firebase Console тохиргоо:</strong>{' '}
          <code className="font-mono text-[#7C3AED] bg-violet-50 px-1.5 py-0.5 rounded">
            Authentication → Sign-in method
          </code>{' '}
          хэсэгт Google нэвтрэлтийг идэвхтэй эсэхийг шалгаж, өөрийн домэйнийг
          Authorized domains дотор нэмнэ.
        </li>
        <li>
          <strong className="text-[#172033]">Хамаарал суулгах ба Build хийх:</strong>{' '}
          <pre className="mt-2 rounded-xl bg-slate-900 border border-slate-800 p-3 font-mono text-xs text-cyan-200 overflow-x-auto">
{`npm install
npm run build`}
          </pre>
        </li>
        <li>
          <strong className="text-[#172033]">Firebase Hosting руу илгээх:</strong>{' '}
          <pre className="mt-2 rounded-xl bg-slate-900 border border-slate-800 p-3 font-mono text-xs text-cyan-200 overflow-x-auto">
{`npm install -g firebase-tools
firebase login
firebase use ${FIREBASE_PROJECT_ID}
firebase deploy --only hosting,firestore:rules`}
          </pre>
        </li>
      </ol>
    </div>
  );
};
