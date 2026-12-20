import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '14mb' }));

// Shared Gemini client (server-side only)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Dedicated v1beta audio client for Gemini 3.8 TTS
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const ALLOWED_IMAGE_MIME = ['image/jpeg', 'image/png', 'image/webp'] as const;
const ALLOWED_AUDIO_MIME = [
  'audio/webm',
  'audio/wav',
  'audio/mp3',
  'audio/mpeg',
  'audio/ogg',
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
  'audio/aac',
] as const;

const AnalyzeMoodRequestSchema = z.object({
  text: z.string().max(4000).optional().default(''),
  language: z.string().min(2).max(64).optional().default('Auto-detect'),
  imageBase64: z.string().max(8_000_000).optional(),
  imageMimeType: z.string().max(64).optional(),
  audioBase64: z.string().max(10_000_000).optional(),
  audioMimeType: z.string().max(64).optional(),
});

const VoiceTurnSchema = z.object({
  role: z.enum(['user', 'assistant']),
  text: z.string().max(1500),
  mood: z.string().max(48).optional(),
});

const VoiceConversationRequestSchema = z.object({
  audioBase64: z.string().max(10_000_000).optional(),
  audioMimeType: z.string().max(64).optional(),
  text: z.string().max(2000).optional(),
  language: z.string().min(2).max(64).optional().default('Auto-detect'),
  conversationHistory: z.array(VoiceTurnSchema).max(12).optional().default([]),
  wantAudioReply: z.boolean().optional().default(true),
  voiceName: z.enum(['Kore', 'Zephyr', 'Puck', 'Charon', 'Fenrir']).optional().default('Kore'),
});

const MOOD_ANALYSIS_JSON_SCHEMA = {
  type: 'object',
  properties: {
    primaryMood: {
      type: 'string',
      description: 'Single clear mood label such as Joyful, Calm, Optimistic, Curious, Neutral, Tired, Sad, Frustrated, Anxious, Stressed, or Hopeful.',
    },
    moodCategory: {
      type: 'string',
      enum: ['positive', 'neutral', 'challenging', 'stressed'],
      description: 'Broad category for analytics aggregation.',
    },
    detectedLanguage: {
      type: 'string',
      description: 'Detected language name in English (e.g., English, Spanish, Hindi, Japanese, Kannada, Auto).',
    },
    confidence: {
      type: 'number',
      description: 'Confidence score from 0 to 100 based on signal clarity.',
    },
    valence: {
      type: 'number',
      description: 'Emotional positivity score from -100 (very negative) to +100 (very positive).',
    },
    arousal: {
      type: 'number',
      description: 'Emotional energy/intensity from 0 (very calm/low energy) to 100 (very activated/intense).',
    },
    summary: {
      type: 'string',
      description: 'Clear 2-3 sentence empathetic synthesis of the detected mood across all provided inputs (language, facial expression, and/or vocal prosody).',
    },
    excerpt: {
      type: 'string',
      description: 'Short sanitized quote or transcript snippet (under 180 chars) if text or audio was provided, else concise visual summary.',
    },
    linguisticCues: {
      type: 'array',
      items: { type: 'string' },
      description: 'Up to 5 specific wording, tone, punctuation, or idiomatic cues found in text or speech.',
    },
    facialCues: {
      type: 'array',
      items: { type: 'string' },
      description: 'Up to 5 specific facial expression cues (brow, gaze, mouth, posture, tension) if an image was provided; empty array otherwise.',
    },
    vocalCues: {
      type: 'array',
      items: { type: 'string' },
      description: 'Up to 5 specific vocal prosody cues (pitch, pace, tremor, warmth, sighing, breath) if audio was provided; empty array otherwise.',
    },
    recommendation: {
      type: 'string',
      description: 'One practical, grounded, supportive next step tailored to the detected mood (under 240 chars).',
    },
    emotionScores: {
      type: 'object',
      properties: {
        joy: { type: 'number' },
        calm: { type: 'number' },
        curiosity: { type: 'number' },
        surprise: { type: 'number' },
        sadness: { type: 'number' },
        anger: { type: 'number' },
        anxiety: { type: 'number' },
        fatigue: { type: 'number' },
      },
      required: ['joy', 'calm', 'curiosity', 'surprise', 'sadness', 'anger', 'anxiety', 'fatigue'],
    },
  },
  required: [
    'primaryMood',
    'moodCategory',
    'detectedLanguage',
    'confidence',
    'valence',
    'arousal',
    'summary',
    'excerpt',
    'linguisticCues',
    'facialCues',
    'vocalCues',
    'recommendation',
    'emotionScores',
  ],
};

