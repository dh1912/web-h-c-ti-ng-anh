import {test,expect} from '../helpers/coverage-fixture.mjs';
import general from '../../src/data/course.json' with {type:'json'};
import {practiceQueue} from '../../src/utils/vocabulary-practice.js';
test('browser appinstalled event persists install status',async({page})=>{
 await page.goto('/');
 await expect(page.getByRole('heading',{name:'Kế hoạch học hôm nay'})).toBeVisible();
 await page.evaluate(()=>window.dispatchEvent(new Event('appinstalled')));
 await expect(page.getByText('Đã cài trên thiết bị này')).toBeVisible();
 await expect.poll(()=>page.evaluate(async()=>{const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('lingua-offline-v1',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});try{return await new Promise((resolve,reject)=>{const r=db.transaction('records','readonly').objectStore('records').get('preferences:device');r.onsuccess=()=>resolve(r.result?.value?.installRecorded);r.onerror=()=>reject(r.error);});}finally{db.close();}})).toBe(true);
});
test('daily review opens correct page and vocabulary session completes ten items',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'Mở trung tâm ôn tập'}).click();
 const section=page.locator('.vocabulary-practice');
 await section.getByRole('button',{name:'Bắt đầu luyện từ vựng'}).click();
 const questions=practiceQueue(general.levels[0],{});
 expect(questions.length).toBe(10);
 for(const q of questions){
  await expect(section.locator('form>p').first()).toContainText(q.prompt);
  await section.getByLabel('Đáp án luyện từ vựng').fill(q.answer);
  await section.getByRole('button',{name:'Kiểm tra từ vựng'}).click();
  await expect(section.getByRole('status')).toContainText('Chính xác!');
  await section.getByRole('button',{name:'Từ tiếp theo'}).click();
 }
 await expect(section.getByRole('status')).toHaveText('Kết quả từ vựng: 10/10 câu đúng.');
 await section.getByRole('button',{name:'Luyện tiếp'}).click();
 await section.getByRole('button',{name:'Dừng luyện'}).click();
 await expect(section.getByRole('button',{name:'Bắt đầu luyện từ vựng'})).toBeVisible();
});
