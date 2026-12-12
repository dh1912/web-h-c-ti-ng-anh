import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {createAuthHandler} from '../api/auth.js';
import {editorialBase,validateContent} from '../server/editorial-content.js';

const adminEmail='editor-fixture@example.test';
const reviewerEmail='reviewer-fixture@example.test';
const request=async(handler,action,cookie='',body)=>{
 let result;const headers={};
 const res={statusCode:200,setHeader(k,v){headers[k.toLowerCase()]=v;},status(n){this.statusCode=n;return this;},end(s){result=JSON.parse(s);}};
 await handler({method:body?'POST':'GET',url:'/api/auth?action='+action,headers:{cookie},body:body||{}},res);
 return {status:res.statusCode,body:result,cookie:headers['set-cookie']?.split(';')[0]};
};

test('editorial content validates stable indexes, bounded text and answer structure',()=>{
 const base=editorialBase('A1-U1');
 const valid={baseDigest:base.baseDigest,vocabulary:[{index:0,ipa:base.vocabulary[0][1],meaning:'Xin chào mới',example:'Hello, everyone!'}],exercises:[{index:0,prompt:'I ___ a learner.',answer:'am',options:['am','is','are']}]};
 assert.deepEqual(validateContent('A1-U1',valid),valid);
 const fill={...valid,exercises:[{index:1,prompt:'She ___ my friend.',answer:'is',acceptedAnswers:['is','she is']}]};
 assert.deepEqual(validateContent('A1-U1',fill),fill);
 const fillWithoutAlternatives={...valid,exercises:[{index:1,prompt:'She ___ my friend.',answer:'is'}]};
 assert.deepEqual(validateContent('A1-U1',fillWithoutAlternatives),{...fillWithoutAlternatives,exercises:[{...fillWithoutAlternatives.exercises[0],acceptedAnswers:[]}]});
 assert.equal(validateContent('A1-U1',{...valid,exercises:[{...valid.exercises[0],options:['am','AM','are']}]}),null);
 assert.equal(validateContent('A1-U1',{...valid,exercises:[{index:1,prompt:'She ___ my friend.',answer:'is',options:['is']}]}),null);
 assert.equal(validateContent('A1-U1',{...valid,exercises:[{index:1,prompt:'She ___ my friend.',answer:'is',acceptedAnswers:['is','is']}]}),null);
 for(const bad of [
  {...valid,baseDigest:'stale'},
  {...valid,unknown:true},
  {...valid,vocabulary:[{...valid.vocabulary[0],word:'renamed'}]},
  {...valid,vocabulary:[valid.vocabulary[0],valid.vocabulary[0]]},
  {...valid,vocabulary:[{...valid.vocabulary[0],index:999}]},
  {...valid,vocabulary:[{...valid.vocabulary[0],meaning:' '}]},
  {...valid,exercises:[{...valid.exercises[0],answer:'wrong'}]},
  {...valid,exercises:[{...valid.exercises[0],options:['am','am','are']}]},
  {...valid,exercises:[{...valid.exercises[0],index:999}]},
  {...valid,exercises:[{...valid.exercises[0],prompt:'x'.repeat(1001)}]}
 ]) assert.equal(validateContent('A1-U1',bad),null);
 assert.equal(validateContent('unknown',valid),null);
});

test('editorial API persists content, history, restoration and reviewer-approved export',async()=>{
 const db=new PGlite();
 const previousAdmin=process.env.LINGUA_ADMIN_EMAILS,previousReviewer=process.env.LINGUA_REVIEWER_EMAILS;
 process.env.LINGUA_ADMIN_EMAILS=adminEmail+','+reviewerEmail;
 process.env.LINGUA_REVIEWER_EMAILS=reviewerEmail;
 const sql=async(parts,...values)=>(await db.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows;
 const auth=createAuthHandler({getSql:()=>sql,configured:()=>true,getClientIp:()=>null});
 try{
  const register=email=>request(auth,'register','',{name:'Fixture',email,password:'Fixture-password-2026'});
  const editor=await register(adminEmail),reviewer=await register(reviewerEmail);
  await sql`UPDATE users SET email_verified_at=NOW()`;
  const baseResponse=await request(auth,'admin-curriculum-base',editor.cookie,{email:adminEmail,unitId:'A1-U1'});
  assert.equal(baseResponse.status,200);
  const base=baseResponse.body.base;
  const original={baseDigest:base.baseDigest,vocabulary:[{index:0,ipa:base.vocabulary[0][1],meaning:'Xin chào mới',example:'Hello, everyone!'}],exercises:[{index:0,prompt:'I ___ a learner.',answer:'am',options:['am','is','are']}]};
  const save=(revision,patch={})=>request(auth,'admin-curriculum-draft',editor.cookie,{email:adminEmail,unitId:'A1-U1',revision,title:'Editorial proposal',note:'Checked by editor',...patch});
  assert.equal((await save(0,{content:{...original,baseDigest:'stale'}})).status,400);
  assert.equal((await save(0,{content:{...original,exercises:[{...original.exercises[0],answer:'wrong'}]}})).status,400);
  const first=await save(0,{content:original});
  assert.equal(first.status,200);
  assert.deepEqual(first.body.draft.content,original);
  const metadata=await save(1,{title:'Metadata update'});
  assert.equal(metadata.status,200);
  assert.deepEqual(metadata.body.draft.content,original);
  const changed=JSON.parse(JSON.stringify(original));
  changed.vocabulary[0].meaning='A revised meaning';
  changed.exercises[0].prompt='We ___ learners.';
  const second=await save(2,{content:changed});
  assert.equal(second.status,200);
  const history=(await request(auth,'admin-curriculum-history',editor.cookie,{email:adminEmail,unitId:'A1-U1'})).body.history;
  assert.deepEqual(history.map(item=>item.revision),[3,2,1]);
  assert.deepEqual(history.find(item=>item.revision===1).content,original);
  const restored=await save(3,{title:'Restored proposal',content:history.find(item=>item.revision===1).content});
  assert.equal(restored.status,200);
  assert.equal(restored.body.draft.revision,4);
  assert.deepEqual(restored.body.draft.content,original);
  const review=await request(auth,'admin-curriculum-review',reviewer.cookie,{email:reviewerEmail,unitId:'A1-U1',revision:4,decision:'approved',reason:'Reviewed vocabulary and exercise'});
  assert.equal(review.status,200);
  const bundle=await request(auth,'admin-curriculum-export',reviewer.cookie,{email:reviewerEmail});
  assert.equal(bundle.status,200);
  assert.equal(bundle.body.proposals[0].revision,4);
  assert.deepEqual(bundle.body.proposals[0].content,original);
  assert.deepEqual((await request(auth,'admin-curriculum-base',editor.cookie,{email:adminEmail,unitId:'A1-U1'})).body.base,base);
 }finally{
  if(previousAdmin===undefined)delete process.env.LINGUA_ADMIN_EMAILS;else process.env.LINGUA_ADMIN_EMAILS=previousAdmin;
  if(previousReviewer===undefined)delete process.env.LINGUA_REVIEWER_EMAILS;else process.env.LINGUA_REVIEWER_EMAILS=previousReviewer;
  await db.close();
 }
});
