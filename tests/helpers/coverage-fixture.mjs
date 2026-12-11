import {test as base,expect} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import coverage from 'istanbul-lib-coverage';
export {expect};
export const test=base.extend({collectCoverage:[async({page,context},use)=>{
 if(process.env.LINGUA_REACT_COVERAGE!=='1'){await use();return;}
 const map=coverage.createCoverageMap({});
 // Preserve coverage across document replacement (reload/navigation) as well as final pages.
 await context.exposeBinding('__linguaCollectCoverage',(_source,data)=>{if(data&&typeof data==='object')map.merge(data);});
 await context.addInitScript(()=>{window.addEventListener('pagehide',()=>{if(globalThis.__coverage__)globalThis.__linguaCollectCoverage(globalThis.__coverage__).catch(()=>{});});});
 await use();
 for(const tab of context.pages()){
  const data=await tab.evaluate(()=>globalThis.__coverage__||{}).catch(()=>({}));map.merge(data);
 }
 const data=await page.evaluate(()=>globalThis.__coverage__||{}).catch(()=>({}));map.merge(data);
 await mkdir('.react-coverage/raw',{recursive:true});
 await writeFile('.react-coverage/raw/'+randomUUID()+'.json',JSON.stringify(map.toJSON()));
},{auto:true}]});
