# pack.py cube_dir stop outdir [gamma] : crop the overlap, add lens glow that runs across faces, write small and full JPEGs
import sys,numpy as np,cv2
d,n,o=sys.argv[1:4];F=['px','nx','py','ny','pz','nz']
# GL face axes (x, y up, z): forward, right (sc), down (tc)
AX={'px':((1,0,0),(0,0,-1),(0,-1,0)),'nx':((-1,0,0),(0,0,1),(0,-1,0)),'py':((0,1,0),(1,0,0),(0,0,1)),'ny':((0,-1,0),(1,0,0),(0,0,-1)),'pz':((0,0,1),(1,0,0),(0,-1,0)),'nz':((0,0,-1),(-1,0,0),(0,-1,0))}
I={f:cv2.imread(f'{d}/{n}_{f}.png',-1)[:,:,:3].astype(np.float32)/65535 for f in F};S=I['px'].shape[0]
if len(sys.argv)>4:I={f:v**(1/float(sys.argv[4])) for f,v in I.items()}
H,W=512,1024;v,u=np.mgrid[0:H,0:W];az=(u+.5)/W*2*np.pi;el=(.5-(v+.5)/H)*np.pi;D=np.stack([np.cos(el)*np.sin(az),np.sin(el),np.cos(el)*np.cos(az)],-1)
E=np.zeros((H,W,3),np.float32)
for f in F:
    a,r,t=(np.array(q,float) for q in AX[f]);z=D@a;k=(z>0)&(np.abs(D@r)<=z*1.0001)&(np.abs(D@t)<=z*1.0001)
    g=cv2.resize(np.clip((I[f].max(2,keepdims=True)-.9)/.1,0,1)*I[f],(512,512),interpolation=cv2.INTER_AREA);sc=S/(S-64)
    x=((D@r)/np.maximum(z,1e-6)/sc+1)*256-.5;y=((D@t)/np.maximum(z,1e-6)/sc+1)*256-.5
    E[k]=cv2.remap(g,x.astype(np.float32),y.astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)[k]
P=np.concatenate([E]*3,1);G=sum(w*cv2.GaussianBlur(P,(0,0),s) for w,s in((.10,2.5),(.07,9),(.04,28)))[:,W-2:2*W+2]
for f in F:
    a,r,t=(np.array(q,float) for q in AX[f]);m=32;q=I[f][m:S-m,m:S-m];N=q.shape[0];c=(np.arange(N)+.5)/N*2-1
    x,y=np.meshgrid(c,c);V=a+x[...,None]*r+y[...,None]*t;V/=np.linalg.norm(V,axis=2,keepdims=True)
    uu=(np.arctan2(V[...,0],V[...,2])%(2*np.pi))/(2*np.pi)*W-.5+2;vv=(.5-np.arcsin(np.clip(V[...,1],-1,1))/np.pi)*H-.5
    b=cv2.remap(G.astype(np.float32),uu.astype(np.float32),vv.astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    q=1-(1-q)*(1-np.clip(b,0,1));q=q+(q-cv2.GaussianBlur(q,(0,0),1.0))*.25
    q=np.clip(q*255+np.random.default_rng(1).normal(0,.6,q.shape),0,255).astype(np.uint8)       # dither hides banding on smooth walls
    cv2.imwrite(f'{o}/{n}_{f}_l.jpg',q,[1,87,2,1,3,1]);cv2.imwrite(f'{o}/{n}_{f}_s.jpg',cv2.resize(q,(512,512),interpolation=cv2.INTER_AREA),[1,80])
