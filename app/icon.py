from PIL import Image, ImageDraw, ImageFilter; import numpy as np, subprocess, os
import os; R=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),''); im=Image.open(R+'.work/shots/icon1.jpg').convert('RGB'); im=im.crop((22,30,1002,1010)).resize((824*2,824*2),Image.LANCZOS)
n=824*2; y,x=np.mgrid[0:n,0:n]; u=np.abs((x+.5)/n*2-1); v=np.abs((y+.5)/n*2-1); k=5.0; d=(u**k+v**k)**(1/k); a=np.clip((1-d)*n/2+.5,0,1); m=Image.fromarray((a*255).astype('uint8'))
px=np.asarray(im).astype(float); e=np.clip((1-d)*n/2/14,0,1); hl=(1-e)*np.clip(1-(y/n)*1.6,0,1)*.55; px=px+(255-px)*hl[...,None]; im=Image.fromarray(px.clip(0,255).astype('uint8'))
big=Image.new('RGBA',(2048,2048),(0,0,0,0)); sh=Image.new('RGBA',(2048,2048),(0,0,0,0)); sm=Image.new('L',(2048,2048),0); sm.paste(m,(200,220)); sh.putalpha(sm.filter(ImageFilter.GaussianBlur(26)).point(lambda q:int(q*.42))); big=Image.alpha_composite(big,sh); t=im.convert('RGBA'); t.putalpha(m); layer=Image.new('RGBA',(2048,2048),(0,0,0,0)); layer.paste(t,(200,200)); big=Image.alpha_composite(big,layer)
os.makedirs(R+'app/icon.iconset',exist_ok=True)
for s in (16,32,128,256,512):
    for q in (1,2): big.resize((s*q,s*q),Image.LANCZOS).save(R+f'app/icon.iconset/icon_{s}x{s}'+('@2x' if q==2 else '')+'.png')
big.resize((1024,1024),Image.LANCZOS).save(R+'.work/shots/icon.png'); prev=Image.new('RGB',(1500,1024),(210,214,218)); a=big.resize((1024,1024),Image.LANCZOS); prev.paste(a,(0,0),a)
for i,s in enumerate((256,128,64,32)): b=big.resize((s,s),Image.LANCZOS); prev.paste(b,(1080,40+[0,280,430,520][i]),b)
prev.save(R+'.work/shots/icon_prev.jpg')
