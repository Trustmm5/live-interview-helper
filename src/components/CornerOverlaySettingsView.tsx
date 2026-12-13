import { Eye, EyeOff, PictureInPicture2, Volume2, VolumeX } from 'lucide-react';
import type { CornerPosition } from '../utils/interviewLogic';
import type { CornerBarDisplayMode } from './CornerOverlayHud';

interface CornerOverlaySettingsViewProps {
  overlayEnabled: boolean;
  stealthHidden: boolean;
  barMode: CornerBarDisplayMode;
  corner: CornerPosition;
  opacity: number;
  keywordsOnly: boolean;
  speakOutLoud: boolean;
  onToggleOverlay: () => void;
  onToggleStealthHide: () => void;
  onChangeBarMode: (mode: CornerBarDisplayMode) => void;
  onChangeCorner: (corner: CornerPosition) => void;
  onChangeOpacity: (opacity: number) => void;
  onToggleKeywordsOnly: () => void;
  onToggleSpeakOutLoud: () => void;
  onOpenPiP: () => void;
  onOpenCompanion?: () => void;
  pipNotice: string | null;
}

const CORNERS: Array<{ id: CornerPosition; label: string }> = [
  { id: 'bottom-right', label: 'Bottom Right' },
  { id: 'bottom-left', label: 'Bottom Left' },
  { id: 'top-right', label: 'Top Right' },
  { id: 'top-left', label: 'Top Left' },
];

export function CornerOverlaySettingsView({
  overlayEnabled,
  stealthHidden,
  barMode,
  corner,
  opacity,
  keywordsOnly,
  speakOutLoud,
  onToggleOverlay,
  onToggleStealthHide,
  onChangeBarMode,
  onChangeCorner,
  onChangeOpacity,
  onToggleKeywordsOnly,
  onToggleSpeakOutLoud,
  onOpenPiP,
  onOpenCompanion,
  pipNotice,
}: CornerOverlaySettingsViewProps) {
  return (
    <section
      aria-label="Corner bar configuration"
      className="glass-panel rounded-2xl p-6"
    >
      <div className="border-b border-black/5 pb-4 dark:border-white/10">
        <h1 className="font-display text-lg font-semibold text-zinc-950 dark:text-white">
          Siri-Style Corner Bar & Always-on-Top Window
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
          Keep a small liquid-glass listening bar or compact orb docked in your screen corner.
          Tap it to listen in English or Hindi and reveal concise answers right above the bar.
          Press <code className="font-mono">Ctrl+Shift+H</code> (or{' '}
          <code className="font-mono">Cmd+Shift+H</code>) to hide or restore instantly.
        </p>
      </div>

      {pipNotice && (
        <div className="mt-4 rounded-xl border border-amber-300/60 bg-amber-50/80 px-4 py-2.5 text-xs text-amber-950 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-200">
          {pipNotice}
        </div>
      )}

      <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="space-y-5">
          <div>
            <span className="mb-2 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Corner Bar Visibility
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onToggleOverlay}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer ${
                  overlayEnabled
                    ? 'bg-zinc-950 text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200'
                    : 'border border-black/10 bg-white/70 text-zinc-800 hover:bg-white dark:border-white/15 dark:bg-white/5 dark:text-zinc-100'
                }`}
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{overlayEnabled ? 'Corner Bar Enabled' : 'Enable Corner Bar'}</span>
              </button>

              {overlayEnabled && (
                <button
                  type="button"
                  onClick={onToggleStealthHide}
                  className="inline-flex items-center gap-2 rounded-xl border border-black/10 bg-white/60 px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-white cursor-pointer dark:border-white/15 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/10"
                >
                  {stealthHidden ? (
                    <>
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Restore Visible Bar</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Hide Bar (Ctrl+Shift+H)</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          <div>
            <span className="mb-2 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Compact Shape
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onChangeBarMode('bar')}
                className={`rounded-xl border px-3 py-2 text-xs font-medium cursor-pointer ${
                  barMode === 'bar'
                    ? 'border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                    : 'border-black/10 bg-white/60 text-zinc-700 hover:bg-white dark:border-white/15 dark:bg-white/5 dark:text-zinc-300'
                }`}
              >
                Small Siri Bar
              </button>
              <button
                type="button"
                onClick={() => onChangeBarMode('icon')}
                className={`rounded-xl border px-3 py-2 text-xs font-medium cursor-pointer ${
                  barMode === 'icon'
                    ? 'border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                    : 'border-black/10 bg-white/60 text-zinc-700 hover:bg-white dark:border-white/15 dark:bg-white/5 dark:text-zinc-300'
                }`}
              >
                Mini Voice Icon
              </button>
            </div>
          </div>

          <div>
            <span className="mb-2 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Corner Position
            </span>
            <div className="grid grid-cols-2 gap-2">
              {CORNERS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onChangeCorner(c.id)}
                  className={`rounded-xl border px-3 py-2 text-xs font-medium cursor-pointer ${
                    corner === c.id
                      ? 'border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                      : 'border-black/10 bg-white/60 text-zinc-700 hover:bg-white dark:border-white/15 dark:bg-white/5 dark:text-zinc-300'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-5">
          <div>
            <label
              htmlFor="overlay-opacity-range"
              className="mb-2 flex items-center justify-between text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              <span>Liquid Glass Opacity</span>
              <span className="font-mono tabular-nums">{Math.round(opacity * 100)}%</span>
            </label>
            <input
              id="overlay-opacity-range"
              type="range"
              min={0.45}
              max={1}
              step={0.05}
              value={opacity}
              onChange={(e) => onChangeOpacity(Number(e.target.value))}
              className="w-full accent-zinc-950 dark:accent-white"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onToggleKeywordsOnly}
              className={`rounded-xl border px-4 py-2 text-xs font-medium cursor-pointer ${
                keywordsOnly
                  ? 'border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                  : 'border-black/10 bg-white/60 text-zinc-700 hover:bg-white dark:border-white/15 dark:bg-white/5 dark:text-zinc-300'
              }`}
            >
              {keywordsOnly ? 'Showing Keywords Only' : 'Showing Keywords + Full Answer'}
            </button>

            <button
              type="button"
              onClick={onToggleSpeakOutLoud}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-medium cursor-pointer ${
                speakOutLoud
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-black/10 bg-white/60 text-zinc-700 hover:bg-white dark:border-white/15 dark:bg-white/5 dark:text-zinc-300'
              }`}
            >
              {speakOutLoud ? (
                <>
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Voice Readback On</span>
                </>
              ) : (
                <>
                  <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Silent Text Cue</span>
                </>
              )}
            </button>
          </div>

          <div className="border-t border-black/5 pt-4 dark:border-white/10">
            <h2 className="font-display text-xs font-semibold text-zinc-950 dark:text-white">
              Keep Siri Bar Open After Closing Website
            </h2>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Browser tabs automatically close Picture-in-Picture windows when the tab closes.
              Use <strong>Launch Always-on-Top PiP</strong> while this tab stays open, or grab the
              standalone <strong>Mac & Windows Siri Bar</strong> /{' '}
              <strong>Chrome Side Panel</strong> so it stays on your screen even after closing the
              website.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onOpenPiP}
                className="inline-flex items-center gap-2 rounded-xl bg-zinc-950 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 cursor-pointer dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
              >
                <PictureInPicture2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Launch Always-on-Top PiP</span>
              </button>
              {onOpenCompanion && (
                <button
                  type="button"
                  onClick={onOpenCompanion}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                >
                  <span>Get Standalone Desktop Bar</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
