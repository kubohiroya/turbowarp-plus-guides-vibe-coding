// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {readCourse,lessonManifest} from '../scripts/lesson-dsl.ts';
import omggif from 'omggif';
const root=fileURLToPath(new URL('../',import.meta.url)),out=path.join(root,'docs/talk-lessons');
const json=async p=>JSON.parse(await readFile(p,'utf8'));
const sha=async p=>createHash('sha256').update(await readFile(p)).digest('hex');
const {course,lessons}=await readCourse(root);
test('15 independent lessons, four scenes, matching fixed exercises and generated guides',async()=>{
  assert.equal(lessons.length,15);const index=await json(path.join(out,'index.json'));assert.equal(index.course,course.id);assert.equal(index.lessons.length,15);
  const cats=['機能','用語','Plus Editor','FAQ'];
  for(const [i,l] of lessons.entries()){
    assert.equal(l.entry.id,index.lessons[i].id);
    const u=await json(path.join(root,'exercises/units',l.entry.id+'.json'));
    assert.equal(u.id,l.entry.id);
    for(const key of ['title','minutes','start','goal','prompt','expected','fallback'])assert.ok(u[key],l.entry.id+' '+key);
    for(const key of ['steps','checks'])assert.ok(Array.isArray(u[key])&&u[key].length>=2);
    assert.deepEqual(u.figures.map(f=>f.category).sort(),cats.toSorted());
    for(const f of u.figures)assert.equal(f.frames.length,3);
    const {diagrams,...guide}=await json(path.join(out,l.entry.file));assert.deepEqual(guide,l.manifest);assert.equal(diagrams.length,4);
    assert.equal(Object.keys(l.presentation.operationWaits).length,0,'external exercises use observed/explicit self-check, never fabricated wait');
    for(const section of l.manifest.sections)assert.ok(section.steps.length>=3);
    assert.deepEqual(Object.keys(l.document.actors),['Pura','Moko','Heading']);
    // Test change in the source is reflected without editing presentation.
    const changed=structuredClone(l.document);const speech=changed.scenes.motivation.find(s=>s['Pura.say']||s['Moko.say']);
    Object.values(speech)[0].text='自分で変更した発話';
    assert.equal(lessonManifest(changed,l.presentation).sections[0].steps[0].text,'自分で変更した発話');
  }
});
test('60 independent GIFs with 3 changing frames, stills, captions and checksum records',async()=>{
 const d=(await json(path.join(out,'diagrams.json'))).diagrams;
 assert.equal(d.length,60);const ids=new Set(),hashes=new Set();
 for(const item of d){
   assert.ok(!ids.has(item.id));ids.add(item.id);
   const image=await readFile(path.join(out,item.gif)), gif=new omggif.GifReader(image);
   assert.equal(gif.numFrames(),3,item.id);
   const frames=new Set();
   for(let i=0;i<3;i++){
     const pixels=Buffer.alloc(gif.width*gif.height*4);gif.decodeAndBlitFrameRGBA(i,pixels);
     frames.add(createHash('sha256').update(pixels).digest('hex'));
     assert.ok((await stat(path.join(out,item.stills[i]))).size>0);assert.ok(item.frames[i].trim());
   }
   assert.equal(frames.size,3,item.id);hashes.add(createHash('sha256').update(image).digest('hex'));
 }
 assert.equal(hashes.size,60);
 const build=await json(path.join(out,'build-manifest.json'));
 for(const [base,entries] of [[root,build.sources],[out,build.files]])for(const [file,expected] of Object.entries(entries))assert.equal(await sha(path.join(base,file)),expected,file);
});
test('web course HTML links, keyboard controls, no restore flag or forced animation',async()=>{
 const page=await readFile(path.join(out,'index.html'),'utf8');
 assert.equal((page.match(/<article id="chapter-/g)||[]).length,15);
 assert.equal((page.match(/<figure class="diagram"/g)||[]).length,60);
 assert.doesNotMatch(page,/twPlusGitRestoreVersion=1/);
 assert.match(page,/ArrowLeft/);assert.match(page,/prefers-reduced-motion/);assert.match(page,/data-stop/);
 assert.match(page,/別のタブ/);
 for(const l of lessons){assert.match(page,new RegExp(l.entry.id+'-4\\.0\\.sb3'));assert.ok((await stat(path.join(root,'docs/work',l.entry.id+'-4.0.sb3'))).size>0);}
 assert.ok((await stat(path.join(root,'docs/exercises/index.html'))).size>0);
});
