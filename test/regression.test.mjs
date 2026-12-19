// SPDX-License-Identifier: MPL-2.0
// Executes the practice SB3 block logic in the Scratch VM pinned via the App.
// Controlled contact and a simulated clock are input fixtures, not physical
// collision, rendering, audio output, Editor GUI or real external AI tests.
// No network, credentials or shared repository writes.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {unzipSync,zipSync,strFromU8} from 'fflate';
import VM from 'scratch-vm';

const root=fileURLToPath(new URL('../',import.meta.url));
const out=path.join(root,'docs/exercises');
const bytes=filename=>readFile(path.join(out,filename));
const fixture=id=>bytes(id+'.sb3');
const project=b=>JSON.parse(strFromU8(unzipSync(b)['project.json']));
const model=async id=>project(await fixture(id));
const player=p=>p.targets.find(t=>t.name==='プレイヤー');
const stars=p=>p.targets.filter(t=>/^星\d+$/.test(t.name));
const rightMove=p=>Object.values(player(p).blocks).find(b=>b.opcode==='motion_changexby'&&Number(b.inputs.DX[1][1])>0);
const core=p=>p.targets.filter(t=>!t.isStage);
const stage=p=>p.targets.find(t=>t.isStage);

async function session(input,run){
 const vm=new VM();
 vm.setCompilerOptions({enabled:false});
 try{
  await vm.loadProject(input);
  const rt=vm.runtime;
  rt.currentStepTime=1;
  let clock=0,contact='',enemy=false;
  rt.updateCurrentMSecs=()=>{rt.currentMSecs=clock;};
  const st=rt.getTargetForStage(),p=rt.getSpriteTargetByName('プレイヤー');
  const ss=rt.targets.filter(t=>/^星\d+$/.test(t.getName()));
  const banner=rt.getSpriteTargetByName('終了表示');
  for(const s of ss)s.isTouchingObject=name=>name==='プレイヤー'&&s.getName()===contact;
  p.isTouchingObject=name=>enemy&&name==='敵';
  // Invoke the real sound primitives with a controlled no-audio sound bank.
  // Nonwaiting sound returns immediately at the VM block level. Play-until-done
  // waits for the promise, whose completion is explicitly triggered by the test.
  const sounds=[];let pending=[];
  for(const s of ss)if(s.sprite.sounds.length){
   s.sprite.soundBank={
    playSound(){sounds.push(s.getName());return new Promise(resolve=>pending.push(resolve));},
    stopAllSounds(){},stop(){},setEffects(){},dispose(){}
   };
  }
  const finishSound=async()=>{for(const resolve of pending)resolve();pending=[];await Promise.resolve();await Promise.resolve();};
  const step=(ms=0)=>{clock+=ms;rt._step();};
  const flush=()=>{for(let i=0;i<5;i++)step();};
  const start=()=>{contact='';enemy=false;vm.greenFlag();flush();return snapshot();};
  const key=k=>{
   vm.postIOData('keyboard',{key:k,isDown:true});flush();
   vm.postIOData('keyboard',{key:k,isDown:false});flush();return snapshot();
  };
  const hit=n=>{contact='星'+n;flush();contact='';flush();return snapshot();};
  const advance=seconds=>{for(let i=0;i<seconds;i++){step(1000);flush();}return snapshot();};
  const snapshot=()=>({x:p.x,y:p.y,stars:ss.length,positions:ss.map(s=>s.x),shown:ss.filter(s=>s.visible).length,firstSize:ss[0].size,
    score:Number(st.variables.v_score.value),goal:Number(st.variables.v_goal.value),seconds:Number(st.variables.v_timer.value),state:st.variables.v_state.value,
    bannerVisible:banner?.visible,costume:banner?.sprite.costumes[banner.currentCostume]?.name});
  await run({start,key,hit,advance,flush,step,snapshot,sounds,finishSound,setEnemy:v=>{enemy=v;}});
 }finally{vm.quit();}
}
const use=async (id,fn)=>session(await fixture(id),fn);

const movement=(s,right=5,left=-5)=>{const a=s.snapshot();assert.equal(s.key('ArrowRight').x-a.x,right);
 const b=s.snapshot();assert.equal(s.key('ArrowLeft').x-b.x,left);
 assert.equal(s.key('ArrowUp').y-a.y,5);assert.equal(s.key('ArrowDown').y,a.y);};

