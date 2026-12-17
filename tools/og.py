from PIL import Image, ImageDraw, ImageFont
F='C:/Windows/Fonts/malgunbd.ttf'; R='C:/Windows/Fonts/malgun.ttf'; S=2; G='#0f6b66'; K='#1d2b2d'; O='#ffb454'
def base():
    im=Image.new('RGB',(1200*S,630*S),'#f4f6f3'); return im,ImageDraw.Draw(im)
def mk(out,lines,subs,kind):
    im,d=base()
    def T(x,y,t,s,f=F,c=K): d.text((x*S,y*S),t,font=ImageFont.truetype(f,s*S),fill=c)
    def rr(b,r,**k): d.rounded_rectangle([x*S for x in b],r*S,**k)
    y=150
    for t,c in lines: T(80,y,t,78,c=c); y+=98
    y+=34
    for t in subs: T(84,y,t,34,R,'#5b6b6d'); y+=50
    def form(x,y,w,h,k=1.0):
        rr((x,y,x+w,y+h),8*k,fill='#fff',outline='#b9cbc6',width=int(3*S*k))
        rr((x+w*.26,y+18*k,x+w*.74,y+34*k),5*k,fill=K)
        for i,(c,o) in enumerate([('#fdeab0','#d9a520'),('#fdeab0','#d9a520'),('#c3e6d2','#1b7a4a')]):
            yy=y+(62+i*46)*k; rr((x+18*k,yy+6*k,x+w*.27,yy+18*k),4*k,fill='#9fb0ad')
            if i<2: rr((x+w*.34,yy,x+w-18*k,yy+26*k),4*k,fill=c,outline=o,width=int(2*S*k))
            else:
                for j in range(2):
                    xx=x+w*.34+j*w*.3; rr((xx,yy,xx+24*k,yy+24*k),4*k,fill=c,outline=o,width=int(2*S*k)); rr((xx+32*k,yy+7*k,xx+w*.24,yy+18*k),4*k,fill='#9fb0ad')
                xx=x+w*.34; d.line([((xx+5*k)*S,(yy+12*k)*S),((xx+11*k)*S,(yy+19*k)*S),((xx+21*k)*S,(yy+4*k)*S)],fill=K,width=int(4*S*k))
        yy=y+206*k; rr((x+w*.34,yy,x+w-18*k,yy+62*k),5*k,fill='#f8dcd5',outline='#b5301f',width=int(2*S*k))
        import math; p=[((x+w*.39+t*(w*.48)/60)*S,(yy+31*k+math.sin(t/4.6)*15*k*(1-t/110))*S) for t in range(61)]; d.line(p,fill='#15357a',width=int(5*S*k),joint='curve')
    if kind=='pc':
        form(655,120,290,380,1.08)
        rr((930,190,1110,540),26,fill=K); rr((942,206,1098,524),14,fill='#fff'); form(952,222,136,170,.5); rr((954,470,1086,506),9,fill=G); 
        d.line([(880*S,545*S),(905*S,545*S)],fill='#f4f6f3',width=1)
    else:
        rr((760,60,1040,600),38,fill=K); rr((778,84,1022,576),22,fill='#fff'); form(798,104,204,300,.86); rr((798,500,1002,552),13,fill=G)
        t='쓰기 시작'; f=ImageFont.truetype(F,25*S); w=d.textlength(t,font=f); d.text((900*S-w/2,508*S),t,font=f,fill='#fff')
    im.resize((1200,630),Image.LANCZOS).save(out,optimize=True)
A='C:/Users/k5801/내앱/양식그대로/'
mk(A+'og.png',[('양식 그대로',K),('쓰고 서명받기',G)],['쓰던 한글 양식을 넣으면','링크 하나로 폰에서 서명까지'],'pc')
mk(A+'og-form.png',[('작성할 양식이',K),('도착했어요',G)],['눌러서 열고, 폰에서 바로','쓰고 서명해 주세요'],'ph')