const VOICE_CONVERSATION_JSON_SCHEMA = {
  type: 'object',
  properties: {
    userTranscript: {
      type: 'string',
      description: 'Accurate transcription of what the user just spoke or typed.',
    },
    detectedLanguage: {
      type: 'string',
      description: 'Detected language name in English.',
    },
    primaryMood: {
      type: 'string',
      description: 'Primary detected mood label.',
    },
    moodCategory: {
      type: 'string',
      enum: ['positive', 'neutral', 'challenging', 'stressed'],
    },
    confidence: {
      type: 'number',
      description: 'Confidence score 0-100.',
    },
    valence: {
      type: 'number',
      description: 'Positivity score -100 to 100.',
    },
    arousal: {
      type: 'number',
      description: 'Energy/activation score 0 to 100.',
    },
    vocalTone: {
      type: 'string',
      description: 'Concise description of vocal tone, cadence, pitch contour, and emotional warmth/tension (under 140 chars).',
    },
    vocalCues: {
      type: 'array',
      items: { type: 'string' },
      description: 'Up to 5 specific acoustic/vocal cues heard in the audio (or text pacing cues if typed).',
    },
    linguisticCues: {
      type: 'array',
      items: { type: 'string' },
      description: 'Up to 5 wording/language cues from what was said.',
    },
    assistantReply: {
      type: 'string',
      description: 'Natural, empathetic, conversational reply (2-3 crisp sentences, written for speaking aloud) in the same language the user used.',
    },
    recommendation: {
      type: 'string',
      description: 'One short actionable tip tailored to the mood (under 200 chars).',
    },
    emotionScores: {
      type: 'object',
      properties: {
        joy: { type: 'number' },
        calm: { type: 'number' },
        curiosity: { type: 'number' },
        surprise: { type: 'number' },
        sadness: { type: 'number' },
        anger: { type: 'number' },
        anxiety: { type: 'number' },
        fatigue: { type: 'number' },
      },
      required: ['joy', 'calm', 'curiosity', 'surprise', 'sadness', 'anger', 'anxiety', 'fatigue'],
    },
  },
  required: [
    'userTranscript',
    'detectedLanguage',
    'primaryMood',
    'moodCategory',
    'confidence',
    'valence',
    'arousal',
    'vocalTone',
    'vocalCues',
    'linguisticCues',
    'assistantReply',
    'recommendation',
    'emotionScores',
  ],
};

function sanitizeBase64(raw: string): string {
  const commaIdx = raw.indexOf(',');
  return (commaIdx >= 0 ? raw.slice(commaIdx + 1) : raw).replace(/\s+/g, '');
}

function normalizeMime(mime: string | undefined, allowed: readonly string[], fallback: string): string {
  if (!mime) return fallback;
  const base = mime.split(';')[0].trim().toLowerCase();
  if ((allowed as readonly string[]).includes(base)) {
    return base === 'audio/m4a' || base === 'audio/x-m4a' ? 'audio/mp4' : base;
  }
  return fallback;
}

function clamp(n: unknown, min: number, max: number, fallback: number): number {
  const num = Number(n);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message: 'Please check the Gemini API key in Settings > Secrets and try again.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'AI usage quota reached. Please wait a moment or check your billing key in Settings > Secrets.',
    };
  }
  if (raw.includes('NOT_FOUND') || raw.includes('404')) {
    return {
      status: 502,
      message: 'The AI model endpoint could not be reached. Please try again shortly.',
    };
  }
  return {
    status: 500,
    message: raw.slice(0, 260) || 'Unable to complete mood analysis right now.',
  };
}

function ensureApiKey(res: Response): boolean {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error: 'GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.',
    });
    return false;
  }
  return true;
}

function normalizeEmotionScores(raw: Record<string, unknown> | undefined) {
  const s = raw ?? {};
  return {
    joy: clamp(s.joy, 0, 100, 0),
    calm: clamp(s.calm, 0, 100, 0),
    curiosity: clamp(s.curiosity, 0, 100, 0),
    surprise: clamp(s.surprise, 0, 100, 0),
    sadness: clamp(s.sadness, 0, 100, 0),
    anger: clamp(s.anger, 0, 100, 0),
    anxiety: clamp(s.anxiety, 0, 100, 0),
    fatigue: clamp(s.fatigue, 0, 100, 0),
  };
}

