# GenNet's fork of 1time.io

This fork runs at `secret.cblanset.com` for GenNet, a home lab (`occams-toaster/gennet`, private). It starts from upstream `v1.5.1-request-a-secret`. Upstream's `README.md`, `AGENTS.md` and `CLAUDE.md` still describe upstream. Where they differ from this file, this file wins for the fork.

## The rule for every change

The encryption and the server protocol stay exactly as upstream wrote them. `git diff v1.5.1-request-a-secret` must never touch these files:

- `frontend/src/lib/protocol.mjs`
- `frontend/src/lib/requestProtocol.mjs`
- `frontend/src/lib/fileProtocol.js`
- `cli/protocol.mjs`
- `cli/requestProtocol.mjs`
- `backend/storage.go`

`frontend/scripts/test-gennet.mjs` enforces this in GitHub Actions.

## What the fork changes

### Links carry the public address

Secrets are created on the tailnet, at an address only the lab can reach. Links are opened from anywhere, so a link must point at the public address. Every place that builds a link uses `linkOrigin()` (`frontend/src/lib/linkOrigin.mjs`): the secret link, the file link, the QR code on the view page, and the request and answer links.

- **Input:** the build setting `LINK_ORIGIN`, a build argument in `Dockerfile.web`, read as `PUBLIC_LINK_ORIGIN`.
- **Rules:**
  1. Unset: links use `https://secret.cblanset.com`.
  2. Set to an empty string: links use the address the page was opened on, as upstream does.
  3. Set to an address: links use it, with any trailing `/` removed.
  4. An address that isn't `http://` or `https://`, or that carries a path, query or `#`, fails the build. It never produces a broken link.
  5. No file in `frontend/src` builds a link from `window.location.origin` directly.

### Files up to 25 MB

The cap on the original file is 25 MiB minus upstream's 64 KiB overhead reserve. The backend (`maxFileSize` in `backend/handlers.go`) and the frontend (`Constants.maxFileSizeBytes` in `frontend/src/lib/util.js`) must be identical. A test reads both and fails if they differ.

### The PAL theme (self-hosted build only)

The self-hosted build is themed as **PAL**, an MGS1 codec look: `frontend/src/styles/pal.css` (palette, scanlines), `frontend/src/islands/pal.ts` (behaviour) and `frontend/src/lib/theme.mjs` (names, paths; tested in `test-gennet.mjs`). The full 1time.io edition is unchanged.

- **Pictures and sounds are not in this repo.** They are served from `/theme/`, a folder GenNet's server mounts into the web container. This repo only names them, all in `theme.mjs`: `pal_card_normal.png`, `pal_card_cold.png`, `pal_card_hot.png`, `pal-text.png`, `pal-file.png` (1200×630 previews, no text), `itemopen.wav`, `itemequip.wav`, `pal-map.png`, `pal-strip.png`, `pal-icon.png`, `pal-no-use.png`. Every `/theme/` address in `pal.css` is one of them.
- **Without `/theme/` the stock look stays.** `pal.ts` adds `html.pal-assets` only once a card has loaded, and every rule that draws a card waits for that class.
- **The look (T82 in GenNet), after todo's `mgs1` skin:** a PS1 menu on a dark green tube. Condensed type from fonts the phone already has (Bahnschrift on Windows, Avenir Next Condensed on Apple, Roboto Condensed on Android: no font file, nothing fetched), glowing green text, scanlines and a dark vignette, panels with bracketed corners, and titles drawn as inverted labels. Textures dress it, each optional: `pal-map.png` (the map, faint, filling the screen; on a landscape screen it is turned on its side, so it is zoomed in less), `pal-strip.png` (the header's console strip) and `pal-icon.png` (the card icon beside the logo). A secret or file that is gone shows the red card with `pal-no-use.png`, the NO USE badge, over it. Without `/theme/` the page keeps the same look on plain dark green. No animation.
- **Exact text.** Capitals and wide letter spacing go only on decoration: titles, labels, buttons, the logo. They never go on `html`, `body` or a page wrapper, where they would be inherited. Everything that shows what someone typed or must type back (inputs, text areas, the revealed secret, the link box, generated passwords, file and secret names) is held by one guard rule: no capitals, normal spacing, a monospace font, `!important`. The list of those selectors is `EXACT_TEXT` in `theme.mjs`; `test-gennet.mjs` checks the guard rule names exactly that list and that no capitals rule can reach it.
- **Cards:** text links show the normal card, file links the cold one, and an opened secret or file the hot one.
- **Previews:** every page names its title (`PAL: a one-time secret` / `file`), a description that never says what is inside, and an absolute preview image on `LINK_ORIGIN`: `pal-text.png` for text pages, `pal-file.png` for file pages. `frontend/scripts/check-pal.mjs` checks the built pages.
- **Sound:** only on a tap: `itemopen` on reveal or download, `itemequip` on copy. A header toggle mutes it, remembered in `localStorage` (`pal.muted`).
- **Send by text:** on touch screens the link-ready card has a button that opens Messages with the link in the body (`sms:&body=` on Apple, `sms:?body=` elsewhere).
- **CSP:** the layout's PAL script is kept external (`assetsInlineLimit` in `astro.config.mjs`), because `script-src 'self'` blocks inline scripts.

### Images

`.github/workflows/docker-publish.yml` publishes `ghcr.io/occams-toaster/1time-backend` and `ghcr.io/occams-toaster/1time-web`. It runs only on a fork tag (`v<upstream>-gennet.<n>`, e.g. `v1.5.1-gennet.1`), and only after the backend and frontend tests pass. It never pushes `latest`: GenNet pins every image to a tag.

`.github/workflows/test.yml` runs the Go tests (gofmt, vet, `go test -race` against a Redis service) and the frontend tests on every push and pull request.

## Updating from upstream

```
git fetch upstream --tags
git merge <new upstream tag>
```

Then run the tests and tag the next fork release. GenNet's runbook (`docs/runbooks/one-time-secrets.md`) holds the whole procedure.
