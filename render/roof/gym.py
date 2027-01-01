# gym.py: executed inside garden.py
blk=mat('y_black',(.018,.018,.02),.35,.3,Coat_Weight=.3);rub=mat('y_rubber',(.02,.02,.021),.85);bump(rub,500,.5,.001);skin=mat('y_leather',(.16,.085,.04),.42);bump(skin,220,.35,.001);scr=mat('y_screen',(.01,.01,.012),.1,Emission_Color=(.35,.6,1,1),Emission_Strength=1.2);mirror=mat('y_mirror',(.9,.9,.9),.02,1)
def spun(A,pr,m,c,ax='x',k=40):                            # lathe lying on its side
    B=Acc();lathe(B,pr,m,k);V=B.V[0];V=V[:,[2,1,0]]*[1,1,-1] if ax=='x' else V[:,[0,2,1]]*[1,1,-1];A.add(V+c,B.F[0],B.UV[0],B.C[0],m)
def plate(A,c,r,ax='x',t=.045):spun(A,[(0,-t/2),(r*.3,-t/2),(r*.34,-t/3),(r*.8,-t/3),(r*.86,-t/2),(r,-t/2+.006),(r,t/2-.006),(r*.86,t/2),(r*.8,t/3),(r*.34,t/3),(r*.3,t/2),(0,t/2)],blk,c,ax,48);spun(A,[(r*.12,-t/2-.002),(r*.24,-t/2-.002),(r*.24,t/2+.002),(r*.12,t/2+.002)],brass,c,ax)
A=Acc();boxes(A,[[0,0,.1]],[.4,.92,.055],blk,bev=.02);boxes(A,[[0,-.08,.158]],[.27,.78,.008],rub);boxes(A,[[s*.335,-.08,.165] for s in(-1,1)],[.05,.8,.01],steelM,bev=.005);cushion(A,(0,.78,.19),.78,.36,.18,blk,crease=0)
for s in(-1,1):A.tube([[s*.36,.74,.14],[s*.37,.66,.7],[s*.37,.55,1.16],[s*.35,.5,1.24]],[.034,.03,.028,.028],blk,12);A.tube([[s*.35,.52,1.02],[s*.35,.25,1.0],[s*.35,.1,.97]],.02,rub,10)
boxes(A,[[0,.53,1.27]],[.38,.05,.035],blk,bev=.015);V0=len(A.V);boxes(A,[[0,0,0]],[.3,.02,.19],blk,bev=.012);A.V[V0]=rot(A.V[V0],-.3)+[0,.57,1.5];V0=len(A.V);boxes(A,[[0,0,0]],[.275,.003,.165],scr,bev=.002);A.V[V0]=rot(A.V[V0],-.3)+[0,.547,1.493];A.tube([[-.36,.5,1.14],[.36,.5,1.14]],.018,brass,10);TREAD=A.done('y_tread')
A=Acc()
for y,w in((-.5,.27),(.5,.25)):A.tube([[-w,y,.04],[w,y,.04]],.03,blk,12)
A.tube([[0,-.5,.05],[0,-.1,.3],[0,.32,.42],[0,.5,.05]],.034,blk,12);A.tube([[0,.05,.34],[0,-.2,.72],[0,-.24,.88]],.028,blk,12);A.tube([[0,.3,.4],[0,.42,.82],[0,.4,1.02]],.028,blk,12);spun(A,[(0,-.02),(.05,-.03),(.2,-.012),(.235,-.016),(.24,-.01),(.24,.01),(.235,.016),(.2,.012),(.05,.03),(0,.02)],brass,(0,.42,.32),'x',56);spun(A,[(0,-.03),(.1,-.03),(.1,.03),(0,.03)],blk,(.05,.02,.32))
cushion(A,(0,-.26,.92),.2,.28,.07,skin,crease=0);A.tube([[-.22,.62,1.1],[-.22,.45,1.06],[0,.4,1.04],[.22,.45,1.06],[.22,.62,1.1]],.016,rub,10)
for s in(-1,1):A.tube([[s*.07,.02,.32],[s*.1,.02+s*.13,.32-s*.1]],.013,steelM,8);boxes(A,[[s*.15,.02+s*.13,.32-s*.1]],[.05,.045,.012],blk)
boxes(A,[[0,.5,1.16]],[.11,.008,.07],scr);BIKE=A.done('y_bike')
A=Acc();P=[[sx*.6,sy*.6,1.2] for sx in(-1,1) for sy in(-1,1)];boxes(A,P,[.038,.038,1.2],blk);boxes(A,[[0,sy*.6,2.37] for sy in(-1,1)],[.64,.035,.035],blk);boxes(A,[[sx*.6,0,z] for sx in(-1,1) for z in(.05,2.37)],[.035,.6,.035],blk);boxes(A,[[sx*.6,-.655,1.02] for sx in(-1,1)],[.04,.035,.06],brass)
A.tube([[-1.1,-.68,1.1],[1.1,-.68,1.1]],.0145,steelM,12)
for s in(-1,1):
    for k,r in enumerate((.225,.225,.18)):plate(A,(s*(.76+k*.055),-.68,1.1),r)
    for z in(.7,1.3,1.8):plate(A,(s*.67,.6,z),.2);
    A.tube([[s*.6,.6,.7],[s*.74,.6,.7]],.02,steelM,8)
