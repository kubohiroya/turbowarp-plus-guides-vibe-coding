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
test('review comparisons and alternatives retain their dedicated layouts',async()=>{
  for (const [unit,layout,categories] of [
    ['vibe-review-diff','delta',['機能','用語','FAQ']],
    ['vibe-alternatives','fork',['機能','用語']]
  ]) {
    const {figures}=await json(path.join(root,'exercises/units',unit+'.json'));
    for (const category of categories) {
      assert.equal(figures.find(f=>f.category===category)?.layout,layout,unit+' '+category);
    }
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
test('both indexes use the help diagrams in lesson order and link to the correct chapters',async()=>{
 const catalog=(await json(path.join(out,'diagrams.json'))).diagrams;
 const entries=await Promise.all(lessons.map(async({entry})=>{
   const guide=await json(path.join(out,entry.file));
   assert.equal(guide.id,entry.id);
   const figures=catalog.filter(d=>d.unit===entry.id);
   assert.deepEqual(guide.diagrams.map(d=>[d.category,d.title,d.src,d.captions]),
     figures.map(d=>[d.category,d.title,d.gif,d.frames]));
   return guide.diagrams;
 }));
 for(const [file,prefix] of [['index.html',''],['../index.html','talk-lessons/']]){
   const page=await readFile(path.join(out,file),'utf8');
   const data=JSON.parse(page.match(/<script type="application\/json">([^<]+)<\/script>/)[1]);
   assert.deepEqual(data,entries.map(row=>row.map(d=>({...d,src:prefix+d.src}))));
   const targets=Array.from(page.matchAll(/class="di-unit" href="([^"]+)"/g),m=>m[1]);
   assert.deepEqual(targets.map(href=>new URL(href.replaceAll('&amp;','&')).searchParams.get('project_url')),
     lessons.map(({entry})=>'https://kubohiroya.github.io/turbowarp-plus-guides-vibe-coding/work/'+entry.id+'-4.0.sb3'));
   assert.doesNotMatch(page,/data-play|data-stop|data-frame=|\.gif" download/);
 }
});

test('web course HTML links, reduced motion alternatives and independent practice',async()=>{
 const page=await readFile(path.join(out,'index.html'),'utf8');
 assert.equal((page.match(/<article id="chapter-/g)||[]).length,15);
 assert.equal((page.match(/<figure class="diagram"/g)||[]).length,60);
 assert.doesNotMatch(page,/twPlusGitRestoreVersion=1/);
 assert.equal((page.match(/<source media="\(prefers-reduced-motion: reduce\)"/g)||[]).length,60);
 assert.match(page,/別のタブ/);
 for(const l of lessons){assert.match(page,new RegExp(l.entry.id+'-4\\.0\\.sb3'));assert.ok((await stat(path.join(root,'docs/work',l.entry.id+'-4.0.sb3'))).size>0);}
 assert.ok((await stat(path.join(root,'docs/exercises/index.html'))).size>0);
});

test('single environment capability source, generated tables, scope, and course links',async()=>{
 const source=await json(path.join(root,'exercises/environment-capabilities.json'));
 assert.equal(source.version,1);
 assert.deepEqual(source.environments.map(r=>r.id),['pages','native-web','opfs','local-helper','desktop','cli']);
 assert.deepEqual(source.github.map(r=>r.id),['local-git','public-pr','private-pr','sync','pr-write','merge-publish']);
 const page=await readFile(path.join(out,'environment.html'),'utf8');
 const rows=[...source.environments,...source.github];
 const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 for(const row of rows){
   assert.ok(page.includes('data-capability="'+row.id+'"'));
   for(const [key,value] of Object.entries(row))if(key!=='id')assert.ok(page.includes(esc(value)),row.id+' '+key);
 }
 for(const ref of source.references)assert.ok(page.includes('href="'+esc(ref.url)+'"'));
 assert.match(page,/同一origin/);assert.match(page,/worktree/);assert.match(page,/未実施/);
 assert.match(page,/公開リポジトリのPR一覧・差分閲覧/);
 assert.match(page,/レビュー送信には送信許可/);
 assert.match(page,/scope="col"/);assert.match(page,/scope="row"/);
 const files=[['docs/index.html','talk-lessons/environment.html'],['docs/talk-lessons/index.html','environment.html'],['docs/exercises/index.html','../talk-lessons/environment.html']];
 for(const [file,href] of files)assert.ok((await readFile(path.join(root,file),'utf8')).includes('href="'+href+'"'),file);
 for(const id of ['vibe-project-folder','vibe-pr-review']){
   const l=lessons.find(l=>l.entry.id===id);
   const guide=await json(path.join(out,l.entry.file));
   assert.ok(guide.sections.some(s=>s.steps.some(step=>step.links?.some(link=>link.url.startsWith('environment.html#')))));
 }
 const build=await json(path.join(out,'build-manifest.json'));
 assert.equal(build.sources['exercises/environment-capabilities.json'],await sha(path.join(root,'exercises/environment-capabilities.json')));
 assert.equal(build.files['environment.html'],await sha(path.join(out,'environment.html')));
});

test('real AI guide and all 15 optional exercise routes share the existing course sources',async()=>{
 const source=await json(path.join(root,'exercises/real-ai-guide.json'));
 const guidePage=await readFile(path.join(out,'real-ai.html'),'utf8');
 const unitPage=await readFile(path.join(out,'index.html'),'utf8');
 const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 assert.deepEqual(source.tools.map(t=>t.command),['codex','claude']);
 for(const tool of source.tools)assert.ok(guidePage.includes('href="'+esc(tool.url)+'"'));
 for(const section of source.sections){
   assert.ok(guidePage.includes('id="'+section.id+'"'));
   for(const step of section.steps)assert.ok(guidePage.includes(esc(step)));
 }
 assert.equal((unitPage.match(/data-real-ai="/g)||[]).length,15);
 for(const [i,l] of lessons.entries()){
   const u=await json(path.join(root,'exercises/units',l.entry.id+'.json'));
   const id='real-ai-'+String(i+1).padStart(2,'0');
   const r=u.realAi;
   for(const k of ['start','fallback'])assert.ok(r[k]?.trim(),u.id+' '+k);
   for(const k of ['steps','checks'])assert.ok(Array.isArray(r[k])&&r[k].length>=2&&r[k].every(t=>t.trim()));
   const fragment=unitPage.split('id="'+id+'"')[1]?.split('</section>')[0];
   assert.ok(fragment?.includes('data-real-ai="'+u.id+'"'));
   for(const t of [r.start,...r.steps,...r.checks,r.fallback])assert.ok(fragment.includes(esc(t)),u.id);
   assert.ok(guidePage.includes('href="index.html#'+id+'"'));
   const generated=await json(path.join(out,l.entry.file));
   const links=generated.sections.flatMap(s=>s.steps.flatMap(step=>step.links??[]));
   assert.ok(links.some(link=>link.url==='real-ai.html'),u.id);
   assert.ok(links.some(link=>link.url==='index.html#'+id),u.id);
   assert.ok(unitPage.includes(esc(u.prompt)),u.id+' fixed prompt');
 }
 for(const [file,href] of [['docs/index.html','talk-lessons/real-ai.html'],['docs/talk-lessons/index.html','real-ai.html'],['docs/exercises/index.html','../talk-lessons/real-ai.html']]){
   assert.ok((await readFile(path.join(root,file),'utf8')).includes('href="'+href+'"'),file);
 }
 const build=await json(path.join(out,'build-manifest.json'));
 assert.equal(build.sources['exercises/real-ai-guide.json'],await sha(path.join(root,'exercises/real-ai-guide.json')));
 assert.equal(build.files['real-ai.html'],await sha(path.join(out,'real-ai.html')));
});
