// Log request outcomes only. No account IDs, query strings, cookies, body or secrets.
export function observeHandler(name,handler,{enabled=()=>process.env.LINGUA_REQUEST_LOGS==='true',write=record=>console.log(JSON.stringify(record)),clock=()=>performance.now()}={}){
 return async function observed(req,res){
  if(enabled()&&typeof res.once==='function'){
   const start=clock();
   res.once('finish',()=>{try{write({event:'lingua.http',service:name,method:['GET','POST','PUT','DELETE','HEAD'].includes(req.method)?req.method:'OTHER',status:res.statusCode,durationMs:Math.max(0,Math.round(clock()-start))});}catch{/* monitoring cannot break a response */}});
  }
  return handler(req,res);
 };
}
