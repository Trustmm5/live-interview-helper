export type LanguageMode = 'auto' | 'en' | 'hi' | 'hinglish';
export type AnswerStyle = 'keywords' | 'concise' | 'technical';
export type DetectedLanguage = 'English' | 'Hindi' | 'Hinglish';
export type QuestionCategory = 'Behavioral' | 'Technical' | 'System Design' | 'HR';
export type CornerPosition = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';

export interface CandidateProfile {
  name: string;
  targetRole: string;
  experienceLevel: string;
  backgroundNotes: string;
}

export interface InterviewCue {
  id: string;
  timestamp: string;
  question: string;
  detectedLanguage: DetectedLanguage;
  category: QuestionCategory;
  englishAnswer: string;
  hindiAnswer: string;
  directAnswer: string;
  codeSnippet?: string;
  followUpHint: string;
}

export interface SamplePrompt {
  id: string;
  label: string;
  languageTag: DetectedLanguage;
  question: string;
}

export const DEFAULT_PROFILE: CandidateProfile = {
  name: 'Aarav Sharma',
  targetRole: 'Full-Stack Software Engineer Intern / Fresher',
  experienceLevel: 'Final Year CS Student · 2 Internships',
  backgroundNotes:
    'Built a real-time collaborative notes app using React, TypeScript, Node.js, and PostgreSQL. Familiar with REST APIs, caching, data structures, and Git.',
};

export const SAMPLE_INTERVIEW_PROMPTS: SamplePrompt[] = [
  {
    id: 'sample-tmay',
    label: 'Tell me about yourself',
    languageTag: 'English',
    question: 'Tell me about yourself and walk me through your strongest project.',
  },
  {
    id: 'sample-react-hinglish',
    label: 'React Hooks (Hinglish)',
    languageTag: 'Hinglish',
    question: 'React mein useEffect aur useMemo mein kya difference hai aur kab kaunsa use karte hain?',
  },
  {
    id: 'sample-hindi-challenge',
    label: 'Teamwork Challenge (Hindi)',
    languageTag: 'Hindi',
    question: 'अपने किसी ऐसे प्रोजेक्ट के बारे में बताइए जहाँ आपको कोई बड़ी टेक्निकल दिक्कत आई हो और आपने उसे कैसे हल किया?',
  },
  {
    id: 'sample-api-scale',
    label: 'REST API Performance',
    languageTag: 'English',
    question: 'If an API endpoint suddenly starts taking 4 seconds to respond, how would you debug and optimize it?',
  },
];

const DEVANAGARI_REGEX = /[\u0900-\u097F]/;

const HINGLISH_MARKERS = new Set([
  'kya',
  'kaise',
  'kaun',
  'kaunsa',
  'kaunse',
  'mein',
  'me',
  'hai',
  'hain',
  'tha',
  'thi',
  'the',
  'aap',
  'aapka',
  'apne',
  'apna',
  'batao',
  'bataiye',
  'batayein',
  'samjhao',
  'samjhaiye',
  'karo',
  'karte',
  'karta',
  'karti',
  'kiya',
  'kyun',
  'kyunki',
  'aur',
  'nahi',
  'haan',
  'mera',
  'meri',
  'baare',
  'wala',
  'wali',
  'wale',
  'hota',
  'hoti',
  'agar',
  'toh',
  'matlab',
  'chahiye',
  'sakte',
  'sakta',
]);

const GREETING_NOISE_PHRASES = new Set([
  'hello',
  'hi',
  'hey',
  'okay',
  'ok',
  'yes',
  'no',
  'haan',
  'ji',
  'hanji',
  'हाँ',
  'जी',
  'ठीक है',
  'नमस्ते',
  'हैलो',
  'am i audible',
  'can you hear me',
  'one second',
  'just a moment',
  'thank you',
  'thanks',
  'alright',
]);

