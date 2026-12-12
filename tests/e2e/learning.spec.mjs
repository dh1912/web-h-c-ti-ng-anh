import {storedProgress} from '../helpers/browser-storage.mjs';
import { test, expect } from '../helpers/coverage-fixture.mjs';
import { readFileSync } from 'node:fs';
const general = JSON.parse(readFileSync(new URL('../../src/data/course.json',import.meta.url),'utf8'));
const it = JSON.parse(readFileSync(new URL('../../src/data/it-course.json',import.meta.url),'utf8'));
const guest = 'lingua-progress-v1:guest';
test('dashboard, placement and lesson lock',async({page})=>{
  await page.goto('/');
  await expect(page.getByText('Lingua',{exact:false}).first()).toBeVisible();
  await page.getByRole('textbox',{name:'Tìm kiếm bài học'}).fill(general.levels[0].units[1].title);
  await page.locator('.search-results button').first().click();
  await expect(page.locator('.lesson-tabs')).toHaveCount(0);
  await page.getByRole('textbox',{name:'Tìm kiếm bài học'}).fill('');
  await page.getByRole('button',{name:'Bắt đầu kiểm tra xếp lớp'}).click();
  for(let i=0;i<20;i++){
    await page.locator('.answer-option').first().click();
    await page.getByRole('button',{name:i===19?'Xem kết quả':'Câu tiếp theo'}).click();
  }
  await expect.poll(()=>storedProgress(page).then(p=>p?.placementCompleted)).toBe(true);
  const diagnostic=page.getByRole('region',{name:'Phân tích kết quả xếp lớp'});
  await expect(diagnostic).toBeVisible();
  const rows=diagnostic.locator('tbody tr');
  await expect(rows).toHaveCount(6);
  const counts=await rows.locator('td').allTextContents();
  expect(counts.reduce((sum,count)=>sum+Number(count.split('/')[1]),0)).toBe(20);
  expect(counts.every(count=>Number(count.split('/')[1])>=3)).toBe(true);
  await expect(diagnostic.getByText(/sai số chuẩn/)).toBeVisible();
  await expect(diagnostic.getByText(/không thay thế chứng chỉ/)).toBeVisible();
});
test('separate demo accounts, guest and legacy progress',async({page})=>{
  await page.goto('/');
  await page.evaluate(()=>localStorage.setItem('lingua-progress-v1',JSON.stringify({xp:999})));
  async function register(email){
    await page.getByRole('button',{name:'Mở đăng nhập'}).click();
    await page.getByRole('button',{name:'Đăng ký',exact:true}).click();
    await page.locator('input[autocomplete="name"]').fill('Test Account');
    await page.locator('input[autocomplete="email"]').fill(email);
    await page.locator('input[autocomplete="new-password"]').nth(0).fill('Test-password-2026');
    await page.locator('input[autocomplete="new-password"]').nth(1).fill('Test-password-2026');
    await page.getByRole('button',{name:'Tạo tài khoản',exact:true}).click();
    await expect(page.locator('.auth-card')).toHaveCount(0);
  }
  await register('a@example.test');
  await page.getByRole('button',{name:'Bắt đầu kiểm tra xếp lớp'}).click();
  for(let i=0;i<20;i++){
    await page.locator('.answer-option').first().click();
    await page.getByRole('button',{name:i===19?'Xem kết quả':'Câu tiếp theo'}).click();
  }
  await expect.poll(()=>storedProgress(page,'a@example.test').then(p=>p?.xp)).toBe(20);
  await page.locator('.modal-header button').click();
  await page.getByRole('button',{name:'Hồ sơ tài khoản'}).click();
  await page.getByRole('button',{name:/Đăng xuất/i}).first().click();
  await register('b@example.test');
  await expect(page.getByRole('button',{name:'Bắt đầu kiểm tra xếp lớp'})).toBeVisible();
  expect(await storedProgress(page,'a@example.test').then(p=>p?.xp)).toBe(20);
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('lingua-progress-v1')).xp)).toBe(999);
});
test('flashcards cover General and IT vocabulary without skipping',async({page})=>{
  const words=[...new Set([general.levels[0].units[0].vocabulary[0][0],general.levels[0].units[0].vocabulary[1][0],it.levels[0].units[0].vocabulary[0][0],it.levels[0].units[0].vocabulary[1][0]])];
  await page.addInitScript(({words,key})=>localStorage.setItem(key,JSON.stringify({learnedWords:words})),{words,key:guest});
  await page.goto('/');
  await page.getByRole('button',{name:/^Ôn từ vựng/}).first().click();
  await expect(page.getByRole('dialog',{name:'Ôn tập từ vựng'})).toBeVisible();
  const seen=[];
  for(let i=0;i<words.length;i++){
    await expect(page.locator('.flashcard')).not.toHaveClass(/flashcard-flipped/);
    seen.push(await page.locator('.flashcard strong').innerText());
    await page.locator('.flashcard').click();
    await page.getByRole('button',{name:'Đã nhớ'}).click();
  }
  expect(new Set(seen)).toEqual(new Set(words));
  await expect(page.getByText('Bạn đã ôn hết từ hôm nay!')).toBeVisible();
});