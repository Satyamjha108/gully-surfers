# Security Policy

## Scope

Gully Surfers (`gully-surfers`) is a client-side static Vite + TypeScript + Three.js endless runner packaged for Android with Capacitor.

- No backend server, database, or cloud API.
- No authentication, user accounts, or secrets/API keys.
- All scores, currencies, unlocks, and preferences live exclusively in device `localStorage`.
- No external network requests (`fetch`, `XMLHttpRequest`, or `WebSocket`) during gameplay.

## Reporting a Vulnerability

Please report security issues privately through GitHub Security Advisories on the repository:

https://github.com/Satyamjha108/gully-surfers/security

## Static & Client-Side Hardening

- No `eval()`, `new Function()`, or `document.write()` usage in `src/`.
- Legal documentation (`public/privacy.html` and `public/terms.html`) documents the zero-data-collection, local-only model.
- GitHub Pages deployment uses scoped workflow permissions (`contents: read`, `pages: write`, `id-token: write`).
