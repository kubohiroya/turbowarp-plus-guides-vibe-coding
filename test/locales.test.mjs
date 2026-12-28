// SPDX-License-Identifier: MPL-2.0
// 英語版の練習作品・ZIP・ページが、日本語版と同じ内容で、訳し残しがないことを確かめる。
// 会話作品とリンクは check:locales、画面での動きは web-smoke と editor-smoke の --locale=en が確かめる。
import assert from 'node:assert/strict';
import {readFile, readdir} from 'node:fs/promises';
import test from 'node:test';
import {strFromU8, unzipSync} from 'fflate';
import {hasJapanese} from '@kubohiroya/turbowarp-plus-guides-template/src/i18n.mjs';

const docs = new URL('../docs/', import.meta.url);
const read = file => readFile(new URL(file, docs));
const exercises = (await readdir(new URL('exercises/', docs))).sort();
const isText = name => /\.(?:json|md|svg|html)$/.test(name);

/** 二つの値が、文字列の置き換えだけで一致する。同じ原文はいつも同じ訳で、違う原文が同じ訳にならない。 */
function sameShape(ja, en, words, where) {
    if (typeof ja === 'string' && typeof en === 'string') {
        if (ja === en) return;
        assert.ok(hasJapanese(ja), `${where}: ${ja} → ${en}`);
        assert.equal(words.get(ja) ?? en, en, `${where}: two translations of ${ja}`);
        words.set(ja, en);
        return;
    }
    assert.equal(typeof en, typeof ja, where);
    if (!ja || typeof ja !== 'object') return assert.equal(en, ja, where);
    assert.deepEqual(Object.keys(en), Object.keys(ja), where);
    for (const key of Object.keys(ja)) sameShape(ja[key], en[key], words, `${where}/${key}`);
}

test('every practice file has an English version', async () => {
    assert.deepEqual((await readdir(new URL('en/exercises/', docs))).sort(), exercises);
});

test('English practice projects differ only in names and words', async () => {
    const files = exercises.filter(name => name.endsWith('.sb3'));
    assert.equal(files.length, 21);
    for (const name of files) {
        const [ja, en] = (await Promise.all([read('exercises/' + name), read('en/exercises/' + name)])).map(unzipSync);
        assert.deepEqual(Object.keys(en).sort(), Object.keys(ja).sort(), name);
        for (const file of Object.keys(ja)) if (file !== 'project.json') assert.deepEqual(en[file], ja[file], `${name}: ${file}`);
        const words = new Map();
        sameShape(JSON.parse(strFromU8(ja['project.json'])), JSON.parse(strFromU8(en['project.json'])), words, name);
        assert.ok(words.size > 5, name);
        assert.equal(new Set(words.values()).size, words.size, `${name}: two names became one`);
    }
});

test('no Japanese is left in the English practice files, ZIPs and pages', async () => {
    for (const name of exercises) {
        const bytes = await read('en/exercises/' + name);
        const parts = /\.(?:sb3|zip)$/.test(name) ? Object.entries(unzipSync(bytes)) : [[name, bytes]];
        for (const [file, content] of parts) if (isText(file)) {
            const text = strFromU8(content).replace(/<[^>]*lang="ja"[^>]*>[^<]*/g, '');
            assert.ok(!hasJapanese(text), `${name}: ${file}`);
        }
    }
    for (const page of ['index.html', 'glossary.html', 'work/vibe-coding-index.html', 'talk-lessons/index.html', 'talk-lessons/environment.html', 'talk-lessons/real-ai.html']) {
        const html = strFromU8(await read('en/' + page));
        assert.match(html, /<html lang="en">/, page);
        assert.ok(!hasJapanese(html.replace(/<[^>]*lang="ja"[^>]*>[^<]*/g, '')), page);
    }
});

test('the two languages link to each other', async () => {
    for (const page of ['index.html', 'talk-lessons/index.html', 'talk-lessons/environment.html', 'talk-lessons/real-ai.html', 'exercises/index.html']) {
        const up = '../'.repeat(page.split('/').length - 1);
        assert.ok(strFromU8(await read(page)).includes(`href="${up}en/${page}"`), page);
        assert.ok(strFromU8(await read('en/' + page)).includes(`href="${up}../${page}"`), 'en/' + page);
    }
});

test('English lessons keep the anchors, scenes and exercise items of the Japanese ones', async () => {
    const structure = html => [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
    for (const page of ['talk-lessons/index.html', 'talk-lessons/environment.html', 'talk-lessons/real-ai.html']) {
        const [ja, en] = (await Promise.all([read(page), read('en/' + page)])).map(b => strFromU8(b));
        // The Japanese page marks each glossary use; the English one lists the terms after the line.
        const own = html => structure(html).filter(id => !id.startsWith('dfn-'));
        assert.deepEqual(own(en), own(ja), page);
        for (const tag of ['li', 'tr', 'h2', 'h3', 'h4', 'figure']) assert.equal(en.split('<' + tag).length, ja.split('<' + tag).length, `${page}: ${tag}`);
    }
});
