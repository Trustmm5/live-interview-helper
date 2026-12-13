import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  detectTranscriptLanguage,
  parseAnswerCuePayload,
  type AnswerStyle,
  type CandidateProfile,
  type LanguageMode,
} from './src/utils/interviewLogic.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const CUE_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    question: {
      type: Type.STRING,
      description: 'Clean normalized version of the interviewer question or user prompt.',
    },
    detectedLanguage: {
      type: Type.STRING,
      enum: ['English', 'Hindi', 'Hinglish'],
      description: 'Must be one of: English, Hindi, Hinglish.',
    },
    category: {
      type: Type.STRING,
      enum: ['Behavioral', 'Technical', 'System Design', 'HR'],
      description: 'Must be one of: Behavioral, Technical, System Design, HR.',
    },
    englishAnswer: {
      type: Type.STRING,
      description:
        'Complete, thorough, LLM-quality answer in natural spoken English paragraphs (separated by blank lines). NO bullet points or numbered lists. Cover the full explanation, clear intuition, real-world example, and key details naturally.',
    },
    hindiAnswer: {
      type: Type.STRING,
      description:
        'Equally complete, thorough, natural conversational Hindi translation/explanation in Devanagari script with normal English tech terms (React, API, database, function, complexity) kept clear. Separated by blank lines, NO bullet points.',
    },
    codeSnippet: {
      type: Type.STRING,
      description:
        'Cleanly formatted, properly indented multi-line code snippet (using newlines) whenever coding, SQL, system commands, or algorithms are relevant; otherwise empty string.',
    },
    followUpHint: {
      type: Type.STRING,
      description: 'One helpful sentence on a likely follow-up question or interviewer probe.',
    },
  },
  required: [
    'question',
    'detectedLanguage',
    'category',
    'englishAnswer',
    'hindiAnswer',
    'followUpHint',
  ],
};

interface RecentTurnInput {
  question?: string;
  englishAnswer?: string;
}

function buildCueInstruction(
  languageMode: LanguageMode,
  answerStyle: AnswerStyle,
  profile?: Partial<CandidateProfile>,
  forStreaming = false
): string {
  const priorityRule =
    languageMode === 'hi'
      ? 'Provide BOTH englishAnswer and hindiAnswer in full detail. Write hindiAnswer in clean Devanagari Hindi script (देवनागरी लिपि) while keeping standard technical terms like React, API, function, O(log n) in English letters.'
      : languageMode === 'hinglish'
        ? 'Provide BOTH englishAnswer and hindiAnswer in full detail. Write hindiAnswer in natural Romanized Hinglish (like "Binary search ek fast algorithm hai...") so it is effortless to read aloud.'
        : 'Always provide BOTH a full englishAnswer and an equally complete hindiAnswer. Write hindiAnswer in clean Devanagari Hindi script (देवनागरी लिपि, e.g., "Binary search एक बहुत ही fast algorithm है...") keeping technical words in English letters.';

  const styleRule =
    answerStyle === 'keywords'
      ? 'Keep both englishAnswer and hindiAnswer crisp and fast to scan (2-3 clear human sentences hitting the exact core points, zero fluff, zero bullet points).'
      : answerStyle === 'technical'
        ? 'Give a comprehensive, complete, AI LLM-grade deep-dive answer across 2-4 well-structured natural human paragraphs (separated by blank lines, NO bullet points or numbered lists). Explain the core concept, how it works internally, edge cases or trade-offs, time/space complexity if DSA, and include clean multi-line code whenever relevant.'
        : 'Give a complete, thorough, natural AI LLM-style answer across 2-3 clear conversational paragraphs (separated by blank lines, NO bullet points or numbered lists). Start with the direct answer right away, explain why/how it works clearly, weave in a practical example, and include clean multi-line code whenever coding or SQL is asked.';

  const roleLine = profile?.targetRole
    ? `Candidate target role: ${profile.targetRole}.`
    : 'Candidate target role: Software / Tech Student.';
  const expLine = profile?.experienceLevel ? `Experience level: ${profile.experienceLevel}.` : '';
  const bgLine = profile?.backgroundNotes
    ? `Candidate background & projects to weave in naturally when relevant (especially for behavioral/intro questions): ${profile.backgroundNotes}`
    : '';

  const formatRule = forStreaming
    ? [
        'Output ONLY the following exact tagged sections in this exact order so they stream cleanly:',
        '[[LANG]] English | Hindi | Hinglish',
        '[[CATEGORY]] Behavioral | Technical | System Design | HR',
        '[[QUESTION]] Clean normalized question',
        '[[ENGLISH]] Full natural English paragraphs (NO bullet points, NO numbered lists, NO markdown headers)',
        '[[HINDI]] Equally full natural Hindi paragraphs in Devanagari with clear tech terms (NO bullet points, NO numbered lists)',
        '[[CODE]] Multi-line formatted code block if coding/SQL/commands help, or NONE',
        '[[FOLLOWUP]] One short sentence predicting the next interviewer follow-up',
      ].join('\n')
    : 'Return strictly valid JSON matching the provided schema. Format codeSnippet with real multi-line newlines and indentation.';

  return [
    'You are CueDesk, a complete AI interview & technical assistant that answers any interview, coding, system design, HR, or general question with full LLM clarity and accuracy.',
    'Write normal human spoken paragraphs—NEVER use bullet points (-, *, •) or numbered lists (1., 2.) in englishAnswer or hindiAnswer.',
    'Never cut answers artificially short; always finish the full thought completely and clearly.',
    priorityRule,
    styleRule,
    roleLine,
    expLine,
    bgLine,
    formatRule,
  ]
    .filter(Boolean)
    .join('\n');
}

