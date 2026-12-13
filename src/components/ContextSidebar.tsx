import { useState } from 'react';
import { ChevronDown, ChevronUp, Mic, Monitor, Moon, Sun } from 'lucide-react';
import type { AnswerStyle, CandidateProfile, LanguageMode } from '../utils/interviewLogic';

export type AudioInputMode = 'mic' | 'tab';

interface ContextSidebarProps {
  profile: CandidateProfile;
  onChangeProfile: (updated: CandidateProfile) => void;
  languageMode: LanguageMode;
  onChangeLanguageMode: (mode: LanguageMode) => void;
  answerStyle: AnswerStyle;
  onChangeAnswerStyle: (style: AnswerStyle) => void;
  audioInputMode: AudioInputMode;
  onChangeAudioInputMode: (mode: AudioInputMode) => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

const LANGUAGE_OPTIONS: Array<{ id: LanguageMode; label: string }> = [
  { id: 'auto', label: 'Auto (EN+HI)' },
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'Hindi' },
  { id: 'hinglish', label: 'Hinglish' },
];

const STYLE_OPTIONS: Array<{ id: AnswerStyle; label: string }> = [
  { id: 'keywords', label: 'Quick Cue' },
  { id: 'concise', label: 'Balanced' },
  { id: 'technical', label: 'Full AI' },
];

export function ContextSidebar({
  profile,
  onChangeProfile,
  languageMode,
  onChangeLanguageMode,
  answerStyle,
  onChangeAnswerStyle,
  audioInputMode,
  onChangeAudioInputMode,
  isDark,
  onToggleTheme,
}: ContextSidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <aside
      aria-label="Interview settings and candidate context"
      className="glass-panel w-full shrink-0 rounded-none border-x-0 border-t-0 px-4 py-3 lg:m-4 lg:mr-0 lg:w-72 lg:self-start lg:rounded-2xl lg:border lg:p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          className="inline-flex items-center gap-1.5 text-left font-display text-sm font-semibold text-zinc-950 lg:pointer-events-none lg:cursor-default cursor-pointer dark:text-white"
        >
          <span>Session Setup</span>
          <span className="lg:hidden text-zinc-500">
            {mobileOpen ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          className="inline-flex items-center gap-1.5 rounded-lg border border-black/10 bg-white/70 px-2.5 py-1.5 text-xs font-medium text-zinc-800 hover:bg-white cursor-pointer whitespace-nowrap shrink-0 dark:border-white/15 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/10"
        >
          {isDark ? (
            <>
              <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Light</span>
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Dark</span>
            </>
          )}
        </button>
      </div>

      <div className={`mt-5 space-y-6 ${mobileOpen ? 'block' : 'hidden lg:block'}`}>
        <div>
          <span className="mb-2 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
            Audio Source
          </span>
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-black/[0.045] p-1 dark:bg-white/[0.06]">
            <button
              type="button"
              onClick={() => onChangeAudioInputMode('mic')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                audioInputMode === 'mic'
                  ? 'bg-white text-zinc-950 shadow-xs dark:bg-zinc-900 dark:text-white'
                  : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              <Mic className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Microphone</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeAudioInputMode('tab')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                audioInputMode === 'tab'
                  ? 'bg-white text-zinc-950 shadow-xs dark:bg-zinc-900 dark:text-white'
                  : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tab Audio</span>
            </button>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
            {audioInputMode === 'tab'
              ? 'Select your Google Meet or Zoom browser tab with "Share tab audio" checked.'
              : 'Captures room audio from your laptop mic in English & Hindi.'}
          </p>
        </div>

        <div>
          <span className="mb-2 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
            Transcription & Answer Language
          </span>
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-black/[0.045] p-1 dark:bg-white/[0.06]">
            {LANGUAGE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeLanguageMode(opt.id)}
                className={`rounded-lg px-2 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  languageMode === opt.id
                    ? 'bg-white text-zinc-950 shadow-xs dark:bg-zinc-900 dark:text-white'
                    : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="mb-2 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
            Cue Card Style
          </span>
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-black/[0.045] p-1 dark:bg-white/[0.06]">
            {STYLE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeAnswerStyle(opt.id)}
                className={`rounded-lg px-2 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  answerStyle === opt.id
                    ? 'bg-white text-zinc-950 shadow-xs dark:bg-zinc-900 dark:text-white'
                    : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="border-t border-black/5 pt-5 dark:border-white/10">
          <h3 className="font-display mb-3 text-sm font-semibold text-zinc-950 dark:text-white">
            Your Profile Context
          </h3>
          <div className="space-y-3">
            <div>
              <label
                htmlFor="profile-role"
                className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400"
              >
                Target Role
              </label>
              <input
                id="profile-role"
                type="text"
                value={profile.targetRole}
                onChange={(e) => onChangeProfile({ ...profile, targetRole: e.target.value })}
                placeholder="e.g. Frontend Developer Intern"
                className="w-full rounded-xl border border-black/10 bg-white/75 px-3 py-2 text-xs text-zinc-950 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-white/10 dark:bg-black/60 dark:text-zinc-100 dark:focus:border-white/30 dark:focus:bg-black"
              />
            </div>

            <div>
              <label
                htmlFor="profile-exp"
                className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400"
              >
                Year / Experience
              </label>
              <input
                id="profile-exp"
                type="text"
                value={profile.experienceLevel}
                onChange={(e) => onChangeProfile({ ...profile, experienceLevel: e.target.value })}
                placeholder="e.g. Final Year B.Tech · 1 Internship"
                className="w-full rounded-xl border border-black/10 bg-white/75 px-3 py-2 text-xs text-zinc-950 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-white/10 dark:bg-black/60 dark:text-zinc-100 dark:focus:border-white/30 dark:focus:bg-black"
              />
            </div>

            <div>
              <label
                htmlFor="profile-notes"
                className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400"
              >
                Key Projects & Tech Stack
              </label>
              <textarea
                id="profile-notes"
                rows={4}
                value={profile.backgroundNotes}
                onChange={(e) => onChangeProfile({ ...profile, backgroundNotes: e.target.value })}
                placeholder="Paste 2-3 project highlights so 'Tell me about yourself' and behavioral answers fit you..."
                className="w-full resize-y rounded-xl border border-black/10 bg-white/75 px-3 py-2 text-xs leading-relaxed text-zinc-950 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-white/10 dark:bg-black/60 dark:text-zinc-100 dark:focus:border-white/30 dark:focus:bg-black"
              />
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
