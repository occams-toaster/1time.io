// GenNet fork (GENNET.md): the PAL theme's behaviour, self-hosted build only.
// It listens on the document for taps on upstream's own buttons, so the
// upstream islands stay unchanged. No sound ever plays without a tap.
import {cardFor, smsHref, soundFor} from '../lib/theme.mjs';

const MUTE_KEY = 'pal.muted';

function isMuted(): boolean {
    try {
        return localStorage.getItem(MUTE_KEY) === '1';
    } catch {
        return false;
    }
}

function play(event: 'reveal' | 'copy') {
    const src = soundFor(event);
    if (!src || isMuted()) return;
    // Started inside the tap's own handler, so phones allow it. A missing
    // /theme/ just rejects, quietly.
    new Audio(src).play().catch(() => {});
}

function markAssetsLoaded() {
    const probe = new Image();
    probe.addEventListener('load', () => document.documentElement.classList.add('pal-assets'));
    probe.src = cardFor('text');
}

function setUpMute() {
    const button = document.querySelector<HTMLButtonElement>('[data-pal-mute]');
    if (!button) return;
    const render = () => {
        const muted = isMuted();
        button.setAttribute('aria-pressed', String(muted));
        button.textContent = muted ? 'Sound off' : 'Sound on';
    };
    button.addEventListener('click', () => {
        try {
            localStorage.setItem(MUTE_KEY, isMuted() ? '0' : '1');
        } catch {
            // Without storage the choice can't be kept; the label stays honest.
        }
        render();
    });
    render();
}

function onTap(event: MouseEvent) {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    if (target.closest('[data-reveal], [data-download]')) {
        play('reveal');
        return;
    }
    if (target.closest('[data-copy], [data-link-input]')) {
        play('copy');
        return;
    }
    const sms = target.closest('[data-pal-sms]');
    if (sms) {
        const link = sms.closest('.link-display')?.querySelector<HTMLInputElement>('[data-link-input]')?.value;
        if (link) window.location.href = smsHref(link, navigator.userAgent);
    }
}

if (document.documentElement.hasAttribute('data-pal')) {
    markAssetsLoaded();
    setUpMute();
    document.addEventListener('click', onTap);
}
