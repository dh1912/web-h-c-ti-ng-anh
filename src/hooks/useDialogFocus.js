import {useLayoutEffect,useRef} from 'react';
// All dialogs share keyboard containment and restore focus to the opener.
let lastPointer=null;
// Safari does not focus buttons on pointer click. Remember the actual opener.
if(typeof document!=='undefined')document.addEventListener('pointerdown',e=>{lastPointer=e.target instanceof Element?e.target.closest('button,a[href],input,select,textarea,[tabindex]'):null;},true);
export function useDialogFocus(onClose,canClose=true){
 const ref=useRef(null),close=useRef(onClose),allowed=useRef(canClose);
 useLayoutEffect(()=>{close.current=onClose;allowed.current=canClose;},[onClose,canClose]);
 useLayoutEffect(()=>{
  const dialog=ref.current;if(!dialog)return;
  const previous=document.activeElement===document.body&&lastPointer?.isConnected?lastPointer:document.activeElement,oldOverflow=document.body.style.overflow;
  const selector='button:not([disabled]),a[href],input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
  const focusables=()=>[...dialog.querySelectorAll(selector)].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden');
  const focusFirst=()=>{(focusables()[0]||dialog).focus({preventScroll:true});};
  const blocked=[];for(let node=dialog;node&&node!==document.body;node=node.parentElement){for(const sibling of node.parentElement?.children||[]){if(sibling!==node&&sibling instanceof HTMLElement&&!sibling.inert){sibling.inert=true;blocked.push(sibling);}}}
  document.body.style.overflow='hidden';focusFirst();
  const key=e=>{if(e.key==='Escape'&&allowed.current){e.preventDefault();e.stopPropagation();close.current();}if(e.key==='Tab'){const items=focusables(),first=items[0],last=items.at(-1);if(!first){e.preventDefault();dialog.focus();return;}if(!dialog.contains(document.activeElement)||(e.shiftKey&&document.activeElement===first)||(!e.shiftKey&&document.activeElement===last)){e.preventDefault();(e.shiftKey?last:first).focus();}}};
  const focus=e=>{if(!dialog.contains(e.target))focusFirst();};
  document.addEventListener('keydown',key,true);document.addEventListener('focusin',focus);
  return()=>{document.removeEventListener('keydown',key,true);document.removeEventListener('focusin',focus);blocked.forEach(e=>{e.inert=false;});document.body.style.overflow=oldOverflow;if(previous instanceof HTMLElement&&previous.isConnected&&!previous.closest('[inert]'))previous.focus({preventScroll:true});};
 },[]);
 return ref;
}
