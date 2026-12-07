import { DEFAULT_SECTION_ORDER, MasterProfile, WorkspaceState } from '../types/cv';

export const SAMPLE_PROFILES: MasterProfile[] = [
  {
    id: 'prof-fullstack-1',
    name: 'Full-Stack Software Engineer',
    focusRole: 'Senior Full-Stack & Platform Engineer',
    createdAt: '2026-10-12T09:30:00.000Z',
    updatedAt: '2026-12-01T14:20:00.000Z',
    cv: {
      personal: {
        fullName: 'Nadia Al-Mansoor',
        headline: 'Senior Full-Stack Engineer · Distributed Web Systems & TypeScript',
        email: 'nadia.almansoor@example.dev',
        phone: '+49 176 4820 9134',
        location: 'Berlin, Germany (EU Work Permit)',
        website: 'nadia.dev',
        linkedin: 'linkedin.com/in/nadia-almansoor',
        github: 'github.com/nadia-almansoor',
        nationality: 'German / Jordanian',
        workAuthorization: 'EU Citizen / Unrestricted',
      },
      summary:
        'Full-stack software engineer with 7+ years building resilient TypeScript, React, Node.js, and PostgreSQL platforms for high-throughput SaaS and fintech teams. Proven record cutting API p95 latency by 48%, leading frontend architecture migrations, and shipping accessible customer-facing products end to end.',
      experience: [
        {
          id: 'exp-1',
          company: 'Nordledger Financial Technologies',
          role: 'Senior Full-Stack Engineer',
          location: 'Berlin, Germany',
          startDate: 'Mar 2023',
          endDate: 'Present',
          current: true,
          bullets: [
            'Architected a multi-tenant treasury dashboard in React, TypeScript, and Node.js serving 42,000+ monthly business accounts with 99.97% uptime.',
            'Reduced API p95 response times by 48% (from 620ms to 320ms) by introducing PostgreSQL composite indexing, Redis read-through caching, and cursor pagination.',
            'Led design-system unification across 4 product squads, reducing frontend bundle size by 34% and accelerating feature delivery by 28%.',
            'Mentored 5 mid-level engineers through RFC reviews, automated CI/CD quality gates (GitHub Actions, Playwright), and on-call incident playbooks.',
          ],
        },
        {
          id: 'exp-2',
          company: 'Klara Mobility GmbH',
          role: 'Full-Stack Software Engineer',
          location: 'Munich, Germany',
          startDate: 'Jun 2020',
          endDate: 'Feb 2023',
          current: false,
          bullets: [
            'Built real-time fleet telemetry and dispatch workflows using GraphQL, WebSockets, Express, and Docker on AWS ECS.',
            'Automated invoice reconciliation pipelines processing EUR 18M annually, eliminating 22 hours/week of manual finance operations.',
            'Implemented WCAG 2.1 AA accessibility compliance and mobile-first responsive layouts, increasing mobile operator task completion by 31%.',
          ],
        },
        {
          id: 'exp-3',
          company: 'Vektor Labs',
          role: 'Software Engineer',
          location: 'Remote',
          startDate: 'Aug 2018',
          endDate: 'May 2020',
          current: false,
          bullets: [
            'Developed REST APIs in Node.js and Python FastAPI integrating Stripe billing, OAuth2 SSO, and automated PDF reporting.',
            'Improved automated test coverage from 41% to 88% with Jest and Vitest, cutting production regressions by 55%.',
          ],
        },
      ],
      projects: [
        {
          id: 'proj-1',
          name: 'OpenLedger Sync',
          role: 'Creator & Maintainer',
          link: 'github.com/nadia-almansoor/openledger-sync',
          date: '2025',
          description:
            'Local-first TypeScript accounting sync engine with offline IndexedDB persistence, deterministic conflict resolution, and CSV/PDF export.',
          technologies: ['TypeScript', 'React', 'IndexedDB', 'Node.js', 'PostgreSQL', 'Docker'],
          highlights: [
            'Adopted by 1,400+ open-source developers with 38 community contributors and zero external database dependencies.',
            'Engineered streaming export workers capable of generating 5,000-row compliant audit reports in under 1.2 seconds.',
          ],
          featured: true,
        },
        {
          id: 'proj-2',
          name: 'EdgeTrace Profiler',
          role: 'Lead Developer',
          link: 'github.com/nadia-almansoor/edgetrace',
          date: '2024',
          description:
            'Lightweight OpenTelemetry trace visualizer for microservices that surfaces N+1 SQL bottlenecks in real time.',
          technologies: ['Go', 'TypeScript', 'Tailwind CSS', 'OpenTelemetry', 'Redis'],
          highlights: [
            'Cut root-cause diagnosis time by 60% across staging clusters during high-load payment settlement benchmarks.',
          ],
          featured: true,
        },
        {
          id: 'proj-3',
          name: 'A11y Audit CLI',
          role: 'Core Contributor',
          link: 'github.com/nadia-almansoor/a11y-cli',
          date: '2023',
          description:
            'Zero-config GitHub Actions CLI checking color contrast, keyboard navigation traps, and semantic ARIA landmarks on pull requests.',
          technologies: ['Node.js', 'Playwright', 'TypeScript', 'GitHub Actions'],
          highlights: [
            'Integrated into 90+ CI pipelines to enforce WCAG AA regressions before merge.',
          ],
        },
      ],
      skills: [
        {
          id: 'sk-1',
          category: 'Languages',
          items: ['TypeScript', 'JavaScript (ES2023)', 'Python', 'SQL', 'Go', 'HTML5', 'CSS3'],
        },
        {
          id: 'sk-2',
          category: 'Frontend & UI',
          items: ['React', 'Next.js', 'Tailwind CSS', 'Vite', 'Design Systems', 'WCAG Accessibility', 'Web Performance'],
        },
        {
          id: 'sk-3',
          category: 'Backend & Data',
          items: ['Node.js', 'Express', 'PostgreSQL', 'Redis', 'GraphQL', 'REST APIs', 'FastAPI', 'Prisma'],
        },
        {
          id: 'sk-4',
          category: 'Cloud & DevOps',
          items: ['AWS (ECS, S3, RDS)', 'Docker', 'Kubernetes', 'GitHub Actions', 'CI/CD', 'OpenTelemetry', 'Linux'],
        },
      ],
      education: [
        {
          id: 'edu-1',
          institution: 'Technical University of Munich (TUM)',
          degree: 'M.Sc.',
          field: 'Computer Science (Distributed Systems)',
          location: 'Munich, Germany',
          startDate: '2016',
          endDate: '2018',
          gpa: '1.3 (German Scale)',
          honors: 'Dean’s Merit Scholarship; Thesis on CRDT synchronization in offline web apps',
        },
        {
          id: 'edu-2',
          institution: 'University of Jordan',
          degree: 'B.Sc.',
          field: 'Software Engineering',
          location: 'Amman, Jordan',
          startDate: '2012',
          endDate: '2016',
          gpa: '3.88 / 4.0',
          honors: 'First Class Honors',
        },
      ],
      certifications: [
        {
          id: 'cert-1',
          name: 'AWS Certified Solutions Architect – Associate',
          issuer: 'Amazon Web Services',
          date: '2024',
          credentialId: 'AWS-SAA-94821',
        },
        {
          id: 'cert-2',
          name: 'Certified Kubernetes Application Developer (CKAD)',
          issuer: 'Cloud Native Computing Foundation',
          date: '2023',
        },
      ],
      languages: [
        { id: 'lang-1', language: 'English', proficiency: 'Fluent / Bilingual', cefr: 'C2' },
        { id: 'lang-2', language: 'German', proficiency: 'Professional Working', cefr: 'C1' },
        { id: 'lang-3', language: 'Arabic', proficiency: 'Native', cefr: 'Native' },
      ],
      publications: [
        {
          id: 'pub-1',
          title: 'Deterministic Conflict Resolution for Local-First Browser Financial Ledgers',
          venue: 'EuroSys Workshop on Edge & Browser Systems',
          date: '2024',
          summary: 'Benchmarked hybrid logical clocks and IndexedDB snapshotting under intermittent connectivity.',
        },
      ],
      awards: [
        {
          id: 'awd-1',
          title: 'Engineering Excellence Award',
          issuer: 'Nordledger Financial Technologies',
          date: '2024',
          details: 'Recognized for zero-downtime PostgreSQL 16 migration across 14 regional shards.',
        },
      ],
      customSectionTitle: 'Open-Source & Community',
      customItems: [
        {
          id: 'cust-1',
          title: 'Berlin TypeScript Meetup',
          subtitle: 'Co-Organizer & Speaker',
          date: '2023 – Present',
          bullets: [
            'Host quarterly workshops on accessible frontend engineering, offline-first architecture, and automated testing.',
          ],
        },
      ],
      sectionOrder: [...DEFAULT_SECTION_ORDER],
      hiddenSections: [],
    },
  },
  {
    id: 'prof-research-2',
    name: 'Applied ML & Academic Research',
    focusRole: 'Research Engineer / Applied Scientist',
    createdAt: '2026-11-04T11:00:00.000Z',
    updatedAt: '2026-11-29T16:45:00.000Z',
    cv: {
      personal: {
        fullName: 'Nadia Al-Mansoor',
        headline: 'Applied ML & Systems Researcher · NLP Evaluation & Efficient Inference',
        email: 'nadia.almansoor@example.dev',
        phone: '+49 176 4820 9134',
        location: 'Berlin, Germany',
        website: 'nadia.dev/research',
        linkedin: 'linkedin.com/in/nadia-almansoor',
        github: 'github.com/nadia-almansoor',
        nationality: 'German / Jordanian',
        workAuthorization: 'EU Citizen / Unrestricted',
      },
      summary:
        'Applied researcher combining distributed systems rigor with Python, PyTorch, and deterministic NLP retrieval pipelines. Focused on low-latency evaluation harnesses, structured information extraction, and reproducible open-source benchmarks.',
      experience: [
        {
          id: 'exp-r1',
          company: 'Nordledger Applied Intelligence Group',
          role: 'Staff Systems & ML Engineer',
          location: 'Berlin, Germany',
          startDate: 'Mar 2023',
          endDate: 'Present',
          current: true,
          bullets: [
            'Designed hybrid BM25 + semantic embedding document classification pipelines processing 2.4M financial filings/month at 96.4% F1.',
            'Built deterministic evaluation suites in Python and PyTorch measuring calibration drift and hallucination rates across model upgrades.',
            'Cut inference compute spend by 41% via quantized ONNX runtimes and request batching.',
          ],
        },
        {
          id: 'exp-r2',
          company: 'TUM Chair of Distributed Systems',
          role: 'Graduate Research Assistant',
          location: 'Munich, Germany',
          startDate: 'Oct 2017',
          endDate: 'Sep 2018',
          current: false,
          bullets: [
            'Co-authored reproducible benchmarks evaluating fault-tolerant state replication under high network jitter.',
            'Taught weekly graduate lab sessions for 85 students covering algorithms, Linux internals, and statistical benchmarking.',
          ],
        },
      ],
      projects: [
        {
          id: 'proj-r1',
          name: 'LexRank-JS',
          role: 'Author',
          link: 'github.com/nadia-almansoor/lexrank-js',
          date: '2025',
          description:
            'Browser-native TF-IDF and extractive keyword matching engine requiring zero cloud GPU calls.',
          technologies: ['TypeScript', 'Python', 'NLP', 'WebAssembly', 'ONNX'],
          highlights: [
            'Processes 10,000-word technical documents in 14ms with 94% precision against curated domain taxonomies.',
          ],
          featured: true,
        },
      ],
      skills: [
        {
          id: 'skr-1',
          category: 'ML & NLP',
          items: ['Python', 'PyTorch', 'scikit-learn', 'Information Retrieval', 'TF-IDF / BM25', 'ONNX', 'Evaluation Harnesses'],
        },
        {
          id: 'skr-2',
          category: 'Systems & Engineering',
          items: ['TypeScript', 'PostgreSQL', 'Docker', 'CUDA Basics', 'Linux', 'LaTeX', 'Git'],
        },
      ],
      education: [
        {
          id: 'edur-1',
          institution: 'Technical University of Munich (TUM)',
          degree: 'M.Sc.',
          field: 'Computer Science',
          location: 'Munich, Germany',
          startDate: '2016',
          endDate: '2018',
          gpa: '1.3',
          honors: 'Summa Cum Laude Thesis',
        },
      ],
      certifications: [],
      languages: [
        { id: 'langr-1', language: 'English', proficiency: 'C2 Fluent', cefr: 'C2' },
        { id: 'langr-2', language: 'German', proficiency: 'C1 Professional', cefr: 'C1' },
      ],
      publications: [
        {
          id: 'pubr-1',
          title: 'Hybrid Lexical-Neural Retrieval for Structured Document Parsing Under Strict Latency Budgets',
          venue: 'ACL Industry Track (Preprint)',
          date: '2025',
          summary: 'Demonstrates 3.4x latency reduction while preserving recall on noisy multi-column documents.',
        },
        {
          id: 'pubr-2',
          title: 'Deterministic Conflict Resolution for Local-First Browser Financial Ledgers',
          venue: 'EuroSys Workshop on Edge & Browser Systems',
          date: '2024',
        },
      ],
      awards: [
        {
          id: 'awdr-1',
          title: 'Best Open-Source Evaluation Benchmark',
          issuer: 'Berlin Applied AI Symposium',
          date: '2025',
        },
      ],
      customSectionTitle: 'Peer Reviewing & Teaching',
      customItems: [
        {
          id: 'custr-1',
          title: 'Program Committee Reviewer',
          subtitle: 'EuroSys Artifact Evaluation & EMNLP Industry Track',
          date: '2024 – 2026',
          bullets: ['Reviewed 12+ artifacts for reproducibility, runtime stability, and documentation rigor.'],
        },
      ],
      sectionOrder: [
        'summary',
        'education',
        'publications',
        'experience',
        'projects',
        'skills',
        'awards',
        'languages',
        'custom',
        'certifications',
      ],
      hiddenSections: ['certifications'],
    },
  },
];

