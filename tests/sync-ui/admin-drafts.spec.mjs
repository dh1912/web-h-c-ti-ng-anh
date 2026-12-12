import {test,expect} from '../helpers/coverage-fixture.mjs';
const email='editor@example.test';
test('verified editor can save a draft, recover from conflict and reload latest version',async({page})=>{
 let latest=null,conflict=false;
 const unit={id:'A1-U1',title:'Original title',track:'general',band:'A1',vocabulary:25,exercises:15,phraseExamples:1};
 await page.route('**/api/**',async route=>{
  const action=new URL(route.request().url()).searchParams.get('action');
  if(action==='session')return route.fulfill({json:{user:{name:'Editor',email}}});
  if(action==='progress')return route.fulfill({json:{email,revision:0,progress:null}});
  if(action==='admin-curriculum')return route.fulfill({json:{units:[unit],entries:25,distinct:25,exercises:15,drafts:latest?[latest]:[]}});
  if(action==='admin-curriculum-draft'){
   const body=route.request().postDataJSON();expect(body.email).toBe(email);
   if(conflict){conflict=false;return route.fulfill({status:409,json:{error:'Bản nháp đã thay đổi.'}});}
   latest={unitId:body.unitId,title:body.title,note:body.note,revision:body.revision+1};
   return route.fulfill({json:{draft:latest}});
  }
  return route.fulfill({status:404,json:{error:'Fixture only'}});
 });
 await page.goto('/');await page.getByRole('button',{name:'Hồ sơ tài khoản'}).click();
 const open=page.getByRole('button',{name:'Mở báo cáo quản trị'});
 await open.click();
 await page.getByLabel('Lọc unit quản trị').fill('missing');
 await expect(page.getByRole('button',{name:'Biên tập A1-U1'})).toHaveCount(0);
 await page.getByLabel('Lọc unit quản trị').fill('A1');
 await page.getByRole('button',{name:'Biên tập A1-U1'}).click();
 await expect(page.getByRole('button',{name:'Lưu bản nháp'})).toBeDisabled();
 await page.getByLabel('Tiêu đề đề xuất').fill('Proposed title');
 await page.getByLabel('Ghi chú biên tập').fill('Review examples');
 await page.getByRole('button',{name:'Lưu bản nháp'}).click();
 await expect(page.getByText('Đã lưu bản nháp. Giáo trình đang học chưa thay đổi.')).toBeVisible();
 await expect(page.getByText('Bản nháp A1-U1 · Phiên bản 1')).toBeVisible();
 await expect(page.getByRole('rowheader',{name:'A1-U1 – Original title'})).toBeVisible();
 conflict=true;
 await page.getByLabel('Ghi chú biên tập').fill('Second proposal');
 await page.getByRole('button',{name:'Lưu bản nháp'}).click();
 await expect(page.getByRole('alert')).toContainText('Bản nháp đã thay đổi.');
 await expect(page.getByLabel('Ghi chú biên tập')).toHaveValue('Second proposal');
 await page.getByRole('button',{name:'Đóng bản nháp'}).click();
 await open.click();await page.getByRole('button',{name:'Biên tập A1-U1'}).click();
 await expect(page.getByLabel('Ghi chú biên tập')).toHaveValue('Review examples');
});

test('reviewer sees saved revision, history and approved proposal preview',async({page})=>{
 const unit={id:'A1-U1',title:'Original title',track:'general',band:'A1',vocabulary:25,exercises:15,phraseExamples:1};
 let latest={unitId:unit.id,revision:2,title:'Saved proposal',note:'Editorial note',decision:null};
 await page.route('**/api/**',async route=>{
  const action=new URL(route.request().url()).searchParams.get('action');
  if(action==='session')return route.fulfill({json:{user:{name:'Reviewer',email}}});
  if(action==='progress')return route.fulfill({json:{email,revision:0,progress:null}});
  if(action==='admin-curriculum')return route.fulfill({json:{units:[unit],entries:25,distinct:25,exercises:15,drafts:[latest],canReview:true}});
  if(action==='admin-curriculum-review'){
   const body=route.request().postDataJSON();expect(body.revision).toBe(2);expect(body.email).toBe(email);
   latest={...latest,decision:body.decision,reason:body.reason};return route.fulfill({json:{review:latest}});
  }
  if(action==='admin-curriculum-history')return route.fulfill({json:{history:[latest]}});
  if(action==='admin-curriculum-export')return route.fulfill({json:{format:'lingua-editorial-proposals-v1',proposals:latest.decision==='approved'?[latest]:[]}});
  return route.fulfill({status:404,json:{error:'Fixture only'}});
 });
 await page.goto('/');await page.getByRole('button',{name:'Hồ sơ tài khoản'}).click();
 await page.getByRole('button',{name:'Mở báo cáo quản trị'}).click();
 await page.getByRole('button',{name:'Biên tập A1-U1'}).click();
 await expect(page.getByText('Tiêu đề đã lưu: Saved proposal')).toBeVisible();
 await expect(page.getByRole('button',{name:'Phê duyệt bản đã lưu'})).toBeDisabled();
 await page.getByRole('button',{name:'Xem lịch sử phiên bản'}).click();
 await expect(page.getByText('Phiên bản 2: Saved proposal')).toBeVisible();
 await page.getByLabel('Lý do quyết định').fill('Checked proposal');
 await page.getByRole('button',{name:'Phê duyệt bản đã lưu'}).click();
 await expect(page.getByText('Đã lưu quyết định duyệt. Chưa xuất bản.')).toBeVisible();
 await expect(page.getByText('Phiên bản đã lưu: 2 · Đã duyệt')).toBeVisible();
 await page.getByRole('button',{name:'Xem gói đề xuất đã duyệt'}).click();
 await expect(page.getByLabel('Gói đề xuất JSON')).toHaveValue(/Saved proposal/);
 await expect(page.getByRole('rowheader',{name:'A1-U1 – Original title'})).toBeVisible();
});
