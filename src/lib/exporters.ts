import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from 'docx';
import { jsPDF } from 'jspdf';
import { toPng } from 'html-to-image';
import {
  CoverLetterData,
  CVData,
  PageMode,
  PaperSize,
  SECTION_LABELS,
  SectionKey,
} from '../types/cv';
import { sanitizeHexColor, sanitizeUrlText } from './sanitize';

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Defer revocation so Safari, Firefox, and mobile browsers finish reading the Blob
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);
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

function hexToRgb(hex: string): [number, number, number] {
  const clean = sanitizeHexColor(hex).slice(1);
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

/**
 * Normalizes rare Unicode symbols into clean Latin-1/WinAnsi characters supported
 * by standard built-in PDF vector fonts so no garbled boxes appear in PDF viewers.
 */
function toPdfSafeText(raw: string): string {
  return raw
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013]/g, '-')
    .replace(/[\u2014]/g, ' - ')
    .replace(/[\u2022\u25AA\u25B8\u25CF]/g, '-')
    .replace(/\u2192/g, '->')
    .replace(/\u2026/g, '...')
    .replace(/[\u00A0]/g, ' ')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface VectorPDFOptions {
  paperSize: PaperSize;
  pageMode?: PageMode;
  accentColor?: string;
  fontScale?: 'compact' | 'standard' | 'relaxed';
}

interface PdfDrawResult {
  doc: jsPDF;
  pageCount: number;
}

