import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FilePlus2,
  FolderOpen,
  HardDrive,
  LayoutDashboard,
  Layers,
  Menu,
  Moon,
  Save,
  Sliders,
  Sun,
  Users,
  X,
} from 'lucide-react';
import {
  ApplicationStatus,
  CoverLetterTone,
  CVData,
  MasterProfile,
  TailoredApplication,
  WorkspaceState,
} from './types/cv';
import { createInitialWorkspace, SAMPLE_JD } from './data/sampleProfiles';
import {
  FileSystemFileHandleLike,
  loadWorkspaceFromBrowser,
  openPCWorkspaceFile,
  pickAndSavePCWorkspaceFile,
  saveWorkspaceToBrowser,
  writeToLinkedPCFile,
} from './lib/storage';
import { analyzeATS, generateCoverLetterOffline, tailorCVOffline } from './lib/atsEngine';
import { createEmptyCV } from './lib/importer';
import {
  exportCoverLetterToPDF,
  exportCVToATSVectorPDF,
  exportElementToVisualPDF,
  triggerBrowserPrintExport,
} from './lib/exporters';
import { getTemplateById } from './templates/registry';
import { CVPreviewRenderer } from './templates/CVPreviewRenderer';
import { DashboardView } from './components/DashboardView';
import { MasterProfilesView } from './components/MasterProfilesView';
import { AIStatusInfo, TailorStudioView } from './components/TailorStudioView';
import { TemplateGalleryView } from './components/TemplateGalleryView';
import { ImportResumeModal } from './components/ImportResumeModal';

type NavView = 'dashboard' | 'profiles' | 'studio' | 'templates';

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function buildSeededInitialState(): WorkspaceState {
  const base = createInitialWorkspace();
  const primary = base.profiles[0];
  const { tailoredCV, report } = tailorCVOffline(
    primary.cv,
    SAMPLE_JD,
    'Senior Full-Stack Engineer — Platform & Design Systems',
    'Veridian Cloud Systems'
  );
  const coverLetter = generateCoverLetterOffline(
    tailoredCV,
    SAMPLE_JD,
    'Senior Full-Stack Engineer — Platform & Design Systems',
    'Veridian Cloud Systems',
    'concise'
  );
  const now = new Date().toISOString();
  const sampleApp: TailoredApplication = {
    id: 'app-sample-veridian',
    profileId: primary.id,
    company: 'Veridian Cloud Systems',
    roleTitle: 'Senior Full-Stack Engineer — Platform & Design Systems',
    jobDescription: SAMPLE_JD,
    status: 'applied',
    appliedAt: now,
    notes:
      'Submitted tailored CV emphasizing React design systems, PostgreSQL optimization, and OpenLedger Sync.',
    templateId: 'swiss-minimal',
    paperSize: 'a4',
    pageMode: 'multi',
    accentColor: '#1F513F',
    fontScale: 'standard',
    tailoringMode: 'offline',
    cv: tailoredCV,
    atsReport: report,
    coverLetter,
    versions: [
      {
        id: 'ver-init-1',
        label: 'v1 — Initial Offline JD Tailoring',
        createdAt: now,
        templateId: 'swiss-minimal',
        atsScore: report.overallScore,
        cv: JSON.parse(JSON.stringify(tailoredCV)),
        source: 'auto',
      },
    ],
    createdAt: now,
    updatedAt: now,
  };

  return {
    ...base,
    applications: [sampleApp],
    activeApplicationId: sampleApp.id,
  };
}

