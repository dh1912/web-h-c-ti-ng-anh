import {readCurrentProgress,persistCurrentProgress} from './offline-store.js';
import {initialProgress} from './progress.js';
import {validProgress} from './progress-validation.js';
const writer=globalThis.crypto?.randomUUID?.()||Math.random().toString(36).slice(2);
let queue=Promise.resolve();
function ordered(work){const next=queue.then(work);queue=next.catch(()=>{});return next;}
export async function loadStoredProgress(account){
 await queue;
 const raw=await readCurrentProgress(account);
 const merged={...initialProgress,...raw};
 return validProgress(merged)?merged:{...initialProgress};
}
export function saveStoredProgress(progress,account,options={}){
 return ordered(()=>persistCurrentProgress(account,progress,{...options,writer}));
}
