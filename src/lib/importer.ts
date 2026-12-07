import mammoth from 'mammoth';
import { CVData, DEFAULT_SECTION_ORDER, MasterProfile } from '../types/cv';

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
  const urlMatch = rawText.match(/https?:\/\/(?!(?:www\.)?(?:linkedin|github)\.com)[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\S*/i);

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
    { key: 'summary', re: /^(?:professional\s+)?(?:summary|profile|objective|about(?:\s+me)?)$/i },
    { key: 'experience', re: /^(?:work\s+|professional\s+)?(?:experience|employment(?:\s+history)?|career\s+history)$/i },
    { key: 'projects', re: /^(?:key\s+|selected\s+|personal\s+)?projects$/i },
    { key: 'skills', re: /^(?:technical\s+|core\s+)?(?:skills|technologies|competencies|skills\s*&\s*technologies)$/i },
    { key: 'education', re: /^education(?:\s*&\s*training)?$/i },
    { key: 'certifications', re: /^(?:certifications?|licenses?(?:\s*&\s*certifications?)?)$/i },
    { key: 'languages', re: /^languages?$/i },
    { key: 'publications', re: /^publications?$/i },
    { key: 'awards', re: /^(?:awards?|honors?(?:\s*&\s*awards?)?)$/i },
  ];

  const buckets: Record<string, string[]> = {};
  let currentSection = 'header';

  for (let i = 1; i < nonEmpty.length; i++) {
    const cleanHeader = nonEmpty[i].replace(/^#+\s*/, '').replace(/:$/, '').trim();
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
        const category = line.slice(0, colonIdx).replace(/^[-•*]\s*/, '').trim();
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
          .replace(/^[-•*]\s*/, '')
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
      const isBullet = /^[-•*–]\s+/.test(line);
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
        activeExp.bullets.push(line.replace(/^[-•*–]\s+/, '').trim());
      } else {
        // Likely role/company header line
        const dateRange = line.match(
          /((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|\d{4})\s*[-–—to]+\s*((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|\d{4}|Present|Current)/i
        );
        const stripped = dateRange ? line.replace(dateRange[0], '').trim() : line;
        const parts = stripped.split(/\s*[|—–@-]\s*/).filter(Boolean);

        // If previous entry has no bullets yet and this line looks like subtitle/dates, merge
        if (activeExp && activeExp.bullets.length === 0 && dateRange && !activeExp.startDate) {
          activeExp.startDate = dateRange[1];
          activeExp.endDate = dateRange[2];
          activeExp.current = /present|current/i.test(dateRange[2]);
          if (parts[0] && !activeExp.location) activeExp.location = parts[0];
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
      const isBullet = /^[-•*–]\s+/.test(line);
      if (isBullet && activeProj) {
        activeProj.highlights.push(line.replace(/^[-•*–]\s+/, '').trim());
      } else {
        const parts = line.split(/\s*[|—–]\s*/).filter(Boolean);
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
      if (/^[-•*]\s+/.test(line) && cv.education.length > 0) {
        const last = cv.education[cv.education.length - 1];
        last.honors = last.honors ? `${last.honors}; ${line.replace(/^[-•*]\s+/, '')}` : line.replace(/^[-•*]\s+/, '');
        return;
      }
      const dateMatch = line.match(/(\d{4})\s*[-–—]\s*(\d{4}|Present)/i);
      const parts = line.replace(dateMatch?.[0] || '', '').split(/\s*[|,—–]\s*/).filter(Boolean);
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
      const cleaned = line.replace(/^[-•*]\s+/, '');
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
      const cleaned = line.replace(/^[-•*]\s+/, '');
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
      const cleaned = line.replace(/^[-•*]\s+/, '');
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
  const parsed = JSON.parse(rawText);

  // Format 1: Rest CV MasterProfile
  if (parsed && parsed.cv && parsed.cv.personal) {
    const profile = parsed as MasterProfile;
    return {
      cv: {
        ...createEmptyCV(),
        ...profile.cv,
        sectionOrder: profile.cv.sectionOrder?.length ? profile.cv.sectionOrder : [...DEFAULT_SECTION_ORDER],
        hiddenSections: profile.cv.hiddenSections || [],
      },
      suggestedProfileName: profile.name,
    };
  }

  // Format 2: Rest CV CVData directly
  if (parsed && parsed.personal && Array.isArray(parsed.experience)) {
    return {
      cv: {
        ...createEmptyCV(),
        ...parsed,
        sectionOrder: parsed.sectionOrder?.length ? parsed.sectionOrder : [...DEFAULT_SECTION_ORDER],
        hiddenSections: parsed.hiddenSections || [],
      },
      suggestedProfileName: parsed.personal.headline || parsed.personal.fullName,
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

    return { cv, suggestedProfileName: parsed.basics.label || parsed.basics.name };
  }

  throw new Error('Unsupported JSON structure. Expected Rest CV or JSON Resume format.');
}

export async function parseDocxResumeFile(file: File): Promise<CVData> {
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });
  if (!result.value || result.value.trim().length < 10) {
    throw new Error('Could not extract readable text from this Word (.docx) file.');
  }
  return parseResumePlainText(result.value);
}
