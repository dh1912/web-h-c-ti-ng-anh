import {test,expect} from '@playwright/test';
const email='ui-fixture@example.test';
const initial={xp:0,streak:0,lastStudyDate:null,studyDays:[],studyMinutes:0,dailyMinutes:{},dailyGoal:20,level:'A1',completedUnits:[],unitScores:{},learnedWords:[],reviews:{},placementLevel:null,placementCompleted:false,scores:[],rewardedExercises:{}};
async function mockApi(page){
 let state={progress:structuredClone(initial),revision:1,email};
 let unavailable=false;
 await page.route('**/api/auth?action=session',route=>route.fulfill({json:{user:{name:'Fixture',email}}}));
 await page.route('**/api/progress?action=progress',async route=>{
  if(route.request().method()==='GET')return route.fulfill({json:state});
  if(unavailable)return route.fulfill({status:503,json:{error:'fixture unavailable'}});
  const body=route.request().postDataJSON();
  if(body.email!==email||body.revision!==state.revision)return route.fulfill({status:409,json:{error:'fixture conflict'}});
  state={progress:body.progress,revision:state.revision+1,email};
  return route.fulfill({json:{ok:true,revision:state.revision,xp:state.progress.xp}});
 });
 return {state:()=>state,unavailable:value=>{unavailable=value;},advance:()=>{state={...state,revision:state.revision+1};}};
}
async function profile(page){
 await page.goto('/');
 await expect(page.getByRole('button',{name:'Hồ sơ tài khoản'})).toBeVisible();
 await page.getByRole('button',{name:'Hồ sơ tài khoản'}).click();
 await expect(page.getByLabel('Mục tiêu học tập mỗi ngày')).toHaveValue('20');
}
test('production-mode sync UI retries after simulated API outage',async({page})=>{
 const api=await mockApi(page);await profile(page);api.unavailable(true);
 await page.getByLabel('Mục tiêu học tập mỗi ngày').selectOption('60');
 await expect(page.getByText('Tiến độ đang chờ đồng bộ.')).toBeVisible();
 await expect.poll(()=>page.evaluate(async()=>{const {readSnapshot}=await import('/src/utils/offline-store.js');return (await readSnapshot({email:'ui-fixture@example.test'}))?.progress.dailyGoal;})).toBe(60);
 expect(api.state().progress.dailyGoal).toBe(20);
 api.unavailable(false);
 await page.getByRole('button',{name:'Thử đồng bộ lại'}).click();
 await expect.poll(()=>api.state().progress.dailyGoal,{timeout:15000}).toBe(60);
 await expect(page.getByText('Tiến độ đang chờ đồng bộ.')).toHaveCount(0);
});
test('production-mode conflict preserves local copy and accepts explicit server version',async({page})=>{
 const api=await mockApi(page);await profile(page);api.advance();
 await page.getByLabel('Mục tiêu học tập mỗi ngày').selectOption('60');
 await expect(page.getByText(/Có hai phiên bản tiến độ/)).toBeVisible();
 expect(api.state().progress.dailyGoal).toBe(20);
 await page.getByRole('button',{name:'Dùng bản máy chủ (giữ bản sao)'}).click();
 await expect(page.getByLabel('Mục tiêu học tập mỗi ngày')).toHaveValue('20');
 expect(await page.evaluate(()=>Object.keys(localStorage).some(key=>key.includes(':recovery:')))).toBe(true);
});
