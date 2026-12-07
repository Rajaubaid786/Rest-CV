import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from 'docx';
import { CoverLetterData, CVData, PaperSize, SECTION_LABELS, SectionKey } from '../types/cv';

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function slugify(str: string): string {
  return (
    str
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'rest-cv'
  );
}

function getVisibleSections(cv: CVData): SectionKey[] {
  const hidden = new Set(cv.hiddenSections || []);
  return cv.sectionOrder.filter((key) => !hidden.has(key));
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export async function exportCVToDocx(cv: CVData, baseFileName: string, accentHex = '#1F513F'): Promise<void> {
  const cleanAccent = accentHex.replace('#', '') || '1F513F';
  const contactItems = [
    cv.personal.location,
    cv.personal.email,
    cv.personal.phone,
    cv.personal.website,
    cv.personal.linkedin,
    cv.personal.github,
  ].filter(Boolean);

  const children: Paragraph[] = [
    new Paragraph({
      alignment: AlignmentType.LEFT,
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: cv.personal.fullName || 'Candidate Name',
          bold: true,
          size: 36,
          color: '1A1916',
        }),
      ],
    }),
  ];

  if (cv.personal.headline) {
    children.push(
      new Paragraph({
        spacing: { after: 80 },
        children: [
          new TextRun({
            text: cv.personal.headline,
            size: 22,
            color: cleanAccent,
            bold: true,
          }),
        ],
      })
    );
  }

  if (contactItems.length > 0) {
    children.push(
      new Paragraph({
        spacing: { after: 200 },
        children: [
          new TextRun({
            text: contactItems.join('  |  '),
            size: 18,
            color: '5A5750',
          }),
        ],
      })
    );
  }

  const addSectionHeading = (title: string) => {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 220, after: 100 },
        border: {
          bottom: { style: BorderStyle.SINGLE, size: 6, color: cleanAccent },
        },
        children: [
          new TextRun({
            text: title.toUpperCase(),
            bold: true,
            size: 21,
            color: cleanAccent,
          }),
        ],
      })
    );
  };

  for (const key of getVisibleSections(cv)) {
    if (key === 'summary' && cv.summary.trim()) {
      addSectionHeading(SECTION_LABELS.summary);
      children.push(
        new Paragraph({
          spacing: { after: 120 },
          children: [new TextRun({ text: cv.summary.trim(), size: 20, color: '262420' })],
        })
      );
    }

    if (key === 'experience' && cv.experience.length > 0) {
      addSectionHeading(SECTION_LABELS.experience);
      for (const exp of cv.experience) {
        children.push(
          new Paragraph({
            spacing: { before: 100, after: 40 },
            children: [
              new TextRun({ text: exp.role, bold: true, size: 21, color: '1A1916' }),
              new TextRun({ text: `  —  ${exp.company}`, bold: true, size: 20, color: '4A4740' }),
              new TextRun({
                text: `   (${[exp.location, [exp.startDate, exp.current ? 'Present' : exp.endDate].filter(Boolean).join(' – ')].filter(Boolean).join(' · ')})`,
                size: 18,
                color: '6E6A63',
              }),
            ],
          })
        );
        for (const bullet of exp.bullets.filter(Boolean)) {
          children.push(
            new Paragraph({
              bullet: { level: 0 },
              spacing: { after: 45 },
              children: [new TextRun({ text: bullet, size: 19, color: '262420' })],
            })
          );
        }
      }
    }

    if (key === 'projects' && cv.projects.length > 0) {
      addSectionHeading(SECTION_LABELS.projects);
      for (const proj of cv.projects) {
        children.push(
          new Paragraph({
            spacing: { before: 100, after: 40 },
            children: [
              new TextRun({ text: proj.name, bold: true, size: 21, color: '1A1916' }),
              ...(proj.role ? [new TextRun({ text: ` · ${proj.role}`, size: 19, color: '4A4740' })] : []),
              ...(proj.date ? [new TextRun({ text: `  (${proj.date})`, size: 18, color: '6E6A63' })] : []),
              ...(proj.link ? [new TextRun({ text: `  —  ${proj.link}`, size: 18, color: cleanAccent })] : []),
            ],
          })
        );
        if (proj.description) {
          children.push(
            new Paragraph({
              spacing: { after: 40 },
              children: [new TextRun({ text: proj.description, size: 19, color: '262420' })],
            })
          );
        }
        if (proj.technologies.length > 0) {
          children.push(
            new Paragraph({
              spacing: { after: 40 },
              children: [
                new TextRun({ text: 'Technologies: ', bold: true, size: 18, color: '4A4740' }),
                new TextRun({ text: proj.technologies.join(', '), size: 18, color: '5A5750' }),
              ],
            })
          );
        }
        for (const hl of proj.highlights.filter(Boolean)) {
          children.push(
            new Paragraph({
              bullet: { level: 0 },
              spacing: { after: 40 },
              children: [new TextRun({ text: hl, size: 19, color: '262420' })],
            })
          );
        }
      }
    }

    if (key === 'skills' && cv.skills.length > 0) {
      addSectionHeading(SECTION_LABELS.skills);
      for (const group of cv.skills) {
        children.push(
          new Paragraph({
            spacing: { after: 55 },
            children: [
              new TextRun({ text: `${group.category}: `, bold: true, size: 19, color: '1A1916' }),
              new TextRun({ text: group.items.join(', '), size: 19, color: '262420' }),
            ],
          })
        );
      }
    }

    if (key === 'education' && cv.education.length > 0) {
      addSectionHeading(SECTION_LABELS.education);
      for (const edu of cv.education) {
        children.push(
          new Paragraph({
            spacing: { before: 80, after: 40 },
            children: [
              new TextRun({
                text: `${edu.degree}${edu.field ? ` in ${edu.field}` : ''}`,
                bold: true,
                size: 20,
                color: '1A1916',
              }),
              new TextRun({ text: ` — ${edu.institution}`, size: 20, color: '3A3731' }),
              new TextRun({
                text: `  (${[edu.startDate, edu.endDate].filter(Boolean).join(' – ')})`,
                size: 18,
                color: '6E6A63',
              }),
            ],
          })
        );
        if (edu.gpa || edu.honors) {
          children.push(
            new Paragraph({
              spacing: { after: 50 },
              children: [
                new TextRun({
                  text: [edu.gpa ? `GPA: ${edu.gpa}` : '', edu.honors].filter(Boolean).join(' · '),
                  size: 18,
                  color: '5A5750',
                }),
              ],
            })
          );
        }
      }
    }

    if (key === 'certifications' && cv.certifications.length > 0) {
      addSectionHeading(SECTION_LABELS.certifications);
      for (const cert of cv.certifications) {
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 40 },
            children: [
              new TextRun({ text: cert.name, bold: true, size: 19, color: '1A1916' }),
              new TextRun({
                text: [cert.issuer, cert.date, cert.credentialId].filter(Boolean).length
                  ? ` — ${[cert.issuer, cert.date, cert.credentialId].filter(Boolean).join(' · ')}`
                  : '',
                size: 18,
                color: '5A5750',
              }),
            ],
          })
        );
      }
    }

    if (key === 'languages' && cv.languages.length > 0) {
      addSectionHeading(SECTION_LABELS.languages);
      children.push(
        new Paragraph({
          spacing: { after: 80 },
          children: [
            new TextRun({
              text: cv.languages
                .map((l) => `${l.language} (${[l.proficiency, l.cefr].filter(Boolean).join(', ')})`)
                .join('  ·  '),
              size: 19,
              color: '262420',
            }),
          ],
        })
      );
    }

    if (key === 'publications' && cv.publications.length > 0) {
      addSectionHeading(SECTION_LABELS.publications);
      for (const pub of cv.publications) {
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 50 },
            children: [
              new TextRun({ text: pub.title, bold: true, size: 19, color: '1A1916' }),
              new TextRun({
                text: [pub.venue, pub.date].filter(Boolean).length
                  ? ` — ${[pub.venue, pub.date].filter(Boolean).join(', ')}`
                  : '',
                italics: true,
                size: 18,
                color: '5A5750',
              }),
            ],
          })
        );
      }
    }

    if (key === 'awards' && cv.awards.length > 0) {
      addSectionHeading(SECTION_LABELS.awards);
      for (const awd of cv.awards) {
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 45 },
            children: [
              new TextRun({ text: awd.title, bold: true, size: 19, color: '1A1916' }),
              new TextRun({
                text: ` — ${[awd.issuer, awd.date, awd.details].filter(Boolean).join(' · ')}`,
                size: 18,
                color: '5A5750',
              }),
            ],
          })
        );
      }
    }

    if (key === 'custom' && cv.customItems.length > 0) {
      addSectionHeading(cv.customSectionTitle || SECTION_LABELS.custom);
      for (const item of cv.customItems) {
        children.push(
          new Paragraph({
            spacing: { before: 80, after: 35 },
            children: [
              new TextRun({ text: item.title, bold: true, size: 20, color: '1A1916' }),
              ...(item.subtitle ? [new TextRun({ text: ` · ${item.subtitle}`, size: 19, color: '5A5750' })] : []),
              ...(item.date ? [new TextRun({ text: ` (${item.date})`, size: 18, color: '6E6A63' })] : []),
            ],
          })
        );
        for (const b of item.bullets.filter(Boolean)) {
          children.push(
            new Paragraph({
              bullet: { level: 0 },
              spacing: { after: 40 },
              children: [new TextRun({ text: b, size: 19, color: '262420' })],
            })
          );
        }
      }
    }
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: { top: 720, right: 720, bottom: 720, left: 720 },
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerDownload(blob, `${slugify(baseFileName)}.docx`);
}

