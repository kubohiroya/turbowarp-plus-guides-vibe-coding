// SPDX-License-Identifier: MPL-2.0
// Test the deployed editor against unpublished course artifacts. No editor APIs are mocked.
import assert from 'node:assert/strict';
import {readFile, mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import {unzipSync, strFromU8} from 'fflate';
import {parse} from 'yaml';

const host = 'https://kubohiroya.github.io/turbowarp-plus-editor/';
const work = new URL('../docs/work/', import.meta.url);
const manifest = JSON.parse(await readFile(new URL('dsl-build-manifest.json', work)));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const report = new URL('../editor-test-results/', import.meta.url);
await mkdir(report, {recursive: true});
const browser = await chromium.launch({headless: true,
  ...(process.env.VIBE_CHROMIUM_EXECUTABLE ? {executablePath: process.env.VIBE_CHROMIUM_EXECUTABLE} : {}),
  ...(process.env.VIBE_BROWSER_PROXY ? {proxy: {server: process.env.VIBE_BROWSER_PROXY}} : {}),
  args: ['--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-angle=swiftshader']
});
const results = [];
try {
  // First cover each individual lesson and the combined edition, independently.
  for (const item of manifest.artifacts) {
    const context = await browser.newContext({viewport: {width: 1440, height: 900}, locale: 'ja-JP', ignoreHTTPSErrors: process.env.VIBE_TEST_IGNORE_HTTPS_ERRORS === '1'});
    const page = await context.newPage();
    const diagnostics = [];
    page.on('pageerror', e => diagnostics.push('pageerror: ' + e.message));
    page.on('console', m => {
      if (['error', 'warning'].includes(m.type())) diagnostics.push(m.type() + ': ' + m.text().slice(0, 600));
    });
    const file = await readFile(new URL(item.filename, work));
    assert.equal(digest(file), item.sha256);
    // Only enable the one pinned, generated, embedded runtime; never approve arbitrary projects.
    const project = JSON.parse(strFromU8(unzipSync(file)['project.json']));
    assert.deepEqual(project.extensions, ['kubohiroyakamishibai4']);
    const urls = project.extensionURLs;
    assert.deepEqual(Object.keys(urls), ['kubohiroyakamishibai4']);
    const prefix = 'data:text/javascript;base64,';
    assert.ok(urls.kubohiroyakamishibai4.startsWith(prefix));
    assert.equal(digest(Buffer.from(urls.kubohiroyakamishibai4.slice(prefix.length), 'base64')), manifest.app.runtimeSha256);
    const script = parse(await readFile(new URL(item.source, new URL('../', import.meta.url)), 'utf8'));
    const scene = Object.values(script.scenes)[0];
    const speeches = scene.flatMap(action => Object.entries(action)
      .filter(([key]) => /^(Pura|Moko)\.say$/.test(key)).map(([, value]) => value.text));
    const artifactUrl = host + '__vibe_ci__/' + item.filename;
    let served = 0;
    await context.route(artifactUrl, async route => {
      served++;
      await route.fulfill({status: 200, contentType: 'application/octet-stream', body: file});
    });
    const url = new URL('editor.html', host);
    url.search = new URLSearchParams({lang: 'ja', autoplay: '1', screen: 'editor', project_url: artifactUrl}).toString();
    const bubble = '[data-bubble-surface][visibility="visible"] [data-bubble-layer="text"]';
    const waitForSpeech = async expected => {
      await page.waitForFunction(({selector, text}) => {
        const normalize = s => s.replace(/\s+/gu, '');
        return [...document.querySelectorAll(selector)].some(el =>
          normalize(el.textContent || '').includes(normalize(text)));
      }, {selector: bubble, text: expected}, {timeout: 30000});
    };
    try {
      const response = await page.goto(url.href, {waitUntil: 'domcontentloaded', timeout: 45000});
      assert.ok(response?.ok(), 'Published Editor unavailable');
      // Autoplay can be held until the user accepts the embedded extension.
      // Use only the review action if it is actually present.
      const enable = page.getByRole('button', {name: /すべて有効にして実行|Enable all and run|Allow all and run/i});
      const firstSpeech = page.waitForFunction(selector => document.querySelector(selector), bubble, {timeout: 45000});
      const winner = await Promise.race([
        enable.waitFor({state:'visible', timeout:45000}).then(() => 'enable'),
        firstSpeech.then(() => 'speech')
      ]);
      if (winner === 'enable') await enable.click();
      await waitForSpeech(speeches[0]);
      assert.ok(served > 0, 'Fixture was not served');
      // The scene genuinely reached the first line, then respond to the documented arrow key.
      await page.keyboard.press('ArrowRight');
      await waitForSpeech(speeches[1]);
      assert.equal(await page.locator('[data-dsl4-runtime-error="true"]:visible').count(), 0);
      results.push({file: item.filename, status: 'passed', served});
      console.log('Editor passed: ' + item.filename + ' (startup and next dialogue)');
    } catch (error) {
      results.push({file: item.filename, status:'failed', served, error: String(error), diagnostics: diagnostics.slice(-20)});
      await page.screenshot({path: new URL(item.filename + '.png', report).pathname}).catch(() => {});
      console.error('Editor failed: ' + item.filename + ': ' + error.message);
      console.error(diagnostics.slice(-10).join('\n'));
      // Stop on a failure to avoid repeating a broken external/editor dependency 16 times.
      break;
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
  const {writeFile} = await import('node:fs/promises');
  await writeFile(new URL('report.json', report), JSON.stringify(results, null, 2) + '\n');
}
assert.equal(results.filter(result => result.status === 'passed').length, manifest.artifacts.length,
  'Not all project artifacts passed the deployed Editor smoke test');
