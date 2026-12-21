// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {unzipSync,strFromU8} from 'fflate';
import {readCourse,combineCourse,sectionIds} from '../scripts/lesson-dsl.ts';
const root=fileURLToPath(new URL('../',import.meta.url)),out=path.join(root,'docs/work');
const json=async p=>JSON.parse(await readFile(p,'utf8'));
const hash=b=>createHash('sha256').update(b).digest('hex');
const {course,lessons}=await readCourse(root);
test('common actors, controls, scene transitions and combined ID isolation',()=>{
 const combined=combineCourse(course,lessons);assert.equal(Object.keys(combined.document.scenes).length,60);
 const stableIds=new Set();
 for(const [i,l] of lessons.entries()){
   assert.deepEqual(Object.keys(l.document.scenes),sectionIds);
   assert.deepEqual(l.document.controls.keymaps.tutorial,{ArrowLeft:'history.previousAction',ArrowRight:'navigation.nextAction',ArrowUp:'history.previousScene',ArrowDown:'navigation.nextScene'});
   const more=combined.document.scenes[l.entry.id+'__more'];
   if(i<14)assert.deepEqual(more.at(-1),{goto:lessons[i+1].entry.id+'__motivation'});
   for(const s of sectionIds)for(const a of combined.document.scenes[l.entry.id+'__'+s])for(const k of ['Pura.say','Moko.say'])if(a[k]){
      assert.ok(!stableIds.has(a[k].stableId));stableIds.add(a[k].stableId);
   }
 }
 assert.ok(stableIds.size>=300);
});
test('all 16 SB3s reference the pinned runtime and retain editable source, startup and matching artifact hashes',async()=>{
 const m=await json(path.join(out,'dsl-build-manifest.json'));
 const release=await json(path.join(root,'app-release.json'));
 assert.equal(m.artifacts.length,16);assert.equal(m.app.version,release.version);assert.equal(m.app.baseSha256,release.artifact.sha256);
 const headings=new Set();
 for(const item of m.artifacts){
   const data=await readFile(path.join(out,item.filename));assert.equal(item.bytes,data.length);assert.equal(item.sha256,hash(data));
   assert.equal(item.sourceSha256,hash(await readFile(path.join(root,item.source))));
   const z=unzipSync(data);const p=JSON.parse(strFromU8(z['project.json']));
   assert.equal(p.extensionURLs?.kubohiroyakamishibai4, undefined);
   assert.equal(m.app.runtimeUrl,`https://cdn.jsdelivr.net/npm/@kubohiroya/turbowarp-kamishibai-app@${release.version}/dist/builder/generated/dsl4-playback-runtime-extension.js`);
   assert.deepEqual(p.turboWarpPlus.extensions,[{id:'kubohiroyakamishibai4', execution:'unsandboxed',
     source:{type:'remote-cacheable',url:m.app.runtimeUrl},sha256:m.app.runtimeSha256}]);
   assert.ok(z['tw-plus/workspace.json']);
   const heading=p.targets.find(t=>t.name==='Heading').costumes[0].assetId;
   assert.ok(!headings.has(heading),item.filename+' must have a distinct saved layout');
   headings.add(heading);
   assert.ok(p.targets.some(t=>t.name==='Pura'));assert.ok(p.targets.some(t=>t.name==='Moko'));assert.ok(p.targets.some(t=>t.name==='Heading'));
   const options=p.targets[0].comments['plus-stage-options'].text;
   const {plusPresentation}=JSON.parse(options.slice(options.indexOf('{'),options.lastIndexOf('}')+1));
   assert.equal(plusPresentation.layout,'chat',item.filename);
   assert.equal(plusPresentation.history,true);
   assert.deepEqual(plusPresentation.speakers.map(s=>s.target),['Pura','Moko']);
   const {sourceDocuments}=p.extensionStorage.kubohiroyakamishibai4.components.kubohiroyakamishibairuntime4;
   assert.equal(sourceDocuments.entryPath,path.basename(item.source));
   assert.equal(p.extensionStorage.kubohiroyakamishibai4.components.kubohiroyakamishibairuntime4.application.startup,'story');
   assert.ok(Object.values(p.targets[0].blocks).some(b=>b.opcode.endsWith('__embeddedYamlRoot')));
   assert.equal(item.sections,item.filename==='vibe-coding-4.0.sb3'?60:4);
   for(const target of p.targets)for(const asset of [...target.costumes,...target.sounds])assert.ok(z[asset.md5ext],item.filename+' '+asset.md5ext);
 }
});
