import { useState } from 'react';
import { Chrome, Download, Globe, Laptop } from 'lucide-react';
import {
  buildChromeExtensionFiles,
  buildDesktopOverlayFiles,
  triggerZipDownload,
} from '../utils/companionGenerators';

interface CompanionDownloadViewProps {
  mode: 'companion' | 'deploy';
}

export function CompanionDownloadView({ mode }: CompanionDownloadViewProps) {
  const defaultOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'https://your-cuedesk-url.com';
  const [serverOrigin, setServerOrigin] = useState(defaultOrigin);
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);

  const handleDownloadExtension = () => {
    const files = buildChromeExtensionFiles(serverOrigin || defaultOrigin);
    triggerZipDownload('cuedesk-chrome-extension.zip', files);
    setDownloadNotice(
      'Downloaded cuedesk-chrome-extension.zip. Unzip it and load it via chrome://extensions -> Load unpacked.'
    );
  };

  const handleDownloadDesktop = () => {
    const files = buildDesktopOverlayFiles(serverOrigin || defaultOrigin);
    triggerZipDownload('cuedesk-desktop-overlay.zip', files);
    setDownloadNotice(
      'Downloaded cuedesk-desktop-overlay.zip. Run "npm install && npm start" inside the unzipped folder.'
    );
  };

  const [remoteApiUrl, setRemoteApiUrl] = useState(() => {
    try {
      return localStorage.getItem('cuedesk_backend_url_v1') || '';
    } catch {
      return '';
    }
  });
  const [backendSaved, setBackendSaved] = useState(false);

  const handleSaveRemoteBackend = () => {
    try {
      const cleaned = remoteApiUrl.trim().replace(/\/+$/, '');
      if (cleaned) {
        localStorage.setItem('cuedesk_backend_url_v1', cleaned);
      } else {
        localStorage.removeItem('cuedesk_backend_url_v1');
      }
      setRemoteApiUrl(cleaned);
      setBackendSaved(true);
      setTimeout(() => setBackendSaved(false), 2000);
    } catch {
      // Ignore storage errors
    }
  };

  if (mode === 'deploy') {
    return (
      <div className="space-y-6">
        <section className="glass-panel rounded-2xl p-6">
          <div className="flex items-center gap-2.5 border-b border-black/5 pb-4 dark:border-white/10">
            <Globe className="h-5 w-5 text-blue-600 dark:text-sky-400" aria-hidden="true" />
            <h1 className="font-display text-lg font-semibold text-zinc-950 dark:text-white">
              Publish on GitHub & Deploy Live Without Blank Screens
            </h1>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="space-y-3">
              <h2 className="font-display text-sm font-semibold text-zinc-950 dark:text-white">
                What Was Fixed for GitHub Publishing
              </h2>
              <ul className="space-y-2.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                <li>
                  <strong>1. Relative asset paths (<code className="font-mono">base: &quot;./&quot;</code>):</strong>{' '}
                  Configured in <code className="font-mono">vite.config.ts</code> so{' '}
                  <code className="font-mono">dist/</code> never returns 404 blank screens on GitHub
                  Pages subpaths (<code className="font-mono">username.github.io/repo/</code>).
                </li>
                <li>
                  <strong>2. Node 22 + CI + Deploy configs included:</strong> Includes{' '}
                  <code className="font-mono">.nvmrc</code>,{' '}
                  <code className="font-mono">render.yaml</code>,{' '}
                  <code className="font-mono">Dockerfile</code>,{' '}
                  <code className="font-mono">LICENSE</code>, and{' '}
                  <code className="font-mono">.github/workflows/ci.yml</code>.
                </li>
                <li>
                  <strong>3. Secure server-side Gemini proxy:</strong> Your{' '}
                  <code className="font-mono">GEMINI_API_KEY</code> stays on{' '}
                  <code className="font-mono">server.ts</code> (<code className="font-mono">/api/*</code>)
                  instead of exposing keys in browser JavaScript.
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <h2 className="font-display text-sm font-semibold text-zinc-950 dark:text-white">
                Recommended 3-Step GitHub Deployment
              </h2>
              <ol className="space-y-2.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                <li>
                  <strong>1. Push your repo to GitHub</strong> (includes{' '}
                  <code className="font-mono">render.yaml</code>,{' '}
                  <code className="font-mono">Dockerfile</code>, and{' '}
                  <code className="font-mono">README.md</code>).
                </li>
                <li>
                  <strong>2. Deploy on Render, Railway, or Cloud Run:</strong> Connect the repo and
                  use the included <code className="font-mono">render.yaml</code> or{' '}
                  <code className="font-mono">Dockerfile</code>:
                  <pre className="mt-1.5 rounded-xl border border-black/10 bg-zinc-950 p-3 font-mono text-[11px] text-zinc-100 dark:border-white/10 dark:bg-black">
{`Build Command: npm install && npm run build
Start Command: npm start`}
                  </pre>
                </li>
                <li>
                  <strong>3. Set Environment Variables</strong>:{' '}
                  <code className="font-mono">NODE_ENV=production</code> and{' '}
                  <code className="font-mono">GEMINI_API_KEY</code>. If serving static HTML on
                  GitHub Pages, point the frontend to your live Node server below.
                </li>
              </ol>
            </div>
          </div>

          <div className="mt-6 border-t border-black/5 pt-5 dark:border-white/10">
            <label
              htmlFor="remote-backend-url"
              className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Optional Remote Backend URL (only needed if opening static GitHub Pages frontend)
            </label>
            <div className="flex flex-col gap-2 sm:flex-row sm:max-w-xl">
              <input
                id="remote-backend-url"
                type="url"
                value={remoteApiUrl}
                onChange={(e) => setRemoteApiUrl(e.target.value)}
                placeholder="https://your-cuedesk-server.onrender.com (leave empty for same-origin)"
                className="flex-1 rounded-xl border border-black/10 bg-white/80 px-3 py-2 font-mono text-xs text-zinc-950 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-white/10 dark:bg-black/60 dark:text-zinc-100"
              />
              <button
                type="button"
                onClick={handleSaveRemoteBackend}
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer whitespace-nowrap"
              >
                {backendSaved ? 'Saved' : 'Save Backend URL'}
              </button>
            </div>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="border-b border-black/10 pb-6 dark:border-white/10">
        <h1 className="font-display text-xl font-semibold text-zinc-950 dark:text-white">
          Keep Siri Bar Outside Website (Even After Closing Browser)
        </h1>
        <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
          Browser security closes tab windows as soon as a website tab closes. Use the standalone{' '}
          <strong>Mac & Windows Floating Siri Bar</strong> to keep the transparent bar on your
          screen even after closing your entire browser, or use the{' '}
          <strong>Chrome Side Panel</strong> to keep it open on Meet/Zoom after closing the CueDesk
          tab.
        </p>

        <div className="mt-4 max-w-xl">
          <label
            htmlFor="companion-server-url"
            className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            Backend Server URL baked into downloaded packages
          </label>
          <input
            id="companion-server-url"
            type="url"
            value={serverOrigin}
            onChange={(e) => setServerOrigin(e.target.value)}
            className="w-full rounded-xl border border-black/10 bg-white/80 px-3 py-2 font-mono text-xs text-zinc-950 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-white/10 dark:bg-black/60 dark:text-zinc-100"
          />
        </div>

        {downloadNotice && (
          <div className="mt-4 rounded-xl border border-emerald-300/60 bg-emerald-50/80 px-4 py-2.5 text-xs text-emerald-950 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-200">
            {downloadNotice}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="glass-panel flex flex-col justify-between rounded-2xl p-6">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Chrome className="h-4 w-4 text-blue-600 dark:text-sky-400" aria-hidden="true" />
              <h2 className="font-display text-base font-semibold text-zinc-950 dark:text-white">
                Chrome Side-Panel Extension
              </h2>
            </div>
            <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
              Stays pinned beside Google Meet or Zoom even after you close the CueDesk tab.
              Includes live English & Hindi listening and{' '}
              <code className="font-mono">Ctrl+Shift+H</code> hide/show.
            </p>
            <ul className="space-y-1 text-xs text-zinc-500 dark:text-zinc-400">
              <li>• Manifest V3 sidePanel + Alt+S shortcut</li>
              <li>• Unzip and load via chrome://extensions (Developer Mode)</li>
              <li>• Zero build step required</li>
            </ul>
          </div>

          <button
            type="button"
            onClick={handleDownloadExtension}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download Chrome Extension (.zip)</span>
          </button>
        </div>

        <div className="glass-panel flex flex-col justify-between rounded-2xl p-6">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Laptop className="h-4 w-4 text-blue-600 dark:text-sky-400" aria-hidden="true" />
              <h2 className="font-display text-base font-semibold text-zinc-950 dark:text-white">
                Mac & Windows Floating Siri Bar
              </h2>
            </div>
            <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
              Standalone liquid-glass Siri corner bar that stays floating over your desktop even
              after closing the website or browser, with full-screen drag and screen-share hide.
            </p>
            <ul className="space-y-1 text-xs text-zinc-500 dark:text-zinc-400">
              <li>
                • Stays alive in background after closing browser (<code className="font-mono">Tray / Menu Bar</code>)
              </li>
              <li>
                • Hides from macOS Dock (<code className="font-mono">app.dock.hide()</code>) &
                Windows Taskbar (<code className="font-mono">setSkipTaskbar</code>)
              </li>
              <li>
                • Screen-share protection via{' '}
                <code className="font-mono">setContentProtection(true)</code> &{' '}
                <code className="font-mono">Cmd/Ctrl+Shift+H</code>
              </li>
            </ul>
          </div>

          <button
            type="button"
            onClick={handleDownloadDesktop}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-950 px-4 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 cursor-pointer dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download Mac & Windows App (.zip)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
