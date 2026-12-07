import {
  ATSOptimizationTip,
  ATSReport,
  CoverLetterData,
  CoverLetterTone,
  CVData,
  SectionImpactScore,
} from '../types/cv';

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'your', 'will', 'have', 'are', 'you',
  'our', 'their', 'they', 'been', 'were', 'was', 'about', 'into', 'over', 'such', 'more',
  'than', 'then', 'when', 'where', 'what', 'which', 'who', 'how', 'can', 'could', 'should',
  'would', 'must', 'may', 'might', 'also', 'well', 'very', 'just', 'like', 'some', 'many',
  'most', 'other', 'each', 'both', 'all', 'any', 'not', 'but', 'out', 'use', 'using', 'used',
  'work', 'working', 'team', 'teams', 'role', 'position', 'company', 'looking', 'seeking',
  'join', 'strong', 'experience', 'years', 'plus', 'ability', 'skills', 'knowledge', 'including',
  'across', 'within', 'through', 'between', 'ensure', 'support', 'help', 'make', 'new', 'high',
  'best', 'good', 'great', 'based', 'related', 'preferred', 'required', 'qualifications',
  'responsibilities', 'requirements', 'benefits', 'equal', 'opportunity', 'employer', 'hybrid',
  'remote', 'onsite', 'full', 'time', 'part', 'senior', 'junior', 'lead', 'staff', 'principal',
]);

const KNOWN_MULTIWORD_TERMS = [
  'design systems', 'ci/cd', 'github actions', 'gitlab ci', 'rest api', 'rest apis',
  'machine learning', 'deep learning', 'natural language processing', 'computer vision',
  'distributed systems', 'cloud native', 'data engineering', 'data science', 'data analysis',
  'product management', 'project management', 'agile methodologies', 'scrum master',
  'wcag accessibility', 'web performance', 'unit testing', 'integration testing',
  'end-to-end testing', 'system design', 'api design', 'microservices architecture',
  'query optimization', 'sql optimization', 'local-first', 'open source', 'open-source',
  'developer tooling', 'technical leadership', 'cross-functional', 'stakeholder management',
  'financial modeling', 'risk management', 'clinical research', 'regulatory compliance',
  'legal research', 'due diligence', 'public policy', 'grant writing', 'peer review',
  'react native', 'tailwind css', 'node.js', 'next.js', 'vue.js', 'angular', 'spring boot',
  'ruby on rails', 'asp.net', 'google cloud', 'amazon web services', 'microsoft azure',
  'apache kafka', 'apache spark', 'power bi', 'scikit-learn', 'hugging face', 'rfc reviews',
];

const KNOWN_SINGLE_SKILLS = new Set([
  'typescript', 'javascript', 'python', 'java', 'golang', 'go', 'rust', 'c++', 'c#', 'sql',
  'nosql', 'graphql', 'html', 'html5', 'css', 'css3', 'react', 'redux', 'nextjs', 'vite',
  'vue', 'svelte', 'angular', 'tailwind', 'sass', 'webpack', 'nodejs', 'express', 'nestjs',
  'fastapi', 'django', 'flask', 'postgresql', 'postgres', 'mysql', 'mongodb', 'redis',
  'elasticsearch', 'sqlite', 'prisma', 'drizzle', 'docker', 'kubernetes', 'terraform',
  'ansible', 'aws', 'gcp', 'azure', 'linux', 'nginx', 'opentelemetry', 'prometheus',
  'grafana', 'datadog', 'playwright', 'cypress', 'jest', 'vitest', 'storybook', 'figma',
  'wcag', 'accessibility', 'a11y', 'oauth', 'oauth2', 'sso', 'jwt', 'stripe', 'websockets',
  'grpc', 'kafka', 'rabbitmq', 'airflow', 'dbt', 'snowflake', 'bigquery', 'tableau',
  'pytorch', 'tensorflow', 'onnx', 'nlp', 'llm', 'rag', 'embeddings', 'latex', 'git',
  'agile', 'scrum', 'kanban', 'jira', 'confluence', 'salesforce', 'sap', 'excel', 'r',
  'matlab', 'stata', 'spss', 'hipaa', 'gdpr', 'iso', 'soc2', 'security', 'caching',
  'observability', 'telemetry', 'microservices', 'serverless', 'indexeddb', 'webassembly',
]);

