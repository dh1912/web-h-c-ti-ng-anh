import {test,expect} from '@playwright/test';
for(const [width,height] of [[1440,900],[390,844]])for(const theme of ['light','dark']){
 test('dashboard '+width+' '+theme,async({page})=>{
  await page.setViewportSize({width,height});await page.clock.setFixedTime(new Date('2026-12-11T10:00:00+07:00'));
  await page.goto('/');await expect(page.locator('.app-shell')).toBeVisible();
  if(theme==='dark')await page.locator('.theme-toggle').click();
  await page.evaluate(()=>document.fonts.ready);
  await expect(page).toHaveScreenshot('dashboard-'+width+'-'+theme+'.png',{animations:'disabled',caret:'hide',maxDiffPixelRatio:0.005});
 });
}
