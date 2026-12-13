import { useState, type FormEvent } from 'react';
import {
  AudioLines,
  Check,
  Copy,
  Eye,
  Mic,
  MicOff,
  PictureInPicture2,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import {
  SAMPLE_INTERVIEW_PROMPTS,
  formatDurationClock,
  type InterviewCue,
} from '../utils/interviewLogic';

interface LiveDeskViewProps {
  isListening: boolean;
  listeningSeconds: number;
  interimTranscript: string;
  micNotice: string | null;
  onToggleListening: () => void;
  onCaptureAudioSlice: () => void;
  isProcessingAudioSlice: boolean;
  onSubmitQuestion: (question: string) => void;
  isGenerating: boolean;
  errorMessage: string | null;
  activeCue: InterviewCue | null;
  history: InterviewCue[];
  onSelectHistoryCue: (cue: InterviewCue) => void;
  onClearHistory: () => void;
  cornerCardExpanded: boolean;
  onToggleCornerCard: () => void;
  onOpenPiP: () => void;
  pipNotice: string | null;
}

export function LiveDeskView({
  isListening,
  listeningSeconds,
  interimTranscript,
  micNotice,
  onToggleListening,
  onCaptureAudioSlice,
  isProcessingAudioSlice,
  onSubmitQuestion,
  isGenerating,
  errorMessage,
  activeCue,
  history,
  onSelectHistoryCue,
  onClearHistory,
  cornerCardExpanded,
  onToggleCornerCard,
  onOpenPiP,
  pipNotice,
}: LiveDeskViewProps) {
  const [manualInput, setManualInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = manualInput.trim();
    if (!cleaned || isGenerating) return;
    onSubmitQuestion(cleaned);
    setManualInput('');
  };

  const handleCopy = async (cue: InterviewCue) => {
    const english = cue.englishAnswer || cue.directAnswer;
    const text = [
      `English:\n${english}`,
      cue.hindiAnswer ? `\nHindi:\n${cue.hindiAnswer}` : '',
      cue.codeSnippet ? `\n${cue.codeSnippet}` : '',
    ]
      .join('\n')
      .trim();

    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(cue.id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  const filteredHistory = history.filter((item) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      item.question.toLowerCase().includes(q) ||
      (item.englishAnswer || item.directAnswer).toLowerCase().includes(q) ||
      (item.hindiAnswer || '').toLowerCase().includes(q) ||
      item.detectedLanguage.toLowerCase().includes(q)
    );
  });

  const activeEnglish = activeCue ? activeCue.englishAnswer || activeCue.directAnswer : '';
  const activeHindi = activeCue ? activeCue.hindiAnswer : '';

  return (
    <div className="space-y-5">
      {/* Audio Capture & Question Input Panel */}
      <section
        aria-label="Live listening and question input"
        className="glass-panel rounded-2xl p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-black/5 pb-4 dark:border-white/10">
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <h1 className="font-display text-lg font-semibold text-zinc-950 dark:text-white">
                Live Interview Desk
              </h1>
              <span
                className={`font-mono text-xs tabular-nums ${
                  isListening
                    ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                {isListening
                  ? `Listening · ${formatDurationClock(listeningSeconds)}`
                  : 'Standby · 00:00'}
              </span>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Transcribes English & Hindi and gives instant human-sounding answers in both
              languages. Drag the Siri bar anywhere, or pop it out above Zoom/Meet.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleListening}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isListening
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'border border-black/10 bg-white/75 text-zinc-900 hover:bg-white dark:border-white/15 dark:bg-white/5 dark:text-zinc-100 dark:hover:bg-white/10'
              }`}
            >
              {isListening ? (
                <>
                  <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Pause Mic</span>
                </>
              ) : (
                <>
                  <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Listen Live</span>
                </>
              )}
            </button>

            {isListening && (
              <button
                type="button"
                onClick={onCaptureAudioSlice}
                disabled={isProcessingAudioSlice || isGenerating}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
              >
                <AudioLines className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isProcessingAudioSlice ? 'Transcribing...' : 'Answer Last Audio'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleCornerCard}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                cornerCardExpanded
                  ? 'border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                  : 'border-black/10 bg-white/75 text-zinc-700 hover:bg-white dark:border-white/15 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/10'
              }`}
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{cornerCardExpanded ? 'Corner Cue On' : 'Show Corner Cue'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenPiP}
              className="inline-flex items-center gap-1.5 rounded-xl border border-black/10 bg-white/75 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-white cursor-pointer whitespace-nowrap shrink-0 dark:border-white/15 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/10"
            >
              <PictureInPicture2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Float Outside Tab</span>
            </button>
          </div>
        </div>

        {(micNotice || pipNotice) && (
          <div className="mt-3 rounded-xl border border-amber-300/60 bg-amber-50/80 px-3.5 py-2 text-xs text-amber-950 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-200">
            {micNotice || pipNotice}
          </div>
        )}

        {interimTranscript && (
          <div className="mt-3 rounded-xl border border-black/5 bg-black/[0.03] px-3.5 py-2.5 text-xs text-zinc-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300">
            <span className="font-medium text-zinc-500 dark:text-zinc-400">Live Heard: </span>
            <span>{interimTranscript}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-2 sm:flex-row">
          <label htmlFor="manual-question-input" className="sr-only">
            Type or paste an interview question in English or Hindi
          </label>
          <input
            id="manual-question-input"
            type="text"
            value={manualInput}
            onChange={(e) => setManualInput(e.target.value)}
            placeholder="Type or paste an interviewer question (English, Hindi, or Hinglish)..."
            className="flex-1 rounded-xl border border-black/10 bg-white/80 px-3.5 py-2.5 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-white/10 dark:bg-black/60 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-white/30 dark:focus:bg-black"
          />
          <button
            type="submit"
            disabled={isGenerating || !manualInput.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isGenerating ? 'Thinking...' : 'Get Answer'}</span>
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">Quick test:</span>
          {SAMPLE_INTERVIEW_PROMPTS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              disabled={isGenerating}
              onClick={() => onSubmitQuestion(sample.question)}
              className="rounded-lg border border-black/10 bg-white/60 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-white disabled:opacity-50 cursor-pointer whitespace-nowrap dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300 dark:hover:bg-white/10"
            >
              {sample.label}
            </button>
          ))}
        </div>
      </section>

      {/* Active Answer Card — Direct English & Hindi human language, zero bullet points */}
      <section
        aria-label="Active answer cue"
        data-testid="active-cue-section"
        className="glass-panel rounded-2xl p-6"
      >
        {errorMessage && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-300/60 bg-red-50/80 px-4 py-3 text-xs text-red-900 dark:border-red-500/30 dark:bg-red-950/40 dark:text-red-200"
          >
            {errorMessage}
          </div>
        )}

        {isGenerating && !activeEnglish && !activeHindi ? (
          <div className="space-y-4 animate-pulse" aria-busy="true">
            <div className="h-3.5 w-40 rounded bg-black/10 dark:bg-white/10" />
            <div className="h-6 w-3/4 rounded bg-black/10 dark:bg-white/10" />
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="h-24 rounded-xl bg-black/5 dark:bg-white/5" />
              <div className="h-24 rounded-xl bg-black/5 dark:bg-white/5" />
            </div>
          </div>
        ) : activeCue ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-black/5 pb-4 dark:border-white/10">
              <div className="space-y-1.5 max-w-2xl">
                <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                  <span>{activeCue.detectedLanguage}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeCue.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{activeCue.timestamp}</span>
                  {isGenerating && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-blue-600 dark:text-sky-400">
                        Streaming answer...
                      </span>
                    </>
                  )}
                </div>
                <h2 className="font-display text-xl font-semibold text-zinc-950 text-balance dark:text-white">
                  {activeCue.question}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => handleCopy(activeCue)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-black/10 bg-white/70 px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-white cursor-pointer whitespace-nowrap shrink-0 dark:border-white/15 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/10"
              >
                {copiedId === activeCue.id ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy Answer</span>
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div>
                <h3 className="mb-1.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  English Answer
                </h3>
                <p className="whitespace-pre-line text-[15px] leading-relaxed text-zinc-900 dark:text-zinc-100">
                  {activeEnglish || (isGenerating ? 'Writing English response...' : '')}
                </p>
              </div>

              {(activeHindi || isGenerating) && (
                <div className="border-t border-black/5 pt-4 md:border-t-0 md:border-l md:pt-0 md:pl-6 dark:border-white/10">
                  <h3 className="mb-1.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                    Hindi Answer (हिन्दी)
                  </h3>
                  <p className="whitespace-pre-line text-[15px] leading-relaxed text-zinc-900 dark:text-zinc-100">
                    {activeHindi || 'Writing Hindi response...'}
                  </p>
                </div>
              )}
            </div>

            {activeCue.codeSnippet && (
              <div>
                <h3 className="mb-1.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  Reference Code
                </h3>
                <pre className="overflow-x-auto rounded-xl border border-black/10 bg-zinc-950 p-3.5 font-mono text-xs leading-relaxed text-zinc-100 dark:border-white/10 dark:bg-black">
                  <code>{activeCue.codeSnippet}</code>
                </pre>
              </div>
            )}

            {activeCue.followUpHint && (
              <div className="border-t border-black/5 pt-3.5 text-xs text-zinc-600 dark:border-white/10 dark:text-zinc-400">
                <span className="font-semibold text-zinc-900 dark:text-zinc-200">
                  Likely Follow-Up:{' '}
                </span>
                <span>{activeCue.followUpHint}</span>
              </div>
            )}
          </div>
        ) : (
          <div className="py-8 text-center">
            <h2 className="font-display text-base font-semibold text-zinc-950 dark:text-white">
              Ready for your first interview question
            </h2>
            <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              Tap <strong>Start Listening</strong> or the Siri corner bar to get direct, simple
              answers in both English and Hindi—no bullet points.
            </p>
            <div className="mt-5">
              <button
                type="button"
                onClick={() => onSubmitQuestion(SAMPLE_INTERVIEW_PROMPTS[0].question)}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
              >
                <span>Try "Tell me about yourself"</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Session History */}
      <section
        aria-label="Session question history"
        className="glass-panel rounded-2xl p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/5 pb-3.5 dark:border-white/10">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-sm font-semibold text-zinc-950 dark:text-white">
              Session History
            </h2>
            <span className="font-mono text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
              {history.length} saved
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-zinc-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Filter session history"
                placeholder="Search questions..."
                className="w-44 rounded-xl border border-black/10 bg-white/75 py-1.5 pr-2.5 pl-8 text-xs text-zinc-950 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-white/10 dark:bg-black/60 dark:text-zinc-100"
              />
            </div>

            {history.length > 0 && (
              <button
                type="button"
                onClick={onClearHistory}
                aria-label="Clear session history"
                className="inline-flex items-center gap-1 rounded-xl border border-black/10 bg-white/60 px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:bg-white cursor-pointer dark:border-white/10 dark:bg-white/5 dark:text-zinc-300 dark:hover:bg-white/10"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>

        {filteredHistory.length === 0 ? (
          <p className="py-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
            {history.length === 0
              ? 'Questions and bilingual answers from this session will appear here.'
              : 'No questions match your search filter.'}
          </p>
        ) : (
          <div className="divide-y divide-black/5 dark:divide-white/10">
            {filteredHistory.map((item) => {
              const isSelected = activeCue?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectHistoryCue(item)}
                  className={`flex w-full items-center justify-between gap-4 rounded-xl py-3 px-2.5 text-left transition-colors hover:bg-black/[0.03] cursor-pointer dark:hover:bg-white/[0.04] ${
                    isSelected ? 'bg-black/[0.045] dark:bg-white/[0.07]' : ''
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-zinc-950 dark:text-zinc-100">
                      {item.question}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-zinc-500 dark:text-zinc-400">
                      {item.detectedLanguage} · {item.englishAnswer || item.directAnswer}
                    </p>
                  </div>
                  <span className="font-mono text-xs text-zinc-500 tabular-nums shrink-0 dark:text-zinc-400">
                    {item.timestamp}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
