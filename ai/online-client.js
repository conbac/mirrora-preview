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
    ?"Use online AI for this session? MIRRORA sends only your question, the selected face-feature name, and short text observations from its local reading bank. No face photo, camera video, microphone audio, or raw face landmarks are sent. Cancel keeps local readings."
    :"Dùng AI trực tuyến trong phiên này? MIRRORA chỉ gửi câu hỏi, tên bộ phận được hỏi và mô tả chữ ngắn từ ngân hàng luận giải. Không gửi ảnh khuôn mặt, video camera, âm thanh micro hay tọa độ nhận diện. Chọn Hủy để tiếp tục dùng luận giải cục bộ.";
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
    if(typeof item==="string")return "LOCAL READING CONTEXT "+(index+1)+": "+item;
    if(!item||typeof item!=="object")return "";
    const confidence=Number.isFinite(item.confidence)?Math.round(item.confidence*100)+"%":"not supplied";
    return [
     "OBSERVED FEATURE "+(index+1)+" ("+(item.key||"unspecified")+")",
     "Camera/landmark observation: "+String(item.observation||"not supplied"),
     "Traditional interpretation-bank entry (cultural belief, not a measured fact): "+String(item.traditionalInterpretation||"not supplied"),
     "Topic-specific traditional strength (only if supplied): "+String(item.strength||"not supplied"),
     "Topic-specific traditional limitation/watch-out (only if supplied): "+String(item.watchout||"not supplied"),
     "Measurement stability: "+confidence
    ].join("\n");
   }).filter(Boolean).join("\n\n");
   const response=await fetch(endpoint+"/v1/interpret",{
    method:"POST",
    headers:{"content-type":"application/json"},
    body:JSON.stringify({
     question:String(input.question||"").slice(0,320)+"\nAnswer intent: "+String(input.intent||"direct answer")+". Answer this exact question first. For EACH supplied observation, explain what was observed, its traditional face-reading meaning, and how that symbolism relates specifically to the asked topic. Do not skip a supplied feature. For good/bad or pros/cons questions, discuss both sides using only supplied topic-specific strength/watch-out evidence; if no limitation is supplied, say the evidence does not establish a specific weakness rather than inventing one. Then synthesize all features into one concise overall reading. Generate original reasoning; do not copy or merely rephrase local bank wording. Keep measured geometry separate from folklore. If evidence is insufficient, state exactly what cannot be assessed.",
     facePart:String(input.featureName||input.featureId||"toàn bộ khuôn mặt").slice(0,100),
     observation:(observation+"\n\nPRIORITY: AI reasoning and synthesis is the primary answer. Treat every supplied feature as a separate evidence item and account for all of them before concluding. Structure the reading naturally: direct answer; feature-by-feature interpretation tied to the topic; balanced synthesis. Use traditional terminology only when supported by the supplied cultural reference.\nBOUNDARIES: Camera observations are the only visual facts. Traditional meanings, strengths and watch-outs are cultural references, not measured facts. Do not invent facial details, measurements, Five-Element assignments, traits, weaknesses, financial outcomes, or predictions. A missing watch-out is not permission to fabricate a negative point. Do not add generic advice, boilerplate disclaimers, or repetitive safety language. Keep the answer focused and natural in the Ta–Ngươi voice.").slice(0,1400),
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
  const evidence=Array.isArray(data.evidence)?data.evidence.slice(0,5):[];
  let answer=await request({...data,evidence,intent:analysis.intent});
  if(!answer)return null;
  let review=ai.reviewAnswer({answer,featureName:data.featureName,analysis,intent:analysis.intent,evidence});
  if(!review.ok){
   answer=await request({
    ...data,
    intent:analysis.intent,
    question:String(data.question||"")+"\nPlease revise the reading to fix these issues: "+review.issues.join(", ")+". Return only the corrected reading.",
    evidence
   });
   if(!answer)return null;
   review=ai.reviewAnswer({answer,featureName:data.featureName,analysis,intent:analysis.intent,evidence});
  }
  return review.ok?{answer,provider:"Groq"}:null;
 }
 root.MIRRORA_ONLINE=Object.freeze({generate});
})(window);
