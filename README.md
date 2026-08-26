# Kestrel 65

A scroll-driven WebGL product story for a fictional 65% mechanical keyboard. One 3D model stays mounted
for the whole page; scrolling moves the camera and animates parts of that same model through ten
chapters while HTML text cross-fades on top.

**There are no 3D model files.** The case, chamfer, plate, PCB, foam, tray, feet, switch and all 69
keycaps are generated procedurally in `src/keyboard.ts`. The repo has zero binary assets.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # typecheck + production build
npm run preview
```

Add `?debug` to the URL for an fps / chapter / progress readout.

## Chapters

| # | id | What happens |
|---|----|--------------|
| 00 | hero | Keys peel up off the top-right corner, tinted blue, and settle back |
| 01 | overview | Board seated, underglow lit, technical callouts project onto the case |
| 02 | assembly | Exploded stack: tray → foam → PCB → plate → keycaps |
| 03 | switch | One cap lifts; the switch stem travels 4 mm on a loop |
| 04 | layout | Top-down; key groups light in a wave (alphas → mods → numbers → nav) |
| 05 | topology | Caps dissolve to wireframe and back |
| 06 | section | A clipping plane sweeps the case, with a capped cut face |
| 07 | finish | Five anodised colourways; clicking one retints case + accent caps |
| 08 | acoustics | Low macro shot, sound rings pulsing out of the board |
| 09 | reserve | Hero re-frame, CTA, footer |

Always on, in every chapter: a slow idle camera orbit, pointer parallax, hover-to-depress a keycap with
a damped-spring release, and click-to-press with a synthesized Web Audio click.

## Files

```
src/main.ts       renderer, lights, RAF loop, interactions, per-chapter effects
src/keyboard.ts   procedural geometry, legend atlas, instanced keycaps, springs
src/chapters.ts   chapter copy + camera keyframes + interpolation
src/layout.ts     the 65% key table (16u × 5 rows)
src/overlay.ts    top bar, chapter rail, ticker, panels, callouts, wordmark
src/style.css     design tokens + overlay CSS
```

## How it works

**Scroll.** The canvas is `position: fixed` and never unmounts — there is no ScrollTrigger pin, so
there is nothing to jitter. Ten 100vh spacers provide the scroll length; `scrollProgress()` turns
`scrollY` into a single `g` in 0..1. Lenis smooths the native scroll.

**Camera.** Each chapter owns one keyframe, reached at the *centre* of its scroll band, so the framing
and the text land together. Between centres the position, target and fov are interpolated with a
smootherstep. The idle orbit and pointer parallax are added on top of that result, never baked into it.
On narrow/portrait viewports the camera distance is scaled by an aspect fit factor so the board stays
framed.

**Keycaps.** All 69 are one `InstancedMesh`, one draw call. The base geometry is a 1u cap —
superellipse-rounded in plan, tapered toward the top, with a dished top face — and wider keys are
scaled on X per instance. Legends are drawn once into a single 2048² canvas atlas; per-instance
`aUvOffset` / `aUvScale` attributes pick each key's cell, and an `onBeforeCompile` patch applies the
atlas only where the object-space normal points up, so nothing leaks onto the sides. Wide keys have
their legend counter-squashed in the atlas so the X scale doesn't stretch it.

**Springs.** Hover and press write to `pressTarget[]`; a damped spring (stiffness 180, damping 14)
integrates `pressY[]` each frame and the release overshoots slightly. Chapter effects write to the same
array, so lifts and hovers compose instead of fighting.

**State discipline.** Chapter effects reset everything they touch at the top of each frame and rebuild
from the active chapter's local progress. Nothing tweens three.js objects behind the render loop's
back.

## Things to change first

- **Copy and camera:** `CHAPTERS` in `src/chapters.ts` — each entry holds its text, its spec table and
  its `cam: { pos, target, fov }`.
- **Layout:** `ROWS` in `src/layout.ts`. Widths are in u; rows must still add up to 16u.
- **Colourways:** `COLORWAYS` in `src/keyboard.ts`.
- **Palette / type:** the `:root` tokens at the top of `src/style.css`.
- **Effects:** the `switch (active)` block in `applyChapterEffects()` in `src/main.ts`.

## Notes

- Fictional product. No affiliation with any real keyboard brand; the specs are invented.
- Audio is synthesized (a filtered noise burst) and stays muted until the first user gesture.
- `prefers-reduced-motion` disables the idle orbit and the camera easing; below 860px the page drops
  shadows, caps DPR at 1.5, and hides the rail and callouts.
