// Account-scoped durable offline storage. Never stores passwords, tokens or AI keys.
import {validProgress,validRevision} from './progress-validation.js';
const DB='lingua-offline-v1';
const STORE='records';
const owner=account=>account?.email?.trim().toLowerCase();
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
   if(previous&&previous.updatedAt>snapshot.updatedAt){done(false);return;}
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
function validAttempt(a){return a&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(a.attemptId)&&/^(IT-)?(A1|A2|B1|B2|C1|C2)-U\d+$/.test(a.unitId)&&Array.isArray(a.answers)&&a.answers.length===5&&Array.from(a.answers).every(x=>typeof x==='string'&&x.length<=2000&&x.trim());}
export async function queueLesson(account,attempt){
 const email=owner(account);if(!email||!validAttempt(attempt))throw new Error('Invalid lesson attempt');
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
