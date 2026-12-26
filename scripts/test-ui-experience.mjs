import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync('index.html', 'utf8');
assert.match(html, /class="splash-content"/, 'Splash must use the branded layout.');
assert.match(html, /data-i18n="app\.splashSubtitle"/, 'Splash subtitle must be localized.');
assert.match(html, /data-i18n="app\.splashLoading"/, 'Splash loading line must be localized.');
assert.doesNotMatch(html, /class="preview-mirror"/, 'Remove the temporary placeholder splash.');
assert.match(html, /#brandSplash::before[\s\S]*?splash-emblem/, 'Splash must have its ornamental visual treatment.');
assert.match(html, /id="hint" role="status" aria-live="polite"/, 'Camera and scan feedback must be announced accessibly.');
assert.match(html, /id="speech" aria-live="polite"/, 'Reading updates must be announced accessibly.');
assert.match(html, /id="geometryToggle" aria-pressed="false"/, 'Geometry toggle must expose its state.');
assert.match(html, /id="sound" aria-pressed="false"/, 'Voice toggle must expose its initial state.');
assert.match(html, /setAttribute\('aria-pressed', String\(soundOn\)\)/, 'Voice toggle must update its accessible state.');
assert.match(html, /data-i18n-aria-label="mirror\.readingRegion"/, 'Reading region label must be localized.');
assert.match(html, /setAttribute\('aria-label', tr\(manualSpotOn \? 'mirror\.spotlightOff'/, 'Spotlight state labels must be localized.');
assert.match(html, /setAttribute\('aria-label', tr\(geometryMapOn \? 'mirror\.geometryOff'/, 'Geometry state labels must be localized.');
assert.match(html, /prefers-reduced-motion:reduce/, 'Respect reduced-motion preferences.');
assert.match(html, /@media\(max-height:650px\)/, 'Keep the intro usable on short screens.');

for (const [locale, subtitle, loading] of [
  ['vi', 'GƯƠNG HUYỀN BÍ PHƯƠNG ĐÔNG', 'GƯƠNG ĐANG THỨC TỈNH'],
  ['en', 'THE MYSTIC MIRROR', 'THE MIRROR IS AWAKENING']
]) {
  const dictionary = JSON.parse(fs.readFileSync(`locales/${locale}.json`, 'utf8'));
  assert.equal(dictionary['app.splashSubtitle'], subtitle);
  assert.equal(dictionary['app.splashLoading'], loading);
  for (const key of ['mirror.readingRegion','mirror.spotlightOff','mirror.geometryOff','mirror.soundOn','mirror.soundOff']) {
    assert.ok(dictionary[key], `${locale} is missing ${key}`);
  }
}
console.log('Passed MIRRORA UI experience regression tests.');
