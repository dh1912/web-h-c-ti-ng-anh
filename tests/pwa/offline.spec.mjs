import {test,expect} from '@playwright/test';
test('built PWA caches app shell and loads offline on mobile',async({page,context})=>{
 page.on('pageerror',e=>console.log('PAGE_ERROR',e.message));
 page.on('requestfailed',r=>console.log('FAILED_ASSET',new URL(r.url()).pathname,r.failure()?.errorText));
 await page.setViewportSize({width:390,height:844});
 await page.goto('/');
 await expect(page.locator('.hero-button')).toBeVisible();
 await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
 await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBe(true);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
 const cache=await page.evaluate(async()=>{const keys=await caches.keys();const current=keys.find(k=>k.startsWith('lingua-shell-'));return current?(await (await caches.open(current)).keys()).length:0;});
 expect(cache).toBeGreaterThanOrEqual(12);
 await context.setOffline(true);
 try {
   await page.reload();
   await expect(page.locator('.hero-button')).toBeVisible();
   await page.locator('.hero-button').click();
   await expect(page.locator('.answer-option').first()).toBeVisible();
   await page.locator('.answer-option').first().click();
   await page.locator('.modal-actions .primary-button').click();
   await expect(page.locator('.quiz-progress-row')).toContainText('2 / 20');
 }finally{await context.setOffline(false);}
});