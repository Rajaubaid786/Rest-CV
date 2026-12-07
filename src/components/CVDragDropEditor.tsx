import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  GripVertical,
  Plus,
  Star,
  Trash2,
} from 'lucide-react';
import { CVData, SECTION_LABELS, SectionKey } from '../types/cv';

interface CVDragDropEditorProps {
  cv: CVData;
  onChange: (next: CVData) => void;
}

function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

function reorderArray<T>(list: T[], fromIdx: number, toIdx: number): T[] {
  if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= list.length || toIdx >= list.length) {
    return list;
  }
  const copy = [...list];
  const [moved] = copy.splice(fromIdx, 1);
  copy.splice(toIdx, 0, moved);
  return copy;
}

const inputCls =
  'w-full rounded-md border border-[#DDD8CE] dark:border-[#3A3731] bg-white dark:bg-[#191815] px-3 py-2 text-sm text-[#262420] dark:text-[#EFECE6] placeholder:text-[#9A958B] dark:placeholder:text-[#7A756C] focus:border-[#1F513F] dark:focus:border-[#3B8F70] focus:outline-none focus:ring-2 focus:ring-[#1F513F]/15 dark:focus:ring-[#3B8F70]/20 transition-colors';
const labelCls = 'block text-xs font-medium text-[#5E5A53] dark:text-[#A8A399] mb-1';
const addBtnCls =
  'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1F513F] dark:text-[#6CC4A1] bg-[#EBF2EE] dark:bg-[#1C2E27] hover:bg-[#DFECE5] dark:hover:bg-[#243B32] rounded-md transition-colors';

