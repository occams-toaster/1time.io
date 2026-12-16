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

### Images

`.github/workflows/docker-publish.yml` publishes `ghcr.io/occams-toaster/1time-backend` and `ghcr.io/occams-toaster/1time-web`. It runs only on a fork tag (`v<upstream>-gennet.<n>`, e.g. `v1.5.1-gennet.1`), and only after the backend and frontend tests pass. It never pushes `latest`: GenNet pins every image to a tag.

`.github/workflows/test.yml` runs the Go tests (gofmt, vet, `go test -race` against a Redis service) and the frontend tests on every push and pull request.

## Updating from upstream

```
git fetch upstream --tags
git merge <new upstream tag>
```

Then run the tests and tag the next fork release. GenNet's runbook (`docs/runbooks/one-time-secrets.md`) holds the whole procedure.
