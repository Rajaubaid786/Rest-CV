import {
  CVData,
  DEFAULT_SECTION_ORDER,
  SectionKey,
} from '../types/cv';

const VALID_SECTION_KEYS = new Set<SectionKey>(DEFAULT_SECTION_ORDER);
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const UNSAFE_PROTOCOLS_RE = /^\s*(?:javascript|data|vbscript|file):/i;
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

/**
 * Strictly validates a 6-digit hex color string to prevent CSS / style injection.
 */
export function sanitizeHexColor(color: unknown, fallback = '#1F513F'): string {
  if (typeof color === 'string') {
    const trimmed = color.trim();
    if (HEX_COLOR_RE.test(trimmed)) {
      return trimmed.toUpperCase();
    }
  }
  return fallback;
}

/**
 * Sanitizes a user-supplied URL or handle string so dangerous protocols
 * (javascript:, data:, vbscript:, file:) can never enter exported links or state.
 */
export function sanitizeUrlText(raw: unknown, maxLen = 240): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
  if (!cleaned) return '';
  if (UNSAFE_PROTOCOLS_RE.test(cleaned)) {
    return '';
  }
  return cleaned;
}

/**
 * Safely parses JSON while stripping prototype-polluting keys.
 */
export function safeJsonParse<T = unknown>(raw: string): T {
  return JSON.parse(raw, (key, value) => {
    if (DANGEROUS_KEYS.has(key)) {
      return undefined;
    }
    return value;
  }) as T;
}

function asStr(val: unknown, maxLen = 4000): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').slice(0, maxLen);
}

function asStrArray(val: unknown, maxItems = 60, maxItemLen = 600): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .slice(0, maxItems)
    .map((item) => asStr(typeof item === 'string' ? item : String(item ?? ''), maxItemLen))
    .filter((s) => s.length > 0);
}

