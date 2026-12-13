import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectTranscriptLanguage,
  isLikelyInterviewQuestion,
  parseAnswerCuePayload,
  parseStreamingCueText,
  formatDurationClock,
} from './interviewLogic';
import { createZipArchive } from './zipBuilder';
import { buildChromeExtensionFiles, buildDesktopOverlayFiles } from './companionGenerators';

test('detectTranscriptLanguage identifies English, Devanagari Hindi, and Hinglish', () => {
  assert.equal(
    detectTranscriptLanguage('Explain the difference between REST and GraphQL.'),
    'English'
  );
  assert.equal(
    detectTranscriptLanguage('आपने पिछले प्रोजेक्ट में क्या तकनीकी चुनौतियाँ देखीं?'),
    'Hindi'
  );
  assert.equal(
    detectTranscriptLanguage('React mein useEffect aur useMemo mein kya difference hai?'),
    'Hinglish'
  );
});

test('isLikelyInterviewQuestion filters small talk and detects real English & Hindi questions', () => {
  assert.equal(isLikelyInterviewQuestion('hello'), false);
  assert.equal(isLikelyInterviewQuestion('Can you hear me'), false);
  assert.equal(isLikelyInterviewQuestion('ठीक है'), false);
  assert.equal(isLikelyInterviewQuestion('Tell me about yourself and your projects'), true);
  assert.equal(
    isLikelyInterviewQuestion('React mein state aur props mein kya difference hai?'),
    true
  );
  assert.equal(isLikelyInterviewQuestion('अपने बारे में बताइए'), true);
  assert.equal(isLikelyInterviewQuestion('React क्या होता है'), true);
});

test('parseAnswerCuePayload extracts bilingual English and Hindi plain-language answers', () => {
  const fenced = `Here is the response:\n\`\`\`json
  {
    "question": "Explain closures in JavaScript",
    "detectedLanguage": "English",
    "category": "Technical",
    "englishAnswer": "- A closure lets an inner function remember variables from its outer function even after the outer function has finished running.",
    "hindiAnswer": "Closure का मतलब है कि अंदर वाला function बाहर वाले function के variables को याद रखता है, चाहे बाहर वाला function खत्म हो चुका हो।",
    "codeSnippet": "function makeCounter() {\\n  let n = 0;\\n  return () => ++n;\\n}",
    "followUpHint": "Mention how closures help keep state private."
  }
  \`\`\``;

  const parsed = parseAnswerCuePayload(fenced, 'Explain closures');
  assert.equal(parsed.detectedLanguage, 'English');
  assert.equal(parsed.category, 'Technical');
  assert.ok(parsed.englishAnswer.startsWith('A closure lets'));
  assert.ok(parsed.hindiAnswer.includes('Closure'));
  assert.ok(parsed.codeSnippet?.includes('\n'));
});

test('parseStreamingCueText parses progressive LLM sections cleanly', () => {
  const streamed = [
    '[[LANG]] English',
    '[[CATEGORY]] Technical',
    '[[QUESTION]] What is debounce in JavaScript?',
    '[[ENGLISH]] Debouncing waits until a user stops triggering an event for a set delay before running the function.\n\nFor example, in a search box, it prevents firing an API call on every single keystroke.',
    '[[HINDI]] Debouncing का मतलब है कि जब तक user action करना बंद करके थोड़ा रुक न जाए, तब तक function को run न करना।',
    '[[CODE]] ```js\nfunction debounce(fn, delay) {\n  let timer;\n  return (...args) => {\n    clearTimeout(timer);\n    timer = setTimeout(() => fn(...args), delay);\n  };\n}\n```',
    '[[FOLLOWUP]] Contrast debounce with throttle.',
    '[[HINDI',
  ].join('\n');

  const parsed = parseStreamingCueText(streamed, 'What is debounce?');
  assert.equal(parsed.detectedLanguage, 'English');
  assert.equal(parsed.category, 'Technical');
  assert.ok(parsed.englishAnswer.includes('For example, in a search box'));
  assert.ok(parsed.hindiAnswer.includes('Debouncing'));
  assert.ok(parsed.codeSnippet?.includes('clearTimeout(timer);'));
  assert.equal(parsed.followUpHint, 'Contrast debounce with throttle.');
});

test('formatDurationClock formats mm:ss with leading zeroes', () => {
  assert.equal(formatDurationClock(0), '00:00');
  assert.equal(formatDurationClock(74), '01:14');
});

test('createZipArchive creates valid PK zip headers for Chrome extension and Desktop overlay', () => {
  const extFiles = buildChromeExtensionFiles('https://example.com');
  const extZip = createZipArchive(extFiles);
  assert.equal(extZip[0], 0x50);
  assert.equal(extZip[1], 0x4b);
  assert.equal(extZip[2], 0x03);
  assert.equal(extZip[3], 0x04);
  assert.ok(extZip.length > 500);

  const desktopFiles = buildDesktopOverlayFiles('https://example.com');
  const desktopZip = createZipArchive(desktopFiles);
  assert.equal(desktopZip[0], 0x50);
  assert.equal(desktopZip[1], 0x4b);
  assert.ok(desktopZip.length > 500);

  const mainJs = desktopFiles.find((f) => f.path.endsWith('main.js'))?.content;
  assert.equal(typeof mainJs, 'string');
  if (typeof mainJs === 'string') {
    assert.ok(mainJs.includes('setContentProtection(true)'));
    assert.ok(mainJs.includes('app.dock.hide()'));
    assert.ok(mainJs.includes('window-all-closed'));
    assert.ok(mainJs.includes('set-expanded'));
  }
});
