import {isIP} from 'node:net';
export function trustedClientIp(req){
 const raw=process.env.VERCEL==='1'?req.headers?.['x-vercel-forwarded-for']:req.socket?.remoteAddress;
 if(typeof raw!=='string')return null;
 const ip=raw.trim();
 return isIP(ip)?ip:null;
}
