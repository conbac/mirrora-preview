/* MIRRORA AI Face Reading Intelligence — deterministic analysis and quality gate.
 * This client-side layer never invents facial observations. It analyses the question,
 * ranks only supplied evidence, and prepares a constrained instruction for a future
 * secure AI service. No API key or private face image is sent from this module.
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
    { id: 'pros_cons', words: ['tot xau', 'tot hay xau', 'hay do', 'uu diem', 'nhuoc diem', 'mat tot', 'mat xau', 'loi hai', 'pros and cons', 'strengths and weaknesses', 'good or bad'] },
    { id: 'future', words: ['van menh', 'so menh', 'tuong lai', 'hau van', 've sau', 'bao gio', 'khi nao', 'destiny', 'future', 'later life', 'when will'] },
    { id: 'meaning', words: ['noi len dieu gi', 'y nghia', 'tuong trung', 'theo nhan tuong', 'what does', 'what do', 'what does it mean', 'symbolize', 'traditional face reading'] },
    { id: 'advice', words: ['nen lam gi', 'nen luu tam', 'loi khuyen', 'lam sao', 'how can i', 'what should i do', 'what should i pay attention to', 'what should i look for', 'advice'] },
    { id: 'assessment', words: ['co tot khong', 'the nao', 'ra sao', 'danh gia', 'nhan xet', 'how are', 'is it good'] }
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

  function reviewAnswer(input) {
    const data = input || {};
    const answer = String(data.answer || '');
    const text = norm(answer);
    const issues = [];
    const featureName = norm(data.featureName || '');
    const featureAlias = featureName.replace(/^(dang|hinh|shape of) /, '');
    if (featureName && !text.includes(featureName) && !(featureAlias && text.includes(featureAlias))) issues.push('feature_not_explicit');
    if (answer.length > 1100) issues.push('too_long');
    if (answer.trim().length < 45) issues.push('too_short');
    if (/khong du (du lieu|can cu)|chua du (du lieu|co so)|insufficient (evidence|measurements)|not enough (evidence|data)/.test(text)) issues.push('insufficient_evidence_use_fallback');
    if (/\b(chac chan se|nhat dinh se|so phan da an bai|you will definitely|your fate is sealed)\b/.test(text)) {
      issues.push('overconfident_prediction');
    }
    if (/loi khuyen thuc te|quyet dinh cuoi cung|di san nhan tuong hoc/.test(text)) {
      issues.push('generic_filler');
    }
    const evidenceText = (Array.isArray(data.evidence) ? data.evidence : []).map(item =>
      typeof item === 'string' ? item : [item?.observation, item?.traditionalInterpretation].filter(Boolean).join(' ')
    ).join(' ').toLowerCase();
    const elements = [
      ['moc', /\b(hinh moc|ngu hanh moc|wood element)\b/],
      ['kim', /\b(hinh kim|ngu hanh kim|metal element)\b/],
      ['thuy', /\b(hinh thuy|ngu hanh thuy|water element)\b/],
      ['tho', /\b(hinh tho|ngu hanh tho|earth element)\b/],
      ['hoa', /\b(hinh hoa|ngu hanh hoa|fire element)\b/]
    ];
    if (elements.some(([key, pattern]) => pattern.test(text) && !pattern.test(norm(evidenceText)))) {
      issues.push('unsupported_five_element_assignment');
    }
    if ((data.intent === 'pros_cons' || data.intent === 'compare') &&
        !/(uu diem|diem manh|mat thuan|strength|advantage)/.test(text)) issues.push('missing_strength');
    if ((data.intent === 'pros_cons' || data.intent === 'compare') &&
        !/(nhuoc diem|han che|mat trai|diem yeu|limitation|drawback|weakness)/.test(text)) issues.push('missing_limitation');
    if (data.analysis && data.analysis.restrictedDomain) issues.push('restricted_domain_needs_safe_handling');
    if (data.analysis && data.analysis.needsHumanCare) issues.push('crisis_needs_supportive_handling');
    return { ok: issues.length === 0, issues };
  }

  function buildModelInstruction(input) {
    const data = input || {};
    const analysis = data.analysis || analyzeQuestion(data);
    const locale = analysis.locale === 'en' ? 'English' : 'Vietnamese';
    const evidence = Array.isArray(data.evidence) ? data.evidence : [];
    return [
      'You are MIRRORA, a culturally informed traditional face-reading storyteller.',
      'Answer in ' + locale + ' and preserve the Ta–Ngươi voice in Vietnamese.',
      'Answer the exact question and named facial feature first; never drift to unrelated features.',
      'Use only supplied measured observations for claims about this face. The local content bank is not a prompt template and must not dictate wording.',
      'Clearly frame interpretations as traditional folklore or symbolic cultural beliefs, not scientific facts.',
      'Do not diagnose health, infer protected traits, make certain predictions, or advise high-stakes financial decisions.',
      'Adapt tone: ' + analysis.tone + '. Intent: ' + analysis.intent + '.',
      'Reason independently for each question. Vary structure and depth naturally; do not reuse a fixed answer template or stock paragraph. Be concise, specific, and use traditional terminology only when relevant and supported.',
      'Mention a strength and a realistic limitation when the question asks for good/bad or pros/cons.',
      'Avoid generic filler, moralizing, repeated stock advice, and generic closing advice. If evidence is weak or cannot answer the exact question, explicitly state that evidence is insufficient; do not guess.',
      'Question: ' + String(data.question || ''),
      'Feature: ' + String(data.featureName || analysis.featureId || 'not specified'),
      'Topic: ' + String(analysis.topic || 'general'),
      'Evidence (JSON): ' + JSON.stringify(evidence)
    ].join('\n');
  }

  root.MIRRORA_AI = Object.freeze({
    version: '0.1.0',
    analyzeQuestion,
    getSafeResponse,
    rankEvidence,
    reviewAnswer,
    buildModelInstruction
  });
})(window);
