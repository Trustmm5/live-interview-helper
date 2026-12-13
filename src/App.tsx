import { useCallback, useEffect, useRef, useState } from 'react';
import { TopBar, type AppSection } from './components/TopBar';
import { ContextSidebar, type AudioInputMode } from './components/ContextSidebar';
import { LiveDeskView } from './components/LiveDeskView';
import { CornerOverlayHud, type CornerBarDisplayMode } from './components/CornerOverlayHud';
import { CornerOverlaySettingsView } from './components/CornerOverlaySettingsView';
import { CompanionDownloadView } from './components/CompanionDownloadView';
import {
  DEFAULT_PROFILE,
  isLikelyInterviewQuestion,
  parseStreamingCueText,
  type AnswerStyle,
  type CandidateProfile,
  type CornerPosition,
  type InterviewCue,
  type LanguageMode,
} from './utils/interviewLogic';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface DocumentPiPApi {
  requestWindow: (opts?: { width?: number; height?: number }) => Promise<Window>;
}

const STORAGE_KEYS = {
  profile: 'cuedesk_profile_v1',
  history: 'cuedesk_history_v1',
  languageMode: 'cuedesk_lang_v1',
  answerStyle: 'cuedesk_style_v1',
  theme: 'cuedesk_theme_v1',
  backendUrl: 'cuedesk_backend_url_v1',
};

function getApiBaseUrl(): string {
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.backendUrl)?.trim();
    if (stored) return stored.replace(/\/+$/, '');
  } catch {
    // Ignore storage errors
  }
  const envUrl =
    typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL
      ? String(import.meta.env.VITE_API_URL).trim()
      : '';
  return envUrl ? envUrl.replace(/\/+$/, '') : '';
}

function readStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function nowClockLabel(): string {
  return new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to encode audio buffer'));
    reader.readAsDataURL(blob);
  });
}

