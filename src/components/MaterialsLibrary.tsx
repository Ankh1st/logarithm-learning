import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Download,
  ExternalLink,
  FileArchive,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Link2,
  Presentation,
  RotateCcw,
  Search,
  Video,
} from 'lucide-react';
import { sanitizeUrl } from '../lib/firebase';
import { GradeNumber, MaterialFileType, MaterialItem } from '../types/lms';

interface MaterialsLibraryProps {
  materials: MaterialItem[];
  fixedGrade?: GradeNumber;
  loading?: boolean;
  externalGrade?: number;
  viewedIds?: string[];
  onOpenMaterial?: (item: MaterialItem) => void;
}

type TypeFilterValue =
  | 'ALL'
  | 'PDF'
  | 'WORD'
  | 'PPT_GROUP'
  | 'IMAGE'
  | 'VIDEO'
  | 'LINK'
  | 'DOWNLOAD_GROUP';

const TYPE_FILTER_OPTIONS: { value: TypeFilterValue; label: string }[] = [
  { value: 'ALL', label: 'Бүх төрөл' },
  { value: 'PDF', label: 'PDF баримт' },
  { value: 'WORD', label: 'Word (DOC / DOCX)' },
  { value: 'PPT_GROUP', label: 'PowerPoint (PPT / PPTX)' },
  { value: 'IMAGE', label: 'Зураг (Image)' },
  { value: 'VIDEO', label: 'Видео (Video)' },
  { value: 'LINK', label: 'Гадаад вэб холбоос' },
  { value: 'DOWNLOAD_GROUP', label: 'Татах нөөц (Download / ZIP)' },
];

const FILE_TYPE_META: Record<
  MaterialFileType,
  {
    label: string;
    icon: React.ReactNode;
    badgeClass: string;
    bannerBg: string;
    actionText: string;
  }
> = {
  PDF: {
    label: 'PDF баримт',
    icon: <FileText className="w-4 h-4 text-rose-600" />,
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    bannerBg: 'from-rose-50 via-cyan-50/40 to-white',
    actionText: 'Нээх / Татах',
  },
  DOC: {
    label: 'Word баримт',
    icon: <FileSpreadsheet className="w-4 h-4 text-blue-600" />,
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    bannerBg: 'from-blue-50 via-cyan-50/40 to-white',
    actionText: 'Татах / Нээх',
  },
  DOCX: {
    label: 'Word баримт',
    icon: <FileSpreadsheet className="w-4 h-4 text-blue-600" />,
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    bannerBg: 'from-blue-50 via-cyan-50/40 to-white',
    actionText: 'Татах / Нээх',
  },
  PPT: {
    label: 'PowerPoint үзүүлэн',
    icon: <Presentation className="w-4 h-4 text-amber-600" />,
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    bannerBg: 'from-amber-50 via-cyan-50/40 to-white',
    actionText: 'Үзүүлэн нээх',
  },
  PPTX: {
    label: 'PowerPoint үзүүлэн',
    icon: <Presentation className="w-4 h-4 text-amber-600" />,
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    bannerBg: 'from-amber-50 via-cyan-50/40 to-white',
    actionText: 'Үзүүлэн нээх',
  },
  IMAGE: {
    label: 'Зураг',
    icon: <ImageIcon className="w-4 h-4 text-cyan-600" />,
    badgeClass: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    bannerBg: 'from-cyan-50 via-sky-50 to-white',
    actionText: 'Зураг үзэх',
  },
  VIDEO: {
    label: 'Видео хичээл',
    icon: <Video className="w-4 h-4 text-[#7C3AED]" />,
    badgeClass: 'bg-violet-50 text-[#7C3AED] border-violet-200',
    bannerBg: 'from-violet-50 via-cyan-50/40 to-white',
    actionText: 'Видео үзэх',
  },
  ZIP: {
    label: 'ZIP багц',
    icon: <FileArchive className="w-4 h-4 text-[#10B981]" />,
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    bannerBg: 'from-emerald-50 via-cyan-50/40 to-white',
    actionText: 'Багц татах',
  },
  DOWNLOAD: {
    label: 'Татах нөөц',
    icon: <Download className="w-4 h-4 text-[#10B981]" />,
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    bannerBg: 'from-emerald-50 via-cyan-50/40 to-white',
    actionText: 'Файл татах',
  },
  LINK: {
    label: 'Гадаад холбоос',
    icon: <Link2 className="w-4 h-4 text-sky-600" />,
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
    bannerBg: 'from-sky-50 via-cyan-50/40 to-white',
    actionText: 'Холбоос нээх',
  },
};

