import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  AudioLines,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  GripHorizontal,
  Mic,
  Minimize2,
  PictureInPicture2,
  RotateCcw,
  Send,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { CornerPosition, InterviewCue, LanguageMode } from '../utils/interviewLogic';

export type CornerBarDisplayMode = 'bar' | 'icon';

interface CornerOverlayHudProps {
  enabled: boolean;
  stealthHidden: boolean;
  barMode: CornerBarDisplayMode;
  expanded: boolean;
  corner: CornerPosition;
  opacity: number;
  keywordsOnly?: boolean;
  speakOutLoud: boolean;
  languageMode: LanguageMode;
  onChangeLanguageMode: (mode: LanguageMode) => void;
  isListening: boolean;
  isLoading: boolean;
  isProcessingAudioSlice?: boolean;
  errorMessage?: string | null;
  interimTranscript: string;
  activeCue: InterviewCue | null;
  onToggleListening: () => void;
  onCaptureAudioSlice?: () => void;
  onSubmitQuestion: (question: string) => void;
  onToggleExpanded: () => void;
  onChangeBarMode: (mode: CornerBarDisplayMode) => void;
  onToggleStealthHide: () => void;
  onToggleSpeakOutLoud: () => void;
  onOpenPiP: () => void;
  onOpenCompanion?: () => void;
}

const CORNER_CLASS: Record<CornerPosition, string> = {
  'bottom-right': 'bottom-4 right-4 items-end',
  'bottom-left': 'bottom-4 left-4 items-start',
  'top-right': 'top-16 right-4 items-end',
  'top-left': 'top-16 left-4 items-start',
};

