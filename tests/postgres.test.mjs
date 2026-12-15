import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { createAuthHandler } from '../api/auth.js';
import { createTutorHandler } from '../api/tutor.js';
import { initialProgress } from '../src/utils/progress.js';

function makeSql(db) {
  return async (strings, ...values) => {
    const query = strings.reduce((text, part, index) => text + (index ? '$' + index : '') + part, '');
    return (await db.query(query, values)).rows;
  };
}
async function request(handler, { method='GET', action='', cookie='', body={}, headers: requestHeaders={} }={}) {
  const headers={};
  let result;
  const response={statusCode:200,setHeader(k,v){headers[k.toLowerCase()]=v;},status(n){this.statusCode=n;return this;},end(s){result=JSON.parse(s);},json(data){result=data;}};
  await handler({method,url:'/api/auth?action='+action,headers:{cookie,...requestHeaders},body},response);
  return {status:response.statusCode, body:result, headers, cookie:headers['set-cookie']?.split(';')[0]};
}
const password='Test-only-password-2026';
const a='alice@example.test', b='bob@example.test';
test('PostgreSQL integration in isolated PGlite database',async t=>{
  const db=new PGlite();
  try {
    const sql=makeSql(db);
    const auth=createAuthHandler({getSql:()=>sql,configured:()=>true});
    let alice,bob;
    await t.test('register, session cookie, hashed credentials and unique email',async()=>{
      alice=await request(auth,{method:'POST',action:'register',body:{name:'Alice',email:a,password}});
      bob=await request(auth,{method:'POST',action:'register',body:{name:'Bob',email:b,password}});
      assert.equal(alice.status,200);assert.equal(bob.status,200);
      assert.match(alice.headers['set-cookie'],/HttpOnly;.*SameSite=Lax/);
      const users=await sql`SELECT email,password_hash FROM users`;
      assert.equal(users.length,2);assert.ok(users.every(u=>u.password_hash!==password&&u.password_hash.startsWith('$2')));
      const sessions=await sql`SELECT token_hash FROM sessions`;
      assert.equal(sessions.length,2);assert.ok(sessions.every(s=>s.token_hash.length===64&&!alice.cookie.includes(s.token_hash)));
      assert.equal((await request(auth,{method:'POST',action:'register',body:{name:'Alice',email:a,password}})).status,409);
      assert.equal((await request(auth,{action:'session',cookie:alice.cookie})).body.user.email,a);
    });
    await t.test('progress validation, ownership and compare-and-swap revision',async()=>{
      const get=cookie=>request(auth,{action:'progress',cookie});
      const put=(cookie,email,revision,progress)=>request(auth,{method:'PUT',action:'progress',cookie,body:{email,revision,progress}});
      assert.equal((await get(alice.cookie)).body.revision,0);
      assert.equal((await put(alice.cookie,a,0,{...initialProgress,xp:-1})).status,400);
      assert.equal((await put(alice.cookie,b,0,initialProgress)).status,409);
      const first=await put(alice.cookie,a,0,{...initialProgress,xp:20});
      assert.equal(first.status,200);assert.equal(first.body.revision,1);assert.equal(first.body.xp,0);
      assert.equal((await get(bob.cookie)).body.progress,null);
      const concurrent=await Promise.all([put(alice.cookie,a,1,{...initialProgress,xp:30}),put(alice.cookie,a,1,{...initialProgress,xp:40})]);
      assert.deepEqual(concurrent.map(r=>r.status).sort(),[200,409]);
      assert.equal((await get(alice.cookie)).body.revision,2);
      assert.equal((await put(alice.cookie,a,1,initialProgress)).status,409);
      assert.equal((await get(bob.cookie)).body.revision,0);
      assert.equal((await get('')).status,401);
      // Full-size formative history, with no unverified unit scores or XP claims.
      const {scheduleReview}=await import('../src/utils/fsrs-review.js');
      const {vocabularyBank}=await import('../src/utils/vocabulary-practice.js');
      const courses=['course.json','it-course.json'].flatMap(name=>JSON.parse(readFileSync(new URL('../src/data/'+name,import.meta.url),'utf8')).levels);
      const units=courses.flatMap(l=>l.units),words=[...new Set(units.flatMap(u=>u.vocabulary.map(w=>w[0])))],at='2026-12-12T00:00:00.000Z';
      const review=scheduleReview({},3,new Date(at)),entry={correct:true,at,mistakes:0};
      const full={...initialProgress,learnedWords:words,reviews:Object.fromEntries(words.map(w=>[w,review])),practiceResults:Object.fromEntries(units.flatMap(u=>u.exercises.map((_,i)=>[u.id+':'+i,entry]))),vocabularyPractice:Object.fromEntries(courses.flatMap(l=>vocabularyBank(l).map(q=>[q.id,entry])))};
      assert.ok(Buffer.byteLength(JSON.stringify(full),'utf8')>1_000_000);
      const saved=await put(alice.cookie,a,2,full);assert.equal(saved.status,200);assert.equal(saved.body.revision,3);
      const read=await get(alice.cookie);assert.deepEqual(read.body.progress.reviews,full.reviews);assert.deepEqual(read.body.progress.vocabularyPractice,full.vocabularyPractice);
      // Return fixture to its original empty learning state for subsequent tests.
      assert.equal((await put(alice.cookie,a,3,initialProgress)).status,200);

    });
    await t.test('wrong password, login limit, expired session and logout',async()=>{
      for(let i=0;i<10;i++){const r=await request(auth,{method:'POST',action:'login',body:{email:'unknown@example.test',password}});assert.equal(r.status,401);}
      assert.equal((await request(auth,{method:'POST',action:'login',body:{email:'unknown@example.test',password}})).status,429);
      const login=await request(auth,{method:'POST',action:'login',body:{email:a,password}});assert.equal(login.status,200);
      assert.equal((await request(auth,{method:'POST',action:'logout',cookie:login.cookie})).status,200);
      assert.equal((await request(auth,{action:'session',cookie:login.cookie})).status,401);
      await sql`UPDATE sessions SET expires_at=NOW()-INTERVAL '1 day' WHERE user_id=(SELECT id FROM users WHERE email=${b})`;
      assert.equal((await request(auth,{action:'session',cookie:bob.cookie})).status,401);
    });
    await t.test('AI authorization and quota with stub provider, no external calls',async()=>{
      process.env.OPENAI_API_KEY='test-only-key';
      delete process.env.GEMINI_API_KEY;
      let calls=0;
      const tutor=createTutorHandler({getSql:()=>sql,configured:()=>true,providerFetch:async()=>{calls++;return {ok:true,json:async()=>({choices:[{message:{content:'Test reply'}}]})}}});
      const body={messages:[{role:'user',content:'Hello'}],level:'A1'};
      assert.equal((await request(tutor,{method:'POST',body})).status,401);
      for(let i=0;i<10;i++) assert.equal((await request(tutor,{method:'POST',cookie:alice.cookie,body})).status,200);
      assert.equal((await request(tutor,{method:'POST',cookie:alice.cookie,body})).status,429);
      assert.equal(calls,10);
      await sql`UPDATE tutor_quota SET window_start=NOW()-INTERVAL '2 minutes'`;
      process.env.TUTOR_DAILY_USER_LIMIT='10';
      assert.equal((await request(tutor,{method:'POST',cookie:alice.cookie,body})).status,429);
      assert.equal(calls,10);
      delete process.env.TUTOR_DAILY_USER_LIMIT;
      delete process.env.OPENAI_API_KEY;
    });
    await t.test('server grading, locked units, idempotency and forged scores',async()=>{
      const course=JSON.parse(readFileSync(new URL('../src/data/course.json',import.meta.url),'utf8'));
      const [u1,u2]=course.levels[0].units;
      const grade=(unit,answers,attemptId=randomUUID())=>request(auth,{method:'POST',action:'lesson-grade',cookie:alice.cookie,body:{email:a,unitId:unit.id,answers,attemptId}});
      assert.equal((await grade(u2,u2.exercises.map(e=>e.answer))).status,403);
      assert.equal((await grade(u1,['wrong'])).status,400);
      const id=randomUUID(), answers=u1.exercises.map(e=>e.answer); answers[0]='not correct';
      const first=await grade(u1,answers,id);
      assert.equal(first.status,200);assert.equal(first.body.score,80);assert.equal(first.body.xp,65);
      const repeat=await grade(u1,u1.exercises.map(e=>e.answer),id);
      assert.equal(repeat.body.score,80);assert.equal(repeat.body.xp,65);
      assert.equal((await grade(u2,u2.exercises.map(e=>e.answer),id)).status,409);
      const current=await request(auth,{action:'progress',cookie:alice.cookie});
      assert.equal(current.body.progress.unitScores[u1.id],80);
      assert.ok(current.body.progress.completedUnits.includes(u1.id));
      const forged={...current.body.progress,unitScores:{...current.body.progress.unitScores,[u2.id]:100}};
      assert.equal((await request(auth,{method:'PUT',action:'progress',cookie:alice.cookie,body:{email:a,revision:current.body.revision,progress:forged}})).status,400);
      assert.equal((await grade(u2,u2.exercises.map(e=>e.answer))).status,200);
      assert.equal((await sql`SELECT COUNT(*)::int AS n FROM lesson_attempts WHERE user_id=(SELECT id FROM users WHERE email=${a})`)[0].n,2);
    });
    await t.test('XP tampering is ignored, repeat grades are not rewarded and legacy migration retains balances',async()=>{
      const current=await request(auth,{action:'progress',cookie:alice.cookie});
      assert.equal(current.body.progress.xp,140);
      const forged=await request(auth,{method:'PUT',action:'progress',cookie:alice.cookie,body:{email:a,revision:current.body.revision,progress:{...current.body.progress,xp:999999}}});
      assert.equal(forged.status,200);assert.equal(forged.body.xp,140);
      assert.equal((await request(auth,{action:'progress',cookie:alice.cookie})).body.progress.xp,140);
      const course=JSON.parse(readFileSync(new URL('../src/data/course.json',import.meta.url),'utf8'));
      const unit=course.levels[0].units[1];
      const replay=await request(auth,{method:'POST',action:'lesson-grade',cookie:alice.cookie,body:{email:a,unitId:unit.id,answers:unit.exercises.map(e=>e.answer),attemptId:randomUUID()}});
      assert.equal(replay.status,200);assert.equal(replay.body.xp,140);
    });
    await t.test('verified placement and recall awards are bounded, idempotent and account-scoped',async()=>{
      const {questionBank}=await import('../src/data/placement-bank.js');
      const ids=['A1','A2','B1','B2','C1','C2'].flatMap(level=>questionBank.map((q,id)=>({q,id})).filter(x=>x.q.level===level).slice(0,3).map(x=>x.id));
      for(let i=0;ids.length<20;i++)if(!ids.includes(i))ids.push(i);
      const answers=ids.map(id=>({id,choice:questionBank[id].answer}));
      const post=(action,body)=>request(auth,{method:'POST',action,cookie:alice.cookie,body:{email:a,...body}});
      assert.equal((await post('placement-grade',{answers:answers.slice(0,19)})).status,400);
      assert.equal((await post('placement-grade',{answers:Array(20).fill(answers[0])})).status,400);
      const first=await post('placement-grade',{answers});assert.equal(first.status,200);assert.equal(first.body.level,'C2');assert.equal(first.body.score,20);assert.equal(first.body.xp,160);
      assert.equal((await post('placement-grade',{answers})).body.xp,160);
      const course=JSON.parse(readFileSync(new URL('../src/data/course.json',import.meta.url),'utf8'));
      const word=course.levels[0].units[0].vocabulary[0][0];
      const wrong=await post('review-recall',{word,answer:'incorrect'});assert.equal(wrong.body.correct,false);assert.equal(wrong.body.xp,160);
      const good=await post('review-recall',{word,answer:word});assert.equal(good.body.correct,true);assert.equal(good.body.xp,165);
      assert.equal((await post('review-recall',{word,answer:word})).body.xp,165);
      assert.equal((await post('review-recall',{word:'not-in-catalog',answer:'not-in-catalog'})).status,403);
      assert.equal((await request(auth,{action:'progress',cookie:alice.cookie})).body.progress.xp,165);
      assert.equal((await request(auth,{method:'POST',action:'placement-grade',cookie:alice.cookie,body:{email:b,answers}})).status,409);
    });
    await t.test('password change, one-time recovery and session revocation preserve progress',async()=>{
      const second=await request(auth,{method:'POST',action:'login',body:{email:a,password}});
      assert.equal(second.status,200);
      const before=(await request(auth,{action:'progress',cookie:alice.cookie})).body.progress;
      const change=await request(auth,{method:'POST',action:'password-change',cookie:alice.cookie,body:{email:a,currentPassword:password,newPassword:'New-password-2026'}});
      assert.equal(change.status,200);
      assert.equal((await request(auth,{action:'session',cookie:second.cookie})).status,401);
      assert.equal((await request(auth,{action:'session',cookie:alice.cookie})).status,200);
      assert.equal((await request(auth,{method:'POST',action:'login',body:{email:a,password}})).status,401);
      const recovery=await request(auth,{method:'POST',action:'recovery-code',cookie:alice.cookie,body:{email:a,currentPassword:'New-password-2026'}});
      assert.equal(recovery.status,200);assert.match(recovery.body.code,/^[A-Za-z0-9_-]{43}$/);
      const stored=(await sql`SELECT recovery_code_hash FROM users WHERE email=${a}`)[0].recovery_code_hash;
      assert.notEqual(stored,recovery.body.code);assert.equal(stored.length,64);
      const reset=body=>request(auth,{method:'POST',action:'recover',body:{email:a,code:body,newPassword:'Recovered-password-2026'}});
      assert.equal((await reset('A'.repeat(43))).status,400);
      assert.equal((await reset(recovery.body.code)).status,200);
      assert.equal((await reset(recovery.body.code)).status,400);
      assert.equal((await request(auth,{action:'session',cookie:alice.cookie})).status,401);
      alice=await request(auth,{method:'POST',action:'login',body:{email:a,password:'Recovered-password-2026'}});
      assert.equal(alice.status,200);
      assert.deepEqual((await request(auth,{action:'progress',cookie:alice.cookie})).body.progress,before);
    });
    await t.test('browser origin guard rejects foreign POST',async()=>{
      const r=await request(auth,{method:'POST',action:'logout',cookie:alice.cookie,headers:{host:'lingua.example.test',origin:'https://other.example.test','content-type':'application/json'}});
      assert.equal(r.status,403);
      assert.equal((await request(auth,{action:'session',cookie:alice.cookie})).status,200);
    });
    await t.test('readiness checks the migrated database and network rate limit cannot be bypassed by changing email',async()=>{
      const {createHealthHandler}=await import('../api/health.js');
      const health=createHealthHandler({configured:()=>true,getSql:()=>sql});
      const ready=await request(health);
      assert.equal(ready.status,200);assert.equal(ready.body.database,'ready');
      assert.equal((await request(createHealthHandler({configured:()=>false}))).status,503);
      const networkAuth=createAuthHandler({configured:()=>true,getSql:()=>sql,getClientIp:()=> '127.0.0.2'});
      for(let i=0;i<60;i++){
        const r=await request(networkAuth,{method:'POST',action:'login',body:{email:'invalid-'+i}});
        assert.equal(r.status,400);
      }
      assert.equal((await request(networkAuth,{method:'POST',action:'login',body:{email:'another-invalid'}})).status,429);
    });
    await t.test('HTTP adapter returns consistent authenticated progress and readiness',async()=>{
      const {createHealthHandler}=await import('../api/health.js');
      const {createLocalServer}=await import('../api/server.mjs');
      const {once}=await import('node:events');
      const server=createLocalServer({auth,health:createHealthHandler({configured:()=>true,getSql:()=>sql})});
      server.listen(0,'127.0.0.1');
      await once(server,'listening');
      try{
        const base='http://127.0.0.1:'+server.address().port;
        assert.equal((await fetch(base+'/api/health')).status,200);
        assert.equal((await fetch(base+'/api/progress')).status,401);
        const response=await fetch(base+'/api/progress',{headers:{cookie:alice.cookie}});
        assert.equal(response.status,200);
        assert.equal(response.headers.get('cache-control'),'no-store');
        const data=await response.json();
        assert.equal(data.email,a);assert.equal(data.progress.xp,165);
        const oversized=await fetch(base+'/api/tutor',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({text:'á'.repeat(55000)})});
        assert.equal(oversized.status,413);
      }finally{await new Promise(resolve=>server.close(resolve));}
    });
    await t.test('placement-only account gets verified XP and history, new study events are retained',async()=>{
      const email='placement-only@example.test';
      const account=await request(auth,{method:'POST',action:'register',body:{email,password,name:'Placement QA'}});
      assert.equal(account.status,200);
      const {questionBank}=await import('../src/data/placement-bank.js');
      const ids=['A1','A2','B1','B2','C1','C2'].flatMap(level=>questionBank.map((q,id)=>({q,id})).filter(x=>x.q.level===level).slice(0,3).map(x=>x.id));
      for(let i=0;ids.length<20;i++)if(!ids.includes(i))ids.push(i);
      const answers=ids.map(id=>({id,choice:questionBank[id].answer})),eventId=randomUUID();
      const post=()=>request(auth,{method:'POST',action:'placement-grade',cookie:account.cookie,body:{email,eventId,answers}});
      assert.equal((await post()).body.xp,20);assert.equal((await post()).body.xp,20);
      const current=await request(auth,{action:'progress',cookie:account.cookie});
      assert.equal(current.body.progress.xp,20);assert.equal(current.body.progress.placementLevel,'C2');assert.equal(current.body.revision,0);
      const id=randomUUID()+':2026-12-11';
      const progress={...current.body.progress,studyMinutes:30,dailyMinutes:{'2026-12-11':30},studyEvents:{[id]:{day:'2026-12-11',seconds:1800}},xp:99999};
      const put=await request(auth,{method:'PUT',action:'progress',cookie:account.cookie,body:{email,progress,revision:0}});
      assert.equal(put.status,200);assert.equal(put.body.progress.xp,20);
      assert.equal((await sql`SELECT count(*)::int AS n FROM placement_attempts WHERE user_id=(SELECT id FROM users WHERE email=${email})`)[0].n,1);
      assert.equal((await sql`SELECT seconds FROM study_sessions WHERE user_id=(SELECT id FROM users WHERE email=${email})`)[0].seconds,1800);
      assert.ok((await sql`SELECT count(*)::int AS n FROM exercise_attempts WHERE user_id=(SELECT id FROM users WHERE email=${a})`)[0].n>=10);
      assert.ok((await sql`SELECT count(*)::int AS n FROM vocabulary_reviews WHERE user_id=(SELECT id FROM users WHERE email=${a})`)[0].n>=2);
    });
    await t.test('authenticated session list and assessment privacy',async()=>{
      const devices=await request(auth,{action:'devices',cookie:alice.cookie});
      assert.equal(devices.status,200);assert.ok(devices.body.devices.some(d=>d.current));
      assert.ok(devices.body.devices.every(d=>!Object.hasOwn(d,'token_hash')));
      const emailState=await request(auth,{action:'email-status',cookie:alice.cookie});
      assert.equal(emailState.status,200);assert.equal(emailState.body.verified,false);
      const post=(action,body)=>request(auth,{method:'POST',action,cookie:alice.cookie,body:{email:a,...body}});
      const start=await post('exam-start',{});assert.equal(start.status,200);assert.equal(start.body.questions.length,12);
      assert.ok(start.body.questions.every(q=>!Object.hasOwn(q,'answer')&&!Object.hasOwn(q,'level')));
      const id=start.body.examId;
      assert.equal((await post('exam-submit',{examId:id,answers:[]})).status,400);
      const result=await post('exam-submit',{examId:id,answers:Array(12).fill(0)});
      assert.equal(result.status,200);assert.ok(result.body.score>=0&&result.body.score<=100);
      assert.equal((await post('exam-submit',{examId:id,answers:Array(12).fill(1)})).body.score,result.body.score);
    });
    await t.test('additive migrations preserve existing records and are idempotent',async()=>{
      const before=await sql`SELECT progress,revision FROM learning_progress`;
      const userCount=(await sql`SELECT COUNT(*)::int AS n FROM users`)[0].n;
      for(let i=0;i<2;i++) for(const file of ['000_base.sql','001_progress_revision_and_limits.sql','002_lesson_attempts.sql','003_recovery.sql','004_tutor_daily.sql','005_verified_xp.sql','006_learning_awards.sql','007_learning_history.sql','008_account_security.sql','009_exam_sessions.sql','010_curriculum_drafts.sql','011_curriculum_reviews.sql','012_curriculum_content.sql']) await db.exec(readFileSync(new URL('../database/migrations/'+file,import.meta.url),'utf8'));
      assert.deepEqual(await sql`SELECT progress,revision FROM learning_progress`,before);
      assert.equal((await sql`SELECT COUNT(*)::int AS n FROM users`)[0].n,userCount);
    });
  } finally {await db.close();}
});

