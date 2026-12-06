# Canty for Twitch 0.10.2

Status: prepared for review; this PR does not publish a GitHub Release or submit a store update.

## Release notes

- Fixed live chat losing its position after automatic scroll resets, resizing, or restoring hidden chat. Intentional scrolling still pauses live following.
- Fixed pinned-message View; Hide now leaves a Show control so a pin can be restored.
- Added installed version and release history to the extension popup and Settings → Updates.

## Baseline and scope

Based on `main` at `41daef4e59f2361d5e974e17540c2cec832dd6ba`, which includes
[release PR #4](https://github.com/sianistic/chatty-for-twitch/pull/4) (0.10.1).
The Canty rename, performance settings, and 7TV cache improvements are already merged.
They are not new 0.10.2 work. No existing 0.10.2 PR or GitHub Release was found on
2026-12-06. The latest published GitHub Release is still v0.10.0; use current main,
not that tag, as the release baseline. Website and store artwork changes are excluded.

## Package and validation

Run `npm ci`, `npm test`, `npm run test:browser`, and `npm run package`.
Requires Node.js 22+, Python 3, and Chrome (`CHROME_BIN` overrides its location).

- Manifest, npm package, and lockfile versions: 0.10.2; Manifest V3.
- 46 automated tests pass. jsdom fixtures now model visible viewport geometry and intentional scroll input.
- Chrome regressions pass: scroll restoration/resize/history/search, 60 rows mounted for 60 incoming messages, real input, update log, and pinned-message lifecycle.
- ZIP integrity, runtime file contents, manifest resources, and repeat-build reproducibility checked.
- Permissions and host permissions are unchanged from 0.10.1.
- `npm audit` reports an existing high-severity transitive `ws` development dependency advisory. npm dependencies are excluded from the extension ZIP; dependency remediation is outside this release's runtime changes.

Output: `dist/canty-for-twitch-0.10.2.zip`, its `.sha256` sidecar, and an identical
`dist/chatty-for-twitch.zip` compatibility copy for the existing upload workflow.
Archives contain only 14 runtime files, with `manifest.json` at the root.
Generated ZIPs are ignored rather than committing a stale binary. CI tests and
rebuilds the package before making the workflow artifact available.

Validated ZIP SHA-256:
`8cea6951ce62dd493fbbafd03d155e54498c9a6f32976e038c7d102e9da322c4`

## Chrome Web Store handoff

1. Merge after CI verification and a live Twitch smoke check of scrolling, pins, popup, and settings.
2. Use the existing store item `bmhholegchlkijagijghkjbofmcogndj`; upload the versioned ZIP above and use the release notes above as update copy.
3. Confirm the dashboard accepts 0.10.2, then submit for review when ready. Store submission and approval have not been verified by this preparation task.

The earlier local preparation notes record an interrupted manual upload that required
Google passkey verification. That is historical context, not a fresh dashboard status.
The automated alternative is documented in [the store guide](CHROME_WEB_STORE.md):
the `chrome-web-store` environment requires its Google identity configuration and
four repository variables. Configuration availability was not verified here.
Publishing a GitHub Release triggers upload **and submission for review**; do so only
when intending to submit. Use tag `v0.10.2` at the merged release commit and title
`Canty for Twitch 0.10.2`. Do not publish a release as part of PR preparation.
