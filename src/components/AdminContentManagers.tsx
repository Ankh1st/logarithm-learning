import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  EyeOff,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { GENERATED_IMAGES } from '../data/sampleCurriculum';
import { sanitizeUrl } from '../lib/firebase';
import {
  createOrUpdateChallenge,
  createOrUpdateMaterial,
  deleteChallengeById,
  deleteMaterialById,
  toggleChallengePublished,
  toggleMaterialPublished,
} from '../services/lmsService';
import {
  ChallengeCategory,
  ChallengeFormat,
  ChallengeItem,
  DifficultyLevel,
  GradeNumber,
  MaterialFileType,
  MaterialItem,
} from '../types/lms';
import {
  CHALLENGE_CATEGORY_LIST,
  CHALLENGE_CATEGORY_MAP,
  CHALLENGE_FORMAT_LABELS,
} from '../utils/challengeHelpers';
import { ChallengeRunnerModal } from './ChallengeRunnerModal';

// ============================================================================
// 1. ADDITIONAL MATERIALS MANAGER
// ============================================================================
interface MaterialsManagerProps {
  uid: string;
  materials: MaterialItem[];
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
}

const MATERIAL_SUBJECT_PRESETS = [
  'Мэдээлэл зүй',
  'Алгоритм ба Кодчилол',
  'Бүтээлч кодчилол',
  'Компьютерийн систем',
  'Вэб хөгжүүлэлт',
  'Програмчлал (Python)',
  'Алгоритм ба Өгөгдлийн бүтэц',
  'Дижитал бичиг үсэг',
];

const MATERIAL_TOPIC_SUGGESTIONS = [
  'Алгоритм ба Дараалал',
  'Блок кодчилол',
  'Нөхцөлт логик',
  'Scratch тоглоом',
  'Хоёртын тоолол',
  'Вэб технологи',
  'Логик хэлхээ',
  'Python програмчлал',
  'Алгоритмын үнэлгээ O(log n)',
];

const MATERIAL_TYPE_OPTIONS: { value: MaterialFileType; label: string }[] = [
  { value: 'PDF', label: 'PDF баримт (.pdf)' },
  { value: 'DOCX', label: 'Word баримт (.docx)' },
  { value: 'DOC', label: 'Word баримт (.doc)' },
  { value: 'PPTX', label: 'PowerPoint үзүүлэн (.pptx)' },
  { value: 'PPT', label: 'PowerPoint үзүүлэн (.ppt)' },
  { value: 'IMAGE', label: 'Зураг (Image)' },
  { value: 'VIDEO', label: 'Видео хичээл (Video)' },
  { value: 'LINK', label: 'Гадаад вэб холбоос (External link)' },
  { value: 'DOWNLOAD', label: 'Татах нөөц файл (Downloadable)' },
  { value: 'ZIP', label: 'Архив багц (.zip)' },
];

const THUMBNAIL_PRESETS: { label: string; url: string }[] = [
  { label: 'Блок кодчилол', url: GENERATED_IMAGES.blocks },
  { label: 'Симулятор лаб', url: GENERATED_IMAGES.simLab },
  { label: 'Алгоритм', url: GENERATED_IMAGES.algoCore },
  { label: 'Сургалтын орчин', url: GENERATED_IMAGES.heroBright },
  { label: 'Ололт ба Шагнал', url: GENERATED_IMAGES.trophyLab },
];

const createEmptyMaterial = (): Omit<
  MaterialItem,
  'id' | 'createdAt' | 'updatedAt' | 'authorUid'
> => ({
  grade: 4,
  subject: 'Мэдээлэл зүй',
  topic: 'Алгоритм ба Дараалал',
  fileType: 'PDF',
  title: '',
  description: '',
  url: '',
  thumbnailUrl: GENERATED_IMAGES.blocks,
  uploadDate: new Date().toISOString().slice(0, 10),
  published: true,
});

