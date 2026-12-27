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
    const {diagrams,...guide}=await json(path.join(out,l.entry.file));
    // The generated guide adds exactly one ordinary reference link on an existing practice step.
    const target='index.html#ds930-unit-'+String(i+1).padStart(2,'0');
    const linkSteps=guide.sections.find(s=>s.id==='practice').steps.filter(s=>s.links?.some(link=>link.url===target));
    assert.equal(linkSteps.length,1,u.id);
    assert.deepEqual(linkSteps[0].links.filter(link=>link.url===target),[{label:'DS-930：この単元の参照箇所と問い',url:target}]);
    linkSteps[0].links=linkSteps[0].links.filter(link=>link.url!==target);
    assert.deepEqual(guide,l.manifest);assert.equal(diagrams.length,4);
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


test('DS-930 versioned references, teacher notes and unit questions: all 15 and all entry pages',async()=>{
 const catalog=await json(path.join(root,'exercises/ds930-references.json'));
 const d=catalog.document;
 assert.equal(catalog.version,1);
 assert.deepEqual(Object.keys(catalog.units).sort(),lessons.map(l=>l.entry.id).sort());
 assert.ok(catalog.scope.includes('固定資料')&&catalog.scope.includes('学習効果は未測定'));
 const readme=await readFile(path.join(root,'README.md'),'utf8');
 const notes=await readFile(path.join(root,'docs',d.teacherNotes),'utf8');
 const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 assert.ok(readme.includes(d.announcement)&&readme.includes(d.pdf)&&readme.includes('docs/'+d.teacherNotes));
 assert.ok(readme.includes(d.edition)&&readme.includes(d.published));
 assert.match(readme,/オフセット/);
 assert.match(notes,/学習効果は未測定/);
 const page=await readFile(path.join(out,'index.html'),'utf8');
 const realAiPage=await readFile(path.join(out,'real-ai.html'),'utf8');
 const pages=[['docs/index.html',''],['docs/talk-lessons/index.html','../'],['docs/talk-lessons/real-ai.html','../'],['docs/exercises/index.html','../']];
 for(const [file,prefix] of pages){
   const html=await readFile(path.join(root,file),'utf8');
   const panel=html.split('id="ds930-references"')[1]?.split('</section>')[0];
   assert.ok(panel,file);
   for(const href of [d.announcement,d.pdf,prefix+d.teacherNotes])assert.ok(panel.includes('href="'+esc(href)+'"'),file+' '+href);
   assert.ok(panel.includes(esc(catalog.scope)),file);
   assert.ok(panel.includes(d.published)&&panel.includes(d.edition),file);
   assert.ok(panel.includes('＋'+d.pdfPageOffset),file);
   const notesLink=path.resolve(path.dirname(path.join(root,file)),prefix+d.teacherNotes);
   assert.equal(await readFile(notesLink,'utf8'),notes,file+' local notes link');
 }
 assert.equal((page.match(/data-ds930-unit="/g)||[]).length,15);
 for(const [i,l] of lessons.entries()){
   const id=l.entry.id,num=String(i+1).padStart(2,'0'),anchor='ds930-unit-'+num;
   const unit=catalog.units[id],u=await json(path.join(root,'exercises/units',id+'.json'));
   assert.ok(notes.includes('### '+num+' '+u.title),id+' notes heading');
   assert.ok(unit.question.trim(),id);
   const article=page.split('id="chapter-'+num+'"')[1]?.split('</article>')[0];
   assert.ok(article?.includes('data-ds930-unit="'+id+'"'),id);
   assert.ok(article.includes('href="#'+anchor+'"'),id);
   assert.ok(realAiPage.includes('href="index.html#'+anchor+'"'),id);
   const block=article.split('id="'+anchor+'"')[1]?.split('</aside>')[0];
   assert.ok(block?.includes(esc(unit.question)),id);
   for(const r of unit.references){
     const [a,b]=r.pages;
     assert.ok(Number.isInteger(a)&&Number.isInteger(b)&&0<a&&a<=b&&b+d.pdfPageOffset<=d.pdfPages,id);
     const printed=a===b?'本文 p.'+a:'本文 pp.'+a+'–'+b;
     assert.ok(block.includes('第'+r.section+'節（'+printed+'）'),id);
     assert.ok(block.includes('href="'+esc(d.pdf+'#page='+(a+d.pdfPageOffset))+'"'),id);
   }
   assert.ok(article.includes(esc(u.prompt)),id+' fixed prompt unchanged');
   assert.ok(article.includes('data-real-ai="'+id+'"'),id+' real AI still optional');
   const generated=await json(path.join(out,l.entry.file));
   const links=generated.sections.flatMap(s=>s.steps.flatMap(step=>step.links??[]));
   assert.equal(links.filter(link=>link.url==='index.html#'+anchor).length,1,id+' guide linkage');
 }
 for(const id of ['vibe-first-request','vibe-prompt','vibe-spec']){
   assert.ok(catalog.units[id].references.some(r=>r.section==='2.2.1'),id);
 }
 for(const id of ['vibe-review-diff','vibe-testing','vibe-debug','vibe-pr-review']){
   assert.ok(catalog.units[id].references.some(r=>r.section==='2.3.7'),id);
 }
 const build=await json(path.join(out,'build-manifest.json'));
 for(const file of ['exercises/ds930-references.json','scripts/ds930-references.mjs','docs/'+d.teacherNotes])assert.equal(build.sources[file],await sha(path.join(root,file)),file);
 assert.equal(build.files['../'+d.teacherNotes],await sha(path.join(root,'docs',d.teacherNotes)));
});

test('each lesson opens the current Git guide and GitHub agent section directly',async()=>{
  const guide='https://kubohiroya.github.io/turbowarp-plus-guides-editor/features/';
  for(const {entry} of lessons){
    const {sections}=await json(path.join(out,entry.file));
    const urls=sections.flatMap(section=>section.steps.flatMap(step=>(step.links??[]).map(link=>link.url)));
    for(const target of ['git/','github/#agent']){
      assert.ok(urls.includes(guide+target),entry.id+' '+target);
    }
    assert.ok(!urls.some(url=>url.includes('/turbowarp-plus-editor/features/')),entry.id);
  }
  for(const file of ['exercises/environment-capabilities.json','exercises/real-ai-guide.json','docs/ds930-teacher-notes.md','README.md']){
    const source=await readFile(path.join(root,file),'utf8');
    assert.ok(source.includes(guide),file);
    assert.ok(!source.includes('/turbowarp-plus-editor/features/'),file);
  }
});
