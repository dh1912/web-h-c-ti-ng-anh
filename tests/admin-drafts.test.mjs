import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {createAuthHandler} from '../api/auth.js';
import {validateDraft} from '../server/admin-curriculum.js';
const email='admin-fixture@example.test',other='learner-fixture@example.test';
const draft={unitId:'A1-U1',revision:0,title:'Updated title',note:'Review example sentences'};
async function request(handler,action,cookie='',body){
 let result;const headers={};
 const res={statusCode:200,setHeader(k,v){headers[k.toLowerCase()]=v;},status(n){this.statusCode=n;return this;},end(s){result=JSON.parse(s);}};
 await handler({method:body?'POST':'GET',url:'/api/auth?action='+action,headers:{cookie},body:body||{}},res);
 return {status:res.statusCode,body:result,cookie:headers['set-cookie']?.split(';')[0]};
}
test('draft validation preserves IDs and bounds editorial content',()=>{
 assert.deepEqual(validateDraft({...draft,title:' Updated title '}),draft);
 for(const changes of [{unitId:'unknown'},{revision:-1},{revision:1.5},{title:''},{title:'x'.repeat(161)},{note:''},{note:'x'.repeat(2001)},{title:'a\nb'},{note:'a\u0000b'}])assert.equal(validateDraft({...draft,...changes}),null);
});
test('admin draft API requires a verified allowlisted session and preserves revisions',async()=>{
 const db=new PGlite();const previous=process.env.LINGUA_ADMIN_EMAILS;process.env.LINGUA_ADMIN_EMAILS=email;
 const sql=async(parts,...values)=>(await db.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows;
 const auth=createAuthHandler({getSql:()=>sql,configured:()=>true,getClientIp:()=>null});
 try{
  const register=e=>request(auth,'register','',{name:'Fixture',email:e,password:'Fixture-password-2026'});
  const admin=await register(email),learner=await register(other);
  assert.equal(admin.status,200);assert.equal(learner.status,200);
  const read=c=>request(auth,'admin-curriculum',c);
  const save=(c,patch={})=>request(auth,'admin-curriculum-draft',c,{...draft,email,...patch});
  assert.equal((await read('')).status,401);
  assert.equal((await read(admin.cookie)).status,403);
  assert.equal((await save(admin.cookie)).status,403);
  await sql`UPDATE users SET email_verified_at=NOW()`;
  assert.equal((await read(learner.cookie)).status,403);
  assert.equal((await save(learner.cookie)).status,403);
  const initial=await read(admin.cookie);assert.equal(initial.status,200);assert.equal(initial.body.units.length,120);assert.deepEqual(initial.body.drafts,[]);
  assert.equal((await save(admin.cookie,{email:other})).status,409);
  assert.equal((await save(admin.cookie,{unitId:'fake'})).status,400);
  const results=await Promise.all([save(admin.cookie),save(admin.cookie,{title:'Concurrent edit'})]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
  assert.equal((await save(admin.cookie)).status,409);
  const next=await save(admin.cookie,{revision:1,title:'Second revision'});assert.equal(next.status,200);assert.equal(next.body.draft.revision,2);
  const latest=await read(admin.cookie);assert.equal(latest.body.drafts.length,1);assert.equal(latest.body.drafts[0].title,'Second revision');assert.deepEqual(latest.body.units,initial.body.units);
  assert.equal((await sql`SELECT revision FROM curriculum_draft_revisions ORDER BY revision`).length,2);
  delete process.env.LINGUA_ADMIN_EMAILS;
  assert.equal((await read(admin.cookie)).status,403);
 }finally{if(previous===undefined)delete process.env.LINGUA_ADMIN_EMAILS;else process.env.LINGUA_ADMIN_EMAILS=previous;await db.close();}
});