export const AdminMaterialsManager: React.FC<MaterialsManagerProps> = ({
  uid,
  materials,
  onRefresh,
  onFeedback,
  onError,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(createEmptyMaterial);
  const [customSubjectMode, setCustomSubjectMode] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewThumbBroken, setPreviewThumbBroken] = useState(false);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [gradeFilter, setGradeFilter] = useState<number>(0);
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const availableSubjects = useMemo(() => {
    const set = new Set<string>(MATERIAL_SUBJECT_PRESETS);
    materials.forEach((m) => {
      if (m.subject?.trim()) set.add(m.subject.trim());
    });
    return Array.from(set).sort();
  }, [materials]);

  const openNewForm = () => {
    setEditingId(null);
    setForm(createEmptyMaterial());
    setCustomSubjectMode(false);
    setPreviewOpen(false);
    setPreviewThumbBroken(false);
    setFormError('');
    setShowForm(true);
  };

  const handleEdit = (m: MaterialItem) => {
    const currentSubject = m.subject?.trim() || 'Мэдээлэл зүй';
    setEditingId(m.id);
    setForm({
      grade: m.grade,
      subject: currentSubject,
      topic: m.topic,
      fileType: m.fileType,
      title: m.title,
      description: m.description,
      url: m.url,
      thumbnailUrl: m.thumbnailUrl || '',
      uploadDate: m.uploadDate,
      published: m.published,
    });
    setCustomSubjectMode(!MATERIAL_SUBJECT_PRESETS.includes(currentSubject));
    setPreviewOpen(false);
    setPreviewThumbBroken(false);
    setFormError('');
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const validUrl = sanitizeUrl(form.url);
    if (!validUrl) {
      setFormError(
        'Файлын эсвэл Google Drive-ийн хүчинтэй холбоос (https://...) оруулна уу.'
      );
      return;
    }

    const rawThumb = form.thumbnailUrl?.trim() || '';
    const validThumb = rawThumb ? sanitizeUrl(rawThumb) : undefined;
    if (rawThumb && !validThumb) {
      setFormError(
        'Урьдчилан харах зургийн URL хаяг буруу байна (https://... эсвэл /... хэлбэртэй оруулна уу).'
      );
      return;
    }

    if (!form.subject?.trim()) {
      setFormError('Хичээл / судлагдахуун сонгох эсвэл бичнэ үү.');
      return;
    }

    setSaving(true);
    try {
      await createOrUpdateMaterial(
        editingId,
        {
          ...form,
          subject: form.subject.trim(),
          topic: form.topic.trim(),
          url: validUrl,
          thumbnailUrl: validThumb || '',
        },
        uid
      );
      onFeedback(
        editingId
          ? 'Нэмэлт материал амжилттай шинэчлэгдлээ.'
          : 'Шинэ нэмэлт материал амжилттай нэмэгдлээ.'
      );
      setShowForm(false);
      setEditingId(null);
      setForm(createEmptyMaterial());
      await onRefresh();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Материал хадгалахад алдаа гарлаа.';
      setFormError(msg);
      onError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (m: MaterialItem) => {
    setBusyId(m.id);
    try {
      await toggleMaterialPublished(m);
      onFeedback(
        m.published
          ? `"${m.title}" материал ноорог руу шилжлээ.`
          : `"${m.title}" материал амжилттай нийтлэгдлээ.`
      );
      await onRefresh();
    } catch (err) {
      onError(
        err instanceof Error ? err.message : 'Төлөв өөрчлөхөд алдаа гарлаа.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await deleteMaterialById(id);
      setConfirmDeleteId(null);
      onFeedback('Материал амжилттай устгагдлаа.');
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Устгах үед алдаа гарлаа.');
    } finally {
      setBusyId(null);
    }
  };

  const filteredMaterials = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return materials.filter((m) => {
      const matchGrade = gradeFilter === 0 || m.grade === gradeFilter;
      const matchType = typeFilter === 'ALL' || m.fileType === typeFilter;
      const matchSubject =
        subjectFilter === 'ALL' ||
        (m.subject?.trim() || 'Мэдээлэл зүй') === subjectFilter;
      const matchSearch =
        !q ||
        m.title.toLowerCase().includes(q) ||
        m.topic.toLowerCase().includes(q) ||
        (m.subject || '').toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q);
      return matchGrade && matchType && matchSubject && matchSearch;
    });
  }, [materials, gradeFilter, typeFilter, subjectFilter, searchQuery]);

  const isDriveUrl = form.url.toLowerCase().includes('drive.google.com');
  const previewThumbUrl =
    sanitizeUrl(form.thumbnailUrl) ||
    (form.fileType === 'IMAGE' ? sanitizeUrl(form.url) : undefined);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-[#172033]">
            Нэмэлт материалын сан ({materials.length})
          </h2>
          <p className="text-xs text-slate-500">
            Үнэгүй Spark багцад PDF, Word, PowerPoint, зураг, видео, татах нөөц,
            ZIP болон Google Drive холбоосыг зурган тайлбартайгаар удирдана.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewForm}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#06B6D4] to-blue-600 text-white font-semibold text-sm shadow-sm hover:brightness-105 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Материал нэмэх
        </button>
      </div>

      {/* Filters */}
      <div className="arena-card rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setGradeFilter(0)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
              gradeFilter === 0
                ? 'bg-[#06B6D4] text-white'
                : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            Бүх анги
          </button>
          {[4, 5, 6, 7, 8, 9].map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGradeFilter(g)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                gradeFilter === g
                  ? 'bg-[#06B6D4] text-white'
                  : 'bg-white border border-slate-200 text-slate-700'
              }`}
            >
              {g}-р анги
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs font-semibold text-[#172033]"
            aria-label="Хичээлээр шүүх"
          >
            <option value="ALL">Бүх судлагдахуун</option>
            {availableSubjects.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs font-semibold text-[#172033]"
            aria-label="Төрлөөр шүүх"
          >
            <option value="ALL">Бүх файлын төрөл</option>
            {MATERIAL_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Гарчиг, сэдвээр хайх..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-[#172033]"
            />
          </div>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="arena-card rounded-2xl p-6 space-y-4"
        >
          <h3 className="font-display text-lg font-bold text-[#172033]">
            {editingId ? 'Материал засах' : 'Шинэ нэмэлт материал'}
          </h3>

          {formError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-700 font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Анги
              </label>
              <select
                value={form.grade}
                onChange={(e) =>
                  setForm({
                    ...form,
                    grade: Number(e.target.value) as GradeNumber,
                  })
                }
                className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
              >
                {[4, 5, 6, 7, 8, 9].map((g) => (
                  <option key={g} value={g}>
                    {g}-р анги
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-600">
                  Судлагдахуун (Subject)
                </label>
                <button
                  type="button"
                  onClick={() => setCustomSubjectMode((prev) => !prev)}
                  className="text-[11px] font-bold text-[#06B6D4] hover:underline cursor-pointer"
                >
                  {customSubjectMode ? 'Жагсаалтаас' : 'Өөрөө бичих'}
                </button>
              </div>
              {customSubjectMode ? (
                <input
                  required
                  maxLength={100}
                  value={form.subject || ''}
                  onChange={(e) =>
                    setForm({ ...form, subject: e.target.value })
                  }
                  placeholder="Жишээ: Роботик, Кодчилол"
                  className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
                />
              ) : (
                <select
                  value={form.subject || 'Мэдээлэл зүй'}
                  onChange={(e) =>
                    setForm({ ...form, subject: e.target.value })
                  }
                  className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
                >
                  {MATERIAL_SUBJECT_PRESETS.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Сэдэв (Topic)
              </label>
              <input
                required
                list="material-topic-suggestions"
                maxLength={100}
                value={form.topic}
                onChange={(e) => setForm({ ...form, topic: e.target.value })}
                placeholder="Жишээ: Хоёртын тоолол"
                className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
              />
              <datalist id="material-topic-suggestions">
                {MATERIAL_TOPIC_SUGGESTIONS.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Материалын төрөл
              </label>
              <select
                value={form.fileType}
                onChange={(e) =>
                  setForm({
                    ...form,
                    fileType: e.target.value as MaterialFileType,
                  })
                }
                className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
              >
                {MATERIAL_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Огноо
              </label>
              <input
                required
                type="date"
                value={form.uploadDate}
                onChange={(e) =>
                  setForm({ ...form, uploadDate: e.target.value })
                }
                className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Гарчиг
            </label>
            <input
              required
              maxLength={160}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Жишээ нь: 6-р ангийн Хоёртын тооллын гарын авлага"
              className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Тайлбар
            </label>
            <textarea
              required
              rows={2}
              maxLength={800}
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              placeholder="Материалын агуулга болон сурагчдад өгөх чиглүүлгийг товч бичнэ үү..."
              className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-600">
                  Google Drive / Файлын эсвэл гадаад URL хаяг
                </label>
                {isDriveUrl && (
                  <span className="text-[11px] font-bold text-[#10B981]">
                    Google Drive холбоос танигдлаа
                  </span>
                )}
              </div>
              <input
                required
                maxLength={1000}
                value={form.url}
                onChange={(e) => setForm({ ...form, url: e.target.value })}
                placeholder="https://drive.google.com/file/d/... эсвэл https://..."
                className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Зөвлөмж: Төлбөртэй хадгалалт шаардахгүй. Google Drive файлаа
                &quot;Anyone with the link → Viewer&quot; болгоод энд хуулна уу.
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-600">
                  Урьдчилан харах зураг / Thumbnail URL (заавал биш)
                </label>
                {form.thumbnailUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setForm({ ...form, thumbnailUrl: '' });
                      setPreviewThumbBroken(false);
                    }}
                    className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                  >
                    Цэвэрлэх
                  </button>
                )}
              </div>
              <input
                maxLength={1000}
                value={form.thumbnailUrl || ''}
                onChange={(e) => {
                  setForm({ ...form, thumbnailUrl: e.target.value });
                  setPreviewThumbBroken(false);
                }}
                placeholder="https://... эсвэл доорх бэлэн зургаас сонгох"
                className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
              />
              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                <span className="text-[11px] text-slate-500 mr-1">
                  Бэлэн зураг:
                </span>
                {THUMBNAIL_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setForm({ ...form, thumbnailUrl: preset.url });
                      setPreviewThumbBroken(false);
                    }}
                    className={`px-2 py-0.5 rounded-lg text-[11px] font-medium border cursor-pointer ${
                      form.thumbnailUrl === preset.url
                        ? 'bg-cyan-50 border-[#06B6D4] text-cyan-800 font-bold'
                        : 'bg-white border-slate-200 text-slate-600 hover:border-cyan-300'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {previewOpen && (
            <div className="rounded-2xl bg-cyan-50/70 border border-cyan-200 p-4 sm:p-5 space-y-3">
              <p className="text-xs text-cyan-800 font-bold">
                Сурагчдад харагдах байдал (Нийтлэхийн өмнөх харагдац)
              </p>
              <div className="max-w-sm rounded-2xl bg-white border border-slate-200 overflow-hidden shadow-sm flex flex-col">
                {previewThumbUrl && !previewThumbBroken ? (
                  <div className="aspect-[16/9] bg-slate-100 overflow-hidden relative">
                    <img
                      src={previewThumbUrl}
                      alt={form.title || 'Урьдчилан харах зураг'}
                      referrerPolicy="no-referrer"
                      onError={() => setPreviewThumbBroken(true)}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-white/95 text-[11px] font-mono font-bold text-cyan-700 shadow-sm">
                      {form.fileType}
                    </span>
                  </div>
                ) : (
                  <div className="h-24 bg-gradient-to-r from-cyan-50 to-blue-50 flex items-center justify-center gap-2 text-xs text-cyan-700 font-semibold border-b border-slate-100">
                    <ImageIcon className="w-4 h-4" />
                    <span>{form.fileType} · Зураг сонгоогүй</span>
                  </div>
                )}
                <div className="p-4 space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                    <span className="font-bold text-cyan-700">
                      {form.grade}-р анги
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{form.subject || 'Мэдээлэл зүй'}</span>
                    <span aria-hidden="true">·</span>
                    <span>{form.topic || 'Ерөнхий'}</span>
                  </div>
                  <p className="font-display text-base font-bold text-[#172033]">
                    {form.title || 'Гарчиг оруулаагүй'}
                  </p>
                  <p className="text-xs text-slate-600 line-clamp-3">
                    {form.description || 'Тайлбар оруулаагүй'}
                  </p>
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 font-mono">
                      <Calendar className="w-3 h-3 text-[#06B6D4]" />
                      {form.uploadDate}
                    </span>
                    {sanitizeUrl(form.url) ? (
                      <a
                        href={sanitizeUrl(form.url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gradient-to-r from-[#06B6D4] to-blue-600 text-white text-[11px] font-semibold"
                      >
                        <Download className="w-3 h-3" />
                        Холбоос шалгах
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      <span className="text-[11px] text-rose-600">
                        URL оруулаагүй
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
            <label className="inline-flex items-center gap-2 text-sm font-medium text-[#172033] cursor-pointer">
              <input
                type="checkbox"
                checked={form.published}
                onChange={(e) =>
                  setForm({ ...form, published: e.target.checked })
                }
                className="accent-[#06B6D4]"
              />
              Шууд нийтлэх
            </label>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setPreviewOpen((p) => !p)}
                className="px-4 py-2 rounded-xl border border-cyan-300 bg-cyan-50 text-xs font-semibold text-cyan-800 cursor-pointer"
              >
                {previewOpen
                  ? 'Урьдчилан харахыг хаах'
                  : 'Нийтлэхийн өмнө харах'}
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600 cursor-pointer"
              >
                Болих
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-gradient-to-r from-[#06B6D4] to-blue-600 text-white font-semibold text-xs disabled:opacity-50 cursor-pointer"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {saving ? 'Хадгалж байна...' : 'Хадгалах'}
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="arena-card rounded-2xl p-6">
        {filteredMaterials.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-6">
            Сонгосон шүүлтүүрт тохирох нэмэлт материал алга байна.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3">Зураг</th>
                  <th className="py-2 pr-4">Анги</th>
                  <th className="py-2 pr-4">Төрөл</th>
                  <th className="py-2 pr-4">Гарчиг</th>
                  <th className="py-2 pr-4">Судлагдахуун / Сэдэв</th>
                  <th className="py-2 pr-4">Төлөв</th>
                  <th className="py-2 text-right">Үйлдэл</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMaterials.map((m) => {
                  const safeThumb =
                    sanitizeUrl(m.thumbnailUrl) ||
                    (m.fileType === 'IMAGE' ? sanitizeUrl(m.url) : undefined);
                  const safeLink = sanitizeUrl(m.url);
                  return (
                    <tr key={m.id} className="text-[#172033]">
                      <td className="py-2.5 pr-3">
                        {safeThumb ? (
                          <img
                            src={safeThumb}
                            alt={m.title}
                            referrerPolicy="no-referrer"
                            className="w-12 h-8 rounded-lg object-cover border border-slate-200 bg-slate-100"
                          />
                        ) : (
                          <div className="w-12 h-8 rounded-lg border border-slate-200 bg-cyan-50 flex items-center justify-center text-cyan-700">
                            <ImageIcon className="w-3.5 h-3.5" />
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 pr-4 font-mono whitespace-nowrap">
                        {m.grade}-р анги
                      </td>
                      <td className="py-2.5 pr-4 font-mono font-bold text-cyan-700">
                        {m.fileType}
                      </td>
                      <td className="py-2.5 pr-4 font-semibold">
                        <div className="flex items-center gap-1.5">
                          <span>{m.title}</span>
                          {safeLink && (
                            <a
                              href={safeLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Холбоос нээх"
                              className="text-cyan-600 hover:text-cyan-800"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 pr-4 text-slate-500">
                        <span className="block text-xs font-semibold text-slate-700">
                          {m.subject || 'Мэдээлэл зүй'}
                        </span>
                        <span className="text-xs">{m.topic}</span>
                      </td>
                      <td className="py-2.5 pr-4 whitespace-nowrap">
                        <span
                          className={`text-xs font-bold ${
                            m.published ? 'text-[#10B981]' : 'text-amber-600'
                          }`}
                        >
                          {m.published ? 'Нийтлэгдсэн' : 'Ноорог'}
                        </span>
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          disabled={busyId === m.id}
                          onClick={() => handleToggle(m)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                        >
                          {m.published ? (
                            <>
                              <EyeOff className="w-3.5 h-3.5" /> Нуух
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5" /> Нийтлэх
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEdit(m)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-cyan-200 bg-cyan-50 text-xs font-semibold text-cyan-800 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" /> Засах
                        </button>
                        {confirmDeleteId === m.id ? (
                          <span className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={busyId === m.id}
                              onClick={() => handleDelete(m.id)}
                              className="px-2 py-1 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer"
                            >
                              Тийм
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs text-slate-600 cursor-pointer"
                            >
                              Үгүй
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(m.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-700 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Устгах
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// 2. CHALLENGE CENTER MANAGER
// ============================================================================
interface ChallengesManagerProps {
  uid: string;
  challenges: ChallengeItem[];
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
}

const EMPTY_CHALLENGE: Omit<
  ChallengeItem,
  'id' | 'createdAt' | 'updatedAt' | 'authorUid'
> = {
  grade: 6,
  category: 'coding',
  challengeFormat: 'interactive',
  difficulty: 'Дунд',
  estimatedMinutes: 15,
  title: '',
  shortDescription: '',
  prompt: '',
  instructions: '',
  objectives: [''],
  steps: [''],
  starterCode: '',
  imageUrl: '',
  videoUrl: '',
  externalUrl: '',
  externalPlatform: 'Code.org',
  resourceUrl: '',
  resourceLabel: '',
  expectedResult: '',
  hints: [''],
  answerType: 'text',
  options: ['', '', '', ''],
  correctAnswer: '',
  explanation: '',
  xpReward: 150,
  badgeName: 'Код ялагч',
  isDaily: false,
  isWeekly: false,
  published: true,
};

export const AdminChallengesManager: React.FC<ChallengesManagerProps> = ({
  uid,
  challenges,
  onRefresh,
  onFeedback,
  onError,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_CHALLENGE);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [gradeFilter, setGradeFilter] = useState<number>(0);
  const [catFilter, setCatFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const openNewForm = () => {
    setEditingId(null);
    setForm(EMPTY_CHALLENGE);
    setPreviewModalOpen(false);
    setFormError('');
    setShowForm(true);
  };

  const handleEdit = (c: ChallengeItem) => {
    setEditingId(c.id);
    setForm({
      grade: c.grade,
      category: c.category,
      challengeFormat: c.challengeFormat || 'interactive',
      difficulty: c.difficulty,
      estimatedMinutes: c.estimatedMinutes || 15,
      title: c.title,
      shortDescription: c.shortDescription || '',
      prompt: c.prompt,
      instructions: c.instructions || '',
      objectives: c.objectives && c.objectives.length > 0 ? c.objectives : [''],
      steps: c.steps && c.steps.length > 0 ? c.steps : [''],
      starterCode: c.starterCode || '',
      imageUrl: c.imageUrl || '',
      videoUrl: c.videoUrl || '',
      externalUrl: c.externalUrl || '',
      externalPlatform: c.externalPlatform || 'Code.org',
      resourceUrl: c.resourceUrl || '',
      resourceLabel: c.resourceLabel || '',
      expectedResult: c.expectedResult || '',
      hints: c.hints.length > 0 ? c.hints : [''],
      answerType: c.answerType,
      options: c.options && c.options.length > 0 ? c.options : ['', '', '', ''],
      correctAnswer: c.correctAnswer,
      explanation: c.explanation,
      xpReward: c.xpReward,
      badgeName: c.badgeName,
      isDaily: Boolean(c.isDaily),
      isWeekly: Boolean(c.isWeekly),
      published: c.published,
    });
    setPreviewModalOpen(false);
    setFormError('');
    setShowForm(true);
  };

  const validateOptionalUrlField = (raw: string | undefined, label: string) => {
    const trimmed = raw?.trim();
    if (!trimmed) return true;
    if (!sanitizeUrl(trimmed)) {
      setFormError(`${label} буруу байна (https://... хэлбэрээр оруулна уу).`);
      return false;
    }
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!validateOptionalUrlField(form.imageUrl, 'Зургийн URL')) return;
    if (!validateOptionalUrlField(form.videoUrl, 'Видеоны URL')) return;
    if (!validateOptionalUrlField(form.externalUrl, 'Гадаад дасгалын URL')) return;
    if (!validateOptionalUrlField(form.resourceUrl, 'Татах материалын URL')) return;

    const currentFormat = form.challengeFormat || 'interactive';
    if (currentFormat === 'external' && !form.externalUrl?.trim()) {
      setFormError('Гадаад дасгал хэлбэр дээр гадаад үйл ажиллагааны холбоос (URL) оруулна уу.');
      return;
    }

    if (currentFormat === 'interactive') {
      if (!form.correctAnswer.trim()) {
        setFormError('Интерактив сорилын зөв хариултыг оруулна уу.');
        return;
      }
      if (form.answerType === 'choice') {
        const cleanOpts = (form.options || []).map((o) => o.trim()).filter(Boolean);
        if (cleanOpts.length < 2) {
          setFormError('Сонголттой хариултад дор хаяж 2 хувилбар бичнэ үү.');
          return;
        }
      }
    }

    setSaving(true);
    try {
      await createOrUpdateChallenge(editingId, form, uid);
      onFeedback(
        editingId ? 'Challenge амжилттай шинэчлэгдлээ.' : 'Шинэ Challenge нэмэгдлээ.'
      );
      setShowForm(false);
      setEditingId(null);
      setForm(EMPTY_CHALLENGE);
      await onRefresh();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Challenge хадгалахад алдаа гарлаа.';
      setFormError(msg);
      onError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (ch: ChallengeItem) => {
    setBusyId(ch.id);
    try {
      await toggleChallengePublished(ch);
      onFeedback(
        ch.published
          ? `"${ch.title}" ноорог боллоо.`
          : `"${ch.title}" амжилттай нийтлэгдлээ.`
      );
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Төлөв өөрчлөхөд алдаа гарлаа.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await deleteChallengeById(id);
      setConfirmDeleteId(null);
      onFeedback('Challenge амжилттай устгагдлаа.');
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Устгах үед алдаа гарлаа.');
    } finally {
      setBusyId(null);
    }
  };

  const filteredChallenges = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return challenges.filter((ch) => {
      const matchGrade = gradeFilter === 0 || ch.grade === gradeFilter;
      const matchCat = catFilter === 'ALL' || ch.category === catFilter;
      const matchSearch =
        !q ||
        ch.title.toLowerCase().includes(q) ||
        ch.prompt.toLowerCase().includes(q) ||
        ch.badgeName.toLowerCase().includes(q);
      return matchGrade && matchCat && matchSearch;
    });
  }, [challenges, gradeFilter, catFilter, searchQuery]);

  const previewChallengeObject: ChallengeItem = {
    ...form,
    id: editingId || 'preview-challenge',
    title: form.title.trim() || 'Урьдчилан харах Challenge',
    prompt: form.prompt.trim() || 'Даалгаврын тайлбар энд харагдана.',
    objectives: (form.objectives || []).map((o) => o.trim()).filter(Boolean),
    steps: (form.steps || []).map((s) => s.trim()).filter(Boolean),
    hints: form.hints.map((h) => h.trim()).filter(Boolean),
    options: (form.options || []).map((o) => o.trim()).filter(Boolean),
    correctAnswer: form.correctAnswer.trim() || 'Өөрөө шалгаж дуусгах',
    explanation:
      form.explanation.trim() ||
      form.expectedResult?.trim() ||
      'Тайлбар оруулаагүй.',
    authorUid: uid,
  };

  const currentFormat = form.challengeFormat || 'interactive';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-[#172033]">
            Challenge Төвийн даалгаврууд ({challenges.length})
          </h2>
          <p className="text-xs text-slate-500">
            8 ангилал, 3 хэлбэр (интерактив, гадаад дасгал, практик) болон
            Өдрийн/Долоо хоногийн онцлох сорил удирдана.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewForm}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl btn-gradient-challenge font-semibold text-sm cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Challenge нэмэх
        </button>
      </div>

      {/* Filters */}
      <div className="arena-card rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setGradeFilter(0)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
              gradeFilter === 0
                ? 'bg-[#EC4899] text-white'
                : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            Бүх анги
          </button>
          {[4, 5, 6, 7, 8, 9].map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGradeFilter(g)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                gradeFilter === g
                  ? 'bg-[#EC4899] text-white'
                  : 'bg-white border border-slate-200 text-slate-700'
              }`}
            >
              {g}-р анги
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            aria-label="Ангиллаар шүүх"
            className="rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs font-semibold text-[#172033]"
          >
            <option value="ALL">Бүх ангилал (8)</option>
            {CHALLENGE_CATEGORY_LIST.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.label}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Гарчиг, тэмдгээр хайх..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-[#172033]"
            />
          </div>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="arena-card rounded-2xl p-6 space-y-5"
        >
          <h3 className="font-display text-lg font-bold text-[#172033]">
            {editingId ? 'Challenge засах' : 'Шинэ Challenge үүсгэх'}
          </h3>

          {formError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-700 font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* Row 1: Grade, Category, Format, Difficulty, Time */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Анги
              </label>
              <select
                value={form.grade}
                onChange={(e) =>
                  setForm({ ...form, grade: Number(e.target.value) as GradeNumber })
                }
                className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
              >
                {[4, 5, 6, 7, 8, 9].map((g) => (
                  <option key={g} value={g}>
                    {g}-р анги
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Ангилал
              </label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm({
                    ...form,
                    category: e.target.value as ChallengeCategory,
                  })
                }
                className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
              >
                {CHALLENGE_CATEGORY_LIST.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Даалгаврын хэлбэр
              </label>
              <select
                value={currentFormat}
                onChange={(e) =>
                  setForm({
                    ...form,
                    challengeFormat: e.target.value as ChallengeFormat,
                  })
                }
                className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
              >
                <option value="interactive">Интерактив асуулт</option>
                <option value="external">Гадаад дасгал (URL)</option>
                <option value="practical">Практик (Өөрөө шалгах)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Хүндрэл
              </label>
              <select
                value={form.difficulty}
                onChange={(e) =>
                  setForm({
                    ...form,
                    difficulty: e.target.value as DifficultyLevel,
                  })
                }
                className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
              >
                <option value="Анхан">Анхан (Easy)</option>
                <option value="Дунд">Дунд (Medium)</option>
                <option value="Ахисан">Ахисан (Hard)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Тооцоолсон хугацаа (мин)
              </label>
              <input
                type="number"
                min={1}
                max={300}
                value={form.estimatedMinutes || 15}
                onChange={(e) =>
                  setForm({
                    ...form,
                    estimatedMinutes: Number(e.target.value) || 15,
                  })
                }
                className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
              />
            </div>
          </div>

          {/* Row 2: Title, XP, Badge */}
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-3">
            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Сорилын гарчиг
              </label>
              <input
                required
                maxLength={160}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Жишээ: Scratch муужгайн хөдөлгөөнт тоглоом"
                className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                XP шагнал (10–500)
              </label>
              <input
                type="number"
                min={10}
                max={500}
                value={form.xpReward}
                onChange={(e) =>
                  setForm({ ...form, xpReward: Number(e.target.value) || 100 })
                }
                className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Ололтын тэмдэг (Badge)
              </label>
              <input
                required
                maxLength={60}
                value={form.badgeName}
                onChange={(e) => setForm({ ...form, badgeName: e.target.value })}
                placeholder="Тэмдэг"
                className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
              />
            </div>
          </div>

          {/* Short description & Main prompt */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Товч тайлбар (Карт дээр харагдана)
              </label>
              <textarea
                rows={2}
                maxLength={400}
                value={form.shortDescription || ''}
                onChange={(e) =>
                  setForm({ ...form, shortDescription: e.target.value })
                }
                placeholder="Сурагчдад карт дээр харагдах 1–2 өгүүлбэр..."
                className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Үндсэн даалгаврын өгүүлбэр
              </label>
              <textarea
                required
                rows={2}
                maxLength={3000}
                value={form.prompt}
                onChange={(e) => setForm({ ...form, prompt: e.target.value })}
                placeholder="Даалгаврын гол асуулт эсвэл даалгавар..."
                className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Дэлгэрэнгүй заавар (заавал биш)
              </label>
              <textarea
                rows={3}
                maxLength={4000}
                value={form.instructions || ''}
                onChange={(e) =>
                  setForm({ ...form, instructions: e.target.value })
                }
                placeholder="Даалгаврыг гүйцэтгэх дэлгэрэнгүй тайлбар..."
                className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Жишээ код (заавал биш)
              </label>
              <textarea
                rows={3}
                maxLength={2000}
                value={form.starterCode || ''}
                onChange={(e) =>
                  setForm({ ...form, starterCode: e.target.value })
                }
                className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-xs font-mono text-cyan-200"
              />
            </div>
          </div>

          {/* Objectives & Steps builders */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-600">
                  Суралцах зорилтууд
                </label>
                {(form.objectives || []).length < 10 && (
                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        objectives: [...(form.objectives || []), ''],
                      })
                    }
                    className="text-xs font-bold text-[#7C3AED] cursor-pointer"
                  >
                    + Зорилт нэмэх
                  </button>
                )}
              </div>
              <div className="space-y-2">
                {(form.objectives || ['']).map((obj, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      maxLength={240}
                      value={obj}
                      placeholder={`Зорилт ${idx + 1}`}
                      onChange={(e) => {
                        const next = [...(form.objectives || [''])];
                        next[idx] = e.target.value;
                        setForm({ ...form, objectives: next });
                      }}
                      className="flex-1 rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-1.5 text-xs sm:text-sm text-[#172033]"
                    />
                    {(form.objectives || []).length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setForm({
                            ...form,
                            objectives: (form.objectives || []).filter(
                              (_, i) => i !== idx
                            ),
                          })
                        }
                        className="px-2 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-xs text-rose-700 cursor-pointer"
                      >
                        Устгах
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-600">
                  Алхам алхмаар хийх даалгавар (Steps)
                </label>
                {(form.steps || []).length < 15 && (
                  <button
                    type="button"
                    onClick={() =>
                      setForm({ ...form, steps: [...(form.steps || []), ''] })
                    }
                    className="text-xs font-bold text-[#EC4899] cursor-pointer"
                  >
                    + Алхам нэмэх
                  </button>
                )}
              </div>
              <div className="space-y-2">
                {(form.steps || ['']).map((st, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      maxLength={300}
                      value={st}
                      placeholder={`Алхам ${idx + 1}`}
                      onChange={(e) => {
                        const next = [...(form.steps || [''])];
                        next[idx] = e.target.value;
                        setForm({ ...form, steps: next });
                      }}
                      className="flex-1 rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-1.5 text-xs sm:text-sm text-[#172033]"
                    />
                    {(form.steps || []).length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setForm({
                            ...form,
                            steps: (form.steps || []).filter(
                              (_, i) => i !== idx
                            ),
                          })
                        }
                        className="px-2 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-xs text-rose-700 cursor-pointer"
                      >
                        Устгах
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Media, External & Resource URLs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Зургийн URL (заавал биш)
              </label>
              <input
                maxLength={1000}
                value={form.imageUrl || ''}
                onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                placeholder="https://..."
                className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-xs sm:text-sm text-[#172033]"
              />
              <div className="flex flex-wrap gap-1 mt-1.5">
                {THUMBNAIL_PRESETS.slice(0, 3).map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => setForm({ ...form, imageUrl: p.url })}
                    className="px-2 py-0.5 rounded-md border border-slate-200 bg-white text-[10px] text-slate-600 hover:border-pink-300 cursor-pointer"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Видео URL (YouTube / бусад, заавал биш)
              </label>
              <input
                maxLength={1000}
                value={form.videoUrl || ''}
                onChange={(e) => setForm({ ...form, videoUrl: e.target.value })}
                placeholder="https://www.youtube.com/watch?v=..."
                className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-xs sm:text-sm text-[#172033]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Гадаад үйл ажиллагааны холбоос + Платформ
              </label>
              <div className="flex gap-2">
                <input
                  maxLength={1000}
                  value={form.externalUrl || ''}
                  onChange={(e) =>
                    setForm({ ...form, externalUrl: e.target.value })
                  }
                  placeholder="https://studio.code.org/..."
                  className="flex-1 rounded-xl bg-[#F8FAFC] border border-slate-300 px-2.5 py-2 text-xs text-[#172033]"
                />
                <input
                  maxLength={60}
                  value={form.externalPlatform || ''}
                  onChange={(e) =>
                    setForm({ ...form, externalPlatform: e.target.value })
                  }
                  placeholder="Code.org"
                  className="w-28 rounded-xl bg-[#F8FAFC] border border-slate-300 px-2.5 py-2 text-xs text-[#172033]"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Татах материалын URL + Нэр (заавал биш)
              </label>
              <div className="flex gap-2">
                <input
                  maxLength={1000}
                  value={form.resourceUrl || ''}
                  onChange={(e) =>
                    setForm({ ...form, resourceUrl: e.target.value })
                  }
                  placeholder="https://drive.google.com/..."
                  className="flex-1 rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-xs text-[#172033]"
                />
                <input
                  maxLength={120}
                  value={form.resourceLabel || ''}
                  onChange={(e) =>
                    setForm({ ...form, resourceLabel: e.target.value })
                  }
                  placeholder="Жишээ: Ажлын хуудас"
                  className="w-40 rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-xs text-[#172033]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Хүлээгдэж буй үр дүн (Expected Result)
              </label>
              <input
                maxLength={1000}
                value={form.expectedResult || ''}
                onChange={(e) =>
                  setForm({ ...form, expectedResult: e.target.value })
                }
                placeholder="Жишээ: Дүр хананаас ойж бүжиглэдэг болно."
                className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-xs sm:text-sm text-[#172033]"
              />
            </div>
          </div>

          {/* Interactive answer config (shown primarily for interactive format) */}
          {currentFormat === 'interactive' && (
            <div className="rounded-2xl bg-violet-50/50 border border-violet-200 p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Интерактив хариултын төрөл
                  </label>
                  <select
                    value={form.answerType}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        answerType: e.target.value as 'choice' | 'text',
                      })
                    }
                    className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-sm text-[#172033]"
                  >
                    <option value="text">Бичиж хариулах</option>
                    <option value="choice">Сонголтоос сонгох</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Зөв хариулт
                  </label>
                  <input
                    required
                    maxLength={300}
                    value={form.correctAnswer}
                    onChange={(e) =>
                      setForm({ ...form, correctAnswer: e.target.value })
                    }
                    className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-sm text-[#172033]"
                  />
                </div>
              </div>

              {form.answerType === 'choice' && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(form.options || ['', '', '', '']).map((opt, idx) => (
                    <input
                      key={idx}
                      placeholder={`Сонголт ${idx + 1}`}
                      value={opt}
                      onChange={(e) => {
                        const next = [...(form.options || ['', '', '', ''])];
                        next[idx] = e.target.value;
                        setForm({ ...form, options: next });
                      }}
                      className="rounded-xl bg-white border border-slate-300 px-3 py-1.5 text-xs text-[#172033]"
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Multiple Hints Builder */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-600">
                Зөвлөмжүүд (Hints · дээд тал нь 5)
              </label>
              {form.hints.length < 5 && (
                <button
                  type="button"
                  onClick={() =>
                    setForm({ ...form, hints: [...form.hints, ''] })
                  }
                  className="text-xs font-bold text-[#EC4899] cursor-pointer"
                >
                  + Зөвлөмж нэмэх
                </button>
              )}
            </div>
            <div className="space-y-2">
              {form.hints.map((hint, hIdx) => (
                <div key={hIdx} className="flex items-center gap-2">
                  <input
                    maxLength={300}
                    placeholder={`Зөвлөмж ${hIdx + 1}`}
                    value={hint}
                    onChange={(e) => {
                      const next = [...form.hints];
                      next[hIdx] = e.target.value;
                      setForm({ ...form, hints: next });
                    }}
                    className="flex-1 rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-xs sm:text-sm text-[#172033]"
                  />
                  {form.hints.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          hints: form.hints.filter((_, i) => i !== hIdx),
                        })
                      }
                      className="px-2.5 py-2 rounded-xl border border-rose-200 bg-rose-50 text-xs text-rose-700 font-semibold cursor-pointer"
                    >
                      Устгах
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Бодолтын ба хариултын тайлбар
            </label>
            <textarea
              required={currentFormat === 'interactive'}
              rows={2}
              maxLength={1000}
              value={form.explanation}
              onChange={(e) =>
                setForm({ ...form, explanation: e.target.value })
              }
              placeholder="Сурагч дуусгасны дараа харах дүгнэлт болон тайлбар..."
              className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-200">
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[#172033] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.published}
                  onChange={(e) =>
                    setForm({ ...form, published: e.target.checked })
                  }
                  className="accent-[#EC4899]"
                />
                Шууд нийтлэх
              </label>

              <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-amber-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.isDaily)}
                  onChange={(e) =>
                    setForm({ ...form, isDaily: e.target.checked })
                  }
                  className="accent-[#F59E0B]"
                />
                Өдрийн сорил болгох
              </label>

              <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[#7C3AED] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.isWeekly)}
                  onChange={(e) =>
                    setForm({ ...form, isWeekly: e.target.checked })
                  }
                  className="accent-[#7C3AED]"
                />
                7 хоногийн онцлох
              </label>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setPreviewModalOpen(true)}
                className="px-4 py-2 rounded-xl border border-pink-300 bg-pink-50 text-xs font-semibold text-pink-800 cursor-pointer"
              >
                Нийтлэхийн өмнө харах
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600 cursor-pointer"
              >
                Болих
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl btn-gradient-challenge font-semibold text-xs disabled:opacity-50 cursor-pointer"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {saving ? 'Хадгалж байна...' : 'Хадгалах'}
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="arena-card rounded-2xl p-6 space-y-3">
        {filteredChallenges.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-6">
            Шүүлтүүрт тохирох Challenge даалгавар алга байна.
          </p>
        ) : (
          filteredChallenges.map((ch) => {
            const catMeta =
              CHALLENGE_CATEGORY_MAP[ch.category] || CHALLENGE_CATEGORY_MAP.coding;
            const fmtLabel =
              CHALLENGE_FORMAT_LABELS[ch.challengeFormat || 'interactive'].label;
            return (
              <div
                key={ch.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#F8FAFC] border border-slate-200 p-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#EC4899]">
                    <span>{ch.grade}-р анги</span>
                    <span aria-hidden="true">·</span>
                    <span>{catMeta.label}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-600">{fmtLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{ch.difficulty}</span>
                    <span aria-hidden="true">·</span>
                    <span>{ch.estimatedMinutes || 15} мин</span>
                    <span aria-hidden="true">·</span>
                    <span>+{ch.xpReward} XP</span>
                    {ch.isDaily && (
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px]">
                        Өдрийн
                      </span>
                    )}
                    {ch.isWeekly && (
                      <span className="px-2 py-0.5 rounded bg-violet-100 text-[#7C3AED] text-[10px]">
                        7 хоногийн
                      </span>
                    )}
                    <span
                      className={
                        ch.published ? 'text-[#10B981]' : 'text-amber-600'
                      }
                    >
                      · {ch.published ? 'Нийтлэгдсэн' : 'Ноорог'}
                    </span>
                  </div>
                  <p className="font-bold text-[#172033]">{ch.title}</p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyId === ch.id}
                    onClick={() => handleToggle(ch)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 disabled:opacity-50 cursor-pointer"
                  >
                    {ch.published ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" /> Нуух
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" /> Нийтлэх
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEdit(ch)}
                    className="px-3 py-1 rounded-lg border border-cyan-200 bg-cyan-50 text-xs font-semibold text-cyan-800 cursor-pointer"
                  >
                    Засах
                  </button>
                  {confirmDeleteId === ch.id ? (
                    <span className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        disabled={busyId === ch.id}
                        onClick={() => handleDelete(ch.id)}
                        className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer"
                      >
                        Тийм
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs text-slate-600 cursor-pointer"
                      >
                        Үгүй
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(ch.id)}
                      className="px-3 py-1 rounded-lg border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-700 cursor-pointer"
                    >
                      Устгах
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {previewModalOpen && (
        <ChallengeRunnerModal
          challenge={previewChallengeObject}
          previewMode
          onClose={() => setPreviewModalOpen(false)}
        />
      )}
    </div>
  );
};