export const SAMPLE_JD = `Senior Full-Stack Engineer — Platform & Design Systems (Berlin / Hybrid)
Company: Veridian Cloud Systems

About the Role:
We are looking for a Senior Full-Stack Engineer to lead architecture across our customer-facing TypeScript, React, and Node.js platform. You will partner closely with product designers and infrastructure engineers to ship accessible, high-performance web applications backed by PostgreSQL and Redis.

Key Responsibilities:
- Architect and maintain scalable React + TypeScript frontend applications and shared design systems with WCAG accessibility compliance.
- Build low-latency REST and GraphQL APIs in Node.js with PostgreSQL query optimization and Redis caching.
- Champion automated testing (Playwright, Vitest/Jest), CI/CD pipelines (GitHub Actions), and observability (OpenTelemetry).
- Mentor engineers via RFC design reviews and lead end-to-end project delivery in an agile product team.

Required Qualifications:
- 5+ years of production experience with TypeScript, React, and Node.js.
- Strong experience optimizing PostgreSQL databases, caching strategies, and distributed web performance.
- Hands-on familiarity with Docker, AWS, CI/CD automation, and clean API design.
- Track record of open-source contributions, local-first web apps, or developer tooling is a strong plus.`;

export function createInitialWorkspace(): WorkspaceState {
  const now = new Date().toISOString();
  return {
    schemaVersion: 1,
    profiles: SAMPLE_PROFILES,
    applications: [],
    activeProfileId: SAMPLE_PROFILES[0].id,
    activeApplicationId: null,
    aiPreference: 'offline',
    lastSavedAt: now,
  };
}
