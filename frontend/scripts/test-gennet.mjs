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
