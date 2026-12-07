import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  Copy,
  Download,
  FileText,
  History,
  Layers,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ApplicationStatus,
  CoverLetterTone,
  CVData,
  MasterProfile,
  PageMode,
  PaperSize,
  TailoredApplication,
} from '../types/cv';
import { CV_TEMPLATES, getTemplateById } from '../templates/registry';
import { CVPreviewRenderer } from '../templates/CVPreviewRenderer';
import { CVDragDropEditor } from './CVDragDropEditor';
import { analyzeATS, generateCoverLetterOffline } from '../lib/atsEngine';
import {
  exportCoverLetterToDocx,
  exportCoverLetterToText,
  exportCVToDocx,
  exportCVToHTML,
  exportCVToJSON,
  exportCVToMarkdown,
  exportCVToPlainText,
} from '../lib/exporters';
import { SAMPLE_JD } from '../data/sampleProfiles';

export interface AIStatusInfo {
  available: boolean;
  geminiConfigured: boolean;
  customConfigured: boolean;
  providers: Array<{ id: 'gemini' | 'custom'; label: string; model: string }>;
}

interface TailorStudioViewProps {
  profiles: MasterProfile[];
  activeProfile: MasterProfile;
  activeApplication: TailoredApplication | null;
  aiStatus: AIStatusInfo;
  isExportingVisualPDF?: boolean;
  onCreateTailoredApplication: (params: {
    profileId: string;
    company: string;
    roleTitle: string;
    jobDescription: string;
    useAI: boolean;
    provider?: 'gemini' | 'custom';
  }) => Promise<void>;
  onUpdateApplication: (next: TailoredApplication) => void;
  onRefineWithAI: (app: TailoredApplication, provider?: 'gemini' | 'custom') => Promise<void>;
  onRefineCoverLetterWithAI: (
    app: TailoredApplication,
    tone: CoverLetterTone,
    provider?: 'gemini' | 'custom'
  ) => Promise<void>;
  onSaveManualVersion: (appId: string, label: string) => void;
  onRestoreVersion: (appId: string, versionId: string) => void;
  onDownloadATSPDF: (mode: 'cv' | 'cover-letter') => void;
  onDownloadVisualPDF: () => Promise<void>;
  onTriggerBrowserPrint: (mode: 'cv' | 'cover-letter') => void;
  onOpenTemplatesGallery: () => void;
  onNotify: (message: string) => void;
}

const ACCENT_PRESETS = [
  { label: 'Forest', hex: '#1F513F' },
  { label: 'Charcoal', hex: '#262420' },
  { label: 'Europass Navy', hex: '#0E4A86' },
  { label: 'Slate Blue', hex: '#243B53' },
  { label: 'Deep Teal', hex: '#1F4B5C' },
  { label: 'Burgundy Ink', hex: '#6B2D38' },
];