test('unit01/02/09: scoped changes and overchanges have expected dimensions, movement and score',async()=>{
 const baseline=await model('base'),normal=await model('speed-8');
 const normalized=structuredClone(normal);rightMove(normalized).inputs.DX[1][1]='5';assert.deepEqual(normalized,baseline,'unit02 must change only right movement');
 const six=await model('six-stars');assert.deepEqual(player(six),player(baseline));
 for(const [id,count,spacing,right,left] of [
  ['base',5,60,5,-5],['speed-8',5,60,8,-5],['six-stars',6,60,5,-5],
  ['overchange',6,60,8,-8],['review-overchange',6,50,8,-8],['spacing-50',5,50,5,-5]]){
   await use(id,s=>{
    const a=s.start();assert.equal(a.stars,count);assert.equal(a.goal,count);assert.equal(a.shown,count);assert.equal(a.x,-210);
    assert.equal(a.positions[1]-a.positions[0],spacing);assert.equal(a.seconds,0);assert.equal(a.score,0);
    movement(s,right,left);assert.equal(s.hit(1).score,1);assert.equal(s.hit(1).score,1);
    const re=s.start();assert.equal(re.score,0);assert.equal(re.shown,count);
   });
 }
});

test('unit03: both sound proposals retain the speed-8 base; normal moves during sound, bad waits',async()=>{
 for(const [id,blocking] of [['sound-speed-8',false],['sound-blocking-speed-8',true]]){
  const source=await model(id),baseline=await model('speed-8');
  assert.deepEqual(player(source).blocks,baseline.targets.find(t=>t.name==='プレイヤー').blocks);
  // All original stage state and positions are retained.
  assert.deepEqual(stage(source),stage(baseline));
  assert.deepEqual(stars(source).map(t=>[t.x,t.y]),stars(baseline).map(t=>[t.x,t.y]));
  await use(id,async s=>{
   const a=s.start();assert.equal(a.stars,5);assert.equal(a.seconds,0);assert.equal(a.score,0);
   movement(s,8,-5);const first=s.hit(1);assert.equal(s.sounds.length,1);
   assert.equal(first.score,blocking?0:1);assert.equal(first.firstSize,blocking?100:130);
   const x=s.snapshot().x;assert.equal(s.key('ArrowRight').x-x,blocking?0:8);
   await s.finishSound();s.flush();s.advance(2);
   assert.equal(s.snapshot().score,1);assert.equal(s.snapshot().shown,4);assert.equal(s.sounds.length,1);
   const after=s.snapshot().x;assert.equal(s.key('ArrowRight').x-after,8);
   assert.equal(s.start().score,0);assert.equal(s.hit(1).score,blocking?0:1);assert.equal(s.sounds.length,2);
   await s.finishSound();s.flush();s.advance(2);
   assert.equal(s.snapshot().score,1);
  });
 }
});

async function unpack(data,dir){
 for(const [name,b] of Object.entries(unzipSync(data))){
  assert.ok(!path.isAbsolute(name)&&!name.split('/').includes('..'));
  const file=path.join(dir,name);await mkdir(path.dirname(file),{recursive:true});await writeFile(file,b);
 }
}
async function packFolder(folder){
 const cfg=JSON.parse(await readFile(path.join(folder,'sb3-source.json'),'utf8'));
 const files={'project.json':await readFile(path.join(folder,cfg.project))};
 for(const name of cfg.archiveEntries.filter(x=>x!=='project.json'))files[name]=await readFile(path.join(folder,cfg.assetsDirectory,name));
 return zipSync(files);
}

test('unit04: B single numeric change, C genuinely conflicting edits, D structural reload example',async()=>{
 const dir=await mkdtemp(path.join(tmpdir(),'vibe-unit04-'));
 try{
  await unpack(await bytes('source-folders.zip'),dir);
  const base=path.join(dir,'base'),b=path.join(dir,'speed-8'),d=path.join(dir,'six-stars');
  const file=folder=>path.join(folder,'project.source.json');
  const original=await readFile(file(base)),changed=await readFile(file(b)),structural=await readFile(file(d));
  const a=JSON.parse(original),bModel=JSON.parse(changed),dModel=JSON.parse(structural);
  // B changes only a single block input, not a target, asset or graph edge.
  const undo=structuredClone(bModel);rightMove(undo).inputs.DX[1][1]='5';assert.deepEqual(undo,a);
  // C starts from saved B. Local unsaved value is 9; the external
  // six-stars file changes the same property 8→5 as well as adding a sprite.
  const local=structuredClone(bModel);rightMove(local).inputs.DX[1][1]='9';
  assert.equal(rightMove(a).inputs.DX[1][1],'5');assert.equal(rightMove(bModel).inputs.DX[1][1],'8');
  assert.equal(rightMove(local).inputs.DX[1][1],'9');
  assert.equal(rightMove(dModel).inputs.DX[1][1],'5');
  assert.notEqual(rightMove(local).inputs.DX[1][1],rightMove(dModel).inputs.DX[1][1]);
  assert.notEqual(rightMove(bModel).inputs.DX[1][1],rightMove(dModel).inputs.DX[1][1]);
  // D adds a sprite and changes goal; not appropriate for a scalar quick update.
  assert.equal(stars(dModel).length,6);assert.equal(stars(a).length,5);
  assert.deepEqual(player(a),player(dModel));assert.equal(stage(dModel).variables.v_goal[1],6);
  await session(await packFolder(base),async old=>{
   const before=old.start();assert.equal(before.stars,5);
   await writeFile(file(base),changed);
   assert.equal(old.key('ArrowRight').x-before.x,5,'disk change alone leaves separate VM stale');
   await session(await packFolder(base),s=>{const i=s.start();assert.equal(i.stars,5);assert.equal(s.key('ArrowRight').x-i.x,8);});
   // No editor merge/update logic is mocked. Confirm D as a genuinely new SB3
   // from saved A; the local unsaved model in C stays intact.
   await writeFile(file(base),original);
   await writeFile(file(base),structural);
   assert.equal(old.snapshot().stars,5);
   await session(await packFolder(base),s=>{const i=s.start();assert.equal(i.stars,6);assert.equal(i.goal,6);});
   assert.equal(rightMove(local).inputs.DX[1][1],'9');
  });
 }finally{await rm(dir,{recursive:true,force:true});}
});

