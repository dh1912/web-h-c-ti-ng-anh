import {useEffect,useState} from 'react';
import {withAccountSyncLock} from '../utils/sync-journal.js';
import {drainLessonQueue,applyVerifiedLesson} from '../utils/lesson-outbox.js';
import {drainActivityQueue,applyVerifiedActivity} from '../utils/activity-outbox.js';
import {listQueuedActivities,listQueuedLessons} from '../utils/offline-store.js';
export function useLessonOutbox(account,enabled,setProgress){
 const [status,setStatus]=useState({owner:null,pending:0,blocked:0});
 useEffect(()=>{
  if(!enabled||!account?.email)return;
  let active=true,busy=false;
  const run=async()=>{
   if(!active||busy)return;
   busy=true;
   try{
    if(navigator.onLine===false){
     const pending=(await listQueuedLessons(account)).length+(await listQueuedActivities(account)).length;if(active)setStatus({owner:account.email,pending,blocked:0});return;
    }
    await withAccountSyncLock({email:account.email+":outbox"},async()=>{if(!active)return;
    const result=await drainLessonQueue(account,{active:()=>active,onVerified:async(item,grade)=>{if(!active||!await setProgress(p=>applyVerifiedLesson(p,item,grade),{requireDurable:true}))throw Error('Progress not durably stored');}});
    const activities=await drainActivityQueue(account,{active:()=>active,onVerified:async(item,grade)=>{if(!active||!await setProgress(p=>applyVerifiedActivity(p,item,grade),{requireDurable:true}))throw Error('Progress not durably stored');}});
    if(active)setStatus({owner:account.email,pending:result.pending+activities.pending,blocked:result.blocked+activities.blocked});
    });
   }catch{/* Unsupported/blocked browser storage is handled by the submission UI. */}
   finally{busy=false;}
  };
  const first=window.setTimeout(run,1000),timer=window.setInterval(run,15000);
  window.addEventListener('online',run);window.addEventListener('lingua-lesson-queued',run);
  return()=>{active=false;window.clearTimeout(first);window.clearInterval(timer);window.removeEventListener('online',run);window.removeEventListener('lingua-lesson-queued',run);};
 },[account,enabled,setProgress]);
 return enabled&&account?.email===status.owner?status:{pending:0,blocked:0};
}
