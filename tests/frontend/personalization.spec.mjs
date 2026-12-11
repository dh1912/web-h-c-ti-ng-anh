import {test,expect} from '../helpers/coverage-fixture.mjs';
import {storedProgress} from '../helpers/browser-storage.mjs';
test('personal study track persists and opens the matching IT unit',async({page})=>{
 await page.goto('/');
 await page.getByLabel('Chương trình học',{exact:true}).selectOption('it');
 await expect(page.locator('.lesson-details .lesson-unit')).toContainText('IT-A1-U1');
 await expect.poll(()=>storedProgress(page).then(p=>p?.learningTrack)).toBe('it');
 await page.reload();await expect(page.getByLabel('Chương trình học',{exact:true})).toHaveValue('it');
 await page.locator('.lesson-details').getByRole('button',{name:'Bắt đầu'}).click();
 await expect(page.getByRole('dialog')).toContainText('My computer and me');
 await page.keyboard.press('Escape');
 await page.locator('.main-nav').getByRole('button',{name:'Tiến độ',exact:true}).click();
 await expect(page.getByText('General English',{exact:true}).first()).toBeVisible();
 await expect(page.getByText('IT English',{exact:true}).first()).toBeVisible();
 await expect(page.getByText('0/30 unit hoàn thành',{exact:true})).toHaveCount(2);
 await page.locator('.main-nav').getByRole('button',{name:'Trang chủ',exact:true}).click();
 await page.getByLabel('Chương trình học',{exact:true}).selectOption('general');
 await expect(page.locator('.lesson-details .lesson-unit')).toContainText('A1-U1');
});