function SiriVoiceOrb({ isListening }: { isListening: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
        isListening
          ? 'bg-gradient-to-tr from-sky-500 via-indigo-500 to-cyan-400 text-white shadow-sm'
          : 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
      }`}
    >
      {isListening ? (
        <span className="flex items-center gap-[2px] h-3.5">
          <span
            className="siri-wave-bar w-[2px] h-3 rounded-full bg-white"
            style={{ animationDelay: '0ms' }}
          />
          <span
            className="siri-wave-bar w-[2px] h-3.5 rounded-full bg-white"
            style={{ animationDelay: '180ms' }}
          />
          <span
            className="siri-wave-bar w-[2px] h-2.5 rounded-full bg-white"
            style={{ animationDelay: '340ms' }}
          />
          <span
            className="siri-wave-bar w-[2px] h-3 rounded-full bg-white"
            style={{ animationDelay: '120ms' }}
          />
        </span>
      ) : (
        <Mic className="h-3.5 w-3.5" />
      )}
    </span>
  );
}

function firstSentenceOnly(text: string): string {
  const firstPara = text.split(/\n+/)[0] ?? text;
  const match = firstPara.match(/^[^.!?।]+[.!?।]?/);
  return match ? match[0].trim() : firstPara.trim();
}

export function CornerOverlayHud({
  enabled,
  stealthHidden,
  barMode,
  expanded,
  corner,
  opacity,
  keywordsOnly = false,
  speakOutLoud,
  languageMode,
  onChangeLanguageMode,
  isListening,
  isLoading,
  isProcessingAudioSlice = false,
  errorMessage = null,
  interimTranscript,
  activeCue,
  onToggleListening,
  onCaptureAudioSlice,
  onSubmitQuestion,
  onToggleExpanded,
  onChangeBarMode,
  onToggleStealthHide,
  onToggleSpeakOutLoud,
  onOpenPiP,
  onOpenCompanion,
}: CornerOverlayHudProps) {
  const [quickText, setQuickText] = useState('');
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const containerRef = useRef<HTMLElement | null>(null);
  const didDragRef = useRef(false);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origLeft: number;
    origTop: number;
    active: boolean;
  } | null>(null);

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const drag = dragStateRef.current;
      const el = containerRef.current;
      if (!drag || e.pointerId !== drag.pointerId || !el) return;

      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (!drag.active && Math.hypot(dx, dy) < 5) {
        return;
      }
      drag.active = true;
      didDragRef.current = true;

      const rect = el.getBoundingClientRect();
      const maxX = Math.max(8, window.innerWidth - rect.width - 8);
      const maxY = Math.max(8, window.innerHeight - rect.height - 8);
      const nextX = Math.min(Math.max(8, drag.origLeft + dx), maxX);
      const nextY = Math.min(Math.max(8, drag.origTop + dy), maxY);
      setDragPos({ x: nextX, y: nextY });
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (dragStateRef.current && e.pointerId === dragStateRef.current.pointerId) {
        dragStateRef.current = null;
        if (didDragRef.current) {
          window.setTimeout(() => {
            didDragRef.current = false;
          }, 50);
        }
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, []);

  const handleStartDrag = (e: ReactPointerEvent<HTMLElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('input, textarea, select')) {
      return;
    }
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    didDragRef.current = false;
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origLeft: rect.left,
      origTop: rect.top,
      active: false,
    };
  };

  const guardClick = (action: () => void) => () => {
    if (didDragRef.current) return;
    action();
  };

  const handleQuickAsk = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = quickText.trim();
    if (!cleaned || isLoading) return;
    onSubmitQuestion(cleaned);
    setQuickText('');
  };

  if (!enabled) {
    return null;
  }

  if (stealthHidden) {
    return (
      <div className={`fixed z-50 flex flex-col ${CORNER_CLASS[corner]}`}>
        <button
          type="button"
          onClick={onToggleStealthHide}
          aria-label="Show corner cue overlay"
          title="Show Siri Corner Bar (Ctrl+Shift+H)"
          className="glass-siri-bar inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-medium text-zinc-800 hover:text-zinc-950 cursor-pointer dark:text-zinc-200 dark:hover:text-white"
        >
          <Eye className="h-3 w-3" aria-hidden="true" />
          <span>Show Cue</span>
        </button>
      </div>
    );
  }

  const isTopCorner = !dragPos && (corner === 'top-left' || corner === 'top-right');
  const rawEnglish = activeCue ? activeCue.englishAnswer || activeCue.directAnswer : '';
  const rawHindi = activeCue ? activeCue.hindiAnswer : '';
  const englishText = keywordsOnly && rawEnglish ? firstSentenceOnly(rawEnglish) : rawEnglish;
  const hindiText = keywordsOnly && rawHindi ? firstSentenceOnly(rawHindi) : rawHindi;
  const hasPartialAnswer = Boolean(englishText || hindiText || activeCue?.codeSnippet);

  const isHindiPriority = languageMode === 'hi';

  const englishSection = englishText ? (
    <div>
      <div className="flex items-center justify-between gap-2">
        <span className="block text-[10px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
          English
        </span>
        {isLoading && (
          <span className="text-[10px] font-medium text-blue-600 dark:text-sky-400">
            Writing...
          </span>
        )}
      </div>
      <p className="mt-0.5 whitespace-pre-line text-zinc-950 dark:text-zinc-100">{englishText}</p>
    </div>
  ) : null;

  const hindiSection = hindiText ? (
    <div>
      <div className="flex items-center justify-between gap-2">
        <span className="block text-[10px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
          Hindi (हिन्दी)
        </span>
        {isLoading && isHindiPriority && !englishText && (
          <span className="text-[10px] font-medium text-blue-600 dark:text-sky-400">
            Writing...
          </span>
        )}
      </div>
      <p className="mt-0.5 whitespace-pre-line text-zinc-950 dark:text-zinc-100">{hindiText}</p>
    </div>
  ) : null;

  const cardElement = expanded ? (
    <div
      data-testid="corner-overlay-hud"
      style={{ opacity }}
      className="glass-siri-bar w-[380px] max-w-[calc(100vw-1.5rem)] rounded-2xl p-3.5 text-zinc-950 dark:text-zinc-50"
    >
      <div
        onPointerDown={handleStartDrag}
        className="flex items-center justify-between gap-2 border-b border-black/10 pb-2 touch-none cursor-grab active:cursor-grabbing dark:border-white/15"
        title="Drag anywhere on screen"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <GripHorizontal
            className="h-3.5 w-3.5 shrink-0 text-zinc-500 dark:text-zinc-400"
            aria-hidden="true"
          />
          <span className="font-display text-xs font-semibold text-zinc-950 dark:text-white truncate">
            {activeCue ? `${activeCue.detectedLanguage} · ${activeCue.category}` : 'Siri Cue Box'}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {dragPos && (
            <button
              type="button"
              onClick={() => setDragPos(null)}
              title="Snap back to corner"
              aria-label="Snap back to corner"
              className="rounded-lg p-1.5 text-zinc-600 hover:bg-black/10 hover:text-zinc-950 cursor-pointer dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={onToggleSpeakOutLoud}
            title={speakOutLoud ? 'Voice readback enabled' : 'Silent visual cue only'}
            aria-label={speakOutLoud ? 'Mute voice readback' : 'Enable voice readback'}
            className={`rounded-lg p-1.5 cursor-pointer ${
              speakOutLoud
                ? 'bg-blue-600 text-white'
                : 'text-zinc-600 hover:bg-black/10 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white'
            }`}
          >
            {speakOutLoud ? (
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenPiP}
            title="Float outside website above Zoom/Meet (Chrome)"
            aria-label="Float Always-on-Top window outside website"
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-zinc-700 hover:bg-black/10 hover:text-zinc-950 cursor-pointer dark:text-zinc-200 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <PictureInPicture2 className="h-3 w-3" aria-hidden="true" />
            <span>Pop Out</span>
          </button>
        </div>
      </div>

      {/* Popup language mode + live audio transcribe controls */}
      <div className="mt-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <label
            htmlFor="popup-lang-select"
            className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400"
          >
            Language
          </label>
          <select
            id="popup-lang-select"
            data-testid="popup-lang-select"
            value={languageMode}
            onChange={(e) => onChangeLanguageMode(e.target.value as LanguageMode)}
            className="rounded-lg border border-black/15 bg-white/60 px-2 py-1 text-[11px] font-medium text-zinc-950 focus:border-blue-600 focus:outline-none cursor-pointer dark:border-white/20 dark:bg-black/45 dark:text-white"
          >
            <option value="auto">EN + हिन्दी (Auto)</option>
            <option value="en">English Only</option>
            <option value="hi">हिन्दी (Hindi)</option>
            <option value="hinglish">Hinglish</option>
          </select>
        </div>

        {isListening && onCaptureAudioSlice && (
          <button
            type="button"
            onClick={onCaptureAudioSlice}
            disabled={isProcessingAudioSlice}
            className="inline-flex items-center gap-1 rounded-lg bg-zinc-950 px-2 py-1 text-[11px] font-medium text-white hover:bg-zinc-800 disabled:opacity-50 cursor-pointer dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            <AudioLines className="h-3 w-3" aria-hidden="true" />
            <span>{isProcessingAudioSlice ? 'Transcribing...' : 'Answer Audio'}</span>
          </button>
        )}
      </div>

      {/* Small text box right inside the floating corner widget */}
      <form onSubmit={handleQuickAsk} className="mt-2 flex items-center gap-1.5">
        <label htmlFor="siri-quick-input" className="sr-only">
          Type a quick question in English or Hindi
        </label>
        <input
          id="siri-quick-input"
          type="text"
          value={quickText}
          onChange={(e) => setQuickText(e.target.value)}
          placeholder={
            isHindiPriority
              ? 'हिन्दी या English में प्रश्न पूछें...'
              : 'Ask anything in English or Hindi...'
          }
          className="min-w-0 flex-1 rounded-xl border border-black/15 bg-white/45 px-2.5 py-1.5 text-xs text-zinc-950 placeholder:text-zinc-500 focus:border-blue-600 focus:bg-white/75 focus:outline-none dark:border-white/20 dark:bg-black/35 dark:text-white dark:placeholder:text-zinc-400 dark:focus:bg-black/60"
        />
        <button
          type="submit"
          disabled={isLoading || !quickText.trim()}
          aria-label="Send quick question"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-45 cursor-pointer"
        >
          <Send className="h-3 w-3" aria-hidden="true" />
        </button>
      </form>

      {interimTranscript && (
        <p className="mt-2 rounded-lg bg-black/[0.06] px-2.5 py-1.5 text-[11px] text-zinc-800 dark:bg-white/[0.08] dark:text-zinc-200">
          {interimTranscript}
        </p>
      )}

      {errorMessage && (
        <p
          role="alert"
          className="mt-2 rounded-lg border border-red-400/50 bg-red-500/15 px-2.5 py-1.5 text-[11px] text-red-900 dark:text-red-200"
        >
          {errorMessage}
        </p>
      )}

      <div className="mt-2.5 max-h-80 overflow-y-auto pr-1 pb-2">
        {isLoading && !hasPartialAnswer ? (
          <p className="text-xs text-zinc-600 dark:text-zinc-300">
            {isHindiPriority
              ? 'सोच रहा हूँ... हिन्दी और English में पूरा उत्तर लिखा जा रहा है...'
              : 'Thinking & writing your English and Hindi answer...'}
          </p>
        ) : hasPartialAnswer ? (
          <div className="space-y-2.5 text-xs leading-relaxed">
            {isHindiPriority ? (
              <>
                {hindiSection}
                {englishSection && (
                  <div className={hindiSection ? 'border-t border-black/10 pt-2 dark:border-white/10' : ''}>
                    {englishSection}
                  </div>
                )}
              </>
            ) : (
              <>
                {englishSection}
                {hindiSection && (
                  <div className={englishSection ? 'border-t border-black/10 pt-2 dark:border-white/10' : ''}>
                    {hindiSection}
                  </div>
                )}
              </>
            )}

            {activeCue?.codeSnippet && !keywordsOnly && (
              <div className="border-t border-black/10 pt-2 dark:border-white/10">
                <span className="block text-[10px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                  Code
                </span>
                <pre className="mt-1 overflow-x-auto rounded-lg bg-zinc-950/90 p-2 font-mono text-[11px] leading-relaxed text-zinc-100 dark:bg-black/80">
                  <code>{activeCue.codeSnippet}</code>
                </pre>
              </div>
            )}

            {activeCue?.followUpHint && !keywordsOnly && (
              <p className="border-t border-black/10 pt-2 text-[11px] text-zinc-600 dark:border-white/10 dark:text-zinc-300">
                <span className="font-semibold">Next follow-up: </span>
                {activeCue.followUpHint}
              </p>
            )}
          </div>
        ) : (
          <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
            {isHindiPriority
              ? 'Listen दबाएं या ऊपर हिन्दी या English में प्रश्न टाइप करें। आपको तुरंत पूरा उत्तर मिलेगा।'
              : 'Tap Listen or ask any question above. You will get a complete answer in English and Hindi right away.'}
          </p>
        )}
      </div>

      {onOpenCompanion && (
        <div className="mt-2 flex items-center justify-between gap-2 border-t border-black/10 pt-2 text-[11px] text-zinc-600 dark:border-white/10 dark:text-zinc-400">
          <span className="truncate">Want it to stay after closing browser?</span>
          <button
            type="button"
            onClick={onOpenCompanion}
            className="shrink-0 font-semibold text-blue-600 hover:underline cursor-pointer dark:text-sky-400"
          >
            Get Desktop Bar
          </button>
        </div>
      )}
    </div>
  ) : null;

  const barElement =
    barMode === 'icon' ? (
      <div
        data-testid="siri-corner-dock"
        onPointerDown={handleStartDrag}
        style={{ opacity }}
        title="Drag anywhere or tap to listen"
        className="glass-siri-bar flex items-center gap-1 rounded-full p-1.5 touch-none cursor-grab active:cursor-grabbing"
      >
        <button
          type="button"
          onClick={guardClick(onToggleListening)}
          aria-label={isListening ? 'Stop listening from corner icon' : 'Start listening from corner icon'}
          title={isListening ? 'Listening · Click to stop' : 'Tap to listen (English & Hindi)'}
          className="cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-blue-600"
        >
          <SiriVoiceOrb isListening={isListening} />
        </button>
        <button
          type="button"
          onClick={guardClick(() => {
            onChangeBarMode('bar');
            if (!expanded) onToggleExpanded();
          })}
          aria-label="Expand corner bar"
          title="Expand corner bar"
          className="rounded-full p-1 text-zinc-700 hover:text-zinc-950 cursor-pointer dark:text-zinc-300 dark:hover:text-white"
        >
          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    ) : (
      <div
        data-testid="siri-corner-dock"
        onPointerDown={handleStartDrag}
        style={{ opacity }}
        title="Drag bar anywhere on screen"
        className="glass-siri-bar flex h-11 items-center gap-2 rounded-full px-2 pr-2.5 touch-none cursor-grab active:cursor-grabbing"
      >
        <button
          type="button"
          onClick={guardClick(onToggleListening)}
          aria-label={isListening ? 'Stop listening from corner bar' : 'Start listening from corner bar'}
          className="inline-flex items-center gap-2 rounded-full pr-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
        >
          <SiriVoiceOrb isListening={isListening} />
          <span className="max-w-[130px] truncate text-xs font-medium text-zinc-950 dark:text-white">
            {isListening
              ? interimTranscript || (isHindiPriority ? 'Listening हिन्दी...' : 'Listening EN/HI...')
              : isLoading
                ? 'Answering...'
                : 'Ask CueDesk'}
          </span>
        </button>

        <div className="h-4 w-px bg-black/15 dark:bg-white/20" aria-hidden="true" />

        <button
          type="button"
          onClick={guardClick(onToggleExpanded)}
          aria-label={expanded ? 'Collapse corner cue card' : 'Expand corner cue card'}
          title={expanded ? 'Collapse cue box' : 'Open cue box'}
          className="rounded-full p-1.5 text-zinc-700 hover:bg-black/10 hover:text-zinc-950 cursor-pointer dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white"
        >
          {expanded ? (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={guardClick(() => onChangeBarMode('icon'))}
          aria-label="Shrink to compact corner icon"
          title="Shrink to small corner icon"
          className="rounded-full p-1.5 text-zinc-700 hover:bg-black/10 hover:text-zinc-950 cursor-pointer dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white"
        >
          <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={guardClick(onToggleStealthHide)}
          aria-label="Hide corner bar"
          title="Hide (Ctrl+Shift+H)"
          className="rounded-full p-1.5 text-zinc-700 hover:bg-black/10 hover:text-zinc-950 cursor-pointer dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white"
        >
          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    );

  return (
    <aside
      ref={containerRef}
      aria-label="Siri-style corner assistant bar"
      style={
        dragPos
          ? {
              left: `${dragPos.x}px`,
              top: `${dragPos.y}px`,
              right: 'auto',
              bottom: 'auto',
            }
          : undefined
      }
      className={`fixed z-50 flex flex-col gap-2.5 ${dragPos ? 'items-start' : CORNER_CLASS[corner]}`}
    >
      {isTopCorner ? (
        <>
          {barElement}
          {cardElement}
        </>
      ) : (
        <>
          {cardElement}
          {barElement}
        </>
      )}
    </aside>
  );
}
