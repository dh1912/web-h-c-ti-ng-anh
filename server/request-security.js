// Browser-origin guard for cookie-authenticated mutations.
export function requestOriginAllowed(req) {
  const headers=req.headers||{};
  if(headers['sec-fetch-site']==='cross-site')return false;
  const origin=headers.origin;
  if(!origin)return true; // non-browser clients and same-origin GETs
  try {
    const parsed=new URL(origin);
    const host=headers.host;
    return Boolean(host) && ['http:','https:'].includes(parsed.protocol) && parsed.host===host &&
      (req.method==='GET'||/^application\/json(?:\s*;|$)/i.test(headers['content-type']||''));
  }catch{return false;}
}
