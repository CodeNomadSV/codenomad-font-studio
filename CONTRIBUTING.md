# Contributing to CodeNomad Font Studio

Thank you for contributing to CodeNomad Font Studio!

## Ground Rules
1. **No font binaries in pull requests.** Never commit `.ttf`, `.otf`, `.woff`, `.woff2`, `.ttc`, or `.fon` files.
2. **No personal data or private brand assets.** Use fictional demonstration brands only.
3. **Keep it local-first.** Do not add telemetry, analytics, or external CDN/font requests.
4. **Zero mandatory npm runtime dependencies.** Keep `scripts/server.mjs` built on Node.js built-ins unless discussed in an issue first.

## Links
- Repository: https://github.com/CodeNomadSV/codenomad-font-studio
- Issues: https://github.com/CodeNomadSV/codenomad-font-studio/issues
- Planned ML Roadmap: [docs/ML_ROADMAP.md](./docs/ML_ROADMAP.md)

## Workflow
1. Fork `https://github.com/CodeNomadSV/codenomad-font-studio` and create a feature branch.
2. Run local checks:
   ```bash
   npm run check
   npm test
   npm run audit:privacy
   ```
3. Update relevant documentation (`README.md`, `README.fa.md`, `docs/*`) if user-facing behavior changes.
4. Open a pull request describing what changed, why, and which OS/Node/Python versions you tested.
