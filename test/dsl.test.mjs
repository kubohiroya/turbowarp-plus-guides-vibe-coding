// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {unzipSync,strFromU8} from 'fflate';
import YAML from 'yaml';
import {readCourse,combineCourse,sectionIds} from '../scripts/lesson-dsl.ts';
const root=fileURLToPath(new URL('../',import.meta.url)),out=path.join(root,'docs/work');
const json=async p=>JSON.parse(await readFile(p,'utf8'));
const hash=b=>createHash('sha256').update(b).digest('hex');
const {course,lessons}=await readCourse(root);
test('common actors, controls, scene transitions and combined ID isolation',()=>{
 const combined=combineCourse(course,lessons);assert.equal(Object.keys(combined.document.scenes).length,60);
 const anchors=new Set();
 for(const [i,l] of lessons.entries()){
   assert.deepEqual(Object.keys(l.document.scenes),sectionIds);
   assert.deepEqual(l.document.controls.keymaps.tutorial,{ArrowLeft:'history.previousAction',ArrowRight:'navigation.nextAction',ArrowUp:'history.previousScene',ArrowDown:'navigation.nextScene'});
   const more=combined.document.scenes[l.entry.id+'__more'];
   if(i<14)assert.deepEqual(more.at(-1),{goto:lessons[i+1].entry.id+'__motivation'});
   for(const s of sectionIds)for(const a of combined.document.scenes[l.entry.id+'__'+s])for(const k of ['Pura.say','Moko.say'])if(a[k]){
      assert.ok(!anchors.has(a[k].anchor));anchors.add(a[k].anchor);
   }
 }
 assert.ok(anchors.size>=300);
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
   assert.equal(plusPresentation.guideAutoPopout,true);
   assert.ok(Object.keys(plusPresentation.guidePractices).length);
   assert.deepEqual(plusPresentation.speakers.map(s=>s.target),['Pura','Moko']);
   const {sourceDocuments}=p.extensionStorage.kubohiroyakamishibai4.components.kubohiroyakamishibairuntime4;
   assert.equal(sourceDocuments.entryPath,path.basename(item.source));
   assert.equal(p.extensionStorage.kubohiroyakamishibai4.components.kubohiroyakamishibairuntime4.application.startup,'story');
   assert.ok(Object.values(p.targets[0].blocks).some(b=>b.opcode.endsWith('__embeddedYamlRoot')));
   assert.equal(item.sections,item.filename==='vibe-coding-4.0.sb3'?60:4);
   for(const target of p.targets)for(const asset of [...target.costumes,...target.sounds])assert.ok(z[asset.md5ext],item.filename+' '+asset.md5ext);
 }
});


test('block figures show the practice scripts as static SVG beside the lines that read or edit them', async () => {
    // Drawn from the real Plus Editor by npm run figures:blocks; no raster screenshots.
    const dir = path.join(root, 'story/lessons');
    const spec = YAML.parse(await readFile(path.join(dir, 'block-figures.yml'), 'utf8'));
    const {readdir} = await import('node:fs/promises');
    const sources = (await readdir(dir)).filter(name => name.endsWith('.k4.yml'));
    const listed = new Set();
    for (const [unit, figures] of Object.entries(spec.figures)) {
        const source = sources.find(name => name.endsWith('-' + unit + '.k4.yml') || name === unit + '.k4.yml');
        assert.ok(source, unit);
        const document = YAML.parse(await readFile(path.join(dir, source), 'utf8'));
        const says = Object.values(document.scenes).flat().map(action => Object.values(action)[0]);
        for (const figure of figures) {
            const asset = 'blocks_' + figure.file.replace(/\.svg$/, '').replaceAll('-', '_');
            assert.deepEqual(document.assets[asset], {kind: 'image', file: `${spec.output}/${figure.file}`,
                delivery: 'embedded', loading: 'eager', retention: 'story'}, asset);
            for (const anchor of figure.anchors) {
                const say = says.find(item => item?.anchor === anchor);
                assert.deepEqual(say?.figure, {asset, alt: figure.alt, caption: figure.caption}, `${unit} ${anchor}`);
            }
            assert.ok(figure.alt && figure.caption && figure.highlight.length, figure.file);
            const svg = await readFile(path.join(dir, spec.output, figure.file), 'utf8');
            listed.add(figure.file);
            assert.ok(svg.length < 1_000_000, figure.file);
            assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="\d+" height="\d+" viewBox="[^"]+" role="img">/);
            // The App's figure viewer refuses these.
            assert.doesNotMatch(svg, /<!DOCTYPE|<!ENTITY|<\?xml-stylesheet|<(script|style|image|foreignObject|iframe|object|embed|link|animate|set)\b|\son\w+=|href="(?!#)|url\(\s*['"]?(?!#)/i, figure.file);
            assert.equal(svg.match(/stroke="#e5243b"/g)?.length ?? 0, figure.highlight.length, figure.file);
        }
    }
    assert.deepEqual((await readdir(path.join(dir, spec.output))).sort(), [...listed].sort());
});
