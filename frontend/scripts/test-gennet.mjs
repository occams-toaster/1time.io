// GenNet's fork rules (GENNET.md): the public link address, the file cap, and
// an untouched protocol.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync, readdirSync, statSync} from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import {defaultLinkOrigin, resolveLinkOrigin} from '../src/lib/linkOrigin.mjs';

const FRONTEND = path.resolve(import.meta.dirname, '..');
const ROOT = path.resolve(FRONTEND, '..');
const PAGE = 'http://100.91.161.7:8095';

test('rule 1: unset, links use the public address', () => {
    assert.equal(defaultLinkOrigin, 'https://secret.cblanset.com');
    assert.equal(resolveLinkOrigin(undefined, PAGE), 'https://secret.cblanset.com');
});

test('rule 2: an empty setting falls back to the page address', () => {
    assert.equal(resolveLinkOrigin('', PAGE), PAGE);
    assert.equal(resolveLinkOrigin('   ', PAGE), PAGE);
});

test('rule 3: a set address is used, trailing slash removed', () => {
    assert.equal(resolveLinkOrigin('https://example.org', PAGE), 'https://example.org');
    assert.equal(resolveLinkOrigin('https://example.org/', PAGE), 'https://example.org');
    assert.equal(resolveLinkOrigin('http://10.0.0.5:8080', PAGE), 'http://10.0.0.5:8080');
});

test('rule 4: a bad address throws instead of making broken links', () => {
    for (const bad of ['secret.cblanset.com', 'ftp://x.org', 'https://x.org/sub', 'https://x.org/?a=1', 'https://x.org/#k']) {
        assert.throws(() => resolveLinkOrigin(bad, PAGE), /LINK_ORIGIN/, bad);
    }
});

function sourceFiles(dir) {
    const out = [];
    for (const name of readdirSync(dir)) {
        const full = path.join(dir, name);
        if (statSync(full).isDirectory()) out.push(...sourceFiles(full));
        else if (/\.(ts|js|mjs|astro)$/.test(name)) out.push(full);
    }
    return out;
}

test('rule 5: no link is built from window.location.origin', () => {
    const offenders = sourceFiles(path.join(FRONTEND, 'src'))
        .filter((file) => readFileSync(file, 'utf8').includes('window.location.origin'))
        .map((file) => path.relative(ROOT, file));
    assert.deepEqual(offenders, []);
});

test('file cap is 25 MB, frontend and backend identical', () => {
    const overhead = 64 * 1024;
    // util.js reads Vite's import.meta.env, so it is read as text, like handlers.go.
    const js = readFileSync(path.join(FRONTEND, 'src', 'lib', 'util.js'), 'utf8');
    const jsMatch = js.match(/maxFileSizeBytes:\s*(\d+)\s*\*\s*1024\s*\*\s*1024\s*-\s*64\s*\*\s*1024,/);
    assert.ok(jsMatch, 'maxFileSizeBytes not found in frontend/src/lib/util.js');
    const frontendCap = Number(jsMatch[1]) * 1024 * 1024 - overhead;
    assert.equal(frontendCap, 25 * 1024 * 1024 - overhead);
    const go = readFileSync(path.join(ROOT, 'backend', 'handlers.go'), 'utf8');
    const match = go.match(/^\s*maxFileSize\s*=\s*(\d+)\s*\*\s*1024\s*\*\s*1024\s*-\s*fileUploadOverheadBytes/m);
    assert.ok(match, 'maxFileSize not found in backend/handlers.go');
    assert.match(go, /fileUploadOverheadBytes\s*=\s*64\s*\*\s*1024/);
    assert.equal(Number(match[1]) * 1024 * 1024 - overhead, frontendCap);
});

const PROTOCOL_FILES = [
    'frontend/src/lib/protocol.mjs',
    'frontend/src/lib/requestProtocol.mjs',
    'frontend/src/lib/fileProtocol.js',
    'cli/protocol.mjs',
    'cli/requestProtocol.mjs',
    'backend/storage.go',
];

test('no encryption or protocol file differs from upstream v1.5.1', (t) => {
    let changed;
    try {
        changed = execFileSync('git', ['diff', '--name-only', 'v1.5.1-request-a-secret', '--', ...PROTOCOL_FILES], {
            cwd: ROOT,
            encoding: 'utf8',
        }).trim();
    } catch {
        // A shallow clone without the upstream tag can't check this; CI fetches tags.
        if (process.env.CI) throw new Error('upstream tag v1.5.1-request-a-secret missing in CI');
        t.skip('upstream tag not available');
        return;
    }
    assert.equal(changed, '');
});

test('the file page states the cap from Constants, never a fixed size', () => {
    const page = readFileSync(path.join(FRONTEND, 'src', 'pages', 'secure-file-sharing', 'index.astro'), 'utf8');
    assert.doesNotMatch(page, /\b\d+\s?MB\b/);
});

// T76: the PAL theme (GENNET.md).
import {PAL_NAME, cardFor, previewUrl, smsHref, soundFor} from '../src/lib/theme.mjs';

test('PAL: each kind of link has its own card, and a reveal heats it', () => {
    assert.equal(cardFor('text'), '/theme/pal_card_normal.png');
    assert.equal(cardFor('file'), '/theme/pal_card_cold.png');
    assert.equal(cardFor('revealed'), '/theme/pal_card_hot.png');
    assert.throws(() => cardFor('request'));
});

test('PAL: previews are absolute, on the public address, one per kind', () => {
    assert.equal(PAL_NAME, 'PAL');
    assert.equal(previewUrl('https://secret.cblanset.com', 'text'), 'https://secret.cblanset.com/theme/pal-text.png');
    assert.equal(previewUrl('https://secret.cblanset.com', 'file'), 'https://secret.cblanset.com/theme/pal-file.png');
    assert.throws(() => previewUrl('https://secret.cblanset.com', 'revealed'));
});

