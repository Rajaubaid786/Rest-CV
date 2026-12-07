import React from 'react';
import { CVData, PaperSize, SECTION_LABELS, SectionKey } from '../types/cv';
import { getTemplateById, TemplateConfig } from './registry';

interface CVPreviewRendererProps {
  cv: CVData;
  templateId: string;
  paperSize: PaperSize;
  accentColor?: string;
  fontScale?: 'compact' | 'standard' | 'relaxed';
  forPrint?: boolean;
}

function getVisibleOrder(cv: CVData, template: TemplateConfig): SectionKey[] {
  const hidden = new Set(cv.hiddenSections || []);
  const visible = cv.sectionOrder.filter((k) => !hidden.has(k));

  // For Graduate template, if education isn't already near the top and user hasn't hidden it, keep user's exact drag-and-drop order!
  // Respecting drag-and-drop sectionOrder strictly ensures live WYSIWYG editing always matches the preview.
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

export const CVPreviewRenderer: React.FC<CVPreviewRendererProps> = ({
  cv,
  templateId,
  paperSize,
  accentColor,
  fontScale = 'standard',
  forPrint = false,
}) => {
  const template = getTemplateById(templateId);
  const accent = accentColor || template.accentDefault;
  const visibleSections = getVisibleOrder(cv, template).filter((k) => hasContent(cv, k));

  const scaleMultiplier =
    fontScale === 'compact' || template.engine === 'compact-dense' || template.engine === 'latex'
      ? 0.91
      : fontScale === 'relaxed'
        ? 1.07
        : 1;

  const fontClass =
    template.fontFamily === 'serif'
      ? 'font-cv-serif'
      : template.fontFamily === 'mono-accent'
        ? 'font-body'
        : 'font-body';

  const pageWidthPx = paperSize === 'a4' ? 794 : 816;
  const minHeightPx = paperSize === 'a4' ? 1123 : 1056;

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

  // Shared section body renderer with layout-aware adaptations
  const renderSectionContent = (key: SectionKey, compactSidebar = false) => {
    const isTimeline = template.engine === 'timeline';
    const isCreativeProjects = template.engine === 'creative-grid' && key === 'projects';
    const isTechMono = template.engine === 'tech-systems';
    const isEuropass = template.engine === 'europass';

    switch (key) {
      case 'summary':
        return <p className="leading-[1.55] text-[#2A2825]">{cv.summary}</p>;

      case 'experience':
        return (
          <div className={isTimeline ? 'space-y-4 border-l border-[#D8D4CA] pl-4 ml-1.5' : 'space-y-3.5'}>
            {cv.experience.map((exp) => (
              <div key={exp.id} className="cv-print-break-avoid relative">
                {isTimeline && (
                  <span
                    className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white"
                    style={{ backgroundColor: accent }}
                  />
                )}
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                  <div>
                    <span className="font-semibold text-[#181715]">{exp.role}</span>
                    {exp.company && (
                      <span className="text-[#4A4740]">
                        {template.engine === 'latex' ? `, ` : ' · '}
                        <span className={template.engine === 'harvard' || template.engine === 'latex' ? 'italic' : 'font-medium'}>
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
                  <ul className="mt-1.5 space-y-1 list-disc pl-4 text-[#2C2A26] leading-[1.48]">
                    {exp.bullets.filter(Boolean).map((b, idx) => (
                      <li key={idx}>{b}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        );

      case 'projects':
        return (
          <div className={isCreativeProjects ? 'grid grid-cols-2 gap-3.5' : 'space-y-3'}>
            {cv.projects.map((proj) => (
              <div
                key={proj.id}
                className={`cv-print-break-avoid ${
                  isCreativeProjects
                    ? 'border border-[#E4E0D8] p-3 rounded-sm bg-[#FAF9F6]'
                    : ''
                }`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                  <div className="flex flex-wrap items-baseline gap-x-1.5">
                    <span className="font-semibold text-[#181715]">{proj.name}</span>
                    {proj.role && <span className="text-[0.88em] text-[#5B5750]">· {proj.role}</span>}
                    {proj.featured && (
                      <span
                        className="text-[0.76em] font-medium"
                        style={{ color: accent }}
                      >
                        · Highlighted
                      </span>
                    )}
                  </div>
                  <div className="text-[0.84em] text-[#66625B] font-mono-tabular">
                    {proj.date}
                  </div>
                </div>
                {proj.link && (
                  <div className="text-[0.82em] mt-0.5" style={{ color: accent }}>
                    {proj.link}
                  </div>
                )}
                {proj.description && (
                  <p className="mt-1 text-[#2E2C28] leading-[1.45]">{proj.description}</p>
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
                  <ul className="mt-1 space-y-0.5 list-disc pl-4 text-[#2C2A26] leading-[1.45]">
                    {proj.highlights.filter(Boolean).map((hl, idx) => (
                      <li key={idx}>{hl}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        );

      case 'skills':
        if (compactSidebar) {
          return (
            <div className="space-y-2.5">
              {cv.skills.map((group) => (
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
            {cv.skills.map((group) => (
              <div key={group.id} className="leading-[1.45] cv-print-break-avoid">
                <span className="font-semibold text-[#181715]">{group.category}: </span>
                <span className={`text-[#33302B] ${isTechMono ? 'font-mono-tabular text-[0.92em]' : ''}`}>
                  {group.items.join(', ')}
                </span>
              </div>
            ))}
          </div>
        );

      case 'education':
        return (
          <div className="space-y-2.5">
            {cv.education.map((edu) => (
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

      case 'certifications':
        return (
          <div className="space-y-1.5">
            {cv.certifications.map((cert) => (
              <div key={cert.id} className="flex flex-wrap items-baseline justify-between gap-x-2 cv-print-break-avoid">
                <div>
                  <span className="font-medium text-[#181715]">{cert.name}</span>
                  {cert.issuer && <span className="text-[#5A564F]"> — {cert.issuer}</span>}
                  {cert.credentialId && (
                    <span className="text-[0.84em] text-[#78746C] font-mono-tabular"> ({cert.credentialId})</span>
                  )}
                </div>
                {cert.date && <span className="text-[0.84em] text-[#66625B] font-mono-tabular">{cert.date}</span>}
              </div>
            ))}
          </div>
        );

      case 'languages':
        if (isEuropass) {
          return (
            <table className="w-full text-left border-collapse text-[0.9em]">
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
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[#2E2C28]">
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

      case 'publications':
        return (
          <div className="space-y-2">
            {cv.publications.map((pub) => (
              <div key={pub.id} className="cv-print-break-avoid">
                <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                  <span className="font-semibold text-[#181715]">{pub.title}</span>
                  <span className="text-[0.84em] text-[#66625B] font-mono-tabular">{pub.date}</span>
                </div>
                {pub.venue && <div className="text-[0.88em] italic text-[#4E4A43]">{pub.venue}</div>}
                {pub.summary && <p className="text-[0.88em] text-[#4A4740] mt-0.5">{pub.summary}</p>}
              </div>
            ))}
          </div>
        );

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

      case 'custom':
        return (
          <div className="space-y-2.5">
            {cv.customItems.map((item) => (
              <div key={item.id} className="cv-print-break-avoid">
                <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                  <div>
                    <span className="font-semibold text-[#181715]">{item.title}</span>
                    {item.subtitle && <span className="text-[#55524B]"> · {item.subtitle}</span>}
                  </div>
                  {item.date && <span className="text-[0.84em] text-[#66625B] font-mono-tabular">{item.date}</span>}
                </div>
                {item.bullets.filter(Boolean).length > 0 && (
                  <ul className="mt-1 space-y-0.5 list-disc pl-4 text-[#2C2A26]">
                    {item.bullets.filter(Boolean).map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        );
    }
  };

  // Layout 1: EUROPASS STANDARD
  if (template.engine === 'europass') {
    return (
      <div
        className={`bg-white text-[#22201D] ${fontClass}`}
        style={{
          width: forPrint ? '100%' : `${pageWidthPx}px`,
          minHeight: forPrint ? 'auto' : `${minHeightPx}px`,
          padding: '40px 44px',
          fontSize: `${12.5 * scaleMultiplier}px`,
        }}
      >
        <div
          className="flex items-start justify-between pb-4 mb-5 border-b-2"
          style={{ borderColor: accent }}
        >
          <div>
            <div className="text-[0.82em] font-semibold tracking-[0.14em] uppercase" style={{ color: accent }}>
              Europass Curriculum Vitae
            </div>
            <h1 className="text-[2.1em] font-bold tracking-tight text-[#141311] mt-1 leading-tight">
              {cv.personal.fullName}
            </h1>
            {cv.personal.headline && (
              <div className="text-[1.06em] font-medium text-[#4A4740] mt-1">{cv.personal.headline}</div>
            )}
          </div>
          <div className="text-right text-[0.85em] text-[#4E4A43] space-y-0.5 max-w-[270px]">
            {cv.personal.location && <div>{cv.personal.location}</div>}
            {cv.personal.email && <div>{cv.personal.email}</div>}
            {cv.personal.phone && <div>{cv.personal.phone}</div>}
            {cv.personal.nationality && <div>Nationality: {cv.personal.nationality}</div>}
            {cv.personal.workAuthorization && <div>Work Auth: {cv.personal.workAuthorization}</div>}
          </div>
        </div>

        <div className="space-y-5">
          {visibleSections.map((key) => (
            <div key={key} className="grid grid-cols-[165px_1fr] gap-6 items-start">
              <div
                className="text-[0.86em] font-bold uppercase tracking-[0.06em] pt-0.5 text-right pr-3 border-r-2"
                style={{ color: accent, borderColor: `${accent}33` }}
              >
                {sectionTitle(key)}
              </div>
              <div>{renderSectionContent(key)}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Layout 2: SWISS MINIMAL GRID
  if (template.engine === 'swiss-grid') {
    return (
      <div
        className={`bg-white text-[#22201D] ${fontClass}`}
        style={{
          width: forPrint ? '100%' : `${pageWidthPx}px`,
          minHeight: forPrint ? 'auto' : `${minHeightPx}px`,
          padding: '44px 48px',
          fontSize: `${12.5 * scaleMultiplier}px`,
        }}
      >
        <div className="grid grid-cols-[170px_1fr] gap-8 pb-6 mb-6 border-b border-[#DEDAD0]">
          <div className="text-[0.84em] text-[#66625B] space-y-1 pt-1">
            {cv.personal.location && <div>{cv.personal.location}</div>}
            {cv.personal.email && <div className="break-all">{cv.personal.email}</div>}
            {cv.personal.phone && <div>{cv.personal.phone}</div>}
            {cv.personal.website && <div>{cv.personal.website}</div>}
            {cv.personal.github && <div>{cv.personal.github}</div>}
          </div>
          <div>
            <h1 className="text-[2.2em] font-bold tracking-tight text-[#141311] leading-none">
              {cv.personal.fullName}
            </h1>
            {cv.personal.headline && (
              <div className="mt-2 text-[1.05em] font-medium" style={{ color: accent }}>
                {cv.personal.headline}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          {visibleSections.map((key) => (
            <div key={key} className="grid grid-cols-[170px_1fr] gap-8 items-start">
              <h2
                className="text-[0.84em] font-semibold uppercase tracking-[0.09em] pt-0.5"
                style={{ color: accent }}
              >
                {sectionTitle(key)}
              </h2>
              <div>{renderSectionContent(key)}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Layout 3: TWO-COLUMN LEFT SIDEBAR or RIGHT RAIL
  if (template.engine === 'two-col-left' || template.engine === 'two-col-right') {
    const sidebarKeys = new Set<SectionKey>(['skills', 'education', 'languages', 'certifications']);
    const sidebarSections = visibleSections.filter((k) => sidebarKeys.has(k));
    const mainSections = visibleSections.filter((k) => !sidebarKeys.has(k));
    const isLeft = template.engine === 'two-col-left';

    const sidebarNode = (
      <aside
        className="p-7 space-y-5"
        style={{ backgroundColor: '#F6F5F0', borderRight: isLeft ? '1px solid #E6E2D8' : undefined, borderLeft: !isLeft ? '1px solid #E6E2D8' : undefined }}
      >
        <div>
          <h2 className="text-[0.82em] font-bold uppercase tracking-[0.1em] mb-2" style={{ color: accent }}>
            Contact
          </h2>
          <div className="space-y-1 text-[0.88em] text-[#403D37] break-words">
            {contactParts.map((c, idx) => (
              <div key={idx}>{c}</div>
            ))}
          </div>
        </div>

        {sidebarSections.map((key) => (
          <div key={key}>
            <h2
              className="text-[0.82em] font-bold uppercase tracking-[0.1em] pb-1 mb-2 border-b border-[#DFDBD2]"
              style={{ color: accent }}
            >
              {sectionTitle(key)}
            </h2>
            {renderSectionContent(key, true)}
          </div>
        ))}
      </aside>
    );

    const mainNode = (
      <main className="p-8 space-y-5">
        <header className="pb-4 border-b border-[#E5E2DA]">
          <h1 className="text-[2.1em] font-bold tracking-tight text-[#141311] leading-tight">
            {cv.personal.fullName}
          </h1>
          {cv.personal.headline && (
            <div className="mt-1 text-[1.04em] font-medium" style={{ color: accent }}>
              {cv.personal.headline}
            </div>
          )}
        </header>

        {mainSections.map((key) => (
          <section key={key}>
            <h2
              className="text-[0.86em] font-bold uppercase tracking-[0.1em] pb-1 mb-2.5 border-b"
              style={{ color: accent, borderColor: `${accent}30` }}
            >
              {sectionTitle(key)}
            </h2>
            {renderSectionContent(key)}
          </section>
        ))}
      </main>
    );

    return (
      <div
        className={`bg-white text-[#22201D] grid ${
          isLeft ? 'grid-cols-[245px_1fr]' : 'grid-cols-[1fr_245px]'
        } ${fontClass}`}
        style={{
          width: forPrint ? '100%' : `${pageWidthPx}px`,
          minHeight: forPrint ? 'auto' : `${minHeightPx}px`,
          fontSize: `${12.3 * scaleMultiplier}px`,
        }}
      >
        {isLeft ? (
          <>
            {sidebarNode}
            {mainNode}
          </>
        ) : (
          <>
            {mainNode}
            {sidebarNode}
          </>
        )}
      </div>
    );
  }

  // Layout 4: EXECUTIVE BANNER / DARK HEADER SPLIT
  if (template.engine === 'banner-executive' || template.engine === 'dark-header-split') {
    const isSplit = template.engine === 'dark-header-split';
    const sidebarKeys = new Set<SectionKey>(['skills', 'education', 'languages', 'certifications']);
    const sidebarSections = visibleSections.filter((k) => sidebarKeys.has(k));
    const mainSections = visibleSections.filter((k) => !sidebarKeys.has(k));

    return (
      <div
        className={`bg-white text-[#22201D] ${fontClass}`}
        style={{
          width: forPrint ? '100%' : `${pageWidthPx}px`,
          minHeight: forPrint ? 'auto' : `${minHeightPx}px`,
          fontSize: `${12.4 * scaleMultiplier}px`,
        }}
      >
        <header className="px-10 py-8 text-white" style={{ backgroundColor: accent }}>
          <h1 className="text-[2.2em] font-bold tracking-tight leading-tight">
            {cv.personal.fullName}
          </h1>
          {cv.personal.headline && (
            <div className="mt-1 text-[1.05em] text-white/85">{cv.personal.headline}</div>
          )}
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[0.86em] text-white/80">
            {contactParts.map((c, idx) => (
              <span key={idx}>{c}</span>
            ))}
          </div>
        </header>

        {isSplit ? (
          <div className="grid grid-cols-[1fr_240px] gap-8 px-10 py-8">
            <div className="space-y-5">
              {mainSections.map((key) => (
                <section key={key}>
                  <h2
                    className="text-[0.86em] font-bold uppercase tracking-[0.1em] pb-1 mb-2.5 border-b"
                    style={{ color: accent, borderColor: `${accent}35` }}
                  >
                    {sectionTitle(key)}
                  </h2>
                  {renderSectionContent(key)}
                </section>
              ))}
            </div>
            <div className="space-y-5 border-l border-[#E6E2D8] pl-6">
              {sidebarSections.map((key) => (
                <section key={key}>
                  <h2
                    className="text-[0.82em] font-bold uppercase tracking-[0.1em] pb-1 mb-2 border-b border-[#E6E2D8]"
                    style={{ color: accent }}
                  >
                    {sectionTitle(key)}
                  </h2>
                  {renderSectionContent(key, true)}
                </section>
              ))}
            </div>
          </div>
        ) : (
          <div className="px-10 py-8 space-y-5">
            {visibleSections.map((key) => (
              <section key={key}>
                <h2
                  className="text-[0.88em] font-bold uppercase tracking-[0.1em] pb-1 mb-2.5 border-b"
                  style={{ color: accent, borderColor: `${accent}35` }}
                >
                  {sectionTitle(key)}
                </h2>
                {renderSectionContent(key)}
              </section>
            ))}
          </div>
        )}
      </div>
    );
  }

  // Layout 5: SINGLE-COLUMN VARIANTS (Harvard, LaTeX, Academic, Editorial, Nordic, ATS, Compact, Consulting, Tech, Startup, Creative, Medical, Legal, Federal, Graduate, Timeline)
  const isCentered = template.headerAlign === 'center';
  const isLegal = template.engine === 'legal';
  const isLatex = template.engine === 'latex';
  const isCompact = template.engine === 'compact-dense';
  const isNordic = template.engine === 'nordic';
  const isFederal = template.engine === 'federal';

  return (
    <div
      className={`bg-white text-[#22201D] ${fontClass}`}
      style={{
        width: forPrint ? '100%' : `${pageWidthPx}px`,
        minHeight: forPrint ? 'auto' : `${minHeightPx}px`,
        padding: isCompact || isLatex ? '32px 38px' : isNordic ? '48px 52px' : '40px 46px',
        fontSize: `${(isCompact || isLatex ? 11.7 : 12.6) * scaleMultiplier}px`,
      }}
    >
      <header
        className={`pb-4 mb-5 ${isCentered ? 'text-center' : 'text-left'} ${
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
              ? 'text-[2.5em]'
              : isLatex
                ? 'text-[1.95em] uppercase tracking-[0.04em]'
                : 'text-[2.15em]'
          }`}
        >
          {cv.personal.fullName}
        </h1>
        {cv.personal.headline && (
          <div
            className="mt-1 text-[1.04em] font-medium"
            style={{ color: template.engine === 'ats-linear' || isLatex ? '#3A3731' : accent }}
          >
            {cv.personal.headline}
          </div>
        )}
        <div
          className={`mt-2 flex flex-wrap gap-x-2.5 gap-y-0.5 text-[0.86em] text-[#57534C] ${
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
          <div className="mt-2 text-[0.84em] text-[#4A4740] font-mono-tabular">
            {[
              cv.personal.nationality ? `Citizenship: ${cv.personal.nationality}` : '',
              cv.personal.workAuthorization ? `Work Authorization: ${cv.personal.workAuthorization}` : '',
            ]
              .filter(Boolean)
              .join('  |  ')}
          </div>
        )}
      </header>

      <div className={isCompact || isLatex ? 'space-y-3.5' : 'space-y-5'}>
        {visibleSections.map((key) => (
          <section key={key}>
            <h2
              className={`font-bold tracking-[0.09em] uppercase pb-1 mb-2.5 ${
                isLatex || template.engine === 'harvard'
                  ? 'text-[0.92em] border-b border-[#22201D] text-[#141311]'
                  : isNordic
                    ? 'text-[0.84em] border-b border-[#EAE7DF]'
                    : template.engine === 'tech-systems'
                      ? 'text-[0.84em] font-mono-tabular border-b border-dashed'
                      : 'text-[0.86em] border-b'
              }`}
              style={
                isLatex || template.engine === 'harvard'
                  ? undefined
                  : { color: accent, borderColor: isNordic ? '#EAE7DF' : `${accent}38` }
              }
            >
              {sectionTitle(key)}
            </h2>
            {renderSectionContent(key)}
          </section>
        ))}
      </div>
    </div>
  );
};
