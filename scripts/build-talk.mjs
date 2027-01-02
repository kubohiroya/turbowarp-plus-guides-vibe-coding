// SPDX-License-Identifier: MPL-2.0
import {addGuideNavigation} from './guide-navigation.mjs';
import assert from 'node:assert/strict';
import {readFile, writeFile, mkdir, readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {lessonManifest,readCourse} from './lesson-dsl.ts';
import {localizeCourse,readLocale} from '@kubohiroya/turbowarp-plus-guides-template/src/i18n.mjs';
import template from '@kubohiroya/turbowarp-plus-guides-template/package.json' with {type: 'json'};
import {buildGlossary} from '@kubohiroya/turbowarp-plus-guides-template/src/specialist-glossary.mjs';
import {translateScript} from '@kubohiroya/turbowarp-plus-guides-template/src/ui.mjs';
import {languageLinks,localeArgument,wording,pageLinks} from './locale.mjs';
import {buildTalkAssets} from './build-talk-assets.mjs';
import {diagramIndex} from './diagram-index-view.mjs';
import {localeGlossary} from './locale-glossary.mjs';
import {readDs930,ds930Panel,ds930Unit,ds930Guide,ds930Anchor} from './ds930-references.mjs';
const root=fileURLToPath(new URL('../',import.meta.url)), locale=localeArgument(process.argv);
const docs=path.join(root,'docs',locale??''), output=path.join(docs,'talk-lessons');
const readJSON=async file=>JSON.parse(await readFile(file,'utf8'));
const json=(file,data)=>writeFile(file,JSON.stringify(data,null,2)+'\n');
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const arr=x=>Array.isArray(x)?x:[x];
const list=x=>'<ol>'+arr(x).map(v=>'<li>'+esc(v)+'</li>').join('')+'</ol>';
const base='https://kubohiroya.github.io/turbowarp-plus-guides-vibe-coding/'+(locale?locale+'/':'');
const editor='https://kubohiroya.github.io/turbowarp-plus-editor/editor.html?lang='+(locale??'ja');
const openProject=p=>editor+'&amp;autoplay=1&amp;screen=editor&amp;project_url='+encodeURIComponent(base+p);
const openGuide=file=>editor+'&amp;twPlusLesson='+encodeURIComponent(base+'talk-lessons/'+file);
const css=`:root{color-scheme:light dark;--page:#f3f6fb;--ink:#263044;--link:#324e89}*{box-sizing:border-box}body{margin:0;background:#f3f6fb;color:#263044;font:16px/1.75 system-ui,sans-serif}main{max-width:1760px;margin:auto;padding:24px}header,article,section.panel{background:white;border:1px solid #dce3ef;border-radius:14px;padding:22px;margin:16px 0}h1{font-size:clamp(24px,4vw,34px);line-height:1.3}h2{font-size:23px}h3{font-size:18px}a{color:#324e89}a:focus-visible,button:focus-visible,summary:focus-visible{outline:3px solid #7c3aed;outline-offset:3px}img{max-width:100%;height:auto;display:block;border-radius:8px}figure{margin:12px 0}figcaption{font-size:.93em}article:target{outline:2px solid #7956d8;scroll-margin-top:12px}main #diagram-index .di-view{aspect-ratio:16/9}nav{text-align:center}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,310px),1fr));gap:14px}.diagram{border:1px solid #dce3ef;padding:12px;border-radius:10px}.callout{background:#eef2fb;border-left:4px solid #343c78;padding:12px}.actions{display:flex;gap:8px;flex-wrap:wrap}.actions a{padding:8px 12px;border-radius:7px;background:#edf1fa}summary{cursor:pointer;font-weight:600}li{margin:6px 0}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f4f6fa;padding:12px;border-radius:8px}table{border-collapse:collapse;width:100%;table-layout:fixed}.capability-table{overflow-x:auto;max-width:100%;overflow-wrap:anywhere}.capability-table table{min-width:760px}.capability-table caption{text-align:left;font-weight:bold;padding-bottom:8px}.capability-table th[scope=row]{background:#eef2fb}.env-scope{overflow-wrap:anywhere}td,th{border:1px solid #dce3ef;padding:8px;text-align:left;vertical-align:top}@media(max-width:500px){main{padding:9px}header,article,section.panel{padding:13px}}@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important}}@media(prefers-color-scheme:dark){:root{--page:#172037;--ink:#edf2ff;--link:#cabaff}body{background:#172037;color:#edf2ff}header,article,section.panel{background:#222e47;border-color:#435371}a{color:#cabaff}.diagram,td,th{border-color:#435371}.callout{background:#2a3552;border-left-color:#8a93d8}.actions a{background:#2f3b58}pre{background:#1b2540}.capability-table th[scope=row]{background:#2a3552}}`;
// file は docs（英語版は docs/<locale>）からのパス。
const wholePage=(file,title,body)=>'<!doctype html><html lang="'+(locale??'ja')+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(title)+'</title><style>'+css+'</style></head><body><main>'+languageLinks(root,locale,file)+body+'</main></body></html>\n';
const page=(...args)=>locale?pageLinks(wholePage(...args)):wholePage(...args);
// Keep all four illustrations together for readers who open a unit directly.
const diagram=d=>`<figure class="diagram">
    <h4>${esc(d.category)}${t('：')}${esc(d.title)}</h4>
    <picture><source media="(prefers-reduced-motion: reduce)" srcset="${esc(d.poster)}">
        <img src="${esc(d.gif)}" alt="" width="640" height="360" loading="lazy"></picture>
    <figcaption>${list(d.frames)}</figcaption>
</figure>`;
const {course:original,lessons:source}=await readCourse(root);
const translation=locale?await readLocale(root,locale,source,{toManifest:lessonManifest}):null;
const lessons=translation?.lessons??source, course=translation?{...original,...await localizeCourse(root,locale,original)}:original;
assert.equal(lessons.length,15);
const t=await wording(root,locale,['pages','ds930',...lessons.map(({entry})=>entry.id)]);
const ds930=await readDs930(root,lessons.map(({entry})=>entry));
// 節番号などはそのまま、文だけを訳す。
if(locale){ds930.scope=t(ds930.scope);ds930.document.title=t(ds930.document.title);ds930.units=t.all(ds930.units);}
const glossary=locale?await localeGlossary(root,locale,source,lessons):null;
await mkdir(output,{recursive:true});await mkdir(path.join(docs,'work'),{recursive:true});
await buildTalkAssets(root,{output,t});
const player=['diagram-index.css','diagram-index.js'];
for(const name of player)await writeFile(path.join(output,name),translateScript(await readFile(path.join(root,'scripts',name),'utf8'),locale));
const diagrams=(await readJSON(path.join(output,'diagrams.json'))).diagrams;
assert.equal(diagrams.length,60);
const items=[];
const units=[];
const diagramsById=new Map();
const cards=[];
const assessments=t.all(await readJSON(path.join(root,'story/assessment-checks.json')));
assert.equal(Object.keys(assessments).length,lessons.length);
const realAiGuide=t.all(await readJSON(path.join(root,'exercises/real-ai-guide.json')));
const renderRealAi=(u,i)=>{
    const r=u.realAi;
    assert.ok(r && typeof r.start==='string' && r.start.trim() && typeof r.fallback==='string' && r.fallback.trim(),u.id+' realAi start/fallback');
    for(const k of ['steps','checks'])assert.ok(Array.isArray(r[k])&&r[k].length>=2&&r[k].every(t=>typeof t==='string'&&t.trim()),u.id+' realAi '+k);
    return `<section class="panel" id="real-ai-${String(i+1).padStart(2,'0')}" data-real-ai="${esc(u.id)}"><h3>${t('実AIで実習する（Codex / Claude Code）')}</h3><p>${t('{open}共通の実AI導入ガイド（別タブ）{close}を先に確認してください。実AIを利用できない場合は、上の固定資料で学べます。',{open:'<a href="real-ai.html" target="_blank" rel="noopener">',close:'</a>'})}</p><p><strong>${t('開始作品：')}</strong>${esc(r.start)}</p><p>${t('AIに送る内容は上の「指示の例」を参照してください。')}</p><h4>${t('実AIとEditorの操作')}</h4>${list(r.steps)}<h4>${t('確認すること')}</h4>${list(r.checks)}<p><strong>${t('困ったとき：')}</strong>${esc(r.fallback)}</p></section>`;
};

for(const [i,{entry,manifest}] of lessons.entries()){
    assert.ok(assessments[entry.id]?.trim(),entry.id);
    const {figures,...unit}=await readJSON(path.join(root,'exercises/units',entry.id+'.json')),u=t.all(unit);
    // 図の文言は図と一緒に訳してある。ここでは、使わなくなった訳を見つけるために読む。
    for(const f of figures)t.all([f.title,f.frames,f.visuals.map(v=>v.split('=')[1])]);
    assert.equal(u.id,entry.id);
    const ds=diagrams.filter(d=>d.unit===entry.id);
    assert.equal(ds.length,4);
    const guide={...ds930Guide(manifest,i,t),diagrams:ds.map(d=>({category:d.category,title:d.title,description:d.frames.join(' → '),src:d.gif,captions:d.frames}))};
    // Both indexes and the help popup consume the same four diagrams in course order.
    const project='work/'+entry.id+'-4.0.sb3';
    units.push({id:entry.id,title:u.title,project:'../'+project,launchHref:openProject(project)});
    diagramsById.set(entry.id,guide.diagrams);
    await json(path.join(output,entry.file),guide);
    items.push({...entry,title:manifest.title,summary:manifest.summary,project:'../work/'+entry.id+'-4.0.sb3',script:'../work/'+entry.id+'.k4.yml'});
    const actual=manifest.sections.map(s=>`<h3>${esc(s.title)}</h3><ol>${s.steps.map(step=>`<li${glossary?` id="${glossary.anchor(entry.id,step.id)}"`:''}><strong>${step.actor==='pura'?t('プラ'):t('モコ')}</strong>${t('：')}${esc(step.text)}${glossary?.notes(entry.id,s.id,step.id)??''}</li>`).join('')}</ol>`).join('');
    cards.push(`<article id="chapter-${String(i+1).padStart(2,'0')}"><h2>${i+1}. ${esc(manifest.title)}</h2><p>${esc(manifest.summary)}${t('　目安：')}${esc(u.minutes)}</p><div class="actions"><a href="${openProject('work/'+entry.id+'-4.0.sb3')}" target="_blank" rel="noopener">${t('Plus Editorで講座を開く')}</a></div><details class="alt-use"><summary>${t('この教材を別の形で利用する')}</summary><div class="actions"><a href="../work/${entry.id}-4.0.sb3" download>${t('作品を保存（SB3）')}</a><a href="${openGuide(entry.file)}" target="_blank" rel="noopener">${t('会話ガイド')}</a><a href="../work/${entry.id}.k4.yml">${t('DSL台本')}</a></div></details><p class="callout">${t('講座と練習作品は別のタブで開いてください。会話を進めても実技は完了しません。')}<a href="../exercises/" target="_blank" rel="noopener">${t('練習用作品一覧（別タブ）')}</a> · <a href="environment.html" target="_blank" rel="noopener">${t('環境別能力表（別タブ）')}</a></p><h3>${t('実習（認証不要の固定資料・基本手順）')}</h3><p><a href="#real-ai-${String(i+1).padStart(2,'0')}">${t('実AIで実習する')}</a> · <a href="real-ai.html">${t('共通の実AI導入ガイド')}</a> · <a href="#${ds930Anchor(i)}">${t('DS-930：参照箇所と問い')}</a></p><p><strong>${t('開始条件：')}</strong>${esc(u.start)}</p><p><strong>${t('到達目標：')}</strong>${esc(u.goal)}</p><h4>${t('指示の例（固定例・実AIは任意）')}</h4><pre>${esc(u.prompt)}</pre><h4>${t('期待する結果')}</h4><p>${esc(u.expected)}</p><h4>${t('操作・観察')}</h4>${list(u.steps)}<h4>${t('確認条件')}</h4>${list(u.checks)}<h4>${t('自分で確かめる課題')}</h4><p>${esc(assessments[entry.id])}</p><p><strong>${t('代替：')}</strong>${esc(u.fallback)}</p>${ds930Unit(ds930,entry.id,i,t)}${renderRealAi(u,i)}<details><summary>${t('この単元の図解をまとめて見る')}</summary><div class="grid">${ds.map(diagram).join('')}</div></details>
        <details><summary>${t('会話を読む（台本から生成）')}</summary>${actual}</details>
        <nav class="actions" aria-label="${t('単元間の移動')}">${i>0?'<a href="#chapter-'+String(i).padStart(2,'0')+'">'+t('← 前の単元')+'</a>':''}<a href="#diagram-index">${t('図解目次に戻る')}</a>${i+1<lessons.length?'<a href="#chapter-'+String(i+2).padStart(2,'0')+'">'+t('次の単元 →')+'</a>':'<a href="../exercises/evaluation.md" download>'+t('振り返り・確認票 →')+'</a>'}</nav></article>`);
}
await json(path.join(output,'index.json'),{version:1,course:course.id,title:course.title,lessons:items});
const instructions='<p>'+t('星集めゲームを題材に、AIへの指示、試行錯誤、仕様、レビュー、復元、テストを学びます。AI・GitHubのアカウントなしでも固定例と独立作品で学習できます。実AIや送信は許可済みの環境でのみ行います。')+'</p><p>'+t('ステージをクリックして会話を進めます。Spaceキーで一時停止と再生を切り替え、左右キーで発話、上下キーで場面を移動できます。「解説」から、この単元の4種類の図解を見比べられます。Plus Editorで復元を試すときは、別のタブで練習用の作品を開いてください。')+'</p>';
const toc='<ol>'+items.map((x,i)=>`<li><a href="#chapter-${String(i+1).padStart(2,'0')}">${esc(x.title)}</a> · <a href="#${ds930Anchor(i)}">${t('DS-930の問い')}</a></li>`).join('')+'</ol>';
const all=`<a href="${openProject('work/vibe-coding-4.0.sb3')}" target="_blank" rel="noopener">${t('全15単元の通し版を開く')}</a> <a href="../work/vibe-coding-4.0.sb3" download>${t('通し版SB3')}</a>`;
const capabilities=t.all(await readJSON(path.join(root,'exercises/environment-capabilities.json')));
assert.equal(capabilities.version,1);
const capabilityTable=(title,headers,rows,fields)=>`<div class="capability-table" tabindex="0" role="region" aria-label="${esc(t('{title}（横にスクロール可能）',{title}))}"><table><caption>${esc(title)}</caption><thead><tr>${headers.map(h=>`<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr data-capability="${esc(row.id)}">${fields.map((f,i)=>i===0?`<th scope="row">${esc(row[f])}</th>`:`<td>${esc(row[f])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const envLink=href=>`<section class="panel"><h2>${t('環境と権限')}</h2><p>${esc(capabilities.principle)}</p><p><a href="${esc(href)}">${t('環境別能力表・GitHub操作別の条件・検証範囲を見る')}</a></p></section>`;
// 教員向け補足資料は日本語だけで、英語版からも同じファイルに案内する。
const notes=prefix=>locale?prefix+'../':prefix;
const environmentPage=`<header><h1>${esc(capabilities.title)}</h1><p>${t('確認日：')}${esc(capabilities.updated)}</p><p>${esc(capabilities.principle)}</p><div class="actions"><a href="../">${t('講座目次')}</a><a href="index.html">${t('単元一覧')}</a><a href="../exercises/">${t('練習作品')}</a></div></header>
<section class="panel" id="environment"><h2>${t('作品の保存・編集環境')}</h2>${capabilityTable(t('環境ごとの対応と確認状況'),['環境','利用条件','作品の保存・操作','外部AI・CLI連携','今回の確認状況'].map(h=>t(h)),capabilities.environments,['name','condition','storage','external','evidence'])}</section>
<section class="panel" id="github"><h2>${t('GitHub接続と操作ごとの権限')}</h2>${capabilityTable(t('対象リポジトリへの接続なし／あり'),['操作','接続なし','接続あり・必要な許可','今回の確認状況'].map(h=>t(h)),capabilities.github,['operation','disconnected','connected','evidence'])}</section>
<section class="panel" id="constraints"><h2>${t('安全に使うための条件')}</h2><ul>${capabilities.constraints.map(text=>`<li>${esc(text)}</li>`).join('')}</ul></section>
<section class="panel env-scope" id="scope"><h2>${t('検証範囲と未確認事項')}</h2><p>${esc(capabilities.scope)}</p><h3>${t('参照した機能ガイド・実測記録')}</h3><ul>${capabilities.references.map(ref=>`<li><a href="${esc(ref.url)}" target="_blank" rel="noopener">${esc(ref.label)}</a></li>`).join('')}</ul></section>`;
await writeFile(path.join(output,'environment.html'),page('talk-lessons/environment.html',capabilities.title,environmentPage));
const realAiPage=`<header><h1>${esc(realAiGuide.title)}</h1><p>${esc(realAiGuide.intro)}</p><div class="actions"><a href="../">${t('講座トップ')}</a><a href="index.html">${t('各単元の実AI手順')}</a><a href="../exercises/">${t('練習作品')}</a><a href="environment.html">${t('環境別能力表')}</a></div></header>
<section class="panel"><h2>${t('どちらか一方を選ぶ')}</h2><p>${t('公式導入資料の確認日：{date}。導入・認証・許可の表示は製品や版に従ってください。',{date:esc(realAiGuide.checked)})}</p><ul>${realAiGuide.tools.map(tool=>`<li><a href="${esc(tool.url)}" target="_blank" rel="noopener">${t('{name} の公式導入ガイド',{name:esc(tool.name)})}</a>${t('：起動 {command}、作業ルール {rule}',{command:'<code>'+esc(tool.command)+'</code>',rule:'<code>'+esc(tool.rule)+'</code>'})}</li>`).join('')}</ul></section>
${realAiGuide.sections.map(s=>`<section class="panel" id="${esc(s.id)}"><h2>${esc(s.title)}</h2>${list(s.steps)}</section>`).join('')}
<section class="panel"><h2>${t('既存の機能ガイド')}</h2><ul>${realAiGuide.references.map(ref=>`<li><a href="${esc(ref.url)}" target="_blank" rel="noopener">${esc(ref.label)}</a></li>`).join('')}</ul><h3>${t('単元別の実AI手順')}</h3><ol>${items.map((x,i)=>`<li><a href="index.html#real-ai-${String(i+1).padStart(2,'0')}">${esc(x.title)}</a> · <a href="index.html#${ds930Anchor(i)}">${t('DS-930の問い')}</a></li>`).join('')}</ol></section>
${ds930Panel(ds930,'../','',t,notes('../'))}`;
await writeFile(path.join(output,'real-ai.html'),page('talk-lessons/real-ai.html',realAiGuide.title,realAiPage));

const header=`<header><h1>${esc(course.title)}</h1><p>${esc(course.summary)}</p></header>`;
const textIndex=contents=>`<details class="toc"><summary>${t('文字の目次')}</summary>${contents}</details>`;
await writeFile(path.join(output,'index.html'),page('talk-lessons/index.html',course.title,`${header}
    <nav>${all} <a href="real-ai.html">${t('実AI導入ガイド')}</a> <a href="../exercises/">${t('練習作品')}</a> <a href="../exercises/evaluation.md" download>${t('学習記録・試用評価票（Markdown）')}</a></nav>
    ${diagramIndex(units,diagramsById,'',locale)}
    ${textIndex(toc)}
    <section class="panel"><h2>${t('使い方')}</h2>${instructions}</section>
    ${envLink("environment.html")}${ds930Panel(ds930,'../','',t,notes('../'))}${cards.join('')}<footer><a href="../">${t('講座トップに戻る')}</a></footer>`));
const links=items.map((x,i)=>`<li><a href="talk-lessons/#chapter-${String(i+1).padStart(2,'0')}">${esc(x.title)}</a> — ${esc(x.summary)}</li>`);
await writeFile(path.join(docs,'index.html'),page('index.html',course.title,`${header}
    <nav><a href="talk-lessons/">${t('全15単元の会話・実習・図解')}</a> <a href="talk-lessons/real-ai.html">${t('実AI導入ガイド')}</a> <a href="exercises/">${t('練習作品')}</a> <a href="exercises/evaluation.md" download>${t('学習記録・試用評価票')}</a></nav>
    ${diagramIndex(units,diagramsById,'talk-lessons/',locale)}
    ${textIndex('<ol>'+links.join('')+'</ol>')}
    <section class="panel"><h2>${t('使い方')}</h2>${instructions}</section>
    ${envLink("talk-lessons/environment.html")}${ds930Panel(ds930,'','talk-lessons/index.html#ds930-references',t,notes(''))}`));
await writeFile(path.join(docs,'work/vibe-coding-index.html'),page('work/vibe-coding-index.html',course.title,`<h1>${esc(course.title)}</h1><a href="../talk-lessons/">${t('単元一覧')}</a> · <a href="vibe-coding-4.0.sb3" download>${t('通し版SB3')}</a>`));
if(locale){
    await writeFile(path.join(docs,'glossary.html'),page('glossary.html',glossary.title,glossary.page(items,course.title)));
    await addGuideNavigation(root,course.id,locale);
    t.finish(['pages','ds930',...lessons.map(({entry})=>entry.id)]);
    console.log(locale+': generated '+items.length+' talk guides.');
    process.exit();
}
const glossaryFiles = buildGlossary(root, course, lessons);
await addGuideNavigation(root, course.id);
const hash=async p=>createHash('sha256').update(await readFile(p)).digest('hex');
const sourcePaths=['story/terms.tsv', 'exercises/ds930-references.json','scripts/ds930-references.mjs','docs/'+ds930.document.teacherNotes,'story/assessment-checks.json','scripts/guide-navigation.mjs','scripts/diagram-index-view.mjs',...player.map(file=>'scripts/'+file),'exercises/environment-capabilities.json','exercises/real-ai-guide.json','story/course.json','scripts/build-talk.mjs','scripts/locale.mjs','scripts/build-talk-assets.mjs','scripts/lesson-dsl.ts','scripts/build-diagrams.mjs',...lessons.flatMap(({entry})=>['story/'+entry.source,'story/'+entry.presentation,'exercises/units/'+entry.id+'.json']),...['pura-explain.svg','moko-think.svg','moko-celebrate.svg'].map(f=>'story/assets/'+f)];
const files=[...glossaryFiles, ...player,'index.json','index.html','environment.html','real-ai.html','diagrams.json','../index.html','../'+ds930.document.teacherNotes,...items.map(i=>i.file),...(await readdir(path.join(output,'assets'))).map(s=>'assets/'+s)];
await json(path.join(output,'build-manifest.json'),{version:1,issue:'kubohiroya/turbowarp-plus-guides-vibe-coding#1',course:course.id,lessons:items.length,template:template.version,sources:Object.fromEntries(await Promise.all(sourcePaths.map(async p=>[p,await hash(path.join(root,p))]))),files:Object.fromEntries(await Promise.all(files.map(async f=>[f,await hash(path.join(output,f))])))});
console.log('Generated '+items.length+' talk guides and 60 diagrams.');
