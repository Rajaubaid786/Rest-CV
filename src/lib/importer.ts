import mammoth from 'mammoth';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { CVData, DEFAULT_SECTION_ORDER, MasterProfile } from '../types/cv';
import { MAX_UPLOAD_BYTES, normalizeCVData, safeJsonParse } from './sanitize';

const MAX_PDF_PAGES = 25;

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

export function createEmptyCV(fullName = 'Your Name'): CVData {
  return {
    personal: {
      fullName,
      headline: '',
      email: '',
      phone: '',
      location: '',
      website: '',
      linkedin: '',
      github: '',
    },
    summary: '',
    experience: [],
    projects: [],
    skills: [],
    education: [],
    certifications: [],
    languages: [],
    publications: [],
    awards: [],
    customSectionTitle: 'Additional Information',
    customItems: [],
    sectionOrder: [...DEFAULT_SECTION_ORDER],
    hiddenSections: [],
  };
}

export function parseResumePlainText(rawText: string): CVData {
  const cv = createEmptyCV();
  const lines = rawText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim());

  const nonEmpty = lines.filter(Boolean);
  if (nonEmpty.length === 0) return cv;

  // Extract contact links/email/phone from entire text
  const emailMatch = rawText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = rawText.match(/(\+?\d[\d\s().-]{7,18}\d)/);
  const linkedinMatch = rawText.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[A-Za-z0-9_-]+/i);
  const githubMatch = rawText.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/[A-Za-z0-9_-]+/i);
  const urlMatch = rawText.match(
    /https?:\/\/(?!(?:www\.)?(?:linkedin|github)\.com)[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\S*/i
  );

  cv.personal.fullName = nonEmpty[0].replace(/^#+\s*/, '').slice(0, 80);
  if (nonEmpty[1] && !nonEmpty[1].includes('@') && nonEmpty[1].length < 110) {
    cv.personal.headline = nonEmpty[1];
  }
  if (emailMatch) cv.personal.email = emailMatch[0];
  if (phoneMatch) cv.personal.phone = phoneMatch[0].trim();
  if (linkedinMatch) cv.personal.linkedin = linkedinMatch[0].replace(/^https?:\/\//, '');
  if (githubMatch) cv.personal.github = githubMatch[0].replace(/^https?:\/\//, '');
  if (urlMatch) cv.personal.website = urlMatch[0].replace(/^https?:\/\//, '');

  // Partition lines by common resume section headers
  const sectionMatchers: Array<{ key: string; re: RegExp }> = [
    { key: 'summary', re: /^(?:professional\s+|executive\s+)?(?:summary|profile|objective|about(?:\s+me)?)$/i },
    {
      key: 'experience',
      re: /^(?:work\s+|professional\s+|relevant\s+)?(?:experience|employment(?:\s+history)?|career\s+history)$/i,
    },
    { key: 'projects', re: /^(?:key\s+|selected\s+|personal\s+|notable\s+)?projects$/i },
    {
      key: 'skills',
      re: /^(?:technical\s+|core\s+|key\s+)?(?:skills|technologies|competencies|skills\s*&\s*technologies|tech\s+stack)$/i,
    },
    { key: 'education', re: /^education(?:\s*&\s*training)?$/i },
    { key: 'certifications', re: /^(?:certifications?|licenses?(?:\s*&\s*certifications?)?)$/i },
    { key: 'languages', re: /^languages?$/i },
    { key: 'publications', re: /^publications?$/i },
    { key: 'awards', re: /^(?:awards?|honors?(?:\s*&\s*awards?)?)$/i },
  ];

  const buckets: Record<string, string[]> = {};
  let currentSection = 'header';

  for (let i = 1; i < nonEmpty.length; i++) {
    const cleanHeader = nonEmpty[i]
      .replace(/^#+\s*/, '')
      .replace(/[:\-_]+$/, '')
      .trim();
    const matched = sectionMatchers.find((m) => m.re.test(cleanHeader));
    if (matched) {
      currentSection = matched.key;
      if (!buckets[currentSection]) buckets[currentSection] = [];
      continue;
    }
    if (!buckets[currentSection]) buckets[currentSection] = [];
    buckets[currentSection].push(nonEmpty[i]);
  }

  // Summary
  if (buckets.summary?.length) {
    cv.summary = buckets.summary.join(' ');
  }

  // Skills
  if (buckets.skills?.length) {
    buckets.skills.forEach((line, idx) => {
      const colonIdx = line.indexOf(':');
      if (colonIdx > 1 && colonIdx < 36) {
        const category = line.slice(0, colonIdx).replace(/^[-•*▪]\s*/, '').trim();
        const items = line
          .slice(colonIdx + 1)
          .split(/[,|•·]/)
          .map((s) => s.trim())
          .filter(Boolean);
        if (items.length > 0) {
          cv.skills.push({ id: uid('sk'), category, items });
        }
      } else {
        const items = line
          .replace(/^[-•*▪]\s*/, '')
          .split(/[,|•·]/)
          .map((s) => s.trim())
          .filter(Boolean);
        if (items.length > 0) {
          cv.skills.push({
            id: uid('sk'),
            category: idx === 0 ? 'Core Skills' : `Additional Skills ${idx + 1}`,
            items,
          });
        }
      }
    });
  }

  // Experience
  if (buckets.experience?.length) {
    let activeExp: CVData['experience'][number] | null = null;
    for (const line of buckets.experience) {
      const isBullet = /^[-•*–▪◦]\s+/.test(line);
      if (isBullet) {
        if (!activeExp) {
          activeExp = {
            id: uid('exp'),
            company: 'Organization',
            role: 'Role',
            location: '',
            startDate: '',
            endDate: '',
            current: false,
            bullets: [],
          };
          cv.experience.push(activeExp);
        }
        activeExp.bullets.push(line.replace(/^[-•*–▪◦]\s+/, '').trim());
      } else {
        const dateRange = line.match(
          /((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|\d{4})\s*[-–—to]+\s*((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|\d{4}|Present|Current)/i
        );
        const stripped = dateRange ? line.replace(dateRange[0], '').trim() : line;
        const parts = stripped.split(/\s*[|—–@·]\s*/).filter(Boolean);

        if (activeExp && activeExp.bullets.length === 0 && dateRange && !activeExp.startDate) {
          activeExp.startDate = dateRange[1];
          activeExp.endDate = dateRange[2];
          activeExp.current = /present|current/i.test(dateRange[2]);
          if (parts[0] && !activeExp.location) activeExp.location = parts[0];
        } else if (activeExp && activeExp.bullets.length > 0 && line.length > 90 && !dateRange) {
          // Long sentence without bullet symbol in PDF extraction -> treat as bullet
          activeExp.bullets.push(line);
        } else {
          activeExp = {
            id: uid('exp'),
            role: parts[0] || stripped || 'Role',
            company: parts[1] || 'Company',
            location: parts[2] || '',
            startDate: dateRange?.[1] || '',
            endDate: dateRange?.[2] || '',
            current: dateRange ? /present|current/i.test(dateRange[2]) : false,
            bullets: [],
          };
          cv.experience.push(activeExp);
        }
      }
    }
  }

  // Projects
  if (buckets.projects?.length) {
    let activeProj: CVData['projects'][number] | null = null;
    for (const line of buckets.projects) {
      const isBullet = /^[-•*–▪◦]\s+/.test(line);
      if (isBullet && activeProj) {
        activeProj.highlights.push(line.replace(/^[-•*–▪◦]\s+/, '').trim());
      } else if (activeProj && !activeProj.description && line.length > 65) {
        activeProj.description = line;
      } else {
        const parts = line.split(/\s*[|—–·]\s*/).filter(Boolean);
        activeProj = {
          id: uid('proj'),
          name: parts[0] || line,
          role: parts[1] || '',
          link: '',
          date: parts[2] || '',
          description: '',
          technologies: [],
          highlights: [],
        };
        cv.projects.push(activeProj);
      }
    }
  }

  // Education
  if (buckets.education?.length) {
    buckets.education.forEach((line) => {
      if (/^[-•*▪]\s+/.test(line) && cv.education.length > 0) {
        const last = cv.education[cv.education.length - 1];
        last.honors = last.honors
          ? `${last.honors}; ${line.replace(/^[-•*▪]\s+/, '')}`
          : line.replace(/^[-•*▪]\s+/, '');
        return;
      }
      const dateMatch = line.match(/(\d{4})\s*[-–—]\s*(\d{4}|Present)/i);
      const parts = line
        .replace(dateMatch?.[0] || '', '')
        .split(/\s*[|,—–·]\s*/)
        .filter(Boolean);
      cv.education.push({
        id: uid('edu'),
        institution: parts[0] || line,
        degree: parts[1] || '',
        field: parts[2] || '',
        location: '',
        startDate: dateMatch?.[1] || '',
        endDate: dateMatch?.[2] || '',
      });
    });
  }

  // Certifications
  if (buckets.certifications?.length) {
    buckets.certifications.forEach((line) => {
      const cleaned = line.replace(/^[-•*▪]\s+/, '');
      const parts = cleaned.split(/\s*[|—–-]\s*/).filter(Boolean);
      cv.certifications.push({
        id: uid('cert'),
        name: parts[0] || cleaned,
        issuer: parts[1] || '',
        date: parts[2] || '',
      });
    });
  }

  // Languages
  if (buckets.languages?.length) {
    buckets.languages
      .join(', ')
      .split(/[,|•·]/)
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((chunk) => {
        const m = chunk.match(/^([^(:-]+)(?:[:(-]\s*([^)]+)\)?)$/);
        cv.languages.push({
          id: uid('lang'),
          language: (m?.[1] || chunk).trim(),
          proficiency: (m?.[2] || 'Proficient').trim(),
        });
      });
  }

  // Publications
  if (buckets.publications?.length) {
    buckets.publications.forEach((line) => {
      const cleaned = line.replace(/^[-•*▪]\s+/, '');
      cv.publications.push({
        id: uid('pub'),
        title: cleaned,
        venue: '',
        date: '',
      });
    });
  }

  // Awards
  if (buckets.awards?.length) {
    buckets.awards.forEach((line) => {
      const cleaned = line.replace(/^[-•*▪]\s+/, '');
      cv.awards.push({
        id: uid('awd'),
        title: cleaned,
        issuer: '',
        date: '',
      });
    });
  }

  return cv;
}

export function parseResumeJSON(rawText: string): { cv: CVData; suggestedProfileName?: string } {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const parsed = safeJsonParse<any>(rawText);

  // Format 1: Rest CV MasterProfile
  if (parsed && parsed.cv && parsed.cv.personal) {
    const profile = parsed as MasterProfile;
    return {
      cv: normalizeCVData(profile.cv),
      suggestedProfileName: typeof profile.name === 'string' ? profile.name.slice(0, 60) : undefined,
    };
  }

  // Format 2: Rest CV CVData directly
  if (parsed && parsed.personal && Array.isArray(parsed.experience)) {
    const normalized = normalizeCVData(parsed);
    return {
      cv: normalized,
      suggestedProfileName: normalized.personal.headline || normalized.personal.fullName,
    };
  }

  // Format 3: Standard JSON Resume schema (jsonresume.org)
  if (parsed && parsed.basics) {
    const cv = createEmptyCV(parsed.basics.name || 'Imported Candidate');
    cv.personal.headline = parsed.basics.label || '';
    cv.personal.email = parsed.basics.email || '';
    cv.personal.phone = parsed.basics.phone || '';
    cv.personal.website = parsed.basics.url || parsed.basics.website || '';
    cv.personal.location = [parsed.basics.location?.city, parsed.basics.location?.countryCode]
      .filter(Boolean)
      .join(', ');
    cv.summary = parsed.basics.summary || '';

    if (Array.isArray(parsed.basics.profiles)) {
      for (const p of parsed.basics.profiles) {
        const net = String(p.network || '').toLowerCase();
        if (net.includes('linkedin')) cv.personal.linkedin = p.url || p.username || '';
        if (net.includes('github')) cv.personal.github = p.url || p.username || '';
      }
    }

    if (Array.isArray(parsed.work)) {
      cv.experience = parsed.work.map((w: Record<string, unknown>) => ({
        id: uid('exp'),
        company: String(w.name || w.company || ''),
        role: String(w.position || ''),
        location: String(w.location || ''),
        startDate: String(w.startDate || ''),
        endDate: String(w.endDate || 'Present'),
        current: !w.endDate,
        bullets: Array.isArray(w.highlights)
          ? w.highlights.map(String)
          : w.summary
            ? [String(w.summary)]
            : [],
      }));
    }

    if (Array.isArray(parsed.projects)) {
      cv.projects = parsed.projects.map((p: Record<string, unknown>) => ({
        id: uid('proj'),
        name: String(p.name || ''),
        role: Array.isArray(p.roles) ? p.roles.map(String).join(', ') : '',
        link: String(p.url || ''),
        date: String(p.startDate || ''),
        description: String(p.description || ''),
        technologies: Array.isArray(p.keywords) ? p.keywords.map(String) : [],
        highlights: Array.isArray(p.highlights) ? p.highlights.map(String) : [],
      }));
    }

    if (Array.isArray(parsed.skills)) {
      cv.skills = parsed.skills.map((s: Record<string, unknown>) => ({
        id: uid('sk'),
        category: String(s.name || 'Skills'),
        items: Array.isArray(s.keywords) ? s.keywords.map(String) : [],
      }));
    }

    if (Array.isArray(parsed.education)) {
      cv.education = parsed.education.map((e: Record<string, unknown>) => ({
        id: uid('edu'),
        institution: String(e.institution || ''),
        degree: String(e.studyType || ''),
        field: String(e.area || ''),
        location: '',
        startDate: String(e.startDate || ''),
        endDate: String(e.endDate || ''),
        gpa: e.score ? String(e.score) : undefined,
      }));
    }

    if (Array.isArray(parsed.languages)) {
      cv.languages = parsed.languages.map((l: Record<string, unknown>) => ({
        id: uid('lang'),
        language: String(l.language || ''),
        proficiency: String(l.fluency || ''),
      }));
    }

    return {
      cv: normalizeCVData(cv),
      suggestedProfileName:
        typeof parsed.basics.label === 'string' && parsed.basics.label
          ? parsed.basics.label.slice(0, 60)
          : typeof parsed.basics.name === 'string'
            ? parsed.basics.name.slice(0, 60)
            : undefined,
    };
  }

  throw new Error('Unsupported JSON structure. Expected Rest CV or JSON Resume format.');
}

export async function parseDocxResumeFile(file: File): Promise<CVData> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Word file exceeds the 10 MB limit. Please upload a smaller resume document.');
  }
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });
  if (!result.value || result.value.trim().length < 10) {
    throw new Error('Could not extract readable text from this Word (.docx) file.');
  }
  return normalizeCVData(parseResumePlainText(result.value));
}

interface PdfTextItemLike {
  str?: string;
  transform?: number[];
  hasEOL?: boolean;
}

export async function parsePdfResumeFile(file: File): Promise<CVData> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('PDF file exceeds the 10 MB limit. Please upload a smaller resume PDF.');
  }

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(arrayBuffer),
    useWorkerFetch: false,
  });

  const pdf = await loadingTask.promise;
  try {
    const pagesToRead = Math.min(pdf.numPages, MAX_PDF_PAGES);
    const pageTexts: string[] = [];

    for (let pageNum = 1; pageNum <= pagesToRead; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const textContent = await page.getTextContent();
      const rows = new Map<number, Array<{ x: number; text: string }>>();

      for (const rawItem of textContent.items) {
        const item = rawItem as PdfTextItemLike;
        const str = (item.str || '').trim();
        if (!str) continue;
        const x = item.transform?.[4] ?? 0;
        const y = item.transform?.[5] ?? 0;
        // Bucket text runs within ~4pt vertical tolerance onto the same line
        const yKey = Math.round(y / 4) * 4;
        const bucket = rows.get(yKey);
        if (bucket) {
          bucket.push({ x, text: str });
        } else {
          rows.set(yKey, [{ x, text: str }]);
        }
      }

      const sortedLines = Array.from(rows.entries())
        .sort((a, b) => b[0] - a[0])
        .map(([, items]) =>
          items
            .sort((a, b) => a.x - b.x)
            .map((it) => it.text)
            .join(' ')
            .replace(/\s{2,}/g, ' ')
            .trim()
        )
        .filter(Boolean);

      pageTexts.push(sortedLines.join('\n'));
    }

    const fullText = pageTexts.join('\n\n').trim();
    if (fullText.length < 15) {
      throw new Error(
        'This PDF appears to be an image scan with no selectable text. Paste your resume text directly or upload a text-based PDF/DOCX.'
      );
    }

    return normalizeCVData(parseResumePlainText(fullText));
  } finally {
    await loadingTask.destroy();
  }
}
