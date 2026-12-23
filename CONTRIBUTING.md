# Contributing to A Conversation in Threads

This is an offline generative artwork built from Three.js, not a stock animation template. Focus changes on a coherent creative mechanism, numerical stability, accessibility or a reproducible playback issue.

## Build and verify

Install Node.js/npm and Chromium with WebGL 2 support. The full film workflow additionally uses the Python helpers and FFmpeg described in the README.

```sh
npm ci
npm run build
npm test
```

For a short targeted visual check use `node tests/check.mjs 13.2 18.4 54.3`; set CHROME or documented GPU flags if necessary. `npm run continuity` is the full fixed-step simulation check. Run the separate film verification and audio checks only when changing an encoded film; see the exact commands in the README.

## Review evidence

State the browser, GPU adapter, renderer flags, seed, resolution and time interval. Compare both close and wide poses; inspect consecutive frames, numerical stability and playback rather than declaring visual success from syntax alone. Keep procedural motion, actual output, and sound review distinct. Preserve the Three.js license notice and use only original or redistributable resources. Generate video, frame dumps and previews locally rather than committing incidental large renders. Publication and full capture are separate from routine review.


## Contribution workflow

Search existing issues and PRs, then submit a focused branch from the default branch. Use the account's shared issue and pull-request templates. Describe the intended change, a practical reproduction, actual checks and what remains unverified. Security-sensitive details should go through a private vulnerability-reporting channel if enabled or directly to a maintainer privately. Keep credentials, personal content and unrelated changes out of the patch.

Contributions must be yours to submit, compatible with the existing [MIT license](LICENSE), and preserve applicable notices. Human and AI-assisted changes use the same evidence and review standard.
