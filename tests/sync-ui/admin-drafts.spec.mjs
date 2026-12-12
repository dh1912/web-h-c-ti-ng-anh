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

test('editor loads indexed content, edits vocabulary and restores a prior revision',async({page})=>{
 const unit={id:'A1-U1',title:'Original title',track:'general',band:'A1',vocabulary:25,exercises:15,phraseExamples:1};
 const base={unitId:unit.id,baseDigest:'a'.repeat(64),vocabulary:[['hello','/həˈləʊ/','xin chào','Hello!']],exercises:[{type:'choice',prompt:'I ___ Linh.',options:['am','is','are'],answer:'am'},{type:'fill',prompt:'She ___ my friend.',answer:'is'}]};
 const oldContent={baseDigest:base.baseDigest,vocabulary:[{index:0,ipa:'/həˈləʊ/',meaning:'old meaning',example:'Hello!'}],exercises:[{index:0,prompt:'I ___ Linh.',answer:'am',options:['am','is','are']},{index:1,prompt:'She ___ my friend.',answer:'is',acceptedAnswers:[]}]};
 let latest=null;const saved=[];
 await page.route('**/api/**',async route=>{
  const action=new URL(route.request().url()).searchParams.get('action');
  if(action==='session')return route.fulfill({json:{user:{name:'Editor',email}}});
  if(action==='progress')return route.fulfill({json:{email,revision:0,progress:null}});
  if(action==='admin-curriculum')return route.fulfill({json:{units:[unit],entries:25,distinct:25,exercises:15,drafts:latest?[latest]:[]}});
  if(action==='admin-curriculum-base')return route.fulfill({json:{base}});
  if(action==='admin-curriculum-draft'){
   const body=route.request().postDataJSON();saved.push(body);
   latest={unitId:body.unitId,revision:body.revision+1,title:body.title,note:body.note,content:body.content};
   return route.fulfill({json:{draft:latest}});
  }
  if(action==='admin-curriculum-history')return route.fulfill({json:{history:[{revision:0,title:'Old title',note:'Old note',content:oldContent}]}});
  return route.fulfill({status:404,json:{error:'Fixture only'}});
 });
 await page.goto('/');await page.getByRole('button',{name:'Hồ sơ tài khoản'}).click();
 await page.getByRole('button',{name:'Mở báo cáo quản trị'}).click();
 await page.getByRole('button',{name:'Biên tập A1-U1'}).click();
 await page.getByRole('button',{name:'Mở biên tập nội dung'}).click();
 const editor=page.getByLabel('JSON đề xuất nội dung');
 await expect(editor).toBeVisible();
 const initial=JSON.parse(await editor.inputValue());
 expect(initial.vocabulary).toHaveLength(1);expect(initial.exercises).toHaveLength(2);
 expect(initial.exercises[0].options).toEqual(['am','is','are']);
 expect(initial.exercises[1].acceptedAnswers).toEqual([]);
 initial.vocabulary[0].meaning='edited meaning';
 await editor.fill(JSON.stringify(initial,null,2));
 await page.getByLabel('Ghi chú biên tập').fill('Content checked');
 await page.getByRole('button',{name:'Lưu bản nháp'}).click();
 await expect(page.getByText('Đã lưu bản nháp. Giáo trình đang học chưa thay đổi.')).toBeVisible();
 expect(saved[0].content.vocabulary[0].meaning).toBe('edited meaning');
 await page.getByRole('button',{name:'Xem lịch sử phiên bản'}).click();
 await page.getByRole('button',{name:'Nạp phiên bản 0'}).click();
 await expect(page.getByLabel('Tiêu đề đề xuất')).toHaveValue('Old title');
 const restored=JSON.parse(await editor.inputValue());
 expect(restored.vocabulary[0].meaning).toBe('old meaning');
 await page.getByRole('button',{name:'Lưu bản nháp'}).click();
 expect(saved[1].content.vocabulary[0].meaning).toBe('old meaning');
 expect(saved[1].revision).toBe(1);
});
