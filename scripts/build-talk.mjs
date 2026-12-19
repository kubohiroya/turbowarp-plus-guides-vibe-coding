// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import {readFile, writeFile, mkdir, readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readCourse} from './lesson-dsl.ts';
import {buildTalkAssets} from './build-talk-assets.mjs';
const root=fileURLToPath(new URL('../',import.meta.url)), output=path.join(root,'docs/talk-lessons');
const readJSON=async file=>JSON.parse(await readFile(file,'utf8'));
const json=(file,data)=>writeFile(file,JSON.stringify(data,null,2)+'\n');
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const arr=x=>Array.isArray(x)?x:[x];
const list=x=>'<ol>'+arr(x).map(v=>'<li>'+esc(v)+'</li>').join('')+'</ol>';
const base='https://kubohiroya.github.io/turbowarp-plus-guides-vibe-coding/';
const editor='https://kubohiroya.github.io/turbowarp-plus-editor/editor.html?lang=ja';
const openProject=p=>editor+'&amp;autoplay=1&amp;screen=editor&amp;project_url='+encodeURIComponent(base+p);
const openGuide=file=>editor+'&amp;twPlusLesson='+encodeURIComponent(base+'talk-lessons/'+file);
const css=`*{box-sizing:border-box}body{margin:0;background:#f3f6fb;color:#263044;font:16px/1.75 system-ui,sans-serif}main{max-width:1050px;margin:auto;padding:24px}header,article,section.panel{background:white;border:1px solid #dce3ef;border-radius:14px;padding:22px;margin:16px 0}h1{font-size:clamp(24px,4vw,34px);line-height:1.3}h2{font-size:23px}h3{font-size:18px}a{color:#324e89}a:focus-visible,button:focus-visible,summary:focus-visible{outline:3px solid #7c3aed;outline-offset:3px}img{max-width:100%;height:auto;display:block;border-radius:8px}figure{margin:12px 0}figcaption{font-size:.93em}button{font:inherit;border:1px solid #9baac0;border-radius:7px;background:white;padding:5px 12px;cursor:pointer}button[aria-pressed=true]{background:#343c78;color:white}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,310px),1fr));gap:14px}.diagram{border:1px solid #dce3ef;padding:12px;border-radius:10px}.callout{background:#eef2fb;border-left:4px solid #343c78;padding:12px}.actions{display:flex;gap:8px;flex-wrap:wrap}.actions a{padding:8px 12px;border-radius:7px;background:#edf1fa}summary{cursor:pointer;font-weight:600}li{margin:6px 0}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f4f6fa;padding:12px;border-radius:8px}table{border-collapse:collapse;width:100%;table-layout:fixed}.capability-table{overflow-x:auto;max-width:100%;overflow-wrap:anywhere}.capability-table table{min-width:760px}.capability-table caption{text-align:left;font-weight:bold;padding-bottom:8px}.capability-table th[scope=row]{background:#eef2fb}.env-scope{overflow-wrap:anywhere}td,th{border:1px solid #dce3ef;padding:8px;text-align:left;vertical-align:top}@media(max-width:500px){main{padding:9px}header,article,section.panel{padding:13px}}@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important}}`;
const js=`document.querySelectorAll('[data-diagram]').forEach(el=>{const img=el.querySelector('img'), cap=el.querySelector('figcaption'), buttons=[...el.querySelectorAll('button')];let idx=0;const frames=JSON.parse(el.dataset.frames), stills=JSON.parse(el.dataset.stills);function still(i){idx=i;img.src=stills[i];img.alt=frames[i];cap.textContent=frames[i];buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.frame===String(i))));}buttons.forEach(b=>b.addEventListener('click',()=>{if(b.dataset.frame!==undefined){still(Number(b.dataset.frame));}else if(b.dataset.play!==undefined){img.src=el.dataset.gif;img.alt=frames.join(' → ');cap.textContent='再生中：'+frames.join(' → ');buttons.forEach(x=>x.setAttribute('aria-pressed',String(x===b)));}else{still(idx)}}));el.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();still((idx+(e.key==='ArrowRight'?1:2))%3)}});});`;
const page=(title,body)=>'<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(title)+'</title><style>'+css+'</style></head><body><main>'+body+'</main><script>'+js+'</script></body></html>\n';
const diagram=d=>`<figure class="diagram" data-diagram data-gif="${esc(d.gif)}" data-frames="${esc(JSON.stringify(d.frames))}" data-stills="${esc(JSON.stringify(d.stills))}"><h3>${esc(d.category)}：${esc(d.title)}</h3><img src="${esc(d.poster)}" alt="${esc(d.frames[0])}" width="640" height="360" loading="lazy"><figcaption aria-live="polite">${esc(d.frames[0])}</figcaption><div class="actions" aria-label="図解の操作">${[0,1,2].map(i=>`<button type="button" data-frame="${i}" aria-pressed="${i===0}" aria-label="場面${i+1}">${i+1}</button>`).join('')}<button type="button" data-play aria-pressed="false">再生</button><button type="button" data-stop aria-pressed="false">停止</button><a href="${esc(d.gif)}" download>GIF</a></div><details><summary>3場面の説明</summary>${list(d.frames)}</details></figure>`;
const {course,lessons}=await readCourse(root);
assert.equal(lessons.length,15);
await mkdir(output,{recursive:true});await mkdir(path.join(root,'docs/work'),{recursive:true});
await buildTalkAssets(root);
const diagrams=(await readJSON(path.join(output,'diagrams.json'))).diagrams;
assert.equal(diagrams.length,60);
const items=[];
const cards=[];
for(const [i,{entry,manifest}] of lessons.entries()){
    const u=await readJSON(path.join(root,'exercises/units',entry.id+'.json'));
    assert.equal(u.id,entry.id);
    const ds=diagrams.filter(d=>d.unit===entry.id);
    assert.equal(ds.length,4);
    const guide={...manifest,diagrams:ds.map(d=>({category:d.category,title:d.title,description:d.frames.join(' → '),src:d.gif,captions:d.frames}))};
    await json(path.join(output,entry.file),guide);
    items.push({...entry,title:manifest.title,summary:manifest.summary,project:'../work/'+entry.id+'-4.0.sb3',script:'../work/'+entry.id+'.k4.yml'});
    const actual=manifest.sections.map(s=>`<h3>${esc(s.title)}</h3><ol>${s.steps.map(step=>`<li><strong>${step.actor==='pura'?'プラ':'モコ'}</strong>：${esc(step.text)}</li>`).join('')}</ol>`).join('');
    cards.push(`<article id="chapter-${String(i+1).padStart(2,'0')}"><h2>${i+1}. ${esc(manifest.title)}</h2><p>${esc(manifest.summary)}　目安：${esc(u.minutes)}</p><div class="actions"><a href="${openProject('work/'+entry.id+'-4.0.sb3')}" target="_blank" rel="noopener">Plus Editorで講座を開く</a><a href="../work/${entry.id}-4.0.sb3" download>SB3</a><a href="${openGuide(entry.file)}" target="_blank" rel="noopener">会話ガイド</a><a href="../work/${entry.id}.k4.yml">DSL台本</a></div><p class="callout">講座と練習作品は別のタブで開いてください。会話を進めても実技は完了しません。<a href="../exercises/" target="_blank" rel="noopener">練習用作品一覧（別タブ）</a> · <a href="environment.html" target="_blank" rel="noopener">環境別能力表（別タブ）</a></p><h3>実習</h3><p><strong>開始条件：</strong>${esc(u.start)}</p><p><strong>到達目標：</strong>${esc(u.goal)}</p><h4>指示の例（固定例・実AIは任意）</h4><pre>${esc(u.prompt)}</pre><h4>期待する結果</h4><p>${esc(u.expected)}</p><h4>操作・観察</h4>${list(u.steps)}<h4>確認条件</h4>${list(u.checks)}<p><strong>代替：</strong>${esc(u.fallback)}</p><h3>図解</h3><div class="grid">${ds.map(diagram).join('')}</div><details><summary>会話を読む（台本から生成）</summary>${actual}</details></article>`);
}
await json(path.join(output,'index.json'),{version:1,course:course.id,title:course.title,lessons:items});
const instructions='<p>星集めゲームを題材に、AIへの指示、試行錯誤、仕様、レビュー、復元、テストを学びます。AI・GitHubのアカウントなしでも固定例と独立作品で学習できます。実AIや送信は許可済みの環境でのみ行います。</p><p>講座はステージをクリックして進み、Spaceで一時停止、左右で発話、上下で場面を移動できます。作品の復元は対応版Editorの通常起動で有効。操作対象は講座でなく別の使い捨て作品です。</p>';
const toc='<ol>'+items.map((x,i)=>`<li><a href="#chapter-${String(i+1).padStart(2,'0')}">${esc(x.title)}</a></li>`).join('')+'</ol>';
const all=`<a href="${openProject('work/vibe-coding-4.0.sb3')}" target="_blank" rel="noopener">全15単元の通し版を開く</a> · <a href="../work/vibe-coding-4.0.sb3" download>通し版SB3</a>`;
const capabilities=await readJSON(path.join(root,'exercises/environment-capabilities.json'));
assert.equal(capabilities.version,1);
const capabilityTable=(title,headers,rows,fields)=>`<div class="capability-table" tabindex="0" role="region" aria-label="${esc(title)}（横にスクロール可能）"><table><caption>${esc(title)}</caption><thead><tr>${headers.map(h=>`<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr data-capability="${esc(row.id)}">${fields.map((f,i)=>i===0?`<th scope="row">${esc(row[f])}</th>`:`<td>${esc(row[f])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const envLink=href=>`<section class="panel"><h2>環境と権限</h2><p>${esc(capabilities.principle)}</p><p><a href="${esc(href)}">環境別能力表・GitHub操作別の条件・検証範囲を見る</a></p></section>`;
const environmentPage=`<header><h1>${esc(capabilities.title)}</h1><p>確認日：${esc(capabilities.updated)}</p><p>${esc(capabilities.principle)}</p><div class="actions"><a href="../">講座目次</a><a href="index.html">単元一覧</a><a href="../exercises/">練習作品</a></div></header>
<section class="panel" id="environment"><h2>作品の保存・編集環境</h2>${capabilityTable('環境ごとの対応と確認状況',['環境','利用条件','作品の保存・操作','外部AI・CLI連携','今回の確認状況'],capabilities.environments,['name','condition','storage','external','evidence'])}</section>
<section class="panel" id="github"><h2>GitHub接続と操作ごとの権限</h2>${capabilityTable('対象リポジトリへの接続なし／あり',['操作','接続なし','接続あり・必要な許可','今回の確認状況'],capabilities.github,['operation','disconnected','connected','evidence'])}</section>
<section class="panel" id="constraints"><h2>安全に使うための条件</h2><ul>${capabilities.constraints.map(t=>`<li>${esc(t)}</li>`).join('')}</ul></section>
<section class="panel env-scope" id="scope"><h2>検証範囲と未確認事項</h2><p>${esc(capabilities.scope)}</p><h3>参照した機能ガイド・実測記録</h3><ul>${capabilities.references.map(ref=>`<li><a href="${esc(ref.url)}" target="_blank" rel="noopener">${esc(ref.label)}</a></li>`).join('')}</ul></section>`;
await writeFile(path.join(output,'environment.html'),page(capabilities.title,environmentPage));
await writeFile(path.join(output,'index.html'),page(course.title,`<header><h1>${esc(course.title)}</h1><p>${esc(course.summary)}</p>${instructions}<p>${all}</p><p><a href="../exercises/evaluation.md" download>学習記録・試用評価票（Markdown）</a></p></header>${envLink("environment.html")}<section class="panel"><h2>単元一覧</h2>${toc}</section>${cards.join('')}<footer><a href="../">目次に戻る</a></footer>`));
await writeFile(path.join(root,'docs/index.html'),page(course.title,`<header><h1>${esc(course.title)}</h1><p>${esc(course.summary)}</p>${instructions}<a href="talk-lessons/">全15単元の会話・実習・図解</a> · <a href="exercises/">練習作品</a> · <a href="exercises/evaluation.md" download>学習記録・試用評価票</a></header><section class="panel"><h2>目次</h2><ol>${items.map((x,i)=>`<li><a href="talk-lessons/#chapter-${String(i+1).padStart(2,'0')}">${esc(x.title)}</a> — ${esc(x.summary)}</li>`).join('')}</ol></section>${envLink("talk-lessons/environment.html")}`));
await writeFile(path.join(root,'docs/work/vibe-coding-index.html'),page(course.title,`<h1>${esc(course.title)}</h1><a href="../talk-lessons/">単元一覧</a> · <a href="vibe-coding-4.0.sb3" download>通し版SB3</a>`));
const hash=async p=>createHash('sha256').update(await readFile(p)).digest('hex');
const sourcePaths=['exercises/environment-capabilities.json','story/course.json','scripts/build-talk.mjs','scripts/build-talk-assets.mjs','scripts/lesson-dsl.ts','scripts/build-diagrams.mjs',...lessons.flatMap(({entry})=>['story/'+entry.source,'story/'+entry.presentation,'exercises/units/'+entry.id+'.json']),...['pura-explain.png','moko-think.png','moko-celebrate.png'].map(f=>'story/assets/'+f)];
const files=['index.json','index.html','environment.html','diagrams.json','../index.html',...items.map(i=>i.file),...(await readdir(path.join(output,'assets'))).map(s=>'assets/'+s)];
await json(path.join(output,'build-manifest.json'),{version:1,issue:'kubohiroya/turbowarp-plus-guides-vibe-coding#1',course:course.id,lessons:items.length,sources:Object.fromEntries(await Promise.all(sourcePaths.map(async p=>[p,await hash(path.join(root,p))]))),files:Object.fromEntries(await Promise.all(files.map(async f=>[f,await hash(path.join(output,f))])))});
console.log('Generated '+items.length+' talk guides and 60 diagrams.');
