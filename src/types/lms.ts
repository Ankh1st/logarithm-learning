export type GradeNumber = 4 | 5 | 6 | 7 | 8 | 9;

export type LessonCategory = 'lesson' | 'video' | 'simulator' | 'worksheet' | 'download';

export type DifficultyLevel = 'Анхан' | 'Дунд' | 'Ахисан';

export type AccentColor = 'cyan' | 'blue' | 'purple';

export type MaterialFileType =
  | 'PDF'
  | 'DOC'
  | 'DOCX'
  | 'PPT'
  | 'PPTX'
  | 'IMAGE'
  | 'VIDEO'
  | 'ZIP'
  | 'LINK'
  | 'DOWNLOAD';

export type QuestionType =
  | 'multiple_choice'
  | 'multiple_select'
  | 'true_false'
  | 'short_answer'
  | 'fill_blank';

export type AchievementTier =
  | 'Давтлага шаардлагатай'
  | 'Сайн'
  | 'Тун сайн'
  | 'Маш сайн';

export type ChallengeCategory =
  | 'coding'
  | 'scratch'
  | 'codeorg'
  | 'blockly'
  | 'logic'
  | 'knowledge'
  | 'practical'
  | 'creative';

export type ChallengeFormat = 'interactive' | 'external' | 'practical';

export interface ExternalResource {
  name: string;
  platform: 'Code.org' | 'Scratch' | 'Blockly Games' | 'Бусад';
  url: string;
  description: string;
}

export interface GradeSection {
  id: string; // e.g., "grade-4"
  gradeNumber: GradeNumber;
  title: string;
  subtitle: string;
  description: string;
  focusArea: string;
  accentColor: AccentColor;
  externalResources: ExternalResource[];
  updatedBy?: string;
  updatedAt?: unknown;
}

export interface Lesson {
  id: string;
  grade: GradeNumber;
  category: LessonCategory;
  topic?: string;
  objectives?: string[];
  title: string;
  summary: string;
  content: string;
  durationMinutes: number;
  xpReward: number;
  difficulty: DifficultyLevel;
  imageUrl?: string;
  videoUrl?: string;
  downloadUrl?: string;
  downloadLabel?: string;
  externalUrl?: string;
  externalPlatform?: string;
  simulatorId?: string;
  published: boolean;
  orderIndex: number;
  authorUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  isSample?: boolean;
}

export interface MaterialItem {
  id: string;
  grade: GradeNumber;
  subject?: string;
  topic: string;
  fileType: MaterialFileType;
  title: string;
  description: string;
  url: string;
  thumbnailUrl?: string;
  uploadDate: string;
  published: boolean;
  authorUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  isSample?: boolean;
}

export interface QuizQuestion {
  id: string;
  type?: QuestionType;
  topic?: string;
  points?: number;
  prompt: string;
  options: string[];
  correctIndex: number;
  correctIndices?: number[];
  acceptedAnswers?: string[];
  explanation: string;
}

export interface Quiz {
  id: string;
  grade: GradeNumber;
  subject?: string;
  topic?: string;
  difficulty?: DifficultyLevel;
  timeLimitMinutes?: number;
  passingScorePercent?: number;
  title: string;
  description: string;
  xpReward: number;
  published: boolean;
  questions: QuizQuestion[];
  authorUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  isSample?: boolean;
}

export interface LocalQuizResult {
  quizId: string;
  quizTitle: string;
  grade: GradeNumber;
  score: number;
  total: number;
  percent: number;
  tier: AchievementTier;
  passed: boolean;
  completedAt: string;
}

export interface ChallengeItem {
  id: string;
  grade: GradeNumber;
  category: ChallengeCategory;
  challengeFormat?: ChallengeFormat;
  difficulty: DifficultyLevel;
  estimatedMinutes?: number;
  title: string;
  shortDescription?: string;
  prompt: string;
  instructions?: string;
  objectives?: string[];
  steps?: string[];
  starterCode?: string;
  imageUrl?: string;
  videoUrl?: string;
  externalUrl?: string;
  externalPlatform?: string;
  resourceUrl?: string;
  resourceLabel?: string;
  expectedResult?: string;
  hints: string[];
  answerType: 'choice' | 'text';
  options?: string[];
  correctAnswer: string;
  explanation: string;
  xpReward: number;
  badgeName: string;
  isDaily?: boolean;
  isWeekly?: boolean;
  published: boolean;
  authorUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  isSample?: boolean;
}

export interface ParentActivityItem {
  name: string;
  status: 'completed' | 'incomplete';
  completionDate?: string;
}

export interface ParentReport {
  id: string;
  studentName: string;
  studentUsername: string;
  grade: GradeNumber;
  classGroup: string;
  courseName: string;
  activities: ParentActivityItem[];
  completedCount: number;
  incompleteCount: number;
  /** -1 indicates overall percentage cannot be reliably calculated from imported CSV */
  progressPercent: number;
  lastActivityDate: string;
  teacherNote: string;
  activeCodeHash: string;
  codeHint: string;
  revoked: boolean;
  importedByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  /** Client-only showcase code for DEMO-LOG-2026 preview; never stored in Firestore */
  demoCode?: string;
}

export interface ParentAccessCodeRecord {
  codeHash: string;
  reportId: string;
  codeHint: string;
  grade: GradeNumber;
  revoked: boolean;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SiteSettings {
  schoolName: string;
  schoolLogoUrl: string;
  academicYear: string;
  enabledGrades: GradeNumber[];
  announcementEnabled: boolean;
  announcementTitle: string;
  announcementText: string;
  updatedByUid?: string;
  updatedAt?: unknown;
}

export interface AdminUser {
  uid: string;
  email: string;
  displayName: string;
  role: 'admin' | 'teacher';
  createdAt?: unknown;
}

export interface AdminAllowlistEntry {
  email: string;
  displayName: string;
  role: 'admin' | 'teacher';
  addedByUid: string;
  createdAt?: unknown;
}