cushion(A,(0,-.35,.45),.3,1.15,.1,skin,crease=0);boxes(A,[[0,-.35,.36]],[.04,.5,.03],blk);boxes(A,[[0,y,.17] for y in(-.8,.1)],[.04,.04,.17],blk);boxes(A,[[0,y,.02] for y in(-.8,.1)],[.28,.04,.02],blk);RACK=A.done('y_rack')
A=Acc();W=1.25
for s in(-1,1):boxes(A,[[s*W,0,.55]],[.03,.28,.55],blk)
for j,(y,z) in enumerate(((-.16,.28),(0,.62),(.16,.96))):
    boxes(A,[[0,y-.09,z],[0,y+.09,z+.03]],[W,.02,.025],blk)
    for k in range(9):x=-W+.17+k*.277;r=.085-.012*j-.002*k;[spun(A,[(0,-.035),(r,-.035),(r+.004,-.03),(r+.004,.03),(r,.035),(0,.035)],rub,(x,y+d,z+.1),'y',28) for d in(-.1,.1)];A.tube([[x,y-.14,z+.1],[x,y+.14,z+.1]],.016,steelM,10);[spun(A,[(0,-.037),(r*.5,-.037),(r*.5,.037),(0,.037)],brass,(x,y+d,z+.1),'y',20) for d in(-.1,.1)]
DB=A.done('y_dumb')
A=Acc();boxes(A,[[0,0,2.3]],[1.7,.05,.05],blk)
for s in(-1,1):
    boxes(A,[[s*1.7,0,1.15]],[.05,.05,1.15],blk);boxes(A,[[s*1.7,0,.03]],[.1,.45,.03],blk);boxes(A,[[s*1.88,0,.12+k*.055] for k in range(16)],[.1,.06,.025],rub);boxes(A,[[s*1.88,0,1.15]],[.13,.09,1.1],blk) if 0 else None;A.tube([[s*1.88,0,.95],[s*1.88,0,2.28]],.006,steelM,6);A.tube([[s*1.62,0,2.1],[s*1.56,0,1.5]],.004,rub,6);A.tube([[s*1.5,-.06,1.44],[s*1.5,.06,1.44]],.015,brass,10);boxes(A,[[s*1.64,0,2.1]],[.05,.06,.06],brass)
CAB=A.done('y_cable')
A=Acc();lathe(A,[(0,-.3)]+[(.3*math.sin(t),-.3*math.cos(t)) for t in np.linspace(.1,3.04,24)]+[(0,.3)],mat('y_ball',(.45,.4,.32),.5),40,(0,0,.3));BALL=A.done('y_ball')
A=Acc();boxes(A,[[0,0,.006]],[.33,.92,.006],fab2,bev=.002);YM=A.done('y_mat');A=Acc();boxes(A,[[0,0,.006]],[.33,.92,.006],fab3,bev=.002);YM2=A.done('y_mat2')
# layout: cardio faces the view to the north, weights along the south glass, studio next door
for k in range(6):put(TREAD,8.2+k*1.15,29.7,.01)
for k in range(5):put(BIKE,15.6+k*.8,29.8,.01)
for k in range(3):put(RACK,9+k*2.7,25.7,.01)
put(CAB,18.2,25.6,.01);put(DB,7.05,27.8,.01,-np.pi/2)
for x,y,sp in((6.95,30.8,'strel'),(20.7,27.6,'strel'),(7,24.5,'strel'),(21.3,24.5,'palm')):put(POT,x,y);put(SL,x,y,.52,0,.98);plant(sp,x,y,.52,.8 if sp=='strel' else .62)
terrace(SB(-5.2,31.6,8.9,39.7).intersection(DECK.buffer(-.1)),.12)
for i in range(6):
    for j in range(2):put((YM,YM2)[(i+j)%2],-3.4+i*1.75,33.6+j*2.6,.032)
for k in range(5):put(BALL,-4.6+k*.72,31.95+.1*(k%2),.03)
for x in(8.2,-4.7):put(POT,x,37.4 if x<0 else 32.3);put(SL,x,37.4 if x<0 else 32.3,.52,0,.98);plant('strel',x,37.4 if x<0 else 32.3,.52,.85)
A=Acc();boxes(A,[[x+OX,y+OY,F0+3.2] for x,y in((8.5,25.7),(13.9,25.7),(18.4,25.7),(8.5,29.6),(13.9,29.6),(18.4,29.6))],[2.,.03,.012],led);boxes(A,[[1.8+OX,y+OY,F0+3.2] for y in(33.4,36.)],[5.8,.03,.012],led);boxes(A,[[x+OX,-21.5+OY,F0+3.2] for x in(5.6,8.2)],[.03,7.6,.012],led);boxes(A,[[-11.5+OX,y+OY,F0+3.2] for y in(31.2,34.3)],[5,.03,.012],led);rl=mat('y_light',(1,.9,.78),.5,Emission_Color=(1,.8,.58,1),Emission_Strength=26);[boxes(A,[[x+OX,y+OY,F0+3.14]],[.75,.16,.012],rl) for x in(9.5,13.5,17.5) for y in(26.6,28.8)];[boxes(A,[[x+OX,34.8+OY,F0+3.14]],[.6,.16,.012],rl) for x in(-3,1.8,6.2)];[boxes(A,[[6.9+OX,y+OY,F0+3.14]],[.14,.6,.012],rl) for y in(-26,-21.5,-17)];[boxes(A,[[x+OX,32.8+OY,F0+3.14]],[.6,.14,.012],rl) for x in(-15,-11.5,-8)];o=bpy.data.objects.new('roomlight',A.done('roomlight'));col.objects.link(o)
