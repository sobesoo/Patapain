import 'dotenv/config';
import fs from 'fs';
import http from 'http';
import path from 'path';
import express from 'express';
import type { Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = 'gemini-helium';

interface GroundedSource {
  url: string;
  title?: string;
}

interface SearchRecipeResult {
  title: string;
  url: string;
  sourceName: string;
  summary: string;
  breadStyle: string;
  estimatedHydration: number;
  estimatedWeightG: number;
  bakeTimeLabel: string;
}

interface ImportedRecipePayload {
  title: string;
  summaryHydration: number;
  summaryWeightG: number;
  crumbNotes: string;
  crustNotes: string;
  adjustments: string;
  ingredientsList: string[];
  stepsList: string[];
  bakingTempC: number;
  bakingMinutes: number;
  sourceName: string;
  sourceUrl: string;
  suggestedBaseType: 'tradition' | 'campagne' | 'blanc' | 'complet' | 'mie';
  suggestedShape: 'baguette' | 'boule' | 'batard' | 'pave' | 'ficelle' | 'petit_pain' | 'moule';
  suggestedFlourId:
    | 'T45'
    | 'T55'
    | 'T65'
    | 'T80'
    | 'T110'
    | 'T150'
    | 'epeautre'
    | 'petit_epeautre'
    | 'seigle_t130'
    | 'mais'
    | 'chataigne'
    | 'sans_gluten';
  suggestedFermentType:
    | 'levure_fraiche'
    | 'levure_seche_active'
    | 'levure_seche_instantanee'
    | 'levain_liquide'
    | 'levain_dur'
    | 'levain_deshydrate'
    | 'poolish'
    | 'biga'
    | 'pate_fermentee';
  suggestedBakingMode:
    | 'four_statique'
    | 'four_chaleur_tournante'
    | 'cocotte_froide'
    | 'cocotte_prechauffee'
    | 'air_fryer';
  suggestedSaltPct: number;
  suggestedQuantity: number;
  suggestedUnitWeightG: number;
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function isValidHttpUrl(candidate: string): boolean {
  try {
    const parsed = new URL(candidate);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function extractUrlCitations(steps: unknown): GroundedSource[] {
  const seen = new Map<string, GroundedSource>();
  if (!Array.isArray(steps)) return [];

  for (const step of steps) {
    if (!step || typeof step !== 'object') continue;
    const s = step as { type?: string; content?: unknown };
    if (s.type !== 'model_output' || !Array.isArray(s.content)) continue;

    for (const block of s.content) {
      if (!block || typeof block !== 'object') continue;
      const b = block as { type?: string; annotations?: unknown };
      if (b.type !== 'text' || !Array.isArray(b.annotations)) continue;

      for (const ann of b.annotations) {
        if (!ann || typeof ann !== 'object') continue;
        const a = ann as { type?: string; url?: string; title?: string };
        if (a.type === 'url_citation' && typeof a.url === 'string' && isValidHttpUrl(a.url)) {
          if (!seen.has(a.url)) {
            seen.set(a.url, { url: a.url, title: typeof a.title === 'string' ? a.title : undefined });
          }
        }
      }
    }
  }
  return Array.from(seen.values());
}

function parseJsonFromText<T>(rawText: string | undefined): T | null {
  if (!rawText) return null;
  const trimmed = rawText.trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(unfenced) as T;
  } catch {
    const firstBrace = unfenced.indexOf('{');
    const lastBrace = unfenced.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(unfenced.slice(firstBrace, lastBrace + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

function formatApiError(error: unknown): { status: number; message: string } {
  const err = error as { status?: number; code?: number; message?: string } | undefined;
  const rawMessage = err?.message || 'Erreur lors de la communication avec le service de recherche.';
  const status = typeof err?.status === 'number' ? err.status : typeof err?.code === 'number' ? err.code : 500;

  if (status === 403 || rawMessage.includes('PERMISSION_DENIED') || rawMessage.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message:
        'Clé API Gemini manquante ou invalide. Vérifiez la variable GEMINI_API_KEY dans le panneau Settings > Secrets.',
    };
  }
  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Quota de requêtes temporairement atteint. Réessayez dans quelques instants.',
    };
  }
  if (status === 404 || rawMessage.includes('NOT_FOUND')) {
    return {
      status: 404,
      message: 'Ressource ou modèle introuvable pour cette requête.',
    };
  }
  return { status: status >= 400 && status < 600 ? status : 500, message: rawMessage };
}

async function runWithRetry<T>(fn: () => Promise<T>, maxRetries = 1): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      const err = error as { status?: number };
      const retryable = err?.status === 503;
      if (!retryable || attempt === maxRetries) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
    }
  }
  throw lastError;
}

const app = express();
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

app.post('/api/recipes/search', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(403).json({
      error:
        'Clé GEMINI_API_KEY non configurée côté serveur. Ajoutez-la dans Settings > Secrets pour activer la recherche Internet.',
    });
    return;
  }

  const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
  if (query.length < 2) {
    res.status(400).json({ error: 'Veuillez saisir un mot-clé de recherche (au moins 2 caractères).' });
    return;
  }

  try {
    const interaction = await runWithRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        system_instruction:
          'Tu es un maître boulanger français. Recherche sur Internet des recettes réelles et détaillées de pain correspondant à la demande. ' +
          'Privilégie des recettes authentiques avec des proportions précises et des sites culinaires fiables. ' +
          'Réponds uniquement en français avec des données exactes issues de la recherche.',
        input:
          `Recherche sur Internet 6 vraies recettes de pain pour : "${query}". ` +
          'Pour chaque recette trouvée, indique le titre en français, l’URL exacte de la page source, le nom du site, un résumé concret (farines, ferment, méthode), ' +
          'le style de pain, une estimation réaliste du taux d’hydratation (%) et du poids total de pâte (g), ainsi que la durée totale ou de cuisson.',
        tools: [{ type: 'google_search' }],
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              results: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    url: { type: 'string' },
                    sourceName: { type: 'string' },
                    summary: { type: 'string' },
                    breadStyle: { type: 'string' },
                    estimatedHydration: { type: 'number' },
                    estimatedWeightG: { type: 'number' },
                    bakeTimeLabel: { type: 'string' },
                  },
                  required: [
                    'title',
                    'url',
                    'sourceName',
                    'summary',
                    'breadStyle',
                    'estimatedHydration',
                    'estimatedWeightG',
                    'bakeTimeLabel',
                  ],
                },
              },
            },
            required: ['results'],
          },
        },
      })
    );

    const groundingSources = extractUrlCitations(interaction.steps);
    const parsed = parseJsonFromText<{ results?: SearchRecipeResult[] }>(interaction.output_text);
    const rawResults = Array.isArray(parsed?.results) ? parsed.results : [];

    const results: SearchRecipeResult[] = rawResults
      .filter((item) => item && typeof item.title === 'string' && item.title.trim().length > 0)
      .map((item, idx) => {
        const candidateUrl = typeof item.url === 'string' && isValidHttpUrl(item.url) ? item.url : '';
        const fallbackCitation = groundingSources[idx]?.url || groundingSources[0]?.url || '';
        const finalUrl = candidateUrl || fallbackCitation;
        let derivedHost = item.sourceName || '';
        if (!derivedHost && finalUrl) {
          try {
            derivedHost = new URL(finalUrl).hostname.replace(/^www\./, '');
          } catch {
            derivedHost = 'Source Web';
          }
        }
        return {
          title: item.title.trim(),
          url: finalUrl,
          sourceName: derivedHost || 'Source Web',
          summary: (item.summary || '').trim(),
          breadStyle: (item.breadStyle || 'Pain artisanal').trim(),
          estimatedHydration: Math.min(100, Math.max(45, Math.round(Number(item.estimatedHydration) || 70))),
          estimatedWeightG: Math.min(4000, Math.max(150, Math.round(Number(item.estimatedWeightG) || 850))),
          bakeTimeLabel: (item.bakeTimeLabel || 'Cuisson ~35 min').trim(),
        };
      });

    res.json({
      results,
      groundingSources,
    });
  } catch (error) {
    const formatted = formatApiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/recipes/import', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(403).json({
      error:
        'Clé GEMINI_API_KEY non configurée côté serveur. Ajoutez-la dans Settings > Secrets pour importer une recette.',
    });
    return;
  }

  const url = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  const snippet = typeof req.body?.snippet === 'string' ? req.body.snippet.trim() : '';
  const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';

  if (!url && !title && !query) {
    res.status(400).json({ error: 'Aucune URL ou référence de recette fournie.' });
    return;
  }

  if (url && !isValidHttpUrl(url)) {
    res.status(400).json({ error: 'L’URL fournie est invalide. Elle doit commencer par http:// ou https://.' });
    return;
  }

  try {
    const promptParts = [
      url ? `Analyse et extrais la recette complète de pain à partir de cette URL : ${url}.` : '',
      title ? `Titre de référence : "${title}".` : '',
      snippet ? `Contexte : ${snippet}.` : '',
      !url && query ? `Recherche et extrais la recette complète pour : "${query}".` : '',
      'Traduis tout en français soigné et mets la recette en forme selon la structure exacte demandée : ' +
        'liste précise des ingrédients (convertis si besoin en grammes et ml), étapes de préparation claires et ordonnées, ' +
        'taux d’hydratation calculé ou estimé fidèlement, poids total de pâte en grammes, notes attendues sur la mie, la croûte et les points d’ajustement, ' +
        'température et durée de cuisson, ainsi que les paramètres équivalents pour notre configurateur de panification.',
    ]
      .filter(Boolean)
      .join('\n');

    const interaction = await runWithRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        system_instruction:
          'Tu es un maître boulanger français et rédacteur technique. Extrais fidèlement la recette de la page source (via url_context ou google_search si nécessaire), ' +
          'calcule le poids total de pâte (g) et le taux d’hydratation (% d’eau par rapport à la farine totale), ' +
          'et formate la recette proprement en français sans invention superflue.',
        input: promptParts,
        tools: [{ type: 'url_context' }, { type: 'google_search' }],
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              summaryHydration: { type: 'number' },
              summaryWeightG: { type: 'number' },
              crumbNotes: { type: 'string' },
              crustNotes: { type: 'string' },
              adjustments: { type: 'string' },
              ingredientsList: {
                type: 'array',
                items: { type: 'string' },
              },
              stepsList: {
                type: 'array',
                items: { type: 'string' },
              },
              bakingTempC: { type: 'number' },
              bakingMinutes: { type: 'number' },
              sourceName: { type: 'string' },
              sourceUrl: { type: 'string' },
              suggestedBaseType: {
                type: 'string',
                enum: ['tradition', 'campagne', 'blanc', 'complet', 'mie'],
              },
              suggestedShape: {
                type: 'string',
                enum: ['baguette', 'boule', 'batard', 'pave', 'ficelle', 'petit_pain', 'moule'],
              },
              suggestedFlourId: {
                type: 'string',
                enum: [
                  'T45',
                  'T55',
                  'T65',
                  'T80',
                  'T110',
                  'T150',
                  'epeautre',
                  'petit_epeautre',
                  'seigle_t130',
                  'mais',
                  'chataigne',
                  'sans_gluten',
                ],
              },
              suggestedFermentType: {
                type: 'string',
                enum: [
                  'levure_fraiche',
                  'levure_seche_active',
                  'levure_seche_instantanee',
                  'levain_liquide',
                  'levain_dur',
                  'levain_deshydrate',
                  'poolish',
                  'biga',
                  'pate_fermentee',
                ],
              },
              suggestedBakingMode: {
                type: 'string',
                enum: [
                  'four_statique',
                  'four_chaleur_tournante',
                  'cocotte_froide',
                  'cocotte_prechauffee',
                  'air_fryer',
                ],
              },
              suggestedSaltPct: { type: 'number' },
              suggestedQuantity: { type: 'number' },
              suggestedUnitWeightG: { type: 'number' },
            },
            required: [
              'title',
              'summaryHydration',
              'summaryWeightG',
              'crumbNotes',
              'crustNotes',
              'adjustments',
              'ingredientsList',
              'stepsList',
              'bakingTempC',
              'bakingMinutes',
              'sourceName',
              'sourceUrl',
              'suggestedBaseType',
              'suggestedShape',
              'suggestedFlourId',
              'suggestedFermentType',
              'suggestedBakingMode',
              'suggestedSaltPct',
              'suggestedQuantity',
              'suggestedUnitWeightG',
            ],
          },
        },
      })
    );

    const groundingSources = extractUrlCitations(interaction.steps);
    const parsed = parseJsonFromText<ImportedRecipePayload>(interaction.output_text);

    if (!parsed || !parsed.title) {
      res.status(502).json({
        error: 'Impossible d’extraire cette recette au format structuré. Essayez une autre source.',
      });
      return;
    }

    const finalSourceUrl =
      (isValidHttpUrl(parsed.sourceUrl) ? parsed.sourceUrl : '') ||
      url ||
      groundingSources[0]?.url ||
      '';

    let finalSourceName = (parsed.sourceName || '').trim();
    if (!finalSourceName && finalSourceUrl) {
      try {
        finalSourceName = new URL(finalSourceUrl).hostname.replace(/^www\./, '');
      } catch {
        finalSourceName = 'Web';
      }
    }

    res.json({
      recipe: {
        ...parsed,
        summaryHydration: Math.min(100, Math.max(45, Math.round(Number(parsed.summaryHydration) || 70))),
        summaryWeightG: Math.min(5000, Math.max(120, Math.round(Number(parsed.summaryWeightG) || 850))),
        bakingTempC: Math.min(270, Math.max(140, Math.round(Number(parsed.bakingTempC) || 235))),
        bakingMinutes: Math.min(120, Math.max(10, Math.round(Number(parsed.bakingMinutes) || 35))),
        suggestedSaltPct: Math.min(3.0, Math.max(1.2, Number(parsed.suggestedSaltPct) || 2.0)),
        suggestedQuantity: Math.min(12, Math.max(1, Math.round(Number(parsed.suggestedQuantity) || 1))),
        suggestedUnitWeightG: Math.min(2000, Math.max(60, Math.round(Number(parsed.suggestedUnitWeightG) || 850))),
        ingredientsList: Array.isArray(parsed.ingredientsList)
          ? parsed.ingredientsList.filter((line) => typeof line === 'string' && line.trim().length > 0)
          : [],
        stepsList: Array.isArray(parsed.stepsList)
          ? parsed.stepsList.filter((line) => typeof line === 'string' && line.trim().length > 0)
          : [],
        sourceUrl: finalSourceUrl,
        sourceName: finalSourceName || 'Recette Web',
      },
      groundingSources,
    });
  } catch (error) {
    const formatted = formatApiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

async function startServer() {
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        allowedHosts: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Patapain server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