function matchesTypeFilter(fileType: MaterialFileType, filter: TypeFilterValue): boolean {
  if (filter === 'ALL') return true;
  if (filter === 'WORD') return fileType === 'DOC' || fileType === 'DOCX';
  if (filter === 'PPT_GROUP') return fileType === 'PPT' || fileType === 'PPTX';
  if (filter === 'DOWNLOAD_GROUP') return fileType === 'DOWNLOAD' || fileType === 'ZIP';
  return fileType === filter;
}

export const MaterialsLibrary: React.FC<MaterialsLibraryProps> = ({
  materials,
  fixedGrade,
  loading = false,
  externalGrade,
  viewedIds = [],
  onOpenMaterial,
}) => {
  const [gradeFilter, setGradeFilter] = useState<number>(
    fixedGrade ?? externalGrade ?? 0
  );
  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');
  const [topicFilter, setTopicFilter] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<TypeFilterValue>('ALL');
  const [search, setSearch] = useState('');
  const [brokenThumbs, setBrokenThumbs] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!fixedGrade && typeof externalGrade === 'number') {
      setGradeFilter(externalGrade);
      setSubjectFilter('ALL');
      setTopicFilter('ALL');
    }
  }, [externalGrade, fixedGrade]);

  const effectiveGrade = fixedGrade || gradeFilter;

  // Defensive filter: only display published materials to students
  const publishedMaterials = useMemo(
    () => materials.filter((m) => m.published === true),
    [materials]
  );

  const availableSubjects = useMemo(() => {
    const set = new Set<string>();
    publishedMaterials
      .filter((m) => (effectiveGrade === 0 ? true : m.grade === effectiveGrade))
      .forEach((m) => {
        if (m.subject?.trim()) set.add(m.subject.trim());
      });
    return Array.from(set).sort();
  }, [publishedMaterials, effectiveGrade]);

  const availableTopics = useMemo(() => {
    const set = new Set<string>();
    publishedMaterials
      .filter((m) => (effectiveGrade === 0 ? true : m.grade === effectiveGrade))
      .filter((m) =>
        subjectFilter === 'ALL'
          ? true
          : (m.subject?.trim() || '') === subjectFilter
      )
      .forEach((m) => {
        if (m.topic?.trim()) set.add(m.topic.trim());
      });
    return Array.from(set).sort();
  }, [publishedMaterials, effectiveGrade, subjectFilter]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return publishedMaterials
      .filter((m) => (effectiveGrade === 0 ? true : m.grade === effectiveGrade))
      .filter((m) =>
        subjectFilter === 'ALL'
          ? true
          : (m.subject?.trim() || '') === subjectFilter
      )
      .filter((m) => (topicFilter === 'ALL' ? true : m.topic === topicFilter))
      .filter((m) => matchesTypeFilter(m.fileType, typeFilter))
      .filter((m) =>
        q
          ? m.title.toLowerCase().includes(q) ||
            m.topic.toLowerCase().includes(q) ||
            (m.subject || '').toLowerCase().includes(q) ||
            m.description.toLowerCase().includes(q)
          : true
      );
  }, [
    publishedMaterials,
    effectiveGrade,
    subjectFilter,
    topicFilter,
    typeFilter,
    search,
  ]);

  const hasActiveFilters =
    (!fixedGrade && gradeFilter !== 0) ||
    subjectFilter !== 'ALL' ||
    topicFilter !== 'ALL' ||
    typeFilter !== 'ALL' ||
    search.trim() !== '';

  const resetFilters = () => {
    if (!fixedGrade) setGradeFilter(0);
    setSubjectFilter('ALL');
    setTopicFilter('ALL');
    setTypeFilter('ALL');
    setSearch('');
  };

  if (loading) {
    return (
      <div className="arena-card rounded-2xl p-10 text-center text-sm text-slate-500">
        Нэмэлт материалуудыг ачаалж байна...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Filter Toolbar (Cyan Color-Coded) */}
      <div className="arena-card rounded-2xl p-4 sm:p-5 space-y-4 bg-gradient-to-r from-cyan-50/55 via-white to-white">
        {!fixedGrade && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setGradeFilter(0);
                setSubjectFilter('ALL');
                setTopicFilter('ALL');
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                gradeFilter === 0
                  ? 'bg-[#06B6D4] text-white shadow-sm shadow-cyan-500/25'
                  : 'bg-white border border-slate-200 text-slate-700 hover:border-[#06B6D4]'
              }`}
            >
              Бүх анги (4–9)
            </button>
            {([4, 5, 6, 7, 8, 9] as GradeNumber[]).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => {
                  setGradeFilter(g);
                  setSubjectFilter('ALL');
                  setTopicFilter('ALL');
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  gradeFilter === g
                    ? 'bg-[#06B6D4] text-white shadow-sm shadow-cyan-500/25'
                    : 'bg-white border border-slate-200 text-slate-700 hover:border-[#06B6D4]'
                }`}
              >
                {g}-р анги
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {availableSubjects.length > 0 && (
            <select
              value={subjectFilter}
              onChange={(e) => {
                setSubjectFilter(e.target.value);
                setTopicFilter('ALL');
              }}
              className="rounded-xl bg-white border border-slate-200 px-3 py-2.5 text-sm font-medium text-[#172033] focus:outline-none focus:border-[#06B6D4]"
              aria-label="Судлагдахуунаар шүүх"
            >
              <option value="ALL">Бүх судлагдахуун</option>
              {availableSubjects.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
          )}

          <select
            value={topicFilter}
            onChange={(e) => setTopicFilter(e.target.value)}
            className="rounded-xl bg-white border border-slate-200 px-3 py-2.5 text-sm font-medium text-[#172033] focus:outline-none focus:border-[#06B6D4]"
            aria-label="Сэдвээр шүүх"
          >
            <option value="ALL">Бүх сэдэв</option>
            {availableTopics.map((topic) => (
              <option key={topic} value={topic}>
                {topic}
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as TypeFilterValue)}
            className="rounded-xl bg-white border border-slate-200 px-3 py-2.5 text-sm font-medium text-[#172033] focus:outline-none focus:border-[#06B6D4]"
            aria-label="Төрлөөр шүүх"
          >
            {TYPE_FILTER_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <div
            className={`relative ${
              availableSubjects.length === 0 ? 'lg:col-span-2' : ''
            }`}
          >
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Гарчиг, сэдвээр хайх..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-[#172033] placeholder:text-slate-400 focus:outline-none focus:border-[#06B6D4]"
            />
          </div>
        </div>
      </div>

      {/* Results Grid or Friendly Empty State */}
      {filtered.length === 0 ? (
        <div className="arena-card rounded-2xl p-10 text-center space-y-4 bg-gradient-to-b from-cyan-50/40 via-white to-white">
          <div className="w-12 h-12 rounded-2xl bg-cyan-50 border border-cyan-200 flex items-center justify-center mx-auto text-[#06B6D4]">
            <FolderOpen className="w-6 h-6" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h3 className="font-display text-lg font-bold text-[#172033]">
              {publishedMaterials.length === 0
                ? 'Одоогоор нийтлэгдсэн нэмэлт материал алга байна'
                : 'Хайлтад тохирох нэмэлт материал олдсонгүй'}
            </h3>
            <p className="text-sm text-slate-500">
              {publishedMaterials.length === 0
                ? 'Багш шинэ гарын авлага, үзүүлэн эсвэл дасгалын материал нэмэх үед энд автоматаар харагдана.'
                : 'Анги, сэдэв эсвэл файлын төрлийн шүүлтүүрийг өөрчилж дахин оролдоно уу.'}
            </p>
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-cyan-300 bg-cyan-50 text-xs font-bold text-cyan-800 hover:bg-cyan-100 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Шүүлтүүр цэвэрлэх
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((item) => {
            const meta = FILE_TYPE_META[item.fileType] || FILE_TYPE_META.LINK;
            const safeUrl = sanitizeUrl(item.url);
            const rawPreview =
              sanitizeUrl(item.thumbnailUrl) ||
              (item.fileType === 'IMAGE' ? safeUrl : undefined);
            const showPreviewImg = Boolean(rawPreview && !brokenThumbs[item.id]);

            return (
              <article
                key={item.id}
                className="group arena-card rounded-2xl overflow-hidden flex flex-col justify-between bg-white"
              >
                <div>
                  {/* Thumbnail or Fallback Banner */}
                  {showPreviewImg && rawPreview ? (
                    <div className="aspect-[16/9] bg-slate-100 overflow-hidden relative border-b border-slate-100">
                      <img
                        src={rawPreview}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setBrokenThumbs((prev) => ({
                            ...prev,
                            [item.id]: true,
                          }))
                        }
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                      <span
                        className={`absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-mono font-bold shadow-sm backdrop-blur-sm ${meta.badgeClass}`}
                      >
                        {meta.icon}
                        {item.fileType}
                      </span>
                      <span className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-[#172033]/85 text-white text-[11px] font-mono font-bold">
                        {item.grade}-р анги
                      </span>
                    </div>
                  ) : (
                    <div
                      className={`px-6 pt-5 pb-4 bg-gradient-to-r ${meta.bannerBg} border-b border-slate-100 flex items-center justify-between gap-3`}
                    >
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-mono font-bold ${meta.badgeClass}`}
                      >
                        {meta.icon}
                        {item.fileType} · {meta.label}
                      </span>
                      <span className="text-xs font-mono font-bold text-[#172033]">
                        {item.grade}-р анги
                      </span>
                    </div>
                  )}

                  <div className="p-6 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                      {item.subject && (
                        <>
                          <span className="font-semibold text-cyan-700">
                            {item.subject}
                          </span>
                          <span aria-hidden="true">·</span>
                        </>
                      )}
                      <span className="truncate max-w-[220px]">{item.topic}</span>
                    </div>

                    <h3 className="font-display text-lg font-bold text-[#172033] leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed line-clamp-3">
                      {item.description}
                    </p>
                  </div>
                </div>

                <div className="px-6 pb-5 pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
                    <Calendar className="w-3.5 h-3.5 text-[#06B6D4]" />
                    <span>{item.uploadDate}</span>
                    {viewedIds.includes(item.id) && (
                      <span className="inline-flex items-center gap-1 font-sans font-bold text-[#10B981]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Үзсэн
                      </span>
                    )}
                  </div>

                  {safeUrl ? (
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => onOpenMaterial?.(item)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#06B6D4] to-blue-600 text-white font-semibold text-xs shadow-sm shadow-cyan-500/20 hover:brightness-105 transition-all whitespace-nowrap shrink-0"
                    >
                      {item.fileType === 'LINK' || item.fileType === 'VIDEO' ? (
                        <ExternalLink className="w-3.5 h-3.5" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      {meta.actionText}
                    </a>
                  ) : (
                    <span className="text-xs text-slate-400">Холбоосгүй</span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