test('unit05: original sound example preserves +5 movement; enemy proposal changes behavior',async()=>{
 await use('sound',async s=>{
  s.start();movement(s);assert.equal(s.hit(1).score,1);
  const x=s.snapshot().x;assert.equal(s.key('ArrowRight').x-x,5);
  assert.equal(s.sounds.length,1);await s.finishSound();s.advance(1);assert.equal(s.snapshot().shown,4);
 });
 await use('enemy',s=>{
  const i=s.start();assert.equal(i.x,-210);assert.equal(s.key('ArrowRight').x,-205);
  s.setEnemy(true);s.flush();assert.equal(s.snapshot().x,-210);
 });
});

test('unit07: stage-only countdown preserves original player and star scripts and clear/input behavior',async()=>{
 const a=await model('base'),b=await model('timer-only');
 assert.deepEqual(core(a),core(b),'timer-only may not alter player/star targets');
 // Countdown alone is independent of expiry handling.
 await use('timer-only',s=>{
  const start=s.start();assert.equal(start.seconds,20);assert.equal(start.score,0);assert.equal(start.stars,5);
  movement(s);assert.equal(s.hit(1).score,1);
  const zero=s.advance(20);assert.equal(zero.seconds,0);assert.equal(zero.state,'プレイ中');
  const x=zero.x;assert.equal(s.key('ArrowRight').x-x,5);assert.equal(s.hit(2).score,2);
  s.advance(3);assert.equal(s.snapshot().seconds,0,'countdown cannot become negative');
  for(let i=3;i<=5;i++)s.hit(i);s.flush();
  const clear=s.snapshot();assert.equal(clear.state,'クリア');assert.equal(clear.score,5);
  assert.equal(s.key('ArrowRight').x,clear.x,'the original clear gate still works');
  assert.equal(s.start().seconds,20);assert.equal(s.snapshot().score,0);assert.equal(s.snapshot().shown,5);
  for(let i=1;i<=5;i++)s.hit(i);s.flush();
  const early=s.snapshot();assert.equal(early.state,'クリア');assert.ok(early.seconds>0);
  // A countdown wait may already be running on clear; it must not keep ticking.
  assert.equal(s.advance(5).seconds,early.seconds);
 });
});

for(const [id,hitScore,endDelta,endScore,restartScore] of [
 ['timer',1,0,1,0],['timer-bad-end',1,5,2,0],['timer-bad-reset',1,0,1,1],['double-score',2,0,2,0]]){
 test('units06/10/12: actual VM time boundary and expected bad example '+id,async()=>{
  await use(id,s=>{
   const a=s.start();assert.equal(a.seconds,20);assert.equal(a.score,0);
   movement(s);assert.equal(s.hit(1).score,hitScore);assert.equal(s.hit(1).score,hitScore);
   for(let remaining=19;remaining>=0;remaining--)assert.equal(s.advance(1).seconds,remaining);
   assert.equal(s.snapshot().state,'終了');
   const x=s.snapshot().x;assert.equal(s.key('ArrowRight').x-x,endDelta);
   assert.equal(s.hit(2).score,endScore);assert.equal(s.advance(2).seconds,0);
   const r=s.start();assert.equal(r.score,restartScore);assert.equal(r.seconds,20);assert.equal(r.state,'プレイ中');assert.equal(r.x,-210);assert.equal(r.shown,5);
  });
 });
}

