import {test as base,expect} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
export {expect};
export const test=base.extend({collectCoverage:[async({page},use)=>{
 await use();
 if(process.env.LINGUA_REACT_COVERAGE!=='1')return;
 const data=await page.evaluate(()=>globalThis.__coverage__||{}).catch(()=>({}));
 await mkdir('.react-coverage/raw',{recursive:true});
 await writeFile('.react-coverage/raw/'+randomUUID()+'.json',JSON.stringify(data));
},{auto:true}]});
