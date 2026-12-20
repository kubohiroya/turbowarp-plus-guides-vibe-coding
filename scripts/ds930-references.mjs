// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';

const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const nonblank=v=>typeof v==='string'&&v.trim().length>0;
const httpsUrl=v=>nonblank(v)&&new URL(v).protocol==='https:';
export const ds930Anchor=i=>'ds930-unit-'+String(i+1).padStart(2,'0');

// One versioned reference catalog; update printed pages and the PDF offset together.
export async function readDs930(root,entries){
    const catalog=JSON.parse(await readFile(path.join(root,'exercises/ds930-references.json'),'utf8'));
    const d=catalog.document;
    assert.equal(catalog.version,1);
    assert.equal(d.id,'DS-930');
    for(const key of ['title','edition','published','teacherNotes'])assert.ok(nonblank(d[key]),key);
    assert.match(d.published,/^\d{4}-\d{2}-\d{2}$/);
    for(const key of ['announcement','pdf'])assert.ok(httpsUrl(d[key]),key);
    assert.equal(new URL(d.pdf).hash,'','PDF URL must not include a page fragment');
    assert.ok(Number.isInteger(d.pdfPageOffset)&&d.pdfPageOffset>=0);
    assert.ok(Number.isInteger(d.pdfPages)&&d.pdfPages>d.pdfPageOffset);
    assert.match(d.teacherNotes,/^[a-z0-9-]+\.md$/);
    assert.ok((await readFile(path.join(root,'docs',d.teacherNotes),'utf8')).trim());
    assert.ok(nonblank(catalog.scope));
    assert.deepEqual(Object.keys(catalog.units).sort(),entries.map(x=>x.id).sort(),'DS-930 coverage must match all lesson IDs');
    for(const entry of entries){
        const item=catalog.units[entry.id];
        assert.ok(nonblank(item.question),entry.id+' question');
        assert.ok(Array.isArray(item.references)&&item.references.length>0,entry.id);
        for(const r of item.references){
            assert.match(r.section,/^\d+\.\d+\.\d+(?:–\d+\.\d+\.\d+)?$/);
            assert.ok(nonblank(r.topic),entry.id);
            assert.ok(Array.isArray(r.pages)&&r.pages.length===2&&r.pages.every(Number.isInteger),entry.id);
            assert.ok(0<r.pages[0]&&r.pages[0]<=r.pages[1]&&r.pages[1]+d.pdfPageOffset<=d.pdfPages,entry.id+' pages');
        }
    }
    return catalog;
}

export const ds930PageUrl=(d,r)=>d.pdf+'#page='+(r.pages[0]+d.pdfPageOffset);
const printedPages=([a,b])=>a===b?'本文 p.'+a:'本文 pp.'+a+'–'+b;
const versionLabel=d=>d.id+' 第'+d.edition+'版（'+d.published+'公開）';

export function ds930Panel(catalog,prefix='',questionsHref=''){
    const d=catalog.document;
    return `<section class="panel" id="ds930-references"><h2>参考文献：デジタル庁 ${esc(d.title)}（DS-930）</h2><p>${esc(versionLabel(d))}。ページ番号は指針の本文番号です（PDFの通算ページは本文番号＋${d.pdfPageOffset}）。</p><p>${esc(catalog.scope)}</p><ul><li><a href="${esc(d.announcement)}" target="_blank" rel="noopener">デジタル庁の公表ページ（別タブ）</a></li><li><a href="${esc(d.pdf)}" target="_blank" rel="noopener">ガイドブック本文（PDF・別タブ）</a></li><li><a href="${esc(prefix+d.teacherNotes)}" download>全15単元の教員向け補足資料（Markdown）</a></li></ul>${questionsHref?`<p><a href="${esc(questionsHref)}">全15単元の参照箇所と実習後の問い</a></p>`:''}</section>`;
}

export function ds930Unit(catalog,id,i){
    const d=catalog.document,item=catalog.units[id];
    return `<aside class="callout" id="${ds930Anchor(i)}" data-ds930-unit="${esc(id)}" aria-labelledby="${ds930Anchor(i)}-title"><h4 id="${ds930Anchor(i)}-title">DS-930とのつながり・問い</h4><p><strong>実習後に考える問い：</strong>${esc(item.question)}</p><ul>${item.references.map(r=>`<li><a href="${esc(ds930PageUrl(d,r))}" target="_blank" rel="noopener">第${esc(r.section)}節（${esc(printedPages(r.pages))}）</a>：${esc(r.topic)}</li>`).join('')}</ul><p><a href="#ds930-references">${esc(versionLabel(d))}・参照資料</a>。固定資料でも考えられます。</p></aside>`;
}

// Preserve the DSL and its presentation sidecars. The generated guide gets an
// ordinary link alongside its existing exercise links, not another utterance.
export function ds930Guide(manifest,i){
    const sections=structuredClone(manifest.sections);
    const practice=sections.find(s=>s.id==='practice');
    const step=practice?.steps.find(s=>s.links?.some(l=>l.url==='index.html#chapter-'+String(i+1).padStart(2,'0')));
    assert.ok(step,manifest.id+' practice link');
    step.links.push({label:'DS-930：この単元の参照箇所と問い',url:'index.html#'+ds930Anchor(i)});
    return {...manifest,sections};
}
