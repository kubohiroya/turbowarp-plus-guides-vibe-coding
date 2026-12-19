// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true,...(process.env.VIBE_CHROMIUM_EXECUTABLE ? {executablePath:process.env.VIBE_CHROMIUM_EXECUTABLE}:{}),args:['--disable-dev-shm-usage']});
try {
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 page.setDefaultTimeout(8000);
 const visibleWidth=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
 const chapter=page.locator('#diagram-index .di-card').first();
 const tabs=page.getByRole('group',{name:'図解の切り口'}).getByRole('button');
 for(const file of ['index.html','talk-lessons/index.html']){
   await page.goto(new URL('../docs/'+file,import.meta.url).href);
   assert.equal(await page.locator('.di-card').count(),15);
   assert.deepEqual(await tabs.allTextContents(),['機能','用語','Plus Editor','FAQ']);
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
   await chapter.getByRole('link').focus();
   await page.keyboard.press('Enter');
   await page.waitForURL('**/talk-lessons/index.html#chapter-01');
   assert.ok(await page.locator('#chapter-01:target').isVisible());
   await page.emulateMedia({reducedMotion:'reduce'});
 }
 assert.equal(await page.locator('article').count(),15);
 assert.equal(await page.locator('figure.diagram').count(),60);
 const chapterOne=page.locator('#chapter-01');
 await chapterOne.getByText('この単元の図解をまとめて見る').click();
 const still=chapterOne.locator('picture img').first();
 await still.scrollIntoViewIfNeeded();
 await still.evaluate(img=>img.decode());
 assert.match(await still.evaluate(img=>img.currentSrc),/-1\.png$/);
 assert.ok(await visibleWidth());
 await chapterOne.getByRole('link',{name:'図解目次に戻る'}).click();
 await page.waitForURL('**/talk-lessons/index.html#diagram-index');
 assert.equal(await page.getByRole('link',{name:'学習記録・試用評価票（Markdown）'}).count(),1);
 await page.goto(new URL('../docs/exercises/index.html',import.meta.url).href);
 assert.ok(await page.locator('a[href="evaluation.md"]').count());
 await page.getByRole('link',{name:'環境別能力表'}).click();
 assert.equal(await page.locator('[data-capability]').count(),12);
 assert.equal(await page.getByRole('table').count(),2);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'environment page flows on mobile');
 assert.ok(await page.locator('.capability-table').first().evaluate(el=>el.scrollWidth>el.clientWidth),'wide capability tables scroll inside their own region');
 await page.locator('.capability-table').first().focus();
 assert.equal(await page.locator('.capability-table').first().evaluate(el=>document.activeElement===el),true);
 console.log('Web smoke passed: 15 lessons, 60 diagrams, two indexes, responsive viewport, reduced motion and keyboard');
} finally {await browser.close();}
