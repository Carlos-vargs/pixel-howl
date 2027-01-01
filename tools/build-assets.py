"""One-off asset builder. The action itself has no dependencies.

usage: build-assets.py glyphs  PIXELIFY.ttf OUT.json                   (needs fontTools)
       build-assets.py art     PHOTO OUT.json                         (needs Pillow)
       build-assets.py logos   SVG_DIR CHROME_BINARY OUT.json
"""
import base64, json, os, re, subprocess, sys, tempfile


def glyphs(pixelify, out):
    from fontTools.ttLib import TTFont
    from fontTools.varLib.instancer import instantiateVariableFont
    from fontTools.pens.svgPathPen import SVGPathPen

    font = instantiateVariableFont(TTFont(pixelify), {"wght": 500})
    glyph_set = font.getGlyphSet()
    scale = 1 / font["head"].unitsPerEm
    result = {}
    for ch in [chr(c) for c in range(32, 127)] + ["·", "é", "í", "á", "ó", "ú", "ñ"]:
        name = font.getBestCmap().get(ord(ch))
        if name is None:
            continue
        pen = SVGPathPen(glyph_set)
        glyph_set[name].draw(pen)
        result[ch] = {"d": pen.getCommands(), "s": scale, "w": round(font["hmtx"][name][0] * scale, 4)}
    # At small sizes Pixelify's 2, 3, 5 and 7 read as other characters: these follow the grid of its other digits.
    result["2"]["d"] = "M60 633H440V544H531V366H440V279H170V77H531V-12H60V279H150V366H420V544H60Z"
    result["7"]["d"] = "M60 633H531V366H440V250H350V-12H240V300H330V400H420V544H60Z"
    result["3"]["d"] = "M60 633H440V544H531V366H440V279H531V77H440V-12H60V77H420V279H200V366H420V544H60Z"
    result["5"]["d"] = "M150 -12V77H60V190H170V100H420V279H60V633H531V520H170V366H440V279H531V77H440V-12Z"
    json.dump(result, open(out, "w"), separators=(",", ":"), ensure_ascii=False)


def art(photo, out):
    from PIL import Image, ImageEnhance, ImageFilter

    small = Image.open(photo).convert("RGBA").crop((0, 0, 403, 500)).resize((100, 124), Image.LANCZOS)
    alpha = small.getchannel("A").point(lambda v: 255 if v > 140 else 0)
    rgb = Image.new("RGB", small.size, (200, 180, 150))
    rgb.paste(small, mask=small.getchannel("A"))
    rgb = ImageEnhance.Contrast(ImageEnhance.Color(rgb).enhance(1.25)).enhance(1.15).filter(ImageFilter.SHARPEN)
    rgb = rgb.quantize(28, dither=0).convert("RGB")

    def solid(x, y):
        return 0 <= x < small.width and 0 <= y < small.height and alpha.getpixel((x, y)) > 0

    pixels = []
    for y in range(small.height):
        for x in range(small.width):
            if solid(x, y):
                pixels.append("#%02x%02x%02x" % rgb.getpixel((x, y)))
            elif any(solid(x + i, y + j) for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                pixels.append("#0c0c16")
            else:
                pixels.append(None)
    palette = sorted({p for p in pixels if p})
    rows = [[-1 if p is None else palette.index(p) for p in pixels[y * small.width:(y + 1) * small.width]]
            for y in range(small.height)]
    json.dump({"width": small.width, "height": small.height, "palette": palette, "rows": rows},
              open(out, "w"), separators=(",", ":"))


def logos(folder, chrome, out):
    sources = {f[:-4]: "data:image/svg+xml;base64," + base64.b64encode(open(os.path.join(folder, f), "rb").read()).decode()
               for f in sorted(os.listdir(folder)) if f.endswith(".svg")}
    page = """<pre id=o></pre><script>
const src=%s, out={};
Promise.all(Object.entries(src).map(([k,u])=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>{
const c=document.createElement('canvas');c.width=c.height=16;const x=c.getContext('2d');x.drawImage(i,0,0,16,16);
const d=x.getImageData(0,0,16,16).data,p=[];for(let n=0;n<256;n++){const a=d[n*4+3];
p.push(a<60?null:'#'+[0,1,2].map(j=>Math.round((d[n*4+j]*a+[238,240,248][j]*(255-a))/255).toString(16).padStart(2,'0')).join(''))}
out[k]=p;ok()};i.onerror=no;i.src=u}))).then(()=>o.textContent=JSON.stringify(out,Object.keys(out).sort()));
</script>""" % json.dumps(sources)
    with tempfile.NamedTemporaryFile("w", suffix=".html", delete=False) as handle:
        handle.write(page)
    dom = subprocess.run([chrome, "--no-sandbox", "--virtual-time-budget=10000", "--dump-dom", "file://" + handle.name],
                         capture_output=True, text=True, timeout=90).stdout
    os.unlink(handle.name)
    data = json.loads(re.search(r'<pre id="o">(.*?)</pre>', dom, re.S).group(1))
    assert set(data) == set(sources), "some logos did not render"
    json.dump(data, open(out, "w"), separators=(",", ":"))


{"glyphs": glyphs, "art": art, "logos": logos}[sys.argv[1]](*sys.argv[2:])
