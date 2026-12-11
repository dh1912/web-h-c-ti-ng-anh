import {useEffect,useRef,useState} from 'react';
import {Search,X,ArrowRight} from 'lucide-react';
export default function LessonSearch({search,setSearch,results,onSelect}){
 const [open,setOpen]=useState(false),[index,setIndex]=useState(0),input=useRef(null),trigger=useRef(null),wrapper=useRef(null);
 const close=()=>{setOpen(false);setSearch('');trigger.current?.focus();};
 useEffect(()=>{const shortcut=e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!document.querySelector('[aria-modal=true]')){e.preventDefault();setOpen(true);requestAnimationFrame(()=>input.current?.focus());}};window.addEventListener('keydown',shortcut);return()=>window.removeEventListener('keydown',shortcut);},[]);
 useEffect(()=>{if(open)input.current?.focus();},[open]);
 return <div ref={wrapper} className={'search-wrapper '+(open?'search-open':'')} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget)&&open){setOpen(false);setSearch('');}}}>
 <button type="button" className="mobile-search-trigger icon-button" aria-label="Mở tìm kiếm" aria-expanded={open} ref={trigger} onClick={()=>setOpen(true)}><Search size={20}/></button>
 <div className="search-field"><label className="search-button"><Search size={17}/><input ref={input} aria-label="Tìm kiếm bài học" value={search} onChange={e=>{setSearch(e.target.value);setIndex(0);}} placeholder="Tìm kiếm bài học..." onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();close();}if(e.key==='ArrowDown'){e.preventDefault();setIndex(i=>Math.min(results.length-1,i+1));}if(e.key==='ArrowUp'){e.preventDefault();setIndex(i=>Math.max(0,i-1));}if(e.key==='Enter'&&results[index]){e.preventDefault();if(onSelect(results[index])){setOpen(false);setSearch('');}}}}/><kbd>Ctrl K</kbd></label><button className="mobile-search-close icon-button" aria-label="Đóng tìm kiếm" onClick={close}><X size={20}/></button></div>
 {search.trim()&&<div className="search-results" aria-label="Kết quả tìm kiếm">{results.length?results.map((item,i)=><button key={item.unit.id} className={i===index?'search-selected':''} onClick={()=>{if(onSelect(item)){setOpen(false);setSearch('');}}}><span className="level-code">{item.level.id}</span><span><strong>{item.unit.title}</strong><small>{item.unit.theme} · {item.unit.grammar.title}</small></span><ArrowRight size={15}/></button>):<span role="status" className="search-empty">Chưa tìm thấy bài học phù hợp.</span>}</div>}
 </div>;
}
