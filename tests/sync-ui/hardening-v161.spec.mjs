import {test,expect} from '../helpers/coverage-fixture.mjs';
import general from '../../src/data/course.json' with {type:'json'};
import {storedProgress} from '../helpers/browser-storage.mjs';
const email='v161-fixture@example.test';
const initial={xp:0,streak:0,lastStudyDate:null,studyDays:[],studyMinutes:0,dailyMinutes:{},dailyGoal:20,level:'A1',completedUnits:[],unitScores:{},learnedWords:[],reviews:{},placementLevel:null,placementCompleted:false,scores:[],rewardedExercises:{}};
async function fixture(page,{guest=false,sessionError=false,progressError=false}={}){
 let session=guest?null:{name:'Fixture',email},state={progress:structuredClone(initial),revision:1,email},failSession=sessionError,failProgress=progressError,gradeDown=false,gradeIds=[];
 await page.route('**/api/**',async route=>{
  const url=new URL(route.request().url()),action=url.searchParams.get('action');
  if(action==='session')return route.fulfill(failSession?{status:503,json:{error:'fixture unavailable'}}:session?{json:{user:session}}:{status:401,json:{}});
  if(action==='progress'){
   if(failProgress)return route.fulfill({status:503,json:{}});
   if(route.request().method()==='GET')return route.fulfill({json:state});
   const data=route.request().postDataJSON();if(data.revision!==state.revision)return route.fulfill({status:409,json:{}});
   state={...state,revision:state.revision+1,progress:data.progress};return route.fulfill({json:{revision:state.revision,progress:state.progress}});
  }
  if(action==='email-status')return route.fulfill({json:{verified:false,configured:false}});
  if(action==='devices')return route.fulfill({json:{devices:[{id:'fixture-current',label:'Thiết bị mô phỏng',createdAt:'2026-12-11T00:00:00Z',current:true}]}});
  if(action==='admin-curriculum')return route.fulfill({status:403,json:{error:'Bạn không có quyền xem báo cáo quản trị.'}});
  if(action==='lesson-grade'){
   const body=route.request().postDataJSON();gradeIds.push(body.attemptId);
   return route.fulfill(gradeDown?{status:503,json:{error:'fixture offline'}}:{json:{score:100,xp:75}});
  }
  if(action==='exam-start')return route.fulfill({json:{examId:'fixture',expiresAt:new Date(Date.now()+60000).toISOString(),bankMode:'sample',questions:Array.from({length:6},(_,id)=>({id,prompt:'Fixture question '+id,options:['First','Second']}))}});
  if(action==='exam-submit')return route.fulfill({json:{score:100,total:6}});
  if(action==='logout'){session=null;return route.fulfill({json:{ok:true}});}
  return route.fulfill({status:404,json:{error:'Fixture route not implemented'}});
 });
 return {recoverSession:()=>{failSession=false;},recoverProgress:()=>{failProgress=false;},setGradeDown:v=>{gradeDown=v;},gradeIds,state:()=>state};
}
const profile=async page=>{await page.getByRole('button',{name:'Hồ sơ tài khoản'}).click();await expect(page.getByRole('heading',{name:'Bảo mật tài khoản'})).toBeVisible();};
test('account settings display read-only status, local validation and denied admin access',async({page})=>{
 await fixture(page);await page.goto('/');await profile(page);
 await page.getByRole('button',{name:'Tạo mã khôi phục một lần'}).click();
 await expect(page.getByText('Nhập mật khẩu hiện tại.',{exact:true})).toBeVisible();
 await page.getByLabel('Mật khẩu hiện tại',{exact:true}).fill('fixture-only');
 await page.getByLabel('Mật khẩu mới',{exact:true}).fill('fixture-one');
 await page.getByLabel('Xác nhận mật khẩu mới',{exact:true}).fill('fixture-two');
 await page.getByRole('button',{name:'Đổi mật khẩu',exact:true}).click();
 await expect(page.getByText('Mật khẩu mới hoặc xác nhận chưa hợp lệ.')).toBeVisible();
 await page.getByRole('button',{name:'Kiểm tra xác minh email'}).click();
 await expect(page.getByText('Dịch vụ gửi email chưa được cấu hình.')).toBeVisible();
 await page.getByRole('button',{name:'Xem phiên đăng nhập'}).click();
 await expect(page.getByText('Thiết bị mô phỏng')).toBeVisible();
 await expect(page.getByRole('button',{name:'Thu hồi phiên'})).toHaveCount(0);
 await page.getByRole('button',{name:'Mở báo cáo quản trị'}).click();
 await expect(page.getByText('Bạn không có quyền xem báo cáo quản trị.')).toBeVisible();
});
test('session outage and progress outage recover without silently using another owner',async({page})=>{
 const api=await fixture(page,{sessionError:true,progressError:true});
 await page.goto('/');await expect(page.getByText('Chưa kết nối được máy chủ.',{exact:true})).toBeVisible();
 api.recoverSession();await page.getByRole('button',{name:'Kiểm tra lại kết nối'}).click();
 await expect(page.getByRole('button',{name:'Hồ sơ tài khoản'})).toBeVisible();
 await expect(page.getByText('Chưa kết nối được máy chủ.',{exact:true})).toBeVisible();
 api.recoverProgress();await page.getByRole('button',{name:'Kiểm tra lại kết nối'}).click();
 await expect(page.getByText('Chưa kết nối được máy chủ.',{exact:true})).toHaveCount(0);
 await profile(page);await expect(page.getByLabel('Mục tiêu học tập mỗi ngày')).toHaveValue('20');
});
test('recovery dialog navigation is accessible without submitting any recovery request',async({page})=>{
 await fixture(page,{guest:true});await page.goto('/');
 await page.getByRole('button',{name:'Mở đăng nhập'}).click();
 await page.getByRole('button',{name:'Quên mật khẩu? Dùng mã khôi phục'}).click();
 const dialog=page.getByRole('dialog',{name:'Khôi phục tài khoản'});
 await expect(dialog).toBeVisible();await dialog.getByLabel('Phương thức').selectOption('email');
 await expect(dialog.getByRole('button',{name:'Gửi mã qua email'})).toBeDisabled();
 await dialog.getByRole('button',{name:'Quay lại đăng nhập'}).click();
 await expect(page.getByRole('dialog',{name:'Chào mừng trở lại'})).toBeVisible();
});
test('independent exam selection submits only choices and shows score',async({page})=>{
 await fixture(page);await page.goto('/');await profile(page);
 await page.getByLabel('Chương trình kiểm tra').selectOption('it');
 await page.getByLabel('Cấp độ kiểm tra').selectOption('A1');
 await page.getByRole('button',{name:'Bắt đầu kiểm tra độc lập'}).click();
 await expect(page.getByText('Ngân hàng mẫu công khai – luyện đánh giá')).toBeVisible();
 await expect(page.getByRole('button',{name:'Nộp bài kiểm tra'})).toBeDisabled();
 // Radios omit value attributes, so select the first option of each fieldset.
 for(const fieldset of await page.locator('.exam-questions fieldset').all())await fieldset.getByRole('radio').first().check();
 await page.getByRole('button',{name:'Nộp bài kiểm tra'}).click();
 await expect(page.getByText('Điểm xác minh: 100% (6 câu).')).toBeVisible();
});
for(const outage of [false,true])test('verified lesson '+(outage?'queues on outage and replays with unchanged attempt identifier':'persists online before acknowledgement'),async({page})=>{
 const api=await fixture(page);await page.goto('/');await profile(page);
 api.setGradeDown(outage);
 await page.locator('.main-nav').getByRole('button',{name:'Trang chủ',exact:true}).click();
 await page.getByRole('textbox',{name:'Tìm kiếm bài học'}).fill('Hello, nice to meet you');
 await page.locator('.search-results button').first().click();
 await page.getByRole('button',{name:'Luyện tập',exact:true}).click();
 const u=general.levels[0].units[0];
 for(const e of u.exercises){if(e.type==='choice')await page.getByRole('button',{name:e.answer,exact:true}).click();else await page.locator('.exercise-input').fill(e.answer);await page.getByRole('button',{name:'Kiểm tra',exact:true}).click();await page.getByRole('button',{name:'Câu tiếp theo',exact:true}).click();}
 await expect.poll(()=>api.gradeIds.length).toBeGreaterThan(0);
 if(outage){await expect.poll(()=>page.evaluate(async email=>{const {listQueuedLessons}=await import('/src/utils/offline-store.js');return (await listQueuedLessons({email})).length;},email)).toBe(1);
 await expect.poll(()=>storedProgress(page,email).then(p=>p?.xp)).toBe(0);
 api.setGradeDown(false);
 await page.evaluate(()=>window.dispatchEvent(new Event('online')));}
 await expect.poll(()=>storedProgress(page,email).then(p=>p?.unitScores?.['A1-U1']),{timeout:25000}).toBe(100);
 await expect.poll(()=>page.evaluate(async email=>{const {listQueuedLessons}=await import('/src/utils/offline-store.js');return (await listQueuedLessons({email})).length;},email)).toBe(0);
 expect(new Set(api.gradeIds).size).toBe(1);
});