test('PAL: Send by text fills the link into Messages on iPhone and Android', () => {
    const link = 'https://secret.cblanset.com/v/#Ab-_Cd';
    const body = encodeURIComponent(link);
    assert.equal(smsHref(link, 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'), `sms:&body=${body}`);
    assert.equal(smsHref(link, 'Mozilla/5.0 (Linux; Android 15; Pixel 9)'), `sms:?body=${body}`);
    assert.ok(body.includes('%23'), 'the # key part is encoded, so it stays in the body');
});

test('PAL: sounds only for a reveal and a copy', () => {
    assert.equal(soundFor('reveal'), '/theme/itemopen.wav');
    assert.equal(soundFor('copy'), '/theme/itemequip.wav');
    assert.equal(soundFor('load'), undefined);
});

test('PAL: the preview text never names what is inside', async () => {
    const {palDescription} = await import('../src/lib/theme.mjs');
    assert.equal(palDescription('text'), 'A one-time secret. It opens once, then it is gone.');
    assert.equal(palDescription('file'), 'A one-time file. It downloads once, then it is gone.');
});

// T82 (GenNet): the mgs1 look. Capitals only on decoration; what people type stays exact.
function palRules() {
    const css = readFileSync(path.join(FRONTEND, 'src', 'styles', 'pal.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const rules = [];
    // Innermost blocks only, so rules inside @media are read on their own.
    for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        rules.push({
            selectors: m[1].split(',').map((s) => s.trim()).filter(Boolean),
            body: m[2],
        });
    }
    return {css, rules};
}

test('PAL: one guard rule holds exactly the EXACT_TEXT list, with !important', async () => {
    const {EXACT_TEXT} = await import('../src/lib/theme.mjs');
    assert.ok(EXACT_TEXT.includes('input') && EXACT_TEXT.includes('textarea'));
    assert.ok(EXACT_TEXT.includes('.message-panel-body') && EXACT_TEXT.includes('.link-display-input'));
    const {rules} = palRules();
    const guards = rules.filter((r) => /text-transform:\s*none\s*!important/.test(r.body));
    assert.equal(guards.length, 1, 'exactly one guard rule');
    const [guard] = guards;
    assert.deepEqual([...guard.selectors].sort(), [...EXACT_TEXT].sort());
    assert.match(guard.body, /letter-spacing:\s*normal\s*!important/);
    assert.match(guard.body, /font-variant:\s*normal\s*!important/);
    assert.match(guard.body, /font-family:[^;]*monospace[^;]*!important/);
});

test('PAL: no capitals rule reaches a page wrapper or exact text', async () => {
    const {EXACT_TEXT} = await import('../src/lib/theme.mjs');
    const wrappers = /^(html|body|:root|\*|main|\.app-layout|\.app-main)\b/;
    const {rules} = palRules();
    const caps = rules.filter((r) => /text-transform:\s*(uppercase|capitalize)/.test(r.body));
    assert.ok(caps.length > 0, 'the look uses capitals somewhere');
    for (const r of caps) {
        for (const sel of r.selectors) {
            assert.doesNotMatch(sel, wrappers, `capitals on a wrapper: ${sel}`);
            for (const exact of EXACT_TEXT) {
                const name = exact.replace(/^\./, '');
                const hit = exact.startsWith('.') ? sel.includes(exact) : new RegExp(`(^|[\\s>+~])${name}\\b`).test(sel);
                assert.ok(!hit, `capitals reach exact text: ${sel}`);
            }
        }
    }
});

test('PAL: every /theme/ address in pal.css is a file theme.mjs names', async () => {
    const {THEME_FILES} = await import('../src/lib/theme.mjs');
    const {css} = palRules();
    const used = [...css.matchAll(/\/theme\/([\w.-]+)/g)].map((m) => m[1]);
    for (const tex of ['pal-map.png', 'pal-strip.png', 'pal-icon.png', 'pal-no-use.png']) {
        assert.ok(used.includes(tex), `pal.css uses ${tex}`);
    }
    for (const name of used) assert.ok(THEME_FILES.includes(name), `${name} is named in theme.mjs`);
    assert.deepEqual([...THEME_FILES].sort(), [
        'itemequip.wav', 'itemopen.wav', 'pal-file.png', 'pal-icon.png', 'pal-map.png', 'pal-no-use.png', 'pal-strip.png',
        'pal-text.png', 'pal_card_cold.png', 'pal_card_hot.png', 'pal_card_normal.png',
    ]);
});

test('PAL: the look fetches no font and moves nothing', () => {
    const {css} = palRules();
    assert.doesNotMatch(css, /@font-face|@import|url\(\s*['"]?https?:/);
    assert.doesNotMatch(css, /@keyframes|animation\s*:|transition\s*:/);
});

test('PAL: a gone secret or file shows the red card under the NO USE badge', () => {
    const {rules} = palRules();
    const gone = rules.filter((r) => r.selectors.some((sel) => sel.includes("[data-state='no-message']")) && /background/.test(r.body));
    assert.ok(gone.length > 0, 'a rule styles the gone state');
    const body = gone.map((r) => r.body).join('');
    assert.match(body, /url\('\/theme\/pal-no-use\.png'\)[^;]*url\('\/theme\/pal_card_hot\.png'\)/, 'badge layered over the red card');
    assert.ok(gone.every((r) => r.selectors.every((sel) => sel.startsWith('html.pal-assets'))), 'waits for the cards to load');
});
