export async function storedProgress(page,email=null){
 return page.evaluate(async email=>{
  const key='current:'+(email||'@guest');
  const db=await new Promise((resolve,reject)=>{const req=indexedDB.open('lingua-offline-v1',1);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
  try{return await new Promise((resolve,reject)=>{const req=db.transaction('records','readonly').objectStore('records').get(key);req.onsuccess=()=>resolve(req.result?.progress??null);req.onerror=()=>reject(req.error);});}finally{db.close();}
 },email);
}
