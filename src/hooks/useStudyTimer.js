import {useEffect} from 'react';
import {recordStudySeconds} from '../utils/progress.js';
export function useStudyTimer(active,setProgress){
  useEffect(()=>{
    if(!active)return undefined;
    let last=performance.now(), activity=last, visible=document.visibilityState==='visible';
    let remainder=0;const sessionId=globalThis.crypto.randomUUID();
    const flush=()=>{
      const now=performance.now();
      if(visible){
        remainder+=Math.max(0,Math.min(now,activity+120000)-last);
        const seconds=Math.floor(remainder/1000);
        if(seconds>0){remainder-=seconds*1000;setProgress(p=>recordStudySeconds(p,seconds,new Date(),sessionId));}
      }
      last=now;
    };
    const wake=()=>{flush();activity=performance.now();};
    const visibility=()=>{flush();visible=document.visibilityState==='visible';activity=performance.now();};
    const id=window.setInterval(flush,10000);
    window.addEventListener('pointerdown',wake);
    window.addEventListener('keydown',wake);
    document.addEventListener('visibilitychange',visibility);
    return()=>{window.clearInterval(id);window.removeEventListener('pointerdown',wake);window.removeEventListener('keydown',wake);document.removeEventListener('visibilitychange',visibility);flush();};
  },[active,setProgress]);
}