const STRONG_ACTION_VERBS = new Set([
  'architected', 'built', 'led', 'designed', 'engineered', 'developed', 'launched', 'shipped',
  'reduced', 'increased', 'improved', 'automated', 'optimized', 'scaled', 'migrated',
  'delivered', 'implemented', 'created', 'spearheaded', 'established', 'streamlined',
  'accelerated', 'mentored', 'directed', 'orchestrated', 'transformed', 'pioneered',
  'cut', 'eliminated', 'authored', 'co-authored', 'published', 'researched', 'analyzed',
  'managed', 'negotiated', 'audited', 'secured', 'unified', 'refactored', 'deployed',
  'resolved', 'strengthened', 'expanded', 'drove', 'championed', 'formulated',
]);

function normalizeText(text: string): string {
  return text.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"');
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsKeyword(haystackLower: string, keyword: string): boolean {
  const kw = keyword.toLowerCase().trim();
  if (!kw) return false;
  // Handle special tokens like c++, c#, node.js, ci/cd
  if (/[^a-z0-9\s]/.test(kw)) {
    return haystackLower.includes(kw);
  }
  const re = new RegExp(`\\b${escapeRegex(kw)}\\b`, 'i');
  return re.test(haystackLower);
}

export function extractJDKeywords(jobDescription: string, maxKeywords = 24): string[] {
  const lower = normalizeText(jobDescription);
  const foundMap = new Map<string, { display: string; score: number }>();

  // 1. Detect known multi-word domain phrases first
  for (const phrase of KNOWN_MULTIWORD_TERMS) {
    if (containsKeyword(lower, phrase)) {
      const display = phrase
        .split(' ')
        .map((w) => (w === 'ci/cd' ? 'CI/CD' : w === 'wcag' ? 'WCAG' : w === 'sql' ? 'SQL' : w === 'api' ? 'API' : w === 'apis' ? 'APIs' : w === 'rfc' ? 'RFC' : w.charAt(0).toUpperCase() + w.slice(1)))
        .join(' ');
      foundMap.set(phrase, { display, score: 12 });
    }
  }

  // 2. Tokenize single words & technical tokens (preserving C++, C#, Node.js, CI/CD, Next.js)
  const rawTokens = jobDescription.match(/[A-Za-z][A-Za-z0-9+#./-]{1,28}/g) || [];
  const freq = new Map<string, { count: number; original: string }>();

  for (const raw of rawTokens) {
    const cleaned = raw.replace(/^[./-]+|[.,;:!?/()-]+$/g, '');
    if (cleaned.length < 2) continue;
    const key = cleaned.toLowerCase();
    if (STOP_WORDS.has(key)) continue;

    const existing = freq.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      freq.set(key, { count: 1, original: cleaned });
    }
  }

  for (const [key, info] of freq.entries()) {
    const isKnown = KNOWN_SINGLE_SKILLS.has(key) || KNOWN_SINGLE_SKILLS.has(key.replace(/\./g, ''));
    const hasCapsOrTechShape = /[A-Z]{2,}|[+#.]/.test(info.original);
    if (isKnown || hasCapsOrTechShape || info.count >= 2) {
      // Avoid duplicating terms already captured in multi-word phrases unless high-value
      const score = (isKnown ? 10 : 0) + (hasCapsOrTechShape ? 4 : 0) + info.count * 2.5;
      const existing = foundMap.get(key);
      if (!existing || score > existing.score) {
        const display =
          info.original === info.original.toLowerCase() && info.original.length > 3
            ? info.original.charAt(0).toUpperCase() + info.original.slice(1)
            : info.original;
        foundMap.set(key, { display, score });
      }
    }
  }

  return Array.from(foundMap.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, maxKeywords)
    .map((x) => x.display);
}

function getAllCVText(cv: CVData): string {
  const parts: string[] = [
    cv.personal.headline,
    cv.summary,
    ...cv.experience.flatMap((e) => [e.role, e.company, ...e.bullets]),
    ...cv.projects.flatMap((p) => [p.name, p.role, p.description, ...p.technologies, ...p.highlights]),
    ...cv.skills.flatMap((s) => [s.category, ...s.items]),
    ...cv.education.flatMap((e) => [e.degree, e.field, e.institution, e.honors || '']),
    ...cv.certifications.flatMap((c) => [c.name, c.issuer]),
    ...cv.publications.flatMap((p) => [p.title, p.venue, p.summary || '']),
    ...cv.awards.flatMap((a) => [a.title, a.issuer, a.details || '']),
    ...cv.customItems.flatMap((c) => [c.title, c.subtitle || '', ...c.bullets]),
  ];
  return normalizeText(parts.join(' '));
}

function hasMetric(text: string): boolean {
  return /(\d+%|\$\d|\b\d+(\.\d+)?[xX]\b|\b\d+\s*(ms|s|hrs?|hours?|days?|weeks?|months?|k|m|b|\+|users|accounts|clients|engineers|students|rows)\b|\bEUR\s*\d|\bUSD\s*\d)/i.test(
    text
  );
}

function startsWithStrongVerb(text: string): boolean {
  const firstWord = text.trim().split(/\s+/)[0]?.toLowerCase().replace(/[^a-z-]/g, '') || '';
  return STRONG_ACTION_VERBS.has(firstWord);
}

export function analyzeATS(cv: CVData, jobDescription: string): ATSReport {
  const jdWords = jobDescription.trim().split(/\s+/).filter(Boolean).length;
  const keywords = extractJDKeywords(jobDescription, 24);
  const cvLower = getAllCVText(cv);

  const matchedKeywords: string[] = [];
  const missingKeywords: string[] = [];

  for (const kw of keywords) {
    if (containsKeyword(cvLower, kw)) {
      matchedKeywords.push(kw);
    } else {
      missingKeywords.push(kw);
    }
  }

  const keywordCoverage =
    keywords.length > 0 ? Math.round((matchedKeywords.length / keywords.length) * 100) : 100;

  const allBullets = [
    ...cv.experience.flatMap((e) => e.bullets),
    ...cv.projects.flatMap((p) => p.highlights),
  ].filter((b) => b.trim().length > 0);

  const quantifiedCount = allBullets.filter(hasMetric).length;
  const actionVerbCount = allBullets.filter(startsWithStrongVerb).length;
  const quantifiedBulletRatio =
    allBullets.length > 0 ? Math.round((quantifiedCount / allBullets.length) * 100) : 0;
  const actionVerbRatio =
    allBullets.length > 0 ? Math.round((actionVerbCount / allBullets.length) * 100) : 0;

  // Per-section impact scores
  const summaryLower = normalizeText(`${cv.personal.headline} ${cv.summary}`);
  const summaryMatches = keywords.filter((kw) => containsKeyword(summaryLower, kw)).length;
  const summaryScore = Math.min(
    100,
    Math.round(
      (cv.summary.trim().length >= 90 ? 45 : 20) +
        Math.min(55, (summaryMatches / Math.max(1, Math.min(6, keywords.length))) * 55)
    )
  );

  const expLower = normalizeText(cv.experience.flatMap((e) => [e.role, ...e.bullets]).join(' '));
  const expMatches = keywords.filter((kw) => containsKeyword(expLower, kw)).length;
  const expScore = Math.min(
    100,
    Math.round(
      (cv.experience.length > 0 ? 30 : 0) +
        (expMatches / Math.max(1, Math.min(12, keywords.length))) * 40 +
        (quantifiedBulletRatio / 100) * 30
    )
  );

  const projLower = normalizeText(
    cv.projects.flatMap((p) => [p.name, p.description, ...p.technologies, ...p.highlights]).join(' ')
  );
  const projMatches = keywords.filter((kw) => containsKeyword(projLower, kw)).length;
  const projScore =
    cv.projects.length === 0
      ? 30
      : Math.min(
          100,
          Math.round(35 + (projMatches / Math.max(1, Math.min(8, keywords.length))) * 65)
        );

  const skillsLower = normalizeText(cv.skills.flatMap((s) => s.items).join(' '));
  const skillsMatches = keywords.filter((kw) => containsKeyword(skillsLower, kw)).length;
  const skillsScore = Math.min(
    100,
    Math.round(25 + (skillsMatches / Math.max(1, Math.min(12, keywords.length))) * 75)
  );

  const sectionScores: SectionImpactScore[] = [
    {
      section: 'Summary & Headline',
      score: summaryScore,
      status: summaryScore >= 75 ? 'strong' : summaryScore >= 50 ? 'moderate' : 'needs_work',
      note: `${summaryMatches} JD keywords surfaced in opening profile`,
    },
    {
      section: 'Work Experience',
      score: expScore,
      status: expScore >= 75 ? 'strong' : expScore >= 50 ? 'moderate' : 'needs_work',
      note: `${quantifiedBulletRatio}% bullets include measurable outcomes`,
    },
    {
      section: 'Relevant Projects',
      score: projScore,
      status: projScore >= 75 ? 'strong' : projScore >= 50 ? 'moderate' : 'needs_work',
      note:
        cv.projects.length > 0
          ? `${projMatches} JD terms aligned across ${cv.projects.length} project(s)`
          : 'Add 1-2 projects demonstrating target stack',
    },
    {
      section: 'Skills Matrix',
      score: skillsScore,
      status: skillsScore >= 75 ? 'strong' : skillsScore >= 50 ? 'moderate' : 'needs_work',
      note: `${skillsMatches} direct hard-skill matches indexed`,
    },
  ];

  // Overall weighted score
  const structureCompleteness =
    (cv.personal.email ? 25 : 0) +
    (cv.personal.fullName ? 25 : 0) +
    (cv.experience.length > 0 ? 25 : 0) +
    (cv.skills.length > 0 ? 25 : 0);

  const overallScore = Math.min(
    99,
    Math.max(
      12,
      Math.round(
        keywordCoverage * 0.5 +
          quantifiedBulletRatio * 0.2 +
          actionVerbRatio * 0.15 +
          structureCompleteness * 0.15
      )
    )
  );

  // Actionable ATS Tips
  const tips: ATSOptimizationTip[] = [];

  missingKeywords.slice(0, 5).forEach((kw, idx) => {
    tips.push({
      id: `tip-kw-${idx}-${kw}`,
      priority: idx < 3 ? 'high' : 'medium',
      category: 'keywords',
      title: `Missing JD term: ${kw}`,
      detail: `If you have genuine hands-on experience with ${kw}, add it to your Skills matrix or weave it into a relevant bullet.`,
      actionKeyword: kw,
    });
  });

  if (quantifiedBulletRatio < 55) {
    tips.push({
      id: 'tip-quantify',
      priority: 'high',
      category: 'impact',
      title: 'Increase quantified achievement bullets',
      detail: `Only ${quantifiedBulletRatio}% of bullets include numbers or metrics. Aim for 60%+ with latency, revenue, scale, or time-saved figures.`,
    });
  }

  if (actionVerbRatio < 70) {
    tips.push({
      id: 'tip-verbs',
      priority: 'medium',
      category: 'impact',
      title: 'Lead bullets with decisive action verbs',
      detail: `${actionVerbRatio}% of bullets start with strong verbs (e.g., Architected, Reduced, Automated). Replace passive openings like "Responsible for".`,
    });
  }

  if (cv.projects.length > 0 && projScore < 65) {
    tips.push({
      id: 'tip-projects',
      priority: 'medium',
      category: 'projects',
      title: 'Align project descriptions with JD stack',
      detail: 'Mention matching tools from the job description explicitly in your top project highlights so technical screeners notice them immediately.',
    });
  }

  if (cv.summary.trim().length > 520) {
    tips.push({
      id: 'tip-summary-len',
      priority: 'low',
      category: 'structure',
      title: 'Tighten summary to 3–4 crisp lines',
      detail: 'Recruiters scan top-of-page summaries in under 6 seconds. Keep yours under 450 characters focused on target role impact.',
    });
  }

  return {
    overallScore,
    keywordCoverage,
    quantifiedBulletRatio,
    actionVerbRatio,
    matchedKeywords,
    missingKeywords,
    sectionScores,
    tips,
    jdWordCount: jdWords,
    analyzedAt: new Date().toISOString(),
  };
}

function scoreTextAgainstKeywords(text: string, keywords: string[]): number {
  const lower = normalizeText(text);
  let score = 0;
  keywords.forEach((kw, idx) => {
    if (containsKeyword(lower, kw)) {
      // Earlier keywords in extracted list carry higher priority weight
      score += Math.max(1, 5 - Math.floor(idx / 5));
    }
  });
  if (hasMetric(text)) score += 2;
  if (startsWithStrongVerb(text)) score += 1;
  return score;
}

export function tailorCVOffline(
  baseCV: CVData,
  jobDescription: string,
  roleTitle: string,
  company: string
): { tailoredCV: CVData; report: ATSReport; changesSummary: string[] } {
  const cloned: CVData = JSON.parse(JSON.stringify(baseCV));
  const keywords = extractJDKeywords(jobDescription, 24);
  const changesSummary: string[] = [];

  // 1. Re-rank experience bullets by JD relevance while keeping role chronology intact
  let reorderedBulletsCount = 0;
  cloned.experience = cloned.experience.map((exp) => {
    const scoredBullets = exp.bullets.map((bullet, originalIdx) => ({
      bullet,
      originalIdx,
      score: scoreTextAgainstKeywords(bullet, keywords),
    }));
    const sorted = [...scoredBullets].sort((a, b) => b.score - a.score || a.originalIdx - b.originalIdx);
    if (sorted.some((item, idx) => item.originalIdx !== idx)) {
      reorderedBulletsCount += 1;
    }
    const totalRoleScore = scoredBullets.reduce((acc, item) => acc + item.score, 0);
    return {
      ...exp,
      bullets: sorted.map((s) => s.bullet),
      relevanceScore: totalRoleScore,
    };
  });
  if (reorderedBulletsCount > 0) {
    changesSummary.push(`Prioritized highest-relevance impact bullets across ${reorderedBulletsCount} role(s).`);
  }

  // 2. Score, re-rank, and feature the most relevant projects
  if (cloned.projects.length > 0) {
    const scoredProjects = cloned.projects.map((proj, originalIdx) => {
      const combined = `${proj.name} ${proj.description} ${proj.technologies.join(' ')} ${proj.highlights.join(' ')}`;
      const score = scoreTextAgainstKeywords(combined, keywords);
      return { proj, originalIdx, score };
    });
    scoredProjects.sort((a, b) => b.score - a.score || a.originalIdx - b.originalIdx);
    cloned.projects = scoredProjects.map((entry, idx) => ({
      ...entry.proj,
      relevanceScore: entry.score,
      featured: idx < 2 && entry.score > 0,
    }));
    const topProj = cloned.projects[0];
    if (topProj) {
      changesSummary.push(`Highlighted "${topProj.name}" as top relevant project for this role.`);
    }
  }

  // 3. Prioritize matching skills to the front of each category and sort categories by match density
  const matchedSkillNames: string[] = [];
  const scoredSkillGroups = cloned.skills.map((group, originalIdx) => {
    const scoredItems = group.items.map((item, itemIdx) => {
      const lowerItem = normalizeText(item);
      const isMatch = keywords.some(
        (kw) => containsKeyword(lowerItem, kw) || containsKeyword(kw.toLowerCase(), lowerItem)
      );
      if (isMatch && !matchedSkillNames.includes(item)) {
        matchedSkillNames.push(item);
      }
      return { item, itemIdx, isMatch };
    });
    scoredItems.sort((a, b) => Number(b.isMatch) - Number(a.isMatch) || a.itemIdx - b.itemIdx);
    const matchCount = scoredItems.filter((i) => i.isMatch).length;
    return {
      group: { ...group, items: scoredItems.map((i) => i.item) },
      matchCount,
      originalIdx,
    };
  });
  scoredSkillGroups.sort((a, b) => b.matchCount - a.matchCount || a.originalIdx - b.originalIdx);
  cloned.skills = scoredSkillGroups.map((g) => g.group);
  if (matchedSkillNames.length > 0) {
    changesSummary.push(
      `Reordered skills matrix to surface ${matchedSkillNames.length} JD-matched competencies first.`
    );
  }

  // 4. Tailor headline and summary opening cleanly without fabricating credentials
  const cleanRole = roleTitle.trim();
  const topMatched = matchedSkillNames.slice(0, 4);
  if (cleanRole) {
    cloned.personal.headline =
      topMatched.length >= 2
        ? `${cleanRole} · ${topMatched.slice(0, 3).join(', ')}`
        : cleanRole;
  }

  if (cleanRole && topMatched.length > 0) {
    const existingSummary = cloned.summary.trim();
    const targetPhrase = `Focused on ${cleanRole} impact with hands-on depth across ${topMatched.join(', ')}.`;
    if (!existingSummary.toLowerCase().includes(cleanRole.toLowerCase())) {
      cloned.summary = existingSummary
        ? `${existingSummary.replace(/\s+$/, '')} ${targetPhrase}`
        : targetPhrase;
      changesSummary.push(
        `Aligned headline and professional summary with ${cleanRole}${company ? ` at ${company}` : ''}.`
      );
    }
  }

  const report = analyzeATS(cloned, jobDescription);
  return { tailoredCV: cloned, report, changesSummary };
}

export function generateCoverLetterOffline(
  cv: CVData,
  jobDescription: string,
  roleTitle: string,
  company: string,
  tone: CoverLetterTone = 'concise'
): CoverLetterData {
  const report = analyzeATS(cv, jobDescription);
  const topRole = cv.experience[0];
  const topBullet = topRole?.bullets[0] || '';
  const secondBullet = topRole?.bullets[1] || cv.experience[1]?.bullets[0] || '';
  const topProject = cv.projects.find((p) => p.featured) || cv.projects[0];
  const matched = report.matchedKeywords.slice(0, 5);
  const targetCompany = company.trim() || 'your team';
  const targetRole = roleTitle.trim() || cv.personal.headline || 'this role';
  const candidateName = cv.personal.fullName || 'Candidate';

  const skillSentence =
    matched.length > 0
      ? `My background maps closely to your core requirements in ${matched.join(', ')}.`
      : `My hands-on background aligns directly with the priorities outlined in your job description.`;

  let opening = '';
  let middle = '';
  let closing = '';

  if (tone === 'formal') {
    opening = `Dear Hiring Committee at ${targetCompany},\n\nI am writing to express my strong interest in the ${targetRole} position at ${targetCompany}. ${skillSentence}`;
    middle = [
      topRole && topBullet
        ? `Most recently as ${topRole.role} at ${topRole.company}, I ${topBullet.charAt(0).toLowerCase()}${topBullet.slice(1)}`
        : '',
      secondBullet ? `In addition, I ${secondBullet.charAt(0).toLowerCase()}${secondBullet.slice(1)}` : '',
      topProject
        ? `Complementing this work, I led ${topProject.name} (${topProject.technologies.slice(0, 4).join(', ')}), where ${topProject.highlights[0] ? topProject.highlights[0].charAt(0).toLowerCase() + topProject.highlights[0].slice(1) : topProject.description}`
        : '',
    ]
      .filter(Boolean)
      .join(' ');
    closing = `I would welcome the opportunity to discuss how my experience and disciplined execution can support ${targetCompany}’s roadmap. Thank you for your time and consideration.\n\nSincerely,\n${candidateName}`;
  } else if (tone === 'narrative') {
    opening = `Hello ${targetCompany} Team,\n\nWhat stood out immediately in your search for a ${targetRole} is the focus on high-craft delivery and measurable systems outcomes. ${skillSentence}`;
    middle = [
      topRole && topBullet
        ? `At ${topRole.company}, I focused on solving complex product and engineering bottlenecks—most notably, I ${topBullet.charAt(0).toLowerCase()}${topBullet.slice(1)}`
        : '',
      topProject
        ? `Outside day-to-day delivery, building ${topProject.name} sharpened my perspective on ${topProject.technologies.slice(0, 3).join(', ')}: ${topProject.description}`
        : '',
    ]
      .filter(Boolean)
      .join('\n\n');
    closing = `I would be glad to share concrete details from these projects and explore how I can contribute quickly as ${targetRole} at ${targetCompany}.\n\nWarm regards,\n${candidateName}`;
  } else {
    opening = `Dear ${targetCompany} Hiring Team,\n\nI am applying for the ${targetRole} role at ${targetCompany}. ${skillSentence}`;
    middle = [
      topRole && topBullet
        ? `Recent impact (${topRole.role}, ${topRole.company}): ${topBullet}`
        : '',
      secondBullet ? `Additional delivery: ${secondBullet}` : '',
      topProject
        ? `Relevant project (${topProject.name}): ${topProject.highlights[0] || topProject.description}`
        : '',
    ]
      .filter(Boolean)
      .join('\n\n');
    closing = `I look forward to discussing how I can help ${targetCompany} hit its upcoming milestones.\n\nBest regards,\n${candidateName}`;
  }

  return {
    tone,
    recipient: `${targetCompany} Hiring Team`,
    subject: `Application for ${targetRole} — ${candidateName}`,
    body: [opening, middle, closing].filter(Boolean).join('\n\n'),
    updatedAt: new Date().toISOString(),
  };
}
