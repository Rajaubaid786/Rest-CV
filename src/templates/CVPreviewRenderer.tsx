import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CVData, PageMode, PaperSize, SECTION_LABELS, SectionKey } from '../types/cv';
import { sanitizeHexColor } from '../lib/sanitize';
import { getTemplateById, TemplateConfig } from './registry';

interface CVPreviewRendererProps {
  cv: CVData;
  templateId: string;
  paperSize: PaperSize;
  pageMode?: PageMode;
  accentColor?: string;
  fontScale?: 'compact' | 'standard' | 'relaxed';
  forPrint?: boolean;
  thumbnail?: boolean;
  onLayoutReport?: (info: { pageCount: number; autoFitScale: number }) => void;
}

interface AtomicUnit {
  id: string;
  sectionKey: SectionKey;
  isSectionStart: boolean;
  itemIndex: number; // -1 for single-block sections (summary, languages)
}

interface PageAssignment {
  units: AtomicUnit[];
}

function getVisibleOrder(cv: CVData, template: TemplateConfig): SectionKey[] {
  const hidden = new Set(cv.hiddenSections || []);
  const visible = cv.sectionOrder.filter((k) => !hidden.has(k));
  if (template.engine === 'graduate' && visible.length === 0) {
    return ['education', 'projects', 'skills', 'experience'];
  }
  return visible;
}

function hasContent(cv: CVData, key: SectionKey): boolean {
  switch (key) {
    case 'summary':
      return cv.summary.trim().length > 0;
    case 'experience':
      return cv.experience.length > 0;
    case 'projects':
      return cv.projects.length > 0;
    case 'skills':
      return cv.skills.length > 0;
    case 'education':
      return cv.education.length > 0;
    case 'certifications':
      return cv.certifications.length > 0;
    case 'languages':
      return cv.languages.length > 0;
    case 'publications':
      return cv.publications.length > 0;
    case 'awards':
      return cv.awards.length > 0;
    case 'custom':
      return cv.customItems.length > 0;
    default:
      return false;
  }
}

function buildSectionUnits(cv: CVData, sections: SectionKey[], template: TemplateConfig): AtomicUnit[] {
  const units: AtomicUnit[] = [];
  for (const key of sections) {
    if (key === 'summary' || key === 'languages') {
      units.push({ id: `${key}-all`, sectionKey: key, isSectionStart: true, itemIndex: -1 });
    } else if (key === 'skills') {
      // Keep Skills compactly together as 1 unit unless there are >5 groups
      if (cv.skills.length <= 5 || template.engine === 'compact-dense' || template.engine === 'tech-systems') {
        units.push({ id: `skills-all`, sectionKey: 'skills', isSectionStart: true, itemIndex: -1 });
      } else {
        cv.skills.forEach((s, idx) =>
          units.push({ id: `skills-${s.id}`, sectionKey: 'skills', isSectionStart: idx === 0, itemIndex: idx })
        );
      }
    } else if (key === 'experience') {
      cv.experience.forEach((e, idx) =>
        units.push({ id: `exp-${e.id}`, sectionKey: 'experience', isSectionStart: idx === 0, itemIndex: idx })
      );
    } else if (key === 'projects') {
      if (template.engine === 'creative-grid') {
        // Keep creative 2-col project grid grouped by pairs
        for (let i = 0; i < cv.projects.length; i += 2) {
          units.push({
            id: `proj-pair-${i}`,
            sectionKey: 'projects',
            isSectionStart: i === 0,
            itemIndex: i,
          });
        }
      } else {
        cv.projects.forEach((p, idx) =>
          units.push({ id: `proj-${p.id}`, sectionKey: 'projects', isSectionStart: idx === 0, itemIndex: idx })
        );
      }
    } else if (key === 'education') {
      cv.education.forEach((ed, idx) =>
        units.push({ id: `edu-${ed.id}`, sectionKey: 'education', isSectionStart: idx === 0, itemIndex: idx })
      );
    } else if (key === 'certifications') {
      units.push({ id: `certs-all`, sectionKey: 'certifications', isSectionStart: true, itemIndex: -1 });
    } else if (key === 'publications') {
      cv.publications.forEach((p, idx) =>
        units.push({ id: `pub-${p.id}`, sectionKey: 'publications', isSectionStart: idx === 0, itemIndex: idx })
      );
    } else if (key === 'awards') {
      units.push({ id: `awards-all`, sectionKey: 'awards', isSectionStart: true, itemIndex: -1 });
    } else if (key === 'custom') {
      cv.customItems.forEach((c, idx) =>
        units.push({ id: `cust-${c.id}`, sectionKey: 'custom', isSectionStart: idx === 0, itemIndex: idx })
      );
    }
  }
  return units;
}

/**
 * Smart Anti-Cut Pagination Algorithm:
 * - Tries to keep an entire section intact on the current page.
 * - If a compact/medium section doesn't fit cleanly on the current page BUT fits wholly on a fresh page,
 *   pushes the ENTIRE section to the next page instead of slicing it in half.
 * - If a long section (e.g., 4 work roles) exceeds remaining space and moving it would leave a large blank gap,
 *   gracefully keeps the Section Heading + First Item together (never orphaning a heading) and moves
 *   remaining items to the next page without cutting inside any individual role/project.
 */
