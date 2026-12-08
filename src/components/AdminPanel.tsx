import React, { useEffect, useState } from 'react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Edit3,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FolderOpen,
  Layers,
  LayoutDashboard,
  Loader2,
  LogOut,
  Plus,
  Search,
  Settings,
  Trash2,
  Trophy,
} from 'lucide-react';
import {
  DEFAULT_SITE_SETTINGS,
  GENERATED_IMAGES,
} from '../data/sampleCurriculum';
import { auth, checkFirestoreConnection } from '../lib/firebase';
import {
  BackendAdminVerifyStatus,
  checkIsVerifiedAdmin,
  createOrUpdateLesson,
  createOrUpdateQuiz,
  deleteLessonById,
  deleteQuizById,
  fetchAdminAllowlist,
  fetchAdminsList,
  fetchAllChallengesAdmin,
  fetchAllLessonsAdmin,
  fetchAllMaterialsAdmin,
  fetchAllParentReportsAdmin,
  fetchAllQuizzesAdmin,
  fetchSiteSettings,
  saveGradeSection,
  seedSampleCurriculumToFirestore,
  toggleLessonPublished,
  toggleQuizPublished,
  verifyAdminSessionBackend,
} from '../services/lmsService';
import {
  AdminAllowlistEntry,
  AdminUser,
  ChallengeItem,
  DifficultyLevel,
  GradeNumber,
  GradeSection,
  Lesson,
  LessonCategory,
  MaterialItem,
  ParentReport,
  QuestionType,
  Quiz,
  QuizQuestion,
  SiteSettings,
} from '../types/lms';
import {
  AdminChallengesManager,
  AdminMaterialsManager,
} from './AdminContentManagers';
import { AdminCsvImporter } from './AdminCsvImporter';
import {
  AdminDashboardOverview,
  AdminSectionTab,
} from './AdminDashboardOverview';
import { AdminLoginPage } from './AdminLoginPage';
import { AdminSettingsSection } from './AdminSettingsSection';
import { SimulatorId } from './InteractiveSimulators';
import { LessonViewerModal } from './LessonViewerModal';
import { QuizRunner } from './QuizRunner';

interface AdminPanelProps {
  grades: GradeSection[];
  onCurriculumChanged: () => Promise<void>;
  onBackHome?: () => void;
  onOpenSimulator?: (simId: SimulatorId) => void;
}

const EMPTY_LESSON_FORM: Omit<
  Lesson,
  'id' | 'createdAt' | 'updatedAt' | 'authorUid'
> = {
  grade: 4,
  category: 'lesson',
  topic: 'Алгоритм',
  objectives: [''],
  title: '',
  summary: '',
  content: '',
  durationMinutes: 20,
  xpReward: 120,
  difficulty: 'Анхан',
  imageUrl: GENERATED_IMAGES.blocks,
  videoUrl: '',
  downloadUrl: '',
  downloadLabel: '',
  externalUrl: '',
  externalPlatform: 'Code.org',
  simulatorId: '',
  published: true,
  orderIndex: 1,
};

const ADMIN_TABS: {
  id: AdminSectionTab;
  label: string;
  icon: React.ReactNode;
  activeClass: string;
}[] = [
  {
    id: 'dashboard',
    label: 'Хяналтын самбар',
    icon: <LayoutDashboard className="w-4 h-4" />,
    activeClass: 'bg-gradient-to-r from-[#7C3AED] to-blue-600 text-white shadow-sm',
  },
  {
    id: 'lessons',
    label: 'Хичээлүүд',
    icon: <BookOpen className="w-4 h-4" />,
    activeClass: 'bg-[#7C3AED] text-white shadow-sm',
  },
  {
    id: 'materials',
    label: 'Нэмэлт материал',
    icon: <FolderOpen className="w-4 h-4" />,
    activeClass: 'bg-[#06B6D4] text-white shadow-sm',
  },
  {
    id: 'quizzes',
    label: 'Сорилууд',
    icon: <ClipboardCheck className="w-4 h-4" />,
    activeClass: 'bg-[#F59E0B] text-white shadow-sm',
  },
  {
    id: 'challenges',
    label: 'Challenge Төв',
    icon: <Trophy className="w-4 h-4" />,
    activeClass: 'bg-[#EC4899] text-white shadow-sm',
  },
  {
    id: 'csv',
    label: 'Эцэг эхийн тайлан',
    icon: <FileSpreadsheet className="w-4 h-4" />,
    activeClass: 'bg-[#10B981] text-white shadow-sm',
  },
  {
    id: 'grades',
    label: 'Ангиуд',
    icon: <Layers className="w-4 h-4" />,
    activeClass: 'bg-gradient-to-r from-blue-600 to-[#7C3AED] text-white shadow-sm',
  },
  {
    id: 'settings',
    label: 'Тохиргоо',
    icon: <Settings className="w-4 h-4" />,
    activeClass: 'bg-[#172033] text-white shadow-sm',
  },
];

function mapFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  if (code === 'auth/popup-closed-by-user') {
    return 'Google нэвтрэх цонх хаагдлаа. Дахин оролдоно уу.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Таны хөтөч popup цонхыг хаасан байна. Хөтчийн тохиргооноос popup зөвшөөрөөд дахин оролдоно уу.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'Энэ домэйн Firebase Console → Authentication → Authorized domains жагсаалтад бүртгэгдээгүй байна.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Firebase Console дээр Google Sign-In арга идэвхжээгүй байна.';
  }
  return err instanceof Error
    ? err.message
    : 'Google нэвтрэлтийн үед алдаа гарлаа.';
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  grades,
  onCurriculumChanged,
  onBackHome,
  onOpenSimulator,
}) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');

  const [activeTab, setActiveTab] = useState<AdminSectionTab>('dashboard');
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [challenges, setChallenges] = useState<ChallengeItem[]>([]);
  const [reports, setReports] = useState<ParentReport[]>([]);
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [allowlist, setAllowlist] = useState<AdminAllowlistEntry[]>([]);

  const [loadingData, setLoadingData] = useState(false);
  const [savingAction, setSavingAction] = useState(false);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [firestoreConnected, setFirestoreConnected] = useState<boolean | null>(null);
  const [connectionError, setConnectionError] = useState('');

  // Lesson editor state
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
  const [lessonForm, setLessonForm] = useState(EMPTY_LESSON_FORM);
  const [showLessonEditor, setShowLessonEditor] = useState(false);
  const [previewLesson, setPreviewLesson] = useState<Lesson | null>(null);
  const [gradeFilter, setGradeFilter] = useState<number>(0);
  const [lessonSearch, setLessonSearch] = useState('');
  const [confirmDeleteLessonId, setConfirmDeleteLessonId] = useState<string | null>(null);

  // Quiz editor state
  const [editingQuizId, setEditingQuizId] = useState<string | null>(null);
  const [quizTitle, setQuizTitle] = useState('');
  const [quizDesc, setQuizDesc] = useState('');
  const [quizSubject, setQuizSubject] = useState('Мэдээлэл зүй');
  const [quizCustomSubject, setQuizCustomSubject] = useState(false);
  const [quizTopic, setQuizTopic] = useState('Алгоритм');
  const [quizDifficulty, setQuizDifficulty] = useState<DifficultyLevel>('Дунд');
  const [quizHasTimeLimit, setQuizHasTimeLimit] = useState(true);
  const [quizTimeLimit, setQuizTimeLimit] = useState(15);
  const [quizPassingScore, setQuizPassingScore] = useState(70);
  const [quizGrade, setQuizGrade] = useState<GradeNumber>(4);
  const [quizXp, setQuizXp] = useState(150);
  const [quizPublished, setQuizPublished] = useState(true);
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([
    {
      id: 'q-1',
      type: 'multiple_choice',
      topic: 'Алгоритм',
      points: 10,
      prompt: '',
      options: ['', '', '', ''],
      correctIndex: 0,
      correctIndices: [0],
      acceptedAnswers: [],
      explanation: '',
    },
  ]);
  const [showQuizEditor, setShowQuizEditor] = useState(false);
  const [quizFormError, setQuizFormError] = useState('');
  const [quizGradeFilter, setQuizGradeFilter] = useState<number>(0);
  const [quizSearch, setQuizSearch] = useState('');
  const [previewQuiz, setPreviewQuiz] = useState<Quiz | null>(null);
  const [confirmDeleteQuizId, setConfirmDeleteQuizId] = useState<string | null>(null);

  // Grade editor state
  const [selectedGradeEdit, setSelectedGradeEdit] = useState<GradeSection | null>(
    null
  );

  // Site settings & backend verification status
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(
    DEFAULT_SITE_SETTINGS
  );
  const [backendVerify, setBackendVerify] =
    useState<BackendAdminVerifyStatus | null>(null);

  const verifyConnection = async () => {
    const res = await checkFirestoreConnection();
    setFirestoreConnected(res.connected);
    setConnectionError(res.error || '');
  };

  const loadAdminData = async () => {
    setLoadingData(true);
    setErrorMsg('');
    try {
      await verifyConnection();
      const [l, m, q, c, r, a, al, cfg] = await Promise.all([
        fetchAllLessonsAdmin(),
        fetchAllMaterialsAdmin(),
        fetchAllQuizzesAdmin(),
        fetchAllChallengesAdmin(),
        fetchAllParentReportsAdmin(),
        fetchAdminsList(),
        fetchAdminAllowlist(),
        fetchSiteSettings(),
      ]);
      setLessons(l);
      setMaterials(m);
      setQuizzes(q);
      setChallenges(c);
      setReports(r);
      setAdmins(a);
      setAllowlist(al);
      setSiteSettings(cfg);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Өгөгдлийн сангаас мэдээлэл ачаалахад алдаа гарлаа.'
      );
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (current) => {
      setUser(current);
      if (current) {
        const [verified, serverStatus] = await Promise.all([
          checkIsVerifiedAdmin(
            current.uid,
            current.email,
            current.emailVerified
          ),
          verifyAdminSessionBackend(current),
        ]);
        setBackendVerify(serverStatus);
        const isAuthorized = verified || serverStatus.serverAllowlisted;
        setIsAdmin(isAuthorized);
        if (isAuthorized) {
          await loadAdminData();
        }
      } else {
        setIsAdmin(false);
        setBackendVerify(null);
      }
      setAuthReady(true);
    });
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGoogleSignIn = async () => {
    setAuthError('');
    setSigningIn(true);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setIsAdmin(false);
    setLessons([]);
    setMaterials([]);
    setQuizzes([]);
    setChallenges([]);
    setReports([]);
    setAllowlist([]);
    setAdmins([]);
    setFeedback('');
    setErrorMsg('');
  };

  const refreshAll = async () => {
    await loadAdminData();
    await onCurriculumChanged();
  };

  const handleSeedCurriculum = async () => {
    if (!user) return;
    setLoadingData(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const res = await seedSampleCurriculumToFirestore(user.uid);
      setFeedback(
        `Амжилттай! ${res.gradesCount} анги, ${res.lessonsCount} хичээл, ${res.materialsCount} материал, ${res.quizzesCount} сорил, ${res.challengesCount} challenge Firestore руу хадгалагдлаа.`
      );
      await refreshAll();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Жишээ агуулга суулгах үед алдаа гарлаа.'
      );
    } finally {
      setLoadingData(false);
    }
  };

  const handleSaveLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingAction(true);
    setErrorMsg('');
    try {
      await createOrUpdateLesson(editingLessonId, lessonForm, user.uid);
      setFeedback(
        editingLessonId
          ? 'Хичээл амжилттай шинэчлэгдлээ.'
          : 'Шинэ хичээл амжилттай үүслээ.'
      );
      setShowLessonEditor(false);
      setEditingLessonId(null);
      setLessonForm(EMPTY_LESSON_FORM);
      await refreshAll();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Хичээл хадгалахад алдаа гарлаа.'
      );
    } finally {
      setSavingAction(false);
    }
  };

  const handleEditLesson = (l: Lesson) => {
    setEditingLessonId(l.id);
    setLessonForm({
      grade: l.grade,
      category: l.category,
      topic: l.topic || '',
      objectives: l.objectives && l.objectives.length > 0 ? l.objectives : [''],
      title: l.title,
      summary: l.summary,
      content: l.content,
      durationMinutes: l.durationMinutes,
      xpReward: l.xpReward,
      difficulty: l.difficulty,
      imageUrl: l.imageUrl || '',
      videoUrl: l.videoUrl || '',
      downloadUrl: l.downloadUrl || '',
      downloadLabel: l.downloadLabel || '',
      externalUrl: l.externalUrl || '',
      externalPlatform: l.externalPlatform || '',
      simulatorId: l.simulatorId || '',
      published: l.published,
      orderIndex: l.orderIndex,
    });
    setShowLessonEditor(true);
  };

  const handleToggleLesson = async (l: Lesson) => {
    setBusyItemId(l.id);
    setErrorMsg('');
    try {
      await toggleLessonPublished(l);
      setFeedback(
        l.published
          ? `"${l.title}" хичээл ноорог боллоо.`
          : `"${l.title}" хичээл амжилттай нийтлэгдлээ.`
      );
      await refreshAll();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Хичээлийн төлөв өөрчлөхөд алдаа гарлаа.'
      );
    } finally {
      setBusyItemId(null);
    }
  };

  const handleDeleteLesson = async (id: string) => {
    setBusyItemId(id);
    setErrorMsg('');
    try {
      await deleteLessonById(id);
      setConfirmDeleteLessonId(null);
      setFeedback('Хичээл амжилттай устгагдлаа.');
      await refreshAll();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Хичээл устгахад алдаа гарлаа.'
      );
    } finally {
      setBusyItemId(null);
    }
  };

  const handleSaveQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setQuizFormError('');
    setErrorMsg('');

    if (!quizTitle.trim() || !quizDesc.trim()) {
      setQuizFormError('Сорилын гарчиг болон тайлбарыг бүрэн бөглөнө үү.');
      return;
    }

    if (quizQuestions.length === 0) {
      setQuizFormError('Дор хаяж 1 асуулт нэмнэ үү.');
      return;
    }

    for (let i = 0; i < quizQuestions.length; i++) {
      const q = quizQuestions[i];
      const qType = q.type || 'multiple_choice';
      if (!q.prompt.trim()) {
        setQuizFormError(`${i + 1}-р асуултын өгүүлбэрийг бичнэ үү.`);
        return;
      }
      if (qType === 'multiple_choice' || qType === 'true_false') {
        const cleanOpts = (q.options || []).map((o) => o.trim());
        if (cleanOpts.length < 2 || cleanOpts.some((o) => !o)) {
          setQuizFormError(`${i + 1}-р асуултын бүх сонголтыг бөглөнө үү.`);
          return;
        }
      }
      if (qType === 'multiple_select') {
        const cleanOpts = (q.options || []).map((o) => o.trim());
        if (cleanOpts.length < 2 || cleanOpts.some((o) => !o)) {
          setQuizFormError(`${i + 1}-р асуултын бүх сонголтыг бөглөнө үү.`);
          return;
        }
        const validIndices = (q.correctIndices || []).filter(
          (idx) => idx >= 0 && idx < cleanOpts.length
        );
        if (validIndices.length === 0) {
          setQuizFormError(
            `${i + 1}-р олон сонголттой асуулт дээр дор хаяж 1 зөв хариулт чагтална уу.`
          );
          return;
        }
      }
      if (qType === 'short_answer' || qType === 'fill_blank') {
        const cleanAccepted = (q.acceptedAnswers || [])
          .map((a) => a.trim())
          .filter(Boolean);
        if (cleanAccepted.length === 0) {
          setQuizFormError(
            `${i + 1}-р асуулт дээр зөвшөөрөгдөх хариулт оруулна уу.`
          );
          return;
        }
      }
    }

    setSavingAction(true);
    try {
      await createOrUpdateQuiz(
        editingQuizId,
        {
          grade: quizGrade,
          subject: quizSubject.trim() || 'Мэдээлэл зүй',
          topic: quizTopic.trim() || 'Ерөнхий',
          difficulty: quizDifficulty,
          timeLimitMinutes: quizHasTimeLimit
            ? Math.max(1, quizTimeLimit || 15)
            : 0,
          passingScorePercent: quizPassingScore,
          title: quizTitle,
          description: quizDesc,
          xpReward: quizXp,
          published: quizPublished,
          questions: quizQuestions,
        },
        user.uid
      );
      setFeedback(
        editingQuizId
          ? 'Өөрийгөө үнэлэх сорил амжилттай шинэчлэгдлээ.'
          : 'Шинэ сорил амжилттай хадгалагдлаа.'
      );
      setShowQuizEditor(false);
      setEditingQuizId(null);
      setQuizFormError('');
      await refreshAll();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Сорил хадгалахад алдаа гарлаа.';
      setQuizFormError(msg);
      setErrorMsg(msg);
    } finally {
      setSavingAction(false);
    }
  };

  const handleEditQuiz = (q: Quiz) => {
    const presetSubjects = [
      'Мэдээлэл зүй',
      'Алгоритм ба Кодчилол',
      'Бүтээлч кодчилол',
      'Компьютерийн систем',
      'Вэб хөгжүүлэлт',
      'Програмчлал (Python)',
      'Алгоритм ба Өгөгдлийн бүтэц',
      'Дижитал бичиг үсэг',
    ];
    const currentSub = q.subject?.trim() || 'Мэдээлэл зүй';
    setEditingQuizId(q.id);
    setQuizTitle(q.title);
    setQuizDesc(q.description);
    setQuizSubject(currentSub);
    setQuizCustomSubject(!presetSubjects.includes(currentSub));
    setQuizTopic(q.topic || 'Алгоритм');
    setQuizDifficulty(q.difficulty || 'Дунд');
    const hasLimit =
      typeof q.timeLimitMinutes === 'number' ? q.timeLimitMinutes > 0 : true;
    setQuizHasTimeLimit(hasLimit);
    setQuizTimeLimit(
      q.timeLimitMinutes && q.timeLimitMinutes > 0 ? q.timeLimitMinutes : 15
    );
    setQuizPassingScore(q.passingScorePercent || 70);
    setQuizGrade(q.grade);
    setQuizXp(q.xpReward);
    setQuizPublished(q.published);
    setQuizFormError('');
    setQuizQuestions(
      q.questions.length > 0
        ? q.questions.map((item, idx) => ({
            ...item,
            id: item.id || `q-${Date.now()}-${idx + 1}`,
            type: item.type || 'multiple_choice',
            topic: item.topic || q.topic || 'Ерөнхий',
            points: item.points || 10,
            correctIndices: item.correctIndices || [item.correctIndex || 0],
            acceptedAnswers: item.acceptedAnswers || [],
          }))
        : [
            {
              id: `q-${Date.now()}-1`,
              type: 'multiple_choice',
              topic: 'Алгоритм',
              points: 10,
              prompt: '',
              options: ['', '', '', ''],
              correctIndex: 0,
              correctIndices: [0],
              acceptedAnswers: [],
              explanation: '',
            },
          ]
    );
    setShowQuizEditor(true);
  };

  const handleToggleQuiz = async (q: Quiz) => {
    setBusyItemId(q.id);
    setErrorMsg('');
    try {
      await toggleQuizPublished(q);
      setFeedback(
        q.published
          ? `"${q.title}" сорил ноорог боллоо.`
          : `"${q.title}" сорил амжилттай нийтлэгдлээ.`
      );
      await refreshAll();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Сорилын төлөв өөрчлөхөд алдаа гарлаа.'
      );
    } finally {
      setBusyItemId(null);
    }
  };

  const handleDeleteQuiz = async (id: string) => {
    setBusyItemId(id);
    setErrorMsg('');
    try {
      await deleteQuizById(id);
      setConfirmDeleteQuizId(null);
      setFeedback('Сорил амжилттай устгагдлаа.');
      await refreshAll();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Сорил устгахад алдаа гарлаа.'
      );
    } finally {
      setBusyItemId(null);
    }
  };

  const handleSaveGradeEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedGradeEdit) return;
    setSavingAction(true);
    setErrorMsg('');
    try {
      await saveGradeSection(selectedGradeEdit, user.uid);
      setFeedback(`${selectedGradeEdit.title} мэдээлэл хадгалагдлаа.`);
      setSelectedGradeEdit(null);
      await onCurriculumChanged();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Ангийн мэдээлэл хадгалахад алдаа гарлаа.'
      );
    } finally {
      setSavingAction(false);
    }
  };

  if (!authReady) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center text-slate-500 flex items-center justify-center gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-[#7C3AED]" />
        <span>Баталгаажуулалт шалгаж байна...</span>
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <AdminLoginPage
        user={user}
        isAdmin={isAdmin}
        signingIn={signingIn}
        authError={authError}
        onGoogleSignIn={handleGoogleSignIn}
        onSignOut={handleSignOut}
        onBackHome={onBackHome}
      />
    );
  }

  const filteredAdminLessons = lessons.filter((l) => {
    const matchGrade = gradeFilter === 0 ? true : l.grade === gradeFilter;
    const q = lessonSearch.trim().toLowerCase();
    const matchSearch =
      !q ||
      l.title.toLowerCase().includes(q) ||
      (l.topic || '').toLowerCase().includes(q) ||
      l.summary.toLowerCase().includes(q);
    return matchGrade && matchSearch;
  });

  const buildDraftLessonPreview = (): Lesson => ({
    id: editingLessonId || 'preview-lesson',
    ...lessonForm,
    objectives: (lessonForm.objectives || []).map((o) => o.trim()).filter(Boolean),
    authorUid: user.uid,
  });

  const totalQuizPoints = quizQuestions.reduce(
    (sum, q) => sum + Math.max(1, q.points || 1),
    0
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Top Admin Header */}
      <div className="arena-card rounded-3xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-gradient-to-r from-violet-50/70 via-white to-cyan-50/70">
        <div>
          <p className="text-xs text-[#10B981] font-bold">
            Баталгаажсан админ · {user.email}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#172033] mt-1">
            LOGARITHM CMS Удирдлагын Самбар
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={loadingData}
            onClick={handleSeedCurriculum}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-indigo-600 text-white text-xs sm:text-sm font-semibold shadow-sm hover:brightness-105 disabled:opacity-50 cursor-pointer"
          >
            {loadingData ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Database className="w-4 h-4" />
            )}
            Жишээ агуулгыг Firestore-д суулгах
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-[#172033] text-xs sm:text-sm font-semibold hover:border-rose-300 hover:text-rose-600 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Гарах
          </button>
        </div>
      </div>

      {/* Global Success & Error Banners */}
      {feedback && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800 font-medium flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-[#10B981]" />
            {feedback}
          </span>
          <button
            type="button"
            onClick={() => setFeedback('')}
            className="text-xs font-bold underline cursor-pointer"
          >
            Хаах
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700 font-medium flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            {errorMsg}
          </span>
          <button
            type="button"
            onClick={() => setErrorMsg('')}
            className="text-xs font-bold underline cursor-pointer"
          >
            Хаах
          </button>
        </div>
      )}

      {/* Clear Admin Navigation Bar */}
      <nav
        aria-label="Админ удирдлагын цэс"
        className="flex flex-wrap gap-1.5 p-2 rounded-2xl bg-white border border-slate-200 shadow-sm"
      >
        {ADMIN_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              activeTab === tab.id
                ? tab.activeClass
                : 'text-slate-600 hover:text-[#172033] hover:bg-slate-50'
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </nav>

      {/* TAB 0: ADMIN DASHBOARD OVERVIEW */}
      {activeTab === 'dashboard' && (
        <AdminDashboardOverview
          lessons={lessons}
          materials={materials}
          quizzes={quizzes}
          challenges={challenges}
          reports={reports}
          firestoreConnected={firestoreConnected}
          connectionError={connectionError}
          loadingData={loadingData}
          onCheckConnection={loadAdminData}
          onSeedCurriculum={handleSeedCurriculum}
          onNavigateTab={setActiveTab}
        />
      )}

      {/* TAB 1: LESSONS CMS */}
      {activeTab === 'lessons' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setGradeFilter(0)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                  gradeFilter === 0
                    ? 'bg-[#7C3AED] text-white'
                    : 'bg-white border border-slate-200 text-slate-700'
                }`}
              >
                Бүх анги ({lessons.length})
              </button>
              {[4, 5, 6, 7, 8, 9].map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGradeFilter(g)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                    gradeFilter === g
                      ? 'bg-[#7C3AED] text-white'
                      : 'bg-white border border-slate-200 text-slate-700'
                  }`}
                >
                  {g}-р анги
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={lessonSearch}
                  onChange={(e) => setLessonSearch(e.target.value)}
                  placeholder="Хичээл хайх..."
                  className="pl-8 pr-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-[#172033]"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingLessonId(null);
                  setLessonForm(EMPTY_LESSON_FORM);
                  setShowLessonEditor(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl btn-gradient-primary font-semibold text-sm cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Шинэ хичээл нэмэх
              </button>
            </div>
          </div>

          {showLessonEditor && (
            <form
              onSubmit={handleSaveLesson}
              className="arena-card rounded-2xl p-6 space-y-5"
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display text-lg font-bold text-[#172033]">
                  {editingLessonId ? 'Хичээл засах' : 'Шинэ хичээл үүсгэх'}
                </h3>
                <button
                  type="button"
                  onClick={() => setPreviewLesson(buildDraftLessonPreview())}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-violet-300 bg-violet-50 text-xs font-semibold text-[#7C3AED] cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Нийтлэхийн өмнө харах
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-5 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Анги
                  </label>
                  <select
                    value={lessonForm.grade}
                    onChange={(e) =>
                      setLessonForm({
                        ...lessonForm,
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
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Төрөл
                  </label>
                  <select
                    value={lessonForm.category}
                    onChange={(e) =>
                      setLessonForm({
                        ...lessonForm,
                        category: e.target.value as LessonCategory,
                      })
                    }
                    className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
                  >
                    <option value="lesson">Хичээл</option>
                    <option value="video">Видео</option>
                    <option value="simulator">Симулятор</option>
                    <option value="worksheet">Ажлын хуудас</option>
                    <option value="download">Татах материал</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Сэдэв
                  </label>
                  <input
                    maxLength={100}
                    value={lessonForm.topic || ''}
                    onChange={(e) =>
                      setLessonForm({ ...lessonForm, topic: e.target.value })
                    }
                    className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Түвшин
                  </label>
                  <select
                    value={lessonForm.difficulty}
                    onChange={(e) =>
                      setLessonForm({
                        ...lessonForm,
                        difficulty: e.target.value as DifficultyLevel,
                      })
                    }
                    className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
                  >
                    <option value="Анхан">Анхан</option>
                    <option value="Дунд">Дунд</option>
                    <option value="Ахисан">Ахисан</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Мин / XP / Эрэмбэ
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="number"
                      min={1}
                      max={300}
                      title="Хугацаа (мин)"
                      value={lessonForm.durationMinutes}
                      onChange={(e) =>
                        setLessonForm({
                          ...lessonForm,
                          durationMinutes: Number(e.target.value),
                        })
                      }
                      className="w-1/3 rounded-xl bg-[#F8FAFC] border border-slate-300 px-2 py-2 text-xs text-[#172033]"
                    />
                    <input
                      type="number"
                      min={10}
                      max={1000}
                      title="XP оноо"
                      value={lessonForm.xpReward}
                      onChange={(e) =>
                        setLessonForm({
                          ...lessonForm,
                          xpReward: Number(e.target.value),
                        })
                      }
                      className="w-1/3 rounded-xl bg-[#F8FAFC] border border-slate-300 px-2 py-2 text-xs text-[#172033]"
                    />
                    <input
                      type="number"
                      min={0}
                      max={1000}
                      title="Дарааллын дугаар"
                      value={lessonForm.orderIndex}
                      onChange={(e) =>
                        setLessonForm({
                          ...lessonForm,
                          orderIndex: Number(e.target.value),
                        })
                      }
                      className="w-1/3 rounded-xl bg-[#F8FAFC] border border-slate-300 px-2 py-2 text-xs text-[#172033]"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Гарчиг
                </label>
                <input
                  required
                  maxLength={160}
                  value={lessonForm.title}
                  onChange={(e) =>
                    setLessonForm({ ...lessonForm, title: e.target.value })
                  }
                  className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Товч тайлбар
                </label>
                <input
                  required
                  maxLength={500}
                  value={lessonForm.summary}
                  onChange={(e) =>
                    setLessonForm({ ...lessonForm, summary: e.target.value })
                  }
                  className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
                />
              </div>

              {/* Learning Objectives */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-600">
                    Суралцах зорилтууд (Learning Objectives)
                  </label>
                  {(lessonForm.objectives || []).length < 15 && (
                    <button
                      type="button"
                      onClick={() =>
                        setLessonForm({
                          ...lessonForm,
                          objectives: [...(lessonForm.objectives || []), ''],
                        })
                      }
                      className="text-xs font-bold text-[#7C3AED] cursor-pointer"
                    >
                      + Зорилт нэмэх
                    </button>
                  )}
                </div>
                <div className="space-y-2">
                  {(lessonForm.objectives || ['']).map((obj, oIdx) => (
                    <div key={oIdx} className="flex items-center gap-2">
                      <input
                        maxLength={200}
                        placeholder={`Зорилт ${oIdx + 1}: жишээ нь Давталтын блокийг зөв ашиглаж сурах`}
                        value={obj}
                        onChange={(e) => {
                          const next = [...(lessonForm.objectives || [''])];
                          next[oIdx] = e.target.value;
                          setLessonForm({ ...lessonForm, objectives: next });
                        }}
                        className="flex-1 rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-xs sm:text-sm text-[#172033]"
                      />
                      {(lessonForm.objectives || []).length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setLessonForm({
                              ...lessonForm,
                              objectives: (lessonForm.objectives || []).filter(
                                (_, i) => i !== oIdx
                              ),
                            })
                          }
                          className="px-2.5 py-2 rounded-xl border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-700 cursor-pointer"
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
                  Хичээлийн дэлгэрэнгүй текст агуулга
                </label>
                <textarea
                  required
                  rows={5}
                  maxLength={20000}
                  value={lessonForm.content}
                  onChange={(e) =>
                    setLessonForm({ ...lessonForm, content: e.target.value })
                  }
                  className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Зургийн URL
                  </label>
                  <input
                    value={lessonForm.imageUrl || ''}
                    onChange={(e) =>
                      setLessonForm({ ...lessonForm, imageUrl: e.target.value })
                    }
                    placeholder="https://..."
                    className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Видео URL (YouTube / бусад)
                  </label>
                  <input
                    value={lessonForm.videoUrl || ''}
                    onChange={(e) =>
                      setLessonForm({ ...lessonForm, videoUrl: e.target.value })
                    }
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Симулятор холболт
                  </label>
                  <select
                    value={lessonForm.simulatorId || ''}
                    onChange={(e) =>
                      setLessonForm({ ...lessonForm, simulatorId: e.target.value })
                    }
                    className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
                  >
                    <option value="">Холбохгүй</option>
                    <option value="robot-maze">Робот замчлагч</option>
                    <option value="binary-logic">Хоёртын систем ба Логик</option>
                    <option value="algorithm-lab">Алгоритм O(log n)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Татах файлын URL (PDF / Drive)
                  </label>
                  <input
                    value={lessonForm.downloadUrl || ''}
                    onChange={(e) =>
                      setLessonForm({ ...lessonForm, downloadUrl: e.target.value })
                    }
                    placeholder="https://drive.google.com/..."
                    className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Татах товчны нэр
                  </label>
                  <input
                    maxLength={120}
                    value={lessonForm.downloadLabel || ''}
                    onChange={(e) =>
                      setLessonForm({
                        ...lessonForm,
                        downloadLabel: e.target.value,
                      })
                    }
                    placeholder="Жишээ нь: Ажлын хуудас PDF татах"
                    className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Гадаад дасгалын URL (Code.org / Scratch)
                  </label>
                  <div className="flex gap-2">
                    <input
                      maxLength={60}
                      value={lessonForm.externalPlatform || ''}
                      onChange={(e) =>
                        setLessonForm({
                          ...lessonForm,
                          externalPlatform: e.target.value,
                        })
                      }
                      placeholder="Code.org"
                      className="w-1/3 rounded-xl bg-[#F8FAFC] border border-slate-300 px-2.5 py-2 text-xs text-[#172033]"
                    />
                    <input
                      value={lessonForm.externalUrl || ''}
                      onChange={(e) =>
                        setLessonForm({
                          ...lessonForm,
                          externalUrl: e.target.value,
                        })
                      }
                      placeholder="https://studio.code.org/..."
                      className="flex-1 rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-200">
                <label className="inline-flex items-center gap-2 text-sm font-medium text-[#172033] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={lessonForm.published}
                    onChange={(e) =>
                      setLessonForm({ ...lessonForm, published: e.target.checked })
                    }
                    className="accent-[#7C3AED]"
                  />
                  Шууд нийтлэх
                </label>

                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPreviewLesson(buildDraftLessonPreview())}
                    className="px-4 py-2 rounded-xl border border-violet-300 bg-violet-50 text-xs font-semibold text-[#7C3AED] cursor-pointer"
                  >
                    Урьдчилсан харах
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowLessonEditor(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-600 cursor-pointer"
                  >
                    Болих
                  </button>
                  <button
                    type="submit"
                    disabled={savingAction}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl btn-gradient-primary font-semibold text-sm disabled:opacity-50 cursor-pointer"
                  >
                    {savingAction && <Loader2 className="w-4 h-4 animate-spin" />}
                    {savingAction ? 'Хадгалж байна...' : 'Хадгалах'}
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="arena-card rounded-2xl p-6">
            {filteredAdminLessons.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-8">
                Firestore өгөгдлийн санд тохирох хичээл алга байна.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2.5 pr-4">Анги</th>
                      <th className="py-2.5 pr-4">Гарчиг</th>
                      <th className="py-2.5 pr-4">Сэдэв / Төрөл</th>
                      <th className="py-2.5 pr-4">Төлөв</th>
                      <th className="py-2.5 text-right">Үйлдэл</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredAdminLessons.map((l) => (
                      <tr key={l.id} className="text-[#172033]">
                        <td className="py-3 pr-4 font-mono">{l.grade}-р анги</td>
                        <td className="py-3 pr-4 font-semibold">{l.title}</td>
                        <td className="py-3 pr-4 text-slate-500">
                          {l.topic || l.category} · {l.category}
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={`text-xs font-bold ${
                              l.published ? 'text-[#10B981]' : 'text-amber-600'
                            }`}
                          >
                            {l.published ? 'Нийтлэгдсэн' : 'Ноорог'}
                          </span>
                        </td>
                        <td className="py-3 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() => setPreviewLesson(l)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-700 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" /> Харах
                          </button>
                          <button
                            type="button"
                            disabled={busyItemId === l.id}
                            onClick={() => handleToggleLesson(l)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 disabled:opacity-50 cursor-pointer"
                          >
                            {l.published ? (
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
                            onClick={() => handleEditLesson(l)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-violet-200 bg-violet-50 text-xs font-semibold text-[#7C3AED] cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" /> Засах
                          </button>
                          {confirmDeleteLessonId === l.id ? (
                            <span className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={busyItemId === l.id}
                                onClick={() => handleDeleteLesson(l.id)}
                                className="px-2 py-1 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer"
                              >
                                Тийм
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteLessonId(null)}
                                className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs text-slate-600 cursor-pointer"
                              >
                                Үгүй
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteLessonId(l.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-700 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Устгах
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: MATERIALS LIBRARY CMS */}
      {activeTab === 'materials' && (
        <AdminMaterialsManager
          uid={user.uid}
          materials={materials}
          onRefresh={refreshAll}
          onFeedback={setFeedback}
          onError={setErrorMsg}
        />
      )}

      {/* TAB 3: SELF-ASSESSMENT QUIZZES CMS */}
      {activeTab === 'quizzes' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#172033]">
                Өөрийгөө үнэлэх сорилууд ({quizzes.length})
              </h2>
              <p className="text-xs text-slate-500">
                5 төрлийн асуулт, хязгааргүй асуулт нэмэх боломж, хугацаа ба онооны
                босготойгоор удирдана.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingQuizId(null);
                setQuizTitle('');
                setQuizDesc('');
                setQuizSubject('Мэдээлэл зүй');
                setQuizCustomSubject(false);
                setQuizTopic('Алгоритм');
                setQuizDifficulty('Дунд');
                setQuizHasTimeLimit(true);
                setQuizTimeLimit(15);
                setQuizPassingScore(70);
                setQuizGrade(4);
                setQuizXp(150);
                setQuizPublished(true);
                setQuizFormError('');
                setQuizQuestions([
                  {
                    id: `q-${Date.now()}-1`,
                    type: 'multiple_choice',
                    topic: 'Алгоритм',
                    points: 10,
                    prompt: '',
                    options: ['', '', '', ''],
                    correctIndex: 0,
                    correctIndices: [0],
                    acceptedAnswers: [],
                    explanation: '',
                  },
                ]);
                setShowQuizEditor(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#F59E0B] to-orange-500 text-white font-semibold text-sm shadow-sm hover:brightness-105 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Шинэ сорил үүсгэх
            </button>
          </div>

          {/* Quiz List Filters */}
          <div className="arena-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setQuizGradeFilter(0)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                  quizGradeFilter === 0
                    ? 'bg-[#F59E0B] text-white'
                    : 'bg-white border border-slate-200 text-slate-700'
                }`}
              >
                Бүх анги ({quizzes.length})
              </button>
              {[4, 5, 6, 7, 8, 9].map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setQuizGradeFilter(g)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                    quizGradeFilter === g
                      ? 'bg-[#F59E0B] text-white'
                      : 'bg-white border border-slate-200 text-slate-700'
                  }`}
                >
                  {g}-р анги
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={quizSearch}
                onChange={(e) => setQuizSearch(e.target.value)}
                placeholder="Сорил хайх..."
                className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs text-[#172033]"
              />
            </div>
          </div>

          {showQuizEditor && (
            <form
              onSubmit={handleSaveQuiz}
              className="arena-card rounded-2xl p-6 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-display text-lg font-bold text-[#172033]">
                  {editingQuizId
                    ? 'Өөрийгөө үнэлэх сорил засах'
                    : 'Шинэ өөрийгөө үнэлэх сорил'}
                </h3>
                <span className="text-xs font-mono font-bold text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1 rounded-lg">
                  Нийт оноо: {totalQuizPoints} оноо · {quizQuestions.length} асуулт
                </span>
              </div>

              {quizFormError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-700 font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{quizFormError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Анги
                  </label>
                  <select
                    value={quizGrade}
                    onChange={(e) =>
                      setQuizGrade(Number(e.target.value) as GradeNumber)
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
                      onClick={() => setQuizCustomSubject((p) => !p)}
                      className="text-[11px] font-bold text-amber-700 hover:underline cursor-pointer"
                    >
                      {quizCustomSubject ? 'Жагсаалтаас' : 'Өөрөө бичих'}
                    </button>
                  </div>
                  {quizCustomSubject ? (
                    <input
                      required
                      maxLength={100}
                      value={quizSubject}
                      onChange={(e) => setQuizSubject(e.target.value)}
                      placeholder="Судлагдахуун..."
                      className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
                    />
                  ) : (
                    <select
                      value={quizSubject}
                      onChange={(e) => setQuizSubject(e.target.value)}
                      className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
                    >
                      {[
                        'Мэдээлэл зүй',
                        'Алгоритм ба Кодчилол',
                        'Бүтээлч кодчилол',
                        'Компьютерийн систем',
                        'Вэб хөгжүүлэлт',
                        'Програмчлал (Python)',
                        'Алгоритм ба Өгөгдлийн бүтэц',
                        'Дижитал бичиг үсэг',
                      ].map((sub) => (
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
                    maxLength={100}
                    value={quizTopic}
                    onChange={(e) => setQuizTopic(e.target.value)}
                    className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Хүндрэлийн түвшин
                  </label>
                  <select
                    value={quizDifficulty}
                    onChange={(e) =>
                      setQuizDifficulty(e.target.value as DifficultyLevel)
                    }
                    className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
                  >
                    <option value="Анхан">Хялбар (Easy)</option>
                    <option value="Дунд">Дунд (Medium)</option>
                    <option value="Ахисан">Хүнд (Hard)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 px-3 py-2 flex items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={quizHasTimeLimit}
                      onChange={(e) => setQuizHasTimeLimit(e.target.checked)}
                      className="accent-[#F59E0B]"
                    />
                    Хугацааны хязгаартай
                  </label>
                  {quizHasTimeLimit ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={1}
                        max={180}
                        value={quizTimeLimit}
                        onChange={(e) =>
                          setQuizTimeLimit(Number(e.target.value))
                        }
                        className="w-16 rounded-lg bg-white border border-slate-300 px-2 py-1 text-xs font-mono font-bold text-[#172033]"
                      />
                      <span className="text-xs text-slate-500">мин</span>
                    </div>
                  ) : (
                    <span className="text-xs font-semibold text-slate-500">
                      Хязгааргүй
                    </span>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Тэнцэх хувь (%)
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={100}
                    value={quizPassingScore}
                    onChange={(e) =>
                      setQuizPassingScore(Number(e.target.value))
                    }
                    className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    XP шагнал
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={1000}
                    value={quizXp}
                    onChange={(e) => setQuizXp(Number(e.target.value))}
                    className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Сорилын гарчиг
                  </label>
                  <input
                    required
                    maxLength={160}
                    value={quizTitle}
                    onChange={(e) => setQuizTitle(e.target.value)}
                    placeholder="Жишээ нь: 6-р ангийн Хоёртын тооллын үнэлгээ"
                    className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Тайлбар / Зааварчилгаа
                  </label>
                  <input
                    required
                    maxLength={500}
                    value={quizDesc}
                    onChange={(e) => setQuizDesc(e.target.value)}
                    placeholder="Сурагчдад зориулсан сорилын зорилго ба заавар..."
                    className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
                  />
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-[#172033]">
                    Асуултууд ({quizQuestions.length})
                  </h4>
                  <button
                    type="button"
                    onClick={() =>
                      setQuizQuestions((prev) => [
                        ...prev,
                        {
                          id: `q-${Date.now()}-${prev.length + 1}`,
                          type: 'multiple_choice',
                          topic: quizTopic,
                          points: 10,
                          prompt: '',
                          options: ['', '', '', ''],
                          correctIndex: 0,
                          correctIndices: [0],
                          acceptedAnswers: [],
                          explanation: '',
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-violet-50 border border-violet-200 text-xs font-bold text-[#7C3AED] hover:bg-violet-100 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Асуулт нэмэх
                  </button>
                </div>

                {quizQuestions.map((q, qIdx) => {
                  const qType = q.type || 'multiple_choice';
                  return (
                    <div
                      key={q.id}
                      className="rounded-2xl bg-[#F8FAFC] border border-slate-200 p-4 space-y-3"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                        <select
                          value={qType}
                          onChange={(e) => {
                            const nextType = e.target.value as QuestionType;
                            setQuizQuestions((prev) =>
                              prev.map((item, i) =>
                                i === qIdx
                                  ? {
                                      ...item,
                                      type: nextType,
                                      options:
                                        nextType === 'true_false'
                                          ? ['Үнэн', 'Худал']
                                          : nextType === 'short_answer' ||
                                            nextType === 'fill_blank'
                                          ? []
                                          : item.options.length >= 2
                                          ? item.options
                                          : ['', '', '', ''],
                                      correctIndex: 0,
                                      correctIndices:
                                        nextType === 'multiple_select'
                                          ? [0]
                                          : item.correctIndices,
                                    }
                                  : item
                              )
                            );
                          }}
                          className="rounded-xl bg-white border border-slate-300 px-3 py-1.5 text-xs font-semibold text-amber-700"
                        >
                          <option value="multiple_choice">
                            Нэг сонголттой (Single choice)
                          </option>
                          <option value="multiple_select">
                            Олон сонголттой (Multiple choice)
                          </option>
                          <option value="true_false">
                            Үнэн / Худал (True / False)
                          </option>
                          <option value="short_answer">
                            Богино хариулт (Short answer)
                          </option>
                          <option value="fill_blank">
                            Хоосон зай нөхөх (Fill blank)
                          </option>
                        </select>
                        <input
                          placeholder="Сэдвийн нэр (жишээ нь: Давталт)"
                          value={q.topic || ''}
                          onChange={(e) =>
                            setQuizQuestions((prev) =>
                              prev.map((item, i) =>
                                i === qIdx ? { ...item, topic: e.target.value } : item
                              )
                            )
                          }
                          className="rounded-xl bg-white border border-slate-300 px-3 py-1.5 text-xs text-[#172033]"
                        />
                        <div className="flex items-center gap-2">
                          <label className="text-xs font-semibold text-slate-500 whitespace-nowrap">
                            Оноо:
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={100}
                            value={q.points || 1}
                            onChange={(e) =>
                              setQuizQuestions((prev) =>
                                prev.map((item, i) =>
                                  i === qIdx
                                    ? { ...item, points: Number(e.target.value) }
                                    : item
                                )
                              )
                            }
                            className="w-full rounded-xl bg-white border border-slate-300 px-2.5 py-1.5 text-xs font-mono font-bold text-[#172033]"
                          />
                        </div>
                        {quizQuestions.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setQuizQuestions((prev) =>
                                prev.filter((_, i) => i !== qIdx)
                              )
                            }
                            className="text-xs font-semibold text-rose-600 text-right cursor-pointer"
                          >
                            Асуулт устгах
                          </button>
                        )}
                      </div>

                      <input
                        required
                        maxLength={400}
                        placeholder={`Асуулт ${qIdx + 1}`}
                        value={q.prompt}
                        onChange={(e) =>
                          setQuizQuestions((prev) =>
                            prev.map((item, i) =>
                              i === qIdx ? { ...item, prompt: e.target.value } : item
                            )
                          )
                        }
                        className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-sm text-[#172033]"
                      />

                      {(qType === 'multiple_choice' || qType === 'true_false') && (
                        <div className="space-y-2">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {q.options.map((opt, optIdx) => (
                              <div key={optIdx} className="flex items-center gap-2">
                                <input
                                  type="radio"
                                  name={`correct-${q.id}`}
                                  checked={q.correctIndex === optIdx}
                                  onChange={() =>
                                    setQuizQuestions((prev) =>
                                      prev.map((item, i) =>
                                        i === qIdx
                                          ? { ...item, correctIndex: optIdx }
                                          : item
                                      )
                                    )
                                  }
                                  title="Зөв хариултаар сонгох"
                                />
                                <input
                                  required
                                  maxLength={200}
                                  placeholder={`Сонголт ${optIdx + 1}`}
                                  value={opt}
                                  onChange={(e) =>
                                    setQuizQuestions((prev) =>
                                      prev.map((item, i) =>
                                        i === qIdx
                                          ? {
                                              ...item,
                                              options: item.options.map((o, oi) =>
                                                oi === optIdx ? e.target.value : o
                                              ),
                                            }
                                          : item
                                      )
                                    )
                                  }
                                  className="flex-1 rounded-xl bg-white border border-slate-300 px-3 py-1.5 text-xs text-[#172033]"
                                />
                                {qType === 'multiple_choice' && q.options.length > 2 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setQuizQuestions((prev) =>
                                        prev.map((item, i) => {
                                          if (i !== qIdx) return item;
                                          const nextOpts = item.options.filter(
                                            (_, oi) => oi !== optIdx
                                          );
                                          const nextCorrect =
                                            item.correctIndex === optIdx
                                              ? 0
                                              : item.correctIndex > optIdx
                                              ? item.correctIndex - 1
                                              : item.correctIndex;
                                          return {
                                            ...item,
                                            options: nextOpts,
                                            correctIndex: nextCorrect,
                                          };
                                        })
                                      )
                                    }
                                    className="text-[11px] text-rose-600 font-semibold px-1.5 cursor-pointer"
                                  >
                                    ×
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                          {qType === 'multiple_choice' && q.options.length < 6 && (
                            <button
                              type="button"
                              onClick={() =>
                                setQuizQuestions((prev) =>
                                  prev.map((item, i) =>
                                    i === qIdx
                                      ? { ...item, options: [...item.options, ''] }
                                      : item
                                  )
                                )
                              }
                              className="text-[11px] font-bold text-[#7C3AED] hover:underline cursor-pointer"
                            >
                              + Сонголт нэмэх
                            </button>
                          )}
                        </div>
                      )}

                      {qType === 'multiple_select' && (
                        <div className="space-y-2">
                          <p className="text-[11px] text-slate-500">
                            Зөв гэж үзсэн бүх сонголтын өмнөх хайрцгийг чагтална уу:
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {q.options.map((opt, optIdx) => {
                              const checked = (q.correctIndices || []).includes(optIdx);
                              return (
                                <div key={optIdx} className="flex items-center gap-2">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() =>
                                      setQuizQuestions((prev) =>
                                        prev.map((item, i) => {
                                          if (i !== qIdx) return item;
                                          const cur = item.correctIndices || [];
                                          const next = checked
                                            ? cur.filter((x) => x !== optIdx)
                                            : [...cur, optIdx];
                                          return { ...item, correctIndices: next };
                                        })
                                      )
                                    }
                                  />
                                  <input
                                    required
                                    maxLength={200}
                                    placeholder={`Сонголт ${optIdx + 1}`}
                                    value={opt}
                                    onChange={(e) =>
                                      setQuizQuestions((prev) =>
                                        prev.map((item, i) =>
                                          i === qIdx
                                            ? {
                                                ...item,
                                                options: item.options.map((o, oi) =>
                                                  oi === optIdx ? e.target.value : o
                                                ),
                                              }
                                            : item
                                        )
                                      )
                                    }
                                    className="flex-1 rounded-xl bg-white border border-slate-300 px-3 py-1.5 text-xs text-[#172033]"
                                  />
                                  {q.options.length > 2 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setQuizQuestions((prev) =>
                                          prev.map((item, i) => {
                                            if (i !== qIdx) return item;
                                            const nextOpts = item.options.filter(
                                              (_, oi) => oi !== optIdx
                                            );
                                            const nextIndices = (
                                              item.correctIndices || []
                                            )
                                              .filter((x) => x !== optIdx)
                                              .map((x) => (x > optIdx ? x - 1 : x));
                                            return {
                                              ...item,
                                              options: nextOpts,
                                              correctIndices: nextIndices,
                                            };
                                          })
                                        )
                                      }
                                      className="text-[11px] text-rose-600 font-semibold px-1.5 cursor-pointer"
                                    >
                                      ×
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                          {q.options.length < 6 && (
                            <button
                              type="button"
                              onClick={() =>
                                setQuizQuestions((prev) =>
                                  prev.map((item, i) =>
                                    i === qIdx
                                      ? { ...item, options: [...item.options, ''] }
                                      : item
                                  )
                                )
                              }
                              className="text-[11px] font-bold text-[#7C3AED] hover:underline cursor-pointer"
                            >
                              + Сонголт нэмэх
                            </button>
                          )}
                        </div>
                      )}

                      {(qType === 'short_answer' || qType === 'fill_blank') && (
                        <div className="space-y-1">
                          <input
                            required
                            placeholder="Зөвшөөрөгдөх хариултууд (таслалаар тусгаарлана: жишээ нь 8, найм, eight)"
                            value={(q.acceptedAnswers || []).join(', ')}
                            onChange={(e) =>
                              setQuizQuestions((prev) =>
                                prev.map((item, i) =>
                                  i === qIdx
                                    ? {
                                        ...item,
                                        acceptedAnswers: e.target.value
                                          .split(',')
                                          .map((s) => s.trim()),
                                      }
                                    : item
                                )
                              )
                            }
                            onBlur={(e) =>
                              setQuizQuestions((prev) =>
                                prev.map((item, i) =>
                                  i === qIdx
                                    ? {
                                        ...item,
                                        acceptedAnswers: e.target.value
                                          .split(',')
                                          .map((s) => s.trim())
                                          .filter(Boolean),
                                      }
                                    : item
                                )
                              )
                            }
                            className="w-full rounded-xl bg-emerald-50 border border-emerald-300 px-3 py-1.5 text-xs text-emerald-800 font-medium"
                          />
                          <p className="text-[11px] text-slate-500">
                            Жижиг/том үсэг ялгахгүй тул олон хувилбар байвал таслалаар
                            тусгаарлаж бичнэ үү.
                          </p>
                        </div>
                      )}

                      <input
                        maxLength={500}
                        placeholder="Зөв хариултын тайлбар (оноо бодогдсоны дараа харагдана)"
                        value={q.explanation}
                        onChange={(e) =>
                          setQuizQuestions((prev) =>
                            prev.map((item, i) =>
                              i === qIdx
                                ? { ...item, explanation: e.target.value }
                                : item
                            )
                          )
                        }
                        className="w-full rounded-xl bg-white border border-slate-300 px-3 py-1.5 text-xs text-[#172033]"
                      />
                    </div>
                  );
                })}

                <button
                  type="button"
                  onClick={() =>
                    setQuizQuestions((prev) => [
                      ...prev,
                      {
                        id: `q-${Date.now()}-${prev.length + 1}`,
                        type: 'multiple_choice',
                        topic: quizTopic,
                        points: 10,
                        prompt: '',
                        options: ['', '', '', ''],
                        correctIndex: 0,
                        correctIndices: [0],
                        acceptedAnswers: [],
                        explanation: '',
                      },
                    ])
                  }
                  className="w-full py-2.5 rounded-xl border border-dashed border-amber-300 bg-amber-50/60 text-xs font-bold text-amber-800 hover:bg-amber-50 cursor-pointer"
                >
                  + Дараагийн асуулт нэмэх ({quizQuestions.length})
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
                <label className="inline-flex items-center gap-2 text-sm font-medium text-[#172033] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={quizPublished}
                    onChange={(e) => setQuizPublished(e.target.checked)}
                    className="accent-[#F59E0B]"
                  />
                  Шууд нийтлэх
                </label>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewQuiz({
                        id: 'preview-quiz',
                        grade: quizGrade,
                        subject: quizSubject,
                        topic: quizTopic,
                        difficulty: quizDifficulty,
                        timeLimitMinutes: quizHasTimeLimit
                          ? quizTimeLimit
                          : 0,
                        passingScorePercent: quizPassingScore,
                        title: quizTitle || 'Урьдчилсан сорил',
                        description: quizDesc || '',
                        xpReward: quizXp,
                        published: quizPublished,
                        questions: quizQuestions,
                        authorUid: user.uid,
                      })
                    }
                    className="px-4 py-2 rounded-xl border border-amber-300 bg-amber-50 text-xs font-semibold text-amber-800 cursor-pointer"
                  >
                    Нийтлэхийн өмнө турших
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowQuizEditor(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600 cursor-pointer"
                  >
                    Болих
                  </button>
                  <button
                    type="submit"
                    disabled={savingAction}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-gradient-to-r from-[#F59E0B] to-orange-500 text-white font-semibold text-xs disabled:opacity-50 cursor-pointer"
                  >
                    {savingAction && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    {savingAction ? 'Хадгалж байна...' : 'Сорил хадгалах'}
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="arena-card rounded-2xl p-6">
            {(() => {
              const filteredQuizzesAdmin = quizzes.filter((q) => {
                const matchG =
                  quizGradeFilter === 0 || q.grade === quizGradeFilter;
                const s = quizSearch.trim().toLowerCase();
                const matchS =
                  !s ||
                  q.title.toLowerCase().includes(s) ||
                  (q.subject || '').toLowerCase().includes(s) ||
                  (q.topic || '').toLowerCase().includes(s);
                return matchG && matchS;
              });

              if (filteredQuizzesAdmin.length === 0) {
                return (
                  <p className="text-sm text-slate-500 text-center py-6">
                    Сонгосон шүүлтүүрт тохирох сорил алга байна.
                  </p>
                );
              }

              return (
                <div className="space-y-3">
                  {filteredQuizzesAdmin.map((q) => {
                    const maxPts = q.questions.reduce(
                      (acc, item) => acc + Math.max(1, item.points || 1),
                      0
                    );
                    const timeLabel =
                      q.timeLimitMinutes === 0
                        ? 'Хугацаагүй'
                        : `${q.timeLimitMinutes || 15} мин`;
                    return (
                      <div
                        key={q.id}
                        className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#F8FAFC] border border-slate-200 p-4"
                      >
                        <div>
                          <p className="text-xs font-semibold text-amber-700">
                            {q.grade}-р анги · {q.subject || 'Мэдээлэл зүй'} ·{' '}
                            {q.topic || 'Ерөнхий'} · {q.questions.length} асуулт ·{' '}
                            {maxPts} оноо · {timeLabel} · Босго{' '}
                            {q.passingScorePercent || 70}% ·{' '}
                            {q.published ? (
                              <span className="text-[#10B981]">Нийтлэгдсэн</span>
                            ) : (
                              <span className="text-amber-600">Ноорог</span>
                            )}
                          </p>
                          <p className="font-bold text-[#172033]">{q.title}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => setPreviewQuiz(q)}
                            className="px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-700 cursor-pointer"
                          >
                            Турших
                          </button>
                          <button
                            type="button"
                            disabled={busyItemId === q.id}
                            onClick={() => handleToggleQuiz(q)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 disabled:opacity-50 cursor-pointer"
                          >
                            {q.published ? (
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
                            onClick={() => handleEditQuiz(q)}
                            className="px-3 py-1.5 rounded-lg border border-amber-200 bg-amber-50 text-xs font-semibold text-amber-800 cursor-pointer"
                          >
                            Засах
                          </button>
                          {confirmDeleteQuizId === q.id ? (
                            <span className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={busyItemId === q.id}
                                onClick={() => handleDeleteQuiz(q.id)}
                                className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer"
                              >
                                Тийм
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteQuizId(null)}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-600 cursor-pointer"
                              >
                                Үгүй
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteQuizId(q.id)}
                              className="px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-700 cursor-pointer"
                            >
                              Устгах
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* TAB 4: CHALLENGES CMS */}
      {activeTab === 'challenges' && (
        <AdminChallengesManager
          uid={user.uid}
          challenges={challenges}
          onRefresh={refreshAll}
          onFeedback={setFeedback}
          onError={setErrorMsg}
        />
      )}

      {/* TAB 5: GRADES SECTIONS */}
      {activeTab === 'grades' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {grades.map((g) => (
              <div key={g.id} className="arena-card rounded-2xl p-5 space-y-3">
                <p className="text-xs font-bold text-[#7C3AED]">{g.focusArea}</p>
                <h3 className="font-display text-xl font-bold text-[#172033]">
                  {g.title}
                </h3>
                <p className="text-xs text-slate-600">{g.subtitle}</p>
                <button
                  type="button"
                  onClick={() => setSelectedGradeEdit(g)}
                  className="px-3.5 py-1.5 rounded-xl border border-violet-200 bg-violet-50 text-xs font-semibold text-[#7C3AED] cursor-pointer"
                >
                  Ангийн мэдээлэл засах
                </button>
              </div>
            ))}
          </div>

          {selectedGradeEdit && (
            <form
              onSubmit={handleSaveGradeEdit}
              className="arena-card rounded-2xl p-6 space-y-4"
            >
              <h3 className="font-display text-lg font-bold text-[#172033]">
                {selectedGradeEdit.title} засах
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Гарчиг
                  </label>
                  <input
                    required
                    value={selectedGradeEdit.subtitle}
                    onChange={(e) =>
                      setSelectedGradeEdit({
                        ...selectedGradeEdit,
                        subtitle: e.target.value,
                      })
                    }
                    className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Гол чиглэл
                  </label>
                  <input
                    required
                    value={selectedGradeEdit.focusArea}
                    onChange={(e) =>
                      setSelectedGradeEdit({
                        ...selectedGradeEdit,
                        focusArea: e.target.value,
                      })
                    }
                    className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Тайлбар
                </label>
                <textarea
                  required
                  rows={3}
                  value={selectedGradeEdit.description}
                  onChange={(e) =>
                    setSelectedGradeEdit({
                      ...selectedGradeEdit,
                      description: e.target.value,
                    })
                  }
                  className="w-full rounded-xl bg-[#F8FAFC] border border-slate-300 px-3 py-2 text-sm text-[#172033]"
                />
              </div>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedGradeEdit(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-600 cursor-pointer"
                >
                  Болих
                </button>
                <button
                  type="submit"
                  disabled={savingAction}
                  className="px-5 py-2 rounded-xl btn-gradient-primary font-semibold text-sm disabled:opacity-50 cursor-pointer"
                >
                  {savingAction ? 'Хадгалж байна...' : 'Хадгалах'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* TAB 6: CODE.ORG CSV IMPORTER & PARENT REPORTS */}
      {activeTab === 'csv' && (
        <AdminCsvImporter
          uid={user.uid}
          existingReports={reports}
          onRefresh={loadAdminData}
        />
      )}

      {/* TAB 7: ADMIN SETTINGS (SCHOOL BRANDING, GRADES, ANNOUNCEMENTS, STATS, ALLOWLIST, DEPLOY) */}
      {activeTab === 'settings' && (
        <AdminSettingsSection
          user={user}
          siteSettings={siteSettings}
          backendVerify={backendVerify}
          firestoreConnected={firestoreConnected}
          connectionError={connectionError}
          lessons={lessons}
          materials={materials}
          quizzes={quizzes}
          challenges={challenges}
          reports={reports}
          admins={admins}
          allowlist={allowlist}
          onRefreshAll={refreshAll}
          onCheckConnection={verifyConnection}
          onFeedback={setFeedback}
          onError={setErrorMsg}
        />
      )}

      {previewLesson && (
        <LessonViewerModal
          lesson={previewLesson}
          onClose={() => setPreviewLesson(null)}
          onOpenSimulator={(simId) => {
            setPreviewLesson(null);
            onOpenSimulator?.(simId);
          }}
        />
      )}

      {previewQuiz && (
        <QuizRunner quiz={previewQuiz} onClose={() => setPreviewQuiz(null)} />
      )}
    </div>
  );
};
