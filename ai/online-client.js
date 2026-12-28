/* MIRRORA Online AI adapter. Sends text only; never sends camera frames or raw landmarks. */
(function(root){
 "use strict";
 const endpoint=String((root.MIRRORA_CONFIG||{}).aiGatewayUrl||"").replace(/\/$/,"");
 function hasConsent(){
  try{
   const prior=sessionStorage.getItem("mirrora_online_ai_consent");
   if(prior==="yes")return true;
   if(prior==="no")return false;
   const en=root.i18n&&root.i18n.getLocale&&root.i18n.getLocale()==="en";
   const message=en
    ?"Use online AI for this session? MIRRORA sends your question, selected face-feature name, and measured text observations only. No face photo, camera video, microphone audio, or raw face landmarks are sent. Cancel uses the local fallback."
    :"Dùng AI trực tuyến trong phiên này? MIRRORA chỉ gửi câu hỏi, tên bộ phận được hỏi và mô tả hình học đo được. Không gửi ảnh khuôn mặt, video camera, âm thanh micro hay tọa độ nhận diện. Chọn Hủy để dùng ngân hàng nội dung dự phòng.";
   const accepted=typeof root.confirm==="function"&&root.confirm(message);
   sessionStorage.setItem("mirrora_online_ai_consent",accepted?"yes":"no");
   return accepted;
  }catch(_){return false}
 }
 async function request(input){
  if(!endpoint)return null;
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),18000);
  try{
   const evidence=Array.isArray(input.evidence)?input.evidence.slice(0,5):[];
   const observation=evidence.map((item,index)=>{
    if(!item||typeof item!=="object")return "";
    const confidence=Number.isFinite(item.confidence)?Math.round(item.confidence*100)+"%":"not supplied";
    return [
     "MEASURED FEATURE "+(index+1)+" ("+(item.key||"unspecified")+")",
     "Camera-derived geometric observation: "+String(item.observation||"not supplied"),
     "Traditional interpretation-bank entry: "+String(item.traditionalInterpretation||"not supplied"),
     "Traditional strength reference: "+String(item.strength||"not supplied"),
     "Traditional caution reference: "+String(item.watchout||"not supplied"),
     "Measurement stability: "+confidence
    ].join("\n");
   }).filter(Boolean).join("\n\n");
   const response=await fetch(endpoint+"/v1/interpret",{
    method:"POST",
    headers:{"content-type":"application/json"},
    body:JSON.stringify({
     question:String(input.question||"").slice(0,320)+ "\\nResponse contract: "+String(input.instruction||"").slice(0,850)+
      "\\nIntent: "+String(input.intent||"direct answer")+
      ". Think as an adaptive interpreter, not a template filler. First infer what the user is really asking, then choose the most relevant reasoning path and depth. Build a fresh answer from the evidence: connect the measured feature to its traditional cultural symbolism, explain why that detail matters to this exact question, and mention a counterpoint only when it genuinely helps. Do not force the same opening, paragraph order, or closing across questions. Avoid generic advice and repeated stock phrases. For good/bad questions answer that side directly; for pros/cons balance both; for follow-ups add a genuinely new layer instead of restating earlier material. Never invent observations, personality, fate, dates, or outcomes. If evidence is insufficient, say so clearly so the app can use its local fallback.",
     facePart:String(input.featureName||input.featureId||"toàn bộ khuôn mặt").slice(0,100),
     observation:(observation+
      "\\n\\nBOUNDARIES: These are the only available observations about this face. They describe geometry, not personality or destiny. Independently reason from the exact question and traditional face-reading culture. Treat the supplied interpretation-bank entries as curated cultural references, selecting and synthesizing only what is relevant rather than copying stock paragraphs. Do not invent facial details, measurements, Five-Element assignments, personality traits, or predictions. If evidence is insufficient, say so explicitly.").slice(0,1400),
     language:input.locale==="en"?"en":"vi"
    }),
    signal:controller.signal,
    cache:"no-store"
   });
   if(!response.ok)return null;
   const data=await response.json();
   return data&&data.ok===true&&typeof data.answer==="string"&&data.answer.trim()?data.answer.trim():null;
  }catch(_){return null}finally{clearTimeout(timeout)}
 }
 async function generate(input){
  const data=input||{},ai=root.MIRRORA_AI;
  if(!endpoint||!ai)return null;
  const analysis=ai.analyzeQuestion({question:data.question,locale:data.locale,featureId:data.featureId,topic:data.topic});
  if(analysis.restrictedDomain||analysis.needsHumanCare){
   const safe=ai.getSafeResponse(analysis,{});
   return safe?{answer:safe,provider:"local-safe"}:null;
  }
  if(!hasConsent())return null;
  const plan=ai.buildReadingPlan({...data,locale:analysis.locale});
  if(!plan.hasSufficientEvidence)return null;
  const evidence=plan.evidence;
  let answer=await request({...data,evidence,intent:analysis.intent,instruction:ai.buildModelInstruction({...data,plan})});
  if(!answer)return null;
  let review=ai.reviewAnswer({answer,featureName:data.featureName,analysis,intent:analysis.intent,evidence});
  if(review.issues.includes("insufficient_evidence_use_fallback"))return null;
  if(!review.ok){
   answer=await request({
    ...data,
    intent:analysis.intent,
    question:String(data.question||"")+"\nPlease revise the reading to fix these issues: "+review.issues.join(", ")+". Return only the corrected reading.",
    evidence
   });
   if(!answer)return null;
   review=ai.reviewAnswer({answer,featureName:data.featureName,analysis,intent:analysis.intent,evidence});
   if(review.issues.includes("insufficient_evidence_use_fallback"))return null;
  }
  return review.ok?{answer,provider:"Groq"}:null;
 }
 root.MIRRORA_ONLINE=Object.freeze({generate});
})(window);
