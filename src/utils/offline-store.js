// Account-scoped durable offline storage. Never stores passwords, tokens or AI keys.
import general from '../data/course.json' with {type:'json'};
import it from '../data/it-course.json' with {type:'json'};
const lessonCounts=new Map([...general.levels,...it.levels].flatMap(l=>l.units.map(u=>[u.id,u.exercises.length])));
import {validProgress,validRevision} from './progress-validation.js';
const DB='lingua-offline-v1';
const STORE='records';
const owner=account=>account==null?'@guest':account.email?.trim().toLowerCase();
let connection;
function openDb(){
 if(!globalThis.indexedDB)return Promise.reject(new Error('IndexedDB unavailable'));
 if(!connection)connection=new Promise((resolve,reject)=>{
  const request=indexedDB.open(DB,1);
  request.onupgradeneeded=()=>{const store=request.result.createObjectStore(STORE,{keyPath:'key'});store.createIndex('owner','owner');};
  request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>{db.close();connection=undefined;};resolve(db);};
  request.onerror=()=>{connection=undefined;reject(request.error);};
  request.onblocked=()=>{connection=undefined;reject(new Error('IndexedDB blocked'));};
 });
 return connection;
}
async function transaction(mode,operation){
 const db=await openDb();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(STORE,mode),store=tx.objectStore(STORE);
  let result;
  tx.oncomplete=()=>resolve(result);
  tx.onabort=()=>reject(tx.error||new Error('Storage transaction aborted'));
  tx.onerror=()=>reject(tx.error||new Error('Storage transaction failed'));
  try{operation(store,value=>{result=value;});}catch(error){tx.abort();reject(error);}
 });
}
const pendingKey=email=>'pending:'+email;
export async function persistSnapshot(account,snapshot){
 const email=owner(account);
 if(!email||snapshot.email!==email||!(snapshot.revision===null||validRevision(snapshot.revision))||!validProgress(snapshot.progress))throw new Error('Invalid snapshot');
 const key=pendingKey(email);
 return transaction('readwrite',(store,done)=>{
  const read=store.get(key);
  read.onsuccess=()=>{
   const previous=read.result;
   if(previous&&previous.updatedAt>snapshot.updatedAt){if(JSON.stringify(previous.progress)!==JSON.stringify(snapshot.progress))store.put({...snapshot,key:"archive:"+email+":"+crypto.randomUUID(),owner:email,kind:"archive"});done(false);return;}
   if(previous&&previous.writer!==snapshot.writer&&JSON.stringify(previous.progress)!==JSON.stringify(snapshot.progress)){
    store.put({...previous,key:'archive:'+email+':'+crypto.randomUUID(),kind:'archive'});
   }
   store.put({...snapshot,key,owner:email,kind:'pending'});done(true);
  };
 });
}
export async function readSnapshot(account){
 const email=owner(account);if(!email)return null;
 return transaction('readonly',(store,done)=>{const req=store.get(pendingKey(email));req.onsuccess=()=>done(req.result||null);});
}
export async function acknowledgeSnapshot(account,expected){
 const email=owner(account);if(!email)return false;
 return transaction('readwrite',(store,done)=>{
  const req=store.get(pendingKey(email));
  req.onsuccess=()=>{const p=req.result;if(p&&JSON.stringify(p.progress)===JSON.stringify(expected)){store.delete(p.key);done(true);}else done(!p);};
 });
}
export async function listOfflineRecords(account){
 const email=owner(account);if(!email)return [];
 return transaction('readonly',(store,done)=>{const req=store.index('owner').getAll(email);req.onsuccess=()=>done(req.result||[]);});
}
function validAttempt(a){return a&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(a.attemptId)&&/^(IT-)?(A1|A2|B1|B2|C1|C2)-U\d+$/.test(a.unitId)&&Array.isArray(a.answers)&&a.answers.length===lessonCounts.get(a.unitId)&&Array.from(a.answers).every(x=>typeof x==='string'&&x.length<=2000&&x.trim());}
export async function queueLesson(account,attempt){
 const email=owner(account);if(!account?.email||!email||!validAttempt(attempt))throw new Error('Invalid lesson attempt');
 const key='lesson:'+email+':'+attempt.attemptId;
 return transaction('readwrite',(store,done)=>{
  const read=store.get(key);
  read.onsuccess=()=>{if(read.result){done(read.result);return;}const item={...attempt,key,owner:email,kind:'lesson',createdAt:Date.now()};store.add(item);done(item);};
 });
}
export async function listQueuedLessons(account){return (await listOfflineRecords(account)).filter(r=>r.kind==='lesson').sort((a,b)=>a.createdAt-b.createdAt);}
export async function acknowledgeLesson(account,attemptId){
 const email=owner(account);if(!email)return;
 return transaction('readwrite',(store,done)=>{store.delete('lesson:'+email+':'+attemptId);done(true);});
}

