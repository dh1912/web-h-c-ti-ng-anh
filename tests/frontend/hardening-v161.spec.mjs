import {test,expect} from '../helpers/coverage-fixture.mjs';
import {storedProgress} from '../helpers/browser-storage.mjs';
test('install help records iOS installation and survives reload',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(navigator,'userAgent',{value:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'}));
 await page.goto('/');await page.getByRole('button',{name:'Cài trên iPhone'}).click();
 await expect(page.getByRole('dialog',{name:'Thêm Lingua vào Màn hình chính'})).toBeVisible();
 await page.getByRole('button',{name:'Tôi đã thêm'}).click();
 await expect(page.getByText('Đã cài trên thiết bị này')).toBeVisible();
 await page.reload();await expect(page.getByText('Đã cài trên thiết bị này')).toBeVisible();
});
test('learning navigation, retention preference and daily plan are usable',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Mở trung tâm ôn tập'}).click();
 await page.getByLabel('Mục tiêu ghi nhớ').selectOption('95');
 await expect.poll(async()=> (await storedProgress(page))?.reviewRetention?.value).toBe(95);
 await page.reload();await page.getByRole('button',{name:'Mở luyện kỹ năng'}).click();
 await expect(page.getByLabel('Mục tiêu ghi nhớ')).toHaveValue('95');
 await page.locator('.main-nav').getByRole('button',{name:'Lộ trình học'}).click();
 await page.locator('.branch-select').getByRole('button',{name:/IT English/}).click();
 await expect(page.getByText('My computer and me',{exact:true})).toBeVisible();
 await page.locator('.branch-select').getByRole('button',{name:'General English'}).click();
 await expect(page.getByText('Hello, nice to meet you',{exact:true})).toBeVisible();
});
test.describe('mocked tutor transport',()=>{
 // Service workers can consume intercepted requests before Playwright sees them.
 test.use({serviceWorkers:'block'});
 test('tutor settings and retrieved unit references are visible without real providers',async({page})=>{
 await page.route('**/api/tutor',route=>route.fulfill({json:{reply:'Fixture reply',provider:'openai',references:['IT-B1-U4','invalid-reference']}}));
 await page.goto('/');await page.locator('.main-nav').getByRole('button',{name:'Gia sư AI'}).click();
 await page.getByRole('button',{name:'Bắt đầu trò chuyện'}).click();
 await page.getByRole('button',{name:'Cài đặt mô hình AI'}).click();
 await page.getByLabel('Nhà cung cấp:').selectOption('openai');
 await expect(page.getByLabel(/API Key/)).toBeVisible();
 await page.getByLabel('Nhà cung cấp:').selectOption('builtin');
 await page.getByRole('button',{name:'Lưu cài đặt'}).click();
 await page.getByRole('textbox',{name:'Tin nhắn cho gia sư'}).fill('HTTP request');
 await page.getByRole('button',{name:'Gửi tin nhắn'}).click();
 await expect(page.getByText('Ngữ cảnh truy xuất: IT-B1-U4')).toBeVisible();
 await page.getByRole('button',{name:'Nghe câu trả lời'}).click();
 await expect(page.getByText('invalid-reference')).toHaveCount(0);
});
});
test('speech error reports unavailable recognition without fake score',async({page})=>{
 await page.addInitScript(()=>{Object.defineProperty(window,'SpeechRecognition',{configurable:true,value:class{start(){throw Error('fixture denied');}abort(){}}});});
 await page.goto('/');await page.locator('.main-nav').getByRole('button',{name:'Tiến độ',exact:true}).click();
 const studio=page.getByRole('region',{name:'Phòng luyện bốn kỹ năng'});
 await studio.getByRole('button',{name:'Luyện nói',exact:true}).click();
 await studio.getByRole('button',{name:'Nhận dạng câu nói'}).click();
 await expect(studio.getByRole('status')).toContainText('Không thể bắt đầu nhận dạng giọng nói.');
 await expect(studio.getByRole('button',{name:'Nhận dạng câu nói'})).toBeEnabled();
});
