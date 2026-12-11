import {test,expect} from '../helpers/coverage-fixture.mjs';
async function open(page){await page.goto('/');await expect(page.locator('.app-shell')).toBeVisible();}
test('mobile search expands and opens lesson with keyboard',async({page})=>{
 await page.setViewportSize({width:390,height:844});await open(page);
 await page.getByRole('button',{name:'Mở tìm kiếm'}).click();
 const field=page.getByRole('textbox',{name:'Tìm kiếm bài học'});
 await expect(field).toBeFocused();expect((await field.boundingBox()).width).toBeGreaterThan(200);
 const title=await page.locator('.lesson-details h4').innerText();await field.fill(title);
 await expect(page.locator('.search-results button').first()).toBeVisible();await field.press('Enter');
 await expect(page.getByRole('dialog')).toBeVisible();await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).toHaveCount(0);
});
test('placement and login dialogs contain focus and close by Escape',async({page})=>{
 await page.setViewportSize({width:390,height:844});await open(page);
 const opener=page.getByRole('button',{name:'Bắt đầu kiểm tra xếp lớp'});await opener.click();
 const dialog=page.getByRole('dialog');await expect(dialog).toBeVisible();
 for(let i=0;i<16;i++){await page.keyboard.press('Tab');expect(await dialog.evaluate(e=>e.contains(document.activeElement))).toBe(true);}
 for(let i=0;i<8;i++){await page.keyboard.press('Shift+Tab');expect(await dialog.evaluate(e=>e.contains(document.activeElement))).toBe(true);}
 await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);await expect(opener).toBeFocused();
 await page.getByRole('button',{name:'Mở đăng nhập'}).click();await expect(dialog).toBeVisible();
 expect(await dialog.evaluate(e=>e.contains(document.activeElement))).toBe(true);await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);
});
test('closed mobile sidebar cannot receive keyboard focus',async({page})=>{
 await page.setViewportSize({width:390,height:844});await open(page);
 const menu=page.getByRole('button',{name:'Mở menu'});await expect(menu).toHaveAttribute('aria-expanded','false');expect(await page.locator('.sidebar').evaluate(e=>e.inert)).toBe(true);
 for(let i=0;i<25;i++){await page.keyboard.press('Tab');expect(await page.evaluate(()=>!!document.activeElement.closest('.sidebar'))).toBe(false);}
 await menu.click();await expect(menu).toHaveAttribute('aria-expanded','true');expect(await page.locator('.sidebar').evaluate(e=>e.inert)).toBe(false);
 await page.keyboard.press('Escape');await expect(menu).toHaveAttribute('aria-expanded','false');await expect(menu).toBeFocused();
});
test('stable light and dark text contrast regression',async({page})=>{
 await page.setViewportSize({width:390,height:844});await open(page);
 const contrast=async locator=>locator.evaluate(e=>{const rgb=s=>s.match(/[\d.]+/g).map(Number);const l=a=>a.slice(0,3).map(x=>{const n=x/255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4;}).reduce((s,n,i)=>s+n*[.2126,.7152,.0722][i],0);let bg;for(let n=e;n;n=n.parentElement){const a=rgb(getComputedStyle(n).backgroundColor);if(a.length===3||a[3]===1){bg=a;break;}}const pair=[l(rgb(getComputedStyle(e).color)),l(bg)].sort((a,b)=>b-a);return (pair[0]+.05)/(pair[1]+.05);});
 for(const dark of [false,true]){if(dark!==await page.locator('.theme-dark').count().then(Boolean))await page.getByRole('button',{name:'Đổi giao diện sáng tối'}).click();await page.waitForTimeout(400);
  for(const selector of ['.stat-caption','.lesson-panel .text-link','.lesson-footer button','.mobile-bottom-nav button.selected span'])expect(await contrast(page.locator(selector).first()),selector).toBeGreaterThanOrEqual(4.5);
 }
});
test('lazy loaded features support search, empty state and AI modal',async({page})=>{
 await open(page);await page.locator('.main-nav').getByRole('button',{name:'Sổ tay lập trình',exact:true}).click();await expect(page.getByLabel('Tìm mẫu câu')).toBeVisible();
 await page.getByLabel('Tìm mẫu câu').fill('zzzz-no-match');await expect(page.getByText('Không tìm thấy mẫu câu phù hợp.')).toBeVisible();
 await page.locator('.main-nav').getByRole('button',{name:'Gia sư AI'}).click();await page.getByRole('button',{name:'Bắt đầu trò chuyện'}).click();await expect(page.getByRole('textbox',{name:'Tin nhắn cho gia sư'})).toBeVisible();
 await page.keyboard.press('Escape');await page.locator('.main-nav').getByRole('button',{name:'Hồ sơ',exact:true}).click();await expect(page.getByLabel('Cỡ chữ giao diện')).toBeVisible();
});