test('upgrade seeds legacy XP balance without changing old progress rows',async()=>{
 const db=new PGlite();
 try{
  for(const file of ['000_base.sql','001_progress_revision_and_limits.sql','002_lesson_attempts.sql','003_recovery.sql','004_tutor_daily.sql'])await db.exec(readFileSync(new URL('../database/migrations/'+file,import.meta.url),'utf8'));
  const sql=makeSql(db);
  const [u]=await sql`INSERT INTO users(name,email,password_hash) VALUES ('Legacy','legacy@example.test','test-placeholder') RETURNING id`;
  const old={...initialProgress,xp:876,unitScores:{'A1-U1':80},completedUnits:['A1-U1']};
  await sql`INSERT INTO learning_progress(user_id,progress,revision) VALUES (${u.id},${JSON.stringify(old)}::jsonb,7)`;
  await db.exec(readFileSync(new URL('../database/migrations/005_verified_xp.sql',import.meta.url),'utf8'));
  await db.exec(readFileSync(new URL('../database/migrations/006_learning_awards.sql',import.meta.url),'utf8'));
  const {readVerifiedXp}=await import('../server/xp-ledger.js');
  assert.equal(await readVerifiedXp(sql,u.id),876);
  assert.deepEqual((await sql`SELECT progress,revision FROM learning_progress WHERE user_id=${u.id}`)[0].progress,old);
  await db.exec(readFileSync(new URL('../database/migrations/005_verified_xp.sql',import.meta.url),'utf8'));
  assert.equal(await readVerifiedXp(sql,u.id),876);
 }finally{await db.close();}
});
