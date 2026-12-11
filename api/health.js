import {observeHandler} from '../server/observe.js';
import {neon} from '@neondatabase/serverless';
export function createHealthHandler({configured=()=>Boolean(process.env.DATABASE_URL),getSql=()=>neon(process.env.DATABASE_URL)}={}){
 return async function health(req,res){
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Type','application/json; charset=utf-8');
  const respond=(status,body)=>{res.statusCode=status;res.end(JSON.stringify(body));};
  if(req.method!=='GET')return respond(405,{status:'method-not-allowed'});
  if(!configured())return respond(503,{status:'not-ready',database:'not-configured'});
  try{
   const sql=getSql();
   const rows=await sql`SELECT to_regclass('public.users') IS NOT NULL AND to_regclass('public.learning_progress') IS NOT NULL AND to_regclass('public.exam_sessions') IS NOT NULL AND to_regclass('public.email_tokens') IS NOT NULL AND to_regclass('public.study_sessions') IS NOT NULL AND to_regclass('public.exercise_attempts') IS NOT NULL AND to_regclass('public.placement_attempts') IS NOT NULL AND to_regclass('public.vocabulary_reviews') IS NOT NULL AND to_regclass('public.learning_awards') IS NOT NULL AND to_regclass('public.xp_baselines') IS NOT NULL AND to_regclass('public.lesson_attempts') IS NOT NULL AS ready`;
   if(!rows[0]?.ready)return respond(503,{status:'not-ready',database:'migration-required'});
   return respond(200,{status:'ok',database:'ready'});
  }catch{return respond(503,{status:'not-ready',database:'unavailable'});}
 };
}
export default observeHandler('health',createHealthHandler());
