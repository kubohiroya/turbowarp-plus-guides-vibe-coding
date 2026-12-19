// SPDX-License-Identifier: MPL-2.0
// Manual, read-only live check. This is deliberately not part of ordinary CI:
// GitHub's public API can be unavailable, slow, or rate-limited, and PR #1 may change.
// Build fixtures beforehand (npm run build:fixtures). Requires Node, Git and Playwright Chromium.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp, mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {chromium} from 'playwright';
import {unzipSync} from 'fflate';

const editorUrl = 'https://kubohiroya.github.io/turbowarp-plus-editor/editor.html?lang=en&twPlusStandardLayout=1';
const repository = 'kubohiroya/turbowarp-plus-github-test';
const api = 'https://api.github.com/repos/' + repository;
const archive = new URL('../docs/exercises/history-restore.zip', import.meta.url);
const timeout = Number(process.env.VIBE_PUBLIC_PR_TIMEOUT_MS || '120000');
const temp = await mkdtemp(path.join(os.tmpdir(), 'vibe-public-pr-check-'));
const directory = path.join(temp, 'history-restore');
const git = (...args) => execFileSync('git', ['-C', directory, ...args], {encoding: 'utf8'}).trim();
let browser;
try {
    for (const [name, bytes] of Object.entries(unzipSync(await readFile(archive)))) {
        const destination = path.resolve(temp, name);
        assert.ok(destination.startsWith(temp + path.sep), 'Unsafe fixture path: ' + name);
        if (name.endsWith('/')) await mkdir(destination, {recursive: true});
        else {
            await mkdir(path.dirname(destination), {recursive: true});
            await writeFile(destination, bytes);
        }
    }
    assert.equal(git('remote'), '', 'Fixture must not have pre-existing remotes');
    git('remote', 'add', 'origin', 'https://github.com/' + repository + '.git');
    const head = git('rev-parse', 'HEAD');
    const refs = git('show-ref');
    const status = git('status', '--porcelain');
    const config = await readFile(path.join(directory, '.git/config'));
    assert.equal(status, '');
    browser = await chromium.launch({
        ...(process.env.VIBE_CHROMIUM_EXECUTABLE ? {executablePath: process.env.VIBE_CHROMIUM_EXECUTABLE} : {}),
        ...(process.env.HTTPS_PROXY ? {proxy: {server: process.env.HTTPS_PROXY}} : {}),
        headless: true,
        args: ['--enable-experimental-web-platform-features', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage']
    });
    const context = await browser.newContext({
        viewport: {width: 1330, height: 940},
        serviceWorkers: 'block',
        // Only for environments whose approved proxy re-signs TLS.
        ignoreHTTPSErrors: process.env.VIBE_IGNORE_HTTPS_ERRORS === '1'
    });
    try {
        const readRequests = [], responded = [], forbidden = [];
        // Never authorize or send a mutation to GitHub; this is a fresh context.
        await context.route(/https:\/\/([^/]+\.)?(github\.com|githubusercontent\.com)\//, async route => {
            const req = route.request();
            if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method()) || req.headers().authorization) {
                forbidden.push({method: req.method(), url: req.url()});
                await route.abort();
            } else await route.continue();
        });
        const requestsStarted = new Map();
        context.on('request', req => {
            if (!req.url().startsWith(api + '/')) return;
            requestsStarted.set(req, Date.now());
            readRequests.push(req.url());
            console.log('GET requested:', req.url().slice(api.length));
        });
        context.on('response', response => {
            if (!response.url().startsWith(api + '/')) return;
            responded.push({url: response.url(), status: response.status()});
            console.log('Response:', response.status(), response.url().slice(api.length),
                Date.now() - (requestsStarted.get(response.request()) ?? Date.now()), 'ms');
        });
        context.on('requestfailed', request => {
            if (request.url().startsWith(api + '/')) console.log('GitHub request failed:', request.failure()?.errorText);
        });
        await context.addInitScript(() => {
            // CDP supplies an actual native directory handle; this substitutes only the OS chooser.
            if (window.parent !== window || typeof FileSystemFileHandle === 'undefined') return;
            window.showDirectoryPicker = async () => window.testDirectory;
            for (const type of ['dragenter', 'dragover', 'drop']) window.addEventListener(type, async event => {
                if (window.testDirectory) return;
                event.preventDefault();
                event.stopImmediatePropagation();
                if (type === 'drop') window.testDirectory = await event.dataTransfer.items[0].getAsFileSystemHandle();
            }, true);
        });
        const source = await context.newPage();
        await source.goto(editorUrl, {waitUntil: 'domcontentloaded', timeout});
        await source.waitForFunction(() => Boolean(window.vm?.runtime?.getTargetForStage()), null, {timeout});
        await source.getByText('File', {exact: true}).click();
        await source.getByRole('button', {name: 'Open from Another Location', exact: true}).click();
        const opening = context.waitForEvent('page');
        await source.getByRole('button', {name: 'Open Folder…', exact: true}).click();
        const editor = await opening;
        const choose = editor.getByRole('dialog').getByRole('button', {name: 'Choose a folder', exact: true});
        await choose.waitFor({timeout});
        const cdp = await context.newCDPSession(editor);
        try {
            for (const type of ['dragEnter', 'dragOver', 'drop']) {
                await cdp.send('Input.dispatchDragEvent', {type, x: 100, y: 100,
                    data: {items: [], files: [directory], dragOperationsMask: 1}});
            }
        } finally {
            await cdp.detach();
        }
        await editor.waitForFunction(() => window.testDirectory?.kind === 'directory', null, {timeout});
        await choose.click();
        await editor.waitForFunction(() => window.vm?.runtime?.targets?.some(target => target.getName() === 'プレイヤー'),
            null, {timeout});
        await editor.getByRole('tab', {name: 'Local Git', exact: true}).click({timeout});
        const panel = editor.locator('.twgit-panel:not(.twgit-connection-dialog)');
        await panel.getByRole('button', {name: 'Merge', exact: true}).click({timeout});
        const picker = panel.getByRole('complementary', {name: 'Pull requests'});
        const selected = picker.getByRole('button', {name: /^#1 /});
        await selected.waitFor({timeout});
        await selected.click();
        const review = panel.getByRole('region', {name: 'Change review'});
        await panel.getByRole('tab', {name: /^Files changed/}).click({timeout});
        await review.getByRole('heading', {name: 'project.source.json', exact: true}).waitFor({timeout});
        const change = review.locator('details').filter({hasText: 'When key pressed'});
        await change.locator('summary').click({timeout});
        const oldBlocks = change.locator('svg.blocklySvg').first(), newBlocks = change.locator('svg.blocklySvg').last();
        await oldBlocks.waitFor({timeout});
        await newBlocks.waitFor({timeout});
        // The public training PR changes argument 1 (spacing) from 60 to 50.
        assert.match(await oldBlocks.textContent(), /60/);
        assert.match(await newBlocks.textContent(), /50/);
        assert.ok(readRequests.some(url => url.includes('/pulls?state=all')));
        assert.ok(responded.some(({url, status}) => url.includes('/pulls?state=all') && status === 200));
        assert.ok(responded.some(({url, status}) => url.includes('/pulls/1/files') && status === 200));
        assert.ok(new Set(responded.filter(({url, status}) => url.includes('/contents/project.source.json') && status === 200).map(({url}) => url)).size >= 2);
        assert.deepEqual(forbidden, [], 'Unexpected authenticated or non-read GitHub request');
        assert.equal(git('rev-parse', 'HEAD'), head);
        assert.equal(git('show-ref'), refs);
        assert.equal(git('status', '--porcelain'), status);
        assert.deepEqual(await readFile(path.join(directory, '.git/config')), config);
        console.log('PASS: actual public PR #1, block comparison 60 → 50, local repository unchanged.');
    } finally { await context.close(); }
} finally {
    await browser?.close();
    await rm(temp, {recursive: true, force: true});
}
