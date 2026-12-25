from PIL import Image, ImageDraw, ImageFont, ImageFilter
import sys
src, out, l1, l2 = sys.argv[1:5]
im = Image.open(src).convert('RGB')
w,h = im.size; tw = int(h*1024/500)
x0 = min(w-tw, int(w*0.04)); im = im.crop((x0,0,x0+tw,h)).resize((1024,500), Image.LANCZOS)
# sol tarafa yumuşak gökyüzü geçişi
sky = im.getpixel((30, 40))
ov = Image.new('RGBA', im.size, (0,0,0,0)); od = ImageDraw.Draw(ov)
for x in range(0, 600):
    a = int(255 * max(0, min(1, (600 - x) / 160)) * 0.92)
    od.line([(x,0),(x,500)], fill=sky + (a,))
im = Image.alpha_composite(im.convert('RGBA'), ov).convert('RGB')
d = ImageDraw.Draw(im)
F = '/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf'
def outlined(text, y, size, fill, stroke):
    while True:
        f = ImageFont.truetype(F, size)
        if d.textlength(text, font=f) <= 400 or size < 40: break
        size -= 4
    tw_ = d.textlength(text, font=f); x = 230 - tw_/2
    sh = Image.new('RGBA', im.size, (0,0,0,0)); sd = ImageDraw.Draw(sh)
    sd.text((x+4,y+7), text, font=f, fill=(0,0,0,90), stroke_width=10, stroke_fill=(0,0,0,90))
    b = sh.filter(ImageFilter.GaussianBlur(4)); im.paste(b, (0,0), b)
    d.text((x,y), text, font=f, fill=fill, stroke_width=9, stroke_fill=stroke)
outlined(l1, 120, 84, (255,255,255), (74,42,122))
outlined(l2, 225, 92, (255,179,0), (74,42,122))
im.save(out, quality=92)
