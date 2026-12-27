# Production Readiness Checklist

## Architecture Summary

- **Type:** Client-side Vite + TypeScript + Three.js endless runner with Capacitor Android wrapper.
- **Hosting:** GitHub Pages via `.github/workflows/deploy.yml` (`npm ci && npm run build`, publishes `dist`).
- **Backend / Database / Secrets:** None. Zero server-side dependencies or API keys.
- **Client Persistence:** Browser `localStorage` only (`src/ui/storage.ts`).

## Hardening Status

| Check | Status | Notes |
| --- | --- | --- |
| Zero backend / secrets | Pass | Pure static bundle; no env secrets required |
| Security headers (`netlify.toml`) | N/A | GitHub Pages only (no `netlify.toml` present) |
| Legal pages | Pass | `public/privacy.html` and `public/terms.html` bundled into `dist/` |
| Footer links | Skipped | Full-bleed 3D canvas HUD; kept layout untouched |
| Anti-pattern audit | Pass | No `eval()`, `new Function()`, `document.write()`, or network calls in `src/` |
| External image lazy loading | N/A | No `<img>` tags in `index.html` |
| Copy polish (em dashes) | Pass | Replaced em dashes in `<title>` and meta description |
| Build verification | Deferred to CI | `node_modules` not installed locally; CI runs `npm ci && npm run build` |
