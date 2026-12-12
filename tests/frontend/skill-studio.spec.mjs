import {test,expect} from '../helpers/coverage-fixture.mjs';
import {storedProgress} from '../helpers/browser-storage.mjs';
test('skill studio reads, listens, checks writing and preserves independent scores',async({page})=>{
 await page.addInitScript(()=>{
  Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{speak(u){window.testSpoken={text:u.text,lang:u.lang,rate:u.rate};},cancel(){}}});
  Object.defineProperty(window,'SpeechSynthesisUtterance',{configurable:true,value:class{constructor(text){this.text=text;}}});
  Object.defineProperty(window,'SpeechRecognition',{configurable:true,value:undefined});
  Object.defineProperty(window,'webkitSpeechRecognition',{configurable:true,value:undefined});
 });
 await page.goto('/');await page.locator('.main-nav').getByRole('button',{name:'Tiến độ',exact:true}).click();
 const studio=page.getByRole('region',{name:'Phòng luyện bốn kỹ năng'});
 await expect(studio.getByRole('button',{name:'Kiểm tra kỹ năng'})).toBeDisabled();
 await studio.getByRole('radio',{name:'At eight',exact:true}).check();
 await studio.getByRole('button',{name:'Kiểm tra kỹ năng'}).click();await expect(studio.getByRole('status')).toHaveText('Chính xác!');
 await expect.poll(()=>storedProgress(page).then(p=>p?.skillPractice?.['general-A1-skills-v1:reading']?.score)).toBe(100);
 await studio.getByRole('button',{name:'Nghe hiểu',exact:true}).click();
 await studio.getByLabel('Giọng mẫu').selectOption('en-GB');await studio.getByLabel('Tốc độ nghe').selectOption('0.65');
 await studio.getByRole('button',{name:'Nghe hội thoại'}).click();
 expect(await page.evaluate(()=>window.testSpoken)).toMatchObject({lang:'en-GB',rate:0.65});
 await studio.getByRole('button',{name:'Hiện bản chép lời'}).click();await expect(studio.getByText(/Good idea/)).toBeVisible();
 await studio.getByRole('button',{name:'Ẩn bản chép lời'}).click();await expect(studio.getByText(/Good idea/)).toHaveCount(0);
 await studio.getByRole('button',{name:'Dừng nghe'}).click();
 await studio.getByRole('radio',{name:'At school',exact:true}).check();await studio.getByRole('button',{name:'Kiểm tra kỹ năng'}).click();
 await expect(studio.getByRole('status')).toContainText('Chưa đúng.');
 await studio.getByRole('button',{name:'Luyện nói',exact:true}).click();await studio.getByRole('button',{name:'Nhận dạng câu nói'}).click();await expect(studio.getByRole('status')).toContainText('chưa hỗ trợ');
 await studio.getByRole('button',{name:'Nghe câu mẫu kỹ năng'}).click();
 await studio.getByRole('button',{name:'Luyện viết',exact:true}).click();await studio.getByLabel('Bài viết kỹ năng').fill('I eat breakfast.');await studio.getByRole('button',{name:'Kiểm tra hình thức bài viết'}).click();await expect(studio.getByRole('status')).toContainText('3/25 từ mục tiêu');
 await expect.poll(()=>storedProgress(page).then(p=>p?.skillPractice?.['general-A1-skills-v1:listening']?.score)).toBe(0);
 expect((await storedProgress(page)).xp).toBe(0);
 await page.reload();await page.locator('.main-nav').getByRole('button',{name:'Tiến độ',exact:true}).click();await expect(studio.getByText(/Kết quả gần nhất: 100%/)).toBeVisible();
 await page.getByLabel('Chương trình',{exact:true}).selectOption('it');await expect(studio.getByText(/A help desk call/)).toBeVisible();
});
test('speech recognition transcript feedback is not presented as phoneme accuracy',async({page})=>{
 await page.addInitScript(()=>{Object.defineProperty(window,'SpeechRecognition',{configurable:true,value:class{
 start(){setTimeout(()=>{this.onresult?.({results:[[{transcript:'I take the bus to school every morning'}]]});this.onend?.();},50);}
 stop(){this.onend?.();}abort(){this.onend?.();}
 }});});
 await page.goto('/');await page.locator('.main-nav').getByRole('button',{name:'Tiến độ',exact:true}).click();
 const studio=page.getByRole('region',{name:'Phòng luyện bốn kỹ năng'});
 await studio.getByRole('button',{name:'Luyện nói',exact:true}).click();await studio.getByRole('button',{name:'Nhận dạng câu nói'}).click();
 await expect(studio.getByRole('status')).toContainText('Độ khớp từ: 100%');
 await expect(studio.getByText(/không đánh giá âm vị/)).toBeVisible();
 await expect.poll(()=>storedProgress(page).then(p=>p?.skillPractice?.['general-A1-skills-v1:speaking']?.score)).toBe(100);
});