function computeSmartPages(
  units: AtomicUnit[],
  heights: Record<string, number>,
  headerHeight: number,
  usablePageHeight: number,
  unitGap: number,
  sectionGap: number
): PageAssignment[] {
  if (units.length === 0) return [{ units: [] }];

  // Group units by sectionKey preserving order
  const groups: Array<{ sectionKey: SectionKey; units: AtomicUnit[] }> = [];
  for (const u of units) {
    const last = groups[groups.length - 1];
    if (last && last.sectionKey === u.sectionKey) {
      last.units.push(u);
    } else {
      groups.push({ sectionKey: u.sectionKey, units: [u] });
    }
  }

  const pages: PageAssignment[] = [{ units: [] }];
  let cursorY = headerHeight;

  const getHeight = (u: AtomicUnit) => heights[u.id] ?? 60;

  for (const group of groups) {
    const groupUnits = group.units;
    const groupTotalHeight =
      groupUnits.reduce((sum, u, i) => sum + getHeight(u) + (i > 0 ? unitGap : 0), 0) +
      (pages[pages.length - 1].units.length > 0 ? sectionGap : 0);

    const remainingOnPage = usablePageHeight - cursorY;
    const isPageEmpty = pages[pages.length - 1].units.length === 0 && pages.length > 1;

    // 1. Entire section fits cleanly on current page
    if (groupTotalHeight <= remainingOnPage) {
      pages[pages.length - 1].units.push(...groupUnits);
      cursorY += groupTotalHeight;
      continue;
    }

    // 2. Entire section fits cleanly on a fresh page -> avoid cutting section if current page has reasonable fill
    const freshGroupHeight = groupUnits.reduce(
      (sum, u, i) => sum + getHeight(u) + (i > 0 ? unitGap : 0),
      0
    );
    const currentFillRatio = cursorY / usablePageHeight;
    const shouldMoveWholeSection =
      !isPageEmpty &&
      freshGroupHeight <= usablePageHeight &&
      (groupUnits.length <= 2 || currentFillRatio >= 0.48 || freshGroupHeight <= usablePageHeight * 0.55);

    if (shouldMoveWholeSection) {
      pages.push({ units: [...groupUnits] });
      cursorY = freshGroupHeight;
      continue;
    }

    // 3. Flow unit-by-unit cleanly (never splitting inside a single role/project or orphaning heading)
    for (let i = 0; i < groupUnits.length; i++) {
      const unit = groupUnits[i];
      const uH = getHeight(unit);
      const gapBefore =
        pages[pages.length - 1].units.length === 0 ? 0 : i === 0 ? sectionGap : unitGap;

      if (cursorY + gapBefore + uH <= usablePageHeight) {
        pages[pages.length - 1].units.push(unit);
        cursorY += gapBefore + uH;
      } else {
        // If current page is completely empty (single huge item > 1 full page), place it anyway
        if (pages[pages.length - 1].units.length === 0 && pages.length > 1) {
          pages[pages.length - 1].units.push(unit);
          cursorY = uH;
        } else {
          pages.push({ units: [unit] });
          cursorY = uH;
        }
      }
    }
  }

  return pages;
}

