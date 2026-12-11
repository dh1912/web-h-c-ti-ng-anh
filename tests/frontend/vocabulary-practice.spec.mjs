import {test,expect} from '../helpers/coverage-fixture.mjs';
import {storedProgress} from '../helpers/browser-storage.mjs';
test('vocabulary practice learns from errors and persists without awarding XP',async({page})=>{
 await page.goto('/');await page.locator('.main-nav').getByRole('button',{name:'Tiến độ',exact:true}).click();
 await page.getByRole('button',{name:'Bắt đầu luyện từ vựng'}).click();
 await page.getByLabel('Đáp án luyện từ vựng').fill('not-an-answer');
 await page.getByRole('button',{name:'Kiểm tra từ vựng'}).click();
 await expect(page.locator('.vocabulary-practice')).toHaveCount(1);
 await expect(page.locator('.vocabulary-practice').getByRole('status')).toContainText('Chưa đúng.');
 await expect.poll(()=>storedProgress(page).then(p=>Object.values(p?.vocabularyPractice||{}).length)).toBe(1);
 const saved=await storedProgress(page);expect(saved.xp).toBe(0);
 const prompt=await page.locator('.vocabulary-practice form>p').first().innerText();
 await page.getByRole('button',{name:'Từ tiếp theo'}).click();
 await page.getByRole('button',{name:'Dừng luyện'}).click();
 await page.reload();await page.locator('.main-nav').getByRole('button',{name:'Tiến độ',exact:true}).click();
 await page.getByRole('button',{name:'Bắt đầu luyện từ vựng'}).click();
 await expect(page.locator('.vocabulary-practice form>p').first()).toHaveText(prompt);
});
