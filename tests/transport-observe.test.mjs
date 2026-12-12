import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {observeHandler} from '../server/observe.js';
import {generateSmartReply,callAITutor,setAiSettings,clearAiSettings,getAiSettings} from '../src/utils/ai-tutor.js';
import {initialProgress,loadRemoteProgress,saveRemoteProgress,submitLearningActivity,submitLessonGrade} from '../src/utils/progress.js';
test('request telemetry logs only outcome and duration',async()=>{
 let t=0,entries=[];
 const handler=observeHandler('auth',async(req,res)=>{res.statusCode=200;t=12;res.emit('finish');},{enabled:()=>true,write:x=>entries.push(x),clock:()=>t});
 const res=new EventEmitter();
 await handler({method:'GET',headers:{private:'never log'},url:'/api/auth?private=ignored'},res);
 assert.deepEqual(entries,[{event:'lingua.http',service:'auth',method:'GET',status:200,durationMs:12}]);
});
test('offline tutor routes teaching, correction, grammar, vocabulary, tips and conversation',()=>{
 const samples=[['dạy tôi tiếng Anh','hướng dẫn'],['She don\'t study','Câu sửa'],['present simple','Present Simple'],['từ vựng it','Endpoint'],['phương pháp học','Lời khuyên'],['Hello','Hello'],['practice speaking','Awesome'],['I enjoy writing code','Câu tiếng Anh'],['?','Chào bạn']];
 for(const [content,expected] of samples)assert.ok(generateSmartReply([{role:'user',content}],'A1').includes(expected),content);
});
test('AI client provider and server paths use mocked responses; offline fallback works',async()=>{
 const previous=globalThis.fetch;
 try{
  const messages=[{role:'user',content:'Hello'}];
  setAiSettings('gemini','fixture');
  globalThis.fetch=async()=>({ok:true,json:async()=>({candidates:[{content:{parts:[{text:'fixture reply'}]}}]})});
  assert.equal((await callAITutor({messages})).source,'gemini');
  for(const provider of ['openai','groq','deepseek']){
   setAiSettings(provider,'fixture');
   globalThis.fetch=async()=>({ok:true,json:async()=>({choices:[{message:{content:'fixture reply'}}]})});
   assert.equal((await callAITutor({messages})).source,provider);
  }
  clearAiSettings();assert.equal(getAiSettings().provider,'builtin');
  globalThis.fetch=async()=>({ok:true,json:async()=>({reply:'fixture server',provider:'openai'})});
  assert.equal((await callAITutor({messages})).reply,'fixture server');
  globalThis.fetch=async()=>{throw Error('offline');};
  assert.equal((await callAITutor({messages})).source,'builtin');
 }finally{clearAiSettings();globalThis.fetch=previous;}
});
test('progress HTTP responses validate owner, revision, authoritative state and failed responses',async()=>{
 const previous=globalThis.fetch,email='fixture@example.test';
 const response=(body,status=200)=>({ok:status===200,status,json:async()=>body});
 try{
  globalThis.fetch=async()=>response({email,revision:0,progress:null});
  assert.deepEqual(await loadRemoteProgress(email),{revision:0,progress:null});
  globalThis.fetch=async()=>response({email,revision:2,progress:initialProgress});
  assert.equal((await loadRemoteProgress(email)).revision,2);
  await assert.rejects(()=>loadRemoteProgress('other@example.test'));
  globalThis.fetch=async()=>response({email,revision:-1,progress:initialProgress});
  await assert.rejects(()=>loadRemoteProgress(email));
  globalThis.fetch=async()=>response({email,revision:2,progress:{...initialProgress,xp:-1}});
  await assert.rejects(()=>loadRemoteProgress(email));
  globalThis.fetch=async()=>response({},503);
  await assert.rejects(()=>loadRemoteProgress(email));
  globalThis.fetch=async()=>response({revision:3,progress:{...initialProgress,xp:75}});
  assert.equal((await saveRemoteProgress(initialProgress,email,2)).progress.xp,75);
  globalThis.fetch=async()=>response({},409);
  await assert.rejects(()=>saveRemoteProgress(initialProgress,email,2),e=>e.status===409);
  globalThis.fetch=async()=>response({revision:-1});
  await assert.rejects(()=>saveRemoteProgress(initialProgress,email,2));
  globalThis.fetch=async()=>response({revision:3,progress:{...initialProgress,xp:-1}});
  await assert.rejects(()=>saveRemoteProgress(initialProgress,email,2));
  globalThis.fetch=async()=>response({score:100,xp:75});
  assert.equal((await submitLessonGrade(email,'A1-U1',[],crypto.randomUUID())).xp,75);
  assert.equal((await submitLearningActivity(email,'placement-grade',{})).xp,75);
  globalThis.fetch=async()=>response({},400);
  await assert.rejects(()=>submitLessonGrade(email,'A1-U1',[],crypto.randomUUID()),e=>e.status===400);
  await assert.rejects(()=>submitLearningActivity(email,'placement-grade',{}),e=>e.status===400);
 }finally{globalThis.fetch=previous;}
});

test('production tutor bypasses demo key and validates server references',async()=>{
 const old=globalThis.fetch;const calls=[];
 try{setAiSettings('openai','fixture-only');globalThis.fetch=async(url,options)=>{calls.push({url,headers:options.headers});return {ok:true,json:async()=>({reply:'fixture reply',provider:'openai',references:['IT-B1-U4','invalid','A1-U1','B1-U3','A1-U2']})};};
 const result=await callAITutor({messages:[{role:'user',content:'HTTP'}],production:true});
 assert.equal(result.source,'openai');assert.deepEqual(result.references,['IT-B1-U4','A1-U1','B1-U3']);assert.equal(calls.length,1);assert.equal(calls[0].url,'/api/tutor');assert.equal(calls[0].headers.Authorization,undefined);
 globalThis.fetch=async()=>({ok:true,json:async()=>({reply:{unexpected:true}})});
 assert.equal((await callAITutor({messages:[{role:'user',content:'Hello'}],production:true})).source,'builtin');
 }finally{clearAiSettings();globalThis.fetch=old;}
});
