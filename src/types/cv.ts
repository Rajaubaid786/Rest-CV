export type SectionKey =
  | 'summary'
  | 'experience'
  | 'projects'
  | 'skills'
  | 'education'
  | 'certifications'
  | 'languages'
  | 'publications'
  | 'awards'
  | 'custom';

export interface PersonalInfo {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  website: string;
  linkedin: string;
  github: string;
  nationality?: string;
  workAuthorization?: string;
}

export interface ExperienceItem {
  id: string;
  company: string;
  role: string;
  location: string;
  startDate: string;
  endDate: string;
  current: boolean;
  bullets: string[];
  relevanceScore?: number;
}

export interface ProjectItem {
  id: string;
  name: string;
  role: string;
  link: string;
  date: string;
  description: string;
  technologies: string[];
  highlights: string[];
  relevanceScore?: number;
  featured?: boolean;
}

export interface SkillGroup {
  id: string;
  category: string;
  items: string[];
}

export interface EducationItem {
  id: string;
  institution: string;
  degree: string;
  field: string;
  location: string;
  startDate: string;
  endDate: string;
  gpa?: string;
  honors?: string;
}

export interface CertificationItem {
  id: string;
  name: string;
  issuer: string;
  date: string;
  credentialId?: string;
}

export interface LanguageItem {
  id: string;
  language: string;
  proficiency: string;
  cefr?: string;
}

export interface PublicationItem {
  id: string;
  title: string;
  venue: string;
  date: string;
  link?: string;
  summary?: string;
}

export interface AwardItem {
  id: string;
  title: string;
  issuer: string;
  date: string;
  details?: string;
}

export interface CustomSectionItem {
  id: string;
  title: string;
  subtitle?: string;
  date?: string;
  bullets: string[];
}

export interface CVData {
  personal: PersonalInfo;
  summary: string;
  experience: ExperienceItem[];
  projects: ProjectItem[];
  skills: SkillGroup[];
  education: EducationItem[];
  certifications: CertificationItem[];
  languages: LanguageItem[];
  publications: PublicationItem[];
  awards: AwardItem[];
  customSectionTitle: string;
  customItems: CustomSectionItem[];
  sectionOrder: SectionKey[];
  hiddenSections: SectionKey[];
}

export interface MasterProfile {
  id: string;
  name: string;
  focusRole: string;
  createdAt: string;
  updatedAt: string;
  cv: CVData;
}

export type ApplicationStatus = 'draft' | 'applied' | 'interview' | 'offer' | 'archived';
export type PaperSize = 'a4' | 'letter';
export type PageMode = 'single' | 'multi';
export type CoverLetterTone = 'concise' | 'narrative' | 'formal';

export interface SectionImpactScore {
  section: string;
  score: number;
  status: 'strong' | 'moderate' | 'needs_work';
  note: string;
}

export interface ATSOptimizationTip {
  id: string;
  priority: 'high' | 'medium' | 'low';
  category: 'keywords' | 'impact' | 'structure' | 'projects';
  title: string;
  detail: string;
  actionKeyword?: string;
}

export interface ATSReport {
  overallScore: number;
  keywordCoverage: number;
  quantifiedBulletRatio: number;
  actionVerbRatio: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  sectionScores: SectionImpactScore[];
  tips: ATSOptimizationTip[];
  jdWordCount: number;
  analyzedAt: string;
}

export interface CoverLetterData {
  tone: CoverLetterTone;
  recipient: string;
  subject: string;
  body: string;
  updatedAt: string;
}

export interface CVVersionSnapshot {
  id: string;
  label: string;
  createdAt: string;
  templateId: string;
  atsScore: number;
  cv: CVData;
  source: 'auto' | 'manual' | 'ai' | 'restore';
}

export interface TailoredApplication {
  id: string;
  profileId: string;
  company: string;
  roleTitle: string;
  jobDescription: string;
  status: ApplicationStatus;
  appliedAt?: string;
  notes: string;
  templateId: string;
  paperSize: PaperSize;
  pageMode?: PageMode;
  accentColor: string;
  fontScale: 'compact' | 'standard' | 'relaxed';
  tailoringMode: 'offline' | 'ai';
  cv: CVData;
  atsReport: ATSReport;
  coverLetter: CoverLetterData;
  versions: CVVersionSnapshot[];
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceState {
  schemaVersion: number;
  profiles: MasterProfile[];
  applications: TailoredApplication[];
  activeProfileId: string;
  activeApplicationId: string | null;
  aiPreference: 'offline' | 'ai';
  lastSavedAt: string;
}

export type TemplateCategory =
  | 'International'
  | 'Academic'
  | 'Minimal'
  | 'Executive'
  | 'Technical'
  | 'Creative';

export interface TemplateMeta {
  id: string;
  name: string;
  category: TemplateCategory;
  atsRating: 'ATS 100%' | 'ATS 95%' | 'ATS 90%';
  layoutType: 'single' | 'two-column-left' | 'two-column-right' | 'europass' | 'timeline' | 'banner';
  paperDefault: PaperSize;
  accentDefault: string;
  description: string;
  author: string;
  bestFor: string;
}

export const SECTION_LABELS: Record<SectionKey, string> = {
  summary: 'Professional Summary',
  experience: 'Work Experience',
  projects: 'Key Projects',
  skills: 'Skills & Technologies',
  education: 'Education',
  certifications: 'Certifications',
  languages: 'Languages',
  publications: 'Publications',
  awards: 'Awards & Honors',
  custom: 'Additional Section',
};

export const DEFAULT_SECTION_ORDER: SectionKey[] = [
  'summary',
  'experience',
  'projects',
  'skills',
  'education',
  'certifications',
  'languages',
  'publications',
  'awards',
  'custom',
];
