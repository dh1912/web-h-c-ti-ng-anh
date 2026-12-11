import {storedProgress} from '../helpers/browser-storage.mjs';
import { test, expect } from '../helpers/coverage-fixture.mjs';
import { readFileSync } from 'node:fs';
const course=JSON.parse(readFileSync(new URL('../../src/data/course.json',import.meta.url),'utf8'));
const unit=course.levels[0].units[0];
test('finish lesson, unlock next unit, prevent duplicate XP',async({page})=>{
  await page.goto('/');
  async function playUnit(){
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
  await playUnit();
  const progress=()=>storedProgress(page);
  expect((await progress()).unitScores[unit.id]).toBe(100);
  expect((await progress()).xp).toBe(75);
  await playUnit();
  expect((await progress()).xp).toBe(75);
  await page.getByRole('textbox',{name:'Tìm kiếm bài học'}).fill(course.levels[0].units[1].title);
  await page.locator('.search-results button').first().click();
  await expect(page.locator('.lesson-tabs')).toBeVisible();
});