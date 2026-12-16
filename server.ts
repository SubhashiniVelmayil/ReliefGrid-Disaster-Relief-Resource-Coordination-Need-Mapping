import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseConfig(): FirebaseAppletConfig | null {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (!fs.existsSync(cfgPath)) return null;
  try {
    const raw = fs.readFileSync(cfgPath, 'utf-8');
    const parsed = JSON.parse(raw) as FirebaseAppletConfig;
    if (!parsed.projectId || parsed.projectId === 'remixed-project-id') return null;
    return parsed;
  } catch {
    return null;
  }
}

const firebaseConfig = loadFirebaseConfig();
const adminApp = firebaseConfig
  ? getApps().length
    ? getApp()
    : initializeApp({ projectId: firebaseConfig.projectId })
  : null;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

interface AuthedRequest extends Request {
  user?: {
    uid: string;
    email?: string;
    emailVerified?: boolean;
  };
}

async function requireFirebaseAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!adminApp) {
    res.status(503).json({ error: 'Firebase project is not configured on the server.' });
    return;
  }
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing Authorization Bearer token.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Empty authentication token.' });
    return;
  }
  try {
    const decoded = await getAuth(adminApp).verifyIdToken(token);
    req.user = {
      uid: decoded.uid,
      email: decoded.email,
      emailVerified: decoded.email_verified,
    };
    next();
  } catch (err) {
    res.status(401).json({
      error: err instanceof Error ? `Invalid authentication token: ${err.message}` : 'Invalid authentication token.',
    });
  }
}

interface ReportSummaryInput {
  id: string;
  reportCode: string;
  title: string;
  disasterType: string;
  description: string;
  affectedLocation: string;
  state: string;
  district: string;
  villageTown: string;
  latitude: number;
  longitude: number;
  affectedPeople: number;
  severity: string;
  requiredCategory: string;
  requiredQuantity: number;
  status: string;
}

