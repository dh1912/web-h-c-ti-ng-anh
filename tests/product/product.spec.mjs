import {storedProgress} from '../helpers/browser-storage.mjs';
import {test,expect} from '../helpers/coverage-fixture.mjs';
import {readFileSync} from 'node:fs';
const general=JSON.parse(readFileSync(new URL('../../src/data/course.json',import.meta.url),'utf8'));
const it=JSON.parse(readFileSync(new URL('../../src/data/it-course.json',import.meta.url),'utf8'));
const nav=['Trang chủ','Lộ trình học','Sổ tay lập trình','Gia sư AI','Tiến độ','Hồ sơ'];
async function inspect(page){
 await page.evaluate(()=>document.fonts.ready);
 const result=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth-innerWidth,text:document.body.innerText,font:getComputedStyle(document.body).fontFamily}));
 expect(result.overflow).toBeLessThanOrEqual(1);
 expect(result.text).not.toMatch(/\uFFFD|Ã[\u0080-\u00BF]|á[º»]|â[€™œ]/);
 expect(result.font).toContain('Be Vietnam Pro');
}
test('Vietnamese and IPA glyphs rendered by bundled fonts',async({page,context})=>{
 await page.goto('/');
 const client=await context.newCDPSession(page);
 await client.send('DOM.enable');await client.send('CSS.enable');
 const samples=[['vi','Tiếng Việt: Ắ Ằ Ẳ Ẵ Ặ Ấ Ầ Ẩ Ẫ Ậ Ế Ề Ể Ễ Ệ Ố Ồ Ổ Ỗ Ộ Ớ Ờ Ở Ỡ Ợ Ứ Ừ Ử Ữ Ự Ỳ Ỷ Ỹ Ỵ Đ đ'],['ipa',[...new Set([...general.levels,...it.levels].flatMap(l=>l.units.flatMap(u=>u.vocabulary.map(w=>w[1])).join('')))].join('')]];
 for(const [id,txt] of samples){
  await page.evaluate(({id,txt})=>{const p=document.createElement('p');p.id='font-'+id;p.textContent=txt;p.style.fontFamily=id==='ipa'?'"Noto Sans Variable"':'"Be Vietnam Pro"';p.style.fontSize='24px';document.body.append(p);},{id,txt});
  await page.evaluate(()=>document.fonts.ready);
  const {root}=await client.send('DOM.getDocument');const {nodeId}=await client.send('DOM.querySelector',{nodeId:root.nodeId,selector:'#font-'+id});
  const {fonts}=await client.send('CSS.getPlatformFontsForNode',{nodeId});
  console.log(id,JSON.stringify(fonts));
  expect(fonts.length).toBeGreaterThan(0);
  expect(fonts.every(f=>f.isCustomFont)).toBe(true);
 }
});
for(const [width,height] of [[1440,900],[768,1024],[390,844],[320,640]]){
 test('main screens and text sizing at '+width+'px',async({page})=>{
  await page.setViewportSize({width,height});
  await page.goto('/');
  for(const label of nav){
   if(width<=760){await page.getByRole('button',{name:'Mở menu'}).click();}
   await page.locator('.main-nav').getByRole('button',{name:label,exact:label!=='Gia sư AI'}).click();
   await inspect(page);
  }
  const normal=await page.locator('.goal-setting').first().evaluate(e=>parseFloat(getComputedStyle(e).fontSize));
  await page.getByLabel('Cỡ chữ giao diện').selectOption('larger');
  await expect.poll(()=>page.locator('.goal-setting').first().evaluate(e=>parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThan(normal);
  await inspect(page);
  await page.getByRole('button',{name:'Đổi giao diện sáng tối'}).click();
  await inspect(page);
 });
}
test('all General and IT units complete with verified local results',async({page})=>{
 // Instrumented traversal covers every unit and can take longer on slower runners.
 test.setTimeout(process.env.LINGUA_REACT_COVERAGE==='1'?480000:240000);
 await page.goto('/');
 for(const level of [...general.levels,...it.levels]){
  for(const unit of level.units){
   await page.getByRole('textbox',{name:'Tìm kiếm bài học'}).fill(unit.title);
   await page.locator('.search-results button').first().click();
   await page.getByRole('button',{name:'Luyện tập',exact:true}).click();
   for(const exercise of unit.exercises){
    if(exercise.type==='choice')await page.getByRole('button',{name:exercise.answer,exact:true}).click();
    else await page.locator('.exercise-input').fill(exercise.answer);
    await page.getByRole('button',{name:'Kiểm tra',exact:true}).click();
    await page.getByRole('button',{name:'Câu tiếp theo',exact:true}).click();
   }
   await expect(page.getByText('100%',{exact:true})).toBeVisible();
   await page.getByRole('button',{name:'Hoàn tất',exact:true}).click();
  }
 }
 await expect.poll(()=>storedProgress(page).then(p=>p?.completedUnits.length)).toBe([...general.levels,...it.levels].reduce((n,l)=>n+l.units.length,0));
 const p=await storedProgress(page);
 expect(p.completedUnits.length).toBe([...general.levels,...it.levels].reduce((n,l)=>n+l.units.length,0));expect(p.xp).toBe([...general.levels,...it.levels].reduce((n,l)=>n+l.units.length*75,0));
});
