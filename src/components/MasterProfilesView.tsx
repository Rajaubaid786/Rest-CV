import React, { useState } from 'react';
import { Copy, FilePlus2, Plus, Trash2, Upload } from 'lucide-react';
import { MasterProfile } from '../types/cv';
import { CVDragDropEditor } from './CVDragDropEditor';
import { CVPreviewRenderer } from '../templates/CVPreviewRenderer';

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
}) => {
  const [mobilePane, setMobilePane] = useState<'edit' | 'preview'>('edit');

  return (
    <div className="space-y-5">
      {/* Profile Selector & Management Bar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-5 border-b border-[#E5E2DA]">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#262420]">
            Master Profiles
          </h1>
          <p className="text-sm text-[#6E6A63] mt-0.5">
            Save your complete career history once per role track—Rest CV draws from these profiles whenever you tailor for a new job description.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenImporter}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#262420] bg-white border border-[#D4CFC3] hover:bg-[#EFECE6] rounded-lg transition-colors whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" /> Import DOCX / JSON / Text
          </button>
          <button
            type="button"
            onClick={onCreateProfile}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#262420] bg-white border border-[#D4CFC3] hover:bg-[#EFECE6] rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" /> New Profile
          </button>
          <button
            type="button"
            onClick={() => onTailorFromProfile(activeProfile.id)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1F513F] hover:bg-[#173E30] rounded-lg transition-colors whitespace-nowrap"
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
                  ? 'bg-[#1F513F] text-white'
                  : 'bg-white border border-[#E5E2DA] text-[#5E5A53] hover:text-[#262420]'
              }`}
            >
              <span>{prof.name}</span>
              <span className="font-mono-tabular opacity-80">({cvCount} CVs)</span>
            </button>
          );
        })}
      </div>

      {/* Profile Meta Settings Row */}
      <div className="rounded-xl border border-[#E5E2DA] bg-white p-4 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
          <div>
            <label className="block text-xs font-medium text-[#5E5A53] mb-1">Profile Label</label>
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
              className="w-full rounded-md border border-[#DDD8CE] bg-white px-3 py-1.5 text-sm text-[#262420] focus:border-[#1F513F] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5E5A53] mb-1">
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
              className="w-full rounded-md border border-[#DDD8CE] bg-white px-3 py-1.5 text-sm text-[#262420] focus:border-[#1F513F] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onDuplicateProfile(activeProfile.id)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#5E5A53] border border-[#DDD8CE] hover:bg-[#F3F1EC] rounded-md"
          >
            <Copy className="w-3.5 h-3.5" /> Duplicate
          </button>
          {profiles.length > 1 && (
            <button
              type="button"
              onClick={() => onDeleteProfile(activeProfile.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#B83B2A] border border-[#E7C2BC] hover:bg-[#FDF4F3] rounded-md"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          )}
        </div>
      </div>

      {/* Mobile Pane Toggle */}
      <div className="flex lg:hidden items-center gap-1 p-1 bg-[#EAE7DF] rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setMobilePane('edit')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md ${
            mobilePane === 'edit' ? 'bg-white text-[#262420]' : 'text-[#5E5A53]'
          }`}
        >
          Edit Data
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('preview')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md ${
            mobilePane === 'preview' ? 'bg-white text-[#262420]' : 'text-[#5E5A53]'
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
          <div className="rounded-xl border border-[#E5E2DA] bg-[#EAE7DF] p-5 overflow-auto max-h-[calc(100vh-140px)] flex flex-col items-center">
            <div className="w-full flex items-center justify-between mb-3 text-xs text-[#5E5A53]">
              <span className="font-medium">Master Profile Live Preview</span>
              <span className="font-mono-tabular">Auto-saved locally</span>
            </div>
            <div className="origin-top shadow-md" style={{ transform: 'scale(0.68)', width: '794px' }}>
              <CVPreviewRenderer
                cv={activeProfile.cv}
                templateId="modern-editorial"
                paperSize="a4"
                accentColor="#1F513F"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
