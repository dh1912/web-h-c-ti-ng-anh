// Freeze legacy XP once, then derive new awards from verified attempts only.
const points = score => Math.floor(Math.max(0, Math.min(100, Number(score)||0))/20)*10 + (Number(score)>=70?25:0);
export function calculateVerifiedXp(baseline, rows) {
  const old=baseline||{};
  let total=Number.isSafeInteger(old.xp)&&old.xp>=0?old.xp:0;
  for(const row of rows){
    const id=row.unit_id, score=Number(row.score);
    const previouslyRewarded=Object.keys(old.rewardedExercises||{}).filter(k=>k.startsWith(id+':')&&old.rewardedExercises[k]===true).length*10;
    const legacyScore=Number(old.unitScores?.[id]||0);
    const credited=Math.max(points(legacyScore),Math.min(50,previouslyRewarded)+(old.completedUnits?.includes(id)?25:0));
    total+=Math.max(0,points(score)-credited);
  }
  return Math.min(total,100000000);
}
export async function readVerifiedXp(sql,userId,rows) {
  await sql`INSERT INTO xp_baselines(user_id,legacy_progress) SELECT ${userId},COALESCE((SELECT progress FROM learning_progress WHERE user_id=${userId}),'{}'::jsonb) ON CONFLICT (user_id) DO NOTHING`;
  const baseline=await sql`SELECT legacy_progress FROM xp_baselines WHERE user_id=${userId}`;
  const verified=rows??await sql`SELECT unit_id,MAX(score) AS score FROM lesson_attempts WHERE user_id=${userId} GROUP BY unit_id`;
  const awards=await sql`SELECT COALESCE(SUM(points),0) AS total FROM learning_awards WHERE user_id=${userId}`;
  return Math.min(100000000,calculateVerifiedXp(baseline[0]?.legacy_progress,verified)+Number(awards[0]?.total||0));
}
