# Matthew VIBE · UX-C4

Candidate for first public release. Two user types, one matrix of adult observations, weekly text exchange, static school calendar. See ../START.md and ../CONTRACT.md.

Build with the pinned dependencies: `npm ci --no-audit --no-fund && npm test && npm run build`. Serve `dist` over HTTP(S), not file://. The public URL, manifest id/scope, installation and icon remain unchanged. No deployment until the owner accepts the candidate.

A separate IndexedDB database `matthew-feel-premiere` is created on first launch. Previous experimental data are not deleted or migrated. No old messages are accepted.
