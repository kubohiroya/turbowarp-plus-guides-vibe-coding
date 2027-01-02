// SPDX-License-Identifier: MPL-2.0
// 英語版の用語索引。どの台詞がどの用語を使うかは日本語の会話から求めるので、両方の言語で同じ場所を示す。
// 用語と説明の訳は story/locales/<locale>/course.yml の terms にある。
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import YAML from 'yaml';
import {current} from '@kubohiroya/turbowarp-plus-guides-template/src/i18n.mjs';
import {escape, findTerms, lineAnchor, places} from '@kubohiroya/turbowarp-plus-guides-template/src/glossary.mjs';

export async function localeGlossary(root, locale, source, lessons) {
    const words = YAML.parse(await readFile(path.join(root, 'story/locales', locale, 'course.yml'), 'utf8'), {uniqueKeys: true}).terms;
    const terms = (await readFile(path.join(root, 'story/terms.tsv'), 'utf8')).trimEnd().split(/\r?\n/).map(row => {
        const [id, term, reading, definition] = row.split('\t'), w = words[id];
        assert.ok(w, `${locale}: missing term ${id}`);
        const literal = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return {id, term, reading, definition, explained: [],
            match: [/^[A-Za-z0-9]+$/.test(term) ? `(?<![a-zA-Z0-9])${literal}(?![a-zA-Z0-9])` : literal],
            name: current(`${id}: term`, /[^\x00-\x7f]/.test(term) ? w.term : {ja: term, en: term}, term),
            text: current(`${id}: definition`, w.definition, definition), uses: []};
    });
    assert.deepEqual(Object.keys(words).sort(), terms.map(t => t.id).sort(), `${locale}: translations for removed terms`);
    const termsAt = new Map(), noted = new Set();
    for (const place of places(source)) {
        const found = [...new Set(findTerms(place.text, terms).map(hit => hit.term))];
        termsAt.set(lineAnchor(place.unit, place.line), found);
        for (const term of found) term.uses.push(place);
    }
    const link = term => `<a href="../glossary.html#term-${term.id}">${escape(term.name)}</a>`;
    const title = 'Glossary';
    return {title, anchor: lineAnchor,
        /** 場面の中で初めて出た用語だけを、台詞の後に並べる。 */
        notes(unit, scene, line) {
            const fresh = termsAt.get(lineAnchor(unit, line)).filter(t => !noted.has([unit, scene, t.id].join()));
            for (const t of fresh) noted.add([unit, scene, t.id].join());
            return fresh.length ? ` <small>Glossary: ${fresh.map(link).join(', ')}</small>` : '';
        },
        page(items, courseTitle) {
            const sorted = [...terms].sort((a, b) => a.name.localeCompare(b.name, locale));
            const articles = sorted.map(term => {
                assert.ok(term.uses.length, 'Unused term: ' + term.id);
                const rows = items.flatMap((item, i) => {
                    const uses = term.uses.filter(p => p.unit === item.id);
                    if (!uses.length) return [];
                    const sections = lessons.find(l => l.entry.id === item.id).manifest.sections;
                    return [`<li>Unit ${i + 1}, "${escape(item.title)}": ${uses.map(p => {
                        const section = sections.find(s => s.id === p.scene), quote = section.steps.find(s => s.id === p.line).text;
                        return `<a href="talk-lessons/index.html#${lineAnchor(p.unit, p.line)}" title="${escape(quote)}">${escape(section.title)} ${p.step}</a>`;
                    }).join(', ')}</li>`];
                });
                return `<article id="term-${term.id}"><h2>${escape(term.name)}${/[^\x00-\x7f]/.test(term.term) ? ` <small lang="ja">${escape(term.term)}</small>` : ''}</h2><p>${escape(term.text)}</p><p>Where it appears (${term.uses.length}):</p><ul>${rows.join('\n')}</ul></article>`;
            });
            return `<header><h1>${title}</h1><p><a href="index.html">${escape(courseTitle)}</a></p><p>The ${terms.length} terms used in this course, in alphabetical order. The links open the line of the conversation where the term appears.</p></header>
<nav aria-label="Terms">${sorted.map(t => `<a href="#term-${t.id}">${escape(t.name)}</a>`).join(' · ')}</nav>
${articles.join('\n')}`;
        }};
}