export async function queueActivity(account,activity){
 const email=owner(account);
 const validId=typeof activity?.eventId==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(activity.eventId);
 const payload=activity?.payload;
 const valid=activity?.action==='placement-grade'?Array.isArray(payload?.answers)&&payload.answers.length===20&&Array.from(payload.answers).every(a=>a&&Number.isInteger(a.id)&&a.id>=0&&Number.isInteger(a.choice)&&a.choice>=0):activity?.action==='review-recall'&&typeof payload?.word==='string'&&payload.word.length>0&&payload.word.length<=200&&typeof payload.answer==='string'&&payload.answer.length>0&&payload.answer.length<=200;
 if(!account?.email||!email||!validId||!valid)throw new Error('Hoạt động không hợp lệ.');
 const key='activity:'+email+':'+activity.eventId;
 return transaction('readwrite',(store,done)=>{
  const read=store.get(key);
  read.onsuccess=()=>{
   if(read.result){done(read.result);return;}
   const item={key,owner:email,kind:'activity',eventId:activity.eventId,action:activity.action,payload,createdAt:Date.now()};
   store.add(item);done(item);
  };
 });
}
export async function listQueuedActivities(account){
 return (await listOfflineRecords(account)).filter(r=>r.kind==='activity').sort((a,b)=>a.createdAt-b.createdAt);
}
export async function acknowledgeActivity(account,eventId){
 const email=owner(account);if(!email)return false;
 return transaction('readwrite',(store,done)=>{store.delete('activity:'+email+':'+eventId);done(true);});
}

