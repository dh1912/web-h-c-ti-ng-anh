import {test,expect} from '../helpers/coverage-fixture.mjs';
import {storedProgress} from '../helpers/browser-storage.mjs';
test('guest learning persists after reload with localStorage unavailable',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{configurable:true,get(){throw new DOMException('Storage disabled','SecurityError');}}));
 await page.goto('/');
 await page.getByRole('button',{name:'Hồ sơ tài khoản'}).count();
 await page.locator('.main-nav').getByRole('button',{name:'Hồ sơ',exact:true}).click();
 await page.getByLabel('Mục tiêu học tập mỗi ngày').selectOption('60');
 await expect.poll(()=>storedProgress(page).then(p=>p?.dailyGoal)).toBe(60);
 await page.reload();
 await page.locator('.main-nav').getByRole('button',{name:'Hồ sơ',exact:true}).click();
 await expect(page.getByLabel('Mục tiêu học tập mỗi ngày')).toHaveValue('60');
});
