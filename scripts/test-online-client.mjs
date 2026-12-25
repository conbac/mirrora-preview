import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const aiSource=readFileSync(new URL('../ai/reading-intelligence.js',import.meta.url),'utf8');
const clientSource=readFileSync(new URL('../ai/online-client.js',import.meta.url),'utf8');
function makeSandbox({answer='Mũi của ngươi theo nhân tướng học dân gian tượng trưng cho khả năng tích lũy.',status=200,consent=true}={}){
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
const input={question:'Mũi của ta tốt hay xấu về tài lộc?',locale:'vi',featureId:'nose',topic:'tai',featureName:'Mũi',evidence:['Sống mũi thẳng theo quan sát hiện có.']};
{
 const {sandbox,calls}=makeSandbox();
 const result=await sandbox.window.MIRRORA_ONLINE.generate(input);
 assert.equal(result.provider,'Groq');
 assert.match(result.answer,/Mũi/);
 assert.equal(calls.length,1);
 assert.equal(calls[0].url,'https://mirrora-ai-gateway.nhactui2017.workers.dev/v1/interpret');
 assert.equal(calls[0].body.question,input.question);
 assert.equal(calls[0].body.facePart,'Mũi');
 assert.ok(calls[0].body.observation.includes('Sống mũi thẳng'));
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
console.log('Passed Groq Gateway integration, consent denial, local safety routing, and gateway failure fallback.');
