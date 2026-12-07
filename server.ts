import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getCustomProviderConfig() {
  const baseUrl = process.env.CUSTOM_AI_BASE_URL?.trim().replace(/\/+$/, '');
  const model = process.env.CUSTOM_AI_MODEL?.trim();
  const apiKey = process.env.CUSTOM_AI_API_KEY?.trim() || '';
  if (!baseUrl || !model) {
    return null;
  }
  return { baseUrl, model, apiKey };
}

async function callCustomOpenAICompatible(systemPrompt: string, userPrompt: string): Promise<string> {
  const cfg = getCustomProviderConfig();
  if (!cfg) {
    throw new Error('Custom AI provider is not configured on the server.');
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (cfg.apiKey) {
    headers['Authorization'] = `Bearer ${cfg.apiKey}`;
  }

  const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: cfg.model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      response_format: { type: 'json_object' },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Custom AI provider returned HTTP ${res.status}: ${errText.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('Custom AI provider returned an empty response.');
  }
  return content;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/ai/status', (_req, res) => {
    const geminiConfigured = Boolean(getGeminiClient());
    const custom = getCustomProviderConfig();
    const providers: Array<{ id: 'gemini' | 'custom'; label: string; model: string }> = [];

    if (geminiConfigured) {
      providers.push({
        id: 'gemini',
        label: 'Built-in AI (Gemini 4 Flash)',
        model: 'gemini-4-hydrogen',
      });
    }
    if (custom) {
      providers.push({
        id: 'custom',
        label: `Custom Server Model (${custom.model})`,
        model: custom.model,
      });
    }

    res.json({
      available: providers.length > 0,
      geminiConfigured,
      customConfigured: Boolean(custom),
      providers,
    });
  });

  app.post('/api/ai/tailor', async (req, res) => {
    try {
      const { cvData, jobDescription, roleTitle, company, provider } = req.body ?? {};
      if (!cvData || typeof jobDescription !== 'string' || jobDescription.trim().length < 20) {
        res.status(400).json({ error: 'Please provide valid CV data and a job description (at least 20 characters).' });
        return;
      }

      const systemPrompt = [
        'You are a precise, honest executive resume editor and ATS specialist.',
        'Tailor the candidate CV strictly using facts already present in their profile—never invent employers, degrees, dates, or false metrics.',
        'Strengthen action verbs, weave relevant JD terminology naturally into the summary and existing achievement bullets, highlight the most relevant projects, and give concise ATS optimization advice.',
        'Return strictly valid JSON matching the requested schema.',
      ].join(' ');

      const compactInput = {
        targetRole: roleTitle || '',
        targetCompany: company || '',
        jobDescription: jobDescription.slice(0, 6000),
        candidate: {
          headline: cvData.personal?.headline || '',
          summary: cvData.summary || '',
          experience: (cvData.experience || []).map((e: Record<string, unknown>) => ({
            id: e.id,
            role: e.role,
            company: e.company,
            bullets: e.bullets,
          })),
          projects: (cvData.projects || []).map((p: Record<string, unknown>) => ({
            id: p.id,
            name: p.name,
            description: p.description,
            technologies: p.technologies,
            highlights: p.highlights,
          })),
          skills: cvData.skills || [],
        },
      };

      const userPrompt = `Tailor this candidate CV for the job description. Keep all IDs identical so updates map back cleanly.\n\nINPUT JSON:\n${JSON.stringify(compactInput)}`;

      if (provider === 'custom') {
        const raw = await callCustomOpenAICompatible(
          systemPrompt +
            ' JSON shape: { "headline": string, "summary": string, "experienceUpdates": [{ "id": string, "bullets": string[] }], "projectUpdates": [{ "id": string, "description": string, "highlights": string[] }], "suggestedSkillsToAdd": string[], "optimizationTips": string[] }',
          userPrompt
        );
        const parsed = JSON.parse(raw);
        res.json({ provider: 'custom', result: parsed });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'Optional server-side AI is not configured. Check Settings > Secrets or continue using Rest CV Offline Engine.',
        });
        return;
      }

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: userPrompt,
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              headline: { type: Type.STRING, description: 'Tailored concise professional headline.' },
              summary: { type: Type.STRING, description: 'Tailored 2-4 sentence professional summary.' },
              experienceUpdates: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    bullets: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                  },
                },
              },
              projectUpdates: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    description: { type: Type.STRING },
                    highlights: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                  },
                },
              },
              suggestedSkillsToAdd: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              optimizationTips: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
          },
        },
      });

      const text = (response.text ?? '{}').trim();
      const parsed = JSON.parse(text);
      res.json({ provider: 'gemini', result: parsed });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unexpected server error during AI tailoring.';
      console.error('[Rest CV] /api/ai/tailor error:', message);
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/ai/cover-letter', async (req, res) => {
    try {
      const { cvData, jobDescription, roleTitle, company, tone, provider } = req.body ?? {};
      if (!cvData || typeof jobDescription !== 'string' || jobDescription.trim().length < 20) {
        res.status(400).json({ error: 'Please provide CV data and a job description.' });
        return;
      }

      const systemPrompt = [
        'You write crisp, human, non-cliché cover letters grounded strictly in the candidate CV.',
        `Requested tone: ${tone || 'concise'}.`,
        'Keep length between 220 and 320 words across 3-4 short paragraphs. Avoid generic buzzwords.',
        'Return strictly JSON with { "subject": string, "body": string }.',
      ].join(' ');

      const userPrompt = JSON.stringify({
        candidateName: cvData.personal?.fullName || '',
        headline: cvData.personal?.headline || '',
        summary: cvData.summary || '',
        topExperience: (cvData.experience || []).slice(0, 3),
        topProjects: (cvData.projects || []).slice(0, 3),
        roleTitle: roleTitle || '',
        company: company || '',
        jobDescription: jobDescription.slice(0, 5000),
      });

      if (provider === 'custom') {
        const raw = await callCustomOpenAICompatible(systemPrompt, userPrompt);
        const parsed = JSON.parse(raw);
        res.json({ provider: 'custom', result: parsed });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'Optional server-side AI is not configured. Check Settings > Secrets or use Offline Cover Letter Synthesis.',
        });
        return;
      }

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: userPrompt,
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              subject: { type: Type.STRING },
              body: { type: Type.STRING },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({ provider: 'gemini', result: parsed });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unexpected server error generating cover letter.';
      console.error('[Rest CV] /api/ai/cover-letter error:', message);
      res.status(502).json({ error: message });
    }
  });

  if (isProduction) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Rest CV server listening on http://localhost:${PORT}`);
  });
}

startServer();
