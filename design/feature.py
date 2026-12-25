from PIL import Image, ImageDraw, ImageFont, ImageFilter
import sys
src, out, l1, l2 = sys.argv[1:5]
im = Image.open(src).convert('RGB')
w,h = im.size; tw = int(h*1024/500)
x0 = min(w-tw, int(w*0.04)); im = im.crop((x0,0,x0+tw,h)).resize((1024,500), Image.LANCZOS)
d = ImageDraw.Draw(im)
F = '/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf'
def outlined(text, y, size, fill, stroke):
    f = ImageFont.truetype(F, size)
    tw_ = d.textlength(text, font=f); x = 230 - tw_/2
    sh = Image.new('RGBA', im.size, (0,0,0,0)); sd = ImageDraw.Draw(sh)
    sd.text((x+4,y+7), text, font=f, fill=(0,0,0,90), stroke_width=10, stroke_fill=(0,0,0,90))
    im.paste(sh.filter(ImageFilter.GaussianBlur(4)), (0,0), sh.filter(ImageFilter.GaussianBlur(4)))
    d.text((x,y), text, font=f, fill=fill, stroke_width=9, stroke_fill=stroke)
outlined(l1, 120, 84, (255,255,255), (198,106,0))
outlined(l2, 225, 92, (255,225,40), (198,106,0))
im.save(out, quality=92)
