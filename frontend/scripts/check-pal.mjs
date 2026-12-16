// Post-build, self-hosted only (GENNET.md): the PAL title and preview tags ship
// in the built pages, one preview per kind of link, on the public address.
import {readFile} from 'node:fs/promises';
import path from 'node:path';

import {resolveLinkOrigin} from '../src/lib/linkOrigin.mjs';
import {PAL_NAME, previewUrl} from '../src/lib/theme.mjs';

if (process.env.SELF_HOSTED !== 'true') process.exit(0);

const BUILD_DIR = path.resolve(import.meta.dirname, '..', 'build');
const origin = resolveLinkOrigin(process.env.LINK_ORIGIN, '');

const PAGES = [
    {file: 'index.html', kind: 'text', sms: true},
    {file: 'v/index.html', kind: 'text'},
    {file: 'f/index.html', kind: 'file'},
    {file: 'secure-file-sharing/index.html', kind: 'file', sms: true},
];

function meta(html, attr, name) {
    const tag = html.match(new RegExp(`<meta[^>]*${attr}="${name}"[^>]*>`));
    return tag?.[0].match(/content="([^"]*)"/)?.[1];
}

const problems = [];
for (const {file, kind, sms} of PAGES) {
    const html = await readFile(path.join(BUILD_DIR, file), 'utf8');
    const title = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '';
    if (!title.startsWith(PAL_NAME)) problems.push(`${file}: title "${title}" does not start with ${PAL_NAME}`);
    if (meta(html, 'property', 'og:title') !== title) problems.push(`${file}: og:title differs from the title`);
    if (origin) {
        const want = previewUrl(origin, kind);
        const got = meta(html, 'property', 'og:image');
        if (got !== want) problems.push(`${file}: og:image ${got}, want ${want}`);
        if (meta(html, 'name', 'twitter:image') !== want) problems.push(`${file}: twitter:image differs from og:image`);
    }
    if (meta(html, 'property', 'og:image:width') !== '1200' || meta(html, 'property', 'og:image:height') !== '630') {
        problems.push(`${file}: og:image size is not 1200x630`);
    }
    if (meta(html, 'name', 'twitter:card') !== 'summary_large_image') problems.push(`${file}: twitter:card is not summary_large_image`);
    if (sms && !html.includes('data-pal-sms')) problems.push(`${file}: no Send by text button`);
}

if (problems.length) {
    console.error(`check-pal: ${problems.length} problem(s):\n  ${problems.join('\n  ')}`);
    process.exit(1);
}
console.log(`check-pal: ${PAGES.length} pages carry the ${PAL_NAME} title and previews`);
