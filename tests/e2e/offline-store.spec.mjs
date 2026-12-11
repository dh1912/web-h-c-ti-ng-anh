import {test,expect} from '../helpers/coverage-fixture.mjs';
test('IndexedDB retains pending learning work across reload',async({page,context})=>{
 await page.goto('/');
 const data=await page.evaluate(async()=>{
  const {queueLesson,persistSnapshot}=await import('/src/utils/offline-store.js');
  const {initialProgress}=await import('/src/utils/progress.js');
  const account={email:'browser-fixture@example.test'},attemptId=crypto.randomUUID();
  await queueLesson(account,{attemptId,unitId:'A1-U1',answers:['a','b','c','d','e']});
  await persistSnapshot(account,{email:account.email,revision:2,progress:{...initialProgress,studyMinutes:15},writer:'browser',updatedAt:Date.now()});
  return {account,attemptId};
 });
 await context.setOffline(true);
 await context.setOffline(false);
 await page.reload();
 const recovered=await page.evaluate(async({account})=>{
  const {listQueuedLessons,readSnapshot}=await import('/src/utils/offline-store.js');
  return {lessons:await listQueuedLessons(account),snapshot:await readSnapshot(account),other:await listQueuedLessons({email:'another-fixture@example.test'})};
 },data);
 expect(recovered.lessons).toHaveLength(1);
 expect(recovered.lessons[0].attemptId).toBe(data.attemptId);
 expect(recovered.snapshot.progress.studyMinutes).toBe(15);
 expect(recovered.other).toHaveLength(0);
});
