// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {localeArgument} from '../scripts/locale.mjs';
// --locale=en checks docs/en, which has the same pages with English names.
const locale=localeArgument(process.argv),docs=new URL(locale?`../docs/${locale}/`:'../docs/',import.meta.url);
const names=locale?{aspects:'What the pictures show',feature:'Feature',term:'Term',diagrams:'See all the diagrams for this unit',back:'Back to the diagram index',
 sheet:'Learning record and trial evaluation sheet (Markdown)',environments:'What each environment can do',guide:'Real-AI setup guide',
 references:'Sections to read and questions after practice, all 15 units',question:'Links to DS-930, and a question'}:
 {aspects:'図解の切り口',feature:'機能',term:'用語',diagrams:'この単元の図解をまとめて見る',back:'図解目次に戻る',
 sheet:'学習記録・試用評価票（Markdown）',environments:'環境別能力表',guide:'実AI導入ガイド',
 references:'全15単元の参照箇所と実習後の問い',question:'DS-930とのつながり・問い'};
const browser=await chromium.launch({headless:true,...(process.env.VIBE_CHROMIUM_EXECUTABLE ? {executablePath:process.env.VIBE_CHROMIUM_EXECUTABLE}:{}),args:['--disable-dev-shm-usage']});
try {
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 page.setDefaultTimeout(8000);
 const visibleWidth=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
 const chapter=page.locator('#diagram-index .di-card').first();
 const tabs=page.getByRole('group',{name:names.aspects}).getByRole('button');
 for(const file of ['index.html','talk-lessons/index.html']){
   await page.goto(new URL(file,docs).href);
   assert.equal(await page.locator('.di-card').count(),15);
   assert.deepEqual(await tabs.allTextContents(),[names.feature,names.term,'Plus Editor','FAQ']);
   assert.ok(await visibleWidth());
   await chapter.locator('canvas').waitFor();
   assert.equal(await chapter.locator('ol:visible li').count(),3);
   assert.equal(await chapter.locator('.di-desc').isVisible(),false);
   await tabs.first().focus();
   await page.keyboard.press('Tab');
   await page.keyboard.press('Enter');
   assert.equal(await tabs.nth(1).getAttribute('aria-pressed'),'true');
   await chapter.locator('canvas').waitFor();
   await page.emulateMedia({reducedMotion:'no-preference'});
   const gif=chapter.locator('img');
   await gif.evaluate(img=>img.decode());
   assert.equal(await chapter.locator('.di-desc').isVisible(),true);
   assert.equal(await chapter.locator('ol').isVisible(),false);
   assert.match(await gif.getAttribute('src'),/vibe-intro-2\.gif$/);
   assert.match(decodeURIComponent(await chapter.locator('.di-unit').getAttribute('href')), /work\/vibe-intro-4\.0\.sb3$/);
   await chapter.locator('.di-details').press('Enter');
   await page.waitForURL('**/talk-lessons/index.html#chapter-01');
   assert.ok(await page.locator('#chapter-01:target').isVisible());
   await page.emulateMedia({reducedMotion:'reduce'});
 }
 assert.equal(await page.locator('article').count(),15);
 assert.equal(await page.locator('figure.diagram').count(),60);
 const chapterOne=page.locator('#chapter-01');
 await chapterOne.getByText(names.diagrams).click();
 const still=chapterOne.locator('picture img').first();
 await still.scrollIntoViewIfNeeded();
 await still.evaluate(img=>img.decode());
 assert.match(await still.evaluate(img=>img.currentSrc),/-1\.png$/);
 assert.ok(await visibleWidth());
 await chapterOne.getByRole('link',{name:names.back}).click();
 await page.waitForURL('**/talk-lessons/index.html#diagram-index');
 assert.equal(await page.getByRole('link',{name:names.sheet}).count(),1);
 await page.goto(new URL('exercises/index.html',docs).href);
 assert.ok(await page.locator('a[href="evaluation.md"]').count());
 await page.getByRole('link',{name:names.environments}).click();
 assert.equal(await page.locator('[data-capability]').count(),12);
 assert.equal(await page.getByRole('table').count(),2);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'environment page flows on mobile');
 assert.ok(await page.locator('.capability-table').first().evaluate(el=>el.scrollWidth>el.clientWidth),'wide capability tables scroll inside their own region');
 await page.locator('.capability-table').first().focus();
 assert.equal(await page.locator('.capability-table').first().evaluate(el=>document.activeElement===el),true);
 await page.goto(new URL('index.html',docs).href);
 await page.getByRole('link',{name:names.guide,exact:true}).click();
 await page.waitForURL('**/talk-lessons/real-ai.html');
 assert.ok(await visibleWidth());
 assert.equal(await page.locator('a[href^="index.html#real-ai-"]').count(),15);
 await page.locator('a[href="index.html#real-ai-01"]').click();
 await page.waitForURL('**/index.html#real-ai-01');
 assert.ok(await page.locator('#real-ai-01:target').isVisible());
 assert.equal(await page.locator('[data-real-ai]').count(),15);
 assert.ok(await visibleWidth());
 // The same references are available without an AI login, from each entry surface.
 const files=['index.html','talk-lessons/index.html','talk-lessons/real-ai.html','exercises/index.html'];
 for(const file of files){
   await page.goto(new URL(file,docs).href);
   const refs=page.locator('#ds930-references');
   assert.ok(await refs.isVisible(),file);
   assert.equal(await refs.locator('a[href*="digital.go.jp/press/"]').count(),1,file);
   assert.equal(await refs.locator('a[href$=".pdf"]').count(),1,file);
   assert.equal(await refs.locator('a[href$="ds930-teacher-notes.md"][download]').count(),1,file);
   assert.ok(await visibleWidth(),file+' responsive references');
 }
 await page.getByRole('link',{name:names.references}).click();
 await page.waitForURL('**/talk-lessons/index.html#ds930-references');
 assert.equal(await page.locator('[data-ds930-unit]').count(),15);
 for(let i=1;i<=15;i++){
   const num=String(i).padStart(2,'0'),id='ds930-unit-'+num;
   const chapter=page.locator('#chapter-'+num);
   const link=chapter.locator('a[href="#'+id+'"]');
   await link.focus();
   await link.press('Enter');
   await page.waitForURL('**/talk-lessons/index.html#'+id);
   const section=page.locator('#'+id+':target');
   assert.ok(await section.isVisible(),id);
   assert.equal(await section.getByRole('heading',{name:names.question}).count(),1,id);
   assert.ok(await section.locator('a[href*=".pdf#page="]').count()>0,id);
   assert.ok(await visibleWidth(),id);
 }
 await page.goto(new URL('talk-lessons/real-ai.html',docs).href);
 assert.equal(await page.locator('a[href^="index.html#ds930-unit-"]').count(),15);
 await page.locator('a[href="index.html#ds930-unit-14"]').click();
 await page.waitForURL('**/talk-lessons/index.html#ds930-unit-14');
 assert.ok(await page.locator('#ds930-unit-14:target').isVisible());
 console.log((locale??'ja')+' web smoke passed: 15 lessons, 60 diagrams, two indexes, responsive viewport, reduced motion, keyboard, DS-930 references and 15 question links');
} finally {await browser.close();}
