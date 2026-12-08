import React from 'react';
import { DEFAULT_SITE_SETTINGS } from '../data/sampleCurriculum';
import { GradeNumber, SiteSettings } from '../types/lms';
import { ActivePage } from './Navbar';

interface FooterProps {
  onNavigate: (page: ActivePage) => void;
  onSelectGrade: (grade: GradeNumber) => void;
  siteSettings?: SiteSettings;
}

export const Footer: React.FC<FooterProps> = ({
  onNavigate,
  onSelectGrade,
  siteSettings = DEFAULT_SITE_SETTINGS,
}) => {
  const grades: GradeNumber[] =
    siteSettings.enabledGrades.length > 0
      ? siteSettings.enabledGrades
      : [4, 5, 6, 7, 8, 9];

  const go = (page: ActivePage) => {
    onNavigate(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="border-t border-slate-200 bg-white mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
          <div>
            <h3 className="font-display text-lg font-extrabold bg-gradient-to-r from-[#7C3AED] via-[#2563EB] to-[#06B6D4] bg-clip-text text-transparent mb-2">
              LOGARITHM LEARNING
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed max-w-sm">
              {siteSettings.schoolName}-ийн 4–9 дүгээр ангийн сурагчдад зориулсан
              мэдээлэл зүй, кодчилол, алгоритмын орчин үеийн цахим сургалтын орчин.
            </p>
          </div>

          <div>
            <h4 className="text-sm font-bold text-[#172033] mb-3">
              Ангиудын хөтөлбөр
            </h4>
            <div className="grid grid-cols-3 gap-2">
              {grades.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => {
                    onSelectGrade(g);
                    go('grades');
                  }}
                  className="text-left text-sm font-medium text-slate-600 hover:text-[#7C3AED] transition-colors py-1 cursor-pointer"
                >
                  {g}-р анги
                </button>
              ))}
            </div>
          </div>

          <div>
            <h4 className="text-sm font-bold text-[#172033] mb-3">
              Платформын хэсгүүд
            </h4>
            <ul className="space-y-2 text-sm text-slate-600">
              <li>
                <button
                  type="button"
                  onClick={() => go('dashboard')}
                  className="hover:text-[#7C3AED] font-medium transition-colors cursor-pointer"
                >
                  Суралцах самбар ба Нэмэлт материал
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => go('simulators')}
                  className="hover:text-[#06B6D4] font-medium transition-colors cursor-pointer"
                >
                  Интерактив симуляторууд
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => go('challenges')}
                  className="hover:text-[#EC4899] font-medium transition-colors cursor-pointer"
                >
                  Challenge Төв
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => go('parent')}
                  className="hover:text-[#10B981] font-medium transition-colors cursor-pointer"
                >
                  Эцэг эхийн тайлан шалгах
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => go('admin')}
                  className="hover:text-[#F59E0B] font-medium transition-colors cursor-pointer"
                >
                  Багш ба Админ удирдлага
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>
            © {new Date().getFullYear()} {siteSettings.schoolName} ({siteSettings.academicYear}) — LOGARITHM LEARNING
          </p>
          <p>Сурагчдад бүртгэл шаардахгүй нээлттэй · Firebase Architecture</p>
        </div>
      </div>
    </footer>
  );
};
