// Server-only optional private bank. Never send this configuration or answer keys to clients.
export function parsePrivateBank(raw){
 if(typeof raw!=='string'||!raw.trim())return null;
 if(Buffer.byteLength(raw)>1_000_000)throw Error('Invalid private exam configuration');
 const items=JSON.parse(raw);
 if(!Array.isArray(items)||items.length<72||items.length>1200)throw Error('Invalid private exam bank size');
 const counts=new Map(),prompts=new Set();
 for(const q of items){
  if(!q||!['general','it'].includes(q.track)||!['A1','A2','B1','B2','C1','C2'].includes(q.level)||typeof q.prompt!=='string'||!q.prompt.trim()||q.prompt.length>2000||!Array.isArray(q.options)||q.options.length!==4||!q.options.every(o=>typeof o==='string'&&o.trim()&&o.length<=500)||new Set(q.options.map(o=>o.trim().toLowerCase())).size!==4||!Number.isInteger(q.answer)||q.answer<0||q.answer>3)throw Error('Invalid private exam item');
  const prompt=q.prompt.trim().toLowerCase();if(prompts.has(prompt))throw Error('Duplicate private exam prompt');prompts.add(prompt);
  const k=q.track+':'+q.level;counts.set(k,(counts.get(k)||0)+1);
 }
 for(const t of ['general','it'])for(const l of ['A1','A2','B1','B2','C1','C2'])if((counts.get(t+':'+l)||0)<6)throw Error('Private bank has incomplete level coverage');
 return items;
}
