import test from 'node:test';
import assert from 'node:assert/strict';
import {initialProgress} from '../src/utils/progress.js';
import {readPending,writePending,clearPending,resolveSnapshot,mergeProgressSnapshots,retryDelay,isRetryable} from '../src/utils/sync-journal.js';
import {calculateVerifiedXp} from '../server/xp-ledger.js';
function storage(){const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};}
test('pending journal survives reinitialization and isolates account',()=>{
 const store=storage(),a={email:'a@example.test'},b={email:'b@example.test'},p={...initialProgress,studyMinutes:12};
 assert.equal(writePending(a,3,p,store),true);assert.deepEqual(readPending(a,store).progress,p);assert.equal(readPending(b,store),null);
 assert.deepEqual(resolveSnapshot({progress:initialProgress,revision:3},readPending(a,store)),{progress:p,conflict:false});
 assert.equal(resolveSnapshot({progress:initialProgress,revision:4},readPending(a,store)).conflict,true);
 assert.equal(clearPending(a,initialProgress,store),true);assert.ok(readPending(a,store));
 assert.equal(clearPending(a,p,store),true);assert.equal(readPending(a,store),null);
});
test('unknown revision never becomes a blind overwrite; storage failure is reported',()=>{
 const store=storage(),a={email:'a@example.test'};
 assert.equal(writePending(a,null,initialProgress,store),true);
 assert.equal(resolveSnapshot({progress:initialProgress,revision:0},readPending(a,store)).conflict,true);
 assert.equal(writePending(a,0,initialProgress,{setItem(){throw Error('quota');}}),false);
 assert.equal(writePending(a,0,{...initialProgress,xp:-1},store),false);
});
test('merge keeps server-verified scores and XP, unions words and uses maximum time',()=>{
 const local={...initialProgress,xp:999,unitScores:{'A1-U1':100},completedUnits:['A1-U1'],dailyMinutes:{'2026-12-10':15},studyMinutes:15,learnedWords:['one']};
 const remote={...initialProgress,xp:20,studyMinutes:20,dailyMinutes:{'2026-12-10':10},learnedWords:['two']};
 const merged=mergeProgressSnapshots(local,remote);
 assert.equal(merged.xp,20);assert.deepEqual(merged.unitScores,{});assert.deepEqual(merged.completedUnits,[]);assert.equal(merged.dailyMinutes['2026-12-10'],15);assert.equal(merged.studyMinutes,20);assert.deepEqual(merged.learnedWords,['two','one']);
});
test('retry classification and capped exponential backoff',()=>{assert.equal(retryDelay(0),1000);assert.equal(retryDelay(1),2000);assert.equal(retryDelay(99),30000);assert.ok(isRetryable({status:503}));assert.ok(isRetryable({status:429}));assert.ok(isRetryable(new Error('network')));assert.ok(!isRetryable({status:409}));assert.ok(!isRetryable({status:401}));});
test('verified XP preserves legacy balance and does not re-award previous credits',()=>{
 const old={xp:1000,unitScores:{'A1-U1':80},completedUnits:['A1-U1'],rewardedExercises:{'A1-U2:0':true}};
 assert.equal(calculateVerifiedXp(old,[]),1000);
 assert.equal(calculateVerifiedXp(old,[{unit_id:'A1-U1',score:80}]),1000);
 assert.equal(calculateVerifiedXp(old,[{unit_id:'A1-U1',score:100},{unit_id:'A1-U2',score:100}]),1075);
 assert.equal(calculateVerifiedXp({},[{unit_id:'A1-U1',score:100}]),75);
});

import {trustedClientIp} from '../server/client-ip.js';
test('local network identity does not trust caller-supplied forwarding headers',()=>{
 const prior=process.env.VERCEL;
 try{delete process.env.VERCEL;assert.equal(trustedClientIp({headers:{'x-forwarded-for':'1.2.3.4'},socket:{remoteAddress:'127.0.0.1'}}),'127.0.0.1');assert.equal(trustedClientIp({headers:{'x-forwarded-for':'1.2.3.4'}}),null);}
 finally{if(prior===undefined)delete process.env.VERCEL;else process.env.VERCEL=prior;}
});

 test('a pending snapshot from a different writer is archived before replacing it',()=>{
 const map=new Map(),store={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)},a={email:'a@example.test'};
 const key='lingua-progress-v1:a%40example.test:pending-v2';
 const previous={...initialProgress,studyMinutes:12};
 map.set(key,JSON.stringify({email:a.email,revision:1,progress:previous,writer:'another-tab'}));
 assert.equal(writePending(a,1,{...initialProgress,studyMinutes:20},store),true);
 assert.ok([...map.entries()].some(([k,v])=>k.includes(':recovery:pending:')&&JSON.parse(v).studyMinutes===12));
 });
