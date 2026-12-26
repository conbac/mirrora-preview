import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync('index.html', 'utf8');
const scripts = [...html.matchAll(/<script\\b([^>]*)>([\\s\\S]*?)<\\/script>/gi)]
  .filter(match => !/\\bsrc\\s*=/.test(match[1]))
  .map(match => match[2].trim())
  .filter(Boolean);
assert.ok(scripts.length > 0, 'The page must contain inline application scripts.');
for (const [index, source] of scripts.entries()) {
  new vm.Script(source, { filename: `index-inline-${index}.js` });
}

assert.match(html, /function cancelSpeech\\(\\)[\\s\\S]*?speechSynthesis\\.cancel\\(\\)/,
  'Speech cancellation must invalidate pending callbacks and stop the browser utterance.');
assert.match(html, /speechPendingForVoice[\\s\\S]*?voiceschanged/,
  'A late-loaded voice may only retry text that was waiting for a matching voice.');
assert.match(html, /if \\(soundOn && speechPendingForVoice && pickVoice\\(\\)\\)/,
  'voiceschanged must not replay a completed utterance.');
assert.match(html, /rec\\.lang = currentSpeechLocale\\(\\)/,
  'Speech recognition must follow the selected locale.');
assert.match(html, /if \\(activeRecognition\\) \\{ stopListening\\(\\); return; \\}/,
  'The microphone button must stop an active recognition session.');
assert.match(html, /rec\\.interimResults = true/);
assert.match(html, /rec\\.onend = \\(\\) =>/);
assert.match(html, /voicePaced \\? \\(mobileTyping \\? 420 : 140\\)/,
  'Text reveal speed must be paced closer to speech playback.');

for (const [locale, expected] of [
  ['vi', 'Dừng nghe'],
  ['en', 'Stop listening']
]) {
  const dictionary = JSON.parse(fs.readFileSync(`locales/${locale}.json`, 'utf8'));
  assert.equal(dictionary['voice.stopListening'], expected);
}

console.log('Passed MIRRORA voice interaction regression tests.');
