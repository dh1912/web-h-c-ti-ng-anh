import {initialProgress,progressKey} from './progress.js';
import {validProgress,validRevision} from './progress-validation.js';
import {persistSnapshot,readSnapshot,acknowledgeSnapshot} from './offline-store.js';
const keyFor=account=>progressKey(account)+':pending-v2';
const writerId=globalThis.crypto?.randomUUID?.()||Math.random().toString(36).slice(2);
const valid=(p,account)=>p&&p.email===account.email&&(p.revision===null||validRevision(p.revision))&&validProgress(p.progress);
let mirror=Promise.resolve();
function schedule(work){const next=mirror.then(work);mirror=next.catch(()=>{});return next;}
export function readPending(account,storage=globalThis.localStorage){
 try{const p=JSON.parse(storage.getItem(keyFor(account))||'null');return valid(p,account)?p:null;}catch{return null;}
}
export async function readDurablePending(account){
 const local=readPending(account);
 try{
  await mirror;
  const durable=await readSnapshot(account);
  if(!valid(durable,account))return local;
  if(!local)return durable;
  if(JSON.stringify(local.progress)!==JSON.stringify(durable.progress)){
   // Never silently discard divergent snapshots, even if the server revision matches.
   const newer=(durable.updatedAt||0)>(local.updatedAt||0)?durable:local;
   const older=newer===durable?local:durable;
   const key=progressKey(account)+':recovery:divergent:'+Date.now();
   try{localStorage.setItem(key,JSON.stringify(older.progress));}catch{return {...newer,revision:null};}
   return {...newer,revision:null};
  }
  return (durable.updatedAt||0)>(local.updatedAt||0)?durable:local;
 }catch{return local;}
}
export function writePending(account,revision,progress,storage=globalThis.localStorage){
 try{
  if((revision!==null&&!validRevision(revision))||!validProgress(progress))return false;
  const key=keyFor(account),previous=readPending(account,storage);
  if(previous&&previous.writer!==writerId&&JSON.stringify(previous.progress)!==JSON.stringify(progress)){
   const archive=progressKey(account)+':recovery:pending:'+Date.now()+':'+writerId;
   const snapshot=JSON.stringify(previous.progress);storage.setItem(archive,snapshot);if(storage.getItem(archive)!==snapshot)return false;
  }
  const record={email:account.email,revision,progress,writer:writerId,updatedAt:Date.now()};
  if(storage===globalThis.localStorage)schedule(()=>persistSnapshot(account,record)).catch(()=>{});
  const value=JSON.stringify(record);storage.setItem(key,value);
  return storage.getItem(key)===value;
 }catch{return false;}
}
export function clearPending(account,expected,storage=globalThis.localStorage){
 try{
  const p=readPending(account,storage);
  if(p&&JSON.stringify(p.progress)===JSON.stringify(expected))storage.removeItem(keyFor(account));
  if(storage===globalThis.localStorage)schedule(()=>acknowledgeSnapshot(account,expected)).catch(()=>{});
  return !readPending(account,storage)||JSON.stringify(readPending(account,storage).progress)!==JSON.stringify(expected);
 }catch{return false;}
}
export function retryDelay(attempt){return Math.min(30000,1000*2**Math.min(attempt,5));}
export function isRetryable(error){return !error?.status||error.status===408||error.status===429||error.status>=500;}
export function resolveSnapshot(remote,pending){
 const server=remote.progress||{...initialProgress};
 if(!pending)return {progress:server,conflict:false};
 if(pending.revision===remote.revision)return {progress:{...pending.progress,xp:server.xp,unitScores:server.unitScores,completedUnits:server.completedUnits},conflict:false};
 return {progress:pending.progress,conflict:true};
}
export function mergeProgressSnapshots(local,remote){
 const server=remote||{...initialProgress};
 const dailyMinutes={...server.dailyMinutes};
 for(const [day,minutes] of Object.entries(local.dailyMinutes||{}))dailyMinutes[day]=Math.max(minutes,dailyMinutes[day]||0);
 const reviews={...server.reviews};
 for(const [word,review] of Object.entries(local.reviews||{}))if(!reviews[word]||review.lastReviewed>reviews[word].lastReviewed)reviews[word]=review;
 return {...server,dailyMinutes,reviews,studyMinutes:Math.max(server.studyMinutes,local.studyMinutes),studyDays:[...new Set([...server.studyDays,...local.studyDays])].sort(),learnedWords:[...new Set([...server.learnedWords,...local.learnedWords])],lastStudyDate:[server.lastStudyDate,local.lastStudyDate].filter(Boolean).sort().at(-1)||null};
}
