import {defineConfig} from 'vite';
import instrument from 'istanbul-lib-instrument';
const {createInstrumenter}=instrument;
const build={rolldownOptions:{output:{manualChunks(id){
 const normalized=id.replaceAll('\\','/');
 if(normalized.includes('/src/data/course.json'))return 'course-general';
 if(normalized.includes('/src/data/it-course.json'))return 'course-it';
 if(normalized.includes('/src/data/extended-skills.json')||normalized.includes('/src/data/skill-scenarios.json')||normalized.includes('/src/data/placement-bank.js')||normalized.includes('/src/data/cheatsheet.json'))return 'curriculum-extra';
 if(normalized.includes('/node_modules/'))return 'vendor';
}}}};
export default defineConfig(()=>{
 if(process.env.LINGUA_REACT_COVERAGE!=='1')return {build};
 return {build,plugins:[{name:'lingua-react-source-coverage',enforce:'pre',transform(code,id){
  const path=id.split('?')[0].replaceAll('\\','/');
  if(!path.includes('/src/')||!path.endsWith('.jsx'))return null;
  const instrumenter=createInstrumenter({esModules:true,compact:false,produceSourceMap:true,parserPlugins:["jsx","importMeta","topLevelAwait"]});
  const output=instrumenter.instrumentSync(code,path);
  return {code:output,map:instrumenter.lastSourceMap()};
 }}]};
});