export const CVDragDropEditor: React.FC<CVDragDropEditorProps> = ({ cv, onChange }) => {
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    personal: true,
    summary: true,
    experience: true,
    projects: true,
    skills: true,
    education: false,
    certifications: false,
    languages: false,
    publications: false,
    awards: false,
    custom: false,
  });

  const [dragSectionKey, setDragSectionKey] = useState<SectionKey | null>(null);
  const [dragOverSectionKey, setDragOverSectionKey] = useState<SectionKey | null>(null);

  const [dragItem, setDragItem] = useState<{ section: SectionKey; index: number } | null>(null);
  const [dragOverItemIdx, setDragOverItemIdx] = useState<number | null>(null);

  const toggleOpen = (key: string) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const isHidden = (key: SectionKey) => (cv.hiddenSections || []).includes(key);

  const toggleSectionVisibility = (key: SectionKey) => {
    const set = new Set(cv.hiddenSections || []);
    if (set.has(key)) set.delete(key);
    else set.add(key);
    onChange({ ...cv, hiddenSections: Array.from(set) });
  };

  const moveSection = (fromIdx: number, toIdx: number) => {
    onChange({ ...cv, sectionOrder: reorderArray(cv.sectionOrder, fromIdx, toIdx) });
  };

  const handleSectionDrop = (targetKey: SectionKey) => {
    if (!dragSectionKey || dragSectionKey === targetKey) {
      setDragSectionKey(null);
      setDragOverSectionKey(null);
      return;
    }
    const fromIdx = cv.sectionOrder.indexOf(dragSectionKey);
    const toIdx = cv.sectionOrder.indexOf(targetKey);
    moveSection(fromIdx, toIdx);
    setDragSectionKey(null);
    setDragOverSectionKey(null);
  };

  const handleItemDrop = (section: SectionKey, targetIdx: number) => {
    if (!dragItem || dragItem.section !== section || dragItem.index === targetIdx) {
      setDragItem(null);
      setDragOverItemIdx(null);
      return;
    }
    const fromIdx = dragItem.index;
    if (section === 'experience') {
      onChange({ ...cv, experience: reorderArray(cv.experience, fromIdx, targetIdx) });
    } else if (section === 'projects') {
      onChange({ ...cv, projects: reorderArray(cv.projects, fromIdx, targetIdx) });
    } else if (section === 'skills') {
      onChange({ ...cv, skills: reorderArray(cv.skills, fromIdx, targetIdx) });
    } else if (section === 'education') {
      onChange({ ...cv, education: reorderArray(cv.education, fromIdx, targetIdx) });
    } else if (section === 'certifications') {
      onChange({ ...cv, certifications: reorderArray(cv.certifications, fromIdx, targetIdx) });
    } else if (section === 'languages') {
      onChange({ ...cv, languages: reorderArray(cv.languages, fromIdx, targetIdx) });
    } else if (section === 'publications') {
      onChange({ ...cv, publications: reorderArray(cv.publications, fromIdx, targetIdx) });
    } else if (section === 'awards') {
      onChange({ ...cv, awards: reorderArray(cv.awards, fromIdx, targetIdx) });
    } else if (section === 'custom') {
      onChange({ ...cv, customItems: reorderArray(cv.customItems, fromIdx, targetIdx) });
    }
    setDragItem(null);
    setDragOverItemIdx(null);
  };

  const updatePersonal = (field: keyof CVData['personal'], value: string) => {
    onChange({
      ...cv,
      personal: { ...cv.personal, [field]: value },
    });
  };

  const sectionCountLabel = (key: SectionKey): string => {
    switch (key) {
      case 'summary':
        return cv.summary.trim() ? `${cv.summary.trim().length} chars` : 'Empty';
      case 'experience':
        return `${cv.experience.length} ${cv.experience.length === 1 ? 'role' : 'roles'}`;
      case 'projects':
        return `${cv.projects.length} ${cv.projects.length === 1 ? 'project' : 'projects'}`;
      case 'skills':
        return `${cv.skills.reduce((acc, g) => acc + g.items.length, 0)} skills`;
      case 'education':
        return `${cv.education.length} ${cv.education.length === 1 ? 'entry' : 'entries'}`;
      case 'certifications':
        return `${cv.certifications.length} certs`;
      case 'languages':
        return `${cv.languages.length} langs`;
      case 'publications':
        return `${cv.publications.length} pubs`;
      case 'awards':
        return `${cv.awards.length} awards`;
      case 'custom':
        return `${cv.customItems.length} items`;
    }
  };

  return (
    <div className="space-y-4">
      {/* Personal Details (Pinned Top) */}
      <div className="rounded-lg border border-[#E5E2DA] dark:border-[#302E29] bg-white dark:bg-[#1F1E1B]">
        <button
          type="button"
          onClick={() => toggleOpen('personal')}
          className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-[#FAF9F6] dark:hover:bg-[#25231F] transition-colors rounded-t-lg"
        >
          <div className="flex items-center gap-2.5">
            {openSections.personal ? (
              <ChevronDown className="w-4 h-4 text-[#6E6A63] dark:text-[#A8A399]" />
            ) : (
              <ChevronRight className="w-4 h-4 text-[#6E6A63] dark:text-[#A8A399]" />
            )}
            <span className="font-display text-sm font-semibold text-[#262420] dark:text-[#EFECE6]">
              Personal & Contact Information
            </span>
          </div>
          <span className="text-xs text-[#8B867D] dark:text-[#8E897F]">{cv.personal.fullName || 'Required'}</span>
        </button>

        {openSections.personal && (
          <div className="px-4 pb-4 pt-2 border-t border-[#EFECE6] dark:border-[#2C2A25] grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className={labelCls}>Full Name</label>
              <input
                type="text"
                className={inputCls}
                value={cv.personal.fullName}
                onChange={(e) => updatePersonal('fullName', e.target.value)}
                placeholder="e.g. Nadia Al-Mansoor"
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Professional Headline</label>
              <input
                type="text"
                className={inputCls}
                value={cv.personal.headline}
                onChange={(e) => updatePersonal('headline', e.target.value)}
                placeholder="e.g. Senior Full-Stack Engineer · TypeScript & React"
              />
            </div>
            <div>
              <label className={labelCls}>Email</label>
              <input
                type="email"
                className={inputCls}
                value={cv.personal.email}
                onChange={(e) => updatePersonal('email', e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>Phone</label>
              <input
                type="text"
                className={inputCls}
                value={cv.personal.phone}
                onChange={(e) => updatePersonal('phone', e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>Location</label>
              <input
                type="text"
                className={inputCls}
                value={cv.personal.location}
                onChange={(e) => updatePersonal('location', e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>Website / Portfolio</label>
              <input
                type="text"
                className={inputCls}
                value={cv.personal.website}
                onChange={(e) => updatePersonal('website', e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>LinkedIn</label>
              <input
                type="text"
                className={inputCls}
                value={cv.personal.linkedin}
                onChange={(e) => updatePersonal('linkedin', e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>GitHub</label>
              <input
                type="text"
                className={inputCls}
                value={cv.personal.github}
                onChange={(e) => updatePersonal('github', e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>Nationality (Optional — Europass)</label>
              <input
                type="text"
                className={inputCls}
                value={cv.personal.nationality || ''}
                onChange={(e) => updatePersonal('nationality', e.target.value)}
                placeholder="Used in Europass & Federal styles"
              />
            </div>
            <div>
              <label className={labelCls}>Work Authorization (Optional)</label>
              <input
                type="text"
                className={inputCls}
                value={cv.personal.workAuthorization || ''}
                onChange={(e) => updatePersonal('workAuthorization', e.target.value)}
              />
            </div>
          </div>
        )}
      </div>

      {/* Reorderable Sections Header Hint */}
      <div className="flex items-center justify-between px-1 text-xs text-[#7A756C] dark:text-[#8E897F]">
        <span>Drag section handles or use arrows to reorder layout live</span>
        <span className="font-mono-tabular">
          {cv.sectionOrder.length - (cv.hiddenSections?.length || 0)}/{cv.sectionOrder.length} visible
        </span>
      </div>

      {/* Draggable Section Stack */}
      {cv.sectionOrder.map((key, secIdx) => {
        const hidden = isHidden(key);
        const isOpen = Boolean(openSections[key]);
        const isDropTarget = dragOverSectionKey === key && dragSectionKey !== key;

        return (
          <div
            key={key}
            draggable
            onDragStart={(e) => {
              // Avoid interfering when dragging an inner item
              if ((e.target as HTMLElement).closest('[data-item-draggable="true"]')) return;
              setDragSectionKey(key);
              e.dataTransfer.effectAllowed = 'move';
            }}
            onDragOver={(e) => {
              if (!dragSectionKey) return;
              e.preventDefault();
              setDragOverSectionKey(key);
            }}
            onDragLeave={() => {
              if (dragOverSectionKey === key) setDragOverSectionKey(null);
            }}
            onDrop={(e) => {
              if (!dragSectionKey) return;
              e.preventDefault();
              handleSectionDrop(key);
            }}
            onDragEnd={() => {
              setDragSectionKey(null);
              setDragOverSectionKey(null);
            }}
            className={`rounded-lg border bg-white dark:bg-[#1F1E1B] transition-all ${
              isDropTarget
                ? 'border-[#1F513F] dark:border-[#3B8F70] ring-2 ring-[#1F513F]/20 dark:ring-[#3B8F70]/25'
                : 'border-[#E5E2DA] dark:border-[#302E29]'
            } ${hidden ? 'opacity-65' : ''}`}
          >
            <div className="flex items-center justify-between gap-2 px-3 py-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  title="Drag to reorder section"
                  className="cursor-grab active:cursor-grabbing p-1 text-[#9A958B] hover:text-[#262420] dark:hover:text-[#EFECE6]"
                >
                  <GripVertical className="w-4 h-4" />
                </span>
                <button
                  type="button"
                  onClick={() => toggleOpen(key)}
                  className="flex items-center gap-2 text-left min-w-0"
                >
                  {isOpen ? (
                    <ChevronDown className="w-4 h-4 text-[#6E6A63] dark:text-[#A8A399] shrink-0" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-[#6E6A63] dark:text-[#A8A399] shrink-0" />
                  )}
                  <span className="font-display text-sm font-semibold text-[#262420] dark:text-[#EFECE6] truncate">
                    {key === 'custom' ? cv.customSectionTitle || SECTION_LABELS.custom : SECTION_LABELS[key]}
                  </span>
                  <span className="text-xs text-[#8B867D] dark:text-[#8E897F] font-mono-tabular whitespace-nowrap">
                    · {sectionCountLabel(key)}
                  </span>
                </button>
              </div>

              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  disabled={secIdx === 0}
                  onClick={() => moveSection(secIdx, secIdx - 1)}
                  title="Move section up"
                  className="p-1.5 text-[#7A756C] dark:text-[#A8A399] hover:text-[#262420] dark:hover:text-[#EFECE6] disabled:opacity-30 rounded hover:bg-[#F3F1EC] dark:hover:bg-[#282622]"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={secIdx === cv.sectionOrder.length - 1}
                  onClick={() => moveSection(secIdx, secIdx + 1)}
                  title="Move section down"
                  className="p-1.5 text-[#7A756C] dark:text-[#A8A399] hover:text-[#262420] dark:hover:text-[#EFECE6] disabled:opacity-30 rounded hover:bg-[#F3F1EC] dark:hover:bg-[#282622]"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => toggleSectionVisibility(key)}
                  title={hidden ? 'Show section in CV' : 'Hide section from CV'}
                  className="p-1.5 text-[#7A756C] dark:text-[#A8A399] hover:text-[#1F513F] dark:hover:text-[#6CC4A1] rounded hover:bg-[#F3F1EC] dark:hover:bg-[#282622]"
                >
                  {hidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {isOpen && (
              <div className="px-4 pb-4 pt-3 border-t border-[#EFECE6] dark:border-[#2C2A25] space-y-4">
                {/* SUMMARY */}
                {key === 'summary' && (
                  <div>
                    <label className={labelCls}>Executive / Professional Summary</label>
                    <textarea
                      rows={4}
                      className={inputCls}
                      value={cv.summary}
                      onChange={(e) => onChange({ ...cv, summary: e.target.value })}
                      placeholder="Concise 2-4 sentence positioning statement highlighting years of impact and domain strengths."
                    />
                  </div>
                )}

                {/* EXPERIENCE */}
                {key === 'experience' && (
                  <div className="space-y-4">
                    {cv.experience.map((exp, idx) => (
                      <div
                        key={exp.id}
                        data-item-draggable="true"
                        draggable
                        onDragStart={(e) => {
                          e.stopPropagation();
                          setDragItem({ section: 'experience', index: idx });
                        }}
                        onDragOver={(e) => {
                          if (dragItem?.section !== 'experience') return;
                          e.preventDefault();
                          e.stopPropagation();
                          setDragOverItemIdx(idx);
                        }}
                        onDrop={(e) => {
                          if (dragItem?.section !== 'experience') return;
                          e.preventDefault();
                          e.stopPropagation();
                          handleItemDrop('experience', idx);
                        }}
                        onDragEnd={() => {
                          setDragItem(null);
                          setDragOverItemIdx(null);
                        }}
                        className={`pt-3 first:pt-0 border-t first:border-t-0 border-[#ECE9E2] dark:border-[#2C2A25] space-y-3 ${
                          dragItem?.section === 'experience' && dragOverItemIdx === idx
                            ? 'bg-[#EBF2EE]/50 dark:bg-[#1C2E27]/60 rounded p-2'
                            : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-xs font-medium text-[#5E5A53] dark:text-[#A8A399]">
                            <GripVertical className="w-3.5 h-3.5 cursor-grab text-[#9A958B]" />
                            <span>
                              Role {idx + 1}
                              {exp.company ? ` · ${exp.company}` : ''}
                            </span>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() =>
                                onChange({ ...cv, experience: reorderArray(cv.experience, idx, idx - 1) })
                              }
                              className="p-1 text-[#7A756C] dark:text-[#A8A399] hover:text-[#262420] dark:hover:text-[#EFECE6] disabled:opacity-30"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === cv.experience.length - 1}
                              onClick={() =>
                                onChange({ ...cv, experience: reorderArray(cv.experience, idx, idx + 1) })
                              }
                              className="p-1 text-[#7A756C] dark:text-[#A8A399] hover:text-[#262420] dark:hover:text-[#EFECE6] disabled:opacity-30"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onChange({
                                  ...cv,
                                  experience: cv.experience.filter((x) => x.id !== exp.id),
                                })
                              }
                              className="p-1 text-[#8B867D] hover:text-[#B83B2A] dark:hover:text-[#F07D6C]"
                              title="Remove role"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className={labelCls}>Role Title</label>
                            <input
                              type="text"
                              className={inputCls}
                              value={exp.role}
                              onChange={(e) => {
                                const next = [...cv.experience];
                                next[idx] = { ...exp, role: e.target.value };
                                onChange({ ...cv, experience: next });
                              }}
                            />
                          </div>
                          <div>
                            <label className={labelCls}>Company / Organization</label>
                            <input
                              type="text"
                              className={inputCls}
                              value={exp.company}
                              onChange={(e) => {
                                const next = [...cv.experience];
                                next[idx] = { ...exp, company: e.target.value };
                                onChange({ ...cv, experience: next });
                              }}
                            />
                          </div>
                          <div>
                            <label className={labelCls}>Location</label>
                            <input
                              type="text"
                              className={inputCls}
                              value={exp.location}
                              onChange={(e) => {
                                const next = [...cv.experience];
                                next[idx] = { ...exp, location: e.target.value };
                                onChange({ ...cv, experience: next });
                              }}
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className={labelCls}>Start</label>
                              <input
                                type="text"
                                className={inputCls}
                                value={exp.startDate}
                                placeholder="Mar 2023"
                                onChange={(e) => {
                                  const next = [...cv.experience];
                                  next[idx] = { ...exp, startDate: e.target.value };
                                  onChange({ ...cv, experience: next });
                                }}
                              />
                            </div>
                            <div>
                              <label className={labelCls}>End</label>
                              <input
                                type="text"
                                className={inputCls}
                                value={exp.current ? 'Present' : exp.endDate}
                                placeholder="Present"
                                onChange={(e) => {
                                  const val = e.target.value;
                                  const next = [...cv.experience];
                                  next[idx] = {
                                    ...exp,
                                    endDate: val,
                                    current: /^present|current$/i.test(val.trim()),
                                  };
                                  onChange({ ...cv, experience: next });
                                }}
                              />
                            </div>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <label className={labelCls}>Impact Bullets</label>
                          {exp.bullets.map((bullet, bIdx) => (
                            <div key={bIdx} className="flex items-start gap-2">
                              <textarea
                                rows={2}
                                className={inputCls}
                                value={bullet}
                                onChange={(e) => {
                                  const next = [...cv.experience];
                                  const bullets = [...exp.bullets];
                                  bullets[bIdx] = e.target.value;
                                  next[idx] = { ...exp, bullets };
                                  onChange({ ...cv, experience: next });
                                }}
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const next = [...cv.experience];
                                  next[idx] = {
                                    ...exp,
                                    bullets: exp.bullets.filter((_, i) => i !== bIdx),
                                  };
                                  onChange({ ...cv, experience: next });
                                }}
                                className="mt-2 p-1 text-[#8B867D] hover:text-[#B83B2A] dark:hover:text-[#F07D6C]"
                                title="Delete bullet"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                          <button
                            type="button"
                            onClick={() => {
                              const next = [...cv.experience];
                              next[idx] = { ...exp, bullets: [...exp.bullets, ''] };
                              onChange({ ...cv, experience: next });
                            }}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1F513F] dark:text-[#6CC4A1] hover:text-[#173E30] dark:hover:text-[#8CD6B8]"
                          >
                            <Plus className="w-3.5 h-3.5" /> Add bullet
                          </button>
                        </div>
                      </div>
                    ))}

                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...cv,
                          experience: [
                            ...cv.experience,
                            {
                              id: uid('exp'),
                              company: '',
                              role: '',
                              location: '',
                              startDate: '',
                              endDate: 'Present',
                              current: true,
                              bullets: [''],
                            },
                          ],
                        })
                      }
                      className={addBtnCls}
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Experience Role
                    </button>
                  </div>
                )}

                {/* PROJECTS */}
                {key === 'projects' && (
                  <div className="space-y-4">
                    {cv.projects.map((proj, idx) => (
                      <div
                        key={proj.id}
                        data-item-draggable="true"
                        draggable
                        onDragStart={(e) => {
                          e.stopPropagation();
                          setDragItem({ section: 'projects', index: idx });
                        }}
                        onDragOver={(e) => {
                          if (dragItem?.section !== 'projects') return;
                          e.preventDefault();
                          e.stopPropagation();
                          setDragOverItemIdx(idx);
                        }}
                        onDrop={(e) => {
                          if (dragItem?.section !== 'projects') return;
                          e.preventDefault();
                          e.stopPropagation();
                          handleItemDrop('projects', idx);
                        }}
                        onDragEnd={() => {
                          setDragItem(null);
                          setDragOverItemIdx(null);
                        }}
                        className="pt-3 first:pt-0 border-t first:border-t-0 border-[#ECE9E2] dark:border-[#2C2A25] space-y-2.5"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5 text-xs font-medium text-[#5E5A53] dark:text-[#A8A399]">
                            <GripVertical className="w-3.5 h-3.5 cursor-grab text-[#9A958B]" />
                            <span>{proj.name || `Project ${idx + 1}`}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                const next = [...cv.projects];
                                next[idx] = { ...proj, featured: !proj.featured };
                                onChange({ ...cv, projects: next });
                              }}
                              title="Toggle Highlighted Project"
                              className={`p-1 rounded ${
                                proj.featured
                                  ? 'text-[#1F513F] dark:text-[#6CC4A1]'
                                  : 'text-[#9A958B] hover:text-[#262420] dark:hover:text-[#EFECE6]'
                              }`}
                            >
                              <Star
                                className={`w-3.5 h-3.5 ${
                                  proj.featured ? 'fill-[#1F513F] dark:fill-[#6CC4A1]' : ''
                                }`}
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onChange({ ...cv, projects: cv.projects.filter((x) => x.id !== proj.id) })
                              }
                              className="p-1 text-[#8B867D] hover:text-[#B83B2A] dark:hover:text-[#F07D6C]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className={labelCls}>Project Name</label>
                            <input
                              type="text"
                              className={inputCls}
                              value={proj.name}
                              onChange={(e) => {
                                const next = [...cv.projects];
                                next[idx] = { ...proj, name: e.target.value };
                                onChange({ ...cv, projects: next });
                              }}
                            />
                          </div>
                          <div>
                            <label className={labelCls}>Role / Date</label>
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                type="text"
                                className={inputCls}
                                placeholder="Creator"
                                value={proj.role}
                                onChange={(e) => {
                                  const next = [...cv.projects];
                                  next[idx] = { ...proj, role: e.target.value };
                                  onChange({ ...cv, projects: next });
                                }}
                              />
                              <input
                                type="text"
                                className={inputCls}
                                placeholder="2025"
                                value={proj.date}
                                onChange={(e) => {
                                  const next = [...cv.projects];
                                  next[idx] = { ...proj, date: e.target.value };
                                  onChange({ ...cv, projects: next });
                                }}
                              />
                            </div>
                          </div>
                          <div className="sm:col-span-2">
                            <label className={labelCls}>Repository / Live Link</label>
                            <input
                              type="text"
                              className={inputCls}
                              value={proj.link}
                              onChange={(e) => {
                                const next = [...cv.projects];
                                next[idx] = { ...proj, link: e.target.value };
                                onChange({ ...cv, projects: next });
                              }}
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className={labelCls}>Description</label>
                            <textarea
                              rows={2}
                              className={inputCls}
                              value={proj.description}
                              onChange={(e) => {
                                const next = [...cv.projects];
                                next[idx] = { ...proj, description: e.target.value };
                                onChange({ ...cv, projects: next });
                              }}
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className={labelCls}>Technologies (comma-separated)</label>
                            <input
                              type="text"
                              className={inputCls}
                              value={proj.technologies.join(', ')}
                              onChange={(e) => {
                                const next = [...cv.projects];
                                next[idx] = {
                                  ...proj,
                                  technologies: e.target.value
                                    .split(',')
                                    .map((t) => t.trim())
                                    .filter(Boolean),
                                };
                                onChange({ ...cv, projects: next });
                              }}
                            />
                          </div>
                          <div className="sm:col-span-2 space-y-1.5">
                            <label className={labelCls}>Key Outcomes (one per line)</label>
                            <textarea
                              rows={2}
                              className={inputCls}
                              value={proj.highlights.join('\n')}
                              onChange={(e) => {
                                const next = [...cv.projects];
                                next[idx] = {
                                  ...proj,
                                  highlights: e.target.value.split('\n'),
                                };
                                onChange({ ...cv, projects: next });
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...cv,
                          projects: [
                            ...cv.projects,
                            {
                              id: uid('proj'),
                              name: '',
                              role: '',
                              link: '',
                              date: new Date().getFullYear().toString(),
                              description: '',
                              technologies: [],
                              highlights: [],
                            },
                          ],
                        })
                      }
                      className={addBtnCls}
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Project
                    </button>
                  </div>
                )}

                {/* SKILLS */}
                {key === 'skills' && (
                  <div className="space-y-3">
                    {cv.skills.map((group, idx) => (
                      <div
                        key={group.id}
                        data-item-draggable="true"
                        draggable
                        onDragStart={(e) => {
                          e.stopPropagation();
                          setDragItem({ section: 'skills', index: idx });
                        }}
                        onDragOver={(e) => {
                          if (dragItem?.section !== 'skills') return;
                          e.preventDefault();
                          e.stopPropagation();
                        }}
                        onDrop={(e) => {
                          if (dragItem?.section !== 'skills') return;
                          e.preventDefault();
                          e.stopPropagation();
                          handleItemDrop('skills', idx);
                        }}
                        className="grid grid-cols-1 sm:grid-cols-[160px_1fr_auto] gap-2 items-start"
                      >
                        <input
                          type="text"
                          className={inputCls}
                          value={group.category}
                          placeholder="Category"
                          onChange={(e) => {
                            const next = [...cv.skills];
                            next[idx] = { ...group, category: e.target.value };
                            onChange({ ...cv, skills: next });
                          }}
                        />
                        <input
                          type="text"
                          className={inputCls}
                          value={group.items.join(', ')}
                          placeholder="TypeScript, React, PostgreSQL..."
                          onChange={(e) => {
                            const next = [...cv.skills];
                            next[idx] = {
                              ...group,
                              items: e.target.value
                                .split(',')
                                .map((s) => s.trim())
                                .filter(Boolean),
                            };
                            onChange({ ...cv, skills: next });
                          }}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            onChange({ ...cv, skills: cv.skills.filter((g) => g.id !== group.id) })
                          }
                          className="p-2 text-[#8B867D] hover:text-[#B83B2A] dark:hover:text-[#F07D6C]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...cv,
                          skills: [...cv.skills, { id: uid('sk'), category: 'Core Skills', items: [] }],
                        })
                      }
                      className={addBtnCls}
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Skill Group
                    </button>
                  </div>
                )}

                {/* EDUCATION */}
                {key === 'education' && (
                  <div className="space-y-4">
                    {cv.education.map((edu, idx) => (
                      <div key={edu.id} className="pt-3 first:pt-0 border-t first:border-t-0 border-[#ECE9E2] dark:border-[#2C2A25] space-y-2.5">
                        <div className="flex justify-between items-center">
                          <span className="text-xs font-medium text-[#5E5A53] dark:text-[#A8A399]">
                            {edu.institution || `Education ${idx + 1}`}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onChange({ ...cv, education: cv.education.filter((x) => x.id !== edu.id) })
                            }
                            className="p-1 text-[#8B867D] hover:text-[#B83B2A] dark:hover:text-[#F07D6C]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <input
                            type="text"
                            className={inputCls}
                            placeholder="Institution"
                            value={edu.institution}
                            onChange={(e) => {
                              const next = [...cv.education];
                              next[idx] = { ...edu, institution: e.target.value };
                              onChange({ ...cv, education: next });
                            }}
                          />
                          <input
                            type="text"
                            className={inputCls}
                            placeholder="Degree (e.g. M.Sc.)"
                            value={edu.degree}
                            onChange={(e) => {
                              const next = [...cv.education];
                              next[idx] = { ...edu, degree: e.target.value };
                              onChange({ ...cv, education: next });
                            }}
                          />
                          <input
                            type="text"
                            className={inputCls}
                            placeholder="Field of Study"
                            value={edu.field}
                            onChange={(e) => {
                              const next = [...cv.education];
                              next[idx] = { ...edu, field: e.target.value };
                              onChange({ ...cv, education: next });
                            }}
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="text"
                              className={inputCls}
                              placeholder="Start"
                              value={edu.startDate}
                              onChange={(e) => {
                                const next = [...cv.education];
                                next[idx] = { ...edu, startDate: e.target.value };
                                onChange({ ...cv, education: next });
                              }}
                            />
                            <input
                              type="text"
                              className={inputCls}
                              placeholder="End"
                              value={edu.endDate}
                              onChange={(e) => {
                                const next = [...cv.education];
                                next[idx] = { ...edu, endDate: e.target.value };
                                onChange({ ...cv, education: next });
                              }}
                            />
                          </div>
                          <input
                            type="text"
                            className={inputCls}
                            placeholder="GPA / Grade (optional)"
                            value={edu.gpa || ''}
                            onChange={(e) => {
                              const next = [...cv.education];
                              next[idx] = { ...edu, gpa: e.target.value };
                              onChange({ ...cv, education: next });
                            }}
                          />
                          <input
                            type="text"
                            className={inputCls}
                            placeholder="Honors / Thesis (optional)"
                            value={edu.honors || ''}
                            onChange={(e) => {
                              const next = [...cv.education];
                              next[idx] = { ...edu, honors: e.target.value };
                              onChange({ ...cv, education: next });
                            }}
                          />
                        </div>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...cv,
                          education: [
                            ...cv.education,
                            {
                              id: uid('edu'),
                              institution: '',
                              degree: '',
                              field: '',
                              location: '',
                              startDate: '',
                              endDate: '',
                            },
                          ],
                        })
                      }
                      className={addBtnCls}
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Education
                    </button>
                  </div>
                )}

                {/* CERTIFICATIONS */}
                {key === 'certifications' && (
                  <div className="space-y-3">
                    {cv.certifications.map((cert, idx) => (
                      <div key={cert.id} className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_90px_auto] gap-2">
                        <input
                          type="text"
                          className={inputCls}
                          placeholder="Certification Name"
                          value={cert.name}
                          onChange={(e) => {
                            const next = [...cv.certifications];
                            next[idx] = { ...cert, name: e.target.value };
                            onChange({ ...cv, certifications: next });
                          }}
                        />
                        <input
                          type="text"
                          className={inputCls}
                          placeholder="Issuer"
                          value={cert.issuer}
                          onChange={(e) => {
                            const next = [...cv.certifications];
                            next[idx] = { ...cert, issuer: e.target.value };
                            onChange({ ...cv, certifications: next });
                          }}
                        />
                        <input
                          type="text"
                          className={inputCls}
                          placeholder="Year"
                          value={cert.date}
                          onChange={(e) => {
                            const next = [...cv.certifications];
                            next[idx] = { ...cert, date: e.target.value };
                            onChange({ ...cv, certifications: next });
                          }}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            onChange({
                              ...cv,
                              certifications: cv.certifications.filter((c) => c.id !== cert.id),
                            })
                          }
                          className="p-2 text-[#8B867D] hover:text-[#B83B2A] dark:hover:text-[#F07D6C]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...cv,
                          certifications: [
                            ...cv.certifications,
                            { id: uid('cert'), name: '', issuer: '', date: '' },
                          ],
                        })
                      }
                      className={addBtnCls}
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Certification
                    </button>
                  </div>
                )}

                {/* LANGUAGES */}
                {key === 'languages' && (
                  <div className="space-y-3">
                    {cv.languages.map((lang, idx) => (
                      <div key={lang.id} className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_90px_auto] gap-2">
                        <input
                          type="text"
                          className={inputCls}
                          placeholder="Language"
                          value={lang.language}
                          onChange={(e) => {
                            const next = [...cv.languages];
                            next[idx] = { ...lang, language: e.target.value };
                            onChange({ ...cv, languages: next });
                          }}
                        />
                        <input
                          type="text"
                          className={inputCls}
                          placeholder="Proficiency"
                          value={lang.proficiency}
                          onChange={(e) => {
                            const next = [...cv.languages];
                            next[idx] = { ...lang, proficiency: e.target.value };
                            onChange({ ...cv, languages: next });
                          }}
                        />
                        <input
                          type="text"
                          className={inputCls}
                          placeholder="CEFR (C1)"
                          value={lang.cefr || ''}
                          onChange={(e) => {
                            const next = [...cv.languages];
                            next[idx] = { ...lang, cefr: e.target.value };
                            onChange({ ...cv, languages: next });
                          }}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            onChange({ ...cv, languages: cv.languages.filter((l) => l.id !== lang.id) })
                          }
                          className="p-2 text-[#8B867D] hover:text-[#B83B2A] dark:hover:text-[#F07D6C]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...cv,
                          languages: [
                            ...cv.languages,
                            { id: uid('lang'), language: '', proficiency: '', cefr: '' },
                          ],
                        })
                      }
                      className={addBtnCls}
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Language
                    </button>
                  </div>
                )}

                {/* PUBLICATIONS */}
                {key === 'publications' && (
                  <div className="space-y-3">
                    {cv.publications.map((pub, idx) => (
                      <div key={pub.id} className="space-y-2 pt-2 first:pt-0 border-t first:border-t-0 border-[#ECE9E2] dark:border-[#2C2A25]">
                        <div className="flex gap-2">
                          <input
                            type="text"
                            className={inputCls}
                            placeholder="Publication Title"
                            value={pub.title}
                            onChange={(e) => {
                              const next = [...cv.publications];
                              next[idx] = { ...pub, title: e.target.value };
                              onChange({ ...cv, publications: next });
                            }}
                          />
                          <button
                            type="button"
                            onClick={() =>
                              onChange({
                                ...cv,
                                publications: cv.publications.filter((p) => p.id !== pub.id),
                              })
                            }
                            className="p-2 text-[#8B867D] hover:text-[#B83B2A] dark:hover:text-[#F07D6C]"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-[1fr_110px] gap-2">
                          <input
                            type="text"
                            className={inputCls}
                            placeholder="Journal / Conference Venue"
                            value={pub.venue}
                            onChange={(e) => {
                              const next = [...cv.publications];
                              next[idx] = { ...pub, venue: e.target.value };
                              onChange({ ...cv, publications: next });
                            }}
                          />
                          <input
                            type="text"
                            className={inputCls}
                            placeholder="Year"
                            value={pub.date}
                            onChange={(e) => {
                              const next = [...cv.publications];
                              next[idx] = { ...pub, date: e.target.value };
                              onChange({ ...cv, publications: next });
                            }}
                          />
                        </div>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...cv,
                          publications: [
                            ...cv.publications,
                            { id: uid('pub'), title: '', venue: '', date: '' },
                          ],
                        })
                      }
                      className={addBtnCls}
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Publication
                    </button>
                  </div>
                )}

                {/* AWARDS */}
                {key === 'awards' && (
                  <div className="space-y-3">
                    {cv.awards.map((awd, idx) => (
                      <div key={awd.id} className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_90px_auto] gap-2">
                        <input
                          type="text"
                          className={inputCls}
                          placeholder="Award Title"
                          value={awd.title}
                          onChange={(e) => {
                            const next = [...cv.awards];
                            next[idx] = { ...awd, title: e.target.value };
                            onChange({ ...cv, awards: next });
                          }}
                        />
                        <input
                          type="text"
                          className={inputCls}
                          placeholder="Issuer"
                          value={awd.issuer}
                          onChange={(e) => {
                            const next = [...cv.awards];
                            next[idx] = { ...awd, issuer: e.target.value };
                            onChange({ ...cv, awards: next });
                          }}
                        />
                        <input
                          type="text"
                          className={inputCls}
                          placeholder="Year"
                          value={awd.date}
                          onChange={(e) => {
                            const next = [...cv.awards];
                            next[idx] = { ...awd, date: e.target.value };
                            onChange({ ...cv, awards: next });
                          }}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            onChange({ ...cv, awards: cv.awards.filter((a) => a.id !== awd.id) })
                          }
                          className="p-2 text-[#8B867D] hover:text-[#B83B2A] dark:hover:text-[#F07D6C]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...cv,
                          awards: [...cv.awards, { id: uid('awd'), title: '', issuer: '', date: '' }],
                        })
                      }
                      className={addBtnCls}
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Award
                    </button>
                  </div>
                )}

                {/* CUSTOM SECTION */}
                {key === 'custom' && (
                  <div className="space-y-3">
                    <div>
                      <label className={labelCls}>Custom Section Heading</label>
                      <input
                        type="text"
                        className={inputCls}
                        value={cv.customSectionTitle}
                        onChange={(e) => onChange({ ...cv, customSectionTitle: e.target.value })}
                        placeholder="e.g. Open-Source, Volunteering, Speaking"
                      />
                    </div>
                    {cv.customItems.map((item, idx) => (
                      <div key={item.id} className="space-y-2 pt-2 border-t border-[#ECE9E2] dark:border-[#2C2A25]">
                        <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2">
                          <input
                            type="text"
                            className={inputCls}
                            placeholder="Title"
                            value={item.title}
                            onChange={(e) => {
                              const next = [...cv.customItems];
                              next[idx] = { ...item, title: e.target.value };
                              onChange({ ...cv, customItems: next });
                            }}
                          />
                          <input
                            type="text"
                            className={inputCls}
                            placeholder="Subtitle / Date"
                            value={item.subtitle || ''}
                            onChange={(e) => {
                              const next = [...cv.customItems];
                              next[idx] = { ...item, subtitle: e.target.value };
                              onChange({ ...cv, customItems: next });
                            }}
                          />
                          <button
                            type="button"
                            onClick={() =>
                              onChange({
                                ...cv,
                                customItems: cv.customItems.filter((c) => c.id !== item.id),
                              })
                            }
                            className="p-2 text-[#8B867D] hover:text-[#B83B2A] dark:hover:text-[#F07D6C]"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <textarea
                          rows={2}
                          className={inputCls}
                          placeholder="Bullet highlights (one per line)"
                          value={item.bullets.join('\n')}
                          onChange={(e) => {
                            const next = [...cv.customItems];
                            next[idx] = { ...item, bullets: e.target.value.split('\n') };
                            onChange({ ...cv, customItems: next });
                          }}
                        />
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...cv,
                          customItems: [
                            ...cv.customItems,
                            { id: uid('cust'), title: '', subtitle: '', date: '', bullets: [''] },
                          ],
                        })
                      }
                      className={addBtnCls}
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Custom Entry
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