export default function App() {
  const [workspace, setWorkspace] = useState<WorkspaceState>(() => buildSeededInitialState());
  const [hydrated, setHydrated] = useState(false);
  const [view, setView] = useState<NavView>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [printMode, setPrintMode] = useState<'cv' | 'cover-letter'>('cv');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof document !== 'undefined' && document.documentElement.classList.contains('dark')) {
      return 'dark';
    }
    return 'light';
  });

  const [aiStatus, setAiStatus] = useState<AIStatusInfo>({
    available: false,
    geminiConfigured: false,
    customConfigured: false,
    providers: [],
  });

  const [pcFileHandle, setPcFileHandle] = useState<FileSystemFileHandleLike | null>(null);
  const [pcFileName, setPcFileName] = useState<string | null>(null);
  const [isExportingVisual, setIsExportingVisual] = useState(false);

  const toastTimerRef = useRef<number | null>(null);
  const offscreenSheetRef = useRef<HTMLDivElement | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  // Sync light/dark theme class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem('rest_cv_theme', theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  // Load persisted IndexedDB / localStorage workspace on mount
  useEffect(() => {
    let active = true;
    loadWorkspaceFromBrowser()
      .then((saved) => {
        if (active && saved && saved.profiles.length > 0) {
          setWorkspace(saved);
        }
      })
      .finally(() => {
        if (active) setHydrated(true);
      });

    fetch('/api/ai/status')
      .then((r) => {
        const ct = r.headers.get('content-type') || '';
        return r.ok && ct.includes('application/json') ? r.json() : null;
      })
      .then((data) => {
        if (active && data && typeof data.available === 'boolean') {
          setAiStatus(data as AIStatusInfo);
        }
      })
      .catch(() => {
        // Offline-only / static Netlify hosting stays clean without errors
      });

    return () => {
      active = false;
    };
  }, []);

  // Auto-persist workspace locally (+ sync linked PC file if active)
  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => {
      saveWorkspaceToBrowser(workspace).catch(() => {});
      if (pcFileHandle) {
        writeToLinkedPCFile(pcFileHandle, workspace).catch(() => {});
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [workspace, hydrated, pcFileHandle]);

  const activeProfile = useMemo(
    () =>
      workspace.profiles.find((p) => p.id === workspace.activeProfileId) || workspace.profiles[0],
    [workspace.profiles, workspace.activeProfileId]
  );

  const activeApplication = useMemo(
    () =>
      workspace.applications.find((a) => a.id === workspace.activeApplicationId) ||
      workspace.applications[0] ||
      null,
    [workspace.applications, workspace.activeApplicationId]
  );

  const applicationCountByProfile = useMemo(() => {
    const counts: Record<string, number> = {};
    workspace.applications.forEach((a) => {
      counts[a.profileId] = (counts[a.profileId] || 0) + 1;
    });
    return counts;
  }, [workspace.applications]);

  const handleSaveToPC = async () => {
    try {
      const result = await pickAndSavePCWorkspaceFile({
        ...workspace,
        lastSavedAt: new Date().toISOString(),
      });
      if (result.handle) {
        setPcFileHandle(result.handle);
        setPcFileName(result.fileName);
        notify(`Linked & saved workspace directly to "${result.fileName}" on your PC.`);
      } else {
        notify(`Saved workspace backup "${result.fileName}" to your computer.`);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      notify('Could not save workspace file to PC.');
    }
  };

  const handleOpenFromPC = async () => {
    try {
      const result = await openPCWorkspaceFile();
      setWorkspace(result.state);
      if (result.handle) {
        setPcFileHandle(result.handle);
      }
      setPcFileName(result.fileName);
      notify(`Loaded Rest CV workspace from "${result.fileName}".`);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      notify(err instanceof Error ? err.message : 'Invalid Rest CV workspace file.');
    }
  };

  const handleUpdateProfile = (updated: MasterProfile) => {
    setWorkspace((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) => (p.id === updated.id ? updated : p)),
      lastSavedAt: new Date().toISOString(),
    }));
  };

  const handleCreateProfile = () => {
    const now = new Date().toISOString();
    const newProfile: MasterProfile = {
      id: uid('prof'),
      name: `Career Profile ${workspace.profiles.length + 1}`,
      focusRole: 'Target Role Focus',
      createdAt: now,
      updatedAt: now,
      cv: createEmptyCV(activeProfile?.cv.personal.fullName || 'Your Name'),
    };
    setWorkspace((prev) => ({
      ...prev,
      profiles: [...prev.profiles, newProfile],
      activeProfileId: newProfile.id,
      lastSavedAt: now,
    }));
    setView('profiles');
    notify('Created a new master profile.');
  };

  const handleDuplicateProfile = (id: string) => {
    const source = workspace.profiles.find((p) => p.id === id);
    if (!source) return;
    const now = new Date().toISOString();
    const copy: MasterProfile = {
      ...JSON.parse(JSON.stringify(source)),
      id: uid('prof'),
      name: `${source.name} (Copy)`,
      createdAt: now,
      updatedAt: now,
    };
    setWorkspace((prev) => ({
      ...prev,
      profiles: [...prev.profiles, copy],
      activeProfileId: copy.id,
      lastSavedAt: now,
    }));
    notify(`Duplicated "${source.name}".`);
  };

  const handleDeleteProfile = (id: string) => {
    if (workspace.profiles.length <= 1) return;
    setWorkspace((prev) => {
      const remaining = prev.profiles.filter((p) => p.id !== id);
      return {
        ...prev,
        profiles: remaining,
        activeProfileId: prev.activeProfileId === id ? remaining[0].id : prev.activeProfileId,
        lastSavedAt: new Date().toISOString(),
      };
    });
    notify('Removed master profile.');
  };

  const handleImportResume = (
    cv: CVData,
    mode: 'new-profile' | 'replace-active',
    suggestedName?: string
  ) => {
    const now = new Date().toISOString();
    if (mode === 'new-profile') {
      const created: MasterProfile = {
        id: uid('prof'),
        name: suggestedName?.slice(0, 48) || `Imported Profile ${workspace.profiles.length + 1}`,
        focusRole: cv.personal.headline || 'Imported Track',
        createdAt: now,
        updatedAt: now,
        cv,
      };
      setWorkspace((prev) => ({
        ...prev,
        profiles: [...prev.profiles, created],
        activeProfileId: created.id,
        lastSavedAt: now,
      }));
      setView('profiles');
      notify(`Imported "${created.name}" as a new profile.`);
    } else {
      handleUpdateProfile({
        ...activeProfile,
        cv,
        updatedAt: now,
      });
      setView('profiles');
      notify(`Updated "${activeProfile.name}" with imported resume data.`);
    }
  };

  const applyAIRefinementToCV = async (
    baseCV: CVData,
    jobDescription: string,
    roleTitle: string,
    company: string,
    provider?: 'gemini' | 'custom'
  ): Promise<{ cv: CVData; tipsAdded: number }> => {
    const res = await fetch('/api/ai/tailor', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cvData: baseCV,
        jobDescription,
        roleTitle,
        company,
        provider,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'AI refinement failed.');
    }

    const result = data.result || {};
    const nextCV: CVData = JSON.parse(JSON.stringify(baseCV));

    if (typeof result.headline === 'string' && result.headline.trim()) {
      nextCV.personal.headline = result.headline.trim();
    }
    if (typeof result.summary === 'string' && result.summary.trim()) {
      nextCV.summary = result.summary.trim();
    }
    if (Array.isArray(result.experienceUpdates)) {
      for (const upd of result.experienceUpdates) {
        const target = nextCV.experience.find((e) => e.id === upd.id);
        if (target && Array.isArray(upd.bullets) && upd.bullets.length > 0) {
          target.bullets = upd.bullets.map(String);
        }
      }
    }
    if (Array.isArray(result.projectUpdates)) {
      for (const upd of result.projectUpdates) {
        const target = nextCV.projects.find((p) => p.id === upd.id);
        if (target) {
          if (typeof upd.description === 'string' && upd.description.trim()) {
            target.description = upd.description.trim();
          }
          if (Array.isArray(upd.highlights) && upd.highlights.length > 0) {
            target.highlights = upd.highlights.map(String);
          }
        }
      }
    }

    return {
      cv: nextCV,
      tipsAdded: Array.isArray(result.optimizationTips) ? result.optimizationTips.length : 0,
    };
  };

  const handleCreateTailoredApplication = async (params: {
    profileId: string;
    company: string;
    roleTitle: string;
    jobDescription: string;
    useAI: boolean;
    provider?: 'gemini' | 'custom';
  }) => {
    const profile = workspace.profiles.find((p) => p.id === params.profileId) || activeProfile;

    const offlineResult = tailorCVOffline(
      profile.cv,
      params.jobDescription,
      params.roleTitle,
      params.company
    );

    let finalCV = offlineResult.tailoredCV;
    let modeUsed: 'offline' | 'ai' = 'offline';

    if (params.useAI) {
      try {
        const aiOut = await applyAIRefinementToCV(
          finalCV,
          params.jobDescription,
          params.roleTitle,
          params.company,
          params.provider
        );
        finalCV = aiOut.cv;
        modeUsed = 'ai';
      } catch (err) {
        notify(
          `AI polish unavailable (${err instanceof Error ? err.message : 'error'}). Created CV with Offline Engine.`
        );
      }
    }

    const report = analyzeATS(finalCV, params.jobDescription);
    const coverLetter = generateCoverLetterOffline(
      finalCV,
      params.jobDescription,
      params.roleTitle,
      params.company,
      'concise'
    );
    const now = new Date().toISOString();

    const newApp: TailoredApplication = {
      id: uid('app'),
      profileId: profile.id,
      company: params.company,
      roleTitle: params.roleTitle,
      jobDescription: params.jobDescription,
      status: 'draft',
      notes: '',
      templateId: 'swiss-minimal',
      paperSize: 'a4',
      pageMode: 'multi',
      accentColor: '#1F513F',
      fontScale: 'standard',
      tailoringMode: modeUsed,
      cv: finalCV,
      atsReport: report,
      coverLetter,
      versions: [
        {
          id: uid('ver'),
          label:
            modeUsed === 'ai'
              ? 'v1 — Tailored with Offline + AI Polish'
              : 'v1 — Initial Offline JD Tailoring',
          createdAt: now,
          templateId: 'swiss-minimal',
          atsScore: report.overallScore,
          cv: JSON.parse(JSON.stringify(finalCV)),
          source: modeUsed === 'ai' ? 'ai' : 'auto',
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    setWorkspace((prev) => ({
      ...prev,
      applications: [newApp, ...prev.applications],
      activeProfileId: profile.id,
      activeApplicationId: newApp.id,
      lastSavedAt: now,
    }));

    notify(`Tailored CV created for ${params.company} · ATS match ${report.overallScore}%.`);
  };

  const handleUpdateApplication = (updated: TailoredApplication) => {
    setWorkspace((prev) => ({
      ...prev,
      applications: prev.applications.map((a) => (a.id === updated.id ? updated : a)),
      lastSavedAt: new Date().toISOString(),
    }));
  };

  const handleRefineExistingWithAI = async (
    app: TailoredApplication,
    provider?: 'gemini' | 'custom'
  ) => {
    try {
      const aiOut = await applyAIRefinementToCV(
        app.cv,
        app.jobDescription,
        app.roleTitle,
        app.company,
        provider
      );
      const nextReport = analyzeATS(aiOut.cv, app.jobDescription);
      const now = new Date().toISOString();
      handleUpdateApplication({
        ...app,
        tailoringMode: 'ai',
        cv: aiOut.cv,
        atsReport: nextReport,
        versions: [
          ...app.versions,
          {
            id: uid('ver'),
            label: `v${app.versions.length + 1} — AI Polish Snapshot`,
            createdAt: now,
            templateId: app.templateId,
            atsScore: nextReport.overallScore,
            cv: JSON.parse(JSON.stringify(aiOut.cv)),
            source: 'ai',
          },
        ],
        updatedAt: now,
      });
      notify(`Applied AI refinement · ATS match is now ${nextReport.overallScore}%.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Optional AI polish failed.');
    }
  };

  const handleRefineCoverWithAI = async (
    app: TailoredApplication,
    tone: CoverLetterTone,
    provider?: 'gemini' | 'custom'
  ) => {
    try {
      const res = await fetch('/api/ai/cover-letter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cvData: app.cv,
          jobDescription: app.jobDescription,
          roleTitle: app.roleTitle,
          company: app.company,
          tone,
          provider,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'AI cover letter refinement failed.');
      const now = new Date().toISOString();
      handleUpdateApplication({
        ...app,
        coverLetter: {
          ...app.coverLetter,
          tone,
          subject: data.result?.subject || app.coverLetter.subject,
          body: data.result?.body || app.coverLetter.body,
          updatedAt: now,
        },
        updatedAt: now,
      });
      notify('Refined cover letter using optional AI.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'AI cover letter refinement failed.');
    }
  };

  const handleSaveManualVersion = (appId: string, label: string) => {
    const target = workspace.applications.find((a) => a.id === appId);
    if (!target) return;
    const now = new Date().toISOString();
    handleUpdateApplication({
      ...target,
      versions: [
        ...target.versions,
        {
          id: uid('ver'),
          label,
          createdAt: now,
          templateId: target.templateId,
          atsScore: target.atsReport.overallScore,
          cv: JSON.parse(JSON.stringify(target.cv)),
          source: 'manual',
        },
      ],
      updatedAt: now,
    });
    notify(`Saved version snapshot "${label}".`);
  };

  const handleRestoreVersion = (appId: string, versionId: string) => {
    const target = workspace.applications.find((a) => a.id === appId);
    if (!target) return;
    const snap = target.versions.find((v) => v.id === versionId);
    if (!snap) return;

    const now = new Date().toISOString();
    const restoredCV: CVData = JSON.parse(JSON.stringify(snap.cv));
    const report = analyzeATS(restoredCV, target.jobDescription);

    handleUpdateApplication({
      ...target,
      cv: restoredCV,
      templateId: snap.templateId,
      atsReport: report,
      versions: [
        ...target.versions,
        {
          id: uid('ver'),
          label: `Backup before restoring "${snap.label}"`,
          createdAt: now,
          templateId: target.templateId,
          atsScore: target.atsReport.overallScore,
          cv: JSON.parse(JSON.stringify(target.cv)),
          source: 'restore',
        },
      ],
      updatedAt: now,
    });
    notify(`Restored "${snap.label}" (previous state safely backed up).`);
  };

  const handleUpdateApplicationStatus = (appId: string, status: ApplicationStatus) => {
    const target = workspace.applications.find((a) => a.id === appId);
    if (!target) return;
    handleUpdateApplication({
      ...target,
      status,
      appliedAt:
        status === 'applied' && !target.appliedAt ? new Date().toISOString() : target.appliedAt,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleDuplicateApplication = (appId: string) => {
    const target = workspace.applications.find((a) => a.id === appId);
    if (!target) return;
    const now = new Date().toISOString();
    const copy: TailoredApplication = {
      ...JSON.parse(JSON.stringify(target)),
      id: uid('app'),
      roleTitle: `${target.roleTitle} (Copy)`,
      status: 'draft',
      createdAt: now,
      updatedAt: now,
    };
    setWorkspace((prev) => ({
      ...prev,
      applications: [copy, ...prev.applications],
      activeApplicationId: copy.id,
      lastSavedAt: now,
    }));
    notify('Duplicated tailored CV.');
  };

  const handleDeleteApplication = (appId: string) => {
    setWorkspace((prev) => {
      const remaining = prev.applications.filter((a) => a.id !== appId);
      return {
        ...prev,
        applications: remaining,
        activeApplicationId:
          prev.activeApplicationId === appId ? remaining[0]?.id || null : prev.activeApplicationId,
        lastSavedAt: new Date().toISOString(),
      };
    });
    notify('Deleted application record.');
  };

  const handleSelectTemplateFromGallery = (templateId: string) => {
    const tpl = getTemplateById(templateId);
    if (activeApplication) {
      handleUpdateApplication({
        ...activeApplication,
        templateId: tpl.id,
        paperSize: tpl.paperDefault,
        accentColor: tpl.accentDefault,
        updatedAt: new Date().toISOString(),
      });
      setView('studio');
      notify(`Applied "${tpl.name}" template to active tailored CV.`);
    } else {
      setView('studio');
      notify(`Selected "${tpl.name}". Paste a JD to start tailoring.`);
    }
  };

  const handleDownloadATSPDF = (mode: 'cv' | 'cover-letter') => {
    try {
      if (mode === 'cover-letter' && activeApplication) {
        const baseName = `${activeApplication.cv.personal.fullName}-${activeApplication.company}-${activeApplication.roleTitle}`;
        exportCoverLetterToPDF(activeApplication.cv, activeApplication.coverLetter, baseName, {
          paperSize: activeApplication.paperSize,
          accentColor: activeApplication.accentColor,
        });
        notify('Downloaded Cover Letter (.pdf).');
        return;
      }

      const targetCV = view === 'profiles' ? activeProfile.cv : activeApplication?.cv || activeProfile.cv;
      const paper = activeApplication?.paperSize || 'a4';
      const pageMode = activeApplication?.pageMode || 'multi';
      const accent = activeApplication?.accentColor || '#1F513F';
      const fontScale = activeApplication?.fontScale || 'standard';
      const baseName =
        view === 'profiles' || !activeApplication
          ? `${activeProfile.cv.personal.fullName}-${activeProfile.name}`
          : `${activeApplication.cv.personal.fullName}-${activeApplication.company}-${activeApplication.roleTitle}`;

      const { pageCount } = exportCVToATSVectorPDF(targetCV, baseName, {
        paperSize: paper,
        pageMode,
        accentColor: accent,
        fontScale,
      });
      notify(`Downloaded ATS Vector PDF (${pageCount} ${pageCount === 1 ? 'page' : 'pages'}).`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not generate PDF file.');
    }
  };

  const handleDownloadVisualPDF = async () => {
    if (isExportingVisual) return;
    setIsExportingVisual(true);
    setPrintMode('cv');
    try {
      // Wait a frame so the offscreen unscaled sheet reflects any latest edits
      await new Promise((resolve) => window.requestAnimationFrame(() => resolve(undefined)));
      const paper = activeApplication?.paperSize || 'a4';
      const baseName =
        view === 'profiles' || !activeApplication
          ? `${activeProfile.cv.personal.fullName}-${activeProfile.name}`
          : `${activeApplication.cv.personal.fullName}-${activeApplication.company}-${activeApplication.roleTitle}`;

      const { pageCount } = await exportElementToVisualPDF(offscreenSheetRef.current, baseName, {
        paperSize: paper,
      });
      notify(`Downloaded Visual Template PDF (${pageCount} ${pageCount === 1 ? 'page' : 'pages'}).`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Visual PDF export failed. Try ATS Vector PDF.');
    } finally {
      setIsExportingVisual(false);
    }
  };

  const handleTriggerBrowserPrint = (mode: 'cv' | 'cover-letter') => {
    setPrintMode(mode);
    const paper = activeApplication?.paperSize || 'a4';
    const title = activeApplication
      ? `${activeApplication.cv.personal.fullName} - ${activeApplication.roleTitle}${mode === 'cover-letter' ? ' Cover Letter' : ''}`
      : `${activeProfile.cv.personal.fullName} - CV`;
    window.setTimeout(() => {
      triggerBrowserPrintExport(paper, title);
    }, 80);
  };

  const navItems: Array<{
    id: NavView;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'dashboard', label: 'Dashboard & History', icon: LayoutDashboard },
    { id: 'profiles', label: 'Master Profiles', icon: Users },
    { id: 'studio', label: 'Tailor Studio', icon: Sliders },
    { id: 'templates', label: '22 Templates', icon: Layers },
  ];

  const breadcrumbLabel: Record<NavView, string> = {
    dashboard: 'Dashboard & History',
    profiles: `Master Profiles / ${activeProfile.name}`,
    studio: activeApplication
      ? `Tailor Studio / ${activeApplication.company}`
      : 'Tailor Studio / New JD',
    templates: 'Template Library (22 Styles)',
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#F2F0EA] dark:bg-[#1B1A17] border-r border-[#E5E2DA] dark:border-[#302E29]">
      {/* Brand Wordmark */}
      <div className="h-14 px-5 flex items-center justify-between border-b border-[#E5E2DA] dark:border-[#302E29]">
        <button
          type="button"
          onClick={() => {
            setView('dashboard');
            setMobileMenuOpen(false);
          }}
          className="font-display text-lg font-bold tracking-tight text-[#1F513F] dark:text-[#6CC4A1] whitespace-nowrap"
        >
          Rest CV
        </button>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="p-1.5 text-[#5E5A53] dark:text-[#A8A399] hover:text-[#262420] dark:hover:text-[#EFECE6] hover:bg-[#E7E4DC] dark:hover:bg-[#282622] rounded-lg transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 text-[#6E6A63] dark:text-[#A8A399] hover:text-[#262420] dark:hover:text-[#EFECE6]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Primary Navigation */}
      <nav className="p-3 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = view === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setView(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                active
                  ? 'bg-white dark:bg-[#262420] text-[#1F513F] dark:text-[#6CC4A1] shadow-2xs border border-[#E5E2DA] dark:border-[#38352E]'
                  : 'text-[#524E47] dark:text-[#B5B0A6] hover:bg-[#E9E6DE] dark:hover:bg-[#24221E] hover:text-[#262420] dark:hover:text-[#EFECE6]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Profiles & CV Counter List */}
      <div className="px-4 pt-4 pb-2 flex-1 overflow-y-auto">
        <div className="flex items-center justify-between text-xs font-medium text-[#7A756C] dark:text-[#8E897F] mb-2 px-1">
          <span>Profiles</span>
          <button
            type="button"
            onClick={handleCreateProfile}
            className="text-[#1F513F] dark:text-[#6CC4A1] hover:underline"
          >
            + New
          </button>
        </div>
        <div className="space-y-1">
          {workspace.profiles.map((prof) => {
            const count = applicationCountByProfile[prof.id] || 0;
            const isSelected = prof.id === activeProfile.id;
            return (
              <button
                key={prof.id}
                type="button"
                onClick={() => {
                  setWorkspace((prev) => ({ ...prev, activeProfileId: prof.id }));
                  setView('profiles');
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-xs transition-colors ${
                  isSelected
                    ? 'bg-[#EBF2EE] dark:bg-[#1C2E27] text-[#1F513F] dark:text-[#6CC4A1] font-medium'
                    : 'text-[#4E4A43] dark:text-[#B5B0A6] hover:bg-[#E9E6DE] dark:hover:bg-[#24221E]'
                }`}
              >
                <span className="truncate">{prof.name}</span>
                <span className="font-mono-tabular text-[11px] opacity-80 shrink-0">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Local-First + PC Disk Storage Panel */}
      <div className="p-3.5 border-t border-[#E5E2DA] dark:border-[#302E29] space-y-2.5 bg-[#ECEAE2]/60 dark:bg-[#171613]">
        <div className="flex items-center gap-1.5 text-xs font-medium text-[#3A3731] dark:text-[#E2DFD7]">
          <HardDrive className="w-3.5 h-3.5 text-[#1F513F] dark:text-[#6CC4A1]" />
          <span>Local & PC Storage</span>
        </div>
        <p className="text-[11px] text-[#6E6A63] dark:text-[#9A958B] leading-snug">
          {pcFileName
            ? `Synced with ${pcFileName}`
            : 'Auto-saved in browser. Save a .restcv.json file to store directly on your PC.'}
        </p>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={handleSaveToPC}
            className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#262420] dark:text-[#EFECE6] bg-white dark:bg-[#24221E] border border-[#D8D4CA] dark:border-[#3A3731] hover:bg-[#FAF9F6] dark:hover:bg-[#2C2A25] rounded-md transition-colors whitespace-nowrap"
          >
            <Save className="w-3 h-3 text-[#1F513F] dark:text-[#6CC4A1]" /> Save PC
          </button>
          <button
            type="button"
            onClick={handleOpenFromPC}
            className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#262420] dark:text-[#EFECE6] bg-white dark:bg-[#24221E] border border-[#D8D4CA] dark:border-[#3A3731] hover:bg-[#FAF9F6] dark:hover:bg-[#2C2A25] rounded-md transition-colors whitespace-nowrap"
          >
            <FolderOpen className="w-3 h-3 text-[#1F513F] dark:text-[#6CC4A1]" /> Load PC
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <div className="no-print min-h-screen flex bg-[#F6F5F1] dark:bg-[#151412] text-[#262420] dark:text-[#EFECE6]">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block w-[248px] shrink-0 sticky top-0 h-screen">
          {sidebarContent}
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 lg:hidden flex">
            <div className="w-[268px] max-w-[82vw] h-full shadow-xl">{sidebarContent}</div>
            <div className="flex-1 bg-black/50" onClick={() => setMobileMenuOpen(false)} />
          </div>
        )}

        {/* Main Viewport */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Single-Row Contextual Top Bar */}
          <header className="sticky top-0 z-20 h-14 bg-[#F6F5F1]/95 dark:bg-[#151412]/95 backdrop-blur-xs border-b border-[#E5E2DA] dark:border-[#302E29] px-4 sm:px-6 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 -ml-2 text-[#524E47] dark:text-[#B5B0A6] hover:text-[#262420] dark:hover:text-[#EFECE6] rounded-lg"
                aria-label="Open navigation"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="text-xs sm:text-sm font-medium text-[#6E6A63] dark:text-[#A8A399] truncate">
                <span className="text-[#262420] dark:text-[#EFECE6] font-semibold">Rest CV</span>
                <span className="mx-2 text-[#B8B2A6] dark:text-[#57534C]">/</span>
                <span>{breadcrumbLabel[view]}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                className="lg:hidden p-2 text-[#5E5A53] dark:text-[#A8A399] hover:text-[#262420] dark:hover:text-[#EFECE6] rounded-lg"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              {view !== 'studio' && (
                <button
                  type="button"
                  onClick={() => setView('studio')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#1F513F] hover:bg-[#173E30] dark:bg-[#2D7359] dark:hover:bg-[#3B8F70] rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <FilePlus2 className="w-3.5 h-3.5" /> Tailor Studio
                </button>
              )}
              {view === 'studio' && activeApplication && (
                <button
                  type="button"
                  onClick={() => handleDownloadATSPDF('cv')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#1F513F] hover:bg-[#173E30] dark:bg-[#2D7359] dark:hover:bg-[#3B8F70] rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Download PDF
                </button>
              )}
            </div>
          </header>

          {/* Main Content Container */}
          <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1520px] w-full mx-auto">
            {view === 'dashboard' && (
              <DashboardView
                profiles={workspace.profiles}
                applications={workspace.applications}
                activeProfileId={activeProfile.id}
                onSelectProfile={(id) => {
                  setWorkspace((prev) => ({ ...prev, activeProfileId: id }));
                  setView('profiles');
                }}
                onStartNewTailor={(profId) => {
                  if (profId) {
                    setWorkspace((prev) => ({
                      ...prev,
                      activeProfileId: profId,
                      activeApplicationId: null,
                    }));
                  } else {
                    setWorkspace((prev) => ({ ...prev, activeApplicationId: null }));
                  }
                  setView('studio');
                }}
                onOpenApplication={(appId) => {
                  setWorkspace((prev) => ({ ...prev, activeApplicationId: appId }));
                  setView('studio');
                }}
                onUpdateStatus={handleUpdateApplicationStatus}
                onDuplicateApplication={handleDuplicateApplication}
                onDeleteApplication={handleDeleteApplication}
                onOpenImporter={() => setImportModalOpen(true)}
              />
            )}

            {view === 'profiles' && (
              <MasterProfilesView
                profiles={workspace.profiles}
                activeProfile={activeProfile}
                applicationCountByProfile={applicationCountByProfile}
                onSelectProfile={(id) =>
                  setWorkspace((prev) => ({ ...prev, activeProfileId: id }))
                }
                onUpdateProfile={handleUpdateProfile}
                onCreateProfile={handleCreateProfile}
                onDuplicateProfile={handleDuplicateProfile}
                onDeleteProfile={handleDeleteProfile}
                onOpenImporter={() => setImportModalOpen(true)}
                onTailorFromProfile={(profId) => {
                  setWorkspace((prev) => ({
                    ...prev,
                    activeProfileId: profId,
                    activeApplicationId: null,
                  }));
                  setView('studio');
                }}
                onNotify={notify}
              />
            )}

            {view === 'studio' && (
              <TailorStudioView
                profiles={workspace.profiles}
                activeProfile={activeProfile}
                activeApplication={
                  workspace.activeApplicationId
                    ? workspace.applications.find((a) => a.id === workspace.activeApplicationId) ||
                      null
                    : null
                }
                aiStatus={aiStatus}
                isExportingVisualPDF={isExportingVisual}
                onCreateTailoredApplication={handleCreateTailoredApplication}
                onUpdateApplication={handleUpdateApplication}
                onRefineWithAI={handleRefineExistingWithAI}
                onRefineCoverLetterWithAI={handleRefineCoverWithAI}
                onSaveManualVersion={handleSaveManualVersion}
                onRestoreVersion={handleRestoreVersion}
                onDownloadATSPDF={handleDownloadATSPDF}
                onDownloadVisualPDF={handleDownloadVisualPDF}
                onTriggerBrowserPrint={handleTriggerBrowserPrint}
                onOpenTemplatesGallery={() => setView('templates')}
                onNotify={notify}
              />
            )}

            {view === 'templates' && (
              <TemplateGalleryView
                previewCV={activeApplication?.cv || activeProfile.cv}
                activeTemplateId={activeApplication?.templateId || 'swiss-minimal'}
                onSelectTemplate={handleSelectTemplateFromGallery}
              />
            )}
          </main>
        </div>

        {/* Quick Resume Importer Modal */}
        <ImportResumeModal
          isOpen={importModalOpen}
          onClose={() => setImportModalOpen(false)}
          onImport={handleImportResume}
        />

        {/* Quiet Non-Blocking Toast Confirmation */}
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 max-w-sm rounded-lg border border-[#2D5A4B] dark:border-[#3B8F70] bg-[#1F513F] dark:bg-[#245945] text-white px-4 py-2.5 text-xs font-medium shadow-lg">
            {toast}
          </div>
        )}
      </div>

      {/* Unscaled Offscreen Sheet for Accurate Multi-Page Print & 1:1 Visual Template PDF Capture */}
      <div
        ref={offscreenSheetRef}
        aria-hidden="true"
        className="print-only-offscreen print-only-root bg-white"
      >
        {printMode === 'cover-letter' && activeApplication ? (
          <div className="p-14 font-body text-[#22201D] max-w-[780px] mx-auto leading-relaxed text-[13px]">
            <header className="pb-4 mb-6 border-b border-[#D8D4CA]">
              <h1 className="font-display text-2xl font-bold text-[#141311]">
                {activeApplication.cv.personal.fullName}
              </h1>
              <div className="text-xs text-[#5E5A53] mt-1">
                {[
                  activeApplication.cv.personal.location,
                  activeApplication.cv.personal.email,
                  activeApplication.cv.personal.phone,
                  activeApplication.cv.personal.linkedin,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
            </header>
            <div className="font-semibold text-[#1F513F] mb-5">
              {activeApplication.coverLetter.subject}
            </div>
            <div className="space-y-4 whitespace-pre-line">
              {activeApplication.coverLetter.body}
            </div>
          </div>
        ) : (
          <CVPreviewRenderer
            cv={view === 'profiles' ? activeProfile.cv : activeApplication?.cv || activeProfile.cv}
            templateId={
              view === 'profiles'
                ? 'modern-editorial'
                : activeApplication?.templateId || 'swiss-minimal'
            }
            paperSize={activeApplication?.paperSize || 'a4'}
            pageMode={activeApplication?.pageMode || 'multi'}
            accentColor={
              view === 'profiles' ? '#1F513F' : activeApplication?.accentColor || '#1F513F'
            }
            fontScale={activeApplication?.fontScale || 'standard'}
            forPrint
          />
        )}
      </div>
    </>
  );
}
