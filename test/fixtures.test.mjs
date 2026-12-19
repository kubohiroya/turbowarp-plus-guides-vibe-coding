// SPDX-License-Identifier: MPL-2.0
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,mkdir,writeFile,rm,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {unzipSync,strFromU8} from 'fflate';
const out=fileURLToPath(new URL('../docs/exercises/',import.meta.url));
const manifest=JSON.parse(await readFile(path.join(out,'manifest.json'),'utf8'));
const sha=b=>createHash('sha256').update(b).digest('hex');
const bytes=filename=>readFile(path.join(out,filename));
const parse=b=>JSON.parse(strFromU8(b));
const gitEnv={...process.env,GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_CONFIG_COUNT:'0',LC_ALL:'C'};
// CI runner identity/environment must never mask missing author config in the ZIP.
for(const k of Object.keys(gitEnv))if(/^GIT_(AUTHOR_|COMMITTER_|CONFIG_(KEY_|VALUE_|PARAMETERS)|DIR$|WORK_TREE$|COMMON_DIR$|INDEX_FILE$|OBJECT_DIRECTORY$|ALTERNATE_OBJECT_DIRECTORIES$)/.test(k))delete gitEnv[k];
delete gitEnv.EMAIL;

test('all 21 stand-alone practice SB3 assets and hashes',async()=>{
 const expected=['base','six-stars','speed-8','overchange','review-overchange','enemy','spacing-50','sound','sound-blocking','sound-speed-8','sound-blocking-speed-8','timer-only','timer','timer-bad-end','timer-bad-reset','double-score','difficulty-stars','difficulty-time','end-screen','end-screen-overchange','asset-change'];
 assert.deepEqual(manifest.variants.map(v=>v.id).sort(),expected.sort());
 for(const v of manifest.variants){
   const b=await bytes(v.filename);assert.equal(b.length,v.bytes);assert.equal(sha(b),v.sha256);
   const archive=unzipSync(b),p=parse(archive['project.json']);
   assert.equal(p.targets.filter(t=>t.isStage).length,1);
   for(const t of p.targets)for(const a of [...t.costumes,...t.sounds]){
     assert.ok(archive[a.md5ext]);assert.equal(createHash('md5').update(archive[a.md5ext]).digest('hex'),a.assetId);
   }
 }
});

function verifyRules(files,prefix=''){
 // The two entry points contain or directly reference the same canonical rules.
 assert.ok(files[prefix+'AGENTS.md'],prefix+' AGENTS.md');
 assert.ok(files[prefix+'CLAUDE.md'],prefix+' CLAUDE.md');
 const rules=strFromU8(files[prefix+'AGENTS.md']);
 assert.match(strFromU8(files[prefix+'CLAUDE.md']),/AGENTS\.md/);
 assert.match(rules,/保存/);assert.match(rules,/停止/);
 assert.match(rules,/許可|承認/);assert.match(rules,/秘密|個人情報/);
 assert.match(rules,/push/);assert.match(rules,/merge/);
 assert.match(rules,/diff/);
 assert.match(rules,/@kubohiroya\/sb3-toolchain@0\.35\.3[^\n]*check/);
 assert.match(rules,/@kubohiroya\/sb3-toolchain@0\.35\.3[^\n]*build/);
}
test('source-folder archive: each project and asset matches SB3 and includes agent rules',async()=>{
 const zip=await bytes(manifest.sourceFolders.filename);
 assert.equal(sha(zip),manifest.sourceFolders.sha256);
 const folders=unzipSync(zip);
 for(const n of Object.keys(folders))assert.ok(!path.isAbsolute(n)&&!n.split('/').includes('..'));
 assert.deepEqual([...new Set(Object.keys(folders).map(n=>n.split('/')[0]))].sort(),manifest.variants.map(v=>v.id).sort());
 for(const v of manifest.variants){
   const prefix=v.id+'/';
   verifyRules(folders,prefix);
   const source=parse(folders[prefix+'sb3-source.json']);
   assert.equal(source.formatVersion,1);
   const sb3=unzipSync(await bytes(v.filename));
   assert.deepEqual(source.archiveEntries.toSorted(),Object.keys(sb3).toSorted(),v.id);
   for(const entry of source.archiveEntries){
     const file=entry==='project.json'?source.project:source.assetsDirectory+'/'+entry;
     assert.ok(folders[prefix+file],prefix+file);
     assert.deepEqual(folders[prefix+file],sb3[entry],prefix+file);
   }
   assert.deepEqual(parse(folders[prefix+source.embeddedExtensions]),{formatVersion:1,extensions:[]});
 }
});