export const TailorStudioView: React.FC<TailorStudioViewProps> = ({
  profiles,
  activeProfile,
  activeApplication,
  aiStatus,
  isExportingVisualPDF = false,
  onCreateTailoredApplication,
  onUpdateApplication,
  onRefineWithAI,
  onRefineCoverLetterWithAI,
  onSaveManualVersion,
  onRestoreVersion,
  onDownloadATSPDF,
  onDownloadVisualPDF,
  onTriggerBrowserPrint,
  onOpenTemplatesGallery,
  onNotify,
}) => {
  const [showNewJDForm, setShowNewJDForm] = useState(!activeApplication);
  const [selectedProfileId, setSelectedProfileId] = useState(activeProfile.id);

  // Keep source profile dropdown synced when user switches active profile from sidebar or dashboard
  useEffect(() => {
    setSelectedProfileId(activeProfile.id);
  }, [activeProfile.id]);
  const [company, setCompany] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [jdText, setJdText] = useState('');
  const [useAIOnCreate, setUseAIOnCreate] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState<'gemini' | 'custom'>('gemini');
  const [isBusy, setIsBusy] = useState(false);

  const [leftTab, setLeftTab] = useState<'builder' | 'ats' | 'cover' | 'versions' | 'jd'>('ats');
  const [mobileView, setMobileView] = useState<'controls' | 'preview'>('controls');
  const [zoom, setZoom] = useState(0.72);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [versionLabel, setVersionLabel] = useState('');
  const [compareVersionId, setCompareVersionId] = useState<string | null>(null);
  const [copiedCover, setCopiedCover] = useState(false);
  const [layoutInfo, setLayoutInfo] = useState({ pageCount: 1, autoFitScale: 1 });

  const isCreating = showNewJDForm || !activeApplication;

  const activeTemplate = useMemo(
    () => getTemplateById(activeApplication?.templateId || 'modern-editorial'),
    [activeApplication?.templateId]
  );

  const activePageMode: PageMode = activeApplication?.pageMode || 'multi';

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (jdText.trim().length < 20) {
      onNotify('Paste at least a couple of sentences of the Job Description first.');
      return;
    }
    setIsBusy(true);
    try {
      await onCreateTailoredApplication({
        profileId: selectedProfileId,
        company: company.trim() || 'Target Company',
        roleTitle: roleTitle.trim() || 'Target Role',
        jobDescription: jdText.trim(),
        useAI: useAIOnCreate && aiStatus.available,
        provider: selectedProvider,
      });
      setShowNewJDForm(false);
      setLeftTab('ats');
    } finally {
      setIsBusy(false);
    }
  };

  const handleLoadSampleJD = () => {
    setCompany('Veridian Cloud Systems');
    setRoleTitle('Senior Full-Stack Engineer — Platform & Design Systems');
    setJdText(SAMPLE_JD);
  };

  const handleCVEdit = (nextCV: CVData) => {
    if (!activeApplication) return;
    const updatedATS = analyzeATS(nextCV, activeApplication.jobDescription);
    onUpdateApplication({
      ...activeApplication,
      cv: nextCV,
      atsReport: updatedATS,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleInsertMissingKeyword = (keyword: string) => {
    if (!activeApplication) return;
    const nextCV: CVData = JSON.parse(JSON.stringify(activeApplication.cv));
    if (nextCV.skills.length === 0) {
      nextCV.skills.push({ id: `sk-${Date.now()}`, category: 'Core Skills', items: [keyword] });
    } else {
      const targetGroup = nextCV.skills[0];
      if (!targetGroup.items.some((i) => i.toLowerCase() === keyword.toLowerCase())) {
        targetGroup.items = [keyword, ...targetGroup.items];
      }
    }
    handleCVEdit(nextCV);
    onNotify(`Added "${keyword}" to ${nextCV.skills[0].category} and recalculated ATS match.`);
  };

  const handleRegenerateCoverOffline = (tone: CoverLetterTone) => {
    if (!activeApplication) return;
    const nextCover = generateCoverLetterOffline(
      activeApplication.cv,
      activeApplication.jobDescription,
      activeApplication.roleTitle,
      activeApplication.company,
      tone
    );
    onUpdateApplication({
      ...activeApplication,
      coverLetter: nextCover,
      updatedAt: new Date().toISOString(),
    });
    onNotify(`Updated cover letter (${tone} tone) offline.`);
  };

  const handleRunAIRefine = async () => {
    if (!activeApplication) return;
    setIsBusy(true);
    try {
      await onRefineWithAI(activeApplication, selectedProvider);
    } finally {
      setIsBusy(false);
    }
  };

  const handleRunAICover = async () => {
    if (!activeApplication) return;
    setIsBusy(true);
    try {
      await onRefineCoverLetterWithAI(
        activeApplication,
        activeApplication.coverLetter.tone,
        selectedProvider
      );
    } finally {
      setIsBusy(false);
    }
  };

  const fileBaseName = activeApplication
    ? `${activeApplication.cv.personal.fullName}-${activeApplication.company}-${activeApplication.roleTitle}`
    : 'rest-cv';

  // NEW JD INTAKE SCREEN
  if (isCreating) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#E5E2DA] dark:border-[#302E29]">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#262420] dark:text-[#EFECE6]">
              Tailor a CV to a Job Description
            </h1>
            <p className="text-sm text-[#6E6A63] dark:text-[#A8A399] mt-1">
              Runs 100% locally with our deterministic ATS & relevance engine by default—no AI key required.
            </p>
          </div>
          {activeApplication && (
            <button
              type="button"
              onClick={() => setShowNewJDForm(false)}
              className="px-3.5 py-2 text-xs font-medium text-[#5E5A53] dark:text-[#A8A399] bg-white dark:bg-[#1F1E1B] border border-[#D8D4CA] dark:border-[#3A3731] hover:bg-[#F3F1EC] dark:hover:bg-[#282622] rounded-lg"
            >
              Return to Active CV
            </button>
          )}
        </div>

        <form
          onSubmit={handleCreateSubmit}
          className="rounded-xl border border-[#E5E2DA] dark:border-[#302E29] bg-white dark:bg-[#1F1E1B] p-6 space-y-5"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#5E5A53] dark:text-[#A8A399] mb-1.5">
                Source Master Profile
              </label>
              <select
                value={selectedProfileId}
                onChange={(e) => setSelectedProfileId(e.target.value)}
                className="w-full rounded-lg border border-[#DDD8CE] dark:border-[#3A3731] bg-white dark:bg-[#191815] px-3 py-2 text-sm text-[#262420] dark:text-[#EFECE6] focus:border-[#1F513F] dark:focus:border-[#3B8F70] focus:outline-none"
              >
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.cv.personal.fullName})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5E5A53] dark:text-[#A8A399] mb-1.5">
                Target Company
              </label>
              <input
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="e.g. Veridian Cloud Systems"
                className="w-full rounded-lg border border-[#DDD8CE] dark:border-[#3A3731] bg-white dark:bg-[#191815] px-3 py-2 text-sm text-[#262420] dark:text-[#EFECE6] placeholder:text-[#9A958B] dark:placeholder:text-[#7A756C] focus:border-[#1F513F] dark:focus:border-[#3B8F70] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5E5A53] dark:text-[#A8A399] mb-1.5">
                Target Role Title
              </label>
              <input
                type="text"
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
                placeholder="e.g. Senior Full-Stack Engineer"
                className="w-full rounded-lg border border-[#DDD8CE] dark:border-[#3A3731] bg-white dark:bg-[#191815] px-3 py-2 text-sm text-[#262420] dark:text-[#EFECE6] placeholder:text-[#9A958B] dark:placeholder:text-[#7A756C] focus:border-[#1F513F] dark:focus:border-[#3B8F70] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-[#5E5A53] dark:text-[#A8A399]">
                Paste Job Description (JD)
              </label>
              <button
                type="button"
                onClick={handleLoadSampleJD}
                className="text-xs font-medium text-[#1F513F] dark:text-[#6CC4A1] hover:underline"
              >
                Load Sample JD
              </button>
            </div>
            <textarea
              rows={10}
              value={jdText}
              onChange={(e) => setJdText(e.target.value)}
              placeholder="Paste the full job description including responsibilities and qualifications..."
              className="w-full rounded-lg border border-[#DDD8CE] dark:border-[#3A3731] bg-white dark:bg-[#191815] p-3.5 text-sm text-[#262420] dark:text-[#EFECE6] placeholder:text-[#9A958B] dark:placeholder:text-[#7A756C] focus:border-[#1F513F] dark:focus:border-[#3B8F70] focus:outline-none focus:ring-2 focus:ring-[#1F513F]/15 leading-relaxed"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-[#EFECE6] dark:border-[#2C2A25]">
            <div className="space-y-1">
              <div className="text-xs font-medium text-[#262420] dark:text-[#EFECE6]">
                Tailoring Engine
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#F3F1EC] dark:bg-[#282622]">
                  <button
                    type="button"
                    onClick={() => setUseAIOnCreate(false)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      !useAIOnCreate
                        ? 'bg-white dark:bg-[#1F1E1B] text-[#262420] dark:text-[#EFECE6] shadow-xs'
                        : 'text-[#6E6A63] dark:text-[#A8A399] hover:text-[#262420] dark:hover:text-[#EFECE6]'
                    }`}
                  >
                    Offline Tool Engine (Default)
                  </button>
                  <button
                    type="button"
                    disabled={!aiStatus.available}
                    onClick={() => setUseAIOnCreate(true)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap disabled:opacity-45 ${
                      useAIOnCreate && aiStatus.available
                        ? 'bg-white dark:bg-[#1F1E1B] text-[#1F513F] dark:text-[#6CC4A1] shadow-xs'
                        : 'text-[#6E6A63] dark:text-[#A8A399] hover:text-[#262420] dark:hover:text-[#EFECE6]'
                    }`}
                  >
                    Offline + AI Polish
                  </button>
                </div>

                {useAIOnCreate && aiStatus.providers.length > 1 && (
                  <select
                    value={selectedProvider}
                    onChange={(e) => setSelectedProvider(e.target.value as 'gemini' | 'custom')}
                    className="px-2.5 py-1.5 text-xs border border-[#DDD8CE] dark:border-[#3A3731] rounded-md bg-white dark:bg-[#191815] text-[#262420] dark:text-[#EFECE6]"
                  >
                    {aiStatus.providers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              {!aiStatus.available && (
                <p className="text-[11px] text-[#7A756C] dark:text-[#8E897F]">
                  Optional server AI is unconfigured; Rest CV Offline Engine handles full keyword tailoring, project ranking, ATS scoring, and cover letter drafting locally.
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1F513F] hover:bg-[#173E30] dark:bg-[#2D7359] dark:hover:bg-[#3B8F70] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {isBusy ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" /> Tailoring CV...
                </>
              ) : (
                <>Generate Tailored CV & ATS Report</>
              )}
            </button>
          </div>
        </form>
      </div>
    );
  }

  const comparedVersion = compareVersionId
    ? activeApplication.versions.find((v) => v.id === compareVersionId) || null
    : null;

  const singleSheetHeight = activeApplication.paperSize === 'a4' ? 1123 : 1056;
  const totalStackHeight =
    layoutInfo.pageCount * singleSheetHeight + Math.max(0, layoutInfo.pageCount - 1) * 24;

  return (
    <div className="space-y-4">
      {/* Studio Context Bar */}
      <div className="rounded-xl border border-[#E5E2DA] dark:border-[#302E29] bg-white dark:bg-[#1F1E1B] px-4 py-3 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="min-w-0 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="font-display text-base font-bold text-[#262420] dark:text-[#EFECE6] truncate">
            {activeApplication.roleTitle}
          </h1>
          <span className="text-xs text-[#6E6A63] dark:text-[#A8A399]">
            {activeApplication.company} · ATS{' '}
            <strong className="font-mono-tabular text-[#1F513F] dark:text-[#6CC4A1]">
              {activeApplication.atsReport.overallScore}%
            </strong>{' '}
            · {activeTemplate.name}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            value={activeApplication.status}
            onChange={(e) =>
              onUpdateApplication({
                ...activeApplication,
                status: e.target.value as ApplicationStatus,
                appliedAt:
                  e.target.value === 'applied' && !activeApplication.appliedAt
                    ? new Date().toISOString()
                    : activeApplication.appliedAt,
                updatedAt: new Date().toISOString(),
              })
            }
            className="px-2.5 py-1.5 text-xs font-medium bg-[#FAF9F6] dark:bg-[#282622] border border-[#DDD8CE] dark:border-[#3A3731] rounded-lg text-[#262420] dark:text-[#EFECE6] focus:border-[#1F513F] dark:focus:border-[#3B8F70] focus:outline-none"
          >
            <option value="draft">Status: Draft</option>
            <option value="applied">Status: Applied</option>
            <option value="interview">Status: Interview</option>
            <option value="offer">Status: Offer</option>
            <option value="archived">Status: Archived</option>
          </select>

          <button
            type="button"
            onClick={() => {
              setSelectedProfileId(activeApplication.profileId);
              setCompany('');
              setRoleTitle('');
              setJdText('');
              setShowNewJDForm(true);
            }}
            className="px-3 py-1.5 text-xs font-medium text-[#262420] dark:text-[#EFECE6] bg-white dark:bg-[#24221E] border border-[#D4CFC3] dark:border-[#3A3731] hover:bg-[#F3F1EC] dark:hover:bg-[#2C2A25] rounded-lg transition-colors whitespace-nowrap"
          >
            New JD Tailor
          </button>

          {/* Multi-Format Export Dropdown */}
          <div className="relative">
            <button
              type="button"
              disabled={isExportingVisualPDF}
              onClick={() => setShowExportMenu((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#1F513F] hover:bg-[#173E30] dark:bg-[#2D7359] dark:hover:bg-[#3B8F70] rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              {isExportingVisualPDF ? 'Rendering PDF...' : 'Export CV'}
              <ChevronDown className="w-3.5 h-3.5" />
            </button>

            {showExportMenu && (
              <>
                <div className="fixed inset-0 z-20" onClick={() => setShowExportMenu(false)} />
                <div className="absolute right-0 mt-1.5 w-68 rounded-xl border border-[#E5E2DA] dark:border-[#3A3731] bg-white dark:bg-[#1F1E1B] shadow-lg py-1.5 z-30 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setShowExportMenu(false);
                      onDownloadATSPDF('cv');
                    }}
                    className="w-full px-3.5 py-2 text-left hover:bg-[#F6F5F1] dark:hover:bg-[#282622] flex items-center justify-between text-[#262420] dark:text-[#EFECE6] font-medium"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Download className="w-3.5 h-3.5 text-[#1F513F] dark:text-[#6CC4A1]" /> ATS Vector PDF
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[#1F513F] dark:text-[#6CC4A1]">
                      .pdf
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={isExportingVisualPDF}
                    onClick={async () => {
                      setShowExportMenu(false);
                      await onDownloadVisualPDF();
                    }}
                    className="w-full px-3.5 py-2 text-left hover:bg-[#F6F5F1] dark:hover:bg-[#282622] flex items-center justify-between text-[#262420] dark:text-[#EFECE6] font-medium disabled:opacity-50"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Layers className="w-3.5 h-3.5 text-[#1F513F] dark:text-[#6CC4A1]" /> Visual Template PDF
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[#7A756C] dark:text-[#8E897F]">
                      Exact Design
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowExportMenu(false);
                      onTriggerBrowserPrint('cv');
                    }}
                    className="w-full px-3.5 py-2 text-left hover:bg-[#F6F5F1] dark:hover:bg-[#282622] flex items-center justify-between text-[#5E5A53] dark:text-[#A8A399]"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Printer className="w-3.5 h-3.5" /> Print / Browser Save
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[#7A756C] dark:text-[#8E897F]">
                      {activeApplication.paperSize.toUpperCase()}
                    </span>
                  </button>
                  <div className="my-1 border-t border-[#EFECE6] dark:border-[#302E29]" />
                  <button
                    type="button"
                    onClick={async () => {
                      setShowExportMenu(false);
                      await exportCVToDocx(
                        activeApplication.cv,
                        fileBaseName,
                        activeApplication.accentColor
                      );
                      onNotify('Downloaded Word (.docx) file.');
                    }}
                    className="w-full px-3.5 py-2 text-left hover:bg-[#F6F5F1] dark:hover:bg-[#282622] flex items-center justify-between text-[#262420] dark:text-[#EFECE6]"
                  >
                    <span className="inline-flex items-center gap-2">
                      <FileText className="w-3.5 h-3.5 text-[#1F513F] dark:text-[#6CC4A1]" /> Microsoft Word
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[#7A756C] dark:text-[#8E897F]">
                      .docx
                    </span>
                  </button>
                  <div className="my-1 border-t border-[#EFECE6] dark:border-[#302E29]" />
                  <button
                    type="button"
                    onClick={() => {
                      setShowExportMenu(false);
                      exportCVToHTML(
                        activeApplication.cv,
                        fileBaseName,
                        activeApplication.accentColor
                      );
                      onNotify('Downloaded standalone HTML CV.');
                    }}
                    className="w-full px-3.5 py-2 text-left hover:bg-[#F6F5F1] dark:hover:bg-[#282622] flex items-center justify-between text-[#4A4740] dark:text-[#B5B0A6]"
                  >
                    <span>Standalone Web Page</span>
                    <span className="font-mono-tabular text-[11px] text-[#7A756C]">.html</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowExportMenu(false);
                      exportCVToMarkdown(activeApplication.cv, fileBaseName);
                      onNotify('Downloaded Markdown CV.');
                    }}
                    className="w-full px-3.5 py-2 text-left hover:bg-[#F6F5F1] dark:hover:bg-[#282622] flex items-center justify-between text-[#4A4740] dark:text-[#B5B0A6]"
                  >
                    <span>Markdown Document</span>
                    <span className="font-mono-tabular text-[11px] text-[#7A756C]">.md</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowExportMenu(false);
                      exportCVToPlainText(activeApplication.cv, fileBaseName);
                      onNotify('Downloaded ATS-safe plain text CV.');
                    }}
                    className="w-full px-3.5 py-2 text-left hover:bg-[#F6F5F1] dark:hover:bg-[#282622] flex items-center justify-between text-[#4A4740] dark:text-[#B5B0A6]"
                  >
                    <span>ATS-Safe Plain Text</span>
                    <span className="font-mono-tabular text-[11px] text-[#7A756C]">.txt</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowExportMenu(false);
                      exportCVToJSON(activeApplication.cv, fileBaseName);
                      onNotify('Downloaded portable JSON CV.');
                    }}
                    className="w-full px-3.5 py-2 text-left hover:bg-[#F6F5F1] dark:hover:bg-[#282622] flex items-center justify-between text-[#4A4740] dark:text-[#B5B0A6]"
                  >
                    <span>Structured Portable JSON</span>
                    <span className="font-mono-tabular text-[11px] text-[#7A756C]">.json</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Edit / Preview Switcher */}
      <div className="flex xl:hidden items-center gap-1 p-1 bg-[#EAE7DF] dark:bg-[#24221E] rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setMobileView('controls')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md ${
            mobileView === 'controls'
              ? 'bg-white dark:bg-[#1F1E1B] text-[#262420] dark:text-[#EFECE6]'
              : 'text-[#5E5A53] dark:text-[#A8A399]'
          }`}
        >
          Editor & ATS
        </button>
        <button
          type="button"
          onClick={() => setMobileView('preview')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md ${
            mobileView === 'preview'
              ? 'bg-white dark:bg-[#1F1E1B] text-[#262420] dark:text-[#EFECE6]'
              : 'text-[#5E5A53] dark:text-[#A8A399]'
          }`}
        >
          Live Preview
        </button>
      </div>

      {/* Main Split-Pane Studio */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,490px)_minmax(0,1fr)] gap-5 items-start">
        {/* LEFT PANE */}
        <div className={`space-y-4 ${mobileView === 'preview' ? 'hidden xl:block' : 'block'}`}>
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#EAE7DF] dark:bg-[#24221E] overflow-x-auto">
            {(
              [
                { id: 'ats', label: `ATS (${activeApplication.atsReport.overallScore}%)` },
                { id: 'builder', label: 'Drag Builder' },
                { id: 'cover', label: 'Cover Letter' },
                { id: 'versions', label: `Versions (${activeApplication.versions.length})` },
                { id: 'jd', label: 'JD & Notes' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setLeftTab(t.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  leftTab === t.id
                    ? 'bg-white dark:bg-[#1F1E1B] text-[#262420] dark:text-[#EFECE6] shadow-xs'
                    : 'text-[#5E5A53] dark:text-[#A8A399] hover:text-[#262420] dark:hover:text-[#EFECE6]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* TAB 1: ATS */}
          {leftTab === 'ats' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#E5E2DA] dark:border-[#302E29] bg-white dark:bg-[#1F1E1B] p-5 space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-xs text-[#6E6A63] dark:text-[#A8A399]">
                      Overall ATS Readiness
                    </div>
                    <div className="mt-1 flex items-baseline gap-2.5">
                      <span className="font-mono-tabular text-3xl font-bold text-[#1F513F] dark:text-[#6CC4A1]">
                        {activeApplication.atsReport.overallScore}%
                      </span>
                      <span className="text-xs text-[#6E6A63] dark:text-[#A8A399]">
                        {activeApplication.atsReport.matchedKeywords.length}/
                        {activeApplication.atsReport.matchedKeywords.length +
                          activeApplication.atsReport.missingKeywords.length}{' '}
                        JD terms matched
                      </span>
                    </div>
                  </div>

                  {aiStatus.available && (
                    <div className="flex items-center gap-2 shrink-0">
                      {aiStatus.providers.length > 1 && (
                        <select
                          value={selectedProvider}
                          onChange={(e) =>
                            setSelectedProvider(e.target.value as 'gemini' | 'custom')
                          }
                          className="px-2 py-1.5 text-xs border border-[#DDD8CE] dark:border-[#3A3731] rounded-lg bg-[#FAF9F6] dark:bg-[#282622] text-[#262420] dark:text-[#EFECE6] focus:border-[#1F513F] focus:outline-none"
                        >
                          {aiStatus.providers.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.label}
                            </option>
                          ))}
                        </select>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={handleRunAIRefine}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1F513F] dark:text-[#6CC4A1] bg-[#EBF2EE] dark:bg-[#1C2E27] hover:bg-[#DFECE5] dark:hover:bg-[#243B32] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        {isBusy ? 'Refining...' : 'Optional AI Polish'}
                      </button>
                    </div>
                  )}
                </div>

                <div className="h-2 w-full rounded-full bg-[#EFECE6] dark:bg-[#2C2A25] overflow-hidden">
                  <div
                    className="h-full bg-[#1F513F] dark:bg-[#3B8F70] transition-all duration-300"
                    style={{ width: `${activeApplication.atsReport.overallScore}%` }}
                  />
                </div>

                <div className="grid grid-cols-3 gap-3 pt-2 border-t border-[#F0EDE6] dark:border-[#2C2A25] text-xs">
                  <div>
                    <div className="text-[#7A756C] dark:text-[#8E897F]">Keyword Coverage</div>
                    <div className="font-mono-tabular font-semibold text-[#262420] dark:text-[#EFECE6] mt-0.5">
                      {activeApplication.atsReport.keywordCoverage}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[#7A756C] dark:text-[#8E897F]">Quantified Bullets</div>
                    <div className="font-mono-tabular font-semibold text-[#262420] dark:text-[#EFECE6] mt-0.5">
                      {activeApplication.atsReport.quantifiedBulletRatio}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[#7A756C] dark:text-[#8E897F]">Action Verbs</div>
                    <div className="font-mono-tabular font-semibold text-[#262420] dark:text-[#EFECE6] mt-0.5">
                      {activeApplication.atsReport.actionVerbRatio}%
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[#E5E2DA] dark:border-[#302E29] bg-white dark:bg-[#1F1E1B] p-5 space-y-3">
                <h2 className="font-display text-sm font-semibold text-[#262420] dark:text-[#EFECE6]">
                  Section Impact Scores
                </h2>
                <div className="space-y-3">
                  {activeApplication.atsReport.sectionScores.map((sec) => (
                    <div key={sec.section} className="space-y-1">
                      <div className="flex items-baseline justify-between text-xs">
                        <span className="font-medium text-[#262420] dark:text-[#EFECE6]">
                          {sec.section}
                        </span>
                        <span className="font-mono-tabular text-[#5E5A53] dark:text-[#A8A399]">
                          {sec.score}/100
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[#EFECE6] dark:bg-[#2C2A25] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${sec.score}%`,
                            backgroundColor:
                              sec.status === 'strong'
                                ? '#2D7359'
                                : sec.status === 'moderate'
                                  ? '#C78023'
                                  : '#C94B3B',
                          }}
                        />
                      </div>
                      <div className="text-[11px] text-[#7A756C] dark:text-[#8E897F]">
                        {sec.note}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-[#E5E2DA] dark:border-[#302E29] bg-white dark:bg-[#1F1E1B] p-5 space-y-4">
                <div>
                  <h2 className="font-display text-sm font-semibold text-[#262420] dark:text-[#EFECE6]">
                    Missing JD Keywords (Click to Insert into Skills)
                  </h2>
                  <p className="text-xs text-[#6E6A63] dark:text-[#A8A399] mt-0.5">
                    Only add terms that accurately reflect your real experience.
                  </p>
                  {activeApplication.atsReport.missingKeywords.length === 0 ? (
                    <p className="text-xs text-[#1F513F] dark:text-[#6CC4A1] mt-2 font-medium">
                      All extracted high-priority JD keywords are already present in your CV.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {activeApplication.atsReport.missingKeywords.map((kw) => (
                        <button
                          key={kw}
                          type="button"
                          onClick={() => handleInsertMissingKeyword(kw)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs text-[#9C2F21] dark:text-[#F2A399] bg-[#FDF4F3] dark:bg-[#2E1C1A] hover:bg-[#F9E6E3] dark:hover:bg-[#3B2320] border border-[#ECCBC6] dark:border-[#5C2E28] rounded-md transition-colors"
                        >
                          <Plus className="w-3 h-3" /> {kw}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-[#F0EDE6] dark:border-[#2C2A25]">
                  <div className="text-xs font-medium text-[#262420] dark:text-[#EFECE6] mb-1.5">
                    Matched Keywords ({activeApplication.atsReport.matchedKeywords.length})
                  </div>
                  <div className="text-xs text-[#5E5A53] dark:text-[#A8A399] leading-relaxed">
                    {activeApplication.atsReport.matchedKeywords.length > 0
                      ? activeApplication.atsReport.matchedKeywords.join(' · ')
                      : 'No direct JD keyword matches found yet.'}
                  </div>
                </div>
              </div>

              {activeApplication.atsReport.tips.length > 0 && (
                <div className="rounded-xl border border-[#E5E2DA] dark:border-[#302E29] bg-white dark:bg-[#1F1E1B] p-5 space-y-3">
                  <h2 className="font-display text-sm font-semibold text-[#262420] dark:text-[#EFECE6]">
                    ATS Ranking Recommendations
                  </h2>
                  <div className="divide-y divide-[#F0EDE6] dark:divide-[#2C2A25]">
                    {activeApplication.atsReport.tips.map((tip) => (
                      <div
                        key={tip.id}
                        className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                      >
                        <div>
                          <div className="text-xs font-semibold text-[#262420] dark:text-[#EFECE6]">
                            {tip.title}
                          </div>
                          <p className="text-xs text-[#6E6A63] dark:text-[#A8A399] mt-0.5 leading-relaxed">
                            {tip.detail}
                          </p>
                        </div>
                        {tip.actionKeyword && (
                          <button
                            type="button"
                            onClick={() => handleInsertMissingKeyword(tip.actionKeyword!)}
                            className="px-2.5 py-1 text-[11px] font-medium text-[#1F513F] dark:text-[#6CC4A1] bg-[#EBF2EE] dark:bg-[#1C2E27] hover:bg-[#DFECE5] rounded whitespace-nowrap shrink-0"
                          >
                            + Add
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: BUILDER */}
          {leftTab === 'builder' && (
            <CVDragDropEditor cv={activeApplication.cv} onChange={handleCVEdit} />
          )}

          {/* TAB 3: COVER LETTER */}
          {leftTab === 'cover' && (
            <div className="rounded-xl border border-[#E5E2DA] dark:border-[#302E29] bg-white dark:bg-[#1F1E1B] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-sm font-semibold text-[#262420] dark:text-[#EFECE6]">
                    Tailored Cover Letter
                  </h2>
                  <p className="text-xs text-[#6E6A63] dark:text-[#A8A399]">
                    Synthesized from this JD and your top matching projects & achievements.
                  </p>
                </div>

                <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#F3F1EC] dark:bg-[#282622]">
                  {(['concise', 'narrative', 'formal'] as CoverLetterTone[]).map((tone) => (
                    <button
                      key={tone}
                      type="button"
                      onClick={() => handleRegenerateCoverOffline(tone)}
                      className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                        activeApplication.coverLetter.tone === tone
                          ? 'bg-white dark:bg-[#1F1E1B] text-[#262420] dark:text-[#EFECE6] shadow-xs'
                          : 'text-[#6E6A63] dark:text-[#A8A399] hover:text-[#262420] dark:hover:text-[#EFECE6]'
                      }`}
                    >
                      {tone.charAt(0).toUpperCase() + tone.slice(1)}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5E5A53] dark:text-[#A8A399] mb-1">
                  Subject Line
                </label>
                <input
                  type="text"
                  value={activeApplication.coverLetter.subject}
                  onChange={(e) =>
                    onUpdateApplication({
                      ...activeApplication,
                      coverLetter: {
                        ...activeApplication.coverLetter,
                        subject: e.target.value,
                        updatedAt: new Date().toISOString(),
                      },
                    })
                  }
                  className="w-full rounded-md border border-[#DDD8CE] dark:border-[#3A3731] bg-white dark:bg-[#191815] px-3 py-2 text-sm text-[#262420] dark:text-[#EFECE6] focus:border-[#1F513F] dark:focus:border-[#3B8F70] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5E5A53] dark:text-[#A8A399] mb-1">
                  Letter Body
                </label>
                <textarea
                  rows={14}
                  value={activeApplication.coverLetter.body}
                  onChange={(e) =>
                    onUpdateApplication({
                      ...activeApplication,
                      coverLetter: {
                        ...activeApplication.coverLetter,
                        body: e.target.value,
                        updatedAt: new Date().toISOString(),
                      },
                    })
                  }
                  className="w-full rounded-md border border-[#DDD8CE] dark:border-[#3A3731] bg-white dark:bg-[#191815] p-3.5 text-sm text-[#262420] dark:text-[#EFECE6] leading-relaxed focus:border-[#1F513F] dark:focus:border-[#3B8F70] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EFECE6] dark:border-[#2C2A25]">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleRegenerateCoverOffline(activeApplication.coverLetter.tone)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#262420] dark:text-[#EFECE6] border border-[#D4CFC3] dark:border-[#3A3731] hover:bg-[#F3F1EC] dark:hover:bg-[#282622] rounded-md"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Regenerate Offline
                  </button>
                  {aiStatus.available && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={handleRunAICover}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1F513F] dark:text-[#6CC4A1] bg-[#EBF2EE] dark:bg-[#1C2E27] hover:bg-[#DFECE5] rounded-md disabled:opacity-50"
                    >
                      <Sparkles className="w-3.5 h-3.5" /> {isBusy ? 'Writing...' : 'AI Refine'}
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(
                          `${activeApplication.coverLetter.subject}\n\n${activeApplication.coverLetter.body}`
                        );
                        setCopiedCover(true);
                        window.setTimeout(() => setCopiedCover(false), 1600);
                      } catch {
                        onNotify('Clipboard copy blocked by browser. Select text and copy manually.');
                      }
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-[#5E5A53] dark:text-[#A8A399] hover:text-[#262420] dark:hover:text-[#EFECE6] border border-[#E5E2DA] dark:border-[#3A3731] rounded-md"
                  >
                    {copiedCover ? (
                      <Check className="w-3.5 h-3.5 text-[#1F513F] dark:text-[#6CC4A1]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedCover ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDownloadATSPDF('cover-letter')}
                    className="px-2.5 py-1.5 text-xs font-medium text-white bg-[#1F513F] hover:bg-[#173E30] dark:bg-[#2D7359] dark:hover:bg-[#3B8F70] rounded-md"
                  >
                    Download PDF
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await exportCoverLetterToDocx(
                        activeApplication.cv,
                        activeApplication.coverLetter,
                        fileBaseName
                      );
                      onNotify('Downloaded Cover Letter (.docx).');
                    }}
                    className="px-2.5 py-1.5 text-xs font-medium text-[#262420] dark:text-[#EFECE6] border border-[#D4CFC3] dark:border-[#3A3731] hover:bg-[#F3F1EC] dark:hover:bg-[#282622] rounded-md"
                  >
                    .docx
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      exportCoverLetterToText(activeApplication.coverLetter, fileBaseName);
                      onNotify('Downloaded Cover Letter (.txt).');
                    }}
                    className="px-2.5 py-1.5 text-xs font-medium text-[#262420] dark:text-[#EFECE6] border border-[#D4CFC3] dark:border-[#3A3731] hover:bg-[#F3F1EC] dark:hover:bg-[#282622] rounded-md"
                  >
                    .txt
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: VERSIONS */}
          {leftTab === 'versions' && (
            <div className="rounded-xl border border-[#E5E2DA] dark:border-[#302E29] bg-white dark:bg-[#1F1E1B] p-5 space-y-4">
              <div>
                <h2 className="font-display text-sm font-semibold text-[#262420] dark:text-[#EFECE6]">
                  Version History & Snapshots
                </h2>
                <p className="text-xs text-[#6E6A63] dark:text-[#A8A399] mt-0.5">
                  Save named checkpoints before major edits and restore any snapshot safely.
                </p>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={versionLabel}
                  onChange={(e) => setVersionLabel(e.target.value)}
                  placeholder="Checkpoint note (e.g. Emphasized Redis metrics)"
                  className="flex-1 rounded-md border border-[#DDD8CE] dark:border-[#3A3731] bg-white dark:bg-[#191815] px-3 py-1.5 text-xs text-[#262420] dark:text-[#EFECE6] placeholder:text-[#9A958B] dark:placeholder:text-[#7A756C] focus:border-[#1F513F] dark:focus:border-[#3B8F70] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    onSaveManualVersion(
                      activeApplication.id,
                      versionLabel.trim() ||
                        `Manual Snapshot v${activeApplication.versions.length + 1}`
                    );
                    setVersionLabel('');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#1F513F] hover:bg-[#173E30] dark:bg-[#2D7359] rounded-md whitespace-nowrap"
                >
                  <Save className="w-3.5 h-3.5" /> Save Snapshot
                </button>
              </div>

              <div className="divide-y divide-[#F0EDE6] dark:divide-[#2C2A25]">
                {[...activeApplication.versions].reverse().map((ver) => {
                  const isComparing = compareVersionId === ver.id;
                  return (
                    <div key={ver.id} className="py-3 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold text-[#262420] dark:text-[#EFECE6] flex items-center gap-1.5">
                            <History className="w-3.5 h-3.5 text-[#7A756C] dark:text-[#8E897F]" />
                            {ver.label}
                          </div>
                          <div className="text-[11px] text-[#7A756C] dark:text-[#8E897F] font-mono-tabular mt-0.5">
                            {new Date(ver.createdAt).toLocaleString()} · ATS {ver.atsScore}% ·{' '}
                            {getTemplateById(ver.templateId).name}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setCompareVersionId(isComparing ? null : ver.id)}
                            className="px-2 py-1 text-[11px] font-medium text-[#5E5A53] dark:text-[#A8A399] border border-[#DDD8CE] dark:border-[#3A3731] hover:bg-[#F3F1EC] dark:hover:bg-[#282622] rounded"
                          >
                            {isComparing ? 'Hide Diff' : 'Compare'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onRestoreVersion(activeApplication.id, ver.id)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#1F513F] dark:text-[#6CC4A1] bg-[#EBF2EE] dark:bg-[#1C2E27] hover:bg-[#DFECE5] rounded"
                          >
                            <RotateCcw className="w-3 h-3" /> Restore
                          </button>
                        </div>
                      </div>

                      {isComparing && comparedVersion && (
                        <div className="rounded-lg bg-[#FAF9F6] dark:bg-[#191815] border border-[#E5E2DA] dark:border-[#302E29] p-3 text-xs space-y-1.5">
                          <div className="font-medium text-[#262420] dark:text-[#EFECE6]">
                            Snapshot vs. Current CV
                          </div>
                          <div className="text-[#5E5A53] dark:text-[#A8A399] font-mono-tabular">
                            ATS Delta:{' '}
                            {activeApplication.atsReport.overallScore - comparedVersion.atsScore >= 0
                              ? '+'
                              : ''}
                            {activeApplication.atsReport.overallScore - comparedVersion.atsScore}%
                            {' · '}Section Order Changed:{' '}
                            {JSON.stringify(activeApplication.cv.sectionOrder) !==
                            JSON.stringify(comparedVersion.cv.sectionOrder)
                              ? 'Yes'
                              : 'No'}
                          </div>
                          <div className="text-[#5E5A53] dark:text-[#A8A399]">
                            <strong>Snapshot Headline:</strong> {comparedVersion.cv.personal.headline}
                          </div>
                          <div className="text-[#5E5A53] dark:text-[#A8A399]">
                            <strong>Snapshot Summary:</strong>{' '}
                            {comparedVersion.cv.summary.slice(0, 180)}
                            {comparedVersion.cv.summary.length > 180 ? '…' : ''}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 5: JD & NOTES */}
          {leftTab === 'jd' && (
            <div className="rounded-xl border border-[#E5E2DA] dark:border-[#302E29] bg-white dark:bg-[#1F1E1B] p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#5E5A53] dark:text-[#A8A399] mb-1">
                    Company
                  </label>
                  <input
                    type="text"
                    value={activeApplication.company}
                    onChange={(e) =>
                      onUpdateApplication({
                        ...activeApplication,
                        company: e.target.value,
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    className="w-full rounded-md border border-[#DDD8CE] dark:border-[#3A3731] bg-white dark:bg-[#191815] px-3 py-1.5 text-sm text-[#262420] dark:text-[#EFECE6]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5E5A53] dark:text-[#A8A399] mb-1">
                    Role Title
                  </label>
                  <input
                    type="text"
                    value={activeApplication.roleTitle}
                    onChange={(e) =>
                      onUpdateApplication({
                        ...activeApplication,
                        roleTitle: e.target.value,
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    className="w-full rounded-md border border-[#DDD8CE] dark:border-[#3A3731] bg-white dark:bg-[#191815] px-3 py-1.5 text-sm text-[#262420] dark:text-[#EFECE6]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5E5A53] dark:text-[#A8A399] mb-1">
                  Application Notes (Interview dates, recruiter contact, salary range)
                </label>
                <textarea
                  rows={3}
                  value={activeApplication.notes}
                  onChange={(e) =>
                    onUpdateApplication({
                      ...activeApplication,
                      notes: e.target.value,
                      updatedAt: new Date().toISOString(),
                    })
                  }
                  placeholder="Keep private notes on this application..."
                  className="w-full rounded-md border border-[#DDD8CE] dark:border-[#3A3731] bg-white dark:bg-[#191815] p-3 text-sm text-[#262420] dark:text-[#EFECE6]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5E5A53] dark:text-[#A8A399] mb-1">
                  Target Job Description (Live ATS re-scores as you edit)
                </label>
                <textarea
                  rows={10}
                  value={activeApplication.jobDescription}
                  onChange={(e) => {
                    const nextJD = e.target.value;
                    onUpdateApplication({
                      ...activeApplication,
                      jobDescription: nextJD,
                      atsReport: analyzeATS(activeApplication.cv, nextJD),
                      updatedAt: new Date().toISOString(),
                    });
                  }}
                  className="w-full rounded-md border border-[#DDD8CE] dark:border-[#3A3731] bg-white dark:bg-[#191815] p-3 text-xs text-[#262420] dark:text-[#EFECE6] leading-relaxed"
                />
              </div>
            </div>
          )}
        </div>

        {/* RIGHT PANE: SMART PAGINATED LIVE PREVIEW */}
        <div
          className={`xl:sticky xl:top-5 space-y-3 ${
            mobileView === 'controls' ? 'hidden xl:block' : 'block'
          }`}
        >
          {/* Preview Formatting Toolbar */}
          <div className="rounded-xl border border-[#E5E2DA] dark:border-[#302E29] bg-white dark:bg-[#1F1E1B] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#1F513F] dark:text-[#6CC4A1]" />
                <select
                  value={activeApplication.templateId}
                  onChange={(e) => {
                    const nextTpl = getTemplateById(e.target.value);
                    onUpdateApplication({
                      ...activeApplication,
                      templateId: nextTpl.id,
                      accentColor: nextTpl.accentDefault,
                      updatedAt: new Date().toISOString(),
                    });
                  }}
                  className="text-xs font-medium bg-[#FAF9F6] dark:bg-[#282622] border border-[#DDD8CE] dark:border-[#3A3731] rounded-md px-2.5 py-1.5 text-[#262420] dark:text-[#EFECE6] focus:border-[#1F513F] dark:focus:border-[#3B8F70] focus:outline-none max-w-[190px]"
                >
                  {CV_TEMPLATES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.category})
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={onOpenTemplatesGallery}
                className="text-xs font-medium text-[#1F513F] dark:text-[#6CC4A1] hover:underline whitespace-nowrap"
              >
                Browse 22
              </button>

              <div className="h-4 w-px bg-[#E5E2DA] dark:bg-[#3A3731] hidden sm:block" />

              {/* Single-Page vs Smart Multi-Page Mode Toggle */}
              <div className="inline-flex items-center p-0.5 bg-[#F3F1EC] dark:bg-[#282622] rounded-md text-[11px]">
                {(['single', 'multi'] as PageMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() =>
                      onUpdateApplication({
                        ...activeApplication,
                        pageMode: mode,
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    className={`px-2 py-1 rounded font-medium whitespace-nowrap ${
                      activePageMode === mode
                        ? 'bg-white dark:bg-[#1F1E1B] text-[#1F513F] dark:text-[#6CC4A1] shadow-xs'
                        : 'text-[#6E6A63] dark:text-[#A8A399]'
                    }`}
                  >
                    {mode === 'single' ? '1 Page' : 'Multi-Page'}
                  </button>
                ))}
              </div>

              {/* Paper Size Toggle */}
              <div className="inline-flex items-center p-0.5 bg-[#F3F1EC] dark:bg-[#282622] rounded-md text-[11px]">
                {(['a4', 'letter'] as PaperSize[]).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() =>
                      onUpdateApplication({
                        ...activeApplication,
                        paperSize: sz,
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    className={`px-2 py-1 rounded font-medium uppercase ${
                      activeApplication.paperSize === sz
                        ? 'bg-white dark:bg-[#1F1E1B] text-[#262420] dark:text-[#EFECE6] shadow-xs'
                        : 'text-[#6E6A63] dark:text-[#A8A399]'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>

              {/* Font Scale */}
              <div className="inline-flex items-center gap-1">
                <SlidersHorizontal className="w-3 h-3 text-[#7A756C] dark:text-[#8E897F]" />
                <select
                  value={activeApplication.fontScale}
                  onChange={(e) =>
                    onUpdateApplication({
                      ...activeApplication,
                      fontScale: e.target.value as 'compact' | 'standard' | 'relaxed',
                      updatedAt: new Date().toISOString(),
                    })
                  }
                  className="text-[11px] bg-[#FAF9F6] dark:bg-[#282622] border border-[#DDD8CE] dark:border-[#3A3731] rounded px-1.5 py-1 text-[#262420] dark:text-[#EFECE6]"
                >
                  <option value="compact">Compact</option>
                  <option value="standard">Standard</option>
                  <option value="relaxed">Relaxed</option>
                </select>
              </div>

              {/* Accent Swatches */}
              <div className="flex items-center gap-1.5 pl-1">
                {ACCENT_PRESETS.map((sw) => (
                  <button
                    key={sw.hex}
                    type="button"
                    title={sw.label}
                    onClick={() =>
                      onUpdateApplication({
                        ...activeApplication,
                        accentColor: sw.hex,
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    className={`w-4 h-4 rounded-full border transition-transform ${
                      activeApplication.accentColor === sw.hex
                        ? 'scale-110 ring-2 ring-offset-1 ring-[#1F513F] dark:ring-[#6CC4A1] dark:ring-offset-[#1F1E1B]'
                        : 'border-black/15 dark:border-white/20 hover:scale-105'
                    }`}
                    style={{ backgroundColor: sw.hex }}
                  />
                ))}
              </div>
            </div>

            {/* Page Count + Zoom Controls */}
            <div className="flex items-center gap-2 text-xs text-[#5E5A53] dark:text-[#A8A399]">
              <span className="font-mono-tabular text-[11px] whitespace-nowrap">
                {activePageMode === 'single'
                  ? layoutInfo.autoFitScale < 1
                    ? `1 Page · Fit ${Math.round(layoutInfo.autoFitScale * 100)}%`
                    : '1 Page'
                  : `${layoutInfo.pageCount} ${layoutInfo.pageCount === 1 ? 'Page' : 'Pages'}`}
              </span>
              <div className="h-3.5 w-px bg-[#E5E2DA] dark:bg-[#3A3731]" />
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.45, Number((z - 0.08).toFixed(2))))}
                  className="p-1 hover:bg-[#F3F1EC] dark:hover:bg-[#282622] rounded"
                  title="Zoom out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono-tabular w-9 text-center">{Math.round(zoom * 100)}%</span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(1.05, Number((z + 0.08).toFixed(2))))}
                  className="p-1 hover:bg-[#F3F1EC] dark:hover:bg-[#282622] rounded"
                  title="Zoom in"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Paper Preview Canvas (Desk Surface) */}
          <div className="rounded-xl border border-[#E5E2DA] dark:border-[#302E29] bg-[#E8E4DC] dark:bg-[#100F0D] p-4 sm:p-6 overflow-auto max-h-[calc(100vh-165px)] flex justify-center">
            <div
              className="origin-top transition-transform duration-150"
              style={{
                transform: `scale(${zoom})`,
                width: activeApplication.paperSize === 'a4' ? '794px' : '816px',
                marginBottom: `${Math.round((zoom - 1) * totalStackHeight)}px`,
              }}
            >
              <CVPreviewRenderer
                cv={activeApplication.cv}
                templateId={activeApplication.templateId}
                paperSize={activeApplication.paperSize}
                pageMode={activePageMode}
                accentColor={activeApplication.accentColor}
                fontScale={activeApplication.fontScale}
                onLayoutReport={setLayoutInfo}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