function renderATSVectorPDFPass(
  cv: CVData,
  options: VectorPDFOptions,
  scaleFactor: number
): PdfDrawResult {
  const isA4 = options.paperSize === 'a4';
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: isA4 ? 'a4' : 'letter',
    compress: true,
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = Math.round(42 * Math.max(0.82, scaleFactor));
  const marginTop = Math.round(38 * Math.max(0.76, scaleFactor));
  const marginBottom = Math.round(36 * Math.max(0.76, scaleFactor));
  const contentWidth = pageWidth - marginX * 2;
  const maxY = pageHeight - marginBottom;

  const [accR, accG, accB] = hexToRgb(options.accentColor || '#1F513F');
  const fs = (pt: number) => Number((pt * scaleFactor).toFixed(2));
  const lh = (pt: number) => Number((pt * scaleFactor * 1.34).toFixed(2));

  let y = marginTop;
  let pageCount = 1;

  const addFreshPage = () => {
    doc.addPage();
    pageCount += 1;
    y = marginTop;
  };

  const ensureSpace = (neededPt: number) => {
    if (y + neededPt > maxY && y > marginTop + 8) {
      addFreshPage();
    }
  };

  const drawWrapped = (
    text: string,
    x: number,
    width: number,
    fontSize: number,
    style: 'normal' | 'bold' | 'italic',
    color: [number, number, number],
    gapAfter = 0
  ) => {
    const clean = toPdfSafeText(text);
    if (!clean) return;
    doc.setFont('helvetica', style);
    doc.setFontSize(fs(fontSize));
    doc.setTextColor(color[0], color[1], color[2]);
    const lines = doc.splitTextToSize(clean, width) as string[];
    const step = lh(fontSize);
    for (const line of lines) {
      ensureSpace(step);
      doc.text(line, x, y);
      y += step;
    }
    y += gapAfter * scaleFactor;
  };

  const measureWrappedHeight = (text: string, width: number, fontSize: number, style: 'normal' | 'bold' | 'italic' = 'normal') => {
    const clean = toPdfSafeText(text);
    if (!clean) return 0;
    doc.setFont('helvetica', style);
    doc.setFontSize(fs(fontSize));
    const lines = doc.splitTextToSize(clean, width) as string[];
    return lines.length * lh(fontSize);
  };

  const drawSectionHeader = (title: string, minFirstItemHeight = 36) => {
    const headingHeight = 24 * scaleFactor;
    // Never orphan a section heading at the bottom of a page
    ensureSpace(headingHeight + minFirstItemHeight);
    if (y > marginTop + 2) {
      y += 8 * scaleFactor;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(fs(9.5));
    doc.setTextColor(accR, accG, accB);
    doc.text(toPdfSafeText(title).toUpperCase(), marginX, y);
    y += 4 * scaleFactor;
    doc.setDrawColor(accR, accG, accB);
    doc.setLineWidth(0.75);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 12 * scaleFactor;
  };

  // Document Metadata
  doc.setProperties({
    title: toPdfSafeText(`${cv.personal.fullName || 'Candidate'} - CV`),
    author: toPdfSafeText(cv.personal.fullName || 'Candidate'),
    creator: 'Rest CV',
  });

  // Candidate Header
  drawWrapped(cv.personal.fullName || 'Candidate Name', marginX, contentWidth, 19, 'bold', [20, 19, 17], 2);
  if (cv.personal.headline) {
    drawWrapped(cv.personal.headline, marginX, contentWidth, 10.5, 'bold', [accR, accG, accB], 3);
  }
  const contacts = [
    cv.personal.location,
    cv.personal.email,
    cv.personal.phone,
    sanitizeUrlText(cv.personal.website),
    sanitizeUrlText(cv.personal.linkedin),
    sanitizeUrlText(cv.personal.github),
  ].filter(Boolean);
  if (contacts.length > 0) {
    drawWrapped(contacts.join('  |  '), marginX, contentWidth, 8.8, 'normal', [90, 87, 80], 4);
  }
  if (cv.personal.nationality || cv.personal.workAuthorization) {
    const meta = [
      cv.personal.nationality ? `Nationality: ${cv.personal.nationality}` : '',
      cv.personal.workAuthorization ? `Work Auth: ${cv.personal.workAuthorization}` : '',
    ].filter(Boolean);
    drawWrapped(meta.join('  |  '), marginX, contentWidth, 8.3, 'normal', [110, 106, 99], 4);
  }

  // Sections in Exact User Order
  for (const key of getVisibleSections(cv)) {
    if (key === 'summary' && cv.summary.trim()) {
      const sumH = measureWrappedHeight(cv.summary, contentWidth, 9.6);
      drawSectionHeader(SECTION_LABELS.summary, Math.min(sumH, 60));
      drawWrapped(cv.summary, marginX, contentWidth, 9.6, 'normal', [38, 36, 32], 4);
    }

    if (key === 'experience' && cv.experience.length > 0) {
      const firstExp = cv.experience[0];
      const firstEstH =
        26 * scaleFactor +
        (firstExp.bullets[0] ? measureWrappedHeight(firstExp.bullets[0], contentWidth - 14, 9.3) : 0);
      drawSectionHeader(SECTION_LABELS.experience, Math.min(firstEstH, 90));

      for (const exp of cv.experience) {
        const bullets = exp.bullets.filter(Boolean);
        const estRoleH =
          28 * scaleFactor +
          bullets.reduce((acc, b) => acc + measureWrappedHeight(b, contentWidth - 14, 9.3) + 2, 0);
        // Keep a role intact on the next page if it fits cleanly within one page
        if (estRoleH < (maxY - marginTop) * 0.75) {
          ensureSpace(estRoleH);
        } else {
          ensureSpace(44 * scaleFactor);
        }

        const dateStr = toPdfSafeText(
          [exp.startDate, exp.current ? 'Present' : exp.endDate].filter(Boolean).join(' - ')
        );
        const roleHeader = toPdfSafeText(
          `${exp.role || 'Role'}${exp.company ? `  -  ${exp.company}` : ''}`
        );

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(fs(10.2));
        doc.setTextColor(24, 23, 21);
        const dateWidth = dateStr ? doc.getTextWidth(dateStr) + 12 : 0;
        const headerLines = doc.splitTextToSize(roleHeader, Math.max(120, contentWidth - dateWidth)) as string[];

        headerLines.forEach((line, lIdx) => {
          ensureSpace(lh(10.2));
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(fs(10.2));
          doc.setTextColor(24, 23, 21);
          doc.text(line, marginX, y);
          if (lIdx === 0 && dateStr) {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(fs(8.8));
            doc.setTextColor(102, 98, 91);
            doc.text(dateStr, pageWidth - marginX, y, { align: 'right' });
          }
          y += lh(10.2);
        });

        if (exp.location) {
          drawWrapped(exp.location, marginX, contentWidth, 8.6, 'italic', [110, 106, 99], 2);
        }

        for (const bullet of bullets) {
          const cleanB = toPdfSafeText(bullet);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(fs(9.3));
          doc.setTextColor(40, 38, 34);
          const bLines = doc.splitTextToSize(cleanB, contentWidth - 14) as string[];
          const bStep = lh(9.3);
          ensureSpace(Math.min(bLines.length * bStep, 48));
          bLines.forEach((bl, bIdx) => {
            ensureSpace(bStep);
            if (bIdx === 0) {
              doc.text('-', marginX + 4, y);
            }
            doc.text(bl, marginX + 14, y);
            y += bStep;
          });
          y += 1.5 * scaleFactor;
        }
        y += 5 * scaleFactor;
      }
    }

    if (key === 'projects' && cv.projects.length > 0) {
      drawSectionHeader(SECTION_LABELS.projects, 48);
      for (const proj of cv.projects) {
        const highlights = proj.highlights.filter(Boolean);
        const estProjH =
          24 * scaleFactor +
          (proj.description ? measureWrappedHeight(proj.description, contentWidth, 9.3) : 0) +
          highlights.reduce((acc, h) => acc + measureWrappedHeight(h, contentWidth - 14, 9.2), 0);
        if (estProjH < (maxY - marginTop) * 0.65) {
          ensureSpace(estProjH);
        } else {
          ensureSpace(40 * scaleFactor);
        }

        const projTitle = toPdfSafeText(
          `${proj.name}${proj.role ? ` - ${proj.role}` : ''}${proj.featured ? ' [Highlighted]' : ''}`
        );
        const projDate = toPdfSafeText(proj.date || '');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(fs(10));
        doc.setTextColor(24, 23, 21);
        const dateW = projDate ? doc.getTextWidth(projDate) + 10 : 0;
        const tLines = doc.splitTextToSize(projTitle, Math.max(120, contentWidth - dateW)) as string[];
        tLines.forEach((line, lIdx) => {
          ensureSpace(lh(10));
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(fs(10));
          doc.setTextColor(24, 23, 21);
          doc.text(line, marginX, y);
          if (lIdx === 0 && projDate) {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(fs(8.6));
            doc.setTextColor(102, 98, 91);
            doc.text(projDate, pageWidth - marginX, y, { align: 'right' });
          }
          y += lh(10);
        });

        const safeLink = sanitizeUrlText(proj.link);
        if (safeLink) {
          drawWrapped(safeLink, marginX, contentWidth, 8.5, 'normal', [accR, accG, accB], 1);
        }
        if (proj.description) {
          drawWrapped(proj.description, marginX, contentWidth, 9.3, 'normal', [42, 40, 36], 1.5);
        }
        if (proj.technologies.length > 0) {
          drawWrapped(
            `Technologies: ${proj.technologies.join(', ')}`,
            marginX,
            contentWidth,
            8.7,
            'italic',
            [90, 87, 80],
            1.5
          );
        }
        for (const hl of highlights) {
          const cleanH = toPdfSafeText(hl);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(fs(9.2));
          doc.setTextColor(40, 38, 34);
          const hLines = doc.splitTextToSize(cleanH, contentWidth - 14) as string[];
          const hStep = lh(9.2);
          hLines.forEach((line, idx) => {
            ensureSpace(hStep);
            if (idx === 0) doc.text('-', marginX + 4, y);
            doc.text(line, marginX + 14, y);
            y += hStep;
          });
          y += 1.5 * scaleFactor;
        }
        y += 4.5 * scaleFactor;
      }
    }

    if (key === 'skills' && cv.skills.length > 0) {
      const totalSkillsH = cv.skills.reduce(
        (acc, g) => acc + measureWrappedHeight(`${g.category}: ${g.items.join(', ')}`, contentWidth, 9.3) + 3,
        0
      );
      drawSectionHeader(SECTION_LABELS.skills, Math.min(totalSkillsH, 80));
      for (const group of cv.skills) {
        const line = `${group.category}: ${group.items.join(', ')}`;
        drawWrapped(line, marginX, contentWidth, 9.3, 'normal', [38, 36, 32], 2.5);
      }
      y += 2 * scaleFactor;
    }

    if (key === 'education' && cv.education.length > 0) {
      drawSectionHeader(SECTION_LABELS.education, 40);
      for (const edu of cv.education) {
        ensureSpace(34 * scaleFactor);
        const title = toPdfSafeText(
          `${edu.degree}${edu.field ? ` in ${edu.field}` : ''}${edu.institution ? ` - ${edu.institution}` : ''}`
        );
        const dates = toPdfSafeText([edu.startDate, edu.endDate].filter(Boolean).join(' - '));
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(fs(9.8));
        doc.setTextColor(24, 23, 21);
        const dW = dates ? doc.getTextWidth(dates) + 10 : 0;
        const lines = doc.splitTextToSize(title, Math.max(120, contentWidth - dW)) as string[];
        lines.forEach((line, idx) => {
          ensureSpace(lh(9.8));
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(fs(9.8));
          doc.setTextColor(24, 23, 21);
          doc.text(line, marginX, y);
          if (idx === 0 && dates) {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(fs(8.6));
            doc.setTextColor(102, 98, 91);
            doc.text(dates, pageWidth - marginX, y, { align: 'right' });
          }
          y += lh(9.8);
        });
        const sub = [edu.location, edu.gpa ? `GPA: ${edu.gpa}` : '', edu.honors].filter(Boolean).join('  |  ');
        if (sub) {
          drawWrapped(sub, marginX, contentWidth, 8.8, 'normal', [90, 87, 80], 3);
        } else {
          y += 3 * scaleFactor;
        }
      }
    }

    if (key === 'certifications' && cv.certifications.length > 0) {
      drawSectionHeader(SECTION_LABELS.certifications, 32);
      for (const cert of cv.certifications) {
        const meta = [cert.issuer, cert.date, cert.credentialId].filter(Boolean).join(' · ');
        drawWrapped(`- ${cert.name}${meta ? ` - ${meta}` : ''}`, marginX, contentWidth, 9.2, 'normal', [38, 36, 32], 2);
      }
    }

    if (key === 'languages' && cv.languages.length > 0) {
      drawSectionHeader(SECTION_LABELS.languages, 24);
      const langStr = cv.languages
        .map((l) => `${l.language}${l.proficiency || l.cefr ? ` (${[l.proficiency, l.cefr].filter(Boolean).join(', ')})` : ''}`)
        .join('  |  ');
      drawWrapped(langStr, marginX, contentWidth, 9.3, 'normal', [38, 36, 32], 3);
    }

    if (key === 'publications' && cv.publications.length > 0) {
      drawSectionHeader(SECTION_LABELS.publications, 32);
      for (const pub of cv.publications) {
        const meta = [pub.venue, pub.date].filter(Boolean).join(', ');
        drawWrapped(`- ${pub.title}${meta ? ` - ${meta}` : ''}`, marginX, contentWidth, 9.2, 'normal', [38, 36, 32], 2.5);
      }
    }

    if (key === 'awards' && cv.awards.length > 0) {
      drawSectionHeader(SECTION_LABELS.awards, 32);
      for (const awd of cv.awards) {
        const meta = [awd.issuer, awd.date, awd.details].filter(Boolean).join(' · ');
        drawWrapped(`- ${awd.title}${meta ? ` - ${meta}` : ''}`, marginX, contentWidth, 9.2, 'normal', [38, 36, 32], 2);
      }
    }

    if (key === 'custom' && cv.customItems.length > 0) {
      drawSectionHeader(cv.customSectionTitle || SECTION_LABELS.custom, 36);
      for (const item of cv.customItems) {
        const header = [item.title, item.subtitle, item.date].filter(Boolean).join(' · ');
        drawWrapped(header, marginX, contentWidth, 9.6, 'bold', [24, 23, 21], 1.5);
        for (const b of item.bullets.filter(Boolean)) {
          drawWrapped(`- ${b}`, marginX + 6, contentWidth - 6, 9.1, 'normal', [40, 38, 34], 1.5);
        }
        y += 3 * scaleFactor;
      }
    }
  }

  return { doc, pageCount };
}

/**
 * Generates and directly downloads a crisp, 100% selectable-text ATS-friendly Vector PDF (.pdf).
 * Works reliably across all desktop/mobile browsers, iframes, and offline static hosting.
 */
export function exportCVToATSVectorPDF(
  cv: CVData,
  baseFileName: string,
  options: VectorPDFOptions
): { pageCount: number } {
  const baseScale =
    options.fontScale === 'compact' ? 0.92 : options.fontScale === 'relaxed' ? 1.06 : 1.0;

  let result = renderATSVectorPDFPass(cv, options, baseScale);

  // In single-page mode, progressively tighten typography scale to fit cleanly on 1 sheet
  if (options.pageMode === 'single' && result.pageCount > 1) {
    const scales = [0.9, 0.83, 0.77, 0.71];
    for (const s of scales) {
      const candidate = renderATSVectorPDFPass(cv, options, Math.min(baseScale, s));
      result = candidate;
      if (candidate.pageCount === 1) break;
    }
  }

  const blob = result.doc.output('blob');
  triggerDownload(blob, `${slugify(baseFileName)}-ats.pdf`);
  return { pageCount: result.pageCount };
}

/**
 * Captures every rendered preview sheet (.cv-print-page) at 2x DPI into an exact-styled
 * Visual Template PDF (.pdf) matching the chosen template's columns, colors, and typography.
 */
export async function exportElementToVisualPDF(
  containerEl: HTMLElement | null,
  baseFileName: string,
  options: { paperSize: PaperSize }
): Promise<{ pageCount: number }> {
  if (!containerEl) {
    throw new Error('Preview canvas is not mounted. Switch to Live Preview and try again.');
  }

  const sheets = Array.from(containerEl.querySelectorAll('.cv-print-page')) as HTMLElement[];
  if (sheets.length === 0) {
    throw new Error('No rendered CV pages were found in the preview canvas.');
  }

  const isA4 = options.paperSize === 'a4';
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: isA4 ? 'a4' : 'letter',
    compress: true,
  });

  const pdfW = doc.internal.pageSize.getWidth();
  const pdfH = doc.internal.pageSize.getHeight();

  for (let i = 0; i < sheets.length; i++) {
    const sheet = sheets[i];
    const captureW = sheet.offsetWidth || (isA4 ? 794 : 816);
    const captureH = sheet.offsetHeight || (isA4 ? 1123 : 1056);

    const commonOpts = {
      width: captureW,
      height: captureH,
      pixelRatio: 2,
      backgroundColor: '#ffffff',
      cacheBust: false,
      style: {
        transform: 'none',
        margin: '0',
        boxShadow: 'none',
      },
    };

    let dataUrl: string;
    try {
      dataUrl = await toPng(sheet, commonOpts);
    } catch {
      // Fallback when cross-origin Google Fonts stylesheets block cssRules inspection
      dataUrl = await toPng(sheet, { ...commonOpts, skipFonts: true });
    }

    if (i > 0) {
      doc.addPage();
    }
    doc.addImage(dataUrl, 'PNG', 0, 0, pdfW, pdfH, undefined, 'FAST');
  }

  const blob = doc.output('blob');
  triggerDownload(blob, `${slugify(baseFileName)}-styled.pdf`);
  return { pageCount: sheets.length };
}

