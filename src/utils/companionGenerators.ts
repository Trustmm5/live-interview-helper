import { createZipArchive, type ZipEntryInput } from './zipBuilder';

export function buildChromeExtensionFiles(serverOrigin: string): ZipEntryInput[] {
  const cleanOrigin = serverOrigin.replace(/\/+$/, '');

  const manifest = JSON.stringify(
    {
      manifest_version: 3,
      name: 'CueDesk — Interview Cue Side Panel',
      version: '1.0.0',
      description:
        'Bilingual English & Hindi live interview cue side panel with instant hide/show shortcut.',
      permissions: ['sidePanel', 'storage', 'activeTab'],
      host_permissions: [`${cleanOrigin}/*`],
      background: {
        service_worker: 'background.js',
      },
      action: {
        default_title: 'Toggle CueDesk Side Panel',
      },
      side_panel: {
        default_path: 'sidepanel.html',
      },
      commands: {
        _execute_action: {
          suggested_key: {
            default: 'Alt+S',
            mac: 'Alt+S',
          },
          description: 'Open or close CueDesk interview side panel',
        },
      },
    },
    null,
    2
  );

  const backgroundJs = `chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
});
`;

  const sidepanelHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>CueDesk Side Panel</title>
    <style>
      * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
      body { margin: 0; padding: 14px; background: #050507; color: #fafafa; font-size: 13px; }
      h1 { font-size: 15px; margin: 0 0 10px; display: flex; justify-content: space-between; align-items: center; }
      .row { display: flex; gap: 6px; margin-bottom: 10px; }
      button, select, input, textarea {
        border-radius: 10px; border: 1px solid rgba(255,255,255,0.14); background: rgba(255,255,255,0.06); color: #fafafa;
        padding: 7px 10px; font-size: 12px;
      }
      button { cursor: pointer; font-weight: 600; }
      button.primary { background: #2563eb; border-color: #3b82f6; }
      button.active { background: #16a34a; border-color: #22c55e; }
      textarea { width: 100%; resize: vertical; min-height: 56px; background: rgba(0,0,0,0.55); }
      .card { border: 1px solid rgba(255,255,255,0.12); background: rgba(16,16,22,0.85); border-radius: 14px; padding: 12px; margin-top: 10px; }
      .meta { font-size: 11px; color: #a1a1aa; margin-bottom: 6px; }
      .langLabel { font-size: 10px; font-weight: 600; color: #7dd3fc; margin-bottom: 3px; text-transform: uppercase; letter-spacing: 0.04em; }
      .answer { line-height: 1.55; color: #f4f4f5; white-space: pre-line; margin: 0; }
      pre { margin: 8px 0 0; padding: 9px; border-radius: 8px; background: #000; border: 1px solid rgba(255,255,255,0.1); overflow-x: auto; font-family: ui-monospace, monospace; font-size: 11px; color: #e4e4e7; }
      .hidden { display: none; }
    </style>
  </head>
  <body>
    <h1>
      <span>CueDesk</span>
      <button id="stealthBtn" title="Shortcut: Ctrl+Shift+H">Hide Cue</button>
    </h1>
    <div id="panelBody">
      <div class="row">
        <button id="listenBtn" class="primary" style="flex:1">Start Listening</button>
        <select id="langMode">
          <option value="auto">Auto (EN + हिन्दी)</option>
          <option value="en">English</option>
          <option value="hi">हिन्दी (Hindi)</option>
          <option value="hinglish">Hinglish</option>
        </select>
      </div>
      <textarea id="questionBox" placeholder="Live transcript or ask any question (English / हिन्दी)..."></textarea>
      <div class="row" style="margin-top:6px">
        <button id="askBtn" class="primary" style="flex:1">Get AI Answer</button>
      </div>
      <div id="status" class="meta">Ready · Press Ctrl+Shift+H to hide/show</div>
      <div id="cueCard" class="card hidden">
        <div id="cueMeta" class="meta"></div>
        <div id="cueSections" style="display:flex;flex-direction:column;gap:10px">
          <div id="cueEnglishWrap">
            <div class="langLabel">English</div>
            <p id="cueEnglish" class="answer"></p>
          </div>
          <div id="cueHindiWrap" style="padding-top:10px;border-top:1px solid rgba(255,255,255,0.1)">
            <div class="langLabel">Hindi (हिन्दी)</div>
            <p id="cueHindi" class="answer"></p>
          </div>
        </div>
        <pre id="cueCode" class="hidden"></pre>
        <div id="cueFollowUp" class="meta" style="margin-top:8px;margin-bottom:0"></div>
      </div>
    </div>
    <script src="sidepanel.js"></script>
  </body>
</html>
`;

  const sidepanelJs = `const SERVER_URL = ${JSON.stringify(cleanOrigin)};
const listenBtn = document.getElementById('listenBtn');
const askBtn = document.getElementById('askBtn');
const stealthBtn = document.getElementById('stealthBtn');
const panelBody = document.getElementById('panelBody');
const langMode = document.getElementById('langMode');
const questionBox = document.getElementById('questionBox');
const statusEl = document.getElementById('status');
const cueCard = document.getElementById('cueCard');
const cueMeta = document.getElementById('cueMeta');
const cueEnglishWrap = document.getElementById('cueEnglishWrap');
const cueEnglish = document.getElementById('cueEnglish');
const cueHindiWrap = document.getElementById('cueHindiWrap');
const cueHindi = document.getElementById('cueHindi');
const cueCode = document.getElementById('cueCode');
const cueFollowUp = document.getElementById('cueFollowUp');

let recognition = null;
let listening = false;
let hidden = false;

function syncLanguageOrdering() {
  const isHi = langMode.value === 'hi';
  questionBox.placeholder = isHi
    ? 'हिन्दी या English में प्रश्न लिखें या बोलें...'
    : 'Live transcript or ask any question (English / हिन्दी)...';
  cueHindiWrap.style.order = isHi ? '1' : '2';
  cueEnglishWrap.style.order = isHi ? '2' : '1';
  if (isHi) {
    cueHindiWrap.style.borderTop = 'none';
    cueHindiWrap.style.paddingTop = '0';
    cueEnglishWrap.style.borderTop = '1px solid rgba(255,255,255,0.1)';
    cueEnglishWrap.style.paddingTop = '10px';
  } else {
    cueEnglishWrap.style.borderTop = 'none';
    cueEnglishWrap.style.paddingTop = '0';
    cueHindiWrap.style.borderTop = '1px solid rgba(255,255,255,0.1)';
    cueHindiWrap.style.paddingTop = '10px';
  }
}

syncLanguageOrdering();
langMode.addEventListener('change', () => {
  syncLanguageOrdering();
  if (listening && recognition) {
    recognition.lang = langMode.value === 'hi' ? 'hi-IN' : 'en-IN';
    try { recognition.stop(); } catch (_) {}
  }
});

function toggleStealth() {
  hidden = !hidden;
  panelBody.classList.toggle('hidden', hidden);
  stealthBtn.textContent = hidden ? 'Show Cue' : 'Hide Cue';
}

stealthBtn.addEventListener('click', toggleStealth);
window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'h') {
    e.preventDefault();
    toggleStealth();
  }
});

async function fetchCue(questionText) {
  const q = questionText.trim();
  if (!q) return;
  statusEl.textContent = langMode.value === 'hi'
    ? 'हिन्दी और English में AI उत्तर तैयार हो रहा है...'
    : 'Thinking & writing English and Hindi AI answer...';
  askBtn.disabled = true;
  cueCard.classList.remove('hidden');
  cueMeta.textContent = 'Streaming...';
  cueEnglish.textContent = '';
  cueHindi.textContent = '';
  cueHindiWrap.style.display = 'none';
  cueCode.classList.add('hidden');
  cueFollowUp.textContent = '';
  syncLanguageOrdering();

  try {
    const res = await fetch(SERVER_URL + '/api/interview/answer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: q,
        languageMode: langMode.value,
        answerStyle: 'concise',
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to generate answer');
    cueMeta.textContent = data.detectedLanguage + ' · ' + data.category;
    cueEnglish.textContent = data.englishAnswer || data.directAnswer || '';
    if (data.hindiAnswer) {
      cueHindi.textContent = data.hindiAnswer;
      cueHindiWrap.style.display = 'block';
    } else {
      cueHindiWrap.style.display = 'none';
    }
    if (data.codeSnippet) {
      cueCode.textContent = data.codeSnippet;
      cueCode.classList.remove('hidden');
    } else {
      cueCode.classList.add('hidden');
    }
    cueFollowUp.textContent = data.followUpHint ? 'Likely Follow-Up: ' + data.followUpHint : '';
    statusEl.textContent = 'Ready · Stays open even if CueDesk tab is closed';
  } catch (err) {
    statusEl.textContent = err.message || 'Error contacting server';
  } finally {
    askBtn.disabled = false;
  }
}

askBtn.addEventListener('click', () => fetchCue(questionBox.value));
questionBox.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    fetchCue(questionBox.value);
  }
});

listenBtn.addEventListener('click', () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    statusEl.textContent = 'Web Speech API unavailable here; type question above.';
    return;
  }
  if (listening && recognition) {
    listening = false;
    recognition.onend = null;
    recognition.stop();
    listenBtn.textContent = 'Start Listening';
    listenBtn.classList.remove('active');
    return;
  }
  recognition = new SR();
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = langMode.value === 'hi' ? 'hi-IN' : 'en-IN';
  recognition.onresult = (event) => {
    let finalChunk = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      if (event.results[i].isFinal) {
        finalChunk += event.results[i][0].transcript + ' ';
      }
    }
    if (finalChunk.trim()) {
      questionBox.value = finalChunk.trim();
      fetchCue(finalChunk.trim());
    }
  };
  recognition.onend = () => {
    if (listening && recognition) {
      try { recognition.start(); } catch (_) {}
    }
  };
  recognition.onerror = (err) => {
    listening = false;
    listenBtn.textContent = 'Start Listening';
    listenBtn.classList.remove('active');
    statusEl.textContent = 'Mic error: ' + err.error;
  };
  recognition.start();
  listening = true;
  listenBtn.textContent = 'Listening... Stop';
  listenBtn.classList.add('active');
  statusEl.textContent = langMode.value === 'hi'
    ? 'हिन्दी (hi-IN) सुन रहा है...'
    : 'Listening for English / Hindi speech...';
});
`;

  const readme = `# CueDesk Chrome Extension (Manifest V3)