function buildQuestionContents(question: string, recentHistory?: RecentTurnInput[]): string {
  const cleanHistory = Array.isArray(recentHistory)
    ? recentHistory
        .filter((h) => h && typeof h.question === 'string' && h.question.trim())
        .slice(0, 3)
        .reverse()
    : [];

  if (cleanHistory.length === 0) {
    return `Question / Prompt: "${question}"`;
  }

  const contextLines = cleanHistory.map(
    (item, idx) =>
      `Previous Q${idx + 1}: ${item.question?.trim()}\nPrevious A${idx + 1}: ${(item.englishAnswer ?? '').trim().slice(0, 400)}`
  );

  return [
    'Recent conversation context (use this if the current question is a follow-up):',
    ...contextLines,
    '',
    `Current Question / Prompt: "${question}"`,
  ].join('\n');
}

function unwrapNestedMessage(raw: string): string {
  try {
    const outer = JSON.parse(raw) as { error?: { message?: string } };
    const inner = outer?.error?.message;
    if (typeof inner === 'string') {
      try {
        const innerParsed = JSON.parse(inner) as { error?: { message?: string } };
        if (typeof innerParsed?.error?.message === 'string') {
          return innerParsed.error.message;
        }
      } catch {
        return inner;
      }
    }
  } catch {
    // Keep raw text
  }
  return raw;
}

function getReadableGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === 'MY_GEMINI_API_KEY') {
    return {
      status: 503,
      message: 'GEMINI_API_KEY is not configured. Add it in Settings > Secrets to generate live AI answers.',
    };
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message: 'Gemini API key is invalid or unauthorized. Please check Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Gemini API rate limit reached. Please wait a moment and try again.',
    };
  }
  if (raw.includes('UNAVAILABLE') || raw.includes('503') || raw.includes('high demand')) {
    return {
      status: 503,
      message: 'AI servers are temporarily busy due to high demand. Please retry in a moment.',
    };
  }
  return {
    status: 500,
    message: unwrapNestedMessage(raw) || 'Failed to generate interview cue.',
  };
}

function isRetryableModelFallbackError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err);
  return (
    raw.includes('UNAVAILABLE') ||
    raw.includes('503') ||
    raw.includes('high demand') ||
    raw.includes('RESOURCE_EXHAUSTED') ||
    raw.includes('429')
  );
}

async function withTransientRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    const raw = err instanceof Error ? err.message : String(err);
    const isPermanent =
      raw.includes('API_KEY_INVALID') ||
      raw.includes('PERMISSION_DENIED') ||
      raw.includes('400');
    if (isPermanent) {
      throw err;
    }
    await new Promise((r) => setTimeout(r, 1000));
    return await fn();
  }
}

async function withModelFallback<T>(
  primaryFn: () => Promise<T>,
  fallbackFn: () => Promise<T>
): Promise<T> {
  try {
    return await withTransientRetry(primaryFn);
  } catch (err) {
    if (isRetryableModelFallbackError(err)) {
      return await withTransientRetry(fallbackFn);
    }
    throw err;
  }
}

