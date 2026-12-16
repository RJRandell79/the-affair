# The Affair · 0.2.0 preview

A mobile-first relationship mystery. [Play the preview](https://rjrandell79.github.io/the-affair/) once Pages is serving the root of `develop`.

## Development

Use Node 22 or later. No dependencies or bundling. Run `npm test` and `npm run validate` from the repository root. For local play run `python3 -m http.server 8080` and visit http://localhost:8080/. Use HTTP so the browser can fetch case data.

- Keep released code on `main`. Branch from `develop` for changes and return them through pull requests.
- Preview `develop` via GitHub Pages, branch source, root directory. All paths are relative. This is a public static game and the solutions are in the downloaded JSON.
- Check the tutorial, tap targets, evidence scrolling, lead confirmation, reload, budget, selections, proof pins, reveal, copy and replay on a phone. Record device, browser and steps for issues.
- After mobile approval, update the preview labels and package version, rerun checks, merge the release PR to main, tag v0.2.0 and publish release notes. Keep the preview branch current with main.

## Case authoring

Add a JSON file in cases and append its filename to cases/manifest.json. The first entry is the tutorial destination. Use unique three-digit IDs. The tutorial has its own guided structure. Case saves use separate keys in the affair-p02 namespace, leaving prototype saves untouched.

Each proves entry lists alternative sets. All IDs in any one set must be visible. Opening items are always available. Each partnerProofs entry is an unordered pair of distinct evidence IDs. The validator enumerates affordable combinations. Check the prose against the rules as a separate editorial step.

Set img in cases/cast.json for each completed portrait, e.g. {"neutral":"art/daniel.webp"}. Optional happy, suspicious, embarrassed and angry expressions fall back to neutral. Leave img null to use the placeholder.

## Scoring

| Component | Named | Proved |
| --- | ---: | ---: |
| Each story | 2 | 5 |
| Each secret | 4 | 10 |
| Location | 6 | 15 |
| Correct lovers and accessible pin pair | 0 | 25 |

Wrong answers earn zero. All nine answers proved and the correct pin earn 100. Only that complete result earns 5 more per unspent point, capped at 15. Case 001 has a maximum of 105. Tests exercise the pure engine, validator and UI handlers with a simulated document. Real browser layout and touch behaviour require a device check.