function safeId(val: unknown, prefix: string, index: number): string {
  const s = asStr(val, 64).trim();
  return s || `${prefix}-${index + 1}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Deeply validates and normalizes an untrusted CVData object so missing arrays,
 * wrong field types, invalid section keys, or unsafe URLs cannot crash or poison state.
 */
export function normalizeCVData(raw: unknown): CVData {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const rawPersonal =
    obj.personal && typeof obj.personal === 'object'
      ? (obj.personal as Record<string, unknown>)
      : {};

  const rawOrder = Array.isArray(obj.sectionOrder) ? obj.sectionOrder : [];
  const validOrder: SectionKey[] = [];
  const seenOrder = new Set<SectionKey>();
  for (const k of rawOrder) {
    if (typeof k === 'string' && VALID_SECTION_KEYS.has(k as SectionKey) && !seenOrder.has(k as SectionKey)) {
      validOrder.push(k as SectionKey);
      seenOrder.add(k as SectionKey);
    }
  }
  for (const fallbackKey of DEFAULT_SECTION_ORDER) {
    if (!seenOrder.has(fallbackKey)) {
      validOrder.push(fallbackKey);
      seenOrder.add(fallbackKey);
    }
  }

  const rawHidden = Array.isArray(obj.hiddenSections) ? obj.hiddenSections : [];
  const hiddenSections = Array.from(
    new Set(
      rawHidden.filter((k): k is SectionKey => typeof k === 'string' && VALID_SECTION_KEYS.has(k as SectionKey))
    )
  );

  const experience = Array.isArray(obj.experience)
    ? obj.experience.slice(0, 40).map((item, idx) => {
        const e = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
        return {
          id: safeId(e.id, 'exp', idx),
          company: asStr(e.company, 160),
          role: asStr(e.role, 160),
          location: asStr(e.location, 120),
          startDate: asStr(e.startDate, 40),
          endDate: asStr(e.endDate, 40),
          current: Boolean(e.current),
          bullets: asStrArray(e.bullets, 20, 600),
        };
      })
    : [];

  const projects = Array.isArray(obj.projects)
    ? obj.projects.slice(0, 30).map((item, idx) => {
        const p = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
        return {
          id: safeId(p.id, 'proj', idx),
          name: asStr(p.name, 160),
          role: asStr(p.role, 120),
          link: sanitizeUrlText(p.link),
          date: asStr(p.date, 40),
          description: asStr(p.description, 1000),
          technologies: asStrArray(p.technologies, 30, 60),
          highlights: asStrArray(p.highlights, 15, 500),
          featured: Boolean(p.featured),
        };
      })
    : [];

  const skills = Array.isArray(obj.skills)
    ? obj.skills.slice(0, 25).map((item, idx) => {
        const s = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
        return {
          id: safeId(s.id, 'sk', idx),
          category: asStr(s.category, 80) || 'Skills',
          items: asStrArray(s.items, 60, 80),
        };
      })
    : [];

  const education = Array.isArray(obj.education)
    ? obj.education.slice(0, 20).map((item, idx) => {
        const ed = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
        return {
          id: safeId(ed.id, 'edu', idx),
          institution: asStr(ed.institution, 180),
          degree: asStr(ed.degree, 120),
          field: asStr(ed.field, 140),
          location: asStr(ed.location, 120),
          startDate: asStr(ed.startDate, 40),
          endDate: asStr(ed.endDate, 40),
          gpa: asStr(ed.gpa, 40) || undefined,
          honors: asStr(ed.honors, 240) || undefined,
        };
      })
    : [];

  const certifications = Array.isArray(obj.certifications)
    ? obj.certifications.slice(0, 30).map((item, idx) => {
        const c = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
        return {
          id: safeId(c.id, 'cert', idx),
          name: asStr(c.name, 180),
          issuer: asStr(c.issuer, 140),
          date: asStr(c.date, 40),
          credentialId: asStr(c.credentialId, 100) || undefined,
        };
      })
    : [];

  const languages = Array.isArray(obj.languages)
    ? obj.languages.slice(0, 20).map((item, idx) => {
        const l = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
        return {
          id: safeId(l.id, 'lang', idx),
          language: asStr(l.language, 80),
          proficiency: asStr(l.proficiency, 80),
          cefr: asStr(l.cefr, 16) || undefined,
        };
      })
    : [];

  const publications = Array.isArray(obj.publications)
    ? obj.publications.slice(0, 30).map((item, idx) => {
        const p = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
        return {
          id: safeId(p.id, 'pub', idx),
          title: asStr(p.title, 260),
          venue: asStr(p.venue, 180),
          date: asStr(p.date, 40),
          link: sanitizeUrlText(p.link) || undefined,
          summary: asStr(p.summary, 500) || undefined,
        };
      })
    : [];

  const awards = Array.isArray(obj.awards)
    ? obj.awards.slice(0, 30).map((item, idx) => {
        const a = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
        return {
          id: safeId(a.id, 'awd', idx),
          title: asStr(a.title, 180),
          issuer: asStr(a.issuer, 140),
          date: asStr(a.date, 40),
          details: asStr(a.details, 300) || undefined,
        };
      })
    : [];

  const customItems = Array.isArray(obj.customItems)
    ? obj.customItems.slice(0, 25).map((item, idx) => {
        const c = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
        return {
          id: safeId(c.id, 'cust', idx),
          title: asStr(c.title, 180),
          subtitle: asStr(c.subtitle, 160) || undefined,
          date: asStr(c.date, 40) || undefined,
          bullets: asStrArray(c.bullets, 15, 500),
        };
      })
    : [];

  return {
    personal: {
      fullName: asStr(rawPersonal.fullName, 120) || 'Your Name',
      headline: asStr(rawPersonal.headline, 200),
      email: asStr(rawPersonal.email, 160),
      phone: asStr(rawPersonal.phone, 60),
      location: asStr(rawPersonal.location, 140),
      website: sanitizeUrlText(rawPersonal.website),
      linkedin: sanitizeUrlText(rawPersonal.linkedin),
      github: sanitizeUrlText(rawPersonal.github),
      nationality: asStr(rawPersonal.nationality, 80) || undefined,
      workAuthorization: asStr(rawPersonal.workAuthorization, 120) || undefined,
    },
    summary: asStr(obj.summary, 3000),
    experience,
    projects,
    skills,
    education,
    certifications,
    languages,
    publications,
    awards,
    customSectionTitle: asStr(obj.customSectionTitle, 80) || 'Additional Information',
    customItems,
    sectionOrder: validOrder,
    hiddenSections,
  };
}