const QUESTION_INTENT_PREFIXES = [
  'tell me',
  'walk me through',
  'explain',
  'describe',
  'compare',
  'what',
  'why',
  'how',
  'when',
  'where',
  'which',
  'who',
  'can you',
  'could you',
  'would you',
  'have you',
  'do you',
  'difference between',
  'write a',
  'design a',
  'batao',
  'bataiye',
  'samjhao',
  'samjhaiye',
  'kya',
  'kaise',
  'kyun',
  'क्या',
  'कैसे',
  'क्यों',
  'कौन',
  'कब',
  'कहाँ',
  'बताओ',
  'बताइए',
  'बताएं',
  'समझाओ',
  'समझाइए',
  'अंतर',
  'बारे में',
];

export function detectTranscriptLanguage(text: string): DetectedLanguage {
  const trimmed = text.trim();
  if (!trimmed) {
    return 'English';
  }

  const hasDevanagari = DEVANAGARI_REGEX.test(trimmed);
  const hasLatin = /[a-zA-Z]/.test(trimmed);

  if (hasDevanagari && hasLatin) {
    const latinWords = trimmed.match(/[a-zA-Z]+/g) ?? [];
    return latinWords.length >= 4 ? 'Hinglish' : 'Hindi';
  }

  if (hasDevanagari) {
    return 'Hindi';
  }

  const words = trimmed
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  let hinglishHits = 0;
  for (const word of words) {
    if (HINGLISH_MARKERS.has(word)) {
      hinglishHits += 1;
    }
  }

  if (hinglishHits >= 2 || (words.length <= 6 && hinglishHits >= 1)) {
    return 'Hinglish';
  }

  return 'English';
}

export function isLikelyInterviewQuestion(text: string): boolean {
  const normalized = text
    .trim()
    .toLowerCase()
    .replace(/[?.!,।]+$/g, '')
    .trim();

  if (!normalized || normalized.length < 10) {
    return false;
  }

  if (GREETING_NOISE_PHRASES.has(normalized)) {
    return false;
  }

  const wordCount = normalized.split(/\s+/).filter(Boolean).length;
  if (wordCount < 3) {
    return false;
  }

  if (text.includes('?')) {
    return true;
  }

  for (const prefix of QUESTION_INTENT_PREFIXES) {
    if (normalized.startsWith(prefix + ' ') || normalized.includes(' ' + prefix + ' ')) {
      return true;
    }
  }

  return wordCount >= 5;
}

function cleanConversationalText(text: string): string {
  if (!text) return '';
  return text
    .replace(/\\n/g, '\n')
    .split('\n')
    .map((line) => line.replace(/^\s*(?:[-*•]+|\d+[.)])\s+/, '').trimEnd())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractJsonObject(rawText: string): string {
  const trimmed = rawText.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return candidate.slice(firstBrace, lastBrace + 1);
  }
  return candidate;
}

export function parseAnswerCuePayload(
  rawText: string,
  fallbackQuestion: string
): Omit<InterviewCue, 'id' | 'timestamp'> {
  const cleaned = extractJsonObject(rawText);
  const fallbackLanguage = detectTranscriptLanguage(fallbackQuestion);

  try {
    const parsed = JSON.parse(cleaned) as Partial<{
      question: string;
      detectedLanguage: string;
      category: string;
      englishAnswer: string;
      hindiAnswer: string;
      directAnswer: string;
      codeSnippet: string;
      followUpHint: string;
    }>;

    const validLang: DetectedLanguage =
      parsed.detectedLanguage === 'Hindi' ||
      parsed.detectedLanguage === 'Hinglish' ||
      parsed.detectedLanguage === 'English'
        ? parsed.detectedLanguage
        : fallbackLanguage;

    const validCategory: QuestionCategory =
      parsed.category === 'Behavioral' ||
      parsed.category === 'Technical' ||
      parsed.category === 'System Design' ||
      parsed.category === 'HR'
        ? parsed.category
        : 'Technical';

    const rawEnglish =
      typeof parsed.englishAnswer === 'string' && parsed.englishAnswer.trim()
        ? parsed.englishAnswer
        : typeof parsed.directAnswer === 'string' && parsed.directAnswer.trim()
          ? parsed.directAnswer
          : rawText;

    const englishAnswer = cleanConversationalText(rawEnglish);
    const hindiAnswer =
      typeof parsed.hindiAnswer === 'string' && parsed.hindiAnswer.trim()
        ? cleanConversationalText(parsed.hindiAnswer)
        : '';

    const directAnswer =
      typeof parsed.directAnswer === 'string' && parsed.directAnswer.trim()
        ? cleanConversationalText(parsed.directAnswer)
        : englishAnswer;

    const codeSnippet =
      typeof parsed.codeSnippet === 'string' && parsed.codeSnippet.trim()
        ? parsed.codeSnippet.replace(/\\n/g, '\n').trim()
        : undefined;

    const followUpHint =
      typeof parsed.followUpHint === 'string' && parsed.followUpHint.trim()
        ? cleanConversationalText(parsed.followUpHint)
        : 'Be ready to share one quick real example from your own project.';

    return {
      question:
        typeof parsed.question === 'string' && parsed.question.trim()
          ? parsed.question.trim()
          : fallbackQuestion.trim(),
      detectedLanguage: validLang,
      category: validCategory,
      englishAnswer,
      hindiAnswer,
      directAnswer,
      codeSnippet,
      followUpHint,
    };
  } catch {
    const looksLikeBrokenJson = cleaned.startsWith('{') && cleaned.includes('"englishAnswer"');
    const fallback = looksLikeBrokenJson
      ? 'Please try asking again for a complete formatted response.'
      : cleanConversationalText(rawText) || 'Unable to parse structured answer.';
    return {
      question: fallbackQuestion.trim(),
      detectedLanguage: fallbackLanguage,
      category: 'Technical',
      englishAnswer: fallback,
      hindiAnswer: '',
      directAnswer: fallback,
      followUpHint: 'Keep your spoken explanation natural and concise.',
    };
  }
}

