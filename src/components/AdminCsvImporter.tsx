import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  KeyRound,
  RefreshCw,
  Search,
  ShieldBan,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  deleteParentReportAndCodes,
  regenerateParentAccessCode,
  saveParentReportWithCode,
  setParentAccessCodeRevoked,
} from '../services/lmsService';
import { GradeNumber, ParentReport } from '../types/lms';
import {
  buildParentReportsFromMappedCsv,
  CsvColumnMapping,
  CsvInspectionResult,
  inspectCsvColumns,
  SAMPLE_CODEORG_ACTIVITY_CSV,
  SAMPLE_CODEORG_CSV,
  StagedParentReportDraft,
  triggerTextDownload,
} from '../utils/csvParser';

interface AdminCsvImporterProps {
  uid: string;
  existingReports: ParentReport[];
  onRefresh: () => Promise<void>;
}

interface GeneratedCodeExportItem {
  studentName: string;
  studentUsername: string;
  grade: GradeNumber;
  classGroup: string;
  courseName: string;
  progressText: string;
  plaintextCode: string;
}

export const AdminCsvImporter: React.FC<AdminCsvImporterProps> = ({
  uid,
  existingReports,
  onRefresh,
}) => {
  const [grade, setGrade] = useState<GradeNumber>(5);
  const [classGroup, setClassGroup] = useState('5А');
  const [courseName, setCourseName] = useState('CS Fundamentals Course D');

  // Step 1 & 2: Raw CSV text, raw preview, and manual column mapping
  const [rawCsvText, setRawCsvText] = useState('');
  const [csvInspection, setCsvInspection] =
    useState<CsvInspectionResult | null>(null);
  const [mapping, setMapping] = useState<CsvColumnMapping | null>(null);

  // Step 3: Mapped student drafts ready to save
  const [stagedDrafts, setStagedDrafts] = useState<StagedParentReportDraft[]>([]);
  const [newlyIssuedCodes, setNewlyIssuedCodes] = useState<
    GeneratedCodeExportItem[]
  >([]);
  const [lastRegeneratedNotice, setLastRegeneratedNotice] = useState<{
    studentName: string;
    plaintextCode: string;
  } | null>(null);

  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Filter / search saved reports
  const [searchTerm, setSearchTerm] = useState('');
  const [filterGrade, setFilterGrade] = useState<number>(0);

  const loadCsvForInspection = (text: string, label: string) => {
    setErrorMsg('');
    setStatusMsg('');
    setStagedDrafts([]);
    const inspection = inspectCsvColumns(text);
    if (inspection.headers.length === 0 || inspection.totalDataRows === 0) {
      setCsvInspection(null);
      setMapping(null);
      setErrorMsg(
        'CSV файл хоосон эсвэл толгой болон өгөгдлийн мөргүй байна. Хүчинтэй .csv файл сонгоно уу.'
      );
      return;
    }
    setRawCsvText(text);
    setCsvInspection(inspection);
    setMapping(inspection.detectedMapping);
    setStatusMsg(
      `${label}: ${inspection.headers.length} багана, ${inspection.totalDataRows} мөр илэрлээ. Доорх баганын харгалзуулалтыг шалгаад "Урьдчилсан тайлан бэлтгэх" дарна уу.`
    );
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv') && file.type !== 'text/csv') {
      setErrorMsg('Зөвхөн .csv өргөтгөлтэй Code.org тайлангийн файл оруулна уу.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      loadCsvForInspection(text, file.name);
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleBuildPreview = async () => {
    if (!rawCsvText || !mapping) return;
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await buildParentReportsFromMappedCsv({
        csvText: rawCsvText,
        mapping,
        defaultGrade: grade,
        defaultClassGroup: classGroup,
        defaultCourseName: courseName,
        importedByUid: uid,
        existingReports,
      });

      if (res.validationErrors.length > 0) {
        setErrorMsg(res.validationErrors.join(' '));
        setStagedDrafts([]);
        return;
      }

      setStagedDrafts(res.drafts);
      const newCount = res.drafts.filter((d) => d.matchStatus === 'new').length;
      const updCount = res.drafts.filter((d) => d.matchStatus === 'update').length;
      setStatusMsg(
        `Нийт ${res.totalRowsProcessed} мөрөөс ${res.drafts.length} сурагчийн тайлан бэлтгэгдлээ (${newCount} шинэ, ${updCount} шинэчлэл${
          res.skippedRows > 0 ? `, ${res.skippedRows} хоосон мөр алгассан` : ''
        }).`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'CSV боловсруулах үед алдаа гарлаа.'
      );
    }
  };

  const handleSaveToFirestore = async () => {
    if (stagedDrafts.length === 0) return;
    setSaving(true);
    setErrorMsg('');
    try {
      const issued: GeneratedCodeExportItem[] = [];
      for (const draft of stagedDrafts) {
        await saveParentReportWithCode(draft.report, draft.plaintextCode, uid);
        if (draft.plaintextCode) {
          issued.push({
            studentName: draft.report.studentName,
            studentUsername: draft.report.studentUsername,
            grade: draft.report.grade,
            classGroup: draft.report.classGroup,
            courseName: draft.report.courseName,
            progressText:
              draft.report.progressPercent >= 0
                ? `${draft.report.progressPercent}%`
                : 'Тооцоолох боломжгүй',
            plaintextCode: draft.plaintextCode,
          });
        }
      }

      if (issued.length > 0) {
        setNewlyIssuedCodes(issued);
      }

      setStatusMsg(
        `${stagedDrafts.length} сурагчийн тайлан ба SHA-256 кодын бүртгэл Firestore-д аюулгүй хадгалагдлаа. (Эх CSV болон энгийн текст код өгөгдлийн санд хадгалагдаагүй)`
      );
      setStagedDrafts([]);
      setCsvInspection(null);
      setMapping(null);
      setRawCsvText('');
      await onRefresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Тайлан хадгалахад алдаа гарлаа.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadIssuedCodes = (items: GeneratedCodeExportItem[]) => {
    const lines = [
      'Сурагчийн нэр,Username,Анги,Бүлэг,Курс,Ахиц,Эцэг эхийн нэвтрэх код',
      ...items.map(
        (r) =>
          `"${r.studentName.replace(/"/g, '""')}","${(
            r.studentUsername || 'Мэдээлэл байхгүй'
          ).replace(/"/g, '""')}",${r.grade},"${r.classGroup}","${r.courseName.replace(
            /"/g,
            '""'
          )}","${r.progressText}",${r.plaintextCode}`
      ),
    ];
    triggerTextDownload(
      `parent-access-codes-${grade}r-angi.csv`,
      '\uFEFF' + lines.join('\n'),
      'text/csv;charset=utf-8'
    );
  };

  const handleRegenerateCode = async (rep: ParentReport) => {
    setBusyId(rep.id);
    setErrorMsg('');
    try {
      const res = await regenerateParentAccessCode(rep, uid);
      setLastRegeneratedNotice({
        studentName: rep.studentName,
        plaintextCode: res.plaintextCode,
      });
      setStatusMsg(
        `"${rep.studentName}" сурагчийн хуучин код хүчингүй болж, шинэ нууц код үүслээ. Доорх шинэ кодыг хуулж хадгална уу.`
      );
      await onRefresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Код шинэчлэхэд алдаа гарлаа.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleRevoked = async (rep: ParentReport) => {
    setBusyId(rep.id);
    setErrorMsg('');
    try {
      await setParentAccessCodeRevoked(rep, !rep.revoked);
      setStatusMsg(
        !rep.revoked
          ? `"${rep.studentName}" тайлангийн хандалтын кодыг түр хүчингүй болголоо.`
          : `"${rep.studentName}" тайлангийн хандалтыг дахин идэвхжүүллээ.`
      );
      await onRefresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Кодын төлөв өөрчлөхөд алдаа гарлаа.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteReport = async (rep: ParentReport) => {
    setBusyId(rep.id);
    setErrorMsg('');
    try {
      await deleteParentReportAndCodes(rep);
      setConfirmDeleteId(null);
      setStatusMsg(`"${rep.studentName}" сурагчийн тайлан ба холбогдох кодын бүртгэл устгагдлаа.`);
      await onRefresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Тайлан устгахад алдаа гарлаа.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const filteredSavedReports = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return existingReports.filter((r) => {
      if (filterGrade !== 0 && r.grade !== filterGrade) return false;
      if (!q) return true;
      return (
        r.studentName.toLowerCase().includes(q) ||
        r.studentUsername.toLowerCase().includes(q) ||
        r.codeHint.toLowerCase().includes(q) ||
        r.courseName.toLowerCase().includes(q)
      );
    });
  }, [existingReports, searchTerm, filterGrade]);

  const updateMapField = (key: keyof CsvColumnMapping, val: number) => {
    if (!mapping) return;
    setMapping({ ...mapping, [key]: val });
  };

  return (
    <div className="space-y-6">
      {/* Importer Card */}
      <div className="arena-card rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-[#172033]">
              Code.org CSV тайлан импортлох ба Эцэг эхийн код
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Эх CSV файлыг серверт хадгалахгүй. Зөвхөн сурагч бүрийн ахиц болон
              SHA-256 хаш кодыг өгөгдлийн санд бүртгэнэ.
            </p>
          </div>
        </div>

        {/* Grade / Class / Default Course */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Анги
            </label>
            <select
              value={grade}
              onChange={(e) => {
                const g = Number(e.target.value) as GradeNumber;
                setGrade(g);
                setClassGroup(`${g}А`);
              }}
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
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Бүлэг
            </label>
            <input
              type="text"
              value={classGroup}
              onChange={(e) => setClassGroup(e.target.value)}
              placeholder="Жишээ нь: 5А"
              className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Үндсэн курс (CSV-д байхгүй бол)
            </label>
            <input
              type="text"
              value={courseName}
              onChange={(e) => setCourseName(e.target.value)}
              className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
            />
          </div>
        </div>

        {/* Upload & Sample Buttons */}
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#10B981] to-teal-600 text-white font-semibold text-sm shadow-sm hover:brightness-105 cursor-pointer">
            <Upload className="w-4 h-4" />
            Code.org CSV файл оруулах
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
          <button
            type="button"
            onClick={() =>
              loadCsvForInspection(
                SAMPLE_CODEORG_ACTIVITY_CSV,
                'Жишээ (Даалгавар бүрээр)'
              )
            }
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-[#172033] text-xs sm:text-sm font-semibold hover:border-[#06B6D4] cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#06B6D4]" />
            Жишээ CSV (Даалгавар бүрээр)
          </button>
          <button
            type="button"
            onClick={() =>
              loadCsvForInspection(
                SAMPLE_CODEORG_CSV,
                'Жишээ (Нэгтгэсэн хүснэгт)'
              )
            }
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-[#172033] text-xs sm:text-sm font-semibold hover:border-[#7C3AED] cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#7C3AED]" />
            Жишээ CSV (Нэгтгэсэн)
          </button>
        </div>

        {errorMsg && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700 font-medium flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {statusMsg && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800 font-medium flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-[#10B981] mt-0.5" />
            <span>{statusMsg}</span>
          </div>
        )}

        {/* Regenerated Single Code One-Time Notice */}
        {lastRegeneratedNotice && (
          <div className="rounded-2xl bg-violet-50 border border-violet-300 p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#7C3AED]">
                Шинээр үүссэн эцэг эхийн код (Зөвхөн нэг удаа харагдана):
              </p>
              <button
                type="button"
                onClick={() => setLastRegeneratedNotice(null)}
                className="text-xs font-semibold text-slate-500 underline cursor-pointer"
              >
                Нуух
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-xl border border-violet-200 px-4 py-2.5">
              <span className="text-sm font-bold text-[#172033]">
                {lastRegeneratedNotice.studentName}
              </span>
              <div className="flex items-center gap-2">
                <code className="font-mono text-sm font-extrabold text-[#10B981]">
                  {lastRegeneratedNotice.plaintextCode}
                </code>
                <button
                  type="button"
                  onClick={() =>
                    navigator.clipboard?.writeText(
                      lastRegeneratedNotice.plaintextCode
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-100 text-[#7C3AED] text-xs font-semibold cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Хуулах
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Newly Issued Batch One-Time Export Notice */}
        {newlyIssuedCodes.length > 0 && (
          <div className="rounded-2xl bg-emerald-50 border border-emerald-300 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-[#10B981]">
                  Шинэ эцэг эхийн кодууд үүслээ ({newlyIssuedCodes.length})
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  Аюулгүй байдлын үүднээс эдгээр нууц кодыг Firestore-д хадгалахгүй
                  (зөвхөн SHA-256 хаш хадгална). Одоо CSV-ээр татаж авна уу.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDownloadIssuedCodes(newlyIssuedCodes)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#10B981] text-white text-xs font-bold hover:brightness-105 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Шинэ кодууд татах (.csv)
                </button>
                <button
                  type="button"
                  onClick={() => setNewlyIssuedCodes([])}
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  Хаах
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {newlyIssuedCodes.map((item) => (
                <div
                  key={item.plaintextCode}
                  className="rounded-xl bg-white border border-emerald-200 px-3 py-2 text-xs flex items-center justify-between gap-2"
                >
                  <span className="font-semibold text-[#172033] truncate">
                    {item.studentName}
                  </span>
                  <span className="font-mono font-bold text-[#10B981] shrink-0">
                    {item.plaintextCode}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Step 1 & 2: Raw CSV Preview + Manual Column Mapping */}
        {csvInspection && mapping && (
          <div className="space-y-5 pt-3 border-t border-slate-200">
            <div>
              <h3 className="text-sm font-bold text-[#172033]">
                1. Эх CSV файлын урьдчилсан харагдац (Эхний {csvInspection.sampleRows.length}{' '}
                мөр)
              </h3>
              <div className="mt-2 overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50">
                    <tr className="border-b border-slate-200 text-slate-600">
                      {csvInspection.headers.map((h, i) => (
                        <th key={`${h}-${i}`} className="py-2 px-3 font-bold whitespace-nowrap">
                          {h || `Багана #${i + 1}`}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {csvInspection.sampleRows.map((row, rIdx) => (
                      <tr key={rIdx}>
                        {csvInspection.headers.map((_, cIdx) => (
                          <td
                            key={cIdx}
                            className="py-2 px-3 text-[#172033] whitespace-nowrap max-w-[200px] truncate"
                          >
                            {row[cIdx] || '—'}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-[#172033] mb-2">
                2. CSV багануудыг системд харгалзуулах
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                {(
                  [
                    { key: 'studentNameCol', label: 'Сурагчийн нэр *' },
                    { key: 'usernameCol', label: 'Code.org Username' },
                    { key: 'activityCol', label: 'Даалгавар (Activity)' },
                    { key: 'statusCol', label: 'Төлөв (Status)' },
                    { key: 'dateCol', label: 'Огноо (Date)' },
                    { key: 'courseCol', label: 'Курс (Course)' },
                    { key: 'completedCountCol', label: 'Дууссан тоо (Fallback)' },
                    { key: 'totalCountCol', label: 'Нийт тоо (Fallback)' },
                    { key: 'percentCol', label: 'Гүйцэтгэл % (Fallback)' },
                    { key: 'noteCol', label: 'Багшийн тэмдэглэл' },
                  ] as { key: keyof CsvColumnMapping; label: string }[]
                ).map((field) => (
                  <div key={field.key}>
                    <label className="block font-semibold text-slate-600 mb-1">
                      {field.label}
                    </label>
                    <select
                      value={mapping[field.key]}
                      onChange={(e) =>
                        updateMapField(field.key, Number(e.target.value))
                      }
                      className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-2.5 py-2 text-xs text-[#172033]"
                    >
                      <option value={-1}>— Байхгүй / Ашиглахгүй —</option>
                      {csvInspection.headers.map((h, idx) => (
                        <option key={`${h}-${idx}`} value={idx}>
                          {h || `Багана #${idx + 1}`}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setCsvInspection(null);
                  setMapping(null);
                  setStagedDrafts([]);
                  setRawCsvText('');
                }}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600 cursor-pointer"
              >
                Цуцлах
              </button>
              <button
                type="button"
                onClick={handleBuildPreview}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#06B6D4] text-white text-xs sm:text-sm font-bold shadow-sm hover:brightness-105 cursor-pointer"
              >
                Урьдчилсан тайлан бэлтгэх
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Mapped & Grouped Student Preview Before Save */}
        {stagedDrafts.length > 0 && (
          <div className="space-y-4 pt-3 border-t border-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-[#172033]">
                3. Импортлохын өмнөх баталгаажуулалт ({stagedDrafts.length} сурагч)
              </h3>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveToFirestore}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#10B981] to-teal-600 text-white font-bold text-xs sm:text-sm hover:brightness-105 disabled:opacity-50 cursor-pointer"
              >
                {saving
                  ? 'Firestore руу хадгалж байна...'
                  : 'Баталгаажуулж Firestore-д хадгалах'}
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4">Төлөв</th>
                    <th className="py-2 pr-4">Сурагч</th>
                    <th className="py-2 pr-4">Username</th>
                    <th className="py-2 pr-4">Даалгавар</th>
                    <th className="py-2 pr-4">Ахиц</th>
                    <th className="py-2">Нэвтрэх код</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stagedDrafts.map((draft) => (
                    <tr key={draft.report.id} className="text-[#172033]">
                      <td className="py-2.5 pr-4">
                        {draft.matchStatus === 'update' ? (
                          <span className="px-2 py-0.5 rounded bg-cyan-50 text-cyan-700 font-bold">
                            Шинэчлэх
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-emerald-50 text-[#10B981] font-bold">
                            Шинэ
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 pr-4 font-semibold">
                        {draft.report.studentName}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-slate-600">
                        {draft.report.studentUsername || 'Мэдээлэл байхгүй'}
                      </td>
                      <td className="py-2.5 pr-4 font-mono tabular-nums">
                        {draft.report.completedCount} дууссан /{' '}
                        {draft.report.incompleteCount} дутуу
                      </td>
                      <td className="py-2.5 pr-4 font-mono tabular-nums font-bold">
                        {draft.report.progressPercent >= 0
                          ? `${draft.report.progressPercent}%`
                          : 'Тооцоолох боломжгүй'}
                      </td>
                      <td className="py-2.5 font-mono font-bold text-[#7C3AED]">
                        {draft.plaintextCode ||
                          `Одоогийн код (${draft.report.codeHint})`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Saved Parent Reports Management Table */}
      <div className="arena-card rounded-2xl p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <h3 className="font-display text-lg font-bold text-[#172033]">
            Бүртгэгдсэн эцэг эхийн тайлангууд ({filteredSavedReports.length} /{' '}
            {existingReports.length})
          </h3>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterGrade}
              onChange={(e) => setFilterGrade(Number(e.target.value))}
              className="rounded-xl bg-[#F8FAFC] border border-slate-200 px-3 py-2 text-xs text-[#172033]"
            >
              <option value={0}>Бүх анги</option>
              {[4, 5, 6, 7, 8, 9].map((g) => (
                <option key={g} value={g}>
                  {g}-р анги
                </option>
              ))}
            </select>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Нэр эсвэл username хайх..."
                className="pl-8 pr-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs text-[#172033]"
              />
            </div>
          </div>
        </div>

        {filteredSavedReports.length === 0 ? (
          <p className="text-sm text-slate-500">
            Хайлтад тохирох эцэг эхийн тайлан олдсонгүй.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4">Сурагч</th>
                  <th className="py-2 pr-4">Username</th>
                  <th className="py-2 pr-4">Анги</th>
                  <th className="py-2 pr-4">Даалгавар & Ахиц</th>
                  <th className="py-2 pr-4">Код (Маск)</th>
                  <th className="py-2 pr-4">Төлөв</th>
                  <th className="py-2 text-right">Үйлдэл</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSavedReports.map((rep) => (
                  <tr key={rep.id} className="text-[#172033]">
                    <td className="py-3 pr-4 font-semibold">{rep.studentName}</td>
                    <td className="py-3 pr-4 font-mono text-slate-600">
                      {rep.studentUsername || 'Мэдээлэл байхгүй'}
                    </td>
                    <td className="py-3 pr-4">{rep.classGroup}</td>
                    <td className="py-3 pr-4 font-mono tabular-nums">
                      {rep.completedCount} дууссан / {rep.incompleteCount} дутуу ·{' '}
                      <span className="font-bold text-[#10B981]">
                        {rep.progressPercent >= 0
                          ? `${rep.progressPercent}%`
                          : 'Тооцоолох боломжгүй'}
                      </span>
                    </td>
                    <td className="py-3 pr-4 font-mono font-bold text-[#7C3AED]">
                      <span className="inline-flex items-center gap-1">
                        <KeyRound className="w-3 h-3" />
                        {rep.codeHint}
                      </span>
                    </td>
                    <td className="py-3 pr-4">
                      {rep.revoked ? (
                        <span className="inline-flex items-center gap-1 text-rose-600 font-bold">
                          <ShieldBan className="w-3.5 h-3.5" />
                          Хүчингүй
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[#10B981] font-bold">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Идэвхтэй
                        </span>
                      )}
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busyId === rep.id}
                          onClick={() => handleRegenerateCode(rep)}
                          title="Хуучин кодыг цуцалж шинэ код үүсгэх"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-50 text-[#7C3AED] font-semibold hover:bg-violet-100 disabled:opacity-50 cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" />
                          Шинэчлэх
                        </button>
                        <button
                          type="button"
                          disabled={busyId === rep.id}
                          onClick={() => handleToggleRevoked(rep)}
                          className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer disabled:opacity-50 ${
                            rep.revoked
                              ? 'bg-emerald-50 text-[#10B981] hover:bg-emerald-100'
                              : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                          }`}
                        >
                          {rep.revoked ? 'Сэргээх' : 'Цуцлах'}
                        </button>
                        {confirmDeleteId === rep.id ? (
                          <span className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={busyId === rep.id}
                              onClick={() => handleDeleteReport(rep)}
                              className="px-2 py-1 rounded-lg bg-rose-600 text-white font-bold cursor-pointer"
                            >
                              Тийм
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-slate-600 cursor-pointer"
                            >
                              Үгүй
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(rep.id)}
                            className="inline-flex items-center gap-1 text-rose-600 hover:text-rose-700 font-semibold cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Устгах
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
