import {defineConfig} from 'vite';
import instrument from 'istanbul-lib-instrument';
const {createInstrumenter}=instrument;
export default defineConfig(()=>{
 if(process.env.LINGUA_REACT_COVERAGE!=='1')return {};
 return {plugins:[{name:'lingua-react-source-coverage',enforce:'pre',transform(code,id){
  const path=id.split('?')[0].replaceAll('\\','/');
  if(!path.includes('/src/')||!path.endsWith('.jsx'))return null;
  const instrumenter=createInstrumenter({esModules:true,compact:false,produceSourceMap:true,parserPlugins:["jsx","importMeta","topLevelAwait"]});
  const output=instrumenter.instrumentSync(code,path);
  return {code:output,map:instrumenter.lastSourceMap()};
 }}]};
});
