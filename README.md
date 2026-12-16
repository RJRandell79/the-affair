# The Affair: Prototype 0.1

The tutorial (The Ring) and Case 001 (The Saturday Alibi), playable end to end.

```
node tools/validate.js cases/case-001.json   # solvability profile + rule checks
npx serve .                                  # or any static server; the game fetches its case files
```

- `index.html`: the game (cover, case file, leads, Alibi Board, proof pin, reveal, share card) and the tutorial.
- `cases/case-001.json`: the case. Every evidence item has its own ID; `proves` lists which items prove each answer; `partnerProofs` lists the accepted proof pins.
- `cases/cast.json`: characters. Set `"img": { "neutral": "art/charlotte.png", "suspicious": "...", "embarrassed": "...", "angry": "...", "happy": "..." }` to replace a placeholder portrait with real art. No code changes needed.
- `portrait.js`: placeholder portraits, reused from The Scandal.
- `art/`: placeholder scenes. Door numbers and shop signs are HTML laid over the art, never baked in.

Scoring: Named answers (right, unproved) score 2 or 4; Proved answers score 5 or 10; the partner pin scores 20; unspent points score 10 each only when the partner is proved.
