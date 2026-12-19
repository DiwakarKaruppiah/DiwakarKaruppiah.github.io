# diwakarkaruppiah.com — "From atom to cell"

Personal website of Diwakar Karuppiah, PhD, battery materials scientist.
It is a single page that scrolls through the scales: Å → nm → µm → mm → cell → world.
Built with plain HTML, CSS and vanilla JavaScript (classic scripts, no modules, no build step, no backend).
Hosted on GitHub Pages. It also works when `index.html` is opened straight from disk (`file://`).

## Structure

| Path | Purpose |
| --- | --- |
| `index.html` | All sections, SEO/OG/Twitter meta, Person JSON-LD, dialogs (lightbox, 3D mascot, command palette). A small inline head script sets the theme and the device tier before first paint. |
| `style.css` | Design tokens (dark default, light kept), layout per section, 3D-stage fallbacks, reduced-motion rules, responsive breakpoints, print stylesheet (one-column CV). |
| `main.js` | Page logic and the shared `window.DK` object: frame loop + Lenis, theme, header/progress/scale indicator, section backgrounds, TEM zoom, SEM lens, work list, bench gallery, cell controls, journey timeline + flat map, certificate ring, toolkit, publications (search, filters, chart, count-ups), contact mascot, lightbox, palette, cursor, preloader. |
| `cinema3d.js` | All 3D. Loads three.js on demand. **One WebGL renderer** draws every on-screen stage with its own viewport and scissor (hero, two failure models, cell, globe, footer logo). The mascot dialog has its own small renderer. |
| `data/publications.js` | `window.PUBS`: the 31 articles, newest first. |
| `assets/glb-local/*.js` | Base64 copies of the six GLB models. They are used **only on `file://`**, where browsers block `fetch()`. Rebuild with `python tools/embed_glb.py` after replacing a `.glb`. |
| `tools/embed_glb.py` | Builds `assets/glb-local/`. |
| `assets/world.js` | World outline (`window.WORLD`), lazy-loaded when the journey section comes near. |
| `.nojekyll`, `CNAME` | GitHub Pages configuration. Do not remove. |

`blender/` is source material and is never loaded by the site. Neither is `assets/blender-assets/videos/logo-3d-transparent.mov`.

## Sections and how to edit them