export async function exportCoverLetterToDocx(
  cv: CVData,
  coverLetter: CoverLetterData,
  baseFileName: string
): Promise<void> {
  const paragraphs = coverLetter.body.split(/\n{2,}/).filter(Boolean);
  const children: Paragraph[] = [
    new Paragraph({
      spacing: { after: 40 },
      children: [new TextRun({ text: cv.personal.fullName, bold: true, size: 30, color: '1A1916' })],
    }),
    new Paragraph({
      spacing: { after: 220 },
      children: [
        new TextRun({
          text: [cv.personal.email, cv.personal.phone, cv.personal.location].filter(Boolean).join('  |  '),
          size: 18,
          color: '6E6A63',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 180 },
      children: [new TextRun({ text: coverLetter.subject, bold: true, size: 21, color: '1F513F' })],
    }),
    ...paragraphs.map(
      (p) =>
        new Paragraph({
          spacing: { after: 160 },
          children: [new TextRun({ text: p.trim(), size: 21, color: '262420' })],
        })
    ),
  ];

  const doc = new Document({
    sections: [
      {
        properties: {
          page: { margin: { top: 1080, right: 1080, bottom: 1080, left: 1080 } },
        },
        children,
      },
    ],
  });
  const blob = await Packer.toBlob(doc);
  triggerDownload(blob, `${slugify(baseFileName)}-cover-letter.docx`);
}

export function exportCVToMarkdown(cv: CVData, baseFileName: string): void {
  const lines: string[] = [];
  lines.push(`# ${cv.personal.fullName}`);
  if (cv.personal.headline) lines.push(`**${cv.personal.headline}**`);
  const contacts = [
    cv.personal.location,
    cv.personal.email,
    cv.personal.phone,
    cv.personal.website,
    cv.personal.linkedin,
    cv.personal.github,
  ].filter(Boolean);
  if (contacts.length) lines.push(contacts.join(' | '));
  lines.push('');

  for (const key of getVisibleSections(cv)) {
    if (key === 'summary' && cv.summary.trim()) {
      lines.push(`## ${SECTION_LABELS.summary}`, '', cv.summary.trim(), '');
    }
    if (key === 'experience' && cv.experience.length) {
      lines.push(`## ${SECTION_LABELS.experience}`, '');
      for (const exp of cv.experience) {
        lines.push(
          `### ${exp.role} — ${exp.company}`,
          `*${[exp.location, [exp.startDate, exp.current ? 'Present' : exp.endDate].filter(Boolean).join(' – ')].filter(Boolean).join(' | ')}*`
        );
        exp.bullets.filter(Boolean).forEach((b) => lines.push(`- ${b}`));
        lines.push('');
      }
    }
    if (key === 'projects' && cv.projects.length) {
      lines.push(`## ${SECTION_LABELS.projects}`, '');
      for (const p of cv.projects) {
        lines.push(`### ${p.name}${p.role ? ` (${p.role})` : ''}${p.link ? ` — ${p.link}` : ''}`);
        if (p.description) lines.push(p.description);
        if (p.technologies.length) lines.push(`**Stack:** ${p.technologies.join(', ')}`);
        p.highlights.filter(Boolean).forEach((h) => lines.push(`- ${h}`));
        lines.push('');
      }
    }
    if (key === 'skills' && cv.skills.length) {
      lines.push(`## ${SECTION_LABELS.skills}`, '');
      cv.skills.forEach((s) => lines.push(`- **${s.category}:** ${s.items.join(', ')}`));
      lines.push('');
    }
    if (key === 'education' && cv.education.length) {
      lines.push(`## ${SECTION_LABELS.education}`, '');
      cv.education.forEach((e) => {
        lines.push(`- **${e.degree} ${e.field}**, ${e.institution} (${[e.startDate, e.endDate].filter(Boolean).join(' – ')})`);
      });
      lines.push('');
    }
    if (key === 'certifications' && cv.certifications.length) {
      lines.push(`## ${SECTION_LABELS.certifications}`, '');
      cv.certifications.forEach((c) => lines.push(`- **${c.name}** — ${[c.issuer, c.date].filter(Boolean).join(', ')}`));
      lines.push('');
    }
    if (key === 'languages' && cv.languages.length) {
      lines.push(`## ${SECTION_LABELS.languages}`, '');
      lines.push(cv.languages.map((l) => `${l.language} (${l.proficiency})`).join(' · '), '');
    }
    if (key === 'publications' && cv.publications.length) {
      lines.push(`## ${SECTION_LABELS.publications}`, '');
      cv.publications.forEach((p) => lines.push(`- **${p.title}** — *${p.venue}* (${p.date})`));
      lines.push('');
    }
    if (key === 'awards' && cv.awards.length) {
      lines.push(`## ${SECTION_LABELS.awards}`, '');
      cv.awards.forEach((a) => lines.push(`- **${a.title}** — ${a.issuer} (${a.date})`));
      lines.push('');
    }
    if (key === 'custom' && cv.customItems.length) {
      lines.push(`## ${cv.customSectionTitle || SECTION_LABELS.custom}`, '');
      cv.customItems.forEach((c) => {
        lines.push(`### ${c.title}${c.subtitle ? ` — ${c.subtitle}` : ''}`);
        c.bullets.forEach((b) => lines.push(`- ${b}`));
      });
      lines.push('');
    }
  }

  const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
  triggerDownload(blob, `${slugify(baseFileName)}.md`);
}

export function exportCVToPlainText(cv: CVData, baseFileName: string): void {
  const lines: string[] = [];
  lines.push(cv.personal.fullName.toUpperCase());
  if (cv.personal.headline) lines.push(cv.personal.headline);
  lines.push(
    [cv.personal.location, cv.personal.email, cv.personal.phone, cv.personal.website, cv.personal.linkedin, cv.personal.github]
      .filter(Boolean)
      .join(' | ')
  );
  lines.push('='.repeat(72), '');

  for (const key of getVisibleSections(cv)) {
    if (key === 'summary' && cv.summary.trim()) {
      lines.push('PROFESSIONAL SUMMARY', '-'.repeat(40), cv.summary.trim(), '');
    }
    if (key === 'experience' && cv.experience.length) {
      lines.push('WORK EXPERIENCE', '-'.repeat(40));
      cv.experience.forEach((e) => {
        lines.push(`${e.role} | ${e.company} | ${e.startDate} - ${e.current ? 'Present' : e.endDate}`);
        e.bullets.forEach((b) => lines.push(`  * ${b}`));
        lines.push('');
      });
    }
    if (key === 'projects' && cv.projects.length) {
      lines.push('KEY PROJECTS', '-'.repeat(40));
      cv.projects.forEach((p) => {
        lines.push(`${p.name}${p.link ? ` (${p.link})` : ''}`);
        if (p.description) lines.push(`  ${p.description}`);
        if (p.technologies.length) lines.push(`  Technologies: ${p.technologies.join(', ')}`);
        p.highlights.forEach((h) => lines.push(`  * ${h}`));
        lines.push('');
      });
    }
    if (key === 'skills' && cv.skills.length) {
      lines.push('SKILLS', '-'.repeat(40));
      cv.skills.forEach((s) => lines.push(`${s.category}: ${s.items.join(', ')}`));
      lines.push('');
    }
    if (key === 'education' && cv.education.length) {
      lines.push('EDUCATION', '-'.repeat(40));
      cv.education.forEach((e) =>
        lines.push(`${e.degree} ${e.field} - ${e.institution} (${e.startDate} - ${e.endDate})`)
      );
      lines.push('');
    }
  }

  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  triggerDownload(blob, `${slugify(baseFileName)}-ats.txt`);
}

export function exportCVToJSON(cv: CVData, baseFileName: string): void {
  const blob = new Blob([JSON.stringify(cv, null, 2)], { type: 'application/json;charset=utf-8' });
  triggerDownload(blob, `${slugify(baseFileName)}.json`);
}

export function exportCVToHTML(cv: CVData, baseFileName: string, accentColor = '#1F513F'): void {
  const contacts = [
    cv.personal.location,
    cv.personal.email,
    cv.personal.phone,
    cv.personal.website,
    cv.personal.linkedin,
    cv.personal.github,
  ]
    .filter(Boolean)
    .map(escapeHtml)
    .join(' &middot; ');

  const sectionHtml = getVisibleSections(cv)
    .map((key) => {
      if (key === 'summary' && cv.summary.trim()) {
        return `<section><h2>${escapeHtml(SECTION_LABELS.summary)}</h2><p>${escapeHtml(cv.summary)}</p></section>`;
      }
      if (key === 'experience' && cv.experience.length) {
        return `<section><h2>${escapeHtml(SECTION_LABELS.experience)}</h2>${cv.experience
          .map(
            (e) =>
              `<div class="item"><div class="row"><strong>${escapeHtml(e.role)} — ${escapeHtml(e.company)}</strong><span>${escapeHtml(e.startDate)} – ${escapeHtml(e.current ? 'Present' : e.endDate)}</span></div><ul>${e.bullets
                .map((b) => `<li>${escapeHtml(b)}</li>`)
                .join('')}</ul></div>`
          )
          .join('')}</section>`;
      }
      if (key === 'projects' && cv.projects.length) {
        return `<section><h2>${escapeHtml(SECTION_LABELS.projects)}</h2>${cv.projects
          .map(
            (p) =>
              `<div class="item"><div class="row"><strong>${escapeHtml(p.name)}</strong><span>${escapeHtml(p.date)}</span></div><p>${escapeHtml(p.description)}</p><ul>${p.highlights
                .map((h) => `<li>${escapeHtml(h)}</li>`)
                .join('')}</ul></div>`
          )
          .join('')}</section>`;
      }
      if (key === 'skills' && cv.skills.length) {
        return `<section><h2>${escapeHtml(SECTION_LABELS.skills)}</h2>${cv.skills
          .map(
            (s) => `<p><strong>${escapeHtml(s.category)}:</strong> ${escapeHtml(s.items.join(', '))}</p>`
          )
          .join('')}</section>`;
      }
      if (key === 'education' && cv.education.length) {
        return `<section><h2>${escapeHtml(SECTION_LABELS.education)}</h2>${cv.education
          .map(
            (e) =>
              `<div class="row"><strong>${escapeHtml(e.degree)} ${escapeHtml(e.field)}, ${escapeHtml(e.institution)}</strong><span>${escapeHtml(e.startDate)} – ${escapeHtml(e.endDate)}</span></div>`
          )
          .join('')}</section>`;
      }
      return '';
    })
    .join('\n');

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeHtml(cv.personal.fullName)} — CV</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #222; max-width: 820px; margin: 36px auto; padding: 0 24px; line-height: 1.55; }
  h1 { margin: 0 0 4px; font-size: 28px; color: #111; }
  .headline { color: ${escapeHtml(accentColor)}; font-weight: 600; margin-bottom: 6px; }
  .contact { font-size: 13px; color: #555; margin-bottom: 24px; }
  h2 { font-size: 13px; text-transform: uppercase; letter-spacing: 0.08em; color: ${escapeHtml(accentColor)}; border-bottom: 1.5px solid ${escapeHtml(accentColor)}; padding-bottom: 4px; margin: 22px 0 10px; }
  .item { margin-bottom: 14px; }
  .row { display: flex; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
  ul { margin: 6px 0 0 18px; padding: 0; }
  li { margin-bottom: 4px; }
</style>
</head>
<body>
  <h1>${escapeHtml(cv.personal.fullName)}</h1>
  <div class="headline">${escapeHtml(cv.personal.headline)}</div>
  <div class="contact">${contacts}</div>
  ${sectionHtml}
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  triggerDownload(blob, `${slugify(baseFileName)}.html`);
}

export function exportCoverLetterToText(coverLetter: CoverLetterData, baseFileName: string): void {
  const content = `${coverLetter.subject}\n${'='.repeat(coverLetter.subject.length)}\n\n${coverLetter.body}`;
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  triggerDownload(blob, `${slugify(baseFileName)}-cover-letter.txt`);
}

export function triggerVectorPDFExport(paperSize: PaperSize, documentTitle: string): void {
  const prevTitle = document.title;
  document.title = documentTitle;

  const styleId = 'restcv-dynamic-page-size';
  let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = styleId;
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = `@media print { @page { size: ${paperSize === 'a4' ? 'A4' : 'letter'}; margin: 0; } }`;

  setTimeout(() => {
    window.print();
    setTimeout(() => {
      document.title = prevTitle;
    }, 300);
  }, 50);
}
