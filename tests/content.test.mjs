import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
function* walk(dir){for(const entry of readdirSync(dir,{withFileTypes:true})){const p=join(dir,entry.name);if(entry.isDirectory())yield*walk(p);else yield p;}}
test('all text assets are valid UTF-8 and free of common encoding corruption',()=>{
 for(const p of [...walk('src'),...walk('api'),...walk('server'),...walk('public'),'index.html']){
  if(!/\.(jsx?|mjs|css|json|html|webmanifest|svg)$/.test(p))continue;
  const text=new TextDecoder('utf-8',{fatal:true}).decode(readFileSync(p));
  assert.ok(!text.includes(String.fromCharCode(0)),p);
  assert.doesNotMatch(text,/\uFFFD|Ã[\u0080-\u00BF]|Â[\u0080-\u00BF]|á[º»]|Ä[\u0080-\u00BF]|Æ[\u0080-\u00BF]|â[€™œ]/,p);
 }
});
test('course catalog integrity: 120 units, at least 2400 distinct headwords, 1800 exercises',()=>{
 const ids=new Set(),headwords=new Set();let vocabulary=0,exercises=0;
 for(const p of ['src/data/course.json','src/data/it-course.json']){
  const c=JSON.parse(readFileSync(p,'utf8'));assert.deepEqual(c.levels.map(l=>l.id),['A1','A2','B1','B2','C1','C2']);
  for(const l of c.levels)for(const u of l.units){
   assert.ok(!ids.has(u.id),u.id);ids.add(u.id);assert.ok(u.title&&u.theme&&u.grammar.title&&u.grammar.explanation);
   assert.ok(u.vocabulary.length>=(u.id.endsWith("-U10")?41:/-U[89]$/.test(u.id)?42:u.id.endsWith("-U3")?5:/-U[67]$/.test(u.id)?15:10));assert.equal(u.exercises.length,/-U(?:8|9|10)$/.test(u.id)?35:u.id.endsWith("-U7")?15:5);
   for(const w of u.vocabulary){assert.equal(w.length,4);assert.ok(w.every(x=>typeof x==='string'&&x.trim()));vocabulary++;headwords.add(w[0].normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' '));}
   for(const e of u.exercises){assert.ok(['choice','fill','order','listening'].includes(e.type));assert.ok(e.prompt&&e.answer);if(e.type==='choice')assert.ok(e.options.includes(e.answer));exercises++;}
  }
 }
 assert.equal(ids.size,120);assert.equal(vocabulary,3254);assert.equal(headwords.size,2467);assert.equal(exercises,1800);
});
