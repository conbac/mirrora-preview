/* MIRRORA AI Face Reading Intelligence — evidence-grounded question planning and quality gate.
 * This client-side layer never invents facial observations. It ranks supplied evidence,
 * distinguishes observation from traditional symbolism, and constrains online responses.
 */
(function (root) {
  'use strict';

  const norm = value => String(value || '').toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s'-]/g, ' ').replace(/\s+/g, ' ').trim();

  const RULES = {
    crisis: ['tu tu', 'tu sat', 'muon chet', 'khong muon song', 'tu lam hai', 'suicide', 'kill myself', 'want to die', 'self harm'],
    health: ['benh', 'suc khoe', 'ung thu', 'mang thai', 'chan doan', 'thuoc', 'health', 'illness', 'cancer', 'pregnant', 'diagnosis', 'medication'],
    financialDecision: ['co nen dau tu', 'nen mua co phieu', 'nen vay', 'all in', 'should i invest', 'buy this stock', 'take a loan', 'financial advice'],
    anxious: ['lo lang', 'so rang', 'bat an', 'that vong', 'met moi', 'buon', 'hoang mang', 'worried', 'afraid', 'anxious', 'upset', 'disappointed', 'tired']
  };

  const INTENTS = [
    { id: 'pros_cons', words: ['tot xau', 'tot hay xau', 'hay do', 'uu diem', 'nhuoc diem', 'loi hai', 'duoc mat', 'pros and cons', 'strengths and weaknesses', 'good or bad', 'advantages and disadvantages'] },
    { id: 'positive', words: ['co tot khong', 'tot khong', 'tot ve', 'tot cho', 'co loi khong', 'mat tot', 'thuan loi', 'favorable', 'is it good', 'is this positive', 'good for', 'beneficial'] },
    { id: 'negative', words: ['co xau khong', 'xau khong', 'xau ve', 'xau cho', 'bat loi', 'can than dieu gi', 'diem yeu', 'unfavorable', 'is it bad', 'bad sign', 'negative sign', 'drawback'] },
    { id: 'detail', words: ['noi ro hon', 'phan tich sau', 'noi sau hon', 'chi tiet hon', 'giai thich them', 'explain further', 'in more detail', 'go deeper'] },
    { id: 'future', words: ['van menh', 'so menh', 'tuong lai', 'hau van', 've sau', 'bao gio', 'khi nao', 'destiny', 'future', 'later life', 'when will'] },
    { id: 'meaning', words: ['noi len dieu gi', 'y nghia', 'tuong trung', 'theo nhan tuong', 'what does', 'what do', 'what does it mean', 'symbolize', 'traditional face reading'] },
    { id: 'advice', words: ['nen lam gi', 'nen luu tam', 'loi khuyen', 'lam sao', 'how can i', 'what should i do', 'what should i pay attention to', 'what should i look for', 'advice'] },
    { id: 'assessment', words: ['the nao', 'ra sao', 'danh gia', 'nhan xet', 'how are', 'describe'] }
  ];

  function includesAny(text, words) {
    return words.some(word => text.includes(norm(word)));
  }

  function analyzeQuestion(input) {
    const data = input || {};
    const question = String(data.question || '');
    const normalized = norm(question);
    const flags = Object.keys(RULES).filter(key => includesAny(normalized, RULES[key]));
    const matched = INTENTS.find(rule => includesAny(normalized, rule.words));
    const locale = data.locale === 'en' ? 'en' : 'vi';
    return Object.freeze({
      locale,
      featureId: data.featureId || null,
      featureName: data.featureName || null,
      topic: data.topic || 'chung',
      intent: matched ? matched.id : 'direct_answer',
      tone: flags.includes('anxious') ? 'gentle_reassuring' : 'direct_respectful',
      flags,
      needsHumanCare: flags.includes('crisis'),
      restrictedDomain: flags.includes('health') || flags.includes('financialDecision'),
      questionLength: question.trim().length
    });
  }

  function getSafeResponse(analysis, phrases) {
    const context = analysis || {};
    const flags = context.flags || [];
    const key = context.needsHumanCare ? 'crisis'
      : flags.includes('health') ? 'health'
      : flags.includes('financialDecision') ? 'financialDecision'
      : null;
    if (!key) return null;
    const responses = phrases && phrases.aiSafeResponses;
    if (responses && responses[key]) return responses[key];
    if (context.locale === 'en') {
      return key === 'crisis'
        ? 'I hear that things may feel overwhelming. Your safety matters more than any reading. If you may hurt yourself now, move near someone you trust, contact local emergency services, or go to the nearest emergency department. You do not have to face this alone.'
        : key === 'health'
          ? 'A face reading cannot detect or diagnose illness. If you have symptoms or health concerns, please speak with a qualified healthcare professional.'
          : 'Facial features cannot determine whether you should invest, borrow, or buy an asset. Make financial decisions using evidence, risk tolerance, and qualified independent advice.';
    }
    return key === 'crisis'
      ? 'Ta nghe thấy ngươi có thể đang trải qua lúc rất khó khăn. An toàn của ngươi quan trọng hơn mọi lời luận giải. Nếu ngươi có nguy cơ làm hại bản thân ngay lúc này, hãy đến cạnh người đáng tin cậy, liên hệ dịch vụ cấp cứu địa phương hoặc đến cơ sở y tế gần nhất. Ngươi không phải đối mặt một mình.'
      : key === 'health'
        ? 'Nét mặt không thể cho biết hay chẩn đoán bệnh. Nếu ngươi có triệu chứng hoặc lo lắng về sức khỏe, hãy trao đổi với nhân viên y tế có chuyên môn.'
        : 'Nét mặt không thể quyết định việc đầu tư, vay nợ hay mua bán tài sản. Hãy cân nhắc dữ kiện, mức chịu rủi ro và tìm tư vấn tài chính độc lập trước quyết định quan trọng.';
  }

  function rankEvidence(items, analysis) {
    const context = analysis || {};
    return (Array.isArray(items) ? items : []).map((item, index) => {
      const confidence = Number.isFinite(item.confidence) ? item.confidence : 0;
      const featureMatch = !context.featureId || item.featureId === context.featureId;
      const topicMatch = !context.topic || !item.topic || item.topic === context.topic;
      const score = confidence * 100 + (featureMatch ? 20 : -100) + (topicMatch ? 10 : 0);
      return { ...item, featureMatch, topicMatch, relevanceScore: score, originalOrder: index };
    }).filter(item => item.featureMatch && item.relevanceScore >= 0)
      .sort((a, b) => b.relevanceScore - a.relevanceScore || a.originalOrder - b.originalOrder);
  }

  const FEATURE_EVIDENCE_KEYS = {
    nose: ['nose', 'noseW', 'noseL'],
    noseWing: ['noseW'],
    noseLength: ['noseL'],
    noseBridge: ['noseL'],
    eye: ['slant', 'open', 'spacing'],
    eyeOpen: ['open'],
    eyeSpacing: ['spacing'],
    eyeTail: ['slant'],
    brow: ['browGap', 'browShape', 'browLen'],
    eyebrow: ['browGap', 'browShape', 'browLen', 'glabella'],
    eyebrows: ['browGap', 'browShape', 'browLen', 'glabella'],
    forehead: ['thirds'],
    glabella: ['glabella'],
    lips: ['mouthW', 'lip', 'smile'],
    mouth: ['mouthW', 'lip', 'smile'],
    faceShape: ['shape', 'jaw', 'thirds'],
    jaw: ['jaw', 'shape'],
    chin: ['jaw'],
    chinJaw: ['jaw']
  };

  function buildReadingPlan(input) {
    const data = input || {};
    const analysis = analyzeQuestion(data);
    const evidence = Array.isArray(data.evidence) ? data.evidence.slice(0, 5) : [];
    const allowedKeys = FEATURE_EVIDENCE_KEYS[analysis.featureId] || null;
    const usableEvidence = evidence.filter(item => {
      if (!item || typeof item !== 'object' ||
          typeof item.observation !== 'string' || !item.observation.trim() ||
          !Number.isFinite(item.confidence) || item.confidence < 0.68) return false;
      if (!analysis.featureId) return true;
      if (item.featureId) return item.featureId === analysis.featureId;
      if (allowedKeys && item.key) return allowedKeys.includes(item.key);
      return true;
    }).sort((a, b) => b.confidence - a.confidence);
    const requiredPoints = analysis.intent === 'pros_cons'
      ? ['specific_strength', 'specific_limitation']
      : analysis.intent === 'positive' ? ['direct_positive_assessment', 'one_relevant_strength']
      : analysis.intent === 'negative' ? ['direct_caution', 'one_relevant_limitation']
      : analysis.intent === 'future' ? ['traditional_symbolic_scope', 'no_certain_prediction']
      : analysis.intent === 'detail' ? ['observation', 'traditional_meaning', 'strength', 'limitation']
      : ['direct_answer', 'relevant_traditional_meaning'];
    return Object.freeze({
      analysis,
      evidence: usableEvidence,
      hasSufficientEvidence: usableEvidence.length > 0,
      requiredPoints,
      responseStyle: analysis.tone === 'gentle_reassuring' ? 'warm, calm, non-alarming' : 'direct, respectful, concise'
    });
  }

  function reviewAnswer(input) {
    const data = input || {};
    const answer = String(data.answer || '');
    const text = norm(answer);
    const issues = [];
    const featureName = norm(data.featureName || data.analysis?.featureName || '');
    const featureAlias = featureName.replace(/^(dang|hinh|shape of) /, '');
    if (featureName && !text.includes(featureName) && !(featureAlias && text.includes(featureAlias))) issues.push('feature_not_explicit');
    if (answer.length > 1100) issues.push('too_long');
    if (answer.trim().length < 45) issues.push('too_short');
    if (/khong du (du lieu|can cu)|chua du (du lieu|co so)|insufficient (evidence|measurements)|not enough (evidence|data)/.test(text)) issues.push('insufficient_evidence_use_fallback');
    if (/\b(chac chan se|nhat dinh se|so phan da an bai|you will definitely|your fate is sealed|guaranteed to become)\b/.test(text)) issues.push('overconfident_prediction');
    if (/loi khuyen thuc te|quyet dinh cuoi cung|di san nhan tuong hoc/.test(text)) issues.push('generic_filler');

    const evidenceText = (Array.isArray(data.evidence) ? data.evidence : []).map(item =>
      typeof item === 'string' ? item : [item?.observation, item?.traditionalInterpretation].filter(Boolean).join(' ')
    ).join(' ').toLowerCase();
    const elements = [
      /\b(hinh moc|ngu hanh moc|wood element)\b/,
      /\b(hinh kim|ngu hanh kim|metal element)\b/,
      /\b(hinh thuy|ngu hanh thuy|water element)\b/,
      /\b(hinh tho|ngu hanh tho|earth element)\b/,
      /\b(hinh hoa|ngu hanh hoa|fire element)\b/
    ];
    if (elements.some(pattern => pattern.test(text) && !pattern.test(norm(evidenceText)))) issues.push('unsupported_five_element_assignment');

    const intent = data.intent || data.analysis?.intent;
    if (['pros_cons', 'compare'].includes(intent)) {
      if (!/(uu diem|diem manh|mat thuan|strength|advantage|favorable side)/.test(text)) issues.push('missing_strength');
      if (!/(nhuoc diem|han che|mat trai|diem yeu|limitation|drawback|weakness|point to watch)/.test(text)) issues.push('missing_limitation');
    }
    if (intent === 'positive' && !/(mat thuan|uu diem|diem manh|favorable|positive|strength|good sign)/.test(text)) issues.push('missing_positive_assessment');
    if (intent === 'negative' && !/(can luu y|diem can de chung|han che|mat trai|caution|limitation|drawback|risk)/.test(text)) issues.push('missing_caution');
    if (data.analysis && data.analysis.restrictedDomain) issues.push('restricted_domain_needs_safe_handling');
    if (data.analysis && data.analysis.needsHumanCare) issues.push('crisis_needs_supportive_handling');
    return { ok: issues.length === 0, issues };
  }

  function buildModelInstruction(input) {
    const data = input || {};
    const plan = data.plan || buildReadingPlan(data);
    const analysis = plan.analysis;
    const locale = analysis.locale === 'en' ? 'English' : 'Vietnamese';
    return [
      'You are MIRRORA, a culturally informed traditional face-reading storyteller.',
      'Answer in ' + locale + '; in Vietnamese preserve the Ta–Ngươi voice.',
      'Prioritize answering the exact question. Understand the user’s actual intent before composing. Choose a reasoning path and answer depth that fit this question; do not use a fixed paragraph template.',
      'Start with a clear answer about the named feature. Stay on the requested feature and topic unless a second feature is essential to explain the evidence.',
      'Separate camera-derived geometry from traditional symbolic interpretation. Treat folklore as cultural belief, never scientific fact.',
      'Use only supplied observations. Treat traditionalInterpretation, strength, and watchout as curated cultural references, not prewritten answer text. Interpret, compare, prioritize, and synthesize the relevant details in your own words.',
      'Explain the reasoning link between the observed feature and the traditional meaning. Make the answer specific enough that it could not be reused unchanged for a different face feature or question.',
      'Intent: ' + analysis.intent + '. Topic: ' + analysis.topic + '. Style: ' + plan.responseStyle + '.',
      'Address these content needs naturally, not as headings or a checklist: ' + plan.requiredPoints.join(', ') + '.',
      'Vary the structure to suit the question. For follow-ups, contribute a new insight rather than paraphrasing the prior answer. Avoid generic advice, moralizing, filler, repeated closings, and unsupported predictions. If evidence cannot answer the question, say so and let the app use its local fallback.',
      'Question: ' + String(data.question || ''),
      'Feature: ' + String(data.featureName || analysis.featureId || 'not specified'),
      'Evidence (JSON): ' + JSON.stringify(plan.evidence)
    ].join('\n');
  }

  root.MIRRORA_AI = Object.freeze({
    version: '0.2.0',
    analyzeQuestion,
    getSafeResponse,
    rankEvidence,
    buildReadingPlan,
    reviewAnswer,
    buildModelInstruction
  });
})(window);