/**
 * Generates and directly downloads a clean selectable-text PDF (.pdf) for a cover letter.
 */
export function exportCoverLetterToPDF(
  cv: CVData,
  coverLetter: CoverLetterData,
  baseFileName: string,
  options: { paperSize: PaperSize; accentColor?: string }
): void {
  const isA4 = options.paperSize === 'a4';
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: isA4 ? 'a4' : 'letter',
    compress: true,
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 56;
  const marginY = 56;
  const contentWidth = pageWidth - marginX * 2;
  const [accR, accG, accB] = hexToRgb(options.accentColor || '#1F513F');

  let y = marginY;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(20, 19, 17);
  doc.text(toPdfSafeText(cv.personal.fullName || 'Candidate Name'), marginX, y);
  y += 18;

  const contacts = [
    cv.personal.location,
    cv.personal.email,
    cv.personal.phone,
    sanitizeUrlText(cv.personal.linkedin),
  ].filter(Boolean);
  if (contacts.length > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(94, 90, 83);
    const cLines = doc.splitTextToSize(toPdfSafeText(contacts.join('  |  ')), contentWidth) as string[];
    cLines.forEach((l) => {
      doc.text(l, marginX, y);
      y += 13;
    });
  }

  y += 6;
  doc.setDrawColor(accR, accG, accB);
  doc.setLineWidth(1);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 24;

  if (coverLetter.subject) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(accR, accG, accB);
    const sLines = doc.splitTextToSize(toPdfSafeText(coverLetter.subject), contentWidth) as string[];
    sLines.forEach((l) => {
      doc.text(l, marginX, y);
      y += 16;
    });
    y += 12;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(38, 36, 32);

  const paragraphs = coverLetter.body.split(/\n{2,}/).filter((p) => p.trim().length > 0);
  for (const para of paragraphs) {
    const lines = doc.splitTextToSize(toPdfSafeText(para), contentWidth) as string[];
    for (const line of lines) {
      if (y > pageHeight - marginY) {
        doc.addPage();
        y = marginY;
      }
      doc.text(line, marginX, y);
      y += 16;
    }
    y += 10;
  }

  const blob = doc.output('blob');
  triggerDownload(blob, `${slugify(baseFileName)}-cover-letter.pdf`);
}