test('history ZIPs have clean real commits, no remote and self-contained synthetic local identity',async()=>{
 assert.equal(manifest.history.length,3);
 for(const h of manifest.history){
  const b=await bytes(h.filename);assert.equal(sha(b),h.sha256);
  const z=unzipSync(b),dir=await mkdtemp(path.join(tmpdir(),'vibe-check-history-'));
  try{
    for(const [name,b] of Object.entries(z)){assert.ok(!path.isAbsolute(name)&&!name.split('/').includes('..'));const f=path.join(dir,name);await mkdir(path.dirname(f),{recursive:true});await writeFile(f,b);}
    const folder=h.filename.replace('.zip','');
    verifyRules(z,folder+'/');
    const repo=path.join(dir,folder);
    const git=(...args)=>execFileSync('git',['-C',repo,...args],{env:gitEnv,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
    assert.equal(git('config','--local','user.name'),'Fixture Author');
    assert.equal(git('config','--local','user.email'),'fixture@example.invalid');
    assert.equal(git('remote'),'');assert.equal(git('rev-parse','HEAD'),h.initialCommit);
    assert.equal(git('status','--porcelain'),'');git('fsck','--full','--no-reflogs');
    for(const c of Object.values(h.commits)){
     assert.equal(git('show','-s','--format=%P',c.commit),c.parents.join(' '));
     const f=manifest.variants.find(v=>v.id===c.fixture);
     const expected=parse(unzipSync(await bytes(f.filename))['project.json']);
     assert.deepEqual(JSON.parse(git('show',c.commit+':project.source.json')),expected);
    }
    assert.deepEqual(git('branch','--format=%(refname:short)').split('\n').sort(),h.branches.toSorted());
    const current=git('rev-parse','HEAD'),currentTree=git('rev-parse','HEAD^{tree}');
    if(folder==='history-alternatives'){
     for(const [branch,parent] of [['stars',current],['time',current]]){
      assert.equal(git('rev-parse',branch+'^'),parent);git('switch',branch);assert.equal(git('status','--porcelain'),'');
     }
     git('switch','main');
     const source=path.join(repo,'project.source.json'),dirty=await readFile(source,'utf8')+' ';
     await writeFile(source,dirty);
     assert.throws(()=>git('switch','stars'),'dirty working tree must be protected by Git');
     assert.equal(git('rev-parse','HEAD'),current);assert.equal(await readFile(source,'utf8'),dirty);
    }else{
     const history=git('log','--format=%H').split('\n');
     const previous=history[1],before=git('show',previous+':project.source.json');
     // Read-only past-version inspection: no branch, index or tree mutation.
     assert.notEqual(before,git('show','HEAD:project.source.json'));
     assert.equal(git('rev-parse','HEAD'),current);
     assert.equal(git('rev-parse','HEAD^{tree}'),currentTree);assert.equal(git('status','--porcelain'),'');
     // Restore as a new commit, using only the identity shipped in this ZIP.
     // This is local Git, not the Editor action or a real AI authorization test.
     git('restore','--source='+previous,'--staged','--worktree','--','.');
     git('commit','--no-verify','--no-gpg-sign','-m','R: restore previous practice version');
     const restored=git('rev-parse','HEAD');
     assert.notEqual(restored,current);assert.notEqual(restored,previous);
     assert.equal(git('rev-parse','HEAD^'),current);
     assert.equal(git('rev-parse','HEAD^{tree}'),git('rev-parse',previous+'^{tree}'));
     assert.equal(git('show','-s','--format=%an <%ae>','HEAD'),'Fixture Author <fixture@example.invalid>');
     assert.deepEqual(git('log','--format=%H').split('\n'),[restored,...history]);
     assert.equal(git('status','--porcelain'),'');assert.equal(git('remote'),'');
     git('fsck','--full','--no-reflogs');
    }
  }finally{await rm(dir,{recursive:true,force:true});}
 }
});

test('published exercise links and fixture names in lesson source refer to available artifacts',async()=>{
 const available=new Set([...manifest.variants.map(v=>v.filename),...manifest.history.map(h=>h.filename),manifest.sourceFolders.filename]);
 const root=fileURLToPath(new URL('../',import.meta.url));
 for(const dir of ['exercises/units','story/lessons']){
   for(const f of await readdir(path.join(root,dir))){
     if(!f.endsWith('.json')&&!f.endsWith('.k4.yml'))continue;
     const source=await readFile(path.join(root,dir,f),'utf8');
     // dist/practice.sb3 is an exercise output, never a distributed fixture.
     for(const name of source.match(/[-a-zA-Z0-9_]+\.(?:sb3|zip)\b/g)??[]){
       if(name==='practice.sb3')continue;
       assert.ok(available.has(name),f+' references missing practice artifact '+name);
     }
   }
 }
 const index=await readFile(path.join(out,'index.html'),'utf8');
 for(const name of available)assert.ok(index.includes('href="'+name+'"'),name+' not linked');
 assert.equal(manifest.evaluation,'evaluation.md');
 assert.ok(index.includes('href="evaluation.md"'));
 assert.deepEqual(await bytes('evaluation.md'),await readFile(path.join(root,'exercises/evaluation.md')));
});
