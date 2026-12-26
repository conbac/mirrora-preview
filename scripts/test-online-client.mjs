import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const aiSource=readFileSync(new URL('../ai/reading-intelligence.js',import.meta.url),'utf8');
const clientSource=readFileSync(new URL('../ai/online-client.js',import.meta.url),'utf8');
function makeSandbox({answer='Mũi của ngươi theo nhân tướng học dân gian tượng trưng cho cách tạo lập và giữ nguồn lực. Mặt thuận là biết coi trọng tích lũy; điểm hạn chế là cần tránh quá thận trọng trước cơ hội phù hợp.',status=200,consent=true}={}){
 const calls=[];
 const store=new Map();
 const sandbox={
  window:{MIRRORA_CONFIG:{aiGatewayUrl:'https://mirrora-ai-gateway.nhactui2017.workers.dev'},i18n:{getLocale:()=> 'vi'},confirm:()=>consent},
  sessionStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},
  AbortController, setTimeout, clearTimeout,
  fetch:async(url,options)=>{calls.push({url,body:JSON.parse(options.body)});return {ok:status>=200&&status<300,status,json:async()=>({ok:status>=200&&status<300,answer})};}
 };
 runInNewContext(aiSource,sandbox);
 runInNewContext(clientSource,sandbox);
 return {sandbox,calls};
}
const input={question:'Mũi của ta tốt hay xấu về tài lộc?',locale:'vi',featureId:'nose',topic:'tai',featureName:'Mũi',evidence:[{key:'nose',observation:'Sống mũi thẳng theo quan sát hiện có.',traditionalInterpretation:'Trong lối luận dân gian, sống mũi thẳng gợi sự ngay thẳng.',strength:'Biểu tượng của sự rõ ràng.',watchout:'Tránh quá cứng nhắc.',confidence:0.92}]};
{
 const {sandbox,calls}=makeSandbox();
 const result=await sandbox.window.MIRRORA_ONLINE.generate(input);
 assert.equal(result.provider,'Groq');
 assert.match(result.answer,/Mũi/);
 assert.equal(calls.length,1);
 assert.equal(calls[0].url,'https://mirrora-ai-gateway.nhactui2017.workers.dev/v1/interpret');
 assert.ok(calls[0].body.question.startsWith(input.question));
 assert.ok(calls[0].body.question.includes('\\nIntent: pros_cons.'));
 assert.ok(calls[0].body.question.includes('Response contract:'), 'The gateway must receive the structured reading contract.');
 assert.equal(calls[0].body.facePart,'Mũi');
 assert.ok(calls[0].body.observation.includes('Sống mũi thẳng'));
 assert.ok(calls[0].body.observation.includes('Traditional strength reference: Biểu tượng của sự rõ ràng.'));
 assert.ok(calls[0].body.observation.includes('Traditional caution reference: Tránh quá cứng nhắc.'));
 assert.ok(calls[0].body.observation.includes('BOUNDARIES'));
 assert.equal(calls[0].body.language,'vi');
}
{
 const {sandbox,calls}=makeSandbox({consent:false});
 const result=await sandbox.window.MIRRORA_ONLINE.generate(input);
 assert.equal(result,null);
 assert.equal(calls.length,0);
}
{
 const {sandbox,calls}=makeSandbox();
 const result=await sandbox.window.MIRRORA_ONLINE.generate({...input,question:'Mũi này có bệnh gì không?'});
 assert.equal(result.provider,'local-safe');
 assert.equal(calls.length,0);
}
{
 const {sandbox,calls}=makeSandbox({status:503});
 const result=await sandbox.window.MIRRORA_ONLINE.generate(input);
 assert.equal(result,null);
 assert.equal(calls.length,1);
}

{
 const {sandbox,calls}=makeSandbox({
  answer:'Dáng khuôn mặt trái xoan có tổng thể mềm mại. Ưu điểm: các đường nét hài hòa, tạo cảm giác cân đối. Nhược điểm: nếu cằm và hàm đều ít góc cạnh, cách luận truyền thống có thể xem đây là nét mềm, nhưng chưa thể kết luận Ngươi thiếu quyết đoán.'
 });
 const structured={...input,question:'Dáng khuôn mặt của ta có ưu và nhược điểm gì?',featureId:'faceShape',featureName:'dáng khuôn mặt',intent:'pros_cons',evidence:[
  {key:'shape',observation:'Tỷ lệ hình học tổng thể thuộc nhóm mặt trung gian.',traditionalInterpretation:'Trong lối luận dân gian, dáng mặt hài hòa được xem là biểu tượng của sự dung hòa.',confidence:0.94},
  {key:'jaw',observation:'Đường hàm có đường nét trung gian, không quá vuông hoặc quá thuôn.',traditionalInterpretation:'Địa các mềm tròn thường được luận là nét thiên về hòa hợp.',confidence:0.91}
 ]};
 const result=await sandbox.window.MIRRORA_ONLINE.generate(structured);
 assert.ok(result && result.answer.includes('Ưu điểm') && result.answer.includes('Nhược điểm'));
 assert.ok(calls[0].body.observation.includes('Camera-derived geometric observation: Tỷ lệ hình học'));
 assert.ok(calls[0].body.observation.includes('Traditional interpretation-bank entry'));
 assert.ok(calls[0].body.observation.includes('Measurement stability: 94%'));
 assert.ok(calls[0].body.question.includes('pros_cons'));
}
{
 const sandbox={window:{}};
 runInNewContext(aiSource,sandbox);
 const bad=sandbox.window.MIRRORA_AI.reviewAnswer({
  answer:'Hình Mộc và hình Thủy đem lại nhiều ưu điểm, nhưng có nhược điểm.',
  featureName:'dáng khuôn mặt',intent:'pros_cons',
  evidence:[{observation:'Dáng mặt trung gian',traditionalInterpretation:'Sự hài hòa'}]
 });
 assert.ok(bad.issues.includes('unsupported_five_element_assignment'));
}

{
 const {sandbox,calls}=makeSandbox();
 const result=await sandbox.window.MIRRORA_ONLINE.generate({...input,evidence:[{key:'nose',observation:'Unstable reading.',confidence:0.42}]});
 assert.equal(result,null,'Low-confidence evidence must use the local fallback.');
 assert.equal(calls.length,0,'Insufficient evidence must not be sent to the online model.');
}
console.log('Passed structured evidence, intent routing, unsupported-element review, consent, safety routing, and fallback tests.');
