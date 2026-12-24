import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(resolve(here, '../index.html'), 'utf8');

const normStart = html.indexOf('const norm =');
const normEnd = html.indexOf('const KW =', normStart);
const featureStart = html.indexOf('const FEATURE_QUESTIONS =');
const featureEnd = html.indexOf('function buildFeatureReading', featureStart);
assert.ok(normStart >= 0 && normEnd > normStart, 'Question normalizer must exist');
assert.ok(featureStart >= 0 && featureEnd > featureStart, 'Feature routing block must exist');

const source = html.slice(normStart, featureEnd)
  + '\nglobalThis.detectFeatureQuestion = detectFeatureQuestion; globalThis.detectTopic = detectTopic; globalThis.detectQuestionIntent = detectQuestionIntent; globalThis.resolveQuestionContext = resolveQuestionContext;';
const sandbox = {};
runInNewContext(source, sandbox);
const detect = sandbox.detectFeatureQuestion;
const detectTopic = sandbox.detectTopic;
const detectIntent = sandbox.detectQuestionIntent;
const resolveContext = sandbox.resolveQuestionContext;


const cases = [
  ['Đôi mắt của ta nói lên điều gì về tình duyên?', 'eye'],
  ['Mắt của ta có tốt về tình duyên không?', 'eye'],
  ['Độ mở mắt của ta thế nào?', 'eyeOpen'],
  ['Mắt to hay nhỏ?', 'eyeOpen'],
  ['mặt của ta có gì đặc biệt?', null],
  ['Tướng mũi của ta có tốt về tài lộc không?', 'nose'],
  ['Trán của ta có thuận lợi cho sự nghiệp không?', 'forehead'],
  ['Xem vận khí hôm nay qua khuôn mặt.', null],
  ['Khuôn mặt của ta có đặc điểm gì về hậu vận?', null],
  ['Tình duyên của ta thế nào?', null],
  ['Hãy xem tình duyên qua khuôn mặt.', null],
  ['Tình duyên qua khuôn mặt của ta thế nào?', null],
  ['Dáng khuôn mặt của ta thuộc ngũ hình nào?', 'faceShape'],
  ['What do my eyes say about my love life?', 'eye'],
  ['What does my nose say about wealth?', 'nose'],
  ['What does my face say about later life?', null],
  ['mat', null]
];

for (const [question, expected] of cases) {
  const actual = detect(question)?.id ?? null;
  assert.equal(actual, expected, question + ' should route to ' + expected);
}
for (const [question, expectedTopic] of [
  ['Xem vận khí hôm nay qua khuôn mặt.', 'nay'],
  ['Khuôn mặt của ta có đặc điểm gì về hậu vận?', 'hau'],
  ['Tình duyên của ta thế nào?', 'tinh'],
  ['Hãy xem tình duyên qua khuôn mặt.', 'tinh']
]) {
  const result = detectTopic(question);
  assert.equal(result.topic, expectedTopic, question + ' should retain its topic');
  assert.deepEqual(Array.from(result.focusKeys), [], question + ' must not invent a facial feature');
}
assert.equal(detectTopic('Mắt của ta nói gì về tình duyên?').focusKeys.length, 3);

for (const [question, expected] of [
  ['Mắt của ta có tốt về tình duyên không?', 'positive'],
  ['Cánh mũi của ta có xấu về tài lộc không?', 'negative'],
  ['Đuôi mắt có ưu nhược điểm gì?', 'compare'],
  ['Mũi của ta được và mất thế nào?', 'compare'],
  ['What are the strengths and weaknesses of my eyes?', 'compare'],
  ['Is my nose a good sign for wealth?', 'positive'],
  ['Is this feature harmful?', 'negative'],
  ['What do my eyebrows say about my career?', 'meaning'],
  ['Hãy luận giải đôi môi của ta.', 'meaning'],
  ['Tell me about my chin.', 'meaning'],
  ['Nói rõ hơn về đôi mắt.', 'detail'],
  ['Phân tích sâu hơn.', 'detail'],
  ['Give me an example in more detail.', 'detail']
]) {
  assert.equal(detectIntent(question), expected, question + ' should detect intent ' + expected);
}
assert.ok(html.includes('buildFeatureReading(L, feature, f, confidence, readingTopic, question)'), 'Feature reading must receive the resolved topic and original question');
assert.ok(html.includes('resolveQuestionContext(q, lastQuestionContext)'), 'Web ask flow must preserve contextual follow-up questions');
assert.ok(html.includes('const combinationText = selectCombinationReading(readings, L, confidence, readingTopic, bank)'), 'General readings must apply high-confidence combination profiles');
assert.ok(html.includes('featureIntentTemplates?.[intent]'), 'Feature reading must select a template for the detected question intent');
assert.ok(html.includes('const depth = activeReadingContent?.traitDepth || {}'), 'Feature reading must load trait-specific depth content');
assert.ok(html.includes("replaceAll('{strengths}',strengths || meanings)"), 'Intent templates must receive positive trait strengths');
assert.ok(html.includes("replaceAll('{watchouts}',watchouts || meanings)"), 'Intent templates must receive trait-specific cautions');



