// Bounded JSON decoding for both the local server and hosted parsed request bodies.
export async function readJsonBody(req,maxBytes=1_000_000){
 if(req.body&&typeof req.body==='object'){
  if(Buffer.byteLength(JSON.stringify(req.body),'utf8')>maxBytes)throw Error('TOO_LARGE');
  return req.body;
 }
 const chunks=[];let size=0;
 for await(const chunk of req){
  const buffer=Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk);
  size+=buffer.length;if(size>maxBytes)throw Error('TOO_LARGE');
  chunks.push(buffer);
 }
 return size?JSON.parse(Buffer.concat(chunks).toString('utf8')):{};
}