function sanitizeStringArray(raw: unknown, maxItems = 5): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map((v) => v.trim().slice(0, 190))
    .slice(0, maxItems);
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'advanced-ai-mood-tracker' });
});

app.post('/api/analyze-mood', async (req: Request, res: Response) => {
  if (!ensureApiKey(res)) return;

  const parsed = AnalyzeMoodRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid analysis request payload.' });
    return;
  }

  const { text, language, imageBase64, imageMimeType, audioBase64, audioMimeType } = parsed.data;
  const trimmedText = text.trim();
  const hasText = trimmedText.length > 0;
  const hasImage = Boolean(imageBase64 && imageBase64.length > 40);
  const hasAudio = Boolean(audioBase64 && audioBase64.length > 40);

  if (!hasText && !hasImage && !hasAudio) {
    res.status(400).json({
      error: 'Please enter text, capture/upload a facial photo, or record a voice clip before starting analysis.',
    });
    return;
  }

  const inputBlocks: Array<Record<string, unknown>> = [];

  if (hasImage && imageBase64) {
    const cleanImg = sanitizeBase64(imageBase64);
    const mime = normalizeMime(imageMimeType, ALLOWED_IMAGE_MIME, 'image/jpeg');
    inputBlocks.push({
      type: 'image',
      mime_type: mime,
      data: cleanImg,
    });
  }

  if (hasAudio && audioBase64) {
    const cleanAud = sanitizeBase64(audioBase64);
    const mime = normalizeMime(audioMimeType, ALLOWED_AUDIO_MIME, 'audio/webm');
    inputBlocks.push({
      type: 'audio',
      mime_type: mime,
      data: cleanAud,
    });
  }

  const modalities: string[] = [];
  if (hasText) modalities.push('language text');
  if (hasImage) modalities.push('facial expression image');
  if (hasAudio) modalities.push('voice audio');

  const promptParts = [
    `Analyze the user's current emotional mood using the provided ${modalities.join(', ')}.`,
    `Preferred language setting: ${language}.`,
    hasText ? `User text message:\n"""${trimmedText}"""` : '',
    hasImage ? 'Carefully examine facial cues (eyebrows, eye tension, gaze, mouth curvature, jaw tension, head tilt). If no face is visible, state that clearly in facialCues and lower confidence.' : 'No facial image provided; return an empty facialCues array.',
    hasAudio ? 'Carefully listen to vocal prosody (pitch contour, speaking rate, breathiness, hesitation, sighing, warmth, energy) AND spoken language meaning.' : 'No audio provided; return an empty vocalCues array.',
    'Do not diagnose medical or psychiatric conditions. Provide nuanced, culturally aware emotional insight strictly grounded in observable cues.',
  ].filter(Boolean);

  inputBlocks.push({
    type: 'text',
    text: promptParts.join('\n\n'),
  });

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are an expert multimodal affective-computing analyst for Advanced AI Mood Tracker. Detect emotional state accurately from text, facial expressions, and voice prosody in any language. Be empathetic, objective, and avoid medical diagnosis.',
      input: inputBlocks as never,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: MOOD_ANALYSIS_JSON_SCHEMA,
      },
    });

    const rawJson = interaction.output_text?.trim();
    if (!rawJson) {
      res.status(502).json({ error: 'The AI returned an empty response. Please try again.' });
      return;
    }

    const result = JSON.parse(rawJson) as Record<string, unknown>;
    const modality =
      (hasText && (hasImage || hasAudio)) || (hasImage && hasAudio)
        ? 'multimodal'
        : hasImage
        ? 'facial'
        : hasAudio
        ? 'voice'
        : 'text';

    res.json({
      modality,
      language,
      detectedLanguage: String(result.detectedLanguage || language || 'Unknown').slice(0, 64),
      primaryMood: String(result.primaryMood || 'Neutral').slice(0, 48),
      moodCategory: ['positive', 'neutral', 'challenging', 'stressed'].includes(String(result.moodCategory))
        ? String(result.moodCategory)
        : 'neutral',
      confidence: clamp(result.confidence, 0, 100, 75),
      valence: clamp(result.valence, -100, 100, 0),
      arousal: clamp(result.arousal, 0, 100, 50),
      summary: String(result.summary || 'Analysis completed.').slice(0, 1180),
      excerpt: String(result.excerpt || trimmedText.slice(0, 160) || `${modality} check-in`).slice(0, 480),
      linguisticCues: sanitizeStringArray(result.linguisticCues, 6),
      facialCues: sanitizeStringArray(result.facialCues, 6),
      vocalCues: sanitizeStringArray(result.vocalCues, 6),
      recommendation: String(result.recommendation || 'Take a brief mindful pause and check back in later today.').slice(0, 580),
      emotionScores: normalizeEmotionScores(result.emotionScores as Record<string, unknown> | undefined),
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/voice-conversation', async (req: Request, res: Response) => {
  if (!ensureApiKey(res)) return;

  const parsed = VoiceConversationRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid voice conversation payload.' });
    return;
  }

  const { audioBase64, audioMimeType, text, language, conversationHistory, wantAudioReply, voiceName } = parsed.data;
  const hasAudio = Boolean(audioBase64 && audioBase64.length > 40);
  const trimmedText = (text ?? '').trim();

  if (!hasAudio && !trimmedText) {
    res.status(400).json({ error: 'Please record a voice message or type a message to continue the conversation.' });
    return;
  }

  const inputBlocks: Array<Record<string, unknown>> = [];

  if (hasAudio && audioBase64) {
    inputBlocks.push({
      type: 'audio',
      mime_type: normalizeMime(audioMimeType, ALLOWED_AUDIO_MIME, 'audio/webm'),
      data: sanitizeBase64(audioBase64),
    });
  }

  const historyContext = conversationHistory.length
    ? conversationHistory
        .slice(-10)
        .map((t) => `${t.role === 'user' ? 'User' : 'Assistant'}${t.mood ? ` [${t.mood}]` : ''}: ${t.text}`)
        .join('\n')
    : 'None yet (start of conversation).';

  inputBlocks.push({
    type: 'text',
    text: [
      `Recent conversation context:\n${historyContext}`,
      `Language preference: ${language}.`,
      hasAudio
        ? 'Listen closely to the attached user audio recording. Transcribe accurately, detect vocal mood cues (pitch, cadence, energy, pauses, sighing, warmth, strain) AND linguistic cues, then reply warmly in the same language.'
        : `User typed message: """${trimmedText}"""\nAnalyze the mood from the language and reply warmly in the same language.`,
      'Keep assistantReply concise, natural, and spoken-friendly (2 to 3 sentences, no markdown formatting or bullet points).',
    ].join('\n\n'),
  });

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are a compassionate, perceptive voice mood-companion inside Advanced AI Mood Tracker. You hear both vocal tone/prosody and spoken words. Respond naturally in the user’s language, reflect what you notice in their mood gently without diagnosing medical conditions, and keep replies brief for clear voice playback.',
      input: inputBlocks as never,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: VOICE_CONVERSATION_JSON_SCHEMA,
      },
    });

    const rawJson = interaction.output_text?.trim();
    if (!rawJson) {
      res.status(502).json({ error: 'The voice analyst returned an empty response. Please try again.' });
      return;
    }

    const result = JSON.parse(rawJson) as Record<string, unknown>;
    const assistantReply = String(result.assistantReply || 'Thank you for sharing that with me. How are you feeling right now?').slice(0, 1200);

    let assistantAudioBase64: string | null = null;
    let assistantAudioMimeType: string | null = null;
    let ttsNotice: string | null = null;

    if (wantAudioReply && assistantReply.trim().length > 0) {
      try {
        const ttsInteraction = await audioAi.interactions.create({
          model: 'gemini-3.8-flash-lite-tts',
          input: [
            {
              type: 'text',
              text: assistantReply,
              annotations: [
                {
                  type: 'speech_metadata',
                  style: 'Warm, calm, attentive conversational tone',
                },
              ],
            },
          ],
          response_format: { type: 'audio' },
          generation_config: {
            speech_config: [
              {
                voice: voiceName,
              },
            ],
          },
          store: false,
        });

        const audioOut = ttsInteraction.output_audio;
        if (audioOut?.data) {
          assistantAudioBase64 = audioOut.data;
          assistantAudioMimeType = audioOut.mime_type || 'audio/wav';
        }
      } catch (ttsErr) {
        const formatted = formatGeminiError(ttsErr);
        ttsNotice = `Voice playback unavailable: ${formatted.message}`;
      }
    }

    res.json({
      userTranscript: String(result.userTranscript || trimmedText || 'Voice check-in').slice(0, 1450),
      detectedLanguage: String(result.detectedLanguage || language || 'English').slice(0, 64),
      primaryMood: String(result.primaryMood || 'Neutral').slice(0, 48),
      moodCategory: ['positive', 'neutral', 'challenging', 'stressed'].includes(String(result.moodCategory))
        ? String(result.moodCategory)
        : 'neutral',
      confidence: clamp(result.confidence, 0, 100, 75),
      valence: clamp(result.valence, -100, 100, 0),
      arousal: clamp(result.arousal, 0, 100, 50),
      vocalTone: String(result.vocalTone || (hasAudio ? 'Balanced conversational delivery' : 'Typed text input')).slice(0, 155),
      vocalCues: sanitizeStringArray(result.vocalCues, 6),
      linguisticCues: sanitizeStringArray(result.linguisticCues, 6),
      assistantReply,
      recommendation: String(result.recommendation || 'Pause for one slow exhale and notice how your body feels.').slice(0, 580),
      emotionScores: normalizeEmotionScores(result.emotionScores as Record<string, unknown> | undefined),
      assistantAudioBase64,
      assistantAudioMimeType,
      ttsNotice,
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

const rewardRequestSchema = z.object({
  goalTitle: z.string().min(1).max(80),
  streakAchieved: z.number().int().min(1).max(100000),
  rewardTheme: z.enum(['affirmation', 'gratitude', 'ritual', 'inspiration', 'sunrise']).default('affirmation'),
  recentMoods: z.array(z.string().max(48)).max(6).optional().default([]),
});

app.post('/api/rewards/generate', async (req: Request, res: Response) => {
  const parsed = rewardRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid reward generation request.' });
    return;
  }

  const { goalTitle, streakAchieved, rewardTheme, recentMoods } = parsed.data;
  try {
    const moodContext =
      recentMoods.length > 0
        ? `Their recent detected moods include: ${recentMoods.join(', ')}.`
        : 'They have been consistently checking in to understand their emotions.';

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `The user just completed their streak goal "${goalTitle}" by reaching a fire streak of ${streakAchieved} mood analyses! Their chosen positivity reward theme is "${rewardTheme}". ${moodContext} Create a genuinely heartwarming, uplifting, personal positivity reward keepsake to celebrate this milestone and brighten their outlook.`,
      system_instruction:
        'You craft authentic, uplifting, non-cliche positivity rewards for people building self-awareness streaks in Advanced AI Mood Tracker. Pick imageKey from sunrise, hearth, botanical, or lantern based on tone. Respond strictly with valid JSON.',
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'Short keepsake title (2-5 words, max 80 chars).' },
            affirmation: { type: 'string', description: 'Personal 2-sentence affirmation celebrating their consistency (max 360 chars).' },
            quote: { type: 'string', description: 'Uplifting quote about presence, growth, or warmth (max 240 chars).' },
            quoteAuthor: { type: 'string', description: 'Attribution or "Ember Keepsake" if original (max 70 chars).' },
            microAction: { type: 'string', description: 'Specific joyful 2-minute physical or mindful ritual (max 260 chars).' },
            gratitudePrompt: { type: 'string', description: 'One gentle gratitude reflection question (max 240 chars).' },
            imageKey: { type: 'string', enum: ['sunrise', 'hearth', 'botanical', 'lantern'] },
          },
          required: ['title', 'affirmation', 'quote', 'quoteAuthor', 'microAction', 'gratitudePrompt', 'imageKey'],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      throw new Error('The AI service returned an empty reward.');
    }
    const result = JSON.parse(rawText) as Record<string, unknown>;
    const validImages = new Set(['sunrise', 'hearth', 'botanical', 'lantern']);
    const img = typeof result.imageKey === 'string' && validImages.has(result.imageKey) ? result.imageKey : 'sunrise';

    res.json({
      title: String(result.title || 'Quiet Momentum').trim().slice(0, 100),
      affirmation: String(result.affirmation || `Reaching ${streakAchieved} mood check-ins proves your commitment to emotional clarity.`).trim().slice(0, 400),
      quote: String(result.quote || 'Small consistent sparks build a light that lasts.').trim().slice(0, 300),
      quoteAuthor: String(result.quoteAuthor || 'Ember Keepsake').trim().slice(0, 80),
      microAction: String(result.microAction || 'Take four slow breaths near natural light and name one small win from today.').trim().slice(0, 300),
      gratitudePrompt: String(result.gratitudePrompt || 'What ordinary moment recently brought you relief or warmth?').trim().slice(0, 300),
      imageKey: img,
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Advanced AI Mood Tracker running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
