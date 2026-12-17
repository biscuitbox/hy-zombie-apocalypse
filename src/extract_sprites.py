from PIL import Image, ImageFilter
import numpy as np, sys, json
from collections import deque
W='/tmp/claude-0/s/687556746998/scratchpad/work/'
OUT='/tmp/claude-0/s/687556746998/scratchpad/sprites/'
BOX={
 '9':{'guard':(93,271,628,975),'gate_teacher':(500,200,975,975),'prefect':(1050,250,1475,975),'late_student':(1400,314,1916,975)},
 '10':{'pe_teacher':(95,225,585,965),'soccer_player':(548,280,985,965),'disc_player':(1015,260,1620,965),'track_runner':(1460,310,1932,965)},
 '8':{
      'kinball_brute':(812,405,1072,945),'bball_player':(995,484,1218,970),'sakura_student':(1188,480,1462,965),
      'stairs_lurker':(1340,630,1568,958),'librarian':(1560,494,1795,950),'bookworm':(1748,504,1944,968)},
}
def neighbors_shift(m):
    o=np.zeros_like(m)
    o[1:]|=m[:-1]; o[:-1]|=m[1:]; o[:,1:]|=m[:,:-1]; o[:,:-1]|=m[:,1:]
    return o
def flood(cand,seed=None):
    bg=np.zeros_like(cand) if seed is None else seed.copy()
    bg[0,:]=cand[0,:]; bg[-1,:]=cand[-1,:]; bg[:,0]=cand[:,0]; bg[:,-1]=cand[:,-1]
    while True:
        nb=neighbors_shift(bg)&cand&~bg
        if not nb.any(): break
        bg|=nb
    return bg
def label(fg):
    h,w=fg.shape; lab=np.zeros((h,w),np.int32); n=0; sizes=[0]
    ys,xs=np.nonzero(fg)
    for y0,x0 in zip(ys,xs):
        if lab[y0,x0]: continue
        n+=1; q=deque([(y0,x0)]); lab[y0,x0]=n; c=0
        while q:
            y,x=q.popleft(); c+=1
            for dy,dx in ((1,0),(-1,0),(0,1),(0,-1),(1,1),(-1,-1),(1,-1),(-1,1)):
                yy,xx=y+dy,x+dx
                if 0<=yy<h and 0<=xx<w and fg[yy,xx] and not lab[yy,xx]:
                    lab[yy,xx]=n; q.append((yy,xx))
        sizes.append(c)
    return lab,sizes
KB=[(1068,400),(1066,560),(1048,600),(1040,640),(1034,700),(1030,760),(1028,830),(1036,878),(1003,905),(1000,975)]
SL=[(1460,470),(1460,625),(1372,640),(1368,760),(1365,800),(1365,970)]
LB=[(1752,480),(1752,690),(1772,700),(1788,730),(1791,970)]
CUT={'kinball_brute':(KB,'left'),'bball_player':(KB,'right'),'sakura_student':(SL,'left'),'stairs_lurker':(SL,'right'),'librarian':(LB,'left'),'bookworm':(LB,'right')}
def cutmask(shape,x0,y0,poly,keep):
    h,w=shape; ys=np.arange(h)+y0
    py=np.array([p[1] for p in poly],float); px=np.array([p[0] for p in poly],float)
    bx=np.interp(ys,py,px)-x0
    xs=np.arange(w)[None,:]
    return (xs<bx[:,None]) if keep=='left' else (xs>=bx[:,None])
HOLE=3500
POLY={'stairs_lurker':[(1400,636),(1480,618),(1572,688),(1578,902),(1500,916),(1482,958),(1428,958),(1424,902),(1394,896),(1366,884),(1368,818),(1392,758),(1394,700)]}
meta={}
which=sys.argv[1:] or list(BOX)
for sheet in which:
    a=np.asarray(Image.open(W+sheet+'.webp').convert('RGB')).astype(int)
    for name,(x0,y0,x1,y1) in BOX[sheet].items():
        reg=a[y0:y1,x0:x1]
        mx=reg.max(2); mn=reg.min(2); sat=mx-mn
        cand=(sat<36)&(mn>168)
        keepside=cutmask(cand.shape,x0,y0,*CUT[name]) if name in CUT else np.ones_like(cand)
        if name in POLY:
            from PIL import ImageDraw
            pm=Image.new('L',(cand.shape[1],cand.shape[0]),0)
            ImageDraw.Draw(pm).polygon([(x-x0,y-y0) for x,y in POLY[name]],fill=255)
            keepside&=np.asarray(pm)>0
        bg=flood(cand|~keepside,~keepside)
        # enclosed cream holes
        cream=(np.abs(reg[...,0]-248)<8)&(np.abs(reg[...,1]-245)<8)&(np.abs(reg[...,2]-233)<9)&~bg
        if cream.any():
            lab,sz=label(cream)
            for i,s in enumerate(sz):
                if i and s>HOLE: bg|=(lab==i)
        fg=~bg
        lab,sz=label(fg)
        main=int(np.argmax(sz[1:]))+1
        keep=(lab==main)
        h,w=fg.shape
        for i,s in enumerate(sz):
            if i==0 or i==main or s<120: continue
            m=lab==i; yy,xx=np.nonzero(m)
            touches=yy.min()==0 or xx.min()==0 or yy.max()==h-1 or xx.max()==w-1
            if not touches: keep|=m
        alpha=keep.astype(np.float32)
        edge=keep&neighbors_shift(~keep)
        # unblend edge pixels against cream
        B=np.array([248,245,233],np.float32)
        ea=np.clip(((B-reg.astype(np.float32))/B).max(2)*2.2,0.25,1.0)
        alpha[edge]=ea[edge]
        ys,xs=np.nonzero(keep)
        bx0,bx1,by0,by1=xs.min(),xs.max()+1,ys.min(),ys.max()+1
        rgba=np.dstack([reg.astype(np.uint8),(alpha*255).astype(np.uint8)])[by0:by1,bx0:bx1]
        im=Image.fromarray(rgba,'RGBA')
        im.save(OUT+name+'.png')
        meta[name]=im.size
        print(sheet,name,im.size,flush=True)
json.dump(meta,open(OUT+'meta_%s.json'%'_'.join(which),'w'))