export const CVPreviewRenderer: React.FC<CVPreviewRendererProps> = ({
  cv,
  templateId,
  paperSize,
  pageMode = 'multi',
  accentColor,
  fontScale = 'standard',
  forPrint = false,
  thumbnail = false,
  onLayoutReport,
}) => {
  const template = getTemplateById(templateId);
  const accent = sanitizeHexColor(accentColor, template.accentDefault);
  const visibleSections = useMemo(
    () => getVisibleOrder(cv, template).filter((k) => hasContent(cv, k)),
    [cv, template]
  );

  const isTwoCol =
    template.engine === 'two-col-left' ||
    template.engine === 'two-col-right' ||
    template.engine === 'dark-header-split';

  const sidebarKeys = useMemo(
    () => new Set<SectionKey>(['skills', 'education', 'languages', 'certifications']),
    []
  );

  const sidebarSections = useMemo(
    () => (isTwoCol ? visibleSections.filter((k) => sidebarKeys.has(k)) : []),
    [isTwoCol, visibleSections, sidebarKeys]
  );

  const flowSections = useMemo(
    () => (isTwoCol ? visibleSections.filter((k) => !sidebarKeys.has(k)) : visibleSections),
    [isTwoCol, visibleSections, sidebarKeys]
  );

  const allUnits = useMemo(
    () => buildSectionUnits(cv, flowSections, template),
    [cv, flowSections, template]
  );

  const baseScale =
    fontScale === 'compact' || template.engine === 'compact-dense' || template.engine === 'latex'
      ? 0.91
      : fontScale === 'relaxed'
        ? 1.07
        : 1;
  const singleModeTighten = pageMode === 'single' ? 0.94 : 1;
  const scaleMultiplier = baseScale * singleModeTighten;

  const fontClass =
    template.fontFamily === 'serif' ? 'font-cv-serif' : 'font-body';

  const pageWidthPx = paperSize === 'a4' ? 794 : 816;
  const pageHeightPx = paperSize === 'a4' ? 1123 : 1056;

  // Measurement refs for Smart Pagination (multi) and Auto-Fit (single)
  const measureRef = useRef<HTMLDivElement | null>(null);
  const singleContentRef = useRef<HTMLDivElement | null>(null);
  const [pages, setPages] = useState<PageAssignment[]>([{ units: allUnits }]);
  const [autoFitScale, setAutoFitScale] = useState(1);

  const contactParts = [
    cv.personal.location,
    cv.personal.email,
    cv.personal.phone,
    cv.personal.website,
    cv.personal.linkedin,
    cv.personal.github,
  ].filter(Boolean);

  const sectionTitle = (key: SectionKey) =>
    key === 'custom' ? cv.customSectionTitle || SECTION_LABELS.custom : SECTION_LABELS[key];

  // Padding geometry per template
  const isCompact = template.engine === 'compact-dense' || template.engine === 'latex';
  const isNordic = template.engine === 'nordic';
  const padY =
    pageMode === 'single'
      ? 26
      : isCompact
        ? 30
        : isNordic
          ? 42
          : 36;
  const padX = isCompact ? 38 : isNordic ? 50 : 44;

  const unitGap = isCompact || pageMode === 'single' ? 8 : 12;
  const sectionGap = isCompact || pageMode === 'single' ? 14 : 20;

  // Measure blocks whenever content/template/paperSize/pageMode changes
  useLayoutEffect(() => {
    if (thumbnail) return;

    if (pageMode === 'single') {
      const el = singleContentRef.current;
      if (!el) return;
      const naturalH = el.scrollHeight;
      const nextFit =
        naturalH > pageHeightPx - 6
          ? Math.max(0.68, Number(((pageHeightPx - 8) / naturalH).toFixed(3)))
          : 1;
      setAutoFitScale(nextFit);
      onLayoutReport?.({ pageCount: 1, autoFitScale: nextFit });
      return;
    }

    // Multi-page smart DOM measurement
    const root = measureRef.current;
    if (!root) return;

    const headerEl = root.querySelector('[data-measure-header="true"]') as HTMLElement | null;
    const headerH = headerEl ? headerEl.getBoundingClientRect().height + sectionGap : 0;

    const heights: Record<string, number> = {};
    root.querySelectorAll('[data-measure-unit]').forEach((node) => {
      const el = node as HTMLElement;
      const id = el.getAttribute('data-measure-unit');
      if (id) {
        heights[id] = el.getBoundingClientRect().height;
      }
    });

    const usableHeight =
      template.engine === 'banner-executive' || template.engine === 'dark-header-split'
        ? pageHeightPx - 64
        : pageHeightPx - padY * 2;

    const computed = computeSmartPages(
      allUnits,
      heights,
      headerH,
      usableHeight,
      unitGap,
      sectionGap
    );
    setPages(computed);
    setAutoFitScale(1);
    onLayoutReport?.({ pageCount: computed.length, autoFitScale: 1 });
  }, [
    allUnits,
    cv,
    templateId,
    paperSize,
    pageMode,
    fontScale,
    accentColor,
    thumbnail,
    padY,
    unitGap,
    sectionGap,
    pageHeightPx,
    template.engine,
    onLayoutReport,
  ]);

  // Render a single atomic unit item
  const renderSingleItem = (unit: AtomicUnit, compactSidebar = false) => {
    const key = unit.sectionKey;
    const isTimeline = template.engine === 'timeline';
    const isTechMono = template.engine === 'tech-systems';
    const isEuropass = template.engine === 'europass';

    switch (key) {
      case 'summary':
        return <p className="leading-[1.52] text-[#2A2825]">{cv.summary}</p>;

      case 'experience': {
        const exp = cv.experience[unit.itemIndex];
        if (!exp) return null;
        return (
          <div
            className={`cv-print-break-avoid relative ${
              isTimeline ? 'border-l border-[#D8D4CA] pl-4 ml-1.5' : ''
            }`}
          >
            {isTimeline && (
              <span
                className="absolute -left-[5.5px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white"
                style={{ backgroundColor: accent }}
              />
            )}
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
              <div>
                <span className="font-semibold text-[#181715]">{exp.role}</span>
                {exp.company && (
                  <span className="text-[#4A4740]">
                    {template.engine === 'latex' ? ', ' : ' · '}
                    <span
                      className={
                        template.engine === 'harvard' || template.engine === 'latex'
                          ? 'italic'
                          : 'font-medium'
                      }
                    >
                      {exp.company}
                    </span>
                  </span>
                )}
              </div>
              <div className="text-[0.86em] text-[#66625B] font-mono-tabular whitespace-nowrap">
                {[exp.startDate, exp.current ? 'Present' : exp.endDate].filter(Boolean).join(' – ')}
              </div>
            </div>
            {exp.location && (
              <div className="text-[0.84em] text-[#757068] mt-0.5">{exp.location}</div>
            )}
            {exp.bullets.filter(Boolean).length > 0 && (
              <ul className="mt-1.5 space-y-1 list-disc pl-4 text-[#2C2A26] leading-[1.46]">
                {exp.bullets.filter(Boolean).map((b, idx) => (
                  <li key={idx}>{b}</li>
                ))}
              </ul>
            )}
          </div>
        );
      }

      case 'projects': {
        if (template.engine === 'creative-grid') {
          const pair = cv.projects.slice(unit.itemIndex, unit.itemIndex + 2);
          return (
            <div className="grid grid-cols-2 gap-3.5 cv-print-break-avoid">
              {pair.map((proj) => (
                <div key={proj.id} className="border border-[#E4E0D8] p-3 rounded-sm bg-[#FAF9F6]">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                    <span className="font-semibold text-[#181715]">{proj.name}</span>
                    <span className="text-[0.82em] text-[#66625B] font-mono-tabular">{proj.date}</span>
                  </div>
                  {proj.link && (
                    <div className="text-[0.8em] mt-0.5 truncate" style={{ color: accent }}>
                      {proj.link}
                    </div>
                  )}
                  {proj.description && (
                    <p className="mt-1 text-[0.92em] text-[#2E2C28] leading-[1.42]">
                      {proj.description}
                    </p>
                  )}
                  {proj.technologies.length > 0 && (
                    <div className="mt-1 text-[0.8em] text-[#5E5A53]">
                      {proj.technologies.join(' · ')}
                    </div>
                  )}
                </div>
              ))}
            </div>
          );
        }

        const proj = cv.projects[unit.itemIndex];
        if (!proj) return null;
        return (
          <div className="cv-print-break-avoid">
            <div className="flex flex-wrap items-baseline justify-between gap-x-2">
              <div className="flex flex-wrap items-baseline gap-x-1.5">
                <span className="font-semibold text-[#181715]">{proj.name}</span>
                {proj.role && <span className="text-[0.88em] text-[#5B5750]">· {proj.role}</span>}
                {proj.featured && (
                  <span className="text-[0.76em] font-medium" style={{ color: accent }}>
                    · Highlighted
                  </span>
                )}
              </div>
              <div className="text-[0.84em] text-[#66625B] font-mono-tabular">{proj.date}</div>
            </div>
            {proj.link && (
              <div className="text-[0.82em] mt-0.5" style={{ color: accent }}>
                {proj.link}
              </div>
            )}
            {proj.description && (
              <p className="mt-1 text-[#2E2C28] leading-[1.44]">{proj.description}</p>
            )}
            {proj.technologies.length > 0 && (
              <div
                className={`mt-1 text-[0.84em] text-[#5E5A53] ${
                  isTechMono ? 'font-mono-tabular' : ''
                }`}
              >
                <span className="font-medium text-[#3A3731]">Stack: </span>
                {proj.technologies.join(isTechMono ? ' / ' : ', ')}
              </div>
            )}
            {proj.highlights.filter(Boolean).length > 0 && (
              <ul className="mt-1 space-y-0.5 list-disc pl-4 text-[#2C2A26] leading-[1.44]">
                {proj.highlights.filter(Boolean).map((hl, idx) => (
                  <li key={idx}>{hl}</li>
                ))}
              </ul>
            )}
          </div>
        );
      }

      case 'skills': {
        const groups = unit.itemIndex === -1 ? cv.skills : [cv.skills[unit.itemIndex]].filter(Boolean);
        if (compactSidebar) {
          return (
            <div className="space-y-2.5">
              {groups.map((group) => (
                <div key={group.id} className="cv-print-break-avoid">
                  <div className="font-semibold text-[#1E1C19] text-[0.92em]">{group.category}</div>
                  <div className="text-[#4A4740] text-[0.88em] leading-[1.45] mt-0.5">
                    {group.items.join(' · ')}
                  </div>
                </div>
              ))}
            </div>
          );
        }
        return (
          <div
            className={
              template.engine === 'compact-dense' || isTechMono
                ? 'grid grid-cols-2 gap-x-5 gap-y-1.5'
                : 'space-y-1.5'
            }
          >
            {groups.map((group) => (
              <div key={group.id} className="leading-[1.44] cv-print-break-avoid">
                <span className="font-semibold text-[#181715]">{group.category}: </span>
                <span className={`text-[#33302B] ${isTechMono ? 'font-mono-tabular text-[0.92em]' : ''}`}>
                  {group.items.join(', ')}
                </span>
              </div>
            ))}
          </div>
        );
      }

      case 'education': {
        const items = unit.itemIndex === -1 ? cv.education : [cv.education[unit.itemIndex]].filter(Boolean);
        return (
          <div className="space-y-2">
            {items.map((edu) => (
              <div key={edu.id} className="cv-print-break-avoid">
                <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                  <div>
                    <span className="font-semibold text-[#181715]">
                      {edu.degree}
                      {edu.field ? ` in ${edu.field}` : ''}
                    </span>
                    {!compactSidebar && edu.institution && (
                      <span className="text-[#4A4740]"> · {edu.institution}</span>
                    )}
                  </div>
                  <span className="text-[0.84em] text-[#66625B] font-mono-tabular">
                    {[edu.startDate, edu.endDate].filter(Boolean).join(' – ')}
                  </span>
                </div>
                {compactSidebar && edu.institution && (
                  <div className="text-[0.9em] text-[#4A4740]">{edu.institution}</div>
                )}
                {(edu.location || edu.gpa || edu.honors) && (
                  <div className="text-[0.86em] text-[#5E5A53] mt-0.5">
                    {[edu.location, edu.gpa ? `GPA: ${edu.gpa}` : '', edu.honors]
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                )}
              </div>
            ))}
          </div>
        );
      }

      case 'certifications':
        return (
          <div className="space-y-1.5">
            {cv.certifications.map((cert) => (
              <div key={cert.id} className="flex flex-wrap items-baseline justify-between gap-x-2 cv-print-break-avoid">
                <div>
                  <span className="font-medium text-[#181715]">{cert.name}</span>
                  {cert.issuer && <span className="text-[#5A564F]"> — {cert.issuer}</span>}
                  {cert.credentialId && (
                    <span className="text-[0.84em] text-[#78746C] font-mono-tabular">
                      {' '}
                      ({cert.credentialId})
                    </span>
                  )}
                </div>
                {cert.date && (
                  <span className="text-[0.84em] text-[#66625B] font-mono-tabular">{cert.date}</span>
                )}
              </div>
            ))}
          </div>
        );

      case 'languages':
        if (isEuropass) {
          return (
            <table className="w-full text-left border-collapse text-[0.9em] cv-print-break-avoid">
              <thead>
                <tr className="border-b border-[#D9D6CE] text-[#55524B]">
                  <th className="py-1 font-semibold">Language</th>
                  <th className="py-1 font-semibold">Proficiency</th>
                  <th className="py-1 font-semibold">CEFR Level</th>
                </tr>
              </thead>
              <tbody>
                {cv.languages.map((lang) => (
                  <tr key={lang.id} className="border-b border-[#ECE9E2]">
                    <td className="py-1 font-medium text-[#1A1916]">{lang.language}</td>
                    <td className="py-1 text-[#4A4740]">{lang.proficiency}</td>
                    <td className="py-1 font-mono-tabular text-[#3A3731]">{lang.cefr || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          );
        }
        return (
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[#2E2C28] cv-print-break-avoid">
            {cv.languages.map((l) => (
              <span key={l.id}>
                <strong className="font-semibold text-[#181715]">{l.language}</strong>
                <span className="text-[#5B5750]">
                  {' '}
                  ({[l.proficiency, l.cefr].filter(Boolean).join(', ')})
                </span>
              </span>
            ))}
          </div>
        );

      case 'publications': {
        const pub = cv.publications[unit.itemIndex];
        if (!pub) return null;
        return (
          <div className="cv-print-break-avoid">
            <div className="flex flex-wrap items-baseline justify-between gap-x-2">
              <span className="font-semibold text-[#181715]">{pub.title}</span>
              <span className="text-[0.84em] text-[#66625B] font-mono-tabular">{pub.date}</span>
            </div>
            {pub.venue && <div className="text-[0.88em] italic text-[#4E4A43]">{pub.venue}</div>}
            {pub.summary && <p className="text-[0.88em] text-[#4A4740] mt-0.5">{pub.summary}</p>}
          </div>
        );
      }

      case 'awards':
        return (
          <div className="space-y-1.5">
            {cv.awards.map((awd) => (
              <div key={awd.id} className="cv-print-break-avoid">
                <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                  <div>
                    <span className="font-semibold text-[#181715]">{awd.title}</span>
                    {awd.issuer && <span className="text-[#55524B]"> · {awd.issuer}</span>}
                  </div>
                  <span className="text-[0.84em] text-[#66625B] font-mono-tabular">{awd.date}</span>
                </div>
                {awd.details && <div className="text-[0.88em] text-[#4A4740]">{awd.details}</div>}
              </div>
            ))}
          </div>
        );

      case 'custom': {
        const item = cv.customItems[unit.itemIndex];
        if (!item) return null;
        return (
          <div className="cv-print-break-avoid">
            <div className="flex flex-wrap items-baseline justify-between gap-x-2">
              <div>
                <span className="font-semibold text-[#181715]">{item.title}</span>
                {item.subtitle && <span className="text-[#55524B]"> · {item.subtitle}</span>}
              </div>
              {item.date && (
                <span className="text-[0.84em] text-[#66625B] font-mono-tabular">{item.date}</span>
              )}
            </div>
            {item.bullets.filter(Boolean).length > 0 && (
              <ul className="mt-1 space-y-0.5 list-disc pl-4 text-[#2C2A26]">
                {item.bullets.filter(Boolean).map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            )}
          </div>
        );
      }
    }
  };

  // Render Section Heading styled for the active template
  const renderSectionHeading = (key: SectionKey, continued = false) => {
    const title = `${sectionTitle(key)}${continued ? ' (Continued)' : ''}`;
    const isLatex = template.engine === 'latex';
    const isHarvard = template.engine === 'harvard';

    return (
      <h2
        className={`cv-print-heading font-bold tracking-[0.09em] uppercase pb-1 mb-2 ${
          isLatex || isHarvard
            ? 'text-[0.91em] border-b border-[#22201D] text-[#141311]'
            : isNordic
              ? 'text-[0.84em] border-b border-[#EAE7DF]'
              : template.engine === 'tech-systems'
                ? 'text-[0.84em] font-mono-tabular border-b border-dashed'
                : 'text-[0.86em] border-b'
        }`}
        style={
          isLatex || isHarvard
            ? undefined
            : { color: accent, borderColor: isNordic ? '#EAE7DF' : `${accent}38` }
        }
      >
        {title}
      </h2>
    );
  };

  // Render an atomic unit wrapped with its section heading (or Europass/Swiss left label)
  const renderFlowUnit = (
    unit: AtomicUnit,
    showHeading: boolean,
    isContinued: boolean,
    measureAttr?: string
  ) => {
    const isEuropass = template.engine === 'europass';
    const isSwiss = template.engine === 'swiss-grid';

    if (isEuropass) {
      return (
        <div
          key={unit.id}
          data-measure-unit={measureAttr}
          className="grid grid-cols-[165px_1fr] gap-6 items-start"
        >
          <div
            className="text-[0.85em] font-bold uppercase tracking-[0.06em] pt-0.5 text-right pr-3 border-r-2 min-h-[20px]"
            style={{ color: accent, borderColor: `${accent}33` }}
          >
            {showHeading ? `${sectionTitle(unit.sectionKey)}${isContinued ? ' (Cont.)' : ''}` : ''}
          </div>
          <div>{renderSingleItem(unit)}</div>
        </div>
      );
    }

    if (isSwiss) {
      return (
        <div
          key={unit.id}
          data-measure-unit={measureAttr}
          className="grid grid-cols-[168px_1fr] gap-7 items-start"
        >
          <div
            className="text-[0.84em] font-semibold uppercase tracking-[0.09em] pt-0.5"
            style={{ color: accent }}
          >
            {showHeading ? `${sectionTitle(unit.sectionKey)}${isContinued ? ' (Cont.)' : ''}` : ''}
          </div>
          <div>{renderSingleItem(unit)}</div>
        </div>
      );
    }

    return (
      <div key={unit.id} data-measure-unit={measureAttr}>
        {showHeading && renderSectionHeading(unit.sectionKey, isContinued)}
        {renderSingleItem(unit)}
      </div>
    );
  };

  // Render a list of units on a page with proper inter-section vs intra-section spacing
  const renderUnitList = (units: AtomicUnit[], isMeasurePass = false) => {
    return (
      <div>
        {units.map((unit, idx) => {
          const prev = idx > 0 ? units[idx - 1] : null;
          const isNewSectionOnPage = !prev || prev.sectionKey !== unit.sectionKey;
          const isContinued = isNewSectionOnPage && !unit.isSectionStart;
          const marginTop = idx === 0 ? 0 : isNewSectionOnPage ? sectionGap : unitGap;
          return (
            <div key={unit.id} style={{ marginTop: `${marginTop}px` }}>
              {renderFlowUnit(
                unit,
                isNewSectionOnPage,
                isContinued,
                isMeasurePass ? unit.id : undefined
              )}
            </div>
          );
        })}
      </div>
    );
  };

  // Render Page 1 Header per template style
  const renderDocumentHeader = (measureAttr?: boolean) => {
    const isCentered = template.headerAlign === 'center';
    const isLegal = template.engine === 'legal';
    const isLatex = template.engine === 'latex';
    const isFederal = template.engine === 'federal';

    if (template.engine === 'europass') {
      return (
        <div
          data-measure-header={measureAttr ? 'true' : undefined}
          className="flex items-start justify-between pb-4 border-b-2"
          style={{ borderColor: accent }}
        >
          <div>
            <div
              className="text-[0.82em] font-semibold tracking-[0.14em] uppercase"
              style={{ color: accent }}
            >
              Europass Curriculum Vitae
            </div>
            <h1 className="text-[2.1em] font-bold tracking-tight text-[#141311] mt-1 leading-tight">
              {cv.personal.fullName}
            </h1>
            {cv.personal.headline && (
              <div className="text-[1.04em] font-medium text-[#4A4740] mt-1">
                {cv.personal.headline}
              </div>
            )}
          </div>
          <div className="text-right text-[0.84em] text-[#4E4A43] space-y-0.5 max-w-[265px]">
            {cv.personal.location && <div>{cv.personal.location}</div>}
            {cv.personal.email && <div>{cv.personal.email}</div>}
            {cv.personal.phone && <div>{cv.personal.phone}</div>}
            {cv.personal.nationality && <div>Nationality: {cv.personal.nationality}</div>}
            {cv.personal.workAuthorization && <div>Work Auth: {cv.personal.workAuthorization}</div>}
          </div>
        </div>
      );
    }

    if (template.engine === 'swiss-grid') {
      return (
        <div
          data-measure-header={measureAttr ? 'true' : undefined}
          className="grid grid-cols-[168px_1fr] gap-7 pb-5 border-b border-[#DEDAD0]"
        >
          <div className="text-[0.83em] text-[#66625B] space-y-1 pt-0.5">
            {cv.personal.location && <div>{cv.personal.location}</div>}
            {cv.personal.email && <div className="break-all">{cv.personal.email}</div>}
            {cv.personal.phone && <div>{cv.personal.phone}</div>}
            {cv.personal.website && <div>{cv.personal.website}</div>}
            {cv.personal.github && <div>{cv.personal.github}</div>}
          </div>
          <div>
            <h1 className="text-[2.15em] font-bold tracking-tight text-[#141311] leading-none">
              {cv.personal.fullName}
            </h1>
            {cv.personal.headline && (
              <div className="mt-2 text-[1.04em] font-medium" style={{ color: accent }}>
                {cv.personal.headline}
              </div>
            )}
          </div>
        </div>
      );
    }

    if (template.engine === 'banner-executive' || template.engine === 'dark-header-split') {
      return (
        <header
          data-measure-header={measureAttr ? 'true' : undefined}
          className="px-10 py-7 text-white"
          style={{ backgroundColor: accent }}
        >
          <h1 className="text-[2.15em] font-bold tracking-tight leading-tight">
            {cv.personal.fullName}
          </h1>
          {cv.personal.headline && (
            <div className="mt-1 text-[1.04em] text-white/85">{cv.personal.headline}</div>
          )}
          <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[0.85em] text-white/80">
            {contactParts.map((c, idx) => (
              <span key={idx}>{c}</span>
            ))}
          </div>
        </header>
      );
    }

    if (template.engine === 'two-col-left' || template.engine === 'two-col-right') {
      return (
        <header
          data-measure-header={measureAttr ? 'true' : undefined}
          className="pb-4 border-b border-[#E5E2DA]"
        >
          <h1 className="text-[2.05em] font-bold tracking-tight text-[#141311] leading-tight">
            {cv.personal.fullName}
          </h1>
          {cv.personal.headline && (
            <div className="mt-1 text-[1.02em] font-medium" style={{ color: accent }}>
              {cv.personal.headline}
            </div>
          )}
        </header>
      );
    }

    return (
      <header
        data-measure-header={measureAttr ? 'true' : undefined}
        className={`pb-3.5 ${isCentered ? 'text-center' : 'text-left'} ${
          isLegal
            ? 'border-b-4 border-double border-[#232323]'
            : isLatex || template.engine === 'harvard'
              ? 'border-b border-[#22201D]'
              : 'border-b border-[#E4E0D8]'
        }`}
      >
        <h1
          className={`font-bold tracking-tight text-[#141311] leading-tight ${
            template.engine === 'creative-grid'
              ? 'text-[2.4em]'
              : isLatex
                ? 'text-[1.9em] uppercase tracking-[0.04em]'
                : 'text-[2.1em]'
          }`}
        >
          {cv.personal.fullName}
        </h1>
        {cv.personal.headline && (
          <div
            className="mt-1 text-[1.02em] font-medium"
            style={{ color: template.engine === 'ats-linear' || isLatex ? '#3A3731' : accent }}
          >
            {cv.personal.headline}
          </div>
        )}
        <div
          className={`mt-2 flex flex-wrap gap-x-2.5 gap-y-0.5 text-[0.85em] text-[#57534C] ${
            isCentered ? 'justify-center' : 'justify-start'
          }`}
        >
          {contactParts.map((item, idx) => (
            <React.Fragment key={idx}>
              {idx > 0 && <span aria-hidden="true">·</span>}
              <span>{item}</span>
            </React.Fragment>
          ))}
        </div>
        {isFederal && (cv.personal.nationality || cv.personal.workAuthorization) && (
          <div className="mt-2 text-[0.83em] text-[#4A4740] font-mono-tabular">
            {[
              cv.personal.nationality ? `Citizenship: ${cv.personal.nationality}` : '',
              cv.personal.workAuthorization
                ? `Work Authorization: ${cv.personal.workAuthorization}`
                : '',
            ]
              .filter(Boolean)
              .join('  |  ')}
          </div>
        )}
      </header>
    );
  };

  // Sidebar renderer for two-column templates
  const renderSidebarColumn = (isPageOne: boolean, isRightRail: boolean, darkSplit = false) => (
    <aside
      className={darkSplit ? 'border-l border-[#E6E2D8] pl-6 space-y-5' : 'p-7 space-y-5'}
      style={
        darkSplit
          ? undefined
          : {
              backgroundColor: '#F6F5F0',
              borderRight: !isRightRail ? '1px solid #E6E2D8' : undefined,
              borderLeft: isRightRail ? '1px solid #E6E2D8' : undefined,
            }
      }
    >
      {isPageOne ? (
        <>
          {!darkSplit && (
            <div>
              <h2
                className="text-[0.82em] font-bold uppercase tracking-[0.1em] mb-2"
                style={{ color: accent }}
              >
                Contact
              </h2>
              <div className="space-y-1 text-[0.87em] text-[#403D37] break-words">
                {contactParts.map((c, idx) => (
                  <div key={idx}>{c}</div>
                ))}
              </div>
            </div>
          )}

          {sidebarSections.map((key) => (
            <div key={key}>
              <h2
                className="text-[0.82em] font-bold uppercase tracking-[0.1em] pb-1 mb-2 border-b border-[#DFDBD2]"
                style={{ color: accent }}
              >
                {sectionTitle(key)}
              </h2>
              {renderSingleItem(
                { id: `side-${key}`, sectionKey: key, isSectionStart: true, itemIndex: -1 },
                true
              )}
            </div>
          ))}
        </>
      ) : (
        <div className="text-[0.82em] text-[#7A756C] space-y-1">
          <div className="font-semibold text-[#262420]">{cv.personal.fullName}</div>
          {cv.personal.email && <div className="break-all">{cv.personal.email}</div>}
          {cv.personal.phone && <div>{cv.personal.phone}</div>}
        </div>
      )}
    </aside>
  );

  // Render a single physical page frame (used for Page 1, Page 2, ..., or Single Page)
  const renderPageShell = (
    pageUnits: AtomicUnit[],
    pageIndex: number,
    totalPages: number,
    isSingleMode: boolean
  ) => {
    const isPageOne = pageIndex === 0;
    const isBanner = template.engine === 'banner-executive';
    const isDarkSplit = template.engine === 'dark-header-split';
    const isTwoColLeft = template.engine === 'two-col-left';
    const isTwoColRight = template.engine === 'two-col-right';

    const baseFontSize = `${(isCompact ? 11.7 : 12.5) * scaleMultiplier}px`;

    const sheetContent =
      isTwoColLeft || isTwoColRight ? (
        <div
          className={`grid h-full ${
            isTwoColLeft ? 'grid-cols-[242px_1fr]' : 'grid-cols-[1fr_242px]'
          }`}
        >
          {isTwoColLeft && renderSidebarColumn(isPageOne, false)}
          <div style={{ padding: `${padY}px 32px` }}>
            {isPageOne && <div style={{ marginBottom: `${sectionGap}px` }}>{renderDocumentHeader()}</div>}
            {renderUnitList(pageUnits)}
          </div>
          {isTwoColRight && renderSidebarColumn(isPageOne, true)}
        </div>
      ) : isDarkSplit ? (
        <div>
          {isPageOne && renderDocumentHeader()}
          <div className="grid grid-cols-[1fr_238px] gap-8 px-10" style={{ paddingTop: `${padY}px`, paddingBottom: `${padY}px` }}>
            <div>{renderUnitList(pageUnits)}</div>
            {renderSidebarColumn(isPageOne, true, true)}
          </div>
        </div>
      ) : isBanner ? (
        <div>
          {isPageOne && renderDocumentHeader()}
          <div style={{ padding: `${padY}px ${padX}px` }}>
            {renderUnitList(pageUnits)}
          </div>
        </div>
      ) : (
        <div style={{ padding: `${padY}px ${padX}px` }}>
          {isPageOne && <div style={{ marginBottom: `${sectionGap}px` }}>{renderDocumentHeader()}</div>}
          {renderUnitList(pageUnits)}
        </div>
      );

    // Single-page auto-fit scaling wrapper
    const wrappedInner =
      isSingleMode && !thumbnail ? (
        <div
          ref={singleContentRef}
          style={
            autoFitScale < 1
              ? {
                  transform: `scale(${autoFitScale})`,
                  transformOrigin: 'top left',
                  width: `${(100 / autoFitScale).toFixed(3)}%`,
                }
              : undefined
          }
        >
          {sheetContent}
        </div>
      ) : (
        sheetContent
      );

    return (
      <div
        key={`page-${pageIndex}`}
        className={`cv-print-page bg-white text-[#22201D] relative ${fontClass} ${
          !forPrint && !thumbnail ? 'shadow-lg' : ''
        }`}
        style={{
          width: forPrint ? '100%' : `${pageWidthPx}px`,
          height: isSingleMode
            ? `${pageHeightPx}px`
            : thumbnail
              ? `${pageHeightPx}px`
              : forPrint
                ? `${pageHeightPx}px`
                : `${pageHeightPx}px`,
          overflow: isSingleMode || thumbnail ? 'hidden' : 'visible',
          fontSize: baseFontSize,
        }}
      >
        {wrappedInner}

        {/* Quiet page footer indicator on multi-page preview/print */}
        {!thumbnail && totalPages > 1 && (
          <div className="absolute bottom-3 right-8 text-[10px] font-mono-tabular text-[#9A958B] select-none">
            Page {pageIndex + 1} / {totalPages}
          </div>
        )}
      </div>
    );
  };

  // Thumbnail fast-path for 22-Template Gallery
  if (thumbnail) {
    return renderPageShell(allUnits, 0, 1, false);
  }

  // Single-page mode
  if (pageMode === 'single') {
    return renderPageShell(allUnits, 0, 1, true);
  }

  // Multi-page mode: Hidden exact-width measurement pass + Smart Paginated Sheets
  const measureWidth =
    template.engine === 'two-col-left' || template.engine === 'two-col-right'
      ? pageWidthPx - 242 - 64
      : template.engine === 'dark-header-split'
        ? pageWidthPx - 238 - 80 - 32
        : pageWidthPx - padX * 2;

  return (
    <div className="relative">
      {/* Offscreen exact-geometry measurement pass for Smart Anti-Cut Pagination */}
      <div
        ref={measureRef}
        aria-hidden="true"
        className={`pointer-events-none select-none opacity-0 absolute top-0 left-0 -z-10 ${fontClass}`}
        style={{
          width: `${pageWidthPx}px`,
          fontSize: `${(isCompact ? 11.7 : 12.5) * scaleMultiplier}px`,
          visibility: 'hidden',
        }}
      >
        <div style={{ padding: `0 ${padX}px` }}>{renderDocumentHeader(true)}</div>
        <div style={{ width: `${measureWidth}px` }}>{renderUnitList(allUnits, true)}</div>
      </div>

      {/* Rendered Physical Pages */}
      <div className={forPrint ? '' : 'space-y-6'}>
        {pages.map((page, idx) => renderPageShell(page.units, idx, pages.length, false))}
      </div>
    </div>
  );
};
