# Site tests

Browser tests for `index.html`. They drive headless Google Chrome over the DevTools protocol. There are no packages to install: you only need Node 22 or later and Chrome.

## Run

From the repo root:

```sh
node tests/run.mjs            # all suites; exits 1 if any check fails
node tests/form.mjs           # or a single suite
```

The run takes about a minute. The form suite waits for what the page does (focus moving, the thank-you or error appearing, scrolling ending) rather than fixed times, so it isn't thrown off by a slow machine.

| Suite | Checks |
| --- | --- |
| `interactions.mjs` | Hero roll call preview (offline marks, "✓ N marks sent" banner and fade, toggle nudge, undo, reset), headcount preview (meeting points, Share my location pin, reset clears pins), role tabs by keyboard, sticky compact header. At 390px and 1280px. |
| `form.mjs` | Demo request form: validation, the fields sent to the Google Form, network failure and retry, the thank-you message for each interest, the honeypot, and where the hero button scrolls. |
| `interest.mjs` | Every button that leads to the form scrolls there and ticks the right interest. None opens the Google Form directly. |
| `fold.mjs` | Header fits on one line and both hero buttons show without scrolling, from 320×568 up to 1280×800. It reports the room left on the two tightest screens. |
| `video.mjs` | Demo video: the local thumbnail, alt text, 16:9 and rounded corners, the credit and the note under it, no links; the video file is on this site and loads only after play, when a `<video>` player with controls takes the picture's place; nothing from YouTube. The second video (moving up) under it works the same way, and playing one doesn't load the other. At 390px and 1280px. |
| `refresh.mjs` | Opened from a home-screen icon: the page reloads itself when the site has a newer version, never while a video plays or something is typed in the request form, and not right after pausing a video or sending the form; it tries again if the server still hands out the old page; an ordinary browser tab never does. Also that `#moving-up` lands with its heading below the sticky header. Uses its own small local server. |

`form.mjs` intercepts every request to docs.google.com and answers it inside the browser, so the tests never submit anything to the real form.

## The hero has no spare room on small phones

Anything added to the hero must keep both hero buttons visible without scrolling at 320×568 (the smallest iPhone) and at 390×664 (a 390px iPhone with Safari's toolbars showing). `fold.mjs` checks both sizes, and prints how many pixels are left below the lower button, so you can see how close a change comes.

## Pushing runs the tests

`.githooks/pre-push` runs the whole suite on every commit you push and stops the push if anything fails. It tests the exact commit being pushed, not uncommitted edits. Turn it on once per clone:

```sh
git config core.hooksPath .githooks
```

`git push --no-verify` skips it, for emergencies only.

As a backstop, GitHub Actions (`.github/workflows/site-tests.yml`) runs the same suite on every push to `main`, including edits made on github.com and `--no-verify` pushes. It can't stop GitHub Pages from publishing; it marks the commit with a red X and GitHub emails you. You can also run it by hand from the repo's Actions tab.

## Options

Set these as environment variables:

- `SHOTS=dir` saves screenshots of the previews, the form and each fold size into `dir`.
- `PAGE=url` tests another copy of the page, for example `PAGE=https://skiteamhub.com node tests/interest.mjs`. Don't point `form.mjs` at a copy whose form posts somewhere other than docs.google.com, because only Google requests are intercepted.
- `VERBOSE=1` prints each check as it runs, which helps find where a suite stops.
- `CHROME_FLAGS='--no-sandbox'` passes extra flags to Chrome (CI on Linux uses this).
- `CHROME=path` sets where Chrome is, if it isn't in `/Applications`.