export async function exportCVToDocx(cv: CVData, baseFileName: string, accentHex = '#1F513F'): Promise<void> {
  const cleanAccent = sanitizeHexColor(accentHex).replace('#', '');
  const contactItems = [
    cv.personal.location,
    cv.personal.email,
    cv.personal.phone,
    sanitizeUrlText(cv.personal.website),
    sanitizeUrlText(cv.personal.linkedin),
    sanitizeUrlText(cv.personal.github),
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
        const safeLink = sanitizeUrlText(proj.link);
        children.push(
          new Paragraph({
            spacing: { before: 100, after: 40 },
            children: [
              new TextRun({ text: proj.name, bold: true, size: 21, color: '1A1916' }),
              ...(proj.role ? [new TextRun({ text: ` · ${proj.role}`, size: 19, color: '4A4740' })] : []),
              ...(proj.date ? [new TextRun({ text: `  (${proj.date})`, size: 18, color: '6E6A63' })] : []),
              ...(safeLink ? [new TextRun({ text: `  —  ${safeLink}`, size: 18, color: cleanAccent })] : []),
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
                text: [awd.issuer, awd.date, awd.details].filter(Boolean).length
                  ? ` — ${[awd.issuer, awd.date, awd.details].filter(Boolean).join(' · ')}`
                  : '',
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
    sanitizeUrlText(cv.personal.website),
    sanitizeUrlText(cv.personal.linkedin),
    sanitizeUrlText(cv.personal.github),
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
        const safeLink = sanitizeUrlText(p.link);
        lines.push(`### ${p.name}${p.role ? ` (${p.role})` : ''}${safeLink ? ` — ${safeLink}` : ''}`);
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
        c.bullets.filter(Boolean).forEach((b) => lines.push(`- ${b}`));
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
    [
      cv.personal.location,
      cv.personal.email,
      cv.personal.phone,
      sanitizeUrlText(cv.personal.website),
      sanitizeUrlText(cv.personal.linkedin),
      sanitizeUrlText(cv.personal.github),
    ]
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
        e.bullets.filter(Boolean).forEach((b) => lines.push(`  * ${b}`));
        lines.push('');
      });
    }
    if (key === 'projects' && cv.projects.length) {
      lines.push('KEY PROJECTS', '-'.repeat(40));
      cv.projects.forEach((p) => {
        const safeLink = sanitizeUrlText(p.link);
        lines.push(`${p.name}${safeLink ? ` (${safeLink})` : ''}`);
        if (p.description) lines.push(`  ${p.description}`);
        if (p.technologies.length) lines.push(`  Technologies: ${p.technologies.join(', ')}`);
        p.highlights.filter(Boolean).forEach((h) => lines.push(`  * ${h}`));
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
    if (key === 'certifications' && cv.certifications.length) {
      lines.push('CERTIFICATIONS', '-'.repeat(40));
      cv.certifications.forEach((c) =>
        lines.push(`* ${c.name}${[c.issuer, c.date].filter(Boolean).length ? ` - ${[c.issuer, c.date].filter(Boolean).join(', ')}` : ''}`)
      );
      lines.push('');
    }
    if (key === 'languages' && cv.languages.length) {
      lines.push('LANGUAGES', '-'.repeat(40));
      lines.push(cv.languages.map((l) => `${l.language} (${[l.proficiency, l.cefr].filter(Boolean).join(', ')})`).join(' | '));
      lines.push('');
    }
    if (key === 'publications' && cv.publications.length) {
      lines.push('PUBLICATIONS', '-'.repeat(40));
      cv.publications.forEach((p) =>
        lines.push(`* ${p.title}${[p.venue, p.date].filter(Boolean).length ? ` - ${[p.venue, p.date].filter(Boolean).join(', ')}` : ''}`)
      );
      lines.push('');
    }
    if (key === 'awards' && cv.awards.length) {
      lines.push('AWARDS & HONORS', '-'.repeat(40));
      cv.awards.forEach((a) =>
        lines.push(`* ${a.title}${[a.issuer, a.date].filter(Boolean).length ? ` - ${[a.issuer, a.date].filter(Boolean).join(', ')}` : ''}`)
      );
      lines.push('');
    }
    if (key === 'custom' && cv.customItems.length) {
      lines.push((cv.customSectionTitle || SECTION_LABELS.custom).toUpperCase(), '-'.repeat(40));
      cv.customItems.forEach((c) => {
        lines.push([c.title, c.subtitle, c.date].filter(Boolean).join(' | '));
        c.bullets.filter(Boolean).forEach((b) => lines.push(`  * ${b}`));
        lines.push('');
      });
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
  const safeAccent = sanitizeHexColor(accentColor);
  const contacts = [
    cv.personal.location,
    cv.personal.email,
    cv.personal.phone,
    sanitizeUrlText(cv.personal.website),
    sanitizeUrlText(cv.personal.linkedin),
    sanitizeUrlText(cv.personal.github),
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
                .filter(Boolean)
                .map((b) => `<li>${escapeHtml(b)}</li>`)
                .join('')}</ul></div>`
          )
          .join('')}</section>`;
      }
      if (key === 'projects' && cv.projects.length) {
        return `<section><h2>${escapeHtml(SECTION_LABELS.projects)}</h2>${cv.projects
          .map((p) => {
            const safeLink = sanitizeUrlText(p.link);
            return `<div class="item"><div class="row"><strong>${escapeHtml(p.name)}</strong><span>${escapeHtml(p.date)}</span></div>${
              safeLink ? `<div class="meta">${escapeHtml(safeLink)}</div>` : ''
            }<p>${escapeHtml(p.description)}</p>${
              p.technologies.length ? `<div class="meta">Stack: ${escapeHtml(p.technologies.join(', '))}</div>` : ''
            }<ul>${p.highlights
              .filter(Boolean)
              .map((h) => `<li>${escapeHtml(h)}</li>`)
              .join('')}</ul></div>`;
          })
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
              `<div class="item"><div class="row"><strong>${escapeHtml(e.degree)} ${escapeHtml(e.field)}, ${escapeHtml(e.institution)}</strong><span>${escapeHtml(e.startDate)} – ${escapeHtml(e.endDate)}</span></div>${
                e.gpa || e.honors
                  ? `<div class="meta">${escapeHtml([e.gpa ? `GPA: ${e.gpa}` : '', e.honors].filter(Boolean).join(' · '))}</div>`
                  : ''
              }</div>`
          )
          .join('')}</section>`;
      }
      if (key === 'certifications' && cv.certifications.length) {
        return `<section><h2>${escapeHtml(SECTION_LABELS.certifications)}</h2><ul>${cv.certifications
          .map(
            (c) =>
              `<li><strong>${escapeHtml(c.name)}</strong>${
                [c.issuer, c.date].filter(Boolean).length
                  ? ` — ${escapeHtml([c.issuer, c.date].filter(Boolean).join(' · '))}`
                  : ''
              }</li>`
          )
          .join('')}</ul></section>`;
      }
      if (key === 'languages' && cv.languages.length) {
        return `<section><h2>${escapeHtml(SECTION_LABELS.languages)}</h2><p>${cv.languages
          .map((l) => escapeHtml(`${l.language} (${[l.proficiency, l.cefr].filter(Boolean).join(', ')})`))
          .join(' &middot; ')}</p></section>`;
      }
      if (key === 'publications' && cv.publications.length) {
        return `<section><h2>${escapeHtml(SECTION_LABELS.publications)}</h2><ul>${cv.publications
          .map(
            (p) =>
              `<li><strong>${escapeHtml(p.title)}</strong>${
                [p.venue, p.date].filter(Boolean).length
                  ? ` — <em>${escapeHtml([p.venue, p.date].filter(Boolean).join(', '))}</em>`
                  : ''
              }</li>`
          )
          .join('')}</ul></section>`;
      }
      if (key === 'awards' && cv.awards.length) {
        return `<section><h2>${escapeHtml(SECTION_LABELS.awards)}</h2><ul>${cv.awards
          .map(
            (a) =>
              `<li><strong>${escapeHtml(a.title)}</strong>${
                [a.issuer, a.date].filter(Boolean).length
                  ? ` — ${escapeHtml([a.issuer, a.date].filter(Boolean).join(' · '))}`
                  : ''
              }</li>`
          )
          .join('')}</ul></section>`;
      }
      if (key === 'custom' && cv.customItems.length) {
        return `<section><h2>${escapeHtml(cv.customSectionTitle || SECTION_LABELS.custom)}</h2>${cv.customItems
          .map(
            (c) =>
              `<div class="item"><div class="row"><strong>${escapeHtml(c.title)}</strong><span>${escapeHtml([c.subtitle, c.date].filter(Boolean).join(' · '))}</span></div><ul>${c.bullets
                .filter(Boolean)
                .map((b) => `<li>${escapeHtml(b)}</li>`)
                .join('')}</ul></div>`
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
  .headline { color: ${safeAccent}; font-weight: 600; margin-bottom: 6px; }
  .contact { font-size: 13px; color: #555; margin-bottom: 24px; }
  .meta { font-size: 12.5px; color: #555; margin-top: 2px; }
  h2 { font-size: 13px; text-transform: uppercase; letter-spacing: 0.08em; color: ${safeAccent}; border-bottom: 1.5px solid ${safeAccent}; padding-bottom: 4px; margin: 22px 0 10px; }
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

export function triggerBrowserPrintExport(paperSize: PaperSize, documentTitle: string): void {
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

  window.setTimeout(() => {
    window.print();
    window.setTimeout(() => {
      document.title = prevTitle;
    }, 300);
  }, 80);
}
