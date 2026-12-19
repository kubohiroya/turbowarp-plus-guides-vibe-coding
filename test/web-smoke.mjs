// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true,...(process.env.VIBE_CHROMIUM_EXECUTABLE ? {executablePath:process.env.VIBE_CHROMIUM_EXECUTABLE}:{}),args:['--disable-dev-shm-usage']});
try {
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 await page.goto(new URL('../docs/talk-lessons/index.html',import.meta.url).href);
 assert.equal(await page.locator('article').count(),15);
 assert.equal(await page.locator('figure[data-diagram]').count(),60);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 const figure=page.locator('figure[data-diagram]').first();
 const img=figure.locator('img');
 assert.match(await img.getAttribute('src'),/-1\.png$/);
 await figure.getByRole('button',{name:'場面2'}).click();assert.match(await img.getAttribute('src'),/-2\.png$/);
 await figure.getByRole('button',{name:'再生'}).click();assert.match(await img.getAttribute('src'),/\.gif$/);
 await figure.getByRole('button',{name:'停止'}).click();assert.match(await img.getAttribute('src'),/-2\.png$/);
 await figure.getByRole('button',{name:'場面2'}).focus();await page.keyboard.press('ArrowRight');
 assert.match(await img.getAttribute('src'),/-3\.png$/);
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
 console.log('Web smoke passed: 15 lessons, 60 diagrams, responsive viewport, still/play/stop/keyboard');
} finally {await browser.close();}
