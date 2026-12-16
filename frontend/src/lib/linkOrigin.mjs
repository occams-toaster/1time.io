// GenNet fork (GENNET.md): links point at the public address, not the address
// the page was opened on. Plain JS without import.meta.env, so Node can test it.
export const defaultLinkOrigin = 'https://secret.cblanset.com';

export function resolveLinkOrigin(configured, fallback) {
    if (configured === undefined) return defaultLinkOrigin;
    const value = String(configured).trim();
    if (value === '') return fallback;
    let url;
    try {
        url = new URL(value);
    } catch {
        throw new Error(`LINK_ORIGIN is not an address: ${value}`);
    }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') {
        throw new Error(`LINK_ORIGIN must be http:// or https://: ${value}`);
    }
    if (url.pathname !== '/' || url.search !== '' || value.includes('#')) {
        throw new Error(`LINK_ORIGIN must be an origin only, no path, query or #: ${value}`);
    }
    return url.origin;
}

// Vite replaces import.meta.env at build time; under plain Node (the tests) it
// is undefined, which reads as unset.
const configuredLinkOrigin = import.meta.env?.PUBLIC_LINK_ORIGIN;

// The address every link is built on (GENNET.md).
export function linkOrigin() {
    return resolveLinkOrigin(configuredLinkOrigin, globalThis.location?.origin);
}