## Stays Open Alongside Google Meet / Zoom (Even After Closing CueDesk Tab)
1. Unzip this folder on your computer.
2. Open Chrome and go to \`chrome://extensions\`.
3. Turn on **Developer mode** (top right switch).
4. Click **Load unpacked** and select this unzipped folder.
5. Click the **CueDesk** extension icon (or press \`Alt+S\`) to open the Side Panel. You can close the CueDesk website tab and the side panel stays active over your interview tab.
6. Press \`Ctrl+Shift+H\` (or \`Cmd+Shift+H\` on Mac) inside the panel to hide/show the cue instantly.

Backend Server URL configured: \`${cleanOrigin}\`
`;

  return [
    { path: 'cuedesk-chrome-extension/manifest.json', content: manifest },
    { path: 'cuedesk-chrome-extension/background.js', content: backgroundJs },
    { path: 'cuedesk-chrome-extension/sidepanel.html', content: sidepanelHtml },
    { path: 'cuedesk-chrome-extension/sidepanel.js', content: sidepanelJs },
    { path: 'cuedesk-chrome-extension/README.md', content: readme },
  ];
}

export function buildDesktopOverlayFiles(serverOrigin: string): ZipEntryInput[] {
  const cleanOrigin = serverOrigin.replace(/\/+$/, '');

  const pkgJson = JSON.stringify(
    {
      name: 'cuedesk-desktop-overlay',
      version: '1.0.0',
      description:
        'Mac & Windows standalone floating liquid-glass Siri bar that stays on your screen after closing the website, with full-screen dragging, Dock/Taskbar hide, and screen-share protection.',
      main: 'main.js',
      scripts: {
        start: 'electron .',
      },
      devDependencies: {
        electron: '^33.0.0',
      },
    },
    null,
    2
  );

  const mainJs = `const { app, BrowserWindow, globalShortcut, Tray, Menu, screen, ipcMain, nativeImage } = require('electron');
const path = require('path');

const SERVER_URL = ${JSON.stringify(cleanOrigin)};
const TRAY_ICON_DATA_URL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAANElEQVR42mNgGAWjAA1c4OL4zwjE/4EYXYyB+D8M8IAYXYwhEGP4TwYguhkYBaOAiAAA9+gG0X6yLqsAAAAASUVORK5CYII=';

const BAR_WIDTH = 390;
const BAR_HEIGHT = 68;
const EXPANDED_HEIGHT = 440;

let mainWindow = null;
let tray = null;
let dockHidden = true;
let isExpanded = false;
let isQuitting = false;

function createWindow() {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;

  mainWindow = new BrowserWindow({
    width: BAR_WIDTH,
    height: BAR_HEIGHT,
    x: width - BAR_WIDTH - 20,
    y: height - BAR_HEIGHT - 20,
    frame: false,
    transparent: true,
    vibrancy: 'hud',
    visualEffectState: 'active',
    alwaysOnTop: true,
    skipTaskbar: dockHidden,
    resizable: true,
    hasShadow: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // Excludes window from screen capture / screen sharing on macOS and Windows
  mainWindow.setContentProtection(true);
  mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  mainWindow.setAlwaysOnTop(true, 'floating');
  mainWindow.loadFile('overlay.html');

  // Keep running in background even if closed—only Quit from Tray exits
  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });
}

function setWindowExpanded(nextExpanded) {
  if (!mainWindow || nextExpanded === isExpanded) return;
  const bounds = mainWindow.getBounds();
  const targetHeight = nextExpanded ? EXPANDED_HEIGHT : BAR_HEIGHT;
  const deltaH = targetHeight - bounds.height;
  const nextY = Math.max(8, bounds.y - deltaH);
  isExpanded = nextExpanded;
  mainWindow.setBounds({
    x: bounds.x,
    y: nextY,
    width: BAR_WIDTH,
    height: targetHeight,
  });
}

function toggleWindowVisibility() {
  if (!mainWindow) return;
  if (mainWindow.isVisible()) {
    mainWindow.hide();
  } else {
    mainWindow.showInactive();
  }
}

function toggleDockAndTaskbar() {
  dockHidden = !dockHidden;
  if (process.platform === 'darwin' && app.dock) {
    if (dockHidden) app.dock.hide();
    else app.dock.show();
  }
  if (mainWindow) {
    mainWindow.setSkipTaskbar(dockHidden);
  }
  rebuildTrayMenu();
}

function rebuildTrayMenu() {
  if (!tray) return;
  const menu = Menu.buildFromTemplate([
    { label: 'Show / Hide Siri Bar (Ctrl+Shift+H)', click: toggleWindowVisibility },
    {
      label: dockHidden ? 'Show in Dock / Taskbar' : 'Hide from Dock / Taskbar',
      click: toggleDockAndTaskbar,
    },
    { type: 'separator' },
    {
      label: 'Quit CueDesk',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);
  tray.setContextMenu(menu);
}

app.whenReady().then(() => {
  if (process.platform === 'darwin' && app.dock && dockHidden) {
    app.dock.hide();
  }

  createWindow();

  const trayIcon = nativeImage.createFromDataURL(TRAY_ICON_DATA_URL);
  tray = new Tray(trayIcon);
  if (process.platform === 'darwin') {
    tray.setTitle('CueDesk');
  }
  tray.setToolTip('CueDesk Floating Siri Bar (Ctrl+Shift+H)');
  tray.on('click', toggleWindowVisibility);
  rebuildTrayMenu();

  globalShortcut.register('CommandOrControl+Shift+H', toggleWindowVisibility);
  ipcMain.handle('get-server-url', () => SERVER_URL);
  ipcMain.on('hide-window', () => mainWindow && mainWindow.hide());
  ipcMain.on('toggle-dock', toggleDockAndTaskbar);
  ipcMain.on('set-expanded', (_event, expanded) => setWindowExpanded(Boolean(expanded)));
});

app.on('window-all-closed', (event) => {
  event.preventDefault();
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});
`;

  const preloadJs = `const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('cueDeskNative', {
  getServerUrl: () => ipcRenderer.invoke('get-server-url'),
  hideOverlay: () => ipcRenderer.send('hide-window'),
  toggleDock: () => ipcRenderer.send('toggle-dock'),
  setExpanded: (expanded) => ipcRenderer.send('set-expanded', expanded),
});
`;

  const overlayHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>CueDesk Floating Siri Bar</title>
    <style>
      * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", sans-serif; }
      html, body { margin: 0; padding: 4px; width: 100%; height: 100%; background: transparent; color: #fafafa; overflow: hidden; }
      .root {
        width: 100%; height: 100%; display: flex; flex-direction: column; justify-content: flex-end; gap: 8px;
      }
      .card {
        flex: 1; min-height: 0; display: none; flex-direction: column;
        background: linear-gradient(155deg, rgba(16, 16, 22, 0.72), rgba(4, 4, 7, 0.62));
        border: 1px solid rgba(255, 255, 255, 0.2);
        box-shadow: 0 24px 56px rgba(0, 0, 0, 0.88), inset 0 1px 0 rgba(255, 255, 255, 0.22);
        border-radius: 18px; padding: 12px; backdrop-filter: blur(28px) saturate(185%);
      }
      .card.open { display: flex; }
      .cardHeader {
        display: flex; align-items: center; justify-content: space-between; gap: 6px;
        padding-bottom: 8px; border-bottom: 1px solid rgba(255,255,255,0.12);
        -webkit-app-region: drag; cursor: grab;
      }
      .bar {
        height: 54px; flex-shrink: 0; display: flex; align-items: center; gap: 8px; padding: 0 10px;
        background: linear-gradient(155deg, rgba(18, 18, 24, 0.68), rgba(4, 4, 7, 0.56));
        border: 1px solid rgba(255, 255, 255, 0.22);
        box-shadow: 0 18px 44px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(255, 255, 255, 0.24);
        border-radius: 999px; backdrop-filter: blur(28px) saturate(185%);
        -webkit-app-region: drag; cursor: grab;
      }
      button, select, input, .body { -webkit-app-region: no-drag; }
      .orbBtn {
        display: inline-flex; align-items: center; gap: 8px; border: none; background: transparent;
        color: #fafafa; padding: 0; cursor: pointer; font-size: 12px; font-weight: 600; flex: 1; min-width: 0;
        text-align: left;
      }
      .orb {
        width: 28px; height: 28px; border-radius: 999px; flex-shrink: 0; display: grid; place-items: center;
        background: #ffffff; color: #09090b; font-size: 12px; font-weight: 700;
      }
      .orb.listening {
        background: linear-gradient(135deg, #0ea5e9, #6366f1, #22d3ee); color: #ffffff;
      }
      .iconBtn, select, input {
        background: rgba(255, 255, 255, 0.1); color: #fafafa; border: 1px solid rgba(255,255,255,0.16);
        border-radius: 10px; padding: 5px 8px; font-size: 11px; cursor: pointer;
      }
      .iconBtn.primary { background: #2563eb; border-color: #3b82f6; font-weight: 600; }
      .controls { display: flex; gap: 6px; margin: 8px 0; }
      .controls input { flex: 1; cursor: text; background: rgba(0, 0, 0, 0.4); border-radius: 12px; padding: 7px 10px; font-size: 12px; }
      .body { flex: 1; overflow-y: auto; font-size: 12px; line-height: 1.55; padding-right: 2px; }
      .langLabel { font-size: 10px; font-weight: 600; color: #7dd3fc; margin-bottom: 2px; text-transform: uppercase; }
      p.ans { margin: 0 0 8px; white-space: pre-line; color: #fafafa; }
      pre.code { margin: 6px 0 0; padding: 8px; border-radius: 8px; background: rgba(0,0,0,0.65); color: #e4e4e7; font-family: monospace; font-size: 11px; overflow-x: auto; }
    </style>
  </head>
  <body>
    <div class="root">
      <div id="cueCard" class="card">
        <div class="cardHeader">
          <span style="font-size:12px;font-weight:600">CueDesk · Stays on screen</span>
          <div style="display:flex;gap:4px">
            <select id="langSel" aria-label="Language mode">
              <option value="auto">EN + हिन्दी</option>
              <option value="en">EN</option>
              <option value="hi">हिन्दी (HI)</option>
              <option value="hinglish">Hinglish</option>
            </select>
            <button id="dockBtn" class="iconBtn" title="Show/Hide in Dock or Taskbar">Dock</button>
          </div>
        </div>
        <div class="controls">
          <input id="qInput" placeholder="Ask anything in English or हिन्दी..." />
          <button id="askBtn" class="iconBtn primary">Ask</button>
        </div>
        <div class="body">
          <div id="ansWrap" style="color:#d4d4d8">Drag this Siri bar anywhere on your Mac or Windows screen. It stays open even after you close your browser.</div>
        </div>
      </div>

      <div class="bar" title="Drag anywhere on your Mac or Windows screen">
        <button id="listenBtn" class="orbBtn" title="Tap to Listen (English & Hindi)">
          <span id="orbDot" class="orb">AI</span>
          <span id="barLabel" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">Ask CueDesk</span>
        </button>
        <button id="expandBtn" class="iconBtn" title="Open / Close cue box">Box</button>
        <button id="hideBtn" class="iconBtn" title="Hide (Ctrl+Shift+H)">Hide</button>
      </div>
    </div>

    <script>
      const cueCard = document.getElementById('cueCard');
      const qInput = document.getElementById('qInput');
      const askBtn = document.getElementById('askBtn');
      const listenBtn = document.getElementById('listenBtn');
      const orbDot = document.getElementById('orbDot');
      const barLabel = document.getElementById('barLabel');
      const expandBtn = document.getElementById('expandBtn');
      const langSel = document.getElementById('langSel');
      const ansWrap = document.getElementById('ansWrap');

      let expanded = false;
      let rec = null;
      let isRec = false;

      function setExpandedState(next) {
        expanded = next;
        cueCard.classList.toggle('open', expanded);
        expandBtn.textContent = expanded ? 'Close' : 'Box';
        window.cueDeskNative.setExpanded(expanded);
        if (expanded) setTimeout(() => qInput.focus(), 60);
      }

      expandBtn.onclick = () => setExpandedState(!expanded);
      document.getElementById('hideBtn').onclick = () => window.cueDeskNative.hideOverlay();
      document.getElementById('dockBtn').onclick = () => window.cueDeskNative.toggleDock();

      langSel.addEventListener('change', () => {
        qInput.placeholder = langSel.value === 'hi'
          ? 'हिन्दी या English में प्रश्न पूछें...'
          : 'Ask anything in English or हिन्दी...';
        if (isRec && rec) {
          rec.lang = langSel.value === 'hi' ? 'hi-IN' : 'en-IN';
          barLabel.textContent = langSel.value === 'hi' ? 'Listening हिन्दी...' : 'Listening EN/HI...';
          try { rec.stop(); } catch (_) {}
        }
      });

      async function ask(textOverride) {
        const q = (textOverride || qInput.value).trim();
        if (!q) return;
        if (!expanded) setExpandedState(true);
        barLabel.textContent = 'Answering...';
        ansWrap.textContent = langSel.value === 'hi'
          ? 'सोच रहा हूँ... हिन्दी और English में पूरा उत्तर लिखा जा रहा है...'
          : 'Thinking & writing English and Hindi answer...';
        askBtn.disabled = true;
        const base = await window.cueDeskNative.getServerUrl();
        try {
          const res = await fetch(base + '/api/interview/answer', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ question: q, languageMode: langSel.value, answerStyle: 'concise' }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Request failed');
          ansWrap.innerHTML = '';

          const appendEnglish = () => {
            const enL = document.createElement('div');
            enL.className = 'langLabel';
            enL.textContent = 'English';
            const enP = document.createElement('p');
            enP.className = 'ans';
            enP.textContent = data.englishAnswer || data.directAnswer || '';
            ansWrap.appendChild(enL);
            ansWrap.appendChild(enP);
          };

          const appendHindi = () => {
            if (!data.hindiAnswer) return;
            const hiL = document.createElement('div');
            hiL.className = 'langLabel';
            hiL.textContent = 'Hindi (हिन्दी)';
            const hiP = document.createElement('p');
            hiP.className = 'ans';
            hiP.textContent = data.hindiAnswer;
            ansWrap.appendChild(hiL);
            ansWrap.appendChild(hiP);
          };

          if (langSel.value === 'hi') {
            appendHindi();
            appendEnglish();
          } else {
            appendEnglish();
            appendHindi();
          }

          if (data.codeSnippet) {
            const pre = document.createElement('pre');
            pre.className = 'code';
            pre.textContent = data.codeSnippet;
            ansWrap.appendChild(pre);
          }
          barLabel.textContent = isRec
            ? (langSel.value === 'hi' ? 'Listening हिन्दी...' : 'Listening EN/HI...')
            : 'Ask CueDesk';
        } catch (err) {
          ansWrap.textContent = err.message || 'Unable to reach server';
          barLabel.textContent = 'Ask CueDesk';
        } finally {
          askBtn.disabled = false;
        }
      }

      listenBtn.onclick = () => {
        const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SR) {
          if (!expanded) setExpandedState(true);
          ansWrap.textContent = 'Voice API unavailable in this Electron build; type any question above.';
          return;
        }
        if (isRec && rec) {
          isRec = false;
          rec.onend = null;
          rec.stop();
          orbDot.classList.remove('listening');
          barLabel.textContent = 'Ask CueDesk';
          return;
        }
        rec = new SR();
        rec.continuous = true;
        rec.interimResults = false;
        rec.lang = langSel.value === 'hi' ? 'hi-IN' : 'en-IN';
        rec.onresult = (e) => {
          const last = e.results[e.results.length - 1][0].transcript.trim();
          if (last) { qInput.value = last; ask(last); }
        };
        rec.onend = () => {
          if (isRec && rec) {
            try { rec.start(); } catch (_) {}
          }
        };
        rec.onerror = (e) => {
          isRec = false;
          orbDot.classList.remove('listening');
          barLabel.textContent = 'Ask CueDesk';
          if (!expanded) setExpandedState(true);
          ansWrap.textContent = 'Mic error: ' + e.error + '. You can type questions above.';
        };
        rec.start();
        isRec = true;
        orbDot.classList.add('listening');
        barLabel.textContent = langSel.value === 'hi' ? 'Listening हिन्दी...' : 'Listening EN/HI...';
        if (!expanded) setExpandedState(true);
      };

      askBtn.onclick = () => ask();
      qInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') ask(); });
    </script>
  </body>
</html>
`;

  const readme = `# CueDesk Standalone Desktop Siri Bar (macOS & Windows)

## Stays on Your Screen Even After Closing the Website
1. Install Node.js 20+.
2. Unzip this folder and open Terminal / PowerShell inside it.
3. Run once:
   \`\`\`bash
   npm install
   npm start
   \`\`\`
4. Now you can **close your web browser completely**. The small transparent Siri bar stays floating on your screen above any app (Zoom, Meet, VS Code, Desktop), supports dragging anywhere (including 3-finger drag on Mac), hides from the Dock/Taskbar and screen sharing, and toggles anytime with \`Cmd+Shift+H\` / \`Ctrl+Shift+H\`.

Configured Backend Server: \`${cleanOrigin}\`
`;

  return [
    { path: 'cuedesk-desktop-overlay/package.json', content: pkgJson },
    { path: 'cuedesk-desktop-overlay/main.js', content: mainJs },
    { path: 'cuedesk-desktop-overlay/preload.js', content: preloadJs },
    { path: 'cuedesk-desktop-overlay/overlay.html', content: overlayHtml },
    { path: 'cuedesk-desktop-overlay/README.md', content: readme },
  ];
}

export function triggerZipDownload(filename: string, entries: ZipEntryInput[]): void {
  const bytes = createZipArchive(entries);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/zip' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
