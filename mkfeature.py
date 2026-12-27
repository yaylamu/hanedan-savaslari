from PIL import Image, ImageDraw, ImageFont, ImageFilter
A=[('indirim','İndirim Hesaplama','İndirimli fiyat, çoklu indirim ve sepet','#e11d48','#9f1239'),('vki','Vücut Kitle İndeksi','VKİ, ideal kilo ve kilo takibi','#0891b2','#155e75'),
('kalori','Kalori Hesaplama','Günlük kalori, makro ve su ihtiyacı','#ea580c','#9a3412'),('ortalama','Not Ortalaması','GANO, lise ortalaması, vize-final','#4f46e5','#3730a3'),
('hesapbol','Hesap Bölüşme','Adisyonu böl, bahşiş ekle, ödeşin','#16a34a','#166534'),('yakit','Yakıt Hesaplama','Yol masrafı ve gerçek yakıt tüketimi','#dc2626','#991b1b'),
('mevduat','Mevduat Faizi Hesaplama','Stopaj sonrası net getiri','#0d9488','#115e59'),('gebelik','Gebelik Haftası','Doğum tarihi ve haftalık gelişim','#db2777','#9d174d'),
('gunsayaci','Gün Sayacı','Özel günlere geri sayım, tarih farkı','#7c3aed','#5b21b6'),('karmarji','Kâr Marjı Hesaplama','Marj, satış fiyatı ve pazaryeri kârı','#2563eb','#1e40af'),
('mesai','Fazla Mesai Hesaplama','İş Kanunu\'na göre mesai ücreti','#b45309','#78350f'),('beden','Beden Numarası Çevirici','Ayakkabı, giyim ve yüzük ölçüleri','#9333ea','#6b21a8'),
('kura','Kura Çekme','Kura, takım, sayı, zar ve yazı-tura','#d97706','#92400e')]
B='/usr/share/fonts/opentype/inter/'
fT=ImageFont.truetype(B+'Inter-ExtraBold.otf',62); fS=ImageFont.truetype(B+'Inter-Medium.otf',32)
def hexc(h): return tuple(int(h[i:i+2],16) for i in (1,3,5))
for a,t,s,c1,c2 in A:
    W,H=1024,500; im=Image.new('RGB',(W,H)); d=ImageDraw.Draw(im)
    a1,a2=hexc(c1),hexc(c2)
    for x in range(W):
        k=x/W; d.line([(x,0),(x,H)],fill=tuple(int(a1[i]*(1-k)+a2[i]*k) for i in range(3)))
    # yumuşak daireler
    ov=Image.new('RGBA',(W,H),(0,0,0,0)); od=ImageDraw.Draw(ov)
    od.ellipse((700,-120,1150,330),fill=(255,255,255,28)); od.ellipse((-150,300,250,700),fill=(255,255,255,20))
    im=Image.alpha_composite(im.convert('RGBA'),ov)
    ic=Image.open(f'/home/claude/apps/{a}/assets/icon-only.png').convert('RGB').resize((300,300),Image.LANCZOS)
    m=Image.new('L',(300,300),0); ImageDraw.Draw(m).rounded_rectangle((0,0,299,299),radius=66,fill=255)
    sh=Image.new('RGBA',(360,360),(0,0,0,0)); ImageDraw.Draw(sh).rounded_rectangle((30,40,330,340),radius=66,fill=(0,0,0,90)); sh=sh.filter(ImageFilter.GaussianBlur(16))
    im.alpha_composite(sh,(54,60)); im.paste(ic,(84,100),m)
    d=ImageDraw.Draw(im)
    # başlık satır kır
    words=t.split(); lines=[]; cur=''
    for w in words:
        if d.textlength((cur+' '+w).strip(),font=fT)>520: lines.append(cur); cur=w
        else: cur=(cur+' '+w).strip()
    lines.append(cur)
    y=250-len(lines)*38-26
    for ln in lines: d.text((440,y),ln,font=fT,fill='white'); y+=76
    d.text((442,y+8),s,font=fS,fill=(255,255,255,225))
    im.convert('RGB').save(f'{a}_feature.png')
print('ok')
