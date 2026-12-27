from PIL import Image, ImageDraw, ImageFont, ImageFilter
import sys
A={'indirim':('İndirim Hesaplama','İndirimli fiyat, çoklu indirim ve sepet'),'vki':('Vücut Kitle İndeksi','VKİ, ideal kilo ve kilo takibi'),'kalori':('Kalori Hesaplama','Günlük kalori, makro ve su ihtiyacı'),
'ortalama':('Not Ortalaması','GANO, lise ortalaması, vize-final'),'hesapbol':('Hesap Bölüşme','Hesabı böl, bahşiş ekle, ödeşin'),'yakit':('Yakıt Hesaplama','Yol masrafı ve gerçek yakıt tüketimi'),
'mevduat':('Mevduat Faizi Hesaplama','Stopaj sonrası net getiri'),'gebelik':('Gebelik Haftası','Doğum tarihi ve haftalık gelişim'),'gunsayaci':('Gün Sayacı','Özel günlere geri sayım, tarih farkı'),
'karmarji':('Kâr Marjı Hesaplama','Marj, satış fiyatı ve pazaryeri kârı'),'mesai':('Fazla Mesai Hesaplama','İş Kanunu\'na göre mesai ücreti'),'beden':('Beden Numarası Çevirici','Ayakkabı, giyim ve yüzük ölçüleri'),
'kura':('Kura Çekme','Kura, takım, sayı, zar ve yazı-tura'),'alisveris':('Alışveriş Listesi','Reyonlara göre otomatik gruplanan liste'),'mutfak':('Mutfak Ölçü Çevirici','Su bardağı, kaşık ve gram dönüşümü'),
'elektrik':('Elektrik Tüketimi','Cihaz bazında tüketim ve fatura tahmini'),'tapu':('Tapu Harcı Hesaplama','Tapu harcı ve ev alım masrafları'),'kira':('Kira Artış Hesaplama','Yasal kira artışı ve yeni kira'),'bavul':('Seyahat Listesi','Yolculuğa göre hazır bavul listesi'),'su':('Su İçme Hatırlatıcı','Günlük hedef, hatırlatma ve takip'),'ilac':('İlaç Hatırlatıcı','İlaç saatleri ve doz takibi'),'odak':('Odak Zamanlayıcı','Pomodoro ile verimli çalışma'),'abonelik':('Abonelik Takip','Aylık giderler ve yenileme günleri'),'borc':('Borç Defteri','Alacak, verecek ve vade takibi'),'kronometre':('Kronometre ve Zamanlayıcı','Turlu kronometre, hazır süreler')}
B='/usr/share/fonts/opentype/inter/'
fT=ImageFont.truetype(B+'Inter-Bold.otf',50); fS=ImageFont.truetype(B+'Inter-Medium.otf',28)
for a in (sys.argv[1:] or A):
    t,s=A[a]; W,H=1024,500
    ph=Image.open(f'/home/claude/icons/real/{a}.png').convert('RGB').resize((560,560),Image.LANCZOS).crop((0,30,560,530))
    im=Image.new('RGBA',(W,H),(18,20,24,255))
    # fotoğrafın ortalama rengini sol zemine hafifçe kat
    avg=ph.resize((1,1)).getpixel((0,0)); bg=tuple(int(18*0.75+avg[i]*0.25) for i in range(3))
    im=Image.new('RGBA',(W,H),bg+(255,))
    m=Image.new('L',(560,500),255); md=ImageDraw.Draw(m)
    for x in range(160): md.line([(x,0),(x,500)],fill=int(255*x/160))
    im.paste(ph,(W-560,0),m); d=ImageDraw.Draw(im)
    words=t.split(); lines=[]; cur=''
    for w in words:
        if d.textlength((cur+' '+w).strip(),font=fT)>410: lines.append(cur); cur=w
        else: cur=(cur+' '+w).strip()
    lines.append(cur)
    y=250-len(lines)*35-22
    for ln in lines: d.text((60,y),ln,font=fT,fill='white'); y+=62
    d.text((62,y+10),s,font=fS,fill=(235,235,235))
    im.convert('RGB').save(f'{a}_feature.png')
print('ok')
