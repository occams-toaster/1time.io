// GenNet fork (GENNET.md): the PAL theme. Its pictures and sounds are not in
// this repo: GenNet's server mounts them at /theme/. Plain JS, so Node tests it.
export const PAL_NAME = 'PAL';

const CARDS = {
    text: '/theme/pal_card_normal.png',
    file: '/theme/pal_card_cold.png',
    revealed: '/theme/pal_card_hot.png',
};

const PREVIEWS = {
    text: '/theme/pal-text.png',
    file: '/theme/pal-file.png',
};

const SOUNDS = {
    reveal: '/theme/itemopen.wav',
    copy: '/theme/itemequip.wav',
};

// T82 (GenNet): page textures after todo's mgs1 skin. Each one is optional.
const TEXTURES = {
    map: '/theme/pal-map.png',
    strip: '/theme/pal-strip.png',
    icon: '/theme/pal-icon.png',
    noUse: '/theme/pal-no-use.png',
};

// Every file GenNet's server mounts at /theme/.
export const THEME_FILES = [CARDS, PREVIEWS, SOUNDS, TEXTURES]
    .flatMap((group) => Object.values(group))
    .map((url) => url.replace('/theme/', ''));

// What someone typed or must type back: pal.css's guard rule keeps these exact
// (no capitals, normal spacing, monospace). test-gennet.mjs holds the two together.
export const EXACT_TEXT = [
    'input',
    'textarea',
    '.message-panel-body',
    '.link-display-input',
    '.gen-output-text',
    '.my-secrets-item-name',
    '.file-list',
];

export function cardFor(kind) {
    if (!(kind in CARDS)) throw new Error(`no PAL card for ${kind}`);
    return CARDS[kind];
}

// Previews must be absolute: a link previewer fetches the image on its own.
export function previewUrl(origin, kind) {
    if (!(kind in PREVIEWS)) throw new Error(`no PAL preview for ${kind}`);
    return `${origin}${PREVIEWS[kind]}`;
}

export function soundFor(event) {
    return SOUNDS[event];
}

// iOS reads the body after "&", Android after "?".
export function smsHref(link, userAgent) {
    const apple = /iPhone|iPad|iPod|Macintosh/.test(userAgent);
    return `sms:${apple ? '&' : '?'}body=${encodeURIComponent(link)}`;
}

// The same for every link: the server can't know what a secret holds.
const DESCRIPTIONS = {
    text: 'A one-time secret. It opens once, then it is gone.',
    file: 'A one-time file. It downloads once, then it is gone.',
};

export function palDescription(kind) {
    if (!(kind in DESCRIPTIONS)) throw new Error(`no PAL description for ${kind}`);
    return DESCRIPTIONS[kind];
}
