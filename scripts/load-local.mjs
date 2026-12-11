// Local-only load acceptance: isolated PGlite, synthetic test accounts, no external DB.
import {PGlite} from '@electric-sql/pglite';
import {createAuthHandler} from '../api/auth.js';
import {createHealthHandler} from '../api/health.js';
import {initialProgress} from '../src/utils/progress.js';
import {randomUUID} from 'node:crypto';
import {once} from 'node:events';
import {performance} from 'node:perf_hooks';
import assert from 'node:assert/strict';
process.env.NODE_ENV='test';
const {createLocalServer}=await import('../api/server.mjs');
const db=new PGlite(),sql=async(parts,...values)=>(await db.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows;
const auth=createAuthHandler({configured:()=>true,getSql:()=>sql,getClientIp:()=>null});
const health=createHealthHandler({configured:()=>true,getSql:()=>sql});
const server=createLocalServer({auth,health});
server.listen(0,'127.0.0.1');await once(server,'listening');
const base='http://127.0.0.1:'+server.address().port;
const count=50;
const users=[];
const timings=[],failures=[];
async function request(path,options={}){
 const start=performance.now();
 const response=await fetch(base+path,options);
 const body=await response.json();
 return {status:response.status,body,headers:response.headers,ms:performance.now()-start};
}
try{
 for(let i=0;i<count;i++){
  const email='load-'+randomUUID()+'@example.test';
  const created=await request('/api/auth?action=register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Load Fixture',email,password:'Fixture-only-'+randomUUID()})});
  assert.equal(created.status,200);
  const cookie=created.headers.get('set-cookie').split(';')[0];
  users.push({email,cookie});
 }
 console.log('Prepared '+users.length+' isolated users');
 await Promise.all(users.map(async({email,cookie})=>{
  try{
   const headers={cookie,'Content-Type':'application/json'};
   const read=await request('/api/progress?action=progress',{headers});
   timings.push(read.ms);assert.equal(read.status,200);assert.equal(read.body.email,email);
   const saved=await request('/api/progress?action=progress',{method:'PUT',headers,body:JSON.stringify({email,revision:read.body.revision,progress:{...initialProgress,dailyGoal:30}})});
   timings.push(saved.ms);assert.equal(saved.status,200);
   const confirmed=await request('/api/progress?action=progress',{headers});
   timings.push(confirmed.ms);assert.equal(confirmed.body.progress.dailyGoal,30);
  }catch(error){failures.push(error.name);}
 }));
 timings.sort((a,b)=>a-b);
 const p95=timings[Math.ceil(timings.length*.95)-1];
 console.log(JSON.stringify({scope:'local PGlite HTTP only',virtualUsers:count,requests:timings.length,failedWorkflows:failures.length,p95Ms:Math.round(p95),maxMs:Math.round(timings.at(-1))}));
 assert.equal(failures.length,0);
}finally{await new Promise(resolve=>server.close(resolve));await db.close();}
