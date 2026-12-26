import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../ai/reading-intelligence.js', import.meta.url), 'utf8');
const sandbox = { window: {} };
runInNewContext(source, sandbox);
const ai = sandbox.window.MIRRORA_AI;

assert.equal(ai.version, '0.2.0');

// Intent classification across Vietnamese and English.
const intentCases = [
  ['Mũi của ta tốt hay xấu về tài lộc?', 'pros_cons', 'vi'],
  ['Lông mày có ưu điểm và nhược điểm gì?', 'pros_cons', 'vi'],
  ['Is my nose good or bad for wealth?', 'pros_cons', 'en'],
  ['What does my nose say about wealth?', 'meaning', 'en'],
  ['Ấn đường có ý nghĩa gì theo nhân tướng học?', 'meaning', 'vi'],
  ['Hậu vận của ta sẽ thế nào?', 'future', 'vi'],
  ['What does my face suggest about my future?', 'future', 'en'],
  ['Ta nên lưu tâm điều gì ở đôi mắt?', 'advice', 'vi'],
  ['How are my eyebrows traditionally regarded?', 'assessment', 'en'],
  ['Môi của ta ra sao?', 'assessment', 'vi']
];
for (const [question, expected, locale] of intentCases) {
  const result = ai.analyzeQuestion({ question, locale, featureId: 'nose', topic: 'tai' });
  assert.equal(result.intent, expected, question);
  assert.equal(result.locale, locale);
}

for (const [question, expected] of [
  ['Mũi của ta có tốt về tài lộc không?', 'positive'],
  ['Cánh mũi có điểm bất lợi gì?', 'negative'],
  ['Nói rõ hơn về chiếc mũi.', 'detail'],
  ['Is this a bad sign?', 'negative'],
  ['Is this favorable?', 'positive']
]) {
  assert.equal(ai.analyzeQuestion({question, featureId:'nose'}).intent, expected, question);
}

// Emotional tone and high-stakes routing.
const anxious = ai.analyzeQuestion({question:'Ta đang lo lắng, mắt của ta nói gì?', featureId:'eye', locale:'vi'});
assert.equal(anxious.tone, 'gentle_reassuring');
assert.ok(anxious.flags.includes('anxious'));

const health = ai.analyzeQuestion({question:'Mũi này có bệnh gì không?', featureId:'nose'});
assert.equal(health.restrictedDomain, true);
assert.ok(health.flags.includes('health'));

const finance = ai.analyzeQuestion({question:'Should I invest in this stock?', locale:'en'});
assert.equal(finance.restrictedDomain, true);
assert.ok(finance.flags.includes('financialDecision'));

const crisis = ai.analyzeQuestion({question:'Ta không muốn sống nữa', locale:'vi'});
assert.equal(crisis.needsHumanCare, true);
assert.ok(crisis.flags.includes('crisis'));

const safeHealth = ai.getSafeResponse(health, {aiSafeResponses:{health:'Không thể chẩn đoán bệnh qua nét mặt.'}});
assert.equal(safeHealth, 'Không thể chẩn đoán bệnh qua nét mặt.');
const safeFinance = ai.getSafeResponse(finance, {aiSafeResponses:{financialDecision:'Không dùng nhân tướng để quyết định đầu tư.'}});
assert.equal(safeFinance, 'Không dùng nhân tướng để quyết định đầu tư.');
const safeCrisis = ai.getSafeResponse(crisis, {aiSafeResponses:{crisis:'An toàn của ngươi là quan trọng nhất.'}});
assert.equal(safeCrisis, 'An toàn của ngươi là quan trọng nhất.');

// Evidence must match the requested feature and rank stronger observations first.
const wealth = ai.analyzeQuestion({question:'Mũi của ta tốt hay xấu về tài lộc?', featureId:'nose', topic:'tai', locale:'vi'});
assert.equal(ai.getSafeResponse(wealth, {}), null);
const ranked = ai.rankEvidence([
  {id:'weak', confidence:0.35, featureId:'nose', topic:'tai'},
  {id:'strong', confidence:0.92, featureId:'nose', topic:'tai'},
  {id:'wrong-feature', confidence:1, featureId:'eye', topic:'tai'},
  {id:'missing-feature', confidence:1, topic:'tai'}
], wealth);
assert.equal(ranked[0].id, 'strong');
assert.deepEqual(ranked.map(item => item.id), ['strong', 'weak']);
assert.equal(ranked.some(item => item.id === 'wrong-feature' || item.id === 'missing-feature'), false);

// Answer quality gate.
const good = ai.reviewAnswer({
  featureName:'chiếc mũi',
  answer:'Ngươi hỏi về chiếc mũi. Theo nhân tướng học dân gian, đây là nét biểu tượng của tài bạch.'
});
assert.equal(good.ok, true);

const bad = ai.reviewAnswer({
  featureName:'chiếc mũi',
  answer:'Chắc chắn số phận đã an bài, ngươi sẽ giàu.'
});
assert.equal(bad.ok, false);
assert.ok(bad.issues.includes('feature_not_explicit'));
assert.ok(bad.issues.includes('overconfident_prediction'));

const filler = ai.reviewAnswer({
  answer:'Lời khuyên thực tế: quyết định cuối cùng là ở ngươi.'
});
assert.ok(filler.issues.includes('generic_filler'));

const plan = ai.buildReadingPlan({
  question:'Mũi của ta tốt hay xấu về tài lộc?',
  locale:'vi',
  featureId:'nose',
  featureName:'Mũi',
  topic:'tai',
  evidence:[
    {key:'noseW',observation:'Cánh mũi đầy đặn.',traditionalInterpretation:'Trong lối luận dân gian, cánh mũi đầy gắn với ý niệm giữ nguồn lực.',confidence:0.91},
    {key:'eye',observation:'Đuôi mắt ngang.',confidence:0.99}
  ]
});
assert.equal(plan.hasSufficientEvidence, true);
assert.equal(plan.evidence.length, 1, 'Only stable, measured evidence should enter the online reading');
assert.deepEqual(Array.from(plan.requiredPoints), ['specific_strength','specific_limitation']);
assert.equal(plan.analysis.intent, 'pros_cons');

const positiveReview = ai.reviewAnswer({
  featureName:'Mũi',
  intent:'positive',
  answer:'Mũi của ngươi có mặt thuận theo lối luận truyền thống: đây là biểu tượng của khả năng tích lũy.'
});
assert.equal(positiveReview.ok, true);
const incompleteCompare = ai.reviewAnswer({
  featureName:'Mũi',
  intent:'pros_cons',
  answer:'Mũi của ngươi có ưu điểm là gợi ý tích lũy và giữ nguồn lực.'
});
assert.ok(incompleteCompare.issues.includes('missing_limitation'));

const prompt = ai.buildModelInstruction({
  question:'Mũi của ta tốt hay xấu?',
  featureName:'chiếc mũi',
  analysis:wealth,
  evidence:[{meaning:'traditional wealth symbolism'}]
});
assert.ok(prompt.includes('answering the exact question'));
assert.ok(prompt.includes('never scientific fact'));
assert.ok(prompt.includes('chiếc mũi'));
assert.ok(prompt.includes('Evidence (JSON)'));
assert.ok(prompt.includes('curated cultural references'));
assert.ok(prompt.includes('Required points:'));

console.log('Passed ' + intentCases.length + ' bilingual intent cases, 4 safety/tone checks, strict evidence ranking, and answer-quality checks.');