export default function App() {
  const [activeSection, setActiveSection] = useState<AppSection>('desk');
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.theme) === 'dark';
    } catch {
      return false;
    }
  });

  const [profile, setProfile] = useState<CandidateProfile>(() =>
    readStoredJson(STORAGE_KEYS.profile, DEFAULT_PROFILE)
  );
  const [languageMode, setLanguageMode] = useState<LanguageMode>(() =>
    readStoredJson(STORAGE_KEYS.languageMode, 'auto')
  );
  const [answerStyle, setAnswerStyle] = useState<AnswerStyle>(() =>
    readStoredJson(STORAGE_KEYS.answerStyle, 'concise')
  );
  const [audioInputMode, setAudioInputMode] = useState<AudioInputMode>('mic');

  const [history, setHistory] = useState<InterviewCue[]>(() =>
    readStoredJson(STORAGE_KEYS.history, [])
  );
  const [activeCue, setActiveCue] = useState<InterviewCue | null>(() => {
    const saved = readStoredJson<InterviewCue[]>(STORAGE_KEYS.history, []);
    return saved[0] ?? null;
  });

  const [isGenerating, setIsGenerating] = useState(false);
  const [isProcessingAudioSlice, setIsProcessingAudioSlice] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Listening state
  const [isListening, setIsListening] = useState(false);
  const [listeningSeconds, setListeningSeconds] = useState(0);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [micNotice, setMicNotice] = useState<string | null>(null);

  // Siri-style Corner Bar state
  const [overlayEnabled, setOverlayEnabled] = useState(true);
  const [stealthHidden, setStealthHidden] = useState(false);
  const [barMode, setBarMode] = useState<CornerBarDisplayMode>('bar');
  const [cornerCardExpanded, setCornerCardExpanded] = useState(false);
  const [corner, setCorner] = useState<CornerPosition>('bottom-right');
  const [opacity, setOpacity] = useState(0.95);
  const [keywordsOnly, setKeywordsOnly] = useState(false);
  const [speakOutLoud, setSpeakOutLoud] = useState(false);
  const [pipNotice, setPipNotice] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const pipWindowRef = useRef<Window | null>(null);
  const lastAskedRef = useRef<string>('');
  const isListeningRef = useRef(false);
  const speechFatalErrorRef = useRef(false);
  const prevSpeechLangRef = useRef<'hi-IN' | 'en-IN'>(languageMode === 'hi' ? 'hi-IN' : 'en-IN');
  const askAbortRef = useRef<AbortController | null>(null);
  const historyRef = useRef<InterviewCue[]>(history);

  useEffect(() => {
    historyRef.current = history;
  }, [history]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(STORAGE_KEYS.theme, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [isDark]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(profile));
    } catch {
      // Ignore storage errors
    }
  }, [profile]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.languageMode, JSON.stringify(languageMode));
    } catch {
      // Ignore storage errors
    }
  }, [languageMode]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.answerStyle, JSON.stringify(answerStyle));
    } catch {
      // Ignore storage errors
    }
  }, [answerStyle]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(history.slice(0, 30)));
    } catch {
      // Ignore storage errors
    }
  }, [history]);

  useEffect(() => {
    if (!isListening) {
      setListeningSeconds(0);
      return;
    }
    const timer = window.setInterval(() => {
      setListeningSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isListening]);

  // Global keyboard shortcut: Ctrl+Shift+H / Cmd+Shift+H
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        setOverlayEnabled((enabled) => {
          if (!enabled) {
            setStealthHidden(false);
            return true;
          }
          setStealthHidden((hidden) => !hidden);
          return true;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const speakCueIfEnabled = useCallback(
    (cue: InterviewCue) => {
      if (!speakOutLoud || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        return;
      }
      try {
        window.speechSynthesis.cancel();
        const spokenText =
          cue.detectedLanguage === 'Hindi' && cue.hindiAnswer
            ? cue.hindiAnswer
            : cue.englishAnswer || cue.directAnswer;
        const utterance = new SpeechSynthesisUtterance(spokenText);
        utterance.lang = cue.detectedLanguage === 'Hindi' ? 'hi-IN' : 'en-IN';
        utterance.rate = 1.05;
        window.speechSynthesis.speak(utterance);
      } catch {
        // Ignore TTS failures
      }
    },
    [speakOutLoud]
  );

  const askQuestion = useCallback(
    async (questionText: string) => {
      const cleaned = questionText.trim();
      if (!cleaned) return;

      if (askAbortRef.current) {
        askAbortRef.current.abort();
      }
      const controller = new AbortController();
      askAbortRef.current = controller;

      const cueId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const timestamp = nowClockLabel();
      const recentHistory = historyRef.current.slice(0, 3).map((item) => ({
        question: item.question,
        englishAnswer: item.englishAnswer || item.directAnswer,
      }));

      setIsGenerating(true);
      setErrorMessage(null);

      try {
        const apiBase = getApiBaseUrl();
        const response = await fetch(`${apiBase}/api/interview/stream`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            question: cleaned,
            languageMode,
            answerStyle,
            profile,
            recentHistory,
          }),
        });

        if (!response.ok || !response.body) {
          let errMsg =
            response.status === 404 && !apiBase
              ? 'No Node.js AI backend detected on this static host. Open Deploy Guide to connect your Render/Cloud Run server URL.'
              : 'Failed to generate answer cue.';
          try {
            const errBody = await response.json();
            if (errBody?.error) errMsg = errBody.error;
          } catch {
            // Keep default message
          }
          throw new Error(errMsg);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let sseBuffer = '';
        let accumulatedText = '';
        let streamError: string | null = null;

        const updateFromBuffer = () => {
          const parsed = parseStreamingCueText(accumulatedText, cleaned);
          const partialCue: InterviewCue = {
            id: cueId,
            timestamp,
            ...parsed,
          };
          setActiveCue(partialCue);
          return partialCue;
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          sseBuffer += decoder.decode(value, { stream: true });

          const events = sseBuffer.split('\n\n');
          sseBuffer = events.pop() ?? '';

          for (const rawEvent of events) {
            const lines = rawEvent.split('\n');
            let eventName = 'message';
            let dataStr = '';
            for (const line of lines) {
              if (line.startsWith('event:')) {
                eventName = line.slice(6).trim();
              } else if (line.startsWith('data:')) {
                dataStr += line.slice(5).trim();
              }
            }
            if (!dataStr) continue;
            try {
              const payload = JSON.parse(dataStr) as { text?: string; error?: string };
              if (eventName === 'reset') {
                accumulatedText = '';
                updateFromBuffer();
              } else if (eventName === 'chunk' && payload.text) {
                accumulatedText += payload.text;
                updateFromBuffer();
              } else if (eventName === 'error' && payload.error) {
                streamError = payload.error;
              }
            } catch {
              // Ignore malformed partial SSE frames
            }
          }
        }

        if (streamError) {
          throw new Error(streamError);
        }

        const finalCue = updateFromBuffer();
        if (!finalCue.englishAnswer && !finalCue.hindiAnswer) {
          throw new Error('Empty response from AI model. Please try again.');
        }

        setActiveCue(finalCue);
        setHistory((prev) => [finalCue, ...prev]);
        speakCueIfEnabled(finalCue);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setErrorMessage(err instanceof Error ? err.message : 'Unable to generate answer cue.');
      } finally {
        if (askAbortRef.current === controller) {
          askAbortRef.current = null;
          setIsGenerating(false);
        }
      }
    },
    [answerStyle, languageMode, profile, speakCueIfEnabled]
  );

  const attachFreshRecorder = useCallback((stream: MediaStream) => {
    if (typeof MediaRecorder === 'undefined') return;
    const recorder = new MediaRecorder(stream);
    audioChunksRef.current = [];
    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        audioChunksRef.current.push(event.data);
      }
    };
    recorder.start(1000);
    recorderRef.current = recorder;
  }, []);

  const stopListening = useCallback(() => {
    isListeningRef.current = false;
    setIsListening(false);
    setInterimTranscript('');

    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      recognitionRef.current = null;
    }

    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // Ignore
      }
    }
    recorderRef.current = null;
    audioChunksRef.current = [];

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  }, []);

  const startListening = useCallback(async () => {
    setMicNotice(null);
    setErrorMessage(null);
    speechFatalErrorRef.current = false;

    try {
      let stream: MediaStream;
      if (audioInputMode === 'tab') {
        if (!navigator.mediaDevices?.getDisplayMedia) {
          throw new Error('Tab audio capture is not supported in this browser. Switch to Microphone.');
        }
        const displayStream = await navigator.mediaDevices.getDisplayMedia({
          audio: true,
          video: true,
        });
        const audioTracks = displayStream.getAudioTracks();
        if (audioTracks.length === 0) {
          displayStream.getTracks().forEach((t) => t.stop());
          throw new Error('No audio track shared. Check "Share tab audio" when selecting your meeting tab.');
        }
        displayStream.getVideoTracks().forEach((t) => t.stop());
        stream = new MediaStream(audioTracks);
      } else {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('Microphone access is unavailable in this browser. Use the text box below to test.');
        }
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }

      mediaStreamRef.current = stream;
      attachFreshRecorder(stream);

      const winWithSpeech = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionLike;
        webkitSpeechRecognition?: new () => SpeechRecognitionLike;
      };
      const SpeechRec = winWithSpeech.SpeechRecognition || winWithSpeech.webkitSpeechRecognition;

      if (SpeechRec && audioInputMode === 'mic') {
        const recognition = new SpeechRec();
        const targetLang: 'hi-IN' | 'en-IN' = languageMode === 'hi' ? 'hi-IN' : 'en-IN';
        prevSpeechLangRef.current = targetLang;
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = targetLang;

        recognition.onresult = (event) => {
          let interim = '';
          let finalSegment = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const transcript = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              finalSegment += transcript + ' ';
            } else {
              interim += transcript;
            }
          }
          setInterimTranscript(interim.trim());

          const cleanedFinal = finalSegment.trim();
          if (
            cleanedFinal &&
            cleanedFinal !== lastAskedRef.current &&
            isLikelyInterviewQuestion(cleanedFinal)
          ) {
            lastAskedRef.current = cleanedFinal;
            setInterimTranscript(cleanedFinal);
            setCornerCardExpanded(true);
            void askQuestion(cleanedFinal);
          }
        };

        recognition.onerror = (event) => {
          if (
            event.error === 'not-allowed' ||
            event.error === 'audio-capture' ||
            event.error === 'service-not-allowed'
          ) {
            speechFatalErrorRef.current = true;
            setMicNotice(
              'Microphone permission was blocked. Allow mic access or type questions below.'
            );
          } else if (event.error === 'network') {
            speechFatalErrorRef.current = true;
            setMicNotice(
              'Live browser speech service is unavailable; click "Answer Last Audio" anytime to transcribe English or Hindi audio.'
            );
          }
        };

        recognition.onend = () => {
          if (isListeningRef.current && !speechFatalErrorRef.current) {
            try {
              recognition.start();
            } catch {
              // Ignore restart failures
            }
          }
        };

        recognition.start();
        recognitionRef.current = recognition;
      } else if (audioInputMode === 'tab') {
        setMicNotice(
          'Tab audio connected. Click "Answer Last Audio" right after the interviewer finishes a question to transcribe English/Hindi speech.'
        );
      } else {
        setMicNotice(
          'Audio recording active. Click "Answer Last Audio" after a question to transcribe and answer in English & Hindi.'
        );
      }

      isListeningRef.current = true;
      setIsListening(true);
      setCornerCardExpanded(true);
    } catch (err) {
      stopListening();
      setMicNotice(
        err instanceof Error
          ? err.message
          : 'Could not start audio capture. You can still type or test sample questions below.'
      );
    }
  }, [askQuestion, attachFreshRecorder, audioInputMode, languageMode, stopListening]);

  const handleToggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      void startListening();
    }
  }, [isListening, startListening, stopListening]);

  // Switch live mic recognition between Hindi (hi-IN) and English (en-IN) immediately
  useEffect(() => {
    const nextSpeechLang: 'hi-IN' | 'en-IN' = languageMode === 'hi' ? 'hi-IN' : 'en-IN';
    if (
      !isListeningRef.current ||
      !recognitionRef.current ||
      prevSpeechLangRef.current === nextSpeechLang
    ) {
      prevSpeechLangRef.current = nextSpeechLang;
      return;
    }
    prevSpeechLangRef.current = nextSpeechLang;
    recognitionRef.current.lang = nextSpeechLang;
    try {
      recognitionRef.current.stop();
    } catch {
      // onend handler auto-restarts with updated lang
    }
  }, [languageMode]);

  const captureCleanAudioBlob = useCallback(async (): Promise<{
    blob: Blob;
    mimeType: string;
  } | null> => {
    const recorder = recorderRef.current;
    const stream = mediaStreamRef.current;

    if (!recorder || recorder.state === 'inactive') {
      if (audioChunksRef.current.length === 0) return null;
      const fallbackMime = 'audio/webm';
      const blob = new Blob(audioChunksRef.current, { type: fallbackMime });
      audioChunksRef.current = [];
      return { blob, mimeType: fallbackMime };
    }

    const mimeType = recorder.mimeType || 'audio/webm';
    return new Promise((resolve) => {
      recorder.onstop = () => {
        const chunks = audioChunksRef.current.slice();
        audioChunksRef.current = [];
        if (isListeningRef.current && stream && stream.active) {
          attachFreshRecorder(stream);
        }
        if (chunks.length === 0) {
          resolve(null);
          return;
        }
        resolve({ blob: new Blob(chunks, { type: mimeType }), mimeType });
      };
      recorder.stop();
    });
  }, [attachFreshRecorder]);

  const handleCaptureAudioSlice = useCallback(async () => {
    setIsProcessingAudioSlice(true);
    setErrorMessage(null);
    setMicNotice(null);

    try {
      const captured = await captureCleanAudioBlob();
      if (!captured || captured.blob.size < 200) {
        setMicNotice('No audio recorded yet. Speak or wait a couple of seconds, then try again.');
        return;
      }

      const audioBase64 = await blobToBase64(captured.blob);
      const recentHistory = historyRef.current.slice(0, 3).map((item) => ({
        question: item.question,
        englishAnswer: item.englishAnswer || item.directAnswer,
      }));

      const apiBase = getApiBaseUrl();
      const res = await fetch(`${apiBase}/api/interview/audio-cue`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64,
          mimeType: captured.mimeType.split(';')[0] || 'audio/webm',
          languageMode,
          answerStyle,
          profile,
          recentHistory,
        }),
      });

      const rawText = await res.text();
      let data: {
        error?: string;
        transcript?: string;
        detectedLanguage?: 'English' | 'Hindi' | 'Hinglish';
        cue?: Partial<InterviewCue> | null;
      } = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        if (res.status === 404 && !apiBase) {
          throw new Error(
            'No Node.js AI backend detected on this static host. Open Deploy Guide to connect your Render/Cloud Run server URL.'
          );
        }
        throw new Error('Failed to parse audio transcription response.');
      }
      if (!res.ok) {
        throw new Error(data.error || 'Failed to transcribe audio.');
      }

      if (!data.transcript || !data.cue) {
        setMicNotice('No clear speech detected in the last few seconds.');
        return;
      }

      setInterimTranscript(data.transcript);
      const englishAnswer = data.cue.englishAnswer || data.cue.directAnswer || '';
      const hindiAnswer = data.cue.hindiAnswer || '';

      const newCue: InterviewCue = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: nowClockLabel(),
        question: data.cue.question || data.transcript,
        detectedLanguage: data.cue.detectedLanguage || data.detectedLanguage || 'English',
        category: data.cue.category || 'Technical',
        englishAnswer,
        hindiAnswer,
        directAnswer: englishAnswer,
        codeSnippet: data.cue.codeSnippet || undefined,
        followUpHint: data.cue.followUpHint || '',
      };

      setActiveCue(newCue);
      setHistory((prev) => [newCue, ...prev]);
      speakCueIfEnabled(newCue);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to process audio snippet.');
    } finally {
      setIsProcessingAudioSlice(false);
    }
  }, [answerStyle, captureCleanAudioBlob, languageMode, profile, speakCueIfEnabled]);

  // Interactive Always-on-Top PiP window that floats outside the website anywhere on screen
  const syncPiPWindow = useCallback(
    (
      cue: InterviewCue | null,
      listeningNow: boolean,
      generatingNow: boolean,
      errMsg: string | null,
      langMode: LanguageMode,
      processingAudio: boolean
    ) => {
      const pipWin = pipWindowRef.current;
      if (!pipWin || pipWin.closed) return;

      const doc = pipWin.document;
      doc.body.style.cssText =
        'margin:0;background:linear-gradient(160deg,rgba(12,12,16,0.92),rgba(4,4,7,0.96));color:#fafafa;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",sans-serif;';

      let root = doc.getElementById('pip-root');
      if (!root) {
        doc.body.innerHTML = '';
        root = doc.createElement('div');
        root.id = 'pip-root';
        root.style.cssText =
          'padding:12px;height:100vh;box-sizing:border-box;display:flex;flex-direction:column;gap:8px;';

        const topRow = doc.createElement('div');
        topRow.style.cssText =
          'display:flex;align-items:center;justify-content:space-between;gap:6px;border-bottom:1px solid rgba(255,255,255,0.12);padding-bottom:8px;';

        const title = doc.createElement('span');
        title.id = 'pip-title';
        title.style.cssText = 'font-size:12px;font-weight:600;color:#fafafa;';
        title.textContent = 'CueDesk · Floating Outside Tab';

        const rightControls = doc.createElement('div');
        rightControls.style.cssText = 'display:flex;align-items:center;gap:5px;';

        const langSel = doc.createElement('select');
        langSel.id = 'pip-lang';
        langSel.style.cssText =
          'border:1px solid rgba(255,255,255,0.2);border-radius:8px;padding:3px 6px;font-size:11px;background:rgba(255,255,255,0.1);color:#fff;cursor:pointer;';
        [
          ['auto', 'EN + हिन्दी'],
          ['en', 'English'],
          ['hi', 'हिन्दी (Hindi)'],
          ['hinglish', 'Hinglish'],
        ].forEach(([val, label]) => {
          const opt = doc.createElement('option');
          opt.value = val;
          opt.textContent = label;
          opt.style.background = '#09090b';
          langSel.appendChild(opt);
        });
        langSel.onchange = () => setLanguageMode(langSel.value as LanguageMode);

        const audioBtn = doc.createElement('button');
        audioBtn.id = 'pip-audio';
        audioBtn.textContent = 'Audio';
        audioBtn.style.cssText =
          'display:none;border:1px solid rgba(255,255,255,0.22);border-radius:999px;padding:4px 9px;font-size:11px;font-weight:600;cursor:pointer;color:#09090b;background:#fafafa;';
        audioBtn.onclick = () => void handleCaptureAudioSlice();

        const listenBtn = doc.createElement('button');
        listenBtn.id = 'pip-listen';
        listenBtn.style.cssText =
          'border:1px solid rgba(255,255,255,0.2);border-radius:999px;padding:4px 10px;font-size:11px;font-weight:600;cursor:pointer;color:#fff;background:#2563eb;';
        listenBtn.onclick = () => handleToggleListening();

        rightControls.appendChild(langSel);
        rightControls.appendChild(audioBtn);
        rightControls.appendChild(listenBtn);
        topRow.appendChild(title);
        topRow.appendChild(rightControls);

        const form = doc.createElement('form');
        form.style.cssText = 'display:flex;gap:6px;';
        const input = doc.createElement('input');
        input.id = 'pip-input';
        input.placeholder = 'Ask anything in English or Hindi...';
        input.style.cssText =
          'flex:1;min-width:0;border-radius:10px;border:1px solid rgba(255,255,255,0.18);background:rgba(255,255,255,0.08);color:#fff;padding:6px 9px;font-size:12px;outline:none;';
        const askBtn = doc.createElement('button');
        askBtn.type = 'submit';
        askBtn.textContent = 'Ask';
        askBtn.style.cssText =
          'border:none;border-radius:10px;background:#2563eb;color:#fff;padding:6px 10px;font-size:11px;font-weight:600;cursor:pointer;';
        form.onsubmit = (e) => {
          e.preventDefault();
          const val = input.value.trim();
          if (!val) return;
          input.value = '';
          void askQuestion(val);
        };
        form.appendChild(input);
        form.appendChild(askBtn);

        const content = doc.createElement('div');
        content.id = 'pip-content';
        content.style.cssText = 'flex:1;overflow-y:auto;font-size:12px;line-height:1.55;color:#e4e4e7;';

        root.appendChild(topRow);
        root.appendChild(form);
        root.appendChild(content);
        doc.body.appendChild(root);
      }

      const langEl = doc.getElementById('pip-lang') as HTMLSelectElement | null;
      if (langEl && langEl.value !== langMode) {
        langEl.value = langMode;
      }

      const inputEl = doc.getElementById('pip-input') as HTMLInputElement | null;
      if (inputEl) {
        inputEl.placeholder =
          langMode === 'hi'
            ? 'हिन्दी या English में प्रश्न पूछें...'
            : 'Ask anything in English or Hindi...';
      }

      const audioEl = doc.getElementById('pip-audio') as HTMLButtonElement | null;
      if (audioEl) {
        audioEl.style.display = listeningNow ? 'inline-block' : 'none';
        audioEl.disabled = processingAudio;
        audioEl.textContent = processingAudio ? '...' : 'Audio';
      }

      const listenEl = doc.getElementById('pip-listen');
      if (listenEl) {
        listenEl.textContent = listeningNow ? 'Stop' : 'Listen';
        listenEl.style.background = listeningNow ? '#16a34a' : '#2563eb';
      }

      const contentEl = doc.getElementById('pip-content');
      if (!contentEl) return;
      const prevScroll = contentEl.scrollTop;
      contentEl.innerHTML = '';

      if (errMsg) {
        const errP = doc.createElement('p');
        errP.style.cssText =
          'margin:0 0 8px;padding:6px 8px;border-radius:8px;background:rgba(239,68,68,0.18);color:#fecaca;font-size:11px;';
        errP.textContent = errMsg;
        contentEl.appendChild(errP);
      }

      const enText = cue ? cue.englishAnswer || cue.directAnswer : '';
      const hiText = cue ? cue.hindiAnswer : '';
      const isHiFirst = langMode === 'hi';

      if (generatingNow && !enText && !hiText) {
        const loading = doc.createElement('p');
        loading.textContent = isHiFirst
          ? 'सोच रहा हूँ... हिन्दी और English में उत्तर तैयार हो रहा है...'
          : 'Thinking & writing English and Hindi answer...';
        loading.style.color = '#a1a1aa';
        contentEl.appendChild(loading);
        return;
      }

      const appendEn = (withTopBorder: boolean) => {
        if (!enText) return;
        const enLabel = doc.createElement('div');
        enLabel.textContent = generatingNow ? 'ENGLISH · WRITING...' : 'ENGLISH';
        enLabel.style.cssText = withTopBorder
          ? 'font-size:10px;font-weight:600;color:#7dd3fc;margin-top:6px;margin-bottom:2px;border-top:1px solid rgba(255,255,255,0.1);padding-top:6px;'
          : 'font-size:10px;font-weight:600;color:#7dd3fc;margin-bottom:2px;';
        const enP = doc.createElement('p');
        enP.style.cssText = 'margin:0 0 8px;color:#fafafa;white-space:pre-line;';
        enP.textContent = enText;
        contentEl.appendChild(enLabel);
        contentEl.appendChild(enP);
      };

      const appendHi = (withTopBorder: boolean) => {
        if (!hiText) return;
        const hiLabel = doc.createElement('div');
        hiLabel.textContent =
          generatingNow && isHiFirst && !enText ? 'HINDI (हिन्दी) · WRITING...' : 'HINDI (हिन्दी)';
        hiLabel.style.cssText = withTopBorder
          ? 'font-size:10px;font-weight:600;color:#7dd3fc;margin-top:6px;margin-bottom:2px;border-top:1px solid rgba(255,255,255,0.1);padding-top:6px;'
          : 'font-size:10px;font-weight:600;color:#7dd3fc;margin-bottom:2px;';
        const hiP = doc.createElement('p');
        hiP.style.cssText = 'margin:0 0 8px;color:#fafafa;white-space:pre-line;';
        hiP.textContent = hiText;
        contentEl.appendChild(hiLabel);
        contentEl.appendChild(hiP);
      };

      if (cue && (enText || hiText || cue.codeSnippet)) {
        if (isHiFirst) {
          appendHi(false);
          appendEn(Boolean(hiText));
        } else {
          appendEn(false);
          appendHi(Boolean(enText));
        }

        if (cue.codeSnippet) {
          const pre = doc.createElement('pre');
          pre.style.cssText =
            'margin:6px 0 0;padding:8px;border-radius:8px;background:rgba(0,0,0,0.65);color:#e4e4e7;font-family:monospace;font-size:11px;overflow-x:auto;';
          pre.textContent = cue.codeSnippet;
          contentEl.appendChild(pre);
        }
        contentEl.scrollTop = prevScroll;
      } else if (!errMsg) {
        const empty = doc.createElement('p');
        empty.style.color = '#a1a1aa';
        empty.textContent = isHiFirst
          ? 'इस विंडो को स्क्रीन पर कहीं भी ले जाएं। Listen दबाएं या ऊपर हिन्दी/English में पूछें।'
          : 'Drag this window anywhere outside your browser tab. Tap Listen or type a question above.';
        contentEl.appendChild(empty);
      }
    },
    [askQuestion, handleCaptureAudioSlice, handleToggleListening]
  );

  useEffect(() => {
    syncPiPWindow(
      activeCue,
      isListening,
      isGenerating,
      errorMessage,
      languageMode,
      isProcessingAudioSlice
    );
  }, [
    activeCue,
    errorMessage,
    isGenerating,
    isListening,
    isProcessingAudioSlice,
    languageMode,
    syncPiPWindow,
  ]);

  const handleOpenPiP = useCallback(async () => {
    setPipNotice(null);
    const pipApi = (window as unknown as { documentPictureInPicture?: DocumentPiPApi })
      .documentPictureInPicture;

    if (!pipApi) {
      setOverlayEnabled(true);
      setStealthHidden(false);
      setCornerCardExpanded(true);
      setPipNotice(
        'Floating outside the browser tab requires Chrome/Edge desktop Document PiP or the Mac/Windows Desktop App under Extension & App.'
      );
      return;
    }

    try {
      const pipWin = await pipApi.requestWindow({ width: 420, height: 380 });
      pipWindowRef.current = pipWin;
      syncPiPWindow(
        activeCue,
        isListening,
        isGenerating,
        errorMessage,
        languageMode,
        isProcessingAudioSlice
      );
    } catch (err) {
      setOverlayEnabled(true);
      setStealthHidden(false);
      setCornerCardExpanded(true);
      setPipNotice(
        err instanceof Error
          ? err.message
          : 'Could not open floating PiP window. Use the draggable Siri Corner Bar or download the Desktop App.'
      );
    }
  }, [
    activeCue,
    errorMessage,
    isGenerating,
    isListening,
    isProcessingAudioSlice,
    languageMode,
    syncPiPWindow,
  ]);

  useEffect(() => {
    return () => {
      if (askAbortRef.current) {
        askAbortRef.current.abort();
      }
      stopListening();
      if (pipWindowRef.current && !pipWindowRef.current.closed) {
        pipWindowRef.current.close();
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [stopListening]);

  return (
    <div className="glass-canvas min-h-screen text-zinc-950 dark:text-zinc-50">
      <TopBar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        isListening={isListening}
        onToggleListening={handleToggleListening}
      />

      <div className="mx-auto flex max-w-[1440px] flex-col lg:flex-row">
        <ContextSidebar
          profile={profile}
          onChangeProfile={setProfile}
          languageMode={languageMode}
          onChangeLanguageMode={setLanguageMode}
          answerStyle={answerStyle}
          onChangeAnswerStyle={setAnswerStyle}
          audioInputMode={audioInputMode}
          onChangeAudioInputMode={setAudioInputMode}
          isDark={isDark}
          onToggleTheme={() => setIsDark((prev) => !prev)}
        />

        <main className="min-w-0 flex-1 p-4 sm:p-6 pb-20">
          {activeSection === 'desk' && (
            <LiveDeskView
              isListening={isListening}
              listeningSeconds={listeningSeconds}
              interimTranscript={interimTranscript}
              micNotice={micNotice}
              onToggleListening={handleToggleListening}
              onCaptureAudioSlice={handleCaptureAudioSlice}
              isProcessingAudioSlice={isProcessingAudioSlice}
              onSubmitQuestion={askQuestion}
              isGenerating={isGenerating}
              errorMessage={errorMessage}
              activeCue={activeCue}
              history={history}
              onSelectHistoryCue={setActiveCue}
              onClearHistory={() => {
                setHistory([]);
                setActiveCue(null);
              }}
              cornerCardExpanded={overlayEnabled && !stealthHidden && cornerCardExpanded}
              onToggleCornerCard={() => {
                if (!overlayEnabled) setOverlayEnabled(true);
                if (stealthHidden) {
                  setStealthHidden(false);
                  setCornerCardExpanded(true);
                } else {
                  setCornerCardExpanded((prev) => !prev);
                }
              }}
              onOpenPiP={handleOpenPiP}
              pipNotice={pipNotice}
            />
          )}

          {activeSection === 'overlay' && (
            <CornerOverlaySettingsView
              overlayEnabled={overlayEnabled}
              stealthHidden={stealthHidden}
              barMode={barMode}
              corner={corner}
              opacity={opacity}
              keywordsOnly={keywordsOnly}
              speakOutLoud={speakOutLoud}
              onToggleOverlay={() => {
                setOverlayEnabled((prev) => !prev);
                setStealthHidden(false);
              }}
              onToggleStealthHide={() => setStealthHidden((prev) => !prev)}
              onChangeBarMode={setBarMode}
              onChangeCorner={setCorner}
              onChangeOpacity={setOpacity}
              onToggleKeywordsOnly={() => setKeywordsOnly((prev) => !prev)}
              onToggleSpeakOutLoud={() => setSpeakOutLoud((prev) => !prev)}
              onOpenPiP={handleOpenPiP}
              onOpenCompanion={() => setActiveSection('companion')}
              pipNotice={pipNotice}
            />
          )}

          {(activeSection === 'companion' || activeSection === 'deploy') && (
            <CompanionDownloadView mode={activeSection} />
          )}
        </main>
      </div>

      <CornerOverlayHud
        enabled={overlayEnabled}
        stealthHidden={stealthHidden}
        barMode={barMode}
        expanded={cornerCardExpanded}
        corner={corner}
        opacity={opacity}
        keywordsOnly={keywordsOnly}
        speakOutLoud={speakOutLoud}
        languageMode={languageMode}
        onChangeLanguageMode={setLanguageMode}
        isListening={isListening}
        isLoading={isGenerating}
        isProcessingAudioSlice={isProcessingAudioSlice}
        errorMessage={errorMessage}
        interimTranscript={interimTranscript}
        activeCue={activeCue}
        onToggleListening={handleToggleListening}
        onCaptureAudioSlice={handleCaptureAudioSlice}
        onSubmitQuestion={askQuestion}
        onToggleExpanded={() => setCornerCardExpanded((prev) => !prev)}
        onChangeBarMode={setBarMode}
        onToggleStealthHide={() => setStealthHidden((prev) => !prev)}
        onToggleSpeakOutLoud={() => setSpeakOutLoud((prev) => !prev)}
        onOpenPiP={handleOpenPiP}
        onOpenCompanion={() => {
          setActiveSection('companion');
          setCornerCardExpanded(false);
        }}
      />
    </div>
  );
}