export function parseStreamingCueText(
  streamText: string,
  fallbackQuestion: string
): Omit<InterviewCue, 'id' | 'timestamp'> {
  const safeText = streamText.replace(/\[\[[A-Z]*$/, '');
  const fallbackLanguage = detectTranscriptLanguage(fallbackQuestion);
  const tagRegex = /\[\[(QUESTION|LANG|CATEGORY|ENGLISH|HINDI|CODE|FOLLOWUP)\]\]/g;
  const matches = Array.from(safeText.matchAll(tagRegex));

  if (matches.length === 0) {
    const plain = cleanConversationalText(safeText);
    return {
      question: fallbackQuestion.trim(),
      detectedLanguage: fallbackLanguage,
      category: 'Technical',
      englishAnswer: plain,
      hindiAnswer: '',
      directAnswer: plain,
      followUpHint: '',
    };
  }

  const sections: Record<string, string> = {};
  for (let i = 0; i < matches.length; i++) {
    const tag = matches[i][1];
    const start = (matches[i].index ?? 0) + matches[i][0].length;
    const end = i + 1 < matches.length ? (matches[i + 1].index ?? safeText.length) : safeText.length;
    sections[tag] = safeText.slice(start, end).trim();
  }

  const rawLang = sections.LANG?.trim();
  const detectedLanguage: DetectedLanguage =
    rawLang === 'Hindi' || rawLang === 'Hinglish' || rawLang === 'English'
      ? rawLang
      : fallbackLanguage;

  const rawCat = sections.CATEGORY?.trim();
  const category: QuestionCategory =
    rawCat === 'Behavioral' ||
    rawCat === 'Technical' ||
    rawCat === 'System Design' ||
    rawCat === 'HR'
      ? rawCat
      : 'Technical';

  const englishAnswer = cleanConversationalText(sections.ENGLISH ?? '');
  const hindiAnswer = cleanConversationalText(sections.HINDI ?? '');

  let codeSnippet: string | undefined;
  if (sections.CODE) {
    const strippedCode = sections.CODE
      .replace(/^```[a-zA-Z0-9_-]*\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    if (strippedCode && strippedCode.toUpperCase() !== 'NONE') {
      codeSnippet = strippedCode;
    }
  }

  const followUpHint = cleanConversationalText(sections.FOLLOWUP ?? '');
  const question = sections.QUESTION?.trim() || fallbackQuestion.trim();

  return {
    question,
    detectedLanguage,
    category,
    englishAnswer,
    hindiAnswer,
    directAnswer: englishAnswer,
    codeSnippet,
    followUpHint,
  };
}

export function formatDurationClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
