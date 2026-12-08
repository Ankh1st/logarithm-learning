
import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Download,
  ExternalLink,
  Gamepad2,
  Video,
  X,
} from 'lucide-react';
import { extractYouTubeEmbedUrl, sanitizeUrl } from '../lib/firebase';
import { Lesson } from '../types/lms';
import { triggerTextDownload } from '../utils/csvParser';
import { SimulatorId } from './InteractiveSimulators';

interface LessonViewerModalProps {
  lesson: Lesson;
  onClose: () => void;
  onOpenSimulator: (simId: SimulatorId) => void;
  isCompleted?: boolean;
  onToggleComplete?: (lesson: Lesson) => void;
}

const CATEGORY_LABELS: Record<Lesson['category'], string> = {
  lesson: 'Үндсэн хичээл',
  video: 'Видео хичээл',
  simulator: 'Интерактив симулятор',
  worksheet: 'Ажлын хуудас',
  download: 'Татах материал',
};

export const LessonViewerModal: React.FC<LessonViewerModalProps> = ({
  lesson,
  onClose,
  onOpenSimulator,
  isCompleted = false,
  onToggleComplete,
}) => {
  const [imgError, setImgError] = useState(false);

  const safeImage = sanitizeUrl(lesson.imageUrl);
  const safeVideoLink = sanitizeUrl(lesson.videoUrl);
  const youtubeEmbed = extractYouTubeEmbedUrl(lesson.videoUrl);
  const safeDownload = sanitizeUrl(lesson.downloadUrl);
  const safeExternal = sanitizeUrl(lesson.externalUrl);

  // Шууд видео файлын өргөтгөл шалгах
  const isDirectVideo = (() => {
    if (!safeVideoLink) return false;

    try {
      const pathname = new URL(safeVideoLink).pathname;
      return /\.(mp4|webm|ogg)$/i.test(pathname);
    } catch {
      return false;
    }
  })();

  const handleBuiltInDownload = () => {
    const fileContent = [
      `LOGARITHM LEARNING — ${lesson.grade}-Р АНГИ`,
      `Гарчиг: ${lesson.title}`,
      `Төрөл: ${CATEGORY_LABELS[lesson.category]} | Түвшин: ${lesson.difficulty}`,
      '='.repeat(60),
      '',
      lesson.summary,
      '',
      lesson.content,
      '',
      safeExternal ? `Нэмэлт дасгалын холбоос: ${safeExternal}` : '',
    ].join('\n');

    triggerTextDownload(
      `logarithm-g${lesson.grade}-${lesson.id}.txt`,
      fileContent
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-white border border-slate-200 shadow-2xl rounded-3xl p-6 sm:p-8 space-y-6 text-[#172033]">

        {/* Top Metadata & Close */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#7C3AED]">
              <span>{lesson.grade}-р анги</span>
              <span aria-hidden="true">·</span>
              <span>{CATEGORY_LABELS[lesson.category]}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {lesson.durationMinutes} мин
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                +{lesson.xpReward} XP
              </span>
            </div>

            <h2 className="font-display text-2xl font-bold text-[#172033]">
              {lesson.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-[#172033] hover:bg-slate-50 cursor-pointer shrink-0"
            aria-label="Хаах"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Image Visual */}
        {safeImage && !imgError && (
          <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 aspect-[16/9] max-h-72 w-full">
            <img
              src={safeImage}
              alt={lesson.title}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover"
            />
          </div>
        )}

        {/* YouTube Player */}
        {youtubeEmbed && (
          <div className="rounded-2xl overflow-hidden border border-slate-200 bg-black aspect-video w-full">
            <iframe
              src={youtubeEmbed}
              title={lesson.title}
              className="w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>
        )}

        {/* MP4 / WebM / OGG Player */}
        {isDirectVideo && safeVideoLink && !youtubeEmbed && (
          <div className="rounded-2xl overflow-hidden border border-slate-200 bg-black w-full">
            <video
              controls
              playsInline
              preload="metadata"
              className="w-full aspect-video"
              title={lesson.title}
            >
              <source src={safeVideoLink} />
              Таны браузер видео тоглуулах боломжгүй байна.
            </video>
          </div>
        )}

        {/* Lesson Content & Learning Objectives */}
        <div className="space-y-4">
          <p className="text-sm sm:text-base text-[#172033] font-semibold leading-relaxed">
            {lesson.summary}
          </p>

          {lesson.objectives && lesson.objectives.length > 0 && (
            <div className="rounded-2xl bg-violet-50/70 border border-violet-200 p-4 space-y-2">
              <p className="text-xs font-bold text-[#7C3AED]">
                Суралцах зорилтууд
              </p>

              <ul className="space-y-1.5 text-xs sm:text-sm text-[#172033] list-disc pl-5">
                {lesson.objectives.map((obj, idx) => (
                  <li key={idx}>{obj}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200 p-5 text-sm text-slate-700 leading-relaxed whitespace-pre-wrap font-sans">
            {lesson.content}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-200">

          {/* Simulator */}
          {lesson.simulatorId && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSimulator(lesson.simulatorId as SimulatorId);
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl btn-gradient-primary font-semibold text-sm cursor-pointer"
            >
              <Gamepad2 className="w-4 h-4" />
              Симулятор нээх
            </button>
          )}

          {/* External Video Link */}
          {safeVideoLink && !youtubeEmbed && !isDirectVideo && (
            <a
              href={safeVideoLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 font-semibold text-sm hover:bg-blue-100"
            >
              <Video className="w-4 h-4" />
              Видео үзэх
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}

          {/* Download Material */}
          {safeDownload ? (
            <a
              href={safeDownload}
              target="_blank"
              rel="noopener noreferrer"
              download
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold text-sm hover:bg-emerald-100"
            >
              <Download className="w-4 h-4" />
              {lesson.downloadLabel || 'Материал татах'}
            </a>
          ) : (
            (lesson.category === 'worksheet' ||
              lesson.category === 'download' ||
              lesson.downloadLabel) && (
              <button
                type="button"
                onClick={handleBuiltInDownload}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold text-sm hover:bg-emerald-100 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                {lesson.downloadLabel || 'Ажлын хуудас татах'}
              </button>
            )
          )}

          {/* External Exercise */}
          {safeExternal && (
            <a
              href={safeExternal}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-[#172033] font-semibold text-sm hover:border-[#06B6D4] hover:text-cyan-700"
            >
              <BookOpen className="w-4 h-4 text-[#06B6D4]" />
              {lesson.externalPlatform || 'Гадаад дасгал'} нээх
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}

          {/* Completion / XP */}
          {onToggleComplete && (
            <button
              type="button"
              onClick={() => onToggleComplete(lesson)}
              className={`ml-auto inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm transition-all cursor-pointer ${
                isCompleted
                  ? 'bg-emerald-100 border border-emerald-300 text-emerald-800 hover:bg-emerald-200/70'
                  : 'bg-gradient-to-r from-[#10B981] to-teal-500 text-white shadow-sm shadow-emerald-500/25 hover:brightness-105'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              {isCompleted
                ? 'Хичээл дууссан ✓ (Цуцлах)'
                : `Дууссан гэж тэмдэглэх (+${lesson.xpReward} XP)`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