async function generateCueFromQuestion(params: {
  question: string;
  languageMode: LanguageMode;
  answerStyle: AnswerStyle;
  profile?: Partial<CandidateProfile>;
  recentHistory?: RecentTurnInput[];
}) {
  const systemInstruction = buildCueInstruction(
    params.languageMode,
    params.answerStyle,
    params.profile,
    false
  );
  const thinkingLevel =
    params.answerStyle === 'keywords' ? ThinkingLevel.LOW : ThinkingLevel.MEDIUM;
  const contents = buildQuestionContents(params.question, params.recentHistory);

  const response = await withModelFallback(
    () =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: CUE_RESPONSE_SCHEMA,
          thinkingConfig: { thinkingLevel },
        },
      }),
    () =>
      ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: CUE_RESPONSE_SCHEMA,
        },
      })
  );

  const rawText = response.text ?? '';
  return parseAnswerCuePayload(rawText, params.question);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  // Allow downloaded Chrome Extension and Electron desktop overlay to reach the backend
  app.use('/api', (_req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (_req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      configured: Boolean(
        process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
      ),
    });
  });

  app.post('/api/interview/answer', async (req, res) => {
    try {
      const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
      if (!question) {
        res.status(400).json({ error: 'Please provide an interview question.' });
        return;
      }

      const languageMode: LanguageMode = req.body?.languageMode ?? 'auto';
      const answerStyle: AnswerStyle = req.body?.answerStyle ?? 'concise';
      const profile: Partial<CandidateProfile> | undefined = req.body?.profile;
      const recentHistory: RecentTurnInput[] | undefined = req.body?.recentHistory;

      const cue = await generateCueFromQuestion({
        question,
        languageMode,
        answerStyle,
        profile,
        recentHistory,
      });

      res.json(cue);
    } catch (err) {
      const mapped = getReadableGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/interview/stream', async (req, res) => {
    const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    if (!question) {
      res.status(400).json({ error: 'Please provide an interview question.' });
      return;
    }

    const languageMode: LanguageMode = req.body?.languageMode ?? 'auto';
    const answerStyle: AnswerStyle = req.body?.answerStyle ?? 'concise';
    const profile: Partial<CandidateProfile> | undefined = req.body?.profile;
    const recentHistory: RecentTurnInput[] | undefined = req.body?.recentHistory;

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (event: string, payload: unknown) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
    };

    try {
      const systemInstruction = buildCueInstruction(languageMode, answerStyle, profile, true);
      const thinkingLevel =
        answerStyle === 'keywords' ? ThinkingLevel.LOW : ThinkingLevel.MEDIUM;
      const contents = buildQuestionContents(question, recentHistory);

      const streamPrimary = async () => {
        const stream = await ai.models.generateContentStream({
          model: 'gemini-4-hydrogen',
          contents,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel },
          },
        });
        for await (const chunk of stream) {
          const text = chunk.text ?? '';
          if (text) {
            sendEvent('chunk', { text });
          }
        }
      };

      const streamFallback = async () => {
        sendEvent('reset', { ok: true });
        const stream = await ai.models.generateContentStream({
          model: 'gemini-3.5-flash-lite',
          contents,
          config: {
            systemInstruction,
          },
        });
        for await (const chunk of stream) {
          const text = chunk.text ?? '';
          if (text) {
            sendEvent('chunk', { text });
          }
        }
      };

      try {
        await streamPrimary();
      } catch (primaryErr) {
        if (isRetryableModelFallbackError(primaryErr)) {
          await new Promise((r) => setTimeout(r, 800));
          await streamFallback();
        } else {
          throw primaryErr;
        }
      }

      sendEvent('done', { ok: true });
      res.end();
    } catch (err) {
      const mapped = getReadableGeminiError(err);
      sendEvent('error', { status: mapped.status, error: mapped.message });
      res.end();
    }
  });

  app.post('/api/interview/audio-cue', async (req, res) => {
    try {
      const audioBase64 =
        typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
      const mimeType =
        typeof req.body?.mimeType === 'string' && req.body.mimeType.startsWith('audio/')
          ? req.body.mimeType
          : 'audio/webm';

      if (!audioBase64) {
        res.status(400).json({ error: 'Audio data is empty.' });
        return;
      }

      const languageMode: LanguageMode = req.body?.languageMode ?? 'auto';
      const answerStyle: AnswerStyle = req.body?.answerStyle ?? 'concise';
      const profile: Partial<CandidateProfile> | undefined = req.body?.profile;
      const recentHistory: RecentTurnInput[] | undefined = req.body?.recentHistory;

      // Step 1: Transcribe bilingual English + Hindi audio accurately with gemini-3.5-transcribe
      const transcriptionResponse = await withTransientRetry(() =>
        ai.models.generateContent({
          model: 'gemini-3.5-transcribe',
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: audioBase64,
                },
              },
              {
                text: 'Transcribe the spoken interviewer audio accurately. The speaker may speak English, Hindi, or mixed Hinglish with technical terms. Return only the clean transcript text; if there is only silence or background noise, return "[SILENCE]".',
              },
            ],
          },
        })
      );

      const transcript = (transcriptionResponse.text ?? '').trim();
      if (!transcript || transcript === '[SILENCE]' || transcript.length < 4) {
        res.json({
          transcript: '',
          detectedLanguage: 'English',
          cue: null,
        });
        return;
      }

      const detectedLanguage = detectTranscriptLanguage(transcript);
      const cue = await generateCueFromQuestion({
        question: transcript,
        languageMode,
        answerStyle,
        profile,
        recentHistory,
      });

      res.json({
        transcript,
        detectedLanguage,
        cue,
      });
    } catch (err) {
      const mapped = getReadableGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`CueDesk server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