| # | Section (`id`) | Edit here |
| --- | --- | --- |
| 00 | Preloader | `#preloader` in `index.html`. It runs once per browser session (`sessionStorage` key `dk-intro`), is skipped with reduced motion, and takes under 1.5 s. |
| 01 | Hero `#hero` | Text in `index.html`. Ring, crystal and particles are in the `hero()` block of `cinema3d.js`. |
| 02 | Why batteries fail `#failure` | Captions and hotspot sentences are in `index.html`. Each hotspot's `data-node` names a mesh in the GLB; the 3D code keeps the button on that part. |
| 03 | Seeing the invisible `#seeing` | TEM images and labels in `index.html`; scale labels are the `SB` array in `main.js`. SEM triptych and root-cause figures are in `index.html`. |
| 04 | What I work on `#work` | The four `.work-row` items in `index.html`. |
| 05 | Stories from the bench `#bench` | The `STORIES` array in `main.js`: `[image, title, sentence, width, height, skill-keys]`, or `{ video: … }` for the finale. |
| 06 | Inside the cell `#cell` | Labels in `index.html` (`data-solid` / `data-lis` texts); geometry and materials in the `cell()` block of `cinema3d.js`. |
| 07 | The journey `#journey` | The six `.stop` items in `index.html`. `data-ll="lon,lat"` positions the globe pin and the flat-map pin. |
| 08 | Teaching, talks & training `#talks` | Talk list and peer-review line in `index.html`. `CERT_N` in `main.js` sets the number of certificates. |
| 09 | Toolkit `#toolkit` | The `TOOLKIT` array in `main.js`. A tile's third value is a skill key: hovering it highlights every element with that key in `data-skills`. |
| 10 | Publications `#publications` | Stats are in `index.html` (`data-count`). Papers are in `data/publications.js`; the year chart is computed from them. Search folds subscripts and knows aliases (`LLZO`, `NVP`, `NASICON`, `Li-S`, `CNT`, `Li2S`, `LFS`) via `ALIAS` in `main.js`. |
| 11 | Consulting & contact `#contact` | `index.html`: `.offer-head` (lede, "Who it's for" list, "Chemistries I cover" table, all from the CV's Core Expertise), the `.problems` list (customer problem → service → "You get"), the request form with service and chemistry selects (see *Request form* below) and the "How a consultation works" dialog (`#howto`: steps, what to prepare). The 3D mascot opens from the small "View in 3D" button on the mascot. Mascot clips: entrance plays once on view, then idle loops; a sent request plays happy-jump; hovering the mascot or the Send button plays walk-laugh. |
| — | Footer | `index.html`. Rotating `logo-3d.glb`, with `logo-3d.mp4` as the fallback. |

Theme colours are custom properties at the top of `style.css`; section background colours are the `BG` table in `main.js`.

## Asset map (every file is used once)

| Asset | Where |
| --- | --- |
| `blender-assets/gltf/s8-ring.glb` (poster `s8-ring-poster.webp`, fallback `s8-ring.{webm,mp4}`) | 01 Hero, first state |
| `blender-assets/gltf/li2s-crystal.glb` (fallback `li2s-crystal.{webm,mp4}`, poster) | 01 Hero, after the ring breaks apart |
| `blender-assets/gltf/li2s-passivation.glb` (+ poster, video) | 02 left |
| `blender-assets/gltf/se-decomposition.glb` (+ poster, video) | 02 right |
| `research/tem-1…tem-5` | 03 TEM zoom |
| `research/llzo-sem-hi`, `nvp-sem`, `sbpo4-sem` | 03 SEM triptych |
| `research/nvp-tem` | 03 root cause (77% → 52%) |
| `video/cnt-rolling.mp4` (+ `.jpg` poster) | 04 Li–S row |
| `research/llzo-cell-schematic` | 04 Solid-state row |
| `research/sbpo4-schematic` | 04 Sodium-ion row |
| `research/lnco-3in1` | 04 Lithium-ion row |
| `research/llzo-1, 2, 3, 5, 6, 7, 8` + `blender-assets/videos/porous-cube.{webm,mp4}` (poster `porous-cube-poster.webp`) | 05 "3D-printing a solid electrolyte" |
| `research/nvp-stir-1`, `nvp-1…nvp-5` | 05 "Synthesising Na₃V₂(PO₄)₃" |
| `research/geo2-ballmill`, `sbpo4-mat`, `coin-cell` | 05 "From powder to cell" |
| procedural (no file) | 06 cell; CSS layer stack as the fallback |
| `world.js` | 07 dotted globe; flat SVG map as the fallback |
| `wisconsin/lecture-01…03` | 07 UW–Madison stop (the only personal photos) |
| `certs/c01…c31` (`-t` thumbnails in the ring, full size in the lightbox) | 08 certificate ring |
| `mascot/video/entrance, idle, happy-jump, walk-laugh` (+ posters) | 11 contact |
| `mascot/gltf/d-mascot.glb` (fallback `mascot/video/walk.{webm,mp4}`) | 11 "View in 3D" mascot dialog |
| `mascot/anim/{entrance,idle,walk-laugh,happy-jump}.webp` (transparent animated WebP, about 5.7 MB in total; built by `tools/anim_mascot_webp.py`) | Consulting mascot in browsers without transparent WebM (Safari, iPhone); loaded only there, instead of the MP4 |
| `mascot/frames/walk-progress/walk_01…24.webp` (cleaned: floor shadow removed, cropped, 144 px tall, 197 KB in total; made from `blender/mascot-web/walk/`) | Page-wide progress bar: the D walks along the line under the header |
| `blender-assets/gltf/logo-3d.glb` (fallback `logo-3d.mp4`, poster `logo-3d-still.png`) | Footer |
| `logo/svg/logo-brand(-dark).svg`, `logo/animated/logo-loader.svg`, `logo/favicon/*` | Header, preloader, favicons + manifest |
| `og-card.png` | Social preview |

## Device tiers and fallbacks

The inline head script sets `data-tier` on `<html>`:

- **full** (desktop): all 3D, antialiasing on, pixel ratio up to 2, 320 hero particles.
- **lite** (tablets and other touch devices, or windows under 1100 px): all 3D, no antialiasing, pixel ratio up to 1.5, fewer particles.
- **static** (no WebGL, reduced motion, low-power or data-saver devices, or phones): three.js is never downloaded. Each 3D slot shows its own poster or video; the cell becomes a CSS layer stack and the globe becomes a flat SVG map.

Other fallback behaviour:

- **Failures:** if three.js, WebGL or a single model fails, only that slot switches to its video.
- **Reduced motion:** no smooth scroll, no pinning (the TEM steps become a grid, the bench a swipe row) and no autoplay.
- **Transparent figures:** white-background figures use versions made by `tools/transparent_figs.py`: `<name>-t.webp` (light theme) and `<name>-t-dark.webp` (black text and lines turned light, dark theme). CSS shows one per theme; the lightbox always uses the dark version.
- **Video format:** WebM, with MP4 for Safari, chosen in JS. On Safari the transparent mascot clips get a light backdrop, because those MP4s were rendered on `#f6f5f1`.

### Libraries and versions (all from jsDelivr)

- **three.js r147:** the classic build plus `examples/js` `GLTFLoader` and `RoomEnvironment`. r148 and later no longer publish `examples/js`, so r149 classic cannot load GLBs. It is loaded only on 3D-capable devices, after the `load` event.
- **Lenis 1.1.18:** smooth scroll.
- **GSAP 3.12.5:** loaded for optional use, but nothing depends on it. **ScrollTrigger is not used**: pinning is CSS `position: sticky`, and progress is computed in `main.js`.
- **DRACOLoader:** not needed, because the GLBs are uncompressed.

## Request form (consulting enquiries)

Your email address is not shown anywhere on the site. Visitors fill in the form in section 11. A form service receives each submission and emails it to you, so the address stays private.

The form posts to [Web3Forms](https://web3forms.com) (free plan). The form's access key is the hidden `access_key` input in `index.html`. It is a public key: it can only send messages to the account owner, and the address never appears in the page. Spam protection: the hidden `botcheck` checkbox, plus Web3Forms' own filtering.

To change the receiving address or see past submissions, log in at app.web3forms.com. To use a different form, create it there and replace the `access_key` value.

Other services work with the same markup, for example Web3Forms or Getform: change the `action` URL and the hidden field names to match their documentation.

**Still contains the address:** the downloadable CV PDF. Older versions of `index.html` in the git history are already public on GitHub.

## Keyboard

- `Ctrl/Cmd + K`: command palette (sections, actions, every paper). `Esc` closes dialogs.
- Bench: focus the gallery. `←`/`→` move between steps, `Space` plays or pauses, `Home`/`End` jump to the first or last step. The tabs follow the ARIA tabs pattern.
- Certificates: `←`/`→` turn the ring; `Enter` opens the focused certificate.
- Cell chemistry toggle: `←`/`→`.

## Testing that was done

The site was checked in headless Chrome at 375, 768, 1280 and 1920 px, in dark and light themes, with reduced motion, with WebGL disabled, and from `file://`. Each run showed no page errors and every 3D stage loading.

Also checked:

- **Keyboard and interactions:** the palette, publication search and filters, bench keys and tabs, lightbox, cell controls, certificate ring and mascot dialog all worked.
- **Asset audit:** each of the 28 research images is referenced exactly once, and nothing under `blender/` is loaded.

Not yet measured: a Lighthouse audit and real-device phone tests.

## Open items

- Certificate titles and dates: the CV does not list the 31 certificates individually, so lightbox captions read "Certificate N of 31". To add titles, extend `certItems` in `main.js`.
- The 13th National Conference on Solid State Ionics talk is labelled "Conference", because the CV does not say whether it was an oral or a poster.
- Fact rule: every statement comes from `assets/Diwakar_Karuppiah_CV.pdf` or `data/publications.js`. Details from the old site that are not in the CV were removed (printer model, photoinitiators, shrinkage and density figures).

## Publish

```
git add -A
git commit -m "Update website"
git push
```
