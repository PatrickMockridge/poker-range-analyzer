# Review harness

`drive.mjs` drives a headless Chromium against a built app or book. It captures controls,
accessibility trees, text, DOM, and screenshots without adding test-only code to the app.

```bash
npm run build
npm run preview -- --host 127.0.0.1 --port 4173
node scripts/review/drive.mjs \
  --url "http://127.0.0.1:4173/?example=draw-missed-flush-bluff&tab=ev&setup=0" \
  --out-dir /tmp/poker-review \
  --screenshot draw.png \
  --text
```

The five-card draw audit flow expects:

- `variant.timeline.draw-exchange` to show `exact 2♣ → 3♦` for the recorded hero draw.
- `hero.post-draw-cards` to show the resulting five-card hand.
- Composition to show six draw-count bars plus the observed public count.

Use `--throttle` for the 50 kbps book check, `--no-js` for the no-JavaScript fallback, and
`--viewport mobile` for the 390×844 layout.