test('unit12: duplicate scoring repro and fix preserve unrelated stage/player and assets',async()=>{
 const broken=await model('double-score'),fixed=await model('timer');
 assert.deepEqual(stage(broken),stage(fixed));assert.deepEqual(player(broken),player(fixed));
 for(const star of stars(broken)){
  const f=stars(fixed).find(t=>t.name===star.name);
  assert.deepEqual(star.costumes,f.costumes);assert.equal(star.x,f.x);
  const increments=t=>Object.values(t.blocks).filter(b=>b.opcode==='data_changevariableby'&&b.fields.VARIABLE[1]==='v_score').length;
  assert.equal(increments(star),2);assert.equal(increments(f),1);
 }
});

test('unit13: both alternatives change one difficulty parameter and stop at their own deadline',async()=>{
 for(const [id,goal,time] of [['timer',5,20],['difficulty-stars',6,20],['difficulty-time',5,15]]){
  await use(id,s=>{
   const a=s.start();assert.equal(a.goal,goal);assert.equal(a.stars,goal);assert.equal(a.seconds,time);
   movement(s);assert.equal(s.hit(1).score,1);
   s.advance(15);assert.equal(s.snapshot().state,time===15?'終了':'プレイ中');
   s.advance(5);assert.equal(s.snapshot().state,'終了');const x=s.snapshot().x;
   assert.equal(s.key('ArrowRight').x,x);assert.equal(s.hit(2).score,1);
  });
 }
});

test('unit14: the normal PR adds only a display and the overchange differs by +8',async()=>{
 const a=await model('timer'),b=await model('end-screen'),c=await model('end-screen-overchange');
 const normalized=structuredClone(b);assert.equal(normalized.targets.pop().name,'終了表示');assert.deepEqual(normalized,a);
 const fix=structuredClone(c);rightMove(fix).inputs.DX[1][1]='5';assert.deepEqual(fix,b);
 const mock=JSON.parse(await bytes('mock-pr.json'));
 assert.equal(mock.kind,'mock-record');assert.match(mock.warning,/実GitHub\/CI/);
 assert.equal(mock.initial,'timer.sb3');assert.match(mock.request,/終了画面だけ/);
 assert.ok(mock.candidates.every(x=>/模擬/.test(x.simulatedCI)));
});

for(const [id,dx] of [['end-screen',5],['end-screen-overchange',8]])test('unit14: TIME UP -> restart hidden -> CLEAR -> restart -> TIME UP '+id,async()=>{
 await use(id,s=>{
  const initial=s.start();assert.equal(initial.bannerVisible,false);
  assert.equal(s.key('ArrowRight').x-initial.x,dx);assert.equal(s.hit(1).score,1);
  s.advance(20);let timeout=s.snapshot();assert.equal(timeout.state,'終了');assert.equal(timeout.bannerVisible,true);assert.equal(timeout.costume,'終了');
  assert.equal(s.key('ArrowRight').x,timeout.x);assert.equal(s.hit(2).score,1);
  const restarted=s.start();assert.equal(restarted.state,'プレイ中');assert.equal(restarted.score,0);
  assert.equal(restarted.seconds,20);assert.equal(restarted.bannerVisible,false);assert.equal(restarted.shown,5);
  for(let i=1;i<=5;i++)s.hit(i);s.advance(2);
  const clear=s.snapshot();assert.equal(clear.state,'クリア');assert.equal(clear.bannerVisible,true);assert.equal(clear.costume,'クリア');
  assert.equal(s.key('ArrowRight').x,clear.x);
  const again=s.start();assert.equal(again.state,'プレイ中');assert.equal(again.bannerVisible,false);assert.equal(again.score,0);
  s.advance(20);timeout=s.snapshot();assert.equal(timeout.state,'終了');assert.equal(timeout.bannerVisible,true);assert.equal(timeout.costume,'終了');
 });
});

test('unit15: disposable one-block change can be packaged and validated without changing original',async()=>{
 const raw=await fixture('base'),archive=unzipSync(raw),p=project(raw),copy=structuredClone(p);rightMove(copy).inputs.DX[1][1]='8';
 const built=zipSync({...archive,'project.json':Buffer.from(JSON.stringify(copy))});
 const reverted=structuredClone(copy);rightMove(reverted).inputs.DX[1][1]='5';assert.deepEqual(reverted,p);
 await session(built,s=>{const a=s.start();assert.equal(a.stars,5);assert.equal(a.seconds,0);movement(s,8,-5);assert.equal(s.hit(1).score,1);});
 assert.deepEqual(await fixture('base'),raw);
});
