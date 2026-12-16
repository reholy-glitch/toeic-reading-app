"""Build small battle strips from local PMDCollab assets. Requires Pillow."""
from pathlib import Path
import json
import xml.etree.ElementTree as ET
from PIL import Image

root = Path(__file__).resolve().parents[1] / "public"
out = root / "opponents"
out.mkdir(exist_ok=True)
manifest = {}
credits = ["PMDCollab SpriteCollab · https://github.com/PMDCollab/SpriteCollab",
           "https://creativecommons.org/licenses/by-nc/4.0/ · selected directional frames, cropped and repacked"]
for number in range(1,152):
    if number == 25:
        continue
    folder = root / "sprite" / f"{number:04}"
    xml = ET.parse(folder / "AnimData.xml")
    clips = {}
    tiles = []
    y = width = 0
    for action in ["Idle","Hurt","Attack","Hop","Charge","Faint"]:
        name = action
        if not (folder / f"{name}-Anim.png").exists():
            name = "Walk" if action == "Idle" else "Hurt"
        anim = xml.find(f".//Anim[Name='{name}']")
        w,h = [int(anim.findtext(k)) for k in ("FrameWidth","FrameHeight")]
        durations = [int(n.text) for n in anim.findall("Durations/Duration")]
        src = Image.open(folder / f"{name}-Anim.png").convert("RGBA")
        row = 1 if src.height >= h*8 else 0
        frames = [src.crop((i*w,row*h,(i+1)*w,(row+1)*h)) for i in range(len(durations))]
        bounds = [f.getbbox() for f in frames if f.getbbox()]
        box = tuple(fn(b[i] for b in bounds) for i,fn in enumerate((min,min,max,max)))
        fw,fh = box[2]-box[0],box[3]-box[1]
        clips[action] = [y,fw,fh,durations]
        for i,frame in enumerate(frames):
            tiles.append((frame.crop(box),(i*fw,y)))
        width=max(width,fw*len(frames))
        y+=fh
    atlas = Image.new("RGBA",(width,y))
    for tile,pos in tiles:
        atlas.paste(tile,pos)
    atlas.save(out / f"{number}.png",optimize=True)
    manifest[number]=clips
    credits.append(f"{number:04} "+(folder / "credits.txt").read_text(encoding="utf8").strip())
(out/"credits.txt").write_text("\n".join(credits),encoding="utf8")
(out/"clips.js").write_text("const opponentClips = "+json.dumps(manifest,separators=(",",":"))+";\n",encoding="utf8")
print(len(manifest),sum(f.stat().st_size for f in out.iterdir()))
