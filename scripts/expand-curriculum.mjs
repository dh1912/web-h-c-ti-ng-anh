import fs from 'node:fs';
import assert from 'node:assert/strict';
import {dictionary} from 'cmu-pronouncing-dictionary';
import {normalizeAnswer,matchesAnswer} from '../src/utils/answer-matching.js';
const overrides={
  "lunchbox": "ˈlʌntʃˌbɑks",
  "suncream": "ˈsʌnˌkɹim",
  "indirectness": "ˌɪndəˈɹɛktnəs",
  "counterexample": "ˈkaʊntɚɪɡˌzæmpəl",
  "focalization": "ˌfoʊkələˈzeɪʃən",
  "metonymy": "məˈtɑnəmi",
  "polysemy": "pəˈlɪsəmi",
  "denotation": "ˌdinəˈteɪʃən",
  "implicature": "ˈɪmplɪkətʃɚ",
  "ellipsis": "ɪˈlɪpsɪs",
  "nominalization": "ˌnɑmənələˈzeɪʃən",
  "intertextuality": "ˌɪntɚtɛkstʃuˈæləti",
  "foregrounding": "ˈfɔɹˌɡɹaʊndɪŋ",
  "hermeneutics": "ˌhɝməˈnutɪks",
  "webcam": "ˈwɛbˌkæm",
  "unmute": "ˌʌnˈmjut",
  "delimiter": "dɪˈlɪmətɚ",
  "whitespace": "ˈwaɪtˌspeɪs",
  "executable": "ɪɡˈzɛkjətəbəl",
  "verbose": "vɚˈboʊs",
  "changelog": "ˈtʃeɪndʒˌlɔɡ",
  "failover": "ˈfeɪlˌoʊvɚ",
  "minimization": "ˌmɪnəməˈzeɪʃən",
  "deduplication": "diˌdupləˈkeɪʃən",
  "backpressure": "ˈbækˌpɹɛʃɚ",
  "metadata": "ˈmɛtəˌdeɪtə",
  "idempotency": "ˌaɪdəmˈpoʊtənsi",
  "fanout": "ˈfænˌaʊt",
  "serialization": "ˌsɪɹiələˈzeɪʃən",
  "deserialization": "diˌsɪɹiələˈzeɪʃən",
  "outbox": "ˈaʊtˌbɑks",
  "classifier": "ˈklæsəˌfaɪɚ",
  "overfitting": "ˌoʊvɚˈfɪtɪŋ",
  "underfitting": "ˌʌndɚˈfɪtɪŋ",
  "regularization": "ˌɹɛɡjələɹəˈzeɪʃən",
  "hyperparameter": "ˌhaɪpɚpəˈɹæmətɚ",
  "interpretability": "ɪnˌtɝpɹətəˈbɪləti",
  "optimizer": "ˈɑptəˌmaɪzɚ",
  "cardinality": "ˌkɑɹdəˈnæləti",
  "materialization": "məˌtɪɹiələˈzeɪʃən",
  "auditability": "ˌɔdɪtəˈbɪləti",
  "recoverability": "ɹɪˌkʌvɚəˈbɪləti",
  "concurrency": "kənˈkɝənsi",
  "mutex": "ˈmjutɛks",
  "semaphore": "ˈsɛməˌfɔɹ",
  "atomicity": "ˌætəˈmɪsəti",
  "livelock": "ˈlaɪvˌlɑk",
  "serializability": "ˌsɪɹiələˈzaɪbɪləti",
  "linearizability": "ˌlɪniəɹəˈzaɪbɪləti",
  "postcondition": "ˌpoʊstkənˈdɪʃən",
  "nondeterminism": "ˌnɑndɪˈtɝmənɪzəm",
  "idempotence": "ˌaɪdəmˈpoʊtəns",
  "reproducibility": "ˌɹipɹəˌdusəˈbɪləti",
  "replicability": "ˌɹɛplɪkəˈbɪləti",
  "repeatability": "ɹɪˌpitəˈbɪləti",
  "randomization": "ˌɹændəməˈzeɪʃən",
  "confounder": "kənˈfaʊndɚ",
  "generalizability": "ˌdʒɛnəɹələˈzaɪbɪləti",
  "falsifiability": "ˌfɔlsəfaɪəˈbɪləti"
};
const phone={AA:'ɑ',AE:'æ',AH:'ʌ',AO:'ɔ',AW:'aʊ',AY:'aɪ',B:'b',CH:'tʃ',D:'d',DH:'ð',EH:'ɛ',ER:'ɝ',EY:'eɪ',F:'f',G:'ɡ',HH:'h',IH:'ɪ',IY:'i',JH:'dʒ',K:'k',L:'l',M:'m',N:'n',NG:'ŋ',OW:'oʊ',OY:'ɔɪ',P:'p',R:'ɹ',S:'s',SH:'ʃ',T:'t',TH:'θ',UH:'ʊ',UW:'u',V:'v',W:'w',Y:'j',Z:'z',ZH:'ʒ'};
const onset=new Set(['P R','B R','T R','D R','K R','G R','F R','TH R','SH R','P L','B L','K L','G L','F L','S L','S P','S T','S K','S M','S N','S W','S F','T W','K W','G W','P Y','B Y','M Y','F Y','V Y','K Y','HH Y','S P R','S T R','S K R','S P L','S K L','S K W']);
function ipa(word){
 if(overrides[word])return '/'+overrides[word]+'/';
 const raw=dictionary[word.toLowerCase()];assert.ok(raw,'Missing pronunciation: '+word);
 const tokens=raw.split(' '),nuclei=tokens.map((p,i)=>/[012]$/.test(p)?i:-1).filter(i=>i>=0);
 const marks=new Map();
 if(nuclei.length>1){for(let i=0;i<nuclei.length;i++){const n=nuclei[i],stress=tokens[n].slice(-1);if(stress==='0')continue;let start=0;if(i){const from=nuclei[i-1]+1,cluster=tokens.slice(from,n);let size=cluster.length?1:0;for(let len=Math.min(3,cluster.length);len>=2;len--)if(onset.has(cluster.slice(-len).join(' '))){size=len;break;}start=n-size;}marks.set(start,stress==='1'?'ˈ':'ˌ');}}
 return '/'+tokens.map((p,i)=>{const b=p.replace(/[012]$/,'');assert.ok(phone[b],'Unmapped phoneme: '+p);return (marks.get(i)||'')+(p==='AH0'?'ə':p==='ER0'?'ɚ':phone[b]);}).join('')+'/';
}
const files=['general-a','general-b','general-c','it-a','it-b','it-c'];
const specs=files.flatMap(n=>JSON.parse(fs.readFileSync('scripts/curriculum/'+n+'.json','utf8')));
assert.equal(specs.length,36);
const units=new Map();
const escapeReg=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const question=(skill,type,entry)=>{const [prompt,answer,options]=entry;return {skill,type,prompt,answer,...(options?{options}:{})};};
for(const spec of specs){
 const [id,title,theme,grammarTitle,explanation,examples,g1,g2,g3,passage,r1,r2,lexicon]=spec;
 const rows=lexicon.trim().split('\n').map(line=>line.split('|'));
 assert.equal(rows.length,id.endsWith('U10')?41:42,id);
 assert.equal(new Set(rows.map(r=>r[0])).size,rows.length,id);
 const vocabulary=rows.map(([term,meaning,context])=>{assert.ok(term&&meaning&&context&&new RegExp('(?<![\\p{L}\\p{N}])'+escapeReg(term)+'(?![\\p{L}\\p{N}])','iu').test(context),id+': '+term+' '+context);return [term,ipa(term),meaning,context];});
 const meaningChoice=(i)=>{const [word,,meaning,context]=vocabulary[i];const alternatives=[];for(let j=1;j<vocabulary.length&&alternatives.length<2;j++){const candidate=vocabulary[(i+j*7)%vocabulary.length]?.[2];if(candidate&&candidate!==meaning&&!alternatives.includes(candidate))alternatives.push(candidate);}assert.equal(alternatives.length,2);const options=[...alternatives];options.splice(i%3,0,meaning);return {skill:'vocabulary',type:'choice',prompt:'Chọn nghĩa của “'+word+'” trong cụm: '+context,options,answer:meaning};};
 const cloze=(i)=>{const [word,,meaning,context]=vocabulary[i];const re=new RegExp('(?<![\\p{L}\\p{N}])'+escapeReg(word)+'(?![\\p{L}\\p{N}])','giu');const hits=[...context.matchAll(re)];assert.equal(hits.length,1,id+': '+word);return {skill:'vocabulary',type:'fill',prompt:'Điền từ tiếng Anh (nghĩa: '+meaning+'): '+context.replace(re,'___'),answer:hits[0][0]};};
 const sentence=examples[0].replace(/[.!?]$/,'');const tokens=sentence.split(' ');const shuffled=[...tokens.slice(1),tokens[0]].join(' / ');
 const read=(entry)=>question('reading',entry[2]?'choice':'fill',['Đọc đoạn văn: '+passage+'\n'+entry[0],entry[1],entry[2]]);
 const listening=(prompt,answer)=>({skill:'listening',type:'listening',prompt,answer:answer.replace(/[.!?]$/,'')});
 const exercises=[question('grammar','choice',g1),question('grammar','fill',g2),meaningChoice(0),{skill:'writing',type:'order',prompt:'Sắp xếp: '+shuffled,answer:sentence},listening('Nghe và chép lại câu mẫu về chủ đề này.',examples[1]),
 ...Array.from({length:11},(_,i)=>meaningChoice(i+1)),...Array.from({length:15},(_,i)=>cloze(i+12)),question('grammar','fill',g3),read(r1),read(r2),listening('Nghe và chép lại câu đầu của đoạn tình huống.',passage.match(/^.*?[.!?](?=\s|$)/)?.[0]||passage)];
 assert.equal(exercises.length,35,id);
 assert.equal(new Set(exercises.map(e=>e.prompt)).size,35,id);
 for(const e of exercises){assert.ok(matchesAnswer(e.answer,e));if(e.type==='choice'){assert.equal(new Set(e.options.map(normalizeAnswer)).size,e.options.length,id);assert.ok(e.options.includes(e.answer),id);}}
 units.set(id,{id,title,theme,pronunciation:'General American (CMU-derived; specialist terms manually transcribed)',vocabulary,grammar:{title:grammarTitle,explanation,examples},exercises});
}
assert.equal(units.size,36);
const next=[];
for(const p of ['src/data/course.json','src/data/it-course.json']){
 const c=JSON.parse(fs.readFileSync(p,'utf8'));
 for(const l of c.levels){const prefix=(p.includes('it-course')?'IT-':'')+l.id;for(let n=8;n<=10;n++){const id=prefix+'-U'+n;const item=units.get(id);assert.ok(item,id);const existing=l.units.find(u=>u.id===id);if(existing){assert.deepEqual(existing,item,'Generated content differs for '+id);continue;}l.units.push(item);}assert.equal(l.units.length,10);}
 next.push([p,c]);
}
const total=next.flatMap(([,c])=>c.levels.flatMap(l=>l.units));
assert.equal(total.length,120);assert.equal(total.reduce((n,u)=>n+u.vocabulary.length,0),2400);assert.equal(total.reduce((n,u)=>n+u.exercises.length,0),1800);
for(const [p,c] of next)fs.writeFileSync(p,JSON.stringify(c,null,2)+'\n');
console.log('Generated and validated 120 units, 2400 vocabulary entries and 1800 graded exercises.');