// Follow-up questions inherit only the immediately relevant feature/topic when the
// wording signals continuation; a new standalone question starts a fresh context.
const prior = { featureId:'eye', featurePhrase:'đôi mắt', topic:'tinh' };
const followWeakness = resolveContext('Còn điểm yếu?', prior);
assert.equal(followWeakness.isFollowUp, true);
assert.equal(followWeakness.topic, 'tinh');
assert.equal(detect(followWeakness.question)?.id, 'eye');
assert.equal(detectIntent(followWeakness.question), 'negative');

const followCareer = resolveContext('Còn công việc thì sao?', prior);
assert.equal(followCareer.topic, 'nghiep');
assert.equal(detect(followCareer.question)?.id, 'eye',
  'A new topic in a follow-up should retain the last facial feature');

const followNewFeature = resolveContext('Còn đôi môi?', prior);
assert.equal(followNewFeature.topic, 'tinh',
  'A new feature in a follow-up should retain the last topic');
assert.equal(detect(followNewFeature.question)?.id, 'lips');

const freshQuestion = resolveContext('Cánh mũi của ta thế nào?', prior);
assert.equal(freshQuestion.isFollowUp, false,
  'A complete standalone question must not inherit stale context');
assert.equal(detect(freshQuestion.question)?.id, 'noseWing');

const deeperFollowUp = resolveContext('Nói rõ hơn.', prior);
assert.equal(deeperFollowUp.isFollowUp, true);
assert.equal(deeperFollowUp.topic, 'tinh');
assert.equal(detect(deeperFollowUp.question)?.id, 'eye');
assert.equal(detectIntent(deeperFollowUp.question), 'detail');

const englishDetailFollowUp = resolveContext('Explain further.', prior);
assert.equal(englishDetailFollowUp.isFollowUp, true);
assert.equal(englishDetailFollowUp.topic, 'tinh');
assert.equal(detect(englishDetailFollowUp.question)?.id, 'eye');
assert.equal(detectIntent(englishDetailFollowUp.question), 'detail');

const englishFollowUp = resolveContext('What about the career?', prior);
assert.equal(englishFollowUp.topic, 'nghiep');
assert.equal(detect(englishFollowUp.question)?.id, 'eye');

assert.ok(html.includes('function selectCombinationReading('), 'Combination-reading engine must exist');
assert.ok(html.includes('confidence[key] ?? 0) >= 0.72'), 'Combined readings must require stronger confidence than single traits');
assert.ok(html.includes('selectCombinationReading(readings, L, confidence, topic, activeReadingContent)'), 'Both focused and general readings must consult combination profiles');

const combinationStart = html.indexOf('function selectCombinationReading(');
const combinationEnd = html.indexOf('function buildFeatureReading(', combinationStart);
assert.ok(combinationStart >= 0 && combinationEnd > combinationStart, 'Combination selector must be independently testable');
const combinationSandbox = {};
runInNewContext(html.slice(combinationStart, combinationEnd) + '\nglobalThis.selectCombinationReading = selectCombinationReading;', combinationSandbox);
const selectCombination = combinationSandbox.selectCombinationReading;
const wealthPair = { keys:['noseW','glabella'], when:{noseW:['wide'],glabella:['wide']}, text:'wealth pair' };
const wealthTriad = { keys:['noseW','noseL','mouthW'], when:{noseW:['wide'],noseL:['long'],mouthW:['wide']}, text:'wealth triad' };
const wealthBank = { combinationProfiles:{ tai:[wealthPair,wealthTriad] } };
assert.equal(selectCombination([{key:'noseW'},{key:'noseL'},{key:'mouthW'}], {noseW:'wide',noseL:'long',mouthW:'wide'}, {noseW:0.9,noseL:0.8,mouthW:0.85}, 'tai', wealthBank), 'wealth triad', 'A matching three-feature reading should outrank a pair');
assert.equal(selectCombination([{key:'noseW'},{key:'noseL'},{key:'mouthW'}], {noseW:'wide',noseL:'long',mouthW:'wide'}, {noseW:0.9,noseL:0.71,mouthW:0.85}, 'tai', wealthBank), '', 'A low-confidence triad must not be inferred from partial evidence');
assert.equal(selectCombination([{key:'noseW'},{key:'glabella'}], {noseW:'wide',glabella:'wide'}, {noseW:0.9,glabella:0.8}, 'tai', wealthBank), 'wealth pair', 'A valid pair remains available when the third feature is absent');
assert.equal(selectCombination([{key:'noseW'}], {noseW:'wide',glabella:'wide'}, {noseW:0.9,glabella:0.9}, 'tai', wealthBank), '', 'A missing feature must prevent combination inference');
assert.equal(selectCombination([{key:'noseW'},{key:'glabella'}], {noseW:'wide',glabella:'wide'}, {noseW:0.9,glabella:0.9}, 'tinh', wealthBank), '', 'A different topic must not reuse the profile');

assert.ok(html.includes("replaceAll('{meaning}',meanings)"), 'Detail readings must include the observed traditional meaning');
assert.ok(html.includes("replaceAll('{strengths}',strengths || meanings)"), 'Detail readings must include feature strengths');
assert.ok(html.includes("replaceAll('{watchouts}',watchouts || meanings)"), 'Detail readings must include feature cautions');

console.log('Passed ' + cases.length + ' feature routing cases, 5 topic/focus separation checks, 13 question-intent cases, and 7 contextual follow-up checks.');
