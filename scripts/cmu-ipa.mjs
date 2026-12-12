import assert from 'node:assert/strict';
import {dictionary} from 'cmu-pronouncing-dictionary';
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
export function ipa(word){
 if(overrides[word])return '/'+overrides[word]+'/';
 const raw=dictionary[word.toLowerCase()];assert.ok(raw,'Missing pronunciation: '+word);
 const tokens=raw.split(' '),nuclei=tokens.map((p,i)=>/[012]$/.test(p)?i:-1).filter(i=>i>=0);
 const marks=new Map();
 if(nuclei.length>1){for(let i=0;i<nuclei.length;i++){const n=nuclei[i],stress=tokens[n].slice(-1);if(stress==='0')continue;let start=0;if(i){const from=nuclei[i-1]+1,cluster=tokens.slice(from,n);let size=cluster.length?1:0;for(let len=Math.min(3,cluster.length);len>=2;len--)if(onset.has(cluster.slice(-len).join(' '))){size=len;break;}start=n-size;}marks.set(start,stress==='1'?'ˈ':'ˌ');}}
 return '/'+tokens.map((p,i)=>{const b=p.replace(/[012]$/,'');assert.ok(phone[b],'Unmapped phoneme: '+p);return (marks.get(i)||'')+(p==='AH0'?'ə':p==='ER0'?'ɚ':phone[b]);}).join('')+'/';
}
