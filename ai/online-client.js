/* MIRRORA Online AI First client adapter. No provider key is stored here. */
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
    ?"Use online AI for this session? MIRRORA will send only your typed/spoken question, selected face-feature name, and short text reading evidence to its AI provider. No face photo, camera video, microphone audio, or raw face landmarks will be sent. You can choose Cancel to keep using local readings."
    :"Dùng AI trực tuyến trong phiên này? MIRRORA chỉ gửi câu hỏi, tên bộ phận đang xem và một đoạn văn bản luận giải ngắn tới nhà cung cấp AI. Không gửi ảnh khuôn mặt, video camera, âm thanh micro hay tọa độ nhận diện khuôn mặt. Chọn Hủy để tiếp tục dùng luận giải cục bộ.";
   const accepted=typeof root.confirm==="function"&&root.confirm(message);
   sessionStorage.setItem("mirrora_online_ai_consent",accepted?"yes":"no");
   return accepted;
  }catch(_){return false}
 }
 async function request(prompt){
  if(!endpoint)return null;
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),20000);
  try{
   const response=await fetch(endpoint+"/v1/reading",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({prompt}),signal:controller.signal,cache:"no-store"});
   if(!response.ok)return null;
   const data=await response.json();return typeof data.answer==="string"&&data.answer.trim()?data.answer.trim():null;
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
  const prompt=ai.buildModelInstruction({question:data.question,featureName:data.featureName,analysis,evidence});
  let answer=await request(prompt);if(!answer)return null;
  let review=ai.reviewAnswer({answer,featureName:data.featureName,analysis});
  if(!review.ok){
   answer=await request(prompt+"\n\nRevise once to fix these issues: "+review.issues.join(", ")+". Return only the corrected reading.");
   if(!answer)return null;
   review=ai.reviewAnswer({answer,featureName:data.featureName,analysis});
  }
  return review.ok?{answer,provider:"online"}:null;
 }
 root.MIRRORA_ONLINE=Object.freeze({generate});
})(window);
