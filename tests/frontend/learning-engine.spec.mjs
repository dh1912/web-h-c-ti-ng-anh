import {test,expect} from '../helpers/coverage-fixture.mjs';
import {storedProgress} from '../helpers/browser-storage.mjs';
import {readFileSync} from 'node:fs';
const course=JSON.parse(readFileSync(new URL('../../src/data/course.json',import.meta.url),'utf8'));
test('incorrect lesson answer becomes reviewable and can be corrected without XP',async({page})=>{
 await page.goto('/');
 await page.getByRole('textbox',{name:'Tìm kiếm bài học'}).fill(course.levels[0].units[0].title);
 await page.locator('.search-results button').first().click();
 await page.getByRole('button',{name:'Luyện tập',exact:true}).click();
 await page.getByRole('button',{name:'is',exact:true}).click();
 await page.getByRole('button',{name:'Kiểm tra',exact:true}).click();
 await expect.poll(()=>storedProgress(page).then(p=>p?.practiceResults?.['A1-U1:0']?.correct)).toBe(false);
 await page.keyboard.press('Escape');
 await page.locator('.main-nav').getByRole('button',{name:'Tiến độ',exact:true}).click();
 await expect(page.getByText('Sổ câu sai (1)',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:/A1-U1 · I ___ Linh/}).click();
 await page.getByLabel('Đáp án ôn câu sai').fill('am');
 await page.getByRole('button',{name:'Kiểm tra câu sai'}).click();
 await expect(page.getByText('Sổ câu sai (0)',{exact:true})).toBeVisible();
 await expect.poll(()=>storedProgress(page).then(p=>p?.xp)).toBe(0);
});
test('end-band practice scores selected track and level without claiming XP',async({page})=>{
 test.setTimeout(120000);
 await page.goto('/');await page.locator('.main-nav').getByRole('button',{name:'Tiến độ',exact:true}).click();
 await page.getByRole('button',{name:'Bắt đầu ôn cuối cấp'}).click();
 const exercises=course.levels[0].units.flatMap(u=>u.exercises.filter(e=>e.type!=='listening'));
 for(const exercise of exercises){await page.getByLabel('Đáp án cuối cấp').fill(exercise.answer);await page.getByRole('button',{name:'Câu tiếp theo',exact:true}).click();}
 await expect(page.getByText('Kết quả luyện tập: 136/136 câu đúng.')).toBeVisible();
 await expect.poll(()=>storedProgress(page).then(p=>Object.values(p?.capstoneHistory||{}).length)).toBe(1);
 const saved=await storedProgress(page);expect(saved.xp).toBe(0);
 expect(Object.values(saved.capstoneHistory)[0]).toMatchObject({track:'general',band:'A1',correct:136,total:136});
 await page.reload();await page.locator('.main-nav').getByRole('button',{name:'Tiến độ',exact:true}).click();
 await expect(page.getByText('1 lượt đã hoàn thành · Điểm tốt nhất: 100%')).toBeVisible();

});
test('device preferences persist through reload without localStorage',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{configurable:true,get(){throw new DOMException('Storage disabled','SecurityError');}}));
 await page.goto('/');await page.getByRole('button',{name:'Đổi giao diện sáng tối'}).click();
 await page.locator('.main-nav').getByRole('button',{name:'Hồ sơ',exact:true}).click();
 await page.getByLabel('Cỡ chữ giao diện').selectOption('large');
 await expect.poll(()=>page.evaluate(async()=>{const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('lingua-offline-v1');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});try{return await new Promise((resolve,reject)=>{const r=db.transaction('records').objectStore('records').get('preferences:device');r.onsuccess=()=>resolve(r.result?.value);r.onerror=()=>reject(r.error);});}finally{db.close();}})).toMatchObject({theme:'dark',textScale:'large'});
 await page.reload();await expect(page.locator('.theme-dark')).toBeVisible();
 await page.locator('.main-nav').getByRole('button',{name:'Hồ sơ',exact:true}).click();await expect(page.getByLabel('Cỡ chữ giao diện')).toHaveValue('large');
});
