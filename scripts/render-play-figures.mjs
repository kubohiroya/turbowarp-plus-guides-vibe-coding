// SPDX-License-Identifier: MPL-2.0
// 練習作品を実際に動かした結果の図を作り、台詞に付ける：npm run figures:play [-- 単元ID ...] [-- --locale=en]
//
// 定義は scripts/play-figures.mjs。shots は左から並べる場面で、project を開いて do の操作をした直後を写す。
// project のない場面は、前の場面の続き。expect は各場面の値で、実際と違えば図を作らずに止まる。
// 先に npm i --no-save playwright と npm run build:fixtures が要る。PLUS_EDITOR_URL と CHROMIUM で使うものを変えられる。
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import {plays} from './play-figures.mjs';
import {stageSvg,esc} from '@kubohiroya/turbowarp-plus-guides-template/src/stage-svg.mjs';
import {describe,publish} from '@kubohiroya/turbowarp-plus-guides-template/src/attach-figure.mjs';
import {localeArgument,wording} from './locale.mjs';
const {chromium}=await import('playwright').catch(()=>createRequire(import.meta.url)('playwright'));
const editor=process.env.PLUS_EDITOR_URL||'https://kubohiroya.github.io/turbowarp-plus-editor/editor.html',only=new Set(process.argv.slice(2).filter(a=>!a.startsWith('--')));
// 英語版は docs/en の練習作品を動かし、名前を対訳表（fixtures・figures）で置き換える。
const locale=localeArgument(process.argv),t=await wording(process.cwd(),locale,['fixtures','figures']);
const names={x:t('プレイヤーのx座標'),stars:t('星の数'),player:t('プレイヤー'),star:t('星')};
const course=JSON.parse(await fs.readFile('story/course.json','utf8'));
const browser=await chromium.launch({args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],...(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{})});
/** 画面に出す値。「プレイヤーのx座標」と「星の数」は、変数ではなくスプライトから読む。 */
const read=(page,show)=>page.evaluate(({show,names})=>{
 const [stage,...rest]=vm.runtime.targets,own=Object.values(stage.variables),at=t=>t.getCostumes()[t.currentCostume];
 const value=n=>n===names.x?rest.find(t=>t.getName()===names.player).x:n===names.stars?rest.filter(t=>new RegExp('^'+names.star+' ?\\d').test(t.getName())&&t.visible).length:own.find(v=>v.name===n)?.value;
 return {backdrop:at(stage).asset.decodeText(),monitors:show.map(n=>({name:n,value:value(n)})),
  sprites:rest.filter(t=>t.visible).sort((a,b)=>a.getLayerOrder()-b.getLayerOrder()).map(t=>({name:t.getName(),x:t.x,y:t.y,size:t.size,say:'',direction:t.direction,style:t.rotationStyle,center:[at(t).rotationCenterX,at(t).rotationCenterY],svg:at(t).asset.decodeText()}))};
},{show,names});
try{
 const page=await browser.newPage({viewport:{width:1500,height:900},locale:locale??'ja'});let bytes;
 await page.route('https://result-figure.invalid/**',r=>r.fulfill({body:bytes,headers:{'access-control-allow-origin':'*'}}));
 const press=async key=>{await page.evaluate(k=>{vm.runtime.startHats('event_whenkeypressed',{KEY_OPTION:k})},key);await page.waitForTimeout(90)};
 for(const [id,byAnchor] of Object.entries(plays)){
  if(only.size&&!only.has(id))continue;
  const lesson=course.lessons.find(l=>l.id===id);assert.ok(lesson,id);
  for(const [anchor,original] of Object.entries(byAnchor)){
   const f=await describe(locale,id,anchor,{...original,show:t.all(original.show),...(original.same?{same:t(original.same)}:{})});
   const shots=[];
   for(const shot of f.shots){
    if(shot.project){
     bytes=await fs.readFile(`docs/${locale?locale+'/':''}exercises/${shot.project}.sb3`);
     const url=new URL(editor);url.searchParams.set('locale',locale??'ja');url.searchParams.set('project_url','https://result-figure.invalid/project.sb3');
     await page.goto(url.href,{waitUntil:'domcontentloaded'});
     await page.waitForFunction(player=>window.vm?.runtime.targets.some(t=>t.getName()===player)&&document.querySelector('.blocklyBlockCanvas'),names.player,{timeout:180000});await page.waitForTimeout(2000);
    }
    for(const [op,raw,b] of shot.do){
     const a=op==='until'?t.all(raw):raw;
     if(op==='flag'){await page.evaluate(()=>vm.greenFlag());await page.waitForTimeout(400)}
     else if(op==='press')for(let i=0;i<(b??1);i++)await press(a);
     else if(op==='until'){ // [変数, 値, キー]：値になるまでキーを押す（キーがなければ待つ）。
      const limit=Date.now()+60000;for(;;){const [m]=(await read(page,[a[0]])).monitors;if(String(m.value)===String(a[1]))break;assert.ok(Date.now()<limit,`${id} ${anchor}: ${a[0]}が${a[1]}にならない（${m.value}）`);if(a[2])await press(a[2]);else await page.waitForTimeout(60)}}
     else await page.waitForTimeout(a);
    }
    const now=await read(page,f.show),got=Object.fromEntries(now.monitors.map(m=>[m.name,m.value]));
    for(const [n,v] of Object.entries(shot.expect))assert.equal(String(got[t(n)]),String(t.all(v)),`${id} ${anchor} ${shot.label}: ${n}`);
    shots.push({label:t(shot.label),full:true,...now});
   }
   // 二つの場面で、same の値は同じ、x座標は step だけ進むはず。
   const both=n=>shots.map(s=>s.monitors.find(m=>m.name===n).value);
   if(f.same)assert.equal(...both(f.same),`${id} ${anchor}: same`);
   if(f.step){const [a,b]=both(names.x);assert.equal(b-a,f.step,`${id} ${anchor}: step`)}
   let y=6,body='';for(let i=0;i<shots.length;i+=2){const row=shots.slice(i,i+2).map(stageSvg);row.forEach((r,n)=>{body+=`<g transform="translate(${8+498*n},${y+4})">${r.svg}</g>`});y+=Math.max(...row.map(r=>r.height))+12}
   const w=shots.length>1?1000:500;
   const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${y}" viewBox="0 0 ${w} ${y}" role="img" aria-label="${esc(f.alt)}"><title>${esc(f.caption)}</title><rect width="${w}" height="${y}" fill="#f9f9f9"/>${body}</svg>\n`;
   await publish({course,lesson,anchor,svg,figure:f,locale});
   console.log(id,anchor,w+'x'+y,JSON.stringify(shots.map(s=>[s.label,...s.monitors.map(m=>m.name+'='+m.value)])));
  }
 }
}finally{await browser.close()}
