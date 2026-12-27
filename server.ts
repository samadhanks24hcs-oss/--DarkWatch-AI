import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '256kb' }));

/**
 * Optional server-side Gemini proxy endpoint.
 * DarkWatch AI works completely without this server or GEMINI_API_KEY
 * via its built-in client-side rule-based NLP engine.
 */
app.post('/api/analyze', async (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(503).json({
      error: 'GEMINI_API_KEY is not configured on the server. Using local rule-based NLP engine.',
    });
    return;
  }

  const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  const orgs = Array.isArray(req.body?.organizations)
    ? req.body.organizations.filter((o: unknown) => typeof o === 'string').slice(0, 20)
    : [];

  if (rawText.length < 10 || rawText.length > 8000) {
    res.status(400).json({
      error: 'Report text must be between 10 and 8,000 characters.',
    });
    return;
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are a defensive cybersecurity threat intelligence analyst. Summarize the risk neutrally and provide 3-5 concise defensive actions. Do not output credentials, exploit instructions, or offensive commands. Return valid JSON only.',
      input: `Monitored organizations: ${orgs.join(', ') || 'None specified'}\n\nThreat report:\n${rawText}`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            explanation: { type: 'string' },
            recommendedActions: {
              type: 'array',
              items: { type: 'string' },
            },
          },
          required: ['explanation', 'recommendedActions'],
        },
      },
    });

    const text = interaction.output_text?.trim();
    if (!text) {
      res.status(502).json({ error: 'Empty response received from Gemini API.' });
      return;
    }

    const parsed = JSON.parse(text) as {
      explanation: string;
      recommendedActions: string[];
    };
    res.json(parsed);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Upstream analysis request failed.';
    res.status(502).json({ error: message });
  }
});

// Serve static production bundle when run via `node server.js` / `tsx server.ts`
const distDir = path.resolve(__dirname, 'dist');
app.use(express.static(distDir));
app.get('*', (_req, res) => {
  res.sendFile(path.join(distDir, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`DarkWatch AI optional proxy server listening on http://localhost:${PORT}`);
});
