import React, { useRef, useState } from 'react';
import { Copy, Download, FilePlus2, Plus, Trash2, Upload } from 'lucide-react';
import { MasterProfile, PageMode } from '../types/cv';
import { CVDragDropEditor } from './CVDragDropEditor';
import { CVPreviewRenderer } from '../templates/CVPreviewRenderer';
import { exportCVToATSVectorPDF, exportElementToVisualPDF } from '../lib/exporters';

interface MasterProfilesViewProps {
  profiles: MasterProfile[];
  activeProfile: MasterProfile;
  applicationCountByProfile: Record<string, number>;
  onSelectProfile: (id: string) => void;
  onUpdateProfile: (profile: MasterProfile) => void;
  onCreateProfile: () => void;
  onDuplicateProfile: (id: string) => void;
  onDeleteProfile: (id: string) => void;
  onOpenImporter: () => void;
  onTailorFromProfile: (profileId: string) => void;
  onNotify: (msg: string) => void;
}

export const MasterProfilesView: React.FC<MasterProfilesViewProps> = ({
  profiles,
  activeProfile,
  applicationCountByProfile,
  onSelectProfile,
  onUpdateProfile,
  onCreateProfile,
  onDuplicateProfile,
  onDeleteProfile,
  onOpenImporter,
  onTailorFromProfile,
  onNotify,
}) => {
  const [mobilePane, setMobilePane] = useState<'edit' | 'preview'>('edit');
  const [previewPageMode, setPreviewPageMode] = useState<PageMode>('multi');
  const [layoutInfo, setLayoutInfo] = useState({ pageCount: 1, autoFitScale: 1 });
  const [exportingStyled, setExportingStyled] = useState(false);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);

  const handleMasterATSPDF = () => {
    const baseName = `${activeProfile.cv.personal.fullName}-${activeProfile.name}`;
    const { pageCount } = exportCVToATSVectorPDF(activeProfile.cv, baseName, {
      paperSize: 'a4',
      pageMode: previewPageMode,
      accentColor: '#1F513F',
      fontScale: 'standard',
    });
    onNotify(`Downloaded Master Profile ATS PDF (${pageCount} ${pageCount === 1 ? 'page' : 'pages'}).`);
  };

  const handleMasterStyledPDF = async () => {
    if (exportingStyled) return;
    setExportingStyled(true);
    try {
      const baseName = `${activeProfile.cv.personal.fullName}-${activeProfile.name}`;
      const { pageCount } = await exportElementToVisualPDF(previewContainerRef.current, baseName, {
        paperSize: 'a4',
      });
      onNotify(`Downloaded Master Profile Visual PDF (${pageCount} ${pageCount === 1 ? 'page' : 'pages'}).`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not render visual PDF.');
    } finally {
      setExportingStyled(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Profile Selector & Management Bar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-5 border-b border-[#E5E2DA] dark:border-[#302E29]">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#262420] dark:text-[#EFECE6]">
            Master Profiles
          </h1>
          <p className="text-sm text-[#6E6A63] dark:text-[#A8A399] mt-0.5">
            Save your complete career history once per role track—Rest CV draws from these profiles whenever you tailor for a new job description.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenImporter}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#262420] dark:text-[#EFECE6] bg-white dark:bg-[#1F1E1B] border border-[#D4CFC3] dark:border-[#3A3731] hover:bg-[#EFECE6] dark:hover:bg-[#282622] rounded-lg transition-colors whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" /> Import PDF / DOCX / JSON
          </button>
          <button
            type="button"
            onClick={onCreateProfile}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#262420] dark:text-[#EFECE6] bg-white dark:bg-[#1F1E1B] border border-[#D4CFC3] dark:border-[#3A3731] hover:bg-[#EFECE6] dark:hover:bg-[#282622] rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" /> New Profile
          </button>
          <button
            type="button"
            onClick={() => onTailorFromProfile(activeProfile.id)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1F513F] hover:bg-[#173E30] dark:bg-[#2D7359] dark:hover:bg-[#3B8F70] rounded-lg transition-colors whitespace-nowrap"
          >
            <FilePlus2 className="w-3.5 h-3.5" /> Tailor CV from This Profile
          </button>
        </div>
      </div>

      {/* Horizontal Profile Switcher Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {profiles.map((prof) => {
          const isActive = prof.id === activeProfile.id;
          const cvCount = applicationCountByProfile[prof.id] || 0;
          return (
            <button
              key={prof.id}
              type="button"
              onClick={() => onSelectProfile(prof.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${
                isActive
                  ? 'bg-[#1F513F] dark:bg-[#2D7359] text-white'
                  : 'bg-white dark:bg-[#1F1E1B] border border-[#E5E2DA] dark:border-[#302E29] text-[#5E5A53] dark:text-[#A8A399] hover:text-[#262420] dark:hover:text-[#EFECE6]'
              }`}
            >
              <span>{prof.name}</span>
              <span className="font-mono-tabular opacity-80">({cvCount} CVs)</span>
            </button>
          );
        })}
      </div>

      {/* Profile Meta Settings Row */}
      <div className="rounded-xl border border-[#E5E2DA] dark:border-[#302E29] bg-white dark:bg-[#1F1E1B] p-4 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
          <div>
            <label className="block text-xs font-medium text-[#5E5A53] dark:text-[#A8A399] mb-1">
              Profile Label
            </label>
            <input
              type="text"
              value={activeProfile.name}
              onChange={(e) =>
                onUpdateProfile({
                  ...activeProfile,
                  name: e.target.value,
                  updatedAt: new Date().toISOString(),
                })
              }
              className="w-full rounded-md border border-[#DDD8CE] dark:border-[#3A3731] bg-white dark:bg-[#191815] px-3 py-1.5 text-sm text-[#262420] dark:text-[#EFECE6] focus:border-[#1F513F] dark:focus:border-[#3B8F70] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5E5A53] dark:text-[#A8A399] mb-1">
              Target Track / Discipline
            </label>
            <input
              type="text"
              value={activeProfile.focusRole}
              onChange={(e) =>
                onUpdateProfile({
                  ...activeProfile,
                  focusRole: e.target.value,
                  updatedAt: new Date().toISOString(),
                })
              }
              className="w-full rounded-md border border-[#DDD8CE] dark:border-[#3A3731] bg-white dark:bg-[#191815] px-3 py-1.5 text-sm text-[#262420] dark:text-[#EFECE6] focus:border-[#1F513F] dark:focus:border-[#3B8F70] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onDuplicateProfile(activeProfile.id)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#5E5A53] dark:text-[#A8A399] border border-[#DDD8CE] dark:border-[#3A3731] hover:bg-[#F3F1EC] dark:hover:bg-[#282622] rounded-md"
          >
            <Copy className="w-3.5 h-3.5" /> Duplicate
          </button>
          {profiles.length > 1 && (
            <button
              type="button"
              onClick={() => onDeleteProfile(activeProfile.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#B83B2A] dark:text-[#F28B82] border border-[#E7C2BC] dark:border-[#5C2E28] hover:bg-[#FDF4F3] dark:hover:bg-[#2E1C1A] rounded-md"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          )}
        </div>
      </div>

      {/* Mobile Pane Toggle */}
      <div className="flex lg:hidden items-center gap-1 p-1 bg-[#EAE7DF] dark:bg-[#24221E] rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setMobilePane('edit')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md ${
            mobilePane === 'edit'
              ? 'bg-white dark:bg-[#1F1E1B] text-[#262420] dark:text-[#EFECE6]'
              : 'text-[#5E5A53] dark:text-[#A8A399]'
          }`}
        >
          Edit Data
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('preview')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md ${
            mobilePane === 'preview'
              ? 'bg-white dark:bg-[#1F1E1B] text-[#262420] dark:text-[#EFECE6]'
              : 'text-[#5E5A53] dark:text-[#A8A399]'
          }`}
        >
          Live Preview
        </button>
      </div>

      {/* Split Builder + Live Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] gap-6 items-start">
        <div className={mobilePane === 'preview' ? 'hidden lg:block' : 'block'}>
          <CVDragDropEditor
            cv={activeProfile.cv}
            onChange={(nextCV) =>
              onUpdateProfile({
                ...activeProfile,
                cv: nextCV,
                updatedAt: new Date().toISOString(),
              })
            }
          />
        </div>

        <div
          className={`lg:sticky lg:top-6 ${mobilePane === 'edit' ? 'hidden lg:block' : 'block'}`}
        >
          <div className="rounded-xl border border-[#E5E2DA] dark:border-[#302E29] bg-[#EAE7DF] dark:bg-[#100F0D] p-5 overflow-auto max-h-[calc(100vh-140px)] flex flex-col items-center">
            <div className="w-full flex flex-wrap items-center justify-between gap-2 mb-3 text-xs text-[#5E5A53] dark:text-[#A8A399]">
              <span className="font-medium">
                Master Profile Preview ·{' '}
                <span className="font-mono-tabular">
                  {layoutInfo.pageCount} {layoutInfo.pageCount === 1 ? 'Page' : 'Pages'}
                </span>
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center p-0.5 bg-white/80 dark:bg-[#1F1E1B] rounded-md text-[11px] border border-[#DDD8CE] dark:border-[#302E29]">
                  {(['single', 'multi'] as PageMode[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPreviewPageMode(m)}
                      className={`px-2 py-0.5 rounded font-medium ${
                        previewPageMode === m
                          ? 'bg-[#1F513F] dark:bg-[#2D7359] text-white'
                          : 'text-[#6E6A63] dark:text-[#A8A399]'
                      }`}
                    >
                      {m === 'single' ? '1 Page' : 'Multi-Page'}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={handleMasterATSPDF}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-white bg-[#1F513F] hover:bg-[#173E30] dark:bg-[#2D7359] dark:hover:bg-[#3B8F70] rounded-md transition-colors whitespace-nowrap"
                >
                  <Download className="w-3 h-3" /> ATS PDF
                </button>
                <button
                  type="button"
                  disabled={exportingStyled}
                  onClick={handleMasterStyledPDF}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#262420] dark:text-[#EFECE6] bg-white dark:bg-[#1F1E1B] border border-[#DDD8CE] dark:border-[#3A3731] hover:bg-[#F3F1EC] dark:hover:bg-[#282622] rounded-md transition-colors whitespace-nowrap disabled:opacity-50"
                >
                  {exportingStyled ? 'Rendering...' : 'Visual PDF'}
                </button>
              </div>
            </div>
            <div
              ref={previewContainerRef}
              className="origin-top"
              style={{
                transform: 'scale(0.68)',
                width: '794px',
                marginBottom: `${Math.round((0.68 - 1) * (layoutInfo.pageCount * 1123))}px`,
              }}
            >
              <CVPreviewRenderer
                cv={activeProfile.cv}
                templateId="modern-editorial"
                paperSize="a4"
                pageMode={previewPageMode}
                accentColor="#1F513F"
                onLayoutReport={setLayoutInfo}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
