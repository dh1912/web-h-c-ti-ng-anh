import {test,expect} from '../helpers/coverage-fixture.mjs';
import {storedProgress} from '../helpers/browser-storage.mjs';
test('all four FSRS ratings persist and remove due flashcards',async({page})=>{
 const words=['hello','name','computer','keyboard'];
 await page.addInitScript(words=>localStorage.setItem('lingua-progress-v1:guest',JSON.stringify({learnedWords:words})),words);
 await page.goto('/');await page.getByRole('button',{name:/^Ôn từ vựng/}).first().click();
 for(const label of ['Ôn lại sớm','Khó','Đã nhớ','Dễ']){await page.locator('.flashcard').click();await page.getByRole('button',{name:label,exact:true}).click();}
 await expect(page.getByText('Bạn đã ôn hết từ hôm nay!')).toBeVisible();
 await expect.poll(()=>storedProgress(page).then(p=>Object.keys(p?.reviews||{}).length)).toBe(4);
 const p=await storedProgress(page);
 expect(Object.values(p.reviews).every(r=>r.fsrsCard?.stability>0)).toBe(true);
});
test('lesson skill pages support writing feedback, dictionary and pronunciation fallback',async({page})=>{
 await page.addInitScript(()=>{Object.defineProperty(window,'SpeechRecognition',{value:undefined,configurable:true});Object.defineProperty(window,'webkitSpeechRecognition',{value:undefined,configurable:true});});
 await page.goto('/');
 await page.getByRole('textbox',{name:'Tìm kiếm bài học'}).fill('Hello, nice to meet you');await page.locator('.search-results button').first().click();
 await page.getByRole('button',{name:'Tiếp theo: ngữ pháp'}).click();
 await page.locator('.example-row button').first().click();
 await page.getByRole('button',{name:'Tiếp theo: kỹ năng'}).click();
 await page.locator('.reading-sentence button').first().click();await expect(page.locator('.lookup-result').first()).toBeVisible();
 await page.getByRole('button',{name:'Bắt đầu nói'}).click();await expect(page.getByText(/Trình duyệt chưa hỗ trợ nhận dạng giọng nói/)).toBeVisible();
 await page.getByRole('button',{name:'Nhận gợi ý viết'}).click();await expect(page.getByText('Hãy nhập một câu tiếng Anh để nhận gợi ý.')).toBeVisible();
 await page.locator('.writing-input').fill('i study English');await page.getByRole('button',{name:'Nhận gợi ý viết'}).click();await expect(page.getByText(/Gợi ý: viết hoa chữ cái đầu câu/)).toBeVisible();
 await page.locator('.writing-input').fill('I study English.');await page.getByRole('button',{name:'Nhận gợi ý viết'}).click();await expect(page.getByText(/Có dấu câu cuối câu/)).toBeVisible();
 await page.getByRole('button',{name:'Bắt đầu 5 bài tập'}).click();await expect(page.locator('.exercise-counter')).toBeVisible();
});
