// Run every CPU fixture in its own process. Many install a mock DOM or
// replace the active world, so sharing an ES module cache is unsafe.
import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const tests=['check_script.mjs',...readdirSync(new URL('./',import.meta.url))
  .filter(name=>/^test_.*\.mjs$/.test(name)).sort()];
const failed=[];
for(const name of tests){
  console.log('\n--- '+name);
  const task=spawnSync(process.execPath,['tools/'+name],{cwd:root,stdio:'inherit'});
  if(task.error)throw task.error;
  if(task.status!==0)failed.push(name);
}
console.log('\nPassed '+(tests.length-failed.length)+' of '+tests.length+' scripts.');
if(failed.length){
  console.error('Failed scripts',failed.join(', '));
  process.exitCode=1;
}
