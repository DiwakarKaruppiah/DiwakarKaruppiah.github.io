# D mascot: web assets

These files are made from `blender/d_mascot*.blend` by `blender/mascot_web.py`. The `.blend` files are only read and never modified.

| Folder | Contents |
|---|---|
| `gltf/d-mascot.glb` | Static 3D model (1.7 MB) that visitors can rotate on the website. |
| `video/` | Animations as transparent `.webm` (Chrome, Edge, Firefox) and `.mp4` on the site background `#f6f5f1` (Safari and iOS). |
| `frames/walk/` | 24 small transparent WebP frames for the scroll-driven walking mascot in the hero section. |
| `images/` | HD transparent stills. |

Animations: `walk` (1 s loop), `walk-laugh` (3 s), `happy-jump` (3 s), `idle` (5 s), `entrance` (7 s, plays once).

## Why the 3D model doesn't move

The mascot's arms and legs move by animating Blender curve points, and it squashes and stretches with a lattice. glTF can't store either of these, so the `.glb` is a static pose and the animations are videos. To make an animated glTF, the mascot would need a bone rig (armature) in Blender.

## Use on the website

```html
<!-- rotatable model -->
<model-viewer src="assets/mascot/gltf/d-mascot.glb" camera-controls auto-rotate
              environment-image="neutral" exposure="1.1" shadow-intensity="0.7"></model-viewer>

<!-- animation with a transparent background -->
<video muted loop autoplay playsinline poster="assets/mascot/images/d-mascot-walk.webp">
  <source src="assets/mascot/video/walk.webm" type="video/webm">
  <source src="assets/mascot/video/walk.mp4" type="video/mp4">
</video>
```

If you list the sources this way, Safari will also pick the WebM and show it without transparency. To avoid that, choose the source with JavaScript as `blender/cinematic/README.md` shows.

## Rebuild

From the `blender/` folder:

```bash
blender -b d_mascot.blend --python mascot_web.py -- glb
blender -b d_mascot_walk.blend --python mascot_web.py -- render walk
blender -b --factory-startup --python mascot_web.py -- encode walk mascot-web/walk 720 720
```
