import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync('index.html', 'utf8');
const scripts = [...html.matchAll(/<script\\b([^>]*)>([\\s\\S]*?)<\\/script>/gi)]
  .filter(match => !/\\bsrc\\s*=/.test(match[1]))
  .map(match => match[2].trim())
  .filter(Boolean);

assert.ok(scripts.length >= 2, 'Expected the app bootstrap and application scripts.');
for (const [index, source] of scripts.entries()) {
  new vm.Script(`(async function(){\\n${source}\\n})`, { filename: `index-inline-${index}.js` });
}

const has = (pattern, message) => assert.match(html, pattern, message);
has(/let starting = false/, 'Startup must have a single-flight guard.');
has(/if \\(starting\\) return/, 'Repeated start taps must not create overlapping startup jobs.');
has(/starting = true/, 'Startup must lock while camera/model initialization is pending.');
has(/starting = false/, 'Startup lock must be released after startup settles.');
has(/function stopCamera\\(\\)[\\s\\S]*?track\\.stop\\(\\)[\\s\\S]*?stream = null[\\s\\S]*?video\\.srcObject = null/,
  'Camera shutdown must stop every track and release the video element.');
has(/function stopListening\\(\\)[\\s\\S]*?activeRecognition = null[\\s\\S]*?rec\\.abort\\(\\)/,
  'Microphone shutdown must clear and abort the active recognition session.');
has(/function cancelSpeech\\(\\)[\\s\\S]*?speechRequestToken\\+\\+[\\s\\S]*?speechSynthesis\\.cancel\\(\\)/,
  'Speech cancellation must invalidate stale callbacks and cancel playback.');
has(/if \\(!running \\|\\| document\\.hidden\\) \\{ loopActive = false; return; \\}/,
  'Face processing must stop while the page is hidden or the camera is stopped.');
has(/now - lastTs < 66/, 'Face processing must be throttled to protect slower devices.');
has(/if \\(busy \\|\\| now - lastTs < 66\\) return[\\s\\S]*?busy = true[\\s\\S]*?finally \\{ busy = false; \\}/,
  'Detection must have a single-flight guard and always release it.');
has(/if \\(renderActive \\|\\| document\\.hidden\\) return/,
  'The visual render loop must not start twice or while hidden.');
has(/if \\(running && !loopActive\\)[\\s\\S]*?loopActive = true/,
  'Returning to a visible tab must resume the face loop at most once.');
has(/if \\(\\+\\+errCount > 5\\)/,
  'Repeated detector failures must transition to a visible recoverable error.');
has(/videoTrack\\.onended = \\(\\) =>/,
  'Camera track loss must be handled.');
has(/videoTrack\\.onmute = \\(\\) =>/,
  'Camera mute must be surfaced to the user.');
has(/videoTrack\\.onunmute = \\(\\) =>/,
  'Camera recovery must be surfaced to the user.');
has(/maxlength="200"/, 'Question input must remain bounded.');
has(/document\\.addEventListener\\('visibilitychange'/,
  'Visibility changes must be handled.');

const checklist = fs.readFileSync('docs/STRESS-TEST-CHECKLIST.md', 'utf8');
for (const required of [
  '30-minute continuous session',
  '10 consecutive readings',
  'Low-memory / low-end Android',
  'Network interruption',
  'Background and foreground',
  'Camera permission revoked',
  'Microphone denied',
  'VI and EN',
  'No duplicate camera stream',
  'No stuck speech playback'
]) {
  assert.ok(checklist.includes(required), `Stress checklist is missing: ${required}`);
}

console.log('Passed MIRRORA stress-resilience regression tests.');
