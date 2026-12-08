import { useCallback, useEffect, useState } from 'react';
import { AdminPanel } from './components/AdminPanel';
import { ChallengeCenter } from './components/ChallengeCenter';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { GradeExplorer } from './components/GradeExplorer';
import { HomePage } from './components/HomePage';
import {
  InteractiveSimulators,
  SimulatorId,
} from './components/InteractiveSimulators';
import {
  DashboardSection,
  LearningDashboard,
} from './components/LearningDashboard';
import { ActivePage, Navbar } from './components/Navbar';
import { ParentPortal } from './components/ParentPortal';
import {
  DEFAULT_GRADE_SECTIONS,
  DEFAULT_SITE_SETTINGS,
  SAMPLE_CHALLENGES,
  SAMPLE_LESSONS,
  SAMPLE_MATERIALS,
  SAMPLE_QUIZZES,
} from './data/sampleCurriculum';
import {
  fetchGradeSections,
  fetchPublishedChallenges,
  fetchPublishedLessons,
  fetchPublishedMaterials,
  fetchPublishedQuizzes,
  fetchSiteSettings,
} from './services/lmsService';
import {
  ChallengeItem,
  GradeNumber,
  GradeSection,
  Lesson,
  MaterialItem,
  Quiz,
  SiteSettings,
} from './types/lms';

export default function App() {
  const [activePage, setActivePage] = useState<ActivePage>('home');
  const [dashboardSection, setDashboardSection] =
    useState<DashboardSection>('lessons');
  const [selectedGrade, setSelectedGrade] = useState<GradeNumber>(4);
  const [activeSimulator, setActiveSimulator] =
    useState<SimulatorId>('robot-maze');

  const [grades, setGrades] = useState<GradeSection[]>(DEFAULT_GRADE_SECTIONS);
  const [lessons, setLessons] = useState<Lesson[]>(SAMPLE_LESSONS);
  const [materials, setMaterials] = useState<MaterialItem[]>(SAMPLE_MATERIALS);
  const [quizzes, setQuizzes] = useState<Quiz[]>(SAMPLE_QUIZZES);
  const [challenges, setChallenges] =
    useState<ChallengeItem[]>(SAMPLE_CHALLENGES);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(
    DEFAULT_SITE_SETTINGS
  );

  const loadPublicCurriculum = useCallback(async () => {
    try {
      const [gData, lRes, mRes, qRes, cRes, cfg] = await Promise.all([
        fetchGradeSections(),
        fetchPublishedLessons(),
        fetchPublishedMaterials(),
        fetchPublishedQuizzes(),
        fetchPublishedChallenges(),
        fetchSiteSettings(),
      ]);
      setGrades(gData);
      setLessons(lRes.lessons);
      setMaterials(mRes.materials);
      setQuizzes(qRes.quizzes);
      setChallenges(cRes.challenges);
      setSiteSettings(cfg);
      if (
        cfg.enabledGrades.length > 0 &&
        !cfg.enabledGrades.includes(selectedGrade)
      ) {
        setSelectedGrade(cfg.enabledGrades[0]);
      }
    } catch {
      // Fall back gracefully to sample curriculum if offline
    }
  }, [selectedGrade]);

  useEffect(() => {
    loadPublicCurriculum();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleOpenSimulator = (simId: SimulatorId) => {
    setActiveSimulator(simId);
    setActivePage('simulators');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenChallengeCenter = () => {
    setActivePage('challenges');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenDashboardSection = (section: DashboardSection) => {
    setDashboardSection(section);
    setActivePage('dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#172033]">
        <Navbar
          activePage={activePage}
          onNavigate={setActivePage}
          siteSettings={siteSettings}
        />

        <main className="flex-1">
          {activePage === 'home' && (
            <HomePage
              grades={grades}
              lessons={lessons}
              materials={materials}
              quizzes={quizzes}
              challenges={challenges}
              siteSettings={siteSettings}
              onSelectGrade={setSelectedGrade}
              onNavigate={setActivePage}
              onOpenDashboardSection={handleOpenDashboardSection}
              onOpenSimulator={handleOpenSimulator}
            />
          )}

          {activePage === 'dashboard' && (
            <LearningDashboard
              lessons={lessons}
              materials={materials}
              quizzes={quizzes}
              challenges={challenges}
              initialSection={dashboardSection}
              onOpenSimulator={handleOpenSimulator}
              onOpenChallengeCenter={handleOpenChallengeCenter}
            />
          )}

          {activePage === 'grades' && (
            <GradeExplorer
              grades={grades}
              lessons={lessons}
              materials={materials}
              quizzes={quizzes}
              challenges={challenges}
              enabledGrades={siteSettings.enabledGrades}
              selectedGrade={selectedGrade}
              onSelectGrade={setSelectedGrade}
              onOpenSimulator={handleOpenSimulator}
              onOpenChallengeCenter={handleOpenChallengeCenter}
            />
          )}

          {activePage === 'simulators' && (
            <InteractiveSimulators initialSimulator={activeSimulator} />
          )}

          {activePage === 'challenges' && (
            <ChallengeCenter challenges={challenges} />
          )}

          {activePage === 'parent' && <ParentPortal />}

          {activePage === 'admin' && (
            <AdminPanel
              grades={grades}
              onCurriculumChanged={loadPublicCurriculum}
              onBackHome={() => setActivePage('home')}
              onOpenSimulator={handleOpenSimulator}
            />
          )}
        </main>

        <Footer
          onNavigate={setActivePage}
          onSelectGrade={setSelectedGrade}
          siteSettings={siteSettings}
        />
      </div>
    </ErrorBoundary>
  );
}
