// SPDX-License-Identifier: MPL-2.0
// Independent, deterministic Scratch 3 practice projects. No network or credentials are used.
import {createHash} from 'node:crypto';
import {mkdir,writeFile,readFile,readdir,rm,mkdtemp} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {deflateRawSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import {localizeProject} from '@kubohiroya/turbowarp-plus-guides-template/src/i18n.mjs';
import {readDs930,ds930Panel} from './ds930-references.mjs';
import {languageLinks,localeArgument,wording, pageLinks} from './locale.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));
// 日本語で作った作品の名前だけを訳すので、英語版もブロックの構成は同じになる。
const locale = localeArgument(process.argv), t = await wording(root, locale, ['fixtures','ds930']);
const out = path.join(root,'docs',locale??'','exercises/');
const ds930 = await readDs930(root, JSON.parse(await readFile(path.join(root,'story/course.json'),'utf8')).lessons);
if (locale) { ds930.scope = t(ds930.scope); ds930.document.title = t(ds930.document.title); }
const md5 = b=>createHash('md5').update(b).digest('hex');
const sha256 = b=>createHash('sha256').update(b).digest('hex');
// ZIP local and central directory records, fixed DOS epoch and ordering.
const crcTable = Array.from({length:256},(_,n)=>{let x=n;for(let k=0;k<8;k++)x=x&1?(x>>>1)^0xedb88320:x>>>1;return x>>>0;});
function crc32(b){let v=0xffffffff;for(const c of b)v=crcTable[(v^c)&255]^(v>>>8);return (v^0xffffffff)>>>0;}
function zip(files){const local=[],central=[];let offset=0;for(const [name,content] of Object.entries(files).sort(([a],[b])=>a.localeCompare(b,'en'))){
 const n=Buffer.from(name),data=Buffer.from(content),packed=deflateRawSync(data,{level:9}),crc=crc32(data),l=Buffer.alloc(30),c=Buffer.alloc(46);
 l.writeUInt32LE(0x04034b50);l.writeUInt16LE(20,4);l.writeUInt16LE(0x800,6);l.writeUInt16LE(8,8);l.writeUInt16LE(33,12);l.writeUInt32LE(crc,14);l.writeUInt32LE(packed.length,18);l.writeUInt32LE(data.length,22);l.writeUInt16LE(n.length,26);
 c.writeUInt32LE(0x02014b50);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(0x800,8);c.writeUInt16LE(8,10);c.writeUInt16LE(33,14);c.writeUInt32LE(crc,16);c.writeUInt32LE(packed.length,20);c.writeUInt32LE(data.length,24);c.writeUInt16LE(n.length,28);c.writeUInt32LE(offset,42);
 local.push(l,n,packed);central.push(c,n);offset+=l.length+n.length+packed.length;
 }const directory=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(central.length/2,8);end.writeUInt16LE(central.length/2,10);end.writeUInt32LE(directory.length,12);end.writeUInt32LE(offset,16);return Buffer.concat([...local,directory,end]);}
const svg=(w,h,inner)=>Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${inner}</svg>`);
const backdrop=svg(480,360,'<rect width="480" height="360" fill="#15223c"/><path d="M0 180H480" stroke="#7c91a8" stroke-dasharray="4 8"/><text x="240" y="330" text-anchor="middle" font-family="sans-serif" font-size="16" fill="#ffffff">← ↑ ↓ →</text>');
const player=svg(30,30,'<circle cx="15" cy="15" r="13" fill="#64b5ff" stroke="#fff" stroke-width="2"/><circle cx="10" cy="12" r="2" fill="#17233a"/><circle cx="20" cy="12" r="2" fill="#17233a"/><path d="M10 19Q15 24 20 19" stroke="#17233a" fill="none" stroke-width="2"/>');
const star=color=>svg(30,30,`<path d="m15 1 4 9 10 1-8 7 3 11-9-6-9 6 3-11-8-7 10-1Z" fill="${color}" stroke="white" stroke-width="1.2"/>`);
const banner=(color,mark)=>svg(224,100,`<rect x="2" y="2" width="220" height="96" rx="15" fill="${color}" stroke="white" stroke-width="4"/><text x="112" y="64" fill="white" text-anchor="middle" font-size="48" font-family="sans-serif" font-weight="bold">${mark}</text>`);
function wav(){const rate=16000,len=rate/4|0,buf=Buffer.alloc(44+len*2);buf.write('RIFF');buf.writeUInt32LE(buf.length-8,4);buf.write('WAVEfmt ',8);buf.writeUInt32LE(16,16);buf.writeUInt16LE(1,20);buf.writeUInt16LE(1,22);buf.writeUInt32LE(rate,24);buf.writeUInt32LE(rate*2,28);buf.writeUInt16LE(2,32);buf.writeUInt16LE(16,34);buf.write('data',36);buf.writeUInt32LE(len*2,40);for(let i=0;i<len;i++)buf.writeInt16LE(Math.round(Math.sin(2*Math.PI*740*i/rate)*6500*Math.min(i/120,1,(len-i)/500)),44+i*2);return {buf,rate,len};}
const tone=wav();
const V={score:['得点','v_score'],goal:['星の目標数','v_goal'],timer:['残り時間','v_timer'],state:['状態','v_state'],effect:['演出中','v_effect'],hit:['取得済み','v_hit']};
const num=v=>[1,[4,String(v)]],txt=v=>[1,[10,String(v)]],variable=v=>[3,[12,...V[v]],[10,'']];
// A lightweight block graph builder: all references/parents are assigned exactly once.
function builder(prefix){let serial=0;const blocks={};const ids=v=>v==='hit'?[V.hit[0],prefix+V.hit[1]]:V[v];const read=v=>[3,[12,...ids(v)],[10,'']];const add=(opcode,fields={},inputs={},shadow=false)=>{const id=prefix+(++serial);blocks[id]={opcode,next:null,parent:null,inputs,fields,shadow,topLevel:false};for(const x of Object.values(inputs)){if(typeof x[1]==='string')blocks[x[1]].parent=id;if(typeof x[2]==='string')blocks[x[2]].parent=id;}return id;};
 const stack=(ids,parent)=>{if(!ids.length)return null;for(let i=0;i<ids.length;i++){const b=blocks[ids[i]];b.parent=i?ids[i-1]:parent;b.next=ids[i+1]??null;}return ids[0];};
 const input=id=>[2,id];const op=(opcode,a,b)=>input(add(opcode,{},b?{OPERAND1:a,OPERAND2:b}:{OPERAND:a}));
 const cond=(v,val)=>op('operator_equals',read(v),txt(val));
 const set=(v,val)=>add('data_setvariableto',{VARIABLE:ids(v)},{VALUE:typeof val==='number'?num(val):txt(val)});
 const change=(v,val)=>add('data_changevariableby',{VARIABLE:ids(v)},{VALUE:num(val)});
 const command=(opcode,inputs={},fields={})=>add(opcode,fields,inputs);
 const sub=(opcode,condition,ids)=>{const id=add(opcode,{},condition?{CONDITION:condition}:{});blocks[id].inputs.SUBSTACK=[2,stack(ids,id)];return id;};
 const hat=(opcode,ids,fields={})=>{const id=add(opcode,fields);const b=blocks[id];b.topLevel=true;b.x=40+(Object.values(blocks).filter(x=>x.topLevel).length-1)%3*260;b.y=40+Math.floor((Object.values(blocks).filter(x=>x.topLevel).length-1)/3)*200;b.next=stack(ids,id);};
 const touching=name=>input(add('sensing_touchingobject',{}, {TOUCHINGOBJECTMENU:[1,add('sensing_touchingobjectmenu',{TOUCHINGOBJECTMENU:[name,null]}, {},true)]}));
 const play=wait=>add(wait?'sound_playuntildone':'sound_play',{}, {SOUND_MENU:[1,add('sound_sounds_menu',{SOUND_MENU:['星の音',null]}, {},true)]});
 return {blocks,add,stack,op,cond,set,change,command,sub,hat,touching,play,input};}
const variants={
 base:{title:'A 基準版',purpose:'5個・間隔60・移動5',stars:5,spacing:60,right:5,left:5},
 'six-stars':{title:'B 星6個',purpose:'星数だけ6個にする',stars:6},
 'speed-8':{title:'B 右だけ速度8',purpose:'右移動だけ5→8',right:8},
 overchange:{title:'C 過剰変更（比較用）',purpose:'右・左速度8と星6を不必要に変更',stars:6,right:8,left:8},
 'review-overchange':{title:'レビュー用の過剰変更（誤例）',purpose:'星6に加えて間隔50・右左速度8も変える',stars:6,spacing:50,right:8,left:8},
 enemy:{title:'敵追加案（曖昧な依頼への例）',purpose:'敵と接触するとプレイヤーが開始位置に戻る',enemy:true},
 'spacing-50':{title:'C 間隔50',purpose:'星数を変えず配置間隔60→50',spacing:50},
 sound:{title:'B 効果音・演出',purpose:'得点後に短い音・星を拡大、入力は継続',sound:'normal'},
 'sound-blocking':{title:'C 待機で入力停止（誤例）',purpose:'星取得後1秒間入力をロックし、得点が遅れる',sound:'blocking'},
 'sound-speed-8':{title:'B 右8歩を維持した効果音・演出',purpose:'speed-8を基に得点後に短い音・星を拡大、入力を維持',right:8,sound:'normal'},
 'sound-blocking-speed-8':{title:'C 右8歩を維持した過長待機（誤例）',purpose:'speed-8を基に星取得後約1秒間入力をロックし、得点が遅れる',right:8,sound:'blocking'},
 'timer-only':{title:'時間表示・カウントのみ（独立した中間状態）',purpose:'20秒から0までカウント。時間切れで状態を変えず、基準版の移動・得点・クリアを維持',timer:20,timerOnly:true},
 timer:{title:'時間制限20秒',purpose:'0で終了・入力と得点停止・再開始で初期化',timer:20},
 'timer-bad-end':{title:'終了後も動く（誤例）',purpose:'0で終了表示だが入力・得点を停止しない',timer:20,badEnd:true},
 'timer-bad-reset':{title:'得点初期化忘れ（誤例）',purpose:'緑の旗で得点が残る',timer:20,badReset:true},
 'double-score':{title:'二重加点（誤例）',purpose:'星1個で2点（重複した加点ブロック）',timer:20,double:true},
 'difficulty-stars':{title:'案B 星6・20秒',purpose:'時間制限は20秒のまま星を6個にする',stars:6,timer:20},
 'difficulty-time':{title:'案C 星5・15秒',purpose:'星数5のまま時間を15秒にする',timer:15},
 'end-screen':{title:'終了表示を追加',purpose:'正常なタイマー版にクリア/終了の表示だけ追加',timer:20,banner:true},
 'end-screen-overchange':{title:'終了表示＋無関係な速度変更（誤例）',purpose:'案外の右移動8も加わっている',timer:20,banner:true,right:8},
 'asset-change':{title:'素材変更版',purpose:'星の色だけをシアンにする',color:'#40dbdf'},
};
const baseSpec={stars:5,spacing:60,right:5,left:5,timer:0,timerOnly:false,sound:'none',badEnd:false,badReset:false,double:false,banner:false};
function project(spec){const files={};const costume=(name,bytes,w,h)=>{let id=md5(bytes);files[id+'.svg']=bytes;return {name,assetId:id,md5ext:id+'.svg',dataFormat:'svg',bitmapResolution:1,rotationCenterX:w/2,rotationCenterY:h/2};};
 const sound=()=>{const id=md5(tone.buf);files[id+'.wav']=tone.buf;return {name:'星の音',assetId:id,md5ext:id+'.wav',dataFormat:'wav',format:'',rate:tone.rate,sampleCount:tone.len};};
 const target=(name,blocks,costumes,extra={})=>({isStage:false,name,variables:{},lists:{},broadcasts:{},blocks,comments:{},currentCostume:0,costumes,sounds:[],volume:100,layerOrder:1,visible:true,x:0,y:0,size:100,direction:90,draggable:false,rotationStyle:'all around',...extra});
 const s=builder('s_');let init=[...spec.badReset?[]:[s.set('score',0)],s.set('goal',spec.stars),s.set('timer',spec.timer),s.set('effect',0),s.set('state','プレイ中')];
 const cleared=()=>s.op('operator_not',s.op('operator_lt',variable('score'),variable('goal')));
 const expired=()=>s.op('operator_not',s.op('operator_gt',variable('timer'),num(0)));
 const timerStart=['タイマー開始','b_timer_start'];
 if(spec.timerOnly){
  // Time display is an independent task: the normal clear condition must still respond promptly.
  // Start this script only once initialization has reset the timer and state.
  init.push(s.command('event_broadcast',{BROADCAST_INPUT:[1,[11,...timerStart]]}));
  init.push(s.command('control_wait_until',{CONDITION:cleared()}));
 }
 else if(spec.timer){const condition=s.op('operator_or',cleared(),expired());init.push(s.sub('control_repeat_until',condition,[s.command('control_wait',{DURATION:num(1)}),s.change('timer',-1)]));}
 else init.push(s.command('control_wait_until',{CONDITION:cleared()}));
 // A star may be collected during the last second; prefer a legitimate clear result if goal met.
 const end=s.add('control_if_else',{}, {CONDITION:cleared()});s.blocks[end].inputs.SUBSTACK=[2,s.stack([s.set('state','クリア')],end)];s.blocks[end].inputs.SUBSTACK2=[2,s.stack([s.set('state','終了')],end)];init.push(end);s.hat('event_whenflagclicked',init);
 if(spec.timerOnly){
  const done=()=>s.op('operator_or',cleared(),expired());
  const decrement=s.sub('control_if',s.op('operator_not',done()),[s.change('timer',-1)]);
  s.hat('event_whenbroadcastreceived',[s.sub('control_repeat_until',done(),[s.command('control_wait',{DURATION:num(1)}),decrement])],{BROADCAST_OPTION:timerStart});
 }
 const stage={isStage:true,name:'Stage',variables:{[V.score[1]]:[V.score[0],0],[V.goal[1]]:[V.goal[0],spec.stars],[V.timer[1]]:[V.timer[0],spec.timer],[V.state[1]]:[V.state[0],'待機'],[V.effect[1]]:[V.effect[0],0]},lists:{},broadcasts:spec.timerOnly?{[timerStart[1]]:timerStart[0]}:{},blocks:s.blocks,comments:{},currentCostume:0,costumes:[costume('夜空',backdrop,480,360)],sounds:[],volume:100,layerOrder:0,tempo:60,videoTransparency:50,videoState:'off',textToSpeechLanguage:null};
 const p=builder('p_');p.hat('event_whenflagclicked',[p.command('motion_gotoxy',{X:num(-210),Y:num(0)}),p.command('looks_show')]);
 for(const [key,opcode,val] of [['right arrow','motion_changexby',spec.right],['left arrow','motion_changexby',-spec.left],['up arrow','motion_changeyby',5],['down arrow','motion_changeyby',-5]]){
  const move=p.command(opcode,{[opcode==='motion_changexby'?'DX':'DY']:num(val)});
  // Deliberate bad-end version bypasses end-state gating only; normal variants also block input during bad演出.
  const gate=spec.badEnd?p.cond('effect',0):p.op('operator_and',p.cond('effect',0),p.cond('state','プレイ中'));
  p.hat('event_whenkeypressed',[p.sub('control_if',gate,[move])],{KEY_OPTION:[key,null]});
 }
 if(spec.enemy){p.hat('event_whenflagclicked',[p.sub('control_forever',null,[p.sub('control_if',p.op('operator_and',p.cond('state','プレイ中'),p.touching('敵')),[p.command('motion_gotoxy',{X:num(-210),Y:num(0)})])])]);}
 const targets=[stage,target('プレイヤー',p.blocks,[costume('プレイヤー',player,30,30)],{x:-210,y:0})];
 for(let i=0;i<spec.stars;i++){
  const a=builder(`star${i}_`),x=(i-2)*spec.spacing;
  const allowed=spec.badEnd?a.cond('hit',0):a.op('operator_and',a.cond('hit',0),a.cond('state','プレイ中'));
  const hit=a.op('operator_and',allowed,a.touching('プレイヤー'));
  const actions=[a.set('hit',1)];
  if(spec.sound==='blocking')actions.push(a.set('effect',1),a.play(true),a.command('control_wait',{DURATION:num(.75)}),a.set('effect',0));
  // In valid timed variants a star is credited only while actually playing, even if the effect was delayed.
  actions.push(a.change('score',1));if(spec.double)actions.push(a.change('score',1));
  if(spec.sound==='normal')actions.push(a.play(false),a.command('looks_setsizeto',{SIZE:num(130)}),a.command('control_wait',{DURATION:num(.2)}));
  actions.push(a.command('looks_hide'));
  // The standard sound-blocking error example is untimed; no score can be added after timed expiry in valid variants.
  a.hat('event_whenflagclicked',[a.command('motion_gotoxy',{X:num(x),Y:num(0)}),a.command('looks_setsizeto',{SIZE:num(100)}),a.set('hit',0),a.command('looks_show'),a.sub('control_forever',null,[a.sub('control_if',hit,actions)])]);
  targets.push(target(`星${i+1}`,a.blocks,[costume('星',star(spec.color??'#ffd257'),30,30)],{x,y:0,layerOrder:2+i,variables:{['star'+i+'_'+V.hit[1]]:[V.hit[0],0]},sounds:spec.sound==='none'?[]:[sound()]}));
 }
 if(spec.enemy){const e=builder('enemy_');e.hat('event_whenflagclicked',[e.command('motion_gotoxy',{X:num(0),Y:num(-60)}),e.sub('control_forever',null,[e.command('motion_glidesecstoxy',{SECS:num(1),X:num(0),Y:num(60)}),e.command('motion_glidesecstoxy',{SECS:num(1),X:num(0),Y:num(-60)})])]);targets.push(target('敵',e.blocks,[costume('敵',svg(32,32,'<rect x="2" y="2" width="28" height="28" rx="5" fill="#ff6a66" stroke="#fff" stroke-width="2"/><path d="M8 9l6 5m10-5-6 5M10 24h12" stroke="#472232" stroke-width="3"/>'),32,32)],{x:0,y:-60,layerOrder:spec.stars+2}));}
 if(spec.banner){const b=builder('end_');const inner=b.add('control_if_else',{}, {CONDITION:b.cond('state','クリア')});
  const switchTo=name=>b.command('looks_switchcostumeto',{COSTUME:[1,b.add('looks_costume',{COSTUME:[name,null]},{},true)]});
  b.blocks[inner].inputs.SUBSTACK=[2,b.stack([switchTo('クリア'),b.command('looks_show')],inner)];b.blocks[inner].inputs.SUBSTACK2=[2,b.stack([switchTo('終了'),b.command('looks_show')],inner)];
  // A green-flag restart can begin while Stage still holds the previous run's terminal state.
  // Wait for the new playing state before observing the next terminal result.
  b.hat('event_whenflagclicked',[b.command('looks_hide'),b.command('control_wait_until',{CONDITION:b.cond('state','プレイ中')}),b.command('control_wait_until',{CONDITION:b.op('operator_or',b.cond('state','クリア'),b.cond('state','終了'))}),inner]);
  targets.push(target('終了表示',b.blocks,[costume('クリア',banner('#186e56','CLEAR'),224,100),costume('終了',banner('#ad3d50','TIME UP'),224,100)],{visible:false,x:0,y:75,layerOrder:spec.stars+2}));}
 const monitors=['score','goal',...(spec.timer?['timer']:[]),'state'].map((v,i)=>({id:V[v][1],mode:'default',opcode:'data_variable',params:{VARIABLE:V[v][0]},spriteName:null,value:stage.variables[V[v][1]][1],width:0,height:0,x:5,y:5+i*29,visible:true,sliderMin:0,sliderMax:100,isDiscrete:true}));
 const project={targets,monitors,extensions:[],meta:{semver:'3.0.0',vm:'0.2.0',agent:'プラとモコ / バイブコーディング練習 fixture'}};
 validate(project,files,spec);files['project.json']=Buffer.from(JSON.stringify(locale?localizeProject(project,t.catalog):project,null,2)+'\n');return {project,files};
}
function validate(project,files,spec){assert.equal(project.targets.filter(t=>t.isStage).length,1);assert.equal(project.targets.filter(t=>/^星\d+$/.test(t.name)).length,spec.stars);const all=new Set(project.targets.map(t=>t.name));assert.equal(all.size,project.targets.length);for(const t of project.targets){for(const asset of [...t.costumes,...t.sounds]){assert.ok(files[asset.md5ext]);assert.equal(md5(files[asset.md5ext]),asset.assetId);}for(const [id,b] of Object.entries(t.blocks)){assert.equal(b.topLevel,b.parent===null,`${t.name} ${id} parent`);if(b.next){assert.ok(t.blocks[b.next]);assert.equal(t.blocks[b.next].parent,id);}for(const links of Object.values(b.inputs)){for(const ref of links.slice(1)){if(typeof ref==='string'){assert.ok(t.blocks[ref],`${t.name} ${id} ${ref}`);assert.equal(t.blocks[ref].parent,id);}}}if(b.fields.VARIABLE){const [n,v]=b.fields.VARIABLE;assert.ok(t.variables[v]?.[0]===n||project.targets[0].variables[v]?.[0]===n,`${t.name} variable ${v}`);}}}}
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
// Learning-specific rules based on the Project Folder Starter contract; not a live GitHub repository.
const practiceRules=Buffer.from(await t.document('AGENTS.md',`# エージェント向けの作業ルール（使い捨て練習作品）

このフォルダは TurboWarp Plus Editor と sb3-toolchain v1 の作品フォルダです。[Project Folder Starter の作業ルール](https://github.com/kubohiroya/turbowarp-plus-project-folder-starter/blob/main/templates/ja/AGENTS.md) を、講座の安全なローカル練習に合わせています。実行できる操作を列挙しても、人の承認に代わるものではありません。

## 作業対象
- \`project.source.json\`：ブロック・変数・スプライトの設定。
- \`assets/\`：コスチューム・背景・音。追加・削除は人が Editor で行い、JSON・素材・\`sb3-source.json\` の対応を壊さない。埋め込み拡張機能は変更しない。
- \`AGENTS.md\`・\`CLAUDE.md\`：作業ルール。許可なしに変更しない。
- \`dist/\`：確認用に生成するSB3。Gitに記録しない。

## 守ること
1. 人の依頼を読み、対象の使い捨てコピー、変更範囲と変更しない条件、完成条件を確認する。必要な変更だけを行う。
2. 作品フォルダに書き込む前（Gitによる作業ツリー切替を含む）に、人が Editor で保存し、作品を停止したか確認する。編集中・未保存・許可なしなら書き換えない。別のフォルダ、個人情報、秘密情報、認証情報や本番作品を読んだり送ったりしない。
3. 人が許可した変更後は実際の差分を示す。外部変更の通知が出た場合は人に確認し、部分反映・全体再読み込みの違いに従う。未保存内容を破棄したり、勝手に競合を解決したりしない。
4. 検査コマンドを実行する前に実行の承認を受ける。初回のnpm取得などネットワーク通信が必要な場合は別途確認し、承認がなければ実行しない。権限、依存やルールを勝手に変えない。
5. 実行した検査の版・結果、実際の差分と実行確認、未実施の確認を区別して報告する。成功を推測しない。
6. Git操作は許可された専用コピーだけ。履歴付き練習ZIPはローカルの架空記録者を設定済みでリモートはない。Gitの記録前には status と diff を確かめ、意図しないファイルがないかを確認する。commit、push、PR、merge、公開や外部送信はそれぞれ人の明示承認が必要。force push・履歴の破壊・設定の変更も勝手に行わない。
7. \`.*.rollback-*\` があるときは内容を人に確認せず削除しない。

## 固定版の検査（許可済みの練習用フォルダ直下で実行）

Node.js 24以上。許可を得てから以下のコマンドを使う。checkは構造検査であり、Editorでの動作確認は別。

\`\`\`bash
npx --yes @kubohiroya/sb3-toolchain@0.35.3 check .
\`\`\`

SB3を再生成する場合は、出力先の上書きを許可された練習用生成物に限定し、Gitによる記録・公開をしない。

\`\`\`bash
npx --yes @kubohiroya/sb3-toolchain@0.35.3 build . --output dist/practice.sb3 --yes
\`\`\`
`));
// Standard source format v1 (no embedded extensions). Each folder is self-contained.
function sourceFiles(id){
 const {files}=project({...baseSpec,...variants[id]});
 const entries=Object.keys(files).sort((a,b)=>a.localeCompare(b,'en'));
 return {'sb3-source.json':Buffer.from(JSON.stringify({formatVersion:1,project:'project.source.json',embeddedExtensions:'embedded-extensions.json',assetsDirectory:'assets',archiveEntries:entries},null,2)+'\n'),
 'embedded-extensions.json':Buffer.from('{"formatVersion":1,"extensions":[]}\n'),'project.source.json':files['project.json'],
 'AGENTS.md':practiceRules,'CLAUDE.md':Buffer.from('@AGENTS.md\n\n'+t('練習作品の作業ルールは AGENTS.md を読み、従ってください。')+'\n'),'.gitignore':Buffer.from('/dist/\n'),
 ...Object.fromEntries(Object.entries(files).filter(([k])=>k!=='project.json').map(([k,v])=>['assets/'+k,v]))};
}
async function materializeSource(dir,id){
 await rm(path.join(dir,'assets'),{recursive:true,force:true});
 for(const [name,bytes] of Object.entries(sourceFiles(id))){const loc=path.join(dir,name);await mkdir(path.dirname(loc),{recursive:true});await writeFile(loc,bytes);}
}
const gitEnv={...process.env,GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_CONFIG_COUNT:'0',GIT_CONFIG_PARAMETERS:'',GIT_AUTHOR_NAME:'Fixture Author',GIT_AUTHOR_EMAIL:'fixture@example.invalid',GIT_COMMITTER_NAME:'Fixture Author',GIT_COMMITTER_EMAIL:'fixture@example.invalid',GIT_AUTHOR_DATE:'2026-01-01T00:00:00+00:00',GIT_COMMITTER_DATE:'2026-01-01T00:00:00+00:00',LC_ALL:'C'};
for(const key of ['GIT_DIR','GIT_WORK_TREE','GIT_COMMON_DIR','GIT_INDEX_FILE','GIT_OBJECT_DIRECTORY','GIT_ALTERNATE_OBJECT_DIRECTORIES'])delete gitEnv[key];
const git=(dir,args,options={})=>execFileSync('git',args,{cwd:dir,env:gitEnv,encoding:'utf8',...options}).trim();
async function directoryEntries(dir,base=''){const files={};for(const entry of await readdir(dir,{withFileTypes:true})){const relative=base+entry.name;if(entry.isDirectory())Object.assign(files,await directoryEntries(path.join(dir,entry.name),relative+'/'));else if(entry.isFile())files[relative]=await readFile(path.join(dir,entry.name));else throw new Error('Unexpected history entry: '+relative);}return files;}
async function makeHistory(name,steps,branches=[]){
 const dir=await mkdtemp(path.join(tmpdir(),'vibe-history-'));try{
 git(dir,['init','--quiet','--initial-branch=main','--template=']);
 // Explicit settings prevent global Git config hooks, signatures, CRLF, or user identity from entering fixtures.
 git(dir,['config','core.autocrlf','false']);git(dir,['config','core.filemode','false']);git(dir,['config','commit.gpgsign','false']);
 // Actual restoration will record another commit from Plus Editor or CLI after unpacking.
 // Set the fictional identity locally so no real name, email, or account login is needed.
 git(dir,['config','--local','user.name','Fixture Author']);git(dir,['config','--local','user.email','fixture@example.invalid']);
 const commits={};
 const commit=async(id,label)=>{await materializeSource(dir,id);git(dir,['add','--all']);git(dir,['commit','--quiet','-m',label]);commits[label]={fixture:id,commit:git(dir,['rev-parse','HEAD']),parents:git(dir,['show','-s','--format=%P','HEAD']).split(' ').filter(Boolean)};};
 for(const [id,label] of steps)await commit(id,label);
 for(const [branch,id,label] of branches){git(dir,['switch','--quiet','-c',branch,'main']);await commit(id,label);git(dir,['switch','--quiet','main']);}
 assert.equal(git(dir,['status','--porcelain']),'');assert.equal(git(dir,['remote']),'');
 git(dir,['fsck','--full','--no-reflogs']);
 // An index built from tree object IDs contains no per-build filesystem stat metadata.
 const tree=git(dir,['ls-tree','-r','HEAD']);await rm(path.join(dir,'.git','index'),{force:true});
 const indexInfo=tree.split('\n').map(line=>line.replace(/^(\d+) blob /,'$1 ')).join('\n')+'\n';
 git(dir,['update-index','--index-info'],{input:indexInfo});
 const source=await directoryEntries(dir);const bytes=zip(Object.fromEntries(Object.entries(source).map(([k,v])=>[name+'/'+k,v])));
 await writeFile(path.join(out,name+'.zip'),bytes);
 return {filename:name+'.zip',sha256:sha256(bytes),branches:git(dir,['branch','--format=%(refname:short)']).split('\n'),initialBranch:'main',initialCommit:git(dir,['rev-parse','HEAD']),identity:{name:'Fixture Author',email:'fixture@example.invalid'},commits};
 }finally{await rm(dir,{recursive:true,force:true});}
}
await mkdir(out,{recursive:true});let list=[];for(const [id,config] of Object.entries(variants)){
 const spec={...baseSpec,...config},result=project(spec),bytes=zip(result.files),filename=`${id}.sb3`;await writeFile(path.join(out,filename),bytes);list.push({id,title:t(spec.title),description:t(spec.purpose),filename,sha256:sha256(bytes),bytes:bytes.length,expected:{stars:spec.stars,positions:Array.from({length:spec.stars},(_,i)=>(i-2)*spec.spacing),spacing:spec.spacing,right:spec.right,left:spec.left,up:5,down:5,timer:spec.timer,timerOnly:spec.timerOnly,scorePerStar:spec.double?2:1,restartScore:spec.badReset?t('保持（誤例）'):0,postTimeoutInput:spec.timerOnly?t('動く（未終了）'):spec.badEnd?t('動く（誤例）'):t('停止'),postTimeoutScore:spec.timerOnly?t('加点（未終了）'):spec.badEnd?t('加点（誤例）'):t('停止'),effect:spec.sound,banner:spec.banner,enemy:!!spec.enemy}});
}
const history=[
 await makeHistory('history-intro',[['base',t('A: 基準の5個')],['six-stars',t('B: 星を6個に変更')]]),
 await makeHistory('history-restore',[['base',t('A: 基準')],['timer',t('B: 正常な時間制限')],['double-score',t('C: 二重加点の不具合')]]),
 await makeHistory('history-alternatives',[['timer',t('A: 星5個・20秒')]],[['stars','difficulty-stars',t('B: 星6個・20秒')],['time','difficulty-time',t('C: 星5個・15秒')]]),
];
const allFolders=zip(Object.fromEntries(Object.keys(variants).flatMap(id=>Object.entries(sourceFiles(id)).map(([k,v])=>[id+'/'+k,v]))));await writeFile(path.join(out,'source-folders.zip'),allFolders);
const mock=t.all({kind:'mock-record',warning:'実GitHub/CI/コーディングエージェントの結果ではない。採否判断用に固定した模擬記録。生成時の構造検査以外の実行テスト結果は保証しない。',initial:'timer.sb3',request:'終了画面だけ追加し、星の数・得点・移動・制限時間は変えない。緑の旗で再開始したら結果表示を隠し、次のクリア・時間切れを正しく表示する。',candidates:[{file:'end-screen.sb3',changes:['終了表示スプライトを追加'],simulatedCI:'pass（模擬）',tests:['クリア時のCLEAR表示','時間切れのTIME UP表示','右移動5を維持','再開時の表示を隠す','TIME UP→再開始→CLEAR','CLEAR→再開始→TIME UP']},{file:'end-screen-overchange.sb3',changes:['終了表示スプライトを追加','右矢印の移動5→8（依頼外）'],simulatedCI:'pass（模擬）',tests:['終了表示','右移動5を維持する条件は満たさない']}]});
await writeFile(path.join(out,'mock-pr.json'),JSON.stringify(mock,null,2)+'\n');
await writeFile(path.join(out,'evaluation.md'),await t.document('evaluation.md',await readFile(new URL('../exercises/evaluation.md',import.meta.url),'utf8')));
await writeFile(path.join(out,'manifest.json'),JSON.stringify({version:1,source:'scripts/build-fixtures.mjs',scope:t('使い捨てのScratch 3作品。DSL教材とは別ウィンドウで開く。ここに記載する検査は生成時の構造検査のみ。実Editorの操作・プレイテスト、GitHubやAIとの連携結果は各実習・検証記録で区別する。'),controls:t('緑の旗で開始/再開始、矢印キーを短く1回押して移動、星に触れると加点。プレイヤーは(-210,0)。上/下キー5歩。時間処理ありの作品は途中で停止しないこと。timer-only は時間表示のみ（0秒では終了しない）。'),variants:list,history,sourceFolders:{filename:'source-folders.zip',sha256:sha256(allFolders)},examplePR:'mock-pr.json',evaluation:'evaluation.md'},null,2)+'\n');
const indexPage=`<!doctype html><html lang="${locale??'ja'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${t('バイブコーディング練習作品')}</title><style>:root{color-scheme:light dark}body{font-family:system-ui,sans-serif;max-width:1760px;margin:auto;padding:1rem;line-height:1.65}li{margin-bottom:1rem}.warn{border-left:.25rem solid #b45309;padding-left:1rem}code{overflow-wrap:anywhere}</style></head><body>${languageLinks(root,locale,'exercises/index.html')}<h1>${t('練習作品（独立して開く）')}</h1><p><a href="../">${t('講座目次に戻る')}</a> · <a href="../talk-lessons/environment.html">${t('環境別能力表')}</a> · <a href="../talk-lessons/real-ai.html">${t('実AI導入ガイド')}</a></p><p class="warn">${t('講座の会話を残すため、以下の作品は別のエディタータブで開いてください。AIアカウントは不要。誤例も含みます。実サービスや操作の結果を記録したものではありません。練習を飛ばした場合は実施済みにしないでください。')}</p><p>${t('緑の旗で開始、矢印キーを短く1回押して移動し、星に触れると加点します。時間処理ありの作品は20秒（案Cは15秒）。timer-only は時間表示だけを追加した中間状態で、0秒でもゲームは終了しません。実作品や秘密情報をAIに渡さないでください。')}</p><ul>${list.map(x=>`<li><a href="${x.filename}" download>${esc(t('{title}（{file}）',{title:x.title,file:x.filename}))}</a><br>${esc(x.description)}<br>${t('星{stars}個、間隔{spacing}、右{right}歩・左{left}歩、{time}',{...x.expected,time:x.expected.timer?t('{n}秒',{n:x.expected.timer}):t('制限時間なし')})}</li>`).join('')}</ul><h2>${t('模擬PR/CI')}</h2><p><a href="mock-pr.json">${t('終了画面の変更候補と模擬CIの記録')}</a>${t('。実際のPRは作成しません。')}</p><h2>${t('作品フォルダ・Git履歴の用意')}</h2><p><a href="source-folders.zip" download>${t('全作品の展開ソース（作品フォルダ形式v1）')}</a>${t('。展開後に各作品名のフォルダを選択します。元作品ではなく、使い捨てのコピーで作業します。')}</p><ul><li><a href="history-intro.zip" download>history-intro.zip</a>${t('（A 基準の5個 → B 星6個）')}</li><li><a href="history-restore.zip" download>history-restore.zip</a>${t('（A 基準 → B 時間制限 → C 二重加点）')}</li><li><a href="history-alternatives.zip" download>history-alternatives.zip</a>${t('（Aを起点に stars と time ブランチ）')}</li></ul><p>${t('履歴付きZIPは展開すると隠しフォルダ .git を含む独立した練習用リポジトリになります。架空の作者名とコミット、リモートなし。ローカルのコミット記録者（Fixture Author / fixture@example.invalid）を設定済みです。対応するPlus Editorで、展開フォルダを別タブで開いてGit履歴を確認します。対応環境以外は各SB3版の比較に留め、実操作は未実施と記録します。過去版の復元は必ず対象差分を確認して許可し、実作品を変更しないでください。全ZIPはネットワーク接続・自動送信を行いません。実際の操作・実行結果は、生成時の構造検査や固定観察例と区別して記録してください。')}</p><p><a href="evaluation.md" download>${t('学習評価・実習記録シート（Markdown）')}</a></p><p><a href="manifest.json">${t('構成・期待値・SHA-256（JSON）')}</a></p>${ds930Panel(ds930,'../','../talk-lessons/index.html#ds930-references',t,locale?'../../':'../')}</body></html>\n`;
await writeFile(path.join(out,'index.html'),locale?pageLinks(indexPage):indexPage);
t.finish(['fixtures']);
console.log(`${list.length} standalone SB3 fixtures generated and structurally checked.`);