function sanitizeReport(r: unknown): ReportSummaryInput | null {
  if (!r || typeof r !== 'object') return null;
  const obj = r as Record<string, unknown>;
  if (
    typeof obj.id !== 'string' ||
    typeof obj.title !== 'string' ||
    typeof obj.description !== 'string' ||
    typeof obj.latitude !== 'number' ||
    typeof obj.longitude !== 'number'
  ) {
    return null;
  }
  return {
    id: obj.id.slice(0, 128),
    reportCode: typeof obj.reportCode === 'string' ? obj.reportCode.slice(0, 32) : '',
    title: obj.title.slice(0, 140),
    disasterType: typeof obj.disasterType === 'string' ? obj.disasterType.slice(0, 40) : 'Other',
    description: obj.description.slice(0, 2000),
    affectedLocation: typeof obj.affectedLocation === 'string' ? obj.affectedLocation.slice(0, 200) : '',
    state: typeof obj.state === 'string' ? obj.state.slice(0, 100) : '',
    district: typeof obj.district === 'string' ? obj.district.slice(0, 100) : '',
    villageTown: typeof obj.villageTown === 'string' ? obj.villageTown.slice(0, 100) : '',
    latitude: obj.latitude,
    longitude: obj.longitude,
    affectedPeople: typeof obj.affectedPeople === 'number' ? obj.affectedPeople : 1,
    severity: typeof obj.severity === 'string' ? obj.severity.slice(0, 20) : 'Medium',
    requiredCategory: typeof obj.requiredCategory === 'string' ? obj.requiredCategory.slice(0, 60) : '',
    requiredQuantity: typeof obj.requiredQuantity === 'number' ? obj.requiredQuantity : 1,
    status: typeof obj.status === 'string' ? obj.status.slice(0, 30) : 'Pending',
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY;
    res.json({
      ok: true,
      firebaseConfigured: Boolean(adminApp),
      geminiConfigured: Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY'),
    });
  });

  app.post('/api/ai/verify-report', requireFirebaseAuth, async (req: AuthedRequest, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server. Add your key in Settings > Secrets.',
      });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const target = sanitizeReport(body?.targetReport);
    if (!target) {
      res.status(400).json({ error: 'Valid targetReport payload is required.' });
      return;
    }

    const rawCandidates = Array.isArray(body?.existingReports) ? body.existingReports.slice(0, 25) : [];
    const candidates = rawCandidates
      .map(sanitizeReport)
      .filter((c): c is ReportSummaryInput => c !== null && c.id !== target.id)
      .map((c) => ({
        ...c,
        distanceKm: haversineKm(target.latitude, target.longitude, c.latitude, c.longitude),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 12);

    const prompt = [
      'You are an emergency disaster verification analyst assisting a human administrator.',
      'Your job is ONLY to evaluate and advise; never state that a report is automatically approved.',
      'Analyze the TARGET REPORT against NEARBY/EXISTING REPORTS for:',
      '1. Duplicate or overlapping resource requests (same village/location proximity and same resource need, even if phrased differently).',
      '2. Location proximity comparison using exact coordinates and village/district names.',
      '3. Conflicting details across reports (e.g., mismatched disaster types, contradictory affected population counts, or conflicting severity).',
      '4. Suspicious, implausible, or incomplete information (e.g., vague description, extreme mismatch between affected people and requested quantity, invalid coordinates).',
      '5. Category verification (check whether requiredCategory matches the described emergency).',
      '',
      `TARGET REPORT: ${JSON.stringify(target)}`,
      `CANDIDATE EXISTING REPORTS (with server-computed distanceKm): ${JSON.stringify(candidates)}`,
    ].join('\n');

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              duplicateReportId: {
                type: Type.STRING,
                description: 'The ID of the closest matching duplicate report, or empty string if none.',
              },
              duplicateReportCode: {
                type: Type.STRING,
                description: 'The reportCode of the duplicate report, or empty string if none.',
              },
              similarityScore: {
                type: Type.NUMBER,
                description: 'Estimated semantic & geospatial overlap score from 0 to 100.',
              },
              locationComparison: {
                type: Type.STRING,
                description: 'Concise comparison of coordinates, distance in km, village, and district.',
              },
              conflictSummary: {
                type: Type.STRING,
                description: 'Summary of any conflicting claims with nearby reports, or "No conflicts detected."',
              },
              missingInfoFlags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'List of suspicious or incomplete field warnings (empty array if complete).',
              },
              suggestedCategory: {
                type: Type.STRING,
                description: 'Best matching resource category from the 8 platform categories.',
              },
              suggestedAction: {
                type: Type.STRING,
                description: 'One of: Verify, Mark Duplicate, Request More Info, Reject',
              },
              aiReasoning: {
                type: Type.STRING,
                description: 'Clear 2-3 sentence verification briefing for the human administrator.',
              },
            },
            required: [
              'duplicateReportId',
              'duplicateReportCode',
              'similarityScore',
              'locationComparison',
              'conflictSummary',
              'missingInfoFlags',
              'suggestedCategory',
              'suggestedAction',
              'aiReasoning',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
      const validActions = new Set(['Verify', 'Mark Duplicate', 'Request More Info', 'Reject']);
      const suggestedAction =
        typeof parsed.suggestedAction === 'string' && validActions.has(parsed.suggestedAction)
          ? parsed.suggestedAction
          : 'Request More Info';

      res.json({
        duplicateReportId: typeof parsed.duplicateReportId === 'string' ? parsed.duplicateReportId.slice(0, 128) : '',
        duplicateReportCode: typeof parsed.duplicateReportCode === 'string' ? parsed.duplicateReportCode.slice(0, 32) : '',
        similarityScore:
          typeof parsed.similarityScore === 'number'
            ? Math.max(0, Math.min(100, Math.round(parsed.similarityScore)))
            : 0,
        locationComparison:
          typeof parsed.locationComparison === 'string'
            ? parsed.locationComparison.slice(0, 600)
            : 'No nearby reference reports found.',
        conflictSummary:
          typeof parsed.conflictSummary === 'string'
            ? parsed.conflictSummary.slice(0, 1000)
            : 'No conflicts detected.',
        missingInfoFlags: Array.isArray(parsed.missingInfoFlags)
          ? parsed.missingInfoFlags.filter((x): x is string => typeof x === 'string').slice(0, 10)
          : [],
        suggestedCategory:
          typeof parsed.suggestedCategory === 'string'
            ? parsed.suggestedCategory.slice(0, 60)
            : target.requiredCategory,
        suggestedAction,
        aiReasoning:
          typeof parsed.aiReasoning === 'string'
            ? parsed.aiReasoning.slice(0, 2000)
            : 'Review completed by verification assistant.',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gemini verification request failed.';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/ai/allocation-brief', requireFirebaseAuth, async (req: AuthedRequest, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server.',
      });
      return;
    }

    const recommendations = Array.isArray(req.body?.recommendations)
      ? req.body.recommendations.slice(0, 15)
      : [];
    if (recommendations.length === 0) {
      res.status(400).json({ error: 'At least one allocation recommendation is required.' });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Summarize the operational dispatch priority for these deterministic disaster relief allocation recommendations in 3 concise sentences, highlighting critical shortages and nearest-depot feasibility:\n${JSON.stringify(recommendations)}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
      res.json({ briefing: (response.text ?? '').trim() });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gemini allocation briefing failed.';
      res.status(502).json({ error: message });
    }
  });

  const isProduction = process.env.NODE_ENV === 'production';

  if (isProduction) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: false,
        ws: false,
      },
      plugins: [
        {
          name: 'disable-vite-client-ws',
          transform(code, id) {
            const cleanId = id.split('?')[0];
            if (cleanId.endsWith('/vite/dist/client/client.mjs')) {
              const startMarker = 'const transport = normalizeModuleRunnerTransport((() => {';
              const endMarker = 'let willUnload = false;';
              const startIdx = code.indexOf(startMarker);
              const endIdx = code.indexOf(endMarker, startIdx);
              if (startIdx !== -1 && endIdx !== -1) {
                const noopTransport =
                  'const transport = normalizeModuleRunnerTransport({\n' +
                  '  connect() {},\n' +
                  '  disconnect() {},\n' +
                  '  send() {},\n' +
                  '});\n';
                return {
                  code: code.slice(0, startIdx) + noopTransport + code.slice(endIdx),
                  map: null,
                };
              }
            }
            return null;
          },
        },
      ],
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`ReliefGrid server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
