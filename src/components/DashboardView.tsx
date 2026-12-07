import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Copy,
  FilePlus2,
  FolderOpen,
  Search,
  Trash2,
} from 'lucide-react';
import {
  ApplicationStatus,
  MasterProfile,
  TailoredApplication,
} from '../types/cv';
import { getTemplateById } from '../templates/registry';

interface DashboardViewProps {
  profiles: MasterProfile[];
  applications: TailoredApplication[];
  activeProfileId: string;
  onSelectProfile: (id: string) => void;
  onStartNewTailor: (profileId?: string) => void;
  onOpenApplication: (appId: string) => void;
  onUpdateStatus: (appId: string, status: ApplicationStatus) => void;
  onDuplicateApplication: (appId: string) => void;
  onDeleteApplication: (appId: string) => void;
  onOpenImporter: () => void;
}

const STATUS_OPTIONS: Array<{ value: ApplicationStatus; label: string; textColor: string }> = [
  { value: 'draft', label: 'Draft', textColor: 'text-[#6E6A63]' },
  { value: 'applied', label: 'Applied', textColor: 'text-[#2D4F7C]' },
  { value: 'interview', label: 'Interview', textColor: 'text-[#A8620C]' },
  { value: 'offer', label: 'Offer', textColor: 'text-[#1F513F]' },
  { value: 'archived', label: 'Archived', textColor: 'text-[#8B867D]' },
];

