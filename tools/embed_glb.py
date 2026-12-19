"""
Wrap each website .glb in a classic <script> file so the 3D models also load when
index.html is opened directly from disk (file://), where browsers block fetch().

  python tools/embed_glb.py

On http(s) (GitHub Pages) the site loads the real .glb files; these wrappers are
only requested on file://. Re-run after replacing any .glb.
"""
import base64
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODELS = [
    "assets/blender-assets/gltf/s8-ring.glb",
    "assets/blender-assets/gltf/li2s-crystal.glb",
    "assets/blender-assets/gltf/li2s-passivation.glb",
    "assets/blender-assets/gltf/se-decomposition.glb",
    "assets/blender-assets/gltf/logo-3d.glb",
    "assets/mascot/gltf/d-mascot.glb",
]
OUT = os.path.join(ROOT, "assets", "glb-local")
os.makedirs(OUT, exist_ok=True)
for rel in MODELS:
    data = open(os.path.join(ROOT, rel), "rb").read()
    name = os.path.splitext(os.path.basename(rel))[0]
    js = ("window.DK_GLB=window.DK_GLB||{};window.DK_GLB[%r]=%r;\n"
          % (rel, base64.b64encode(data).decode("ascii")))
    path = os.path.join(OUT, name + ".js")
    open(path, "w", encoding="ascii").write(js)
    print(f"{rel} -> assets/glb-local/{name}.js  {len(js) // 1024} KB")