const currentKey=email=>'current:'+email;
export async function migrateLegacyProgress(account,storage){
 const email=owner(account);if(!email)return;
 const marker='legacy-import:'+email;
 const imported=await transaction('readonly',(store,done)=>{const req=store.get(marker);req.onsuccess=()=>done(Boolean(req.result));});
 if(imported)return;
 const key='lingua-progress-v1:'+(account?.email?encodeURIComponent(email):'guest');
 let candidates=[];
 try{
  const source=storage??globalThis.localStorage;
  if(!source)return;
  for(let i=0;i<source.length;i++){
   const k=source.key(i);
   if(k!==key&&k!==key+':pending-v2'&&!k?.startsWith(key+':recovery:')&&!(email==='@guest'&&k==='lingua-progress-v1'))continue;
   const raw=source.getItem(k);
   let parsed;try{parsed=JSON.parse(raw);}catch{/* preserve malformed original */}
   candidates.push({k,raw,parsed});
  }
 }catch{return;}
 return transaction('readwrite',(store,done)=>{
  const request=store.index('owner').getAll(email);
  request.onsuccess=()=>{
   const records=request.result;
   if(records.some(r=>r.key===marker)){done(true);return;}
   const current=records.find(r=>r.key===currentKey(email));
   const pending=records.find(r=>r.key===pendingKey(email));
   for(const c of candidates){
    const progress=c.k===key+':pending-v2'?c.parsed?.progress:c.parsed;
    const archive={key:'legacy:'+email+':'+c.k,owner:email,kind:'archive',raw:c.raw,...(progress&&typeof progress==='object'?{progress}:{})};
    store.put(archive);
    if(c.k===key&&!current&&progress&&typeof progress==='object'&&!Array.isArray(progress))store.put({key:currentKey(email),owner:email,kind:'current',progress,updatedAt:0,writer:'legacy'});
    if(c.k===key+':pending-v2'&&!pending&&c.parsed?.email===email&&validProgress(progress)&&(c.parsed.revision===null||validRevision(c.parsed.revision)))store.put({...c.parsed,key:pendingKey(email),owner:email,kind:'pending'});
   }
   store.put({key:marker,owner:email,kind:'marker'});done(true);
  };
 });
}
export async function readCurrentProgress(account){
 await migrateLegacyProgress(account);
 const email=owner(account);if(!email)return null;
 return transaction('readonly',(store,done)=>{const req=store.get(currentKey(email));req.onsuccess=()=>done(req.result?.progress??null);});
}
export async function persistCurrentProgress(account,progress,{pending=false,revision=null,writer='app',archive=false}={}){
 const email=owner(account);if(!email||!validProgress(progress)||!(revision===null||validRevision(revision)))throw new Error('Tiến độ không hợp lệ.');
 await migrateLegacyProgress(account);
 const now=Date.now(),snapshot={email,progress,revision,writer,updatedAt:now};
 return transaction('readwrite',(store,done)=>{
  const req=store.get(currentKey(email));
  req.onsuccess=()=>{
   const previous=req.result;
   if(previous&&JSON.stringify(previous.progress)!==JSON.stringify(progress)&&(archive||previous.writer!==writer)){
    store.put({...previous,key:'archive:'+email+':'+crypto.randomUUID(),kind:'archive'});
   }
   store.put({...snapshot,key:currentKey(email),owner:email,kind:'current'});
   if(!pending){done(true);return;}
   const read=store.get(pendingKey(email));
   read.onsuccess=()=>{
    const old=read.result;
    if(old&&old.writer!==writer&&JSON.stringify(old.progress)!==JSON.stringify(progress))store.put({...old,key:'archive:'+email+':'+crypto.randomUUID(),kind:'archive'});
    store.put({...snapshot,key:pendingKey(email),owner:email,kind:'pending'});done(true);
   };
  };
 });
}
const PREFERENCE_KEY='preferences:device';
const validPreference=(key,value)=>key==='theme'?['light','dark',null].includes(value):key==='textScale'?['normal','large','larger'].includes(value):key==='installRecorded'?typeof value==='boolean':false;
export async function readDevicePreferences(storage){
 const record=await transaction('readonly',(store,done)=>{const req=store.get(PREFERENCE_KEY);req.onsuccess=()=>done(req.result);});
 if(record)return record.value;
 let legacy={};
 try{const ls=storage??globalThis.localStorage;const theme=ls.getItem('lingua-theme'),scale=ls.getItem('lingua-text-scale');if(validPreference('theme',theme))legacy.theme=theme;if(validPreference('textScale',scale))legacy.textScale=scale;legacy.installRecorded=ls.getItem('lingua-install-recorded')==='true';}catch{/* legacy inaccessible */}
 return transaction('readwrite',(store,done)=>{const read=store.get(PREFERENCE_KEY);read.onsuccess=()=>{if(read.result){done(read.result.value);return;}store.put({key:PREFERENCE_KEY,owner:'@device',kind:'preferences',value:legacy});done(legacy);};});
}
export async function writeDevicePreference(key,value){
 if(!validPreference(key,value))throw Error('Invalid device preference');
 await readDevicePreferences();
 return transaction('readwrite',(store,done)=>{const read=store.get(PREFERENCE_KEY);read.onsuccess=()=>{store.put({...read.result,value:{...read.result.value,[key]:value}});done(true);};});
}