export const DashboardView: React.FC<DashboardViewProps> = ({
  profiles,
  applications,
  activeProfileId,
  onSelectProfile,
  onStartNewTailor,
  onOpenApplication,
  onUpdateStatus,
  onDuplicateApplication,
  onDeleteApplication,
  onOpenImporter,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ApplicationStatus>('all');
  const [profileFilter, setProfileFilter] = useState<string>('all');

  const avgATS = useMemo(() => {
    if (applications.length === 0) return 0;
    const sum = applications.reduce((acc, a) => acc + a.atsReport.overallScore, 0);
    return Math.round(sum / applications.length);
  }, [applications]);

  const activePipelineCount = useMemo(
    () => applications.filter((a) => a.status === 'interview' || a.status === 'offer').length,
    [applications]
  );

  const filteredApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return applications
      .filter((a) => {
        if (statusFilter !== 'all' && a.status !== statusFilter) return false;
        if (profileFilter !== 'all' && a.profileId !== profileFilter) return false;
        if (!q) return true;
        return (
          a.company.toLowerCase().includes(q) ||
          a.roleTitle.toLowerCase().includes(q) ||
          a.notes.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }, [applications, search, statusFilter, profileFilter]);

  const profileMap = useMemo(() => {
    const map = new Map<string, MasterProfile>();
    profiles.forEach((p) => map.set(p.id, p));
    return map;
  }, [profiles]);

  return (
    <div className="space-y-8">
      {/* Calm Minimalist Workspace Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E5E2DA]">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#262420]">
            Career Workspace & Application History
          </h1>
          <p className="text-sm text-[#6E6A63] mt-1.5 max-w-2xl">
            Manage master career profiles, paste any job description to tailor your CV and cover letter offline or with optional AI, and track every application from draft to offer.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenImporter}
            className="px-4 py-2 text-xs font-medium text-[#262420] bg-white border border-[#D4CFC3] hover:bg-[#EFECE6] rounded-lg transition-colors whitespace-nowrap"
          >
            Import Existing CV
          </button>
          <button
            type="button"
            onClick={() => onStartNewTailor(activeProfileId)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1F513F] hover:bg-[#173E30] rounded-lg transition-colors whitespace-nowrap"
          >
            <FilePlus2 className="w-3.5 h-3.5" /> Tailor New CV
          </button>
        </div>
      </div>

      {/* 4-Column Flat KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#E5E2DA] bg-white p-4">
          <div className="text-xs text-[#6E6A63]">Master Profiles</div>
          <div className="mt-1.5 font-mono-tabular text-2xl font-semibold text-[#262420]">
            {profiles.length}
          </div>
          <div className="mt-1 text-xs text-[#8B867D]">Reusable career tracks</div>
        </div>
        <div className="rounded-xl border border-[#E5E2DA] bg-white p-4">
          <div className="text-xs text-[#6E6A63]">Tailored CVs Created</div>
          <div className="mt-1.5 font-mono-tabular text-2xl font-semibold text-[#262420]">
            {applications.length}
          </div>
          <div className="mt-1 text-xs text-[#8B867D]">Across all profiles</div>
        </div>
        <div className="rounded-xl border border-[#E5E2DA] bg-white p-4">
          <div className="text-xs text-[#6E6A63]">Average ATS Match</div>
          <div className="mt-1.5 font-mono-tabular text-2xl font-semibold text-[#1F513F]">
            {applications.length > 0 ? `${avgATS}%` : '—'}
          </div>
          <div className="mt-1 text-xs text-[#8B867D]">Deterministic JD score</div>
        </div>
        <div className="rounded-xl border border-[#E5E2DA] bg-white p-4">
          <div className="text-xs text-[#6E6A63]">Interviews & Offers</div>
          <div className="mt-1.5 font-mono-tabular text-2xl font-semibold text-[#262420]">
            {activePipelineCount}
          </div>
          <div className="mt-1 text-xs text-[#8B867D]">Active pipeline traction</div>
        </div>
      </div>

      {/* Profiles & Per-Profile CV Count Overview */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-[#262420]">
            Profiles & Tailored CV Counts
          </h2>
          <span className="text-xs text-[#7A756C]">Click any profile to tailor a targeted CV</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {profiles.map((prof) => {
            const profApps = applications.filter((a) => a.profileId === prof.id);
            const profAvg =
              profApps.length > 0
                ? Math.round(
                    profApps.reduce((acc, a) => acc + a.atsReport.overallScore, 0) / profApps.length
                  )
                : null;
            const isActive = prof.id === activeProfileId;

            return (
              <div
                key={prof.id}
                className={`rounded-xl border bg-white p-5 flex flex-col justify-between gap-4 transition-colors ${
                  isActive ? 'border-[#1F513F]' : 'border-[#E5E2DA] hover:border-[#CBC5B9]'
                }`}
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-sm font-semibold text-[#262420] truncate">
                      {prof.name}
                    </h3>
                    <span className="font-mono-tabular text-xs font-medium text-[#1F513F] whitespace-nowrap">
                      {profApps.length} {profApps.length === 1 ? 'CV' : 'CVs'}
                    </span>
                  </div>
                  <div className="text-xs text-[#6E6A63] mt-1">
                    {prof.cv.personal.fullName} · {prof.cv.experience.length} roles ·{' '}
                    {prof.cv.projects.length} projects
                  </div>
                  <div className="text-xs text-[#8B867D] mt-1 font-mono-tabular">
                    {profAvg !== null ? `Avg ATS match ${profAvg}%` : 'No tailored CVs yet'}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[#F0EDE6]">
                  <button
                    type="button"
                    onClick={() => onSelectProfile(prof.id)}
                    className="text-xs font-medium text-[#5E5A53] hover:text-[#262420]"
                  >
                    Edit Profile
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartNewTailor(prof.id)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#1F513F] hover:text-[#173E30]"
                  >
                    Tailor for JD <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Detailed Application History Table */}
      <section className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-[#262420]">
              Application History
            </h2>
            <p className="text-xs text-[#6E6A63] mt-0.5">
              Every tailored CV, its ATS score, version count, and current application stage.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#8B867D] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search company or role..."
                className="pl-8 pr-3 py-1.5 text-xs bg-white border border-[#DDD8CE] rounded-lg text-[#262420] placeholder:text-[#9A958B] focus:border-[#1F513F] focus:outline-none w-52"
              />
            </div>

            <select
              value={profileFilter}
              onChange={(e) => setProfileFilter(e.target.value)}
              className="px-3 py-1.5 text-xs bg-white border border-[#DDD8CE] rounded-lg text-[#262420] focus:border-[#1F513F] focus:outline-none"
            >
              <option value="all">All Profiles</option>
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Status Segmented Filter */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1">
          {(['all', 'draft', 'applied', 'interview', 'offer', 'archived'] as const).map((st) => {
            const count =
              st === 'all'
                ? applications.length
                : applications.filter((a) => a.status === st).length;
            const active = statusFilter === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#262420] text-white'
                    : 'bg-white border border-[#E5E2DA] text-[#5E5A53] hover:text-[#262420]'
                }`}
              >
                {st === 'all' ? 'All' : st.charAt(0).toUpperCase() + st.slice(1)}{' '}
                <span className="font-mono-tabular opacity-75">({count})</span>
              </button>
            );
          })}
        </div>

        {filteredApps.length === 0 ? (
          <div className="rounded-xl border border-[#E5E2DA] bg-white p-10 text-center space-y-3">
            <div className="mx-auto w-10 h-10 rounded-full bg-[#F3F1EC] flex items-center justify-center text-[#1F513F]">
              <FolderOpen className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-sm font-semibold text-[#262420]">
                {applications.length === 0
                  ? 'No tailored CVs created yet'
                  : 'No applications match your current filter'}
              </h3>
              <p className="text-xs text-[#6E6A63] mt-1 max-w-md mx-auto">
                {applications.length === 0
                  ? 'Paste a job description in Tailor Studio to generate your first ATS-optimized CV, matching cover letter, and version history.'
                  : 'Try clearing the search query or switching status and profile filters.'}
              </p>
            </div>
            {applications.length === 0 && (
              <button
                type="button"
                onClick={() => onStartNewTailor(activeProfileId)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1F513F] hover:bg-[#173E30] rounded-lg transition-colors"
              >
                <FilePlus2 className="w-3.5 h-3.5" /> Create First Tailored CV
              </button>
            )}
          </div>
        ) : (
          <div className="rounded-xl border border-[#E5E2DA] bg-white overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[760px]">
              <thead>
                <tr className="border-b border-[#EFECE6] text-xs font-medium text-[#6E6A63]">
                  <th className="py-3 px-4">Role & Company</th>
                  <th className="py-3 px-4">Profile</th>
                  <th className="py-3 px-4">Template</th>
                  <th className="py-3 px-4 text-right">ATS Score</th>
                  <th className="py-3 px-4 text-right">Versions</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Updated</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EDE6] text-sm">
                {filteredApps.map((app) => {
                  const prof = profileMap.get(app.profileId);
                  const tpl = getTemplateById(app.templateId);
                  const statusMeta = STATUS_OPTIONS.find((s) => s.value === app.status);
                  return (
                    <tr key={app.id} className="hover:bg-[#FAF9F6] transition-colors">
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => onOpenApplication(app.id)}
                          className="text-left group"
                        >
                          <div className="font-medium text-[#262420] group-hover:text-[#1F513F] transition-colors">
                            {app.roleTitle || 'Untitled Role'}
                          </div>
                          <div className="text-xs text-[#7A756C]">
                            {app.company || 'Target Company'} ·{' '}
                            {app.tailoringMode === 'ai' ? 'AI Refined' : 'Offline Engine'}
                          </div>
                        </button>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#5E5A53]">
                        {prof?.name || 'Deleted Profile'}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#5E5A53]">{tpl.name}</td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-xs font-semibold">
                        <span
                          className={
                            app.atsReport.overallScore >= 75
                              ? 'text-[#1F513F]'
                              : app.atsReport.overallScore >= 55
                                ? 'text-[#A8620C]'
                                : 'text-[#B83B2A]'
                          }
                        >
                          {app.atsReport.overallScore}%
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-xs text-[#5E5A53]">
                        v{app.versions.length}
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={app.status}
                          onChange={(e) =>
                            onUpdateStatus(app.id, e.target.value as ApplicationStatus)
                          }
                          className={`text-xs font-medium bg-transparent border border-[#E5E2DA] rounded-md px-2 py-1 focus:border-[#1F513F] focus:outline-none ${
                            statusMeta?.textColor || 'text-[#262420]'
                          }`}
                        >
                          {STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value} className="text-[#262420]">
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-xs text-[#7A756C] whitespace-nowrap">
                        {new Date(app.updatedAt).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onOpenApplication(app.id)}
                            className="px-2.5 py-1 text-xs font-medium text-[#1F513F] hover:bg-[#EBF2EE] rounded transition-colors"
                          >
                            Open
                          </button>
                          <button
                            type="button"
                            onClick={() => onDuplicateApplication(app.id)}
                            title="Duplicate tailored CV"
                            className="p-1.5 text-[#7A756C] hover:text-[#262420] rounded hover:bg-[#EFECE6]"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteApplication(app.id)}
                            title="Delete application"
                            className="p-1.5 text-[#7A756C] hover:text-[#B83B2A] rounded hover:bg-[#FDF4F3]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
