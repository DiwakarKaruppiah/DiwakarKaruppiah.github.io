# Logo kit

This kit was generated from `logo files/DP_Logo_SVG.svg`. To rebuild it after you change the source SVG:

```bash
python "logo files/build_logo_assets.py"
```

Open `preview.html` in a browser to see every file.

## Colour versions (`svg/`, `png/`)

| Name | D | Tick | Use on |
|---|---|---|---|
| `brand` | #F2662B | #1FA84A | Light backgrounds. **This is the main logo.** |
| `brand-dark` | #FF7D45 | #34C766 | Dark backgrounds |
| `site` | #0B6F8A | #096B4B | Matches the website's teal and green |
| `navy` | #000080 | #000080 | Single colour |
| `ink` | #15201B | #15201B | Single colour, for print and documents |
| `white` | #FFFFFF | #FFFFFF | Photos and dark sections |

- Use the **SVG** on the website: it stays sharp at any size and each file is under 1 KB.
- Use the **PNGs** (512, 1024 and 2048 px wide, transparent background) for slides, documents and posters.

## Animation (`animated/`)

| File | Use |
|---|---|
| `logo-intro.svg` | Plays once: the tick draws in, then the D, both fill, and the logo pops. Lasts about 3 s. |
| `logo-intro-dark.svg` | The same animation in colours for dark backgrounds |
| `logo-loader.svg` | Loops continuously, for a loading screen |
| `logo-intro-1024.webp` | HD animated image with a transparent background. Use it where SVG animation can't play, such as LinkedIn, slides and email. |
| `logo-intro-1024-light-bg.webp` | The same, on the site background colour |

The SVG animations need no JavaScript. If a visitor has reduced motion turned on, they see the finished logo instead.

```html
<img src="assets/logo/animated/logo-intro.svg" alt="Diwakar Karuppiah" width="56" height="60">
```

## Favicons (`favicon/`)

Paste this into the `<head>` of `index.html`:

```html
<link rel="icon" href="/assets/logo/favicon/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/assets/logo/favicon/favicon.ico" sizes="any">
<link rel="apple-touch-icon" href="/assets/logo/favicon/apple-touch-icon.png">
<link rel="manifest" href="/assets/logo/favicon/site.webmanifest">
```

`favicon.svg` switches to the brighter colours automatically when the browser is in dark mode.

## Social (`social/`)

`avatar-light-1080.png` and `avatar-dark-1080.png` are 1080 × 1080 profile pictures for LinkedIn, ORCID, Google Scholar and similar sites.
