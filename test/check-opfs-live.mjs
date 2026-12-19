// SPDX-License-Identifier: MPL-2.0
// Optional live check: published editor + published disposable practice SB3.
// No GitHub login, repository writes, production workspaces or mocked responses.
// Run node test/check-opfs-live.mjs after building fixtures.
// VIBE_TEST_SB3_DOWNLOAD_FALLBACK=1 additionally tests the no-native-save-picker
// branch by suppressing only showSaveFilePicker. This is NOT a physical-device test.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, dirname} from 'node:path';
import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright';
import {strFromU8, unzipSync} from 'fflate';

const host = 'https://kubohiroya.github.io/turbowarp-plus-editor/';
const fixtureUrl = 'https://kubohiroya.github.io/turbowarp-plus-guides-vibe-coding/exercises/base.sb3';
const fixture = new URL('../docs/exercises/base.sb3', import.meta.url);
const manifest = JSON.parse(await readFile(new URL('../docs/exercises/manifest.json', import.meta.url)));
const pinned = manifest.variants.find(item => item.id === 'base');
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const baseBytes = await readFile(fixture);
assert.equal(digest(baseBytes), pinned.sha256);
const base = unzipSync(baseBytes);
const baseProject = JSON.parse(strFromU8(base['project.json']));
const targets = baseProject.targets.map(t => t.name);
const sprites = target => /^星[0-9]+$/.test(target.name);
assert.equal(baseProject.targets.filter(sprites).length, 5);
assert.deepEqual(baseProject.extensions, []);
const fallback = process.env.VIBE_TEST_SB3_DOWNLOAD_FALLBACK === '1';
const toolchain = process.env.VIBE_SB3_TOOLCHAIN;
const tmp = await mkdtemp(join(tmpdir(), 'vibe-opfs-live-'));
const name = 'Vibe-OPFS-live-disposable';

function checkProject(project, files, sourceFolder) {
    assert.deepEqual(project.targets.map(t => t.name), targets);
    assert.deepEqual(project.targets.filter(sprites).map(t => t.x), [-120, -60, 0, 60, 120]);
    assert.equal(project.targets.find(t => t.name === 'プレイヤー').x, -210);
    assert.deepEqual(project.extensions ?? [], []);
    for (const target of project.targets) {
        for (const costume of target.costumes) {
            const filename = costume.md5ext;
            const actual = files[(sourceFolder ? 'assets/' : '') + filename];
            assert.ok(actual, 'Missing costume ' + filename);
            assert.equal(digest(actual), digest(base[filename]), 'Costume altered: ' + filename);
        }
    }
}

async function saveCopy(page, copyName, destination) {
    await page.getByText('File', {exact: true}).click();
    await page.getByRole('button', {name: 'Save a Copy of the Project…', exact: true}).click();
    const dialog = page.getByRole('dialog', {name: 'Save a Copy of the Project'});
    await dialog.getByLabel('Name', {exact: true}).fill(copyName);
    await dialog.getByRole('radio', {name: destination, exact: true}).check();
    return dialog;
}

