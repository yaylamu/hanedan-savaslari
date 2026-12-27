from PIL import Image, ImageFilter, ImageDraw
import numpy as np, sys
cols={'indirim':'#e11d48','vki':'#0891b2','kalori':'#ea580c','ortalama':'#4f46e5','hesapbol':'#16a34a','yakit':'#dc2626','mevduat':'#0d9488','gebelik':'#db2777','gunsayaci':'#7c3aed','karmarji':'#2563eb','mesai':'#b45309','beden':'#9333ea','kura':'#d97706'}
for a,c in cols.items():
    im=Image.open(f'{a}.png').convert('RGB'); W=im.size[0]
    arr=np.asarray(im).astype(int)
    corner=arr[:20,:20].mean()
    if corner>225:  # beyaz çerçeveli: içteki yuvarlak kareyi kırp
        nonw=(arr.min(axis=2)<225)
        ys,xs=np.where(nonw); x0,x1,y0,y1=xs.min(),xs.max(),ys.min(),ys.max()
        s=min(x1-x0,y1-y0); cx,cy=(x0+x1)//2,(y0+y1)//2; s=int(s*0.86)
        im=im.crop((cx-s//2,cy-s//2,cx+s//2,cy+s//2))
    if a in ('ortalama','yakit','beden'):
        w=im.size[0]; k=int(w*{'ortalama':0.045,'yakit':0.12,'beden':0.065}[a]); im=im.crop((k,k,w-k,w-k))
    im=im.resize((1024,1024),Image.LANCZOS)
    D=f'/home/claude/apps/{a}/assets/'
    im.save(D+'icon-only.png')
    bg=im.resize((1536,1536)).filter(ImageFilter.GaussianBlur(60)).crop((256,256,1280,1280))
    bg.paste(im.resize((740,740),Image.LANCZOS),(142,142))
    bg.save(D+'icon-background.png')
    Image.new('RGBA',(1024,1024),(0,0,0,0)).save(D+'icon-foreground.png')
    for name in ['splash','splash-dark']:
        sp=Image.new('RGB',(2732,2732),c if name=='splash' else '#111318')
        ic=im.resize((620,620),Image.LANCZOS); m=Image.new('L',(620,620),0); ImageDraw.Draw(m).rounded_rectangle((0,0,619,619),radius=130,fill=255)
        sp.paste(ic,(1056,1056),m); sp.save(D+name+'.png')
    im.resize((512,512),Image.LANCZOS).save(f'/home/claude/icons/{a}_512.png')
    print(a,'cropped' if corner>225 else 'ok')
