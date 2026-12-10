import {initialProgress,progressKey} from './progress.js';
import {validProgress,validRevision} from './progress-validation.js';
const keyFor=account=>progressKey(account)+':pending-v2';
const writerId=globalThis.crypto?.randomUUID?.()||Math.random().toString(36).slice(2);
export function readPending(account,storage=globalThis.localStorage){
 try{const p=JSON.parse(storage.getItem(keyFor(account))||'null');return p&&p.email===account.email&&(p.revision===null||validRevision(p.revision))&&validProgress(p.progress)?p:null;}catch{return null;}
}
export function writePending(account,revision,progress,storage=globalThis.localStorage){
 try{if((revision!==null&&!validRevision(revision))||!validProgress(progress))return false;const key=keyFor(account);const previous=readPending(account,storage);if(previous&&previous.writer!==writerId&&JSON.stringify(previous.progress)!==JSON.stringify(progress)){const archive=progressKey(account)+':recovery:pending:'+Date.now()+':'+writerId;const snapshot=JSON.stringify(previous.progress);storage.setItem(archive,snapshot);if(storage.getItem(archive)!==snapshot)return false;}const value=JSON.stringify({email:account.email,revision,progress,writer:writerId});storage.setItem(key,value);return storage.getItem(key)===value;}catch{return false;}
}
export function clearPending(account,expected,storage=globalThis.localStorage){
 try{const p=readPending(account,storage);if(p&&JSON.stringify(p.progress)===JSON.stringify(expected)){storage.removeItem(keyFor(account));return !storage.getItem(keyFor(account));}return true;}catch{return false;}
}
export function retryDelay(attempt){return Math.min(30000,1000*2**Math.min(attempt,5));}
export function isRetryable(error){return !error?.status||error.status===408||error.status===429||error.status>=500;}
export function resolveSnapshot(remote,pending){
 const server=remote.progress||{...initialProgress};
 if(!pending)return {progress:server,conflict:false};
 if(pending.revision===remote.revision)return {progress:{...pending.progress,xp:server.xp,unitScores:server.unitScores,completedUnits:server.completedUnits},conflict:false};
 // Preserve the local snapshot until the user explicitly chooses how to reconcile.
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
