import test from 'node:test';
import assert from 'node:assert/strict';
import {parseWritingReview,requestWritingReview,validWritingDraft,writingDimensions} from '../src/utils/writing-review.js';
import {prepareWritingReview,writingResponse} from '../server/writing-review.js';
import {createTutorHandler} from '../api/tutor.js';
const draft='I get up at seven. I take the bus to school.';
const review={criteria:writingDimensions.map(id=>({id,status:'strength',evidence:'I get up at seven.',feedback:'Nhận xét mẫu.',suggestion:'Thêm chi tiết.'}))};
const input={mode:'writing-review',scenarioId:'general-A1-skills-v1',draft};
test('writing rubric only accepts complete structured feedback with genuine draft quotations',()=>{
 assert.equal(validWritingDraft(''),false);assert.equal(validWritingDraft('x'.repeat(8001)),false);
 assert.deepEqual(parseWritingReview(JSON.stringify(review),draft),review);
 assert.equal(parseWritingReview('not JSON',draft),null);
 for(const invalid of [{criteria:review.criteria.slice(1)},{criteria:review.criteria.map(c=>({...c,id:'task'}))},{criteria:review.criteria.map(c=>({...c,evidence:'not in draft'}))},{criteria:review.criteria.map(c=>({...c,evidence:''}))},{criteria:review.criteria.map(c=>({...c,status:'100'}))},{criteria:review.criteria.map(c=>({...c,feedback:'x'.repeat(1001)}))}])assert.equal(parseWritingReview(invalid,draft),null);
 const uncertain={criteria:review.criteria.map(c=>({...c,status:'uncertain',evidence:''}))};assert.deepEqual(parseWritingReview(uncertain,draft),uncertain);
 assert.equal(prepareWritingReview({...input,scenarioId:'fake'}),null);
 assert.equal(prepareWritingReview({...input,draft:''}),null);
 const prepared=prepareWritingReview(input);assert.equal(prepared.level,'A1');assert.equal(JSON.parse(prepared.message).draft,draft);assert.match(prepared.system,/untrusted data/);
 assert.deepEqual(writingResponse(JSON.stringify(review),prepared,'openai'),{review,provider:'openai'});assert.equal(writingResponse('bad',prepared,'openai'),null);
});
test('writing client rejects offline, invalid review and unknown provider rather than generating a fake grade',async()=>{
 let called=0;
 const fetcher=async(url,options)=>{called++;assert.equal(url,'/api/tutor');assert.deepEqual(JSON.parse(options.body),input);return {ok:true,json:async()=>({review,provider:'openai'})};};
 assert.deepEqual(await requestWritingReview(input.scenarioId,draft,{fetcher}),{...review,provider:'openai'});
 await assert.rejects(()=>requestWritingReview(input.scenarioId,'',{fetcher}));assert.equal(called,1);
 await assert.rejects(()=>requestWritingReview(input.scenarioId,draft,{fetcher:async()=>({ok:false,json:async()=>({error:'offline fixture'})})}),/offline fixture/);
 await assert.rejects(()=>requestWritingReview(input.scenarioId,draft,{fetcher:async()=>({ok:true,json:async()=>({review,provider:'builtin'})})}),/AI/);
});
test('writing API uses existing authorization and quota, server task, and validated provider response',async()=>{
 const old={...process.env};let calls=0,queries=0,reply=JSON.stringify(review),status=200,body;
 const sql=async(strings)=>{queries++;return strings.join('').includes('SELECT user_id')?[{user_id:1}]:[{calls:1}];};
 const handler=createTutorHandler({getSql:()=>sql,configured:()=>true,autoSchema:()=>false,providerFetch:async(url,opts)=>{calls++;assert.ok(url.endsWith('/chat/completions'));const data=JSON.parse(opts.body);assert.match(data.messages[0].content,/untrusted data/);assert.equal(JSON.parse(data.messages[1].content).task,'Write 3–4 sentences about your morning routine.');assert.equal(JSON.parse(data.messages[1].content).draft,draft);return {ok:true,json:async()=>({choices:[{message:{content:reply}}]})};}});
 const send=async(data,cookie='lingua_session='+'a'.repeat(43))=>{status=200;body=null;const res={status(v){status=v;return this},json(v){body=v},setHeader(){}};await handler({method:'POST',headers:{cookie},body:data},res);return {status,body};};
 try{delete process.env.GEMINI_API_KEY;process.env.OPENAI_API_KEY='fixture-not-a-real-key';
 assert.equal((await send(input,'')).status,401);assert.equal((await send({...input,scenarioId:'invalid'})).status,400);assert.equal(calls,0);
 const ok=await send(input);assert.equal(ok.status,200);assert.deepEqual(ok.body,{review,provider:'openai'});assert.equal(queries,4);
 reply='bad';assert.equal((await send(input)).status,502);
 delete process.env.OPENAI_API_KEY;assert.equal((await send(input)).status,503);assert.equal(calls,2);
 }finally{for(const k of ['GEMINI_API_KEY','OPENAI_API_KEY']){if(old[k]===undefined)delete process.env[k];else process.env[k]=old[k];}}
});

test('writing self-assessment stores metadata only and merges latest per scenario',async()=>{
 const {recordWritingPractice}=await import('../src/utils/skill-practice.js');
 const {initialProgress}=await import('../src/utils/progress.js');
 const {validProgress}=await import('../src/utils/progress-validation.js');
 const {mergeProgressSnapshots}=await import('../src/utils/sync-journal.js');
 const id=input.scenarioId,first=recordWritingPractice(initialProgress,id,draft,25,1,'2026-12-12T01:00:00.000Z'),next=recordWritingPractice(first,id,draft,25,2,'2026-12-12T02:00:00.000Z');
 assert.equal(validProgress(first),true);assert.equal(validProgress(next),true);
 assert.equal(next.writingPractice[id].selfChecked,2);assert.equal(next.writingPractice[id].lengthMet,false);
 assert.ok(!JSON.stringify(next).includes(draft));
 assert.deepEqual(mergeProgressSnapshots(next,first).writingPractice,next.writingPractice);
 assert.equal(mergeProgressSnapshots(next,first).xp,0);
 assert.equal(validProgress({...next,writingPractice:{[id]:{...next.writingPractice[id],draft}}}),false);
 assert.equal(validProgress({...next,writingPractice:{[id]:{...next.writingPractice[id],selfChecked:4}}}),false);
});
