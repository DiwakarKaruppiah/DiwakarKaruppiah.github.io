"""Build transparent animated WebP mascot clips (assets/mascot/anim/) from the Blender PNG frames.
Used by main.js instead of the MP4 in browsers without VP9-alpha WebM (Safari, iOS). Run: python tools/anim_mascot_webp.py 60"""
import glob, os, sys
from PIL import Image
B=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/blender/'
OUT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/assets/mascot/anim/'
jobs=[('entrance',B+'d_mascot_entrance_frames/*.png',(640,360),1),
      ('idle',B+'d_mascot_idle_frames/*.png',(640,360),0),
      ('walk-laugh',B+'mascot-web/walk-laugh/*.png',(400,400),1),
      ('happy-jump',B+'mascot-web/happy-jump/*.png',(400,400),1)]
q=int(sys.argv[1]) if len(sys.argv)>1 else 72
for name,pat,size,once in jobs:
    files=sorted(glob.glob(pat))
    frames=[Image.open(f).convert('RGBA').resize(size,Image.LANCZOS) for f in files]
    out=OUT+name+'.webp'
    frames[0].save(out,save_all=True,append_images=frames[1:],duration=round(1000/24),loop=(1 if once else 0),quality=q,alpha_quality=80,method=6,minimize_size=True)
    print(name,len(files),'frames',round(len(files)/24,2),'s',round(os.path.getsize(out)/1024),'KB')
