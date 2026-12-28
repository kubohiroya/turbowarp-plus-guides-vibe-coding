// SPDX-License-Identifier: MPL-2.0
// 英語版の文言。原文は日本語のまま、story/locales/<locale>/practice/*.yml の対訳で置き換える。
// 訳のない原文と、使われなくなった訳があれば、ビルドを止める。
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import YAML from 'yaml';
import {Catalog} from '@kubohiroya/turbowarp-plus-guides-template/src/i18n.mjs';

/** --locale=en。省略すると日本語版。 */
export const localeArgument = args => args.find(a => a.startsWith('--locale='))?.slice(9);

const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, name) => {
    assert.ok(Object.hasOwn(values, name), 'Missing value: ' + name + ' in ' + text);
    return values[name];
});

/**
 * t('原文') は訳を、t('{n}個', {n}) は値を入れた訳を返す。t.all(data) は中の文字列を全部訳す。
 * t.document(name) は一つの文書を丸ごと訳した文を返す（原文が変わったら止まる）。
 * t.finish(files) は、その対訳表に使わなかった訳がないことを確かめる。
 */
export async function wording(root, locale, files) {
    if (!locale) {
        const t = (ja, values = {}) => fill(ja, values);
        return Object.assign(t, {all: data => data, document: async (name, source) => source, finish() {}});
    }
    const folder = path.join(root, 'story/locales', locale, 'practice');
    const tables = new Map(await Promise.all(files.map(async file =>
        [file, YAML.parse(await readFile(path.join(folder, file + '.yml'), 'utf8'), {uniqueKeys: true})])));
    const catalog = new Catalog(`${locale}/practice`, ...[...tables.values()].map(table => table.strings));
    const t = (ja, values = {}) => fill(catalog.text(ja), values);
    const all = data => typeof data === 'string' ? (data.startsWith('https:') ? catalog.link(data) : catalog.text(data)) : Array.isArray(data) ? data.map(all) :
        data && typeof data === 'object' ? Object.fromEntries(Object.entries(data).map(([key, value]) => [key, all(value)])) : data;
    return Object.assign(t, {all, catalog,
        async document(name, source) {
            const recorded = [...tables.values()].map(table => table.documents?.[name]).find(Boolean);
            assert.equal(recorded, createHash('sha256').update(source).digest('hex'), `${locale}: ${name} changed; review the translation, then update its hash`);
            return readFile(path.join(folder, name), 'utf8');
        },
        finish(owned = files) {
            for (const file of owned) assert.deepEqual(catalog.unused(tables.get(file).strings), [], `${locale}/practice/${file}.yml: unused translations`);
        }});
}

/** 同じページの別の言語へのリンク。file は docs（英語版は docs/<locale>）からのパス。 */
export function languageLinks(root, locale, file) {
    const up = '../'.repeat(file.split('/').length - 1);
    if (locale) return `<p><a href="${up}../${file}" hreflang="ja" lang="ja">日本語</a></p>`;
    return existsSync(path.join(root, 'story/locales/en')) ? `<p><a href="${up}en/${file}" hreflang="en" lang="en">English version</a></p>` : '';
}

/** フォルダへのリンク（../ など）を index.html まで書く。check:locales が、英語版のリンク先のファイルを確かめられる。 */
export const pageLinks = html => html.replace(/(\shref=")((?![a-z]+:)[^"#?]*\/)(?=[#"])/g, '$1$2index.html');
