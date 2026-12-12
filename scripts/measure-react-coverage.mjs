import {sourceDigest} from './release-source-digest.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import instrument from 'istanbul-lib-instrument';
const {createInstrumenter}=instrument;
import coverage from 'istanbul-lib-coverage';
const {createCoverageMap}=coverage;
const folder='.react-coverage';fs.rmSync(folder,{recursive:true,force:true});fs.mkdirSync(folder+'/raw',{recursive:true});
const cli=path.resolve('node_modules/@playwright/test/cli.js');
for(const config of ['playwright.react-coverage.config.mjs','playwright.sync.config.mjs']){
 const run=spawnSync(process.execPath,[cli,'test','--config',config,'--output',folder+'/test-results/'+config,...(config==='playwright.react-coverage.config.mjs'?['--fully-parallel']:[])],{stdio:'inherit',env:{...process.env,LINGUA_REACT_COVERAGE:'1'}});
 if(run.status!==0)process.exit(run.status||1);
}
const map=createCoverageMap({});
function walk(dir){for(const entry of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,entry.name);if(entry.isDirectory())walk(p);else if(p.endsWith('.jsx')){const id=path.resolve(p).replaceAll('\\','/');const instrumenter=createInstrumenter({esModules:true,compact:false,produceSourceMap:true,parserPlugins:["jsx","importMeta","topLevelAwait"]});instrumenter.instrumentSync(fs.readFileSync(p,'utf8'),id);map.addFileCoverage(instrumenter.lastFileCoverage());}}}
walk('src');
const inputs=fs.readdirSync(folder+'/raw');let nonempty=0;
for(const f of inputs){const data=JSON.parse(fs.readFileSync(folder+'/raw/'+f,'utf8'));if(Object.keys(data).length)nonempty++;map.merge(data);}
if(!nonempty)throw Error('No browser coverage counters collected');
const summary=map.getCoverageSummary().toJSON();fs.writeFileSync(folder+'/summary.json',JSON.stringify({sourceDigest:sourceDigest(),scope:'All src JSX source files; demo and mocked production sync flows',summary,files:map.files().map(f=>({file:path.relative(process.cwd(),f),...map.fileCoverageFor(f).toSummary().toJSON()}))},null,2));console.log('React JSX source coverage',JSON.stringify(summary));
