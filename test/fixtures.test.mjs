// SPDX-License-Identifier: MPL-2.0
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {unzipSync,strFromU8} from 'fflate';
const out=fileURLToPath(new URL('../docs/exercises/',import.meta.url));
const manifest=JSON.parse(await readFile(path.join(out,'manifest.json'),'utf8'));
const sha=b=>createHash('sha256').update(b).digest('hex');
test('all 18 stand-alone practice SB3 assets and hashes',async()=>{
 assert.equal(manifest.variants.length,18);
 for(const v of manifest.variants){
   const b=await readFile(path.join(out,v.filename));assert.equal(b.length,v.bytes);assert.equal(sha(b),v.sha256);
   const archive=unzipSync(b),p=JSON.parse(strFromU8(archive['project.json']));
   assert.equal(p.targets.filter(t=>t.isStage).length,1);
   for(const t of p.targets)for(const a of [...t.costumes,...t.sounds]){
     assert.ok(archive[a.md5ext]);assert.equal(createHash('md5').update(archive[a.md5ext]).digest('hex'),a.assetId);
   }
 }
});
test('history fixtures have real commits and no remote; archive contains no path escapes',async()=>{
 assert.equal(manifest.history.length,3);
 for(const h of manifest.history){
  const b=await readFile(path.join(out,h.filename));assert.equal(sha(b),h.sha256);
  const z=unzipSync(b),dir=await mkdtemp(path.join(tmpdir(),'vibe-check-history-'));
  try{
    for(const [name,bytes] of Object.entries(z)){assert.ok(!path.isAbsolute(name)&&!name.split('/').includes('..'));const f=path.join(dir,name);await mkdir(path.dirname(f),{recursive:true});await writeFile(f,bytes);}
    const repo=path.join(dir,h.filename.replace('.zip',''));
    const git=(...args)=>execFileSync('git',['-C',repo,...args],{encoding:'utf8'}).trim();
    assert.equal(git('remote'),'');assert.equal(git('rev-parse','HEAD'),h.initialCommit);
    assert.equal(git('status','--porcelain'),'');git('fsck','--full','--no-reflogs');
    for(const c of Object.values(h.commits)){assert.equal(git('show','-s','--format=%P',c.commit),c.parents.join(' '));}
    assert.deepEqual(git('branch','--format=%(refname:short)').split('\n').sort(),h.branches.toSorted());
  }finally{await rm(dir,{recursive:true,force:true});}
 }
});