let browser;
let context;
try {
    browser = await chromium.launch({
        headless: true,
        ...(process.env.VIBE_CHROMIUM_EXECUTABLE ? {executablePath: process.env.VIBE_CHROMIUM_EXECUTABLE} : {}),
        ...(process.env.VIBE_BROWSER_PROXY ? {proxy: {server: process.env.VIBE_BROWSER_PROXY}} : {}),
        args: ['--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-angle=swiftshader']
    });
    context = await browser.newContext({
        viewport: {width: 1440, height: 900}, locale: 'en-US', acceptDownloads: true,
        ignoreHTTPSErrors: process.env.VIBE_TEST_IGNORE_HTTPS_ERRORS === '1'
    });
    if (fallback) {
        // Explicitly test capability absence without replacing a picker with a fake result.
        await context.addInitScript(() => {
            Object.defineProperty(window, 'showSaveFilePicker', {value: undefined, configurable: true});
        });
        console.log('SB3 fallback mode: native save-file picker disabled by harness; real browser download.');
    }

    const p = await context.newPage();
    const url = new URL('editor.html', host);
    url.search = new URLSearchParams({lang: 'en', twPlusStandardLayout: '1', project_url: fixtureUrl});
    const [fixtureResponse, response] = await Promise.all([
        p.waitForResponse(r => r.url() === fixtureUrl && r.ok(), {timeout: 90000}),
        p.goto(url.href, {waitUntil: 'domcontentloaded', timeout: 90000})
    ]);
    assert.ok(response?.ok(), 'Published Editor unavailable');
    assert.equal(digest(await fixtureResponse.body()), pinned.sha256, 'Live fixture differs from local manifest');
    const waitForProject = async page => {
        await page.waitForFunction(() => window.vm?.runtime?.targets?.some(t => t.getName() === 'プレイヤー'),
            undefined, {timeout: 90000});
        assert.deepEqual(await page.evaluate(() => window.vm.runtime.targets.map(t => t.getName())), targets);
    };
    await waitForProject(p);
    assert.equal(await p.evaluate(async () => Array.fromAsync((await navigator.storage.getDirectory()).keys()).then(x => x.length)), 0);
    console.log('Verified live SB3 SHA-256:', pinned.sha256);
    console.log('Browser:', browser.version(), 'platform:', process.platform, process.arch);

    const dialog = await saveCopy(p, name, 'Project folder in this browser');
    await dialog.getByRole('button', {name: 'Save in This Browser…', exact: true}).click();
    await dialog.waitFor({state: 'hidden', timeout: 30000});
    // Wait for actual OPFS source to exist rather than treating the modal closure as evidence of persistence.
    await p.waitForFunction(async () => {
        try {
            const root = await (await (await navigator.storage.getDirectory()).getDirectoryHandle('turbowarp-plus')).getDirectoryHandle('projects');
            for await (const [,d] of root.entries()) {
                if (d.kind === 'directory' && await d.getFileHandle('project.source.json')) return true;
            }
        } catch {}
        return false;
    }, undefined, {timeout: 30000});
    const stored = await p.evaluate(async () => {
        const projects = await (await (await navigator.storage.getDirectory()).getDirectoryHandle('turbowarp-plus')).getDirectoryHandle('projects');
        const keys = await Array.fromAsync(projects.keys());
        if (keys.length !== 1) throw Error('Expected one disposable OPFS project');
        const d = await projects.getDirectoryHandle(keys[0]);
        const source = await (await d.getFileHandle('project.source.json')).getFile();
        return JSON.parse(await source.text());
    });
    assert.deepEqual(stored.targets.map(t => t.name), targets);
    console.log('OPFS save: actual stored project has five stars.');

    await p.getByText('File', {exact: true}).click();
    await p.getByRole('button', {name: 'Open from Another Location', exact: true}).click();
    const [q] = await Promise.all([
        context.waitForEvent('page', {timeout: 30000}),
        p.getByRole('button', {name: /Open Folder Saved in This Browser/}).click()
    ]);
    const list = q.getByRole('dialog', {name: 'Project Folders in This Browser'});
    // IMPORTANT: the project name is a details/summary expander, not Open.
    await list.getByText(name, {exact: true}).click();
    const row = list.getByRole('group', {name, exact: true});
    const [zip] = await Promise.all([
        q.waitForEvent('download', {timeout: 30000}),
        row.getByRole('button', {name: 'Export ZIP', exact: true}).click()
    ]);
    const zipPath = join(tmp, 'source-folder.zip');
    await zip.saveAs(zipPath);
    const sourceFiles = unzipSync(await readFile(zipPath));
    assert.ok(sourceFiles['sb3-source.json']);
    assert.ok(sourceFiles['embedded-extensions.json']);
    checkProject(JSON.parse(strFromU8(sourceFiles['project.source.json'])), sourceFiles, true);
    console.log('Export ZIP verified:', zip.suggestedFilename(), Object.keys(sourceFiles));

    if (toolchain) {
        // Caller must point to the locally installed course-pinned sb3-toolchain 0.35.3.
        const sourceDir = join(tmp, 'source-folder');
        for (const [filename, bytes] of Object.entries(sourceFiles)) {
            assert.ok(!filename.startsWith('/') && !filename.includes('\\') && !filename.split('/').includes('..'));
            const target = join(sourceDir, filename);
            if (filename.endsWith('/')) { await mkdir(target, {recursive: true}); continue; }
            await mkdir(dirname(target), {recursive: true});
            await writeFile(target, bytes);
        }
        execFileSync(toolchain, ['check', sourceDir], {stdio: 'inherit'});
        console.log('CLI check of actual exported ZIP passed.');
    }

    await row.getByRole('button', {name: 'Open', exact: true}).click();
    await waitForProject(q);
    assert.equal(await q.evaluate(() => window.vm.runtime.targets.filter(t => /^星[0-9]+$/.test(t.getName())).length), 5);
    console.log('OPFS reload: actual project reopened in the separate editor tab.');

    if (fallback) {
        const exportDialog = await saveCopy(q, 'Vibe-SB3-live-disposable', 'SB3 file');
        const [downloaded] = await Promise.all([
            q.waitForEvent('download', {timeout: 30000}),
            exportDialog.getByRole('button', {name: 'Save', exact: true}).click()
        ]);
        const sb3Path = join(tmp, 'export.sb3');
        await downloaded.saveAs(sb3Path);
        const files = unzipSync(await readFile(sb3Path));
        checkProject(JSON.parse(strFromU8(files['project.json'])), files, false);
        console.log('SB3 real download verified (picker-unavailable branch):', downloaded.suggestedFilename());
        if (toolchain) {
            const src = join(tmp, 'sb3-import');
            execFileSync(toolchain, ['import', sb3Path, '--output', src, '--yes'], {stdio: 'inherit'});
            execFileSync(toolchain, ['check', src], {stdio: 'inherit'});
            console.log('CLI import/check of actual exported SB3 passed.');
        }
    } else {
        console.log('Native SB3 save picker requires physical OS interaction; optional fallback check omitted.');
    }

    // Fresh context should not receive another context's OPFS contents.
    const isolated = await browser.newContext({
        ignoreHTTPSErrors: process.env.VIBE_TEST_IGNORE_HTTPS_ERRORS === '1'
    });
    try {
        const other = await isolated.newPage();
        await other.goto(new URL('editor.html', host).href, {waitUntil: 'domcontentloaded', timeout: 90000});
        const entries = await other.evaluate(async () => {
            try {
                const projects = await (await (await navigator.storage.getDirectory()).getDirectoryHandle('turbowarp-plus')).getDirectoryHandle('projects');
                return Array.fromAsync(projects.keys());
            } catch (error) {
                if (error.name === 'NotFoundError') return [];
                throw error;
            }
        });
        assert.deepEqual(entries, []);
    } finally { await isolated.close(); }
    console.log('OPFS separate-context isolation verified.');
} finally {
    try {
        await context?.close();
    } finally {
        try { await browser?.close(); } finally { await rm(tmp, {recursive: true, force: true}); }
    }
}
