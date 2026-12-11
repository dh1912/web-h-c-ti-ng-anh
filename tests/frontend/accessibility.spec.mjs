import {test,expect} from '../helpers/coverage-fixture.mjs';
import AxeBuilder from '@axe-core/playwright';
const names=['Trang chủ','Lộ trình học','Sổ tay lập trình','Gia sư AI','Tiến độ','Hồ sơ'];
const scan=async page=>{const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();return result.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,message:n.failureSummary}))}));};
for(const theme of ['light','dark']){
 test('accessibility '+theme+' primary pages',async({page})=>{
  await page.setViewportSize({width:1440,height:900});await page.goto('/');await expect(page.locator('.app-shell')).toBeVisible();
  if(theme==='dark')await page.getByRole('button',{name:'Đổi giao diện sáng tối'}).click();
  const failures=[];
  for(const name of names){await page.locator('.main-nav').getByRole('button',{name,exact:name!=='Gia sư AI'}).click();await page.waitForTimeout(250);const violations=await scan(page);if(violations.length)failures.push({name,violations});}
  expect(failures).toEqual([]);
 });
}
test('accessibility mobile dialogs',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');await expect(page.locator('.app-shell')).toBeVisible();
 await page.getByRole('button',{name:'Bắt đầu kiểm tra xếp lớp'}).click();await expect(page.getByRole('dialog')).toBeVisible();const placement=await scan(page);await page.keyboard.press('Escape');
 await page.getByRole('button',{name:'Mở đăng nhập'}).click();await expect(page.getByRole('dialog')).toBeVisible();const auth=await scan(page);
 expect({placement,auth}).toEqual({placement:[],auth:[]});
});
