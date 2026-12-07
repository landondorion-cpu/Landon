// ISLAND DAY 1: 61 s vertical (1080x1920) 3D stickman explainer.
// One world: a tiny island, one palm, a backpack. Every shot is a camera on that world.
import * as T from 'three';
import {clamp,lerp,ease,seg,kf,rng,mat,mesh,Person,ANK,LOOK} from './lib3d.js';

const W=1080,H=1920,FPS=30,DUR=61.0;
// shot cut frames (30 fps)
const CUTS=[0,100,168,312,435,564,732,822,927,1002,1203,1404,1515,1614,1713,1830];
const C={sky:'#F5EBD5',sand:'#EBD7AE',sandD:'#D2B888',ink:'#16141A',tq:'#1FC2B4',tqL:'#8FE6DC',white:'#FFFFFF',brown:'#6E5032',trunk:'#B08A57',bag:'#C9A169',bagD:'#A9844F',cream:'#F3EEDC',murky:'#6F8A3A',red:'#E5392C',tongue:'#E98C84',sunset:'#F2A04E'};
LOOK.rimC.value.set('#FFFFFF');LOOK.shade.value.set('#D8C6A2');LOOK.rimK.value=.5;

const R=new T.WebGLRenderer({canvas:document.getElementById('c'),antialias:true,preserveDrawingBuffer:true});
R.setSize(W,H,false);R.setPixelRatio(1);R.toneMapping=T.NoToneMapping;R.outputColorSpace=T.LinearSRGBColorSpace;R.setScissorTest(false);
const sc=new T.Scene(),cam=new T.PerspectiveCamera(45,W/H,.05,400);
const out=document.getElementById('o'),X=out.getContext('2d');
const basic=(c,o={})=>new T.MeshBasicMaterial(Object.assign({color:c},o));
const INK=basic(C.ink),INKB=basic(C.ink,{side:T.BackSide});
// inverted-hull outline: the flat-cartoon black edge
function outline(m,k=1.08){const o=new T.Mesh(m.geometry,INKB);o.scale.setScalar(k);m.add(o);return m}

// ---------- the world ----------
const skyCol=new T.Color(C.sky);sc.background=skyCol;
const ocean=mesh(new T.PlaneGeometry(400,400),basic(C.tq));ocean.rotation.x=-Math.PI/2;ocean.position.y=-.08;sc.add(ocean);
// wave dashes on the water
const dashes=[];{const r=rng(3);for(let i=0;i<46;i++){const a=r()*Math.PI*2,d=4.3+r()*9,m=mesh(new T.PlaneGeometry(.5+r()*.7,.05),basic(C.tqL));m.rotation.x=-Math.PI/2;m.rotation.z=r()*.3;m.position.set(Math.cos(a)*d,-.07,Math.sin(a)*d);m.userData={ph:r()*6};sc.add(m);dashes.push(m)}}
const foam=mesh(new T.RingGeometry(3.12,3.42,96),basic(C.white));foam.rotation.x=-Math.PI/2;foam.position.y=-.065;sc.add(foam);
const island=mesh(new T.CylinderGeometry(3.2,3.6,.4,96),mat(C.sand,{form:.5}));island.position.y=-.2;sc.add(island);
const wetSand=mesh(new T.RingGeometry(2.75,3.2,96),basic('#DCC395'));wetSand.rotation.x=-Math.PI/2;wetSand.position.y=.002;sc.add(wetSand);
for(const [x,z,s] of [[1.6,-1.2,.22],[1.85,-1.0,.13],[-2.1,1.0,.16]]){const r=mesh(new T.SphereGeometry(s,16,10),mat('#CDB58A'));r.scale.y=.45;r.position.set(x,0,z);sc.add(r)}
// palm
const PALM=[-1.5,-1.1],palm=new T.Group();sc.add(palm);
for(let i=0;i<8;i++){const k=i/8,x=PALM[0]+.42*k*k,y=i*.33+.17,s=mesh(new T.CylinderGeometry(.115-.025*k,.13-.025*k,.34,18),mat(C.trunk));s.position.set(x,y,PALM[1]);s.rotation.z=-.35*k;palm.add(outline(s,1.07))}
const CROWN=[PALM[0]+.45,2.72,PALM[1]];
const fronds=[];for(let i=0;i<7;i++){const g=new T.Group();g.position.set(...CROWN);g.rotation.y=i/7*Math.PI*2+.3;const f=mesh(new T.SphereGeometry(1,20,10),mat(C.ink,{form:.35}));f.scale.set(.75,.045,.17);f.position.x=.68;g.add(f);palm.add(g);fronds.push(g)}
const cocoGeo=new T.SphereGeometry(.13,22,16),cocoMat=mat(C.brown);
function coconut(){const c=mesh(cocoGeo,cocoMat);outline(c,1.09);for(const [a,b] of [[-.035,.03],[.035,.03],[0,-.03]]){const e=mesh(new T.CircleGeometry(.018,12),INK);e.position.set(a,b,.131);c.add(e)}sc.add(c);return c}
const treeCocos=[coconut(),coconut(),coconut()];
treeCocos[0].position.set(CROWN[0]+.1,CROWN[1]-.16,CROWN[2]+.12);treeCocos[1].position.set(CROWN[0]-.14,CROWN[1]-.15,CROWN[2]+.05);treeCocos[2].position.set(CROWN[0]+.02,CROWN[1]-.17,CROWN[2]-.14);
const coco=coconut(); // the hero's coconut, taken from the tree after the plan
// soft contact shadows
const blobT=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,4,64,64,64);g.addColorStop(0,'rgba(120,90,50,.45)');g.addColorStop(1,'rgba(120,90,50,0)');x.fillStyle=g;x.fillRect(0,0,128,128);const t=new T.CanvasTexture(c);t.colorSpace=T.NoColorSpace;return t})();
function blob(w,d){const m=mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:blobT,transparent:true,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.y=.008;sc.add(m);return m}
const heroShadow=blob(1.2,1.0);

// ---------- props ----------
function makeBag(){const g=new T.Group(),b=mesh(new T.BoxGeometry(.44,.5,.26),mat(C.bag));b.position.y=.25;g.add(outline(b,1.04));
 const p=mesh(new T.BoxGeometry(.3,.17,.05),mat(C.bagD));p.position.set(0,.15,.15);g.add(outline(p,1.06));
 const z=mesh(new T.BoxGeometry(.42,.012,.012),INK);z.position.set(0,.5,.13);g.add(z);
 const lidP=new T.Group();lidP.position.set(0,.5,-.13);g.add(lidP);const lid=mesh(new T.BoxGeometry(.44,.05,.26),mat(C.bagD));lid.position.set(0,.025,.13);lidP.add(outline(lid,1.04));
 const items=new T.Group();g.add(items);
 const ph=mesh(new T.BoxGeometry(.09,.17,.015),INK);ph.position.set(-.12,.3,0);ph.rotation.z=.12;items.add(ph);
 const bar=mesh(new T.BoxGeometry(.05,.17,.03),mat('#E2C47F'));bar.position.set(0,.3,.02);bar.rotation.z=-.05;items.add(outline(bar,1.08));
 const bt=makeBottle();bt.g.position.set(.12,.2,0);items.add(bt.g);bt.fill(0);
 sc.add(g);return {g,lidP,items,ph,bar,bt}}
function makeBottle(){const g=new T.Group();
 const shell=mesh(new T.CylinderGeometry(.06,.06,.24,24,1,true),basic(C.tq,{transparent:true,opacity:.42,depthWrite:false,side:T.DoubleSide}));shell.position.y=.12;shell.renderOrder=5;g.add(shell);
 const edge=mesh(new T.CylinderGeometry(.064,.064,.24,24,1,true),INKB);edge.position.y=.12;g.add(edge);
 const base=mesh(new T.CircleGeometry(.06,24),basic(C.tq));base.rotation.x=-Math.PI/2;base.position.y=.002;g.add(base);
 const neck=mesh(new T.CylinderGeometry(.026,.06,.06,24),basic(C.tq));neck.position.y=.27;g.add(outline(neck,1.1));
 const cap=mesh(new T.CylinderGeometry(.029,.029,.035,18),INK);cap.position.y=.315;g.add(cap);
 const liqM=basic(C.cream),liq=mesh(new T.CylinderGeometry(.054,.054,1,24),liqM);g.add(liq);
 const bub=[];{const r=rng(11);for(let i=0;i<7;i++){const b=mesh(new T.SphereGeometry(.009,8,6),basic('#F7F3E2'));b.userData={x:(r()-.5)*.07,z:(r()-.5)*.07,ph:r()};g.add(b);bub.push(b)}}
 g.add(new T.Object3D());sc.add(g);
 return {g,liqM,cap,fill(f){liq.visible=f>.01;liq.scale.y=Math.max(.001,.23*f);liq.position.y=.005+.115*f},colour(c){liqM.color.set(c)},bubbles(t,on,f){for(const b of bub){const u=(t*.6+b.userData.ph)%1;b.visible=on>.05;b.position.set(b.userData.x,.01+u*.22*f,b.userData.z);b.scale.setScalar(on)}}}}
const bag=makeBag();
const bottle=makeBottle();
const phone=new T.Group();{const b=mesh(new T.BoxGeometry(.1,.19,.016),INK);phone.add(b);sc.add(phone)}
const scrC=document.createElement('canvas');scrC.width=200;scrC.height=380;const scrX=scrC.getContext('2d'),scrT=new T.CanvasTexture(scrC);scrT.colorSpace=T.NoColorSpace;
const screen=mesh(new T.PlaneGeometry(.088,.168),new T.MeshBasicMaterial({map:scrT}));screen.position.z=.0085;phone.add(screen);
function drawScreen(t){const x=scrX;x.fillStyle='#24222B';x.fillRect(0,0,200,380);const on=(Math.floor(t*4)%2==0)||t<16.4;
 x.strokeStyle='#FFFFFF';x.lineWidth=7;x.strokeRect(46,120,96,48);x.fillStyle='#FFFFFF';x.fillRect(142,134,10,20);
 if(on){x.fillStyle=C.red;x.fillRect(54,128,9,32)}
 x.font='900 64px Inter';x.textAlign='center';x.fillStyle=on?C.red:'#8a2a24';x.fillText('2%',100,240);
 for(let i=0;i<4;i++){x.fillStyle='#55525E';x.fillRect(48+i*26,330-i*14-14,16,14+i*14)}
 x.strokeStyle=C.red;x.lineWidth=8;x.beginPath();x.moveTo(44,276);x.lineTo(156,336);x.moveTo(156,276);x.lineTo(44,336);x.stroke();scrT.needsUpdate=true}
const granola=new T.Group();const gBar=mesh(new T.BoxGeometry(.17,.055,.035),mat('#E2C47F'));const gWrap=mesh(new T.BoxGeometry(.09,.062,.04),basic(C.white));gWrap.position.x=-.05;granola.add(outline(gBar,1.08),outline(gWrap,1.06));sc.add(granola);
// the wave that slaps him awake
const wave=new T.Group();{const b=mesh(new T.SphereGeometry(1,32,16),basic(C.tq));b.scale.set(.95,.24,.5);wave.add(b);const f=mesh(new T.SphereGeometry(1,32,16),basic(C.white));f.scale.set(.85,.06,.1);f.position.set(0,.16,-.42);wave.add(f)}sc.add(wave);
const drops=[];{const r=rng(5);for(let i=0;i<14;i++){const d=mesh(new T.SphereGeometry(.035,8,6),basic(i%3?C.white:C.tqL));d.userData={vx:(r()-.5)*1.8,vy:1.6+r()*1.6,vz:-r()*1.4};sc.add(d);drops.push(d)}}
// rain: thin instanced streaks
const RAIN=700,rainM=new T.InstancedMesh(new T.BoxGeometry(.008,.16,.008),basic('#3FA79E'),RAIN);rainM.frustumCulled=false;sc.add(rainM);
const rainD=[];{const r=rng(9);for(let i=0;i<RAIN;i++)rainD.push([r()*3-.5,r()*3,r()*3-.5,5.5+r()*2])}
const _m=new T.Matrix4();
function setRain(t,on){rainM.visible=on;if(!on)return;for(let i=0;i<RAIN;i++){const d=rainD[i],y=3-((d[1]+t*d[3])%3);_m.makeTranslation(BSAND[0]+d[0],y,BSAND[1]+d[2]);rainM.setMatrixAt(i,_m)}rainM.instanceMatrix.needsUpdate=true}
function WS0x(){const y=Math.PI/2+.55;return .4+Math.sin(y)*.5+Math.cos(y)*.22}function WS0z(){const y=Math.PI/2+.55;return 2.2+Math.cos(y)*.5-Math.sin(y)*.22}
// ---------- the hero: thick black stickman with a big white head ----------
const HC={skin:'#FFFFFF',cloth:C.ink,hood:C.ink,face:C.ink,leg:C.ink,shoe:C.ink};
const hero=new Person(sc,HC);hero.hoodM.visible=false;hero.back.visible=false;hero.head.scale.setScalar(1.18);
for(const k of ['l','r'])hero.limbs[k].fist.material=mat(C.ink);
const omouth=mesh(new T.CircleGeometry(1,28),INK);omouth.position.set(0,-.1,.212).normalize().multiplyScalar(.236);omouth.rotation.x=.44;hero.head.add(omouth);
const tongue=mesh(new T.CapsuleGeometry(.03,.05,6,12),basic(C.tongue));tongue.position.set(0,-.14,.19).normalize().multiplyScalar(.235);tongue.rotation.x=1.0;hero.head.add(tongue);
const headOut=mesh(new T.SphereGeometry(.23,32,24),INKB);headOut.scale.setScalar(1.06);hero.head.add(headOut);

const Fv=y=>[Math.sin(y),0,Math.cos(y)],Sv=y=>[Math.cos(y),0,-Math.sin(y)];
const rel=(x,z,yaw,f,s,h)=>{const F=Fv(yaw),S=Sv(yaw);return [x+F[0]*f+S[0]*s,h,z+F[2]*f+S[2]*s]};
const bl=(t,l)=>{for(const b of l)if(t>b&&t<b+.16)return Math.sin((t-b)/.16*Math.PI);return 0};
function stand(x,z,yaw,o={}){const S=Sv(yaw);return Object.assign({pos:[x,o.y??.72,z],yaw,lean:0,feet:{l:[x+S[0]*.13,ANK,z+S[2]*.13],r:[x-S[0]*.13,ANK,z-S[2]*.13]}},o)}
function sit(x,z,yaw,o={}){return Object.assign({pos:[x,.2,z],yaw,lean:-.06,feet:{l:rel(x,z,yaw,.54,.16,ANK),r:rel(x,z,yaw,.54,-.16,ANK)},hands:{l:rel(x,z,yaw,.34,.17,.4),r:rel(x,z,yaw,.34,-.17,.4)}},o)}
const L3=(a,b,k)=>a.map((v,i)=>lerp(v,b[i],k));
function blend(a,b,k){const o=Object.assign({},b);o.pos=L3(a.pos,b.pos,k);o.yaw=lerp(a.yaw,b.yaw,k);o.lean=lerp(a.lean,b.lean,k);o.feet={l:L3(a.feet.l,b.feet.l,k),r:L3(a.feet.r,b.feet.r,k)};if(a.hands&&b.hands)o.hands={l:L3(a.hands.l,b.hands.l,k),r:L3(a.hands.r,b.hands.r,k)};return o}

const WS=[.4,2.2],PS=[-.9,-.35],PY=.94,BAG0=[WS0x(),WS0z()],BAG1=[1.3,2.2],BSAND=[.75,1.25];
const shake=[[.32,.05],[5.7,.018],[6.71,.018],[12.05,.05],[16.6,.025],[28.6,.06],[40.15,.03],[44.2,.035],[57.15,.02]];
const flashes=[[.3,.55],[3.33,.35],[10.4,.3],[16.6,.4],[22.5,.25],[24.43,.3],[31.0,.0],[40.12,.85],[46.8,.35],[50.5,.3],[53.8,.3],[57.1,.5]];
const punch=[[1.0,.1],[12.05,.14],[24.45,.08],[32.16,.18],[43.6,.1],[59.6,.08]];

let ST={};
function heroAt(t,s){const y0=Math.PI/2;let p,sq=[1,1],open=0,tong=0,br=t*2.2;
 const face={mouth:.2,brow:.2,sad:0,blink:bl(t,[2.6,8.2,13.3,19.0,26.1,35.6,49.2,55.9,59.0]),look:0,lookY:0};
 if(s==0){const lie={pos:[WS[0],.17,WS[1]],yaw:Math.PI,lean:1.33,feet:{l:[WS[0]-.13,ANK,WS[1]+.62],r:[WS[0]+.13,ANK,WS[1]+.62]},hands:{l:[WS[0]-.32,.07,WS[1]-.45],r:[WS[0]+.32,.07,WS[1]-.45]}};
  const up=sit(...WS,y0,{hands:{l:rel(...WS,y0,.25,.48,kf(t,[[1,1.05],[2.2,1.0],[2.8,.4]])),r:rel(...WS,y0,.25,-.48,kf(t,[[1,1.05],[2.2,1.0],[2.8,.4]]))}});
  const k=kf(t,[[0,0],[.92,0],[1.16,1]]);p=blend(lie,up,k);
  face.blink=t<.32?1:t<.9?.85:bl(t,[2.6]);face.brow=kf(t,[[.3,-.2],[.9,-.2],[1.05,1],[2.0,1],[2.4,.6]]);open=kf(t,[[.9,0],[1.05,.9],[1.7,.7],[2.0,.25]]);face.mouth=kf(t,[[0,0],[1.6,0],[2.0,-.8]]);face.sad=kf(t,[[0,0],[1.8,0],[2.1,-.6]]);
  p.hy=kf(t,[[1.2,0],[1.5,.25],[2.0,.25],[2.3,0]]);
  sq=t<1.0?[1,1]:[kf(t,[[1.0,.88],[1.18,1.14],[1.3,.95],[1.45,1]]),kf(t,[[1.0,1.16],[1.18,.86],[1.3,1.04],[1.45,1]])];
  if(t<.3)sq=[1,1];else if(t<.6)sq=[kf(t,[[.3,1],[.36,1.08],[.6,1]]),kf(t,[[.3,1],[.36,.9],[.6,1]])]}
 else if(s==1){p=sit(...WS,y0);p.hy=Math.sin(t*3)*.5;face.brow=.8;open=.35;face.mouth=-.5;face.look=Math.sin(t*3)*.6}
 else if(s==2){const GY=y0+.55,yaw=kf(t,[[5.6,y0],[5.78,y0+.7],[6.55,y0+.7],[6.74,y0-.7],[7.5,y0-.7],[7.72,y0],[8.7,y0],[9.0,GY],[9.9,GY],[10.3,y0]]);
  const crouch=kf(t,[[8.95,0],[9.35,1],[9.7,1],[10.1,0]]),lift=ease(seg(t,9.55,10.0));
  p=stand(...WS,yaw,{y:lerp(.72,.46,crouch),lean:crouch*.42});
  const panic=1-ease(seg(t,7.6,8.0)),jit=Math.sin(t*38)*.025*panic;
  const hp={l:rel(...WS,yaw,.12,.3,1.32+jit),r:rel(...WS,yaw,.12,-.3,1.32-jit)};
  const bagH=[lerp(BAG0[0],WS[0]+.36,lift),lerp(.52,.95,lift),lerp(BAG0[1],WS[1]-.02,lift)];
  const rest={l:rel(...WS,yaw,.05,.32,.42),r:rel(...WS,yaw,.05,-.32,.42)};
  p.hands={l:L3(L3(rest.l,hp.l,panic),[bagH[0],bagH[1]+.02,bagH[2]+.06],ease(seg(t,8.95,9.3))),r:L3(L3(rest.r,hp.r,panic),[bagH[0]+.02,bagH[1]-.12,bagH[2]-.12],ease(seg(t,9.55,9.9)))};
  if(t>8.95)p.hand={l:'fist',r:t>9.6?'fist':undefined};
  ST.bagPos=bagH;ST.bagLift=lift;
  face.brow=kf(t,[[5.6,1],[7.7,1],[8.1,.4]]);open=kf(t,[[5.6,.8],[7.6,.8],[8.0,0]]);face.mouth=kf(t,[[5.6,-.5],[8.0,-.4],[9.0,.1]]);face.look=kf(t,[[5.6,0],[5.75,.8],[6.6,.8],[6.75,-.8],[7.6,-.8],[7.75,0]]);
  p.hy=kf(t,[[5.6,0],[5.8,.35],[6.6,.35],[6.8,-.35],[7.6,-.35],[7.8,0],[8.95,0],[9.3,.3],[9.9,.3],[10.2,0]]);p.hp=crouch*.4;
  sq=[kf(t,[[5.6,1.06],[5.8,1],[6.7,1.06],[6.9,1]]),kf(t,[[5.6,.94],[5.8,1],[6.7,.94],[6.9,1]])]}
 else if(s==3){p=sit(...WS,y0);p.hp=.25+kf(t,[[11.9,0],[12.1,-.25],[12.6,-.1]]);face.brow=kf(t,[[10.4,.2],[11.9,.2],[12.1,1]]);open=kf(t,[[11.9,0],[12.1,.6],[13.0,.3]]);face.mouth=kf(t,[[10.4,.3],[12.0,.5],[13,.8]]);
  p.hands={l:rel(...WS,y0,.48,.24,.42),r:rel(...WS,y0,.48,-.24,.42)};sq=[kf(t,[[12.0,1],[12.1,.9],[12.3,1.05],[12.5,1]]),kf(t,[[12.0,1],[12.1,1.12],[12.3,.96],[12.5,1]])]}
 else if(s==4){const shk=t>17.5&&t<18.4?Math.sin(t*44)*.03:0;const P=rel(...WS,y0,.5,.06+shk,.9);ST.phone=P;
  p=sit(...WS,y0,{hands:{l:rel(...WS,y0,.34,.17,.4),r:[P[0]-.035,P[1]-.07,P[2]+.0]},hand:{r:'fist'}});
  face.brow=kf(t,[[14.5,.3],[16.5,.3],[16.65,1]]);open=kf(t,[[16.5,0],[16.65,.7],[17.2,.35],[18.3,.35]]);face.mouth=kf(t,[[14.5,.4],[16.4,.4],[16.8,-.7]]);face.sad=kf(t,[[14.5,0],[17,-.6]]);face.look=kf(t,[[14.5,-.5],[16.4,-.5],[16.7,0]]);
  p.hy=kf(t,[[14.5,-.3],[16.4,-.3],[16.7,0]]);sq=[kf(t,[[16.55,1],[16.65,.92],[16.85,1]]),kf(t,[[16.55,1],[16.65,1.1],[16.85,1]])]}
 else if(s==5){const bite=kf(t,[[19.8,0],[20.15,.5],[20.55,1],[20.85,1],[21.15,.3]]),shrug=kf(t,[[22.3,0],[22.6,1],[23.9,1],[24.3,.6]]);
  const show=rel(...WS,y0,.42,-.2,.86),mouthP=rel(...WS,y0,.3,-.02,.93),rest=rel(...WS,y0,.36,-.18,.5);
  let B=L3(rest,show,ease(seg(t,18.9,19.4)));B=bite>.5?L3(show,mouthP,(bite-.5)*2):L3(B,show,bite*2);B=L3(B,rel(...WS,y0,.22,-.45,.82),shrug);ST.bar=B;ST.bitten=t>20.6;
  p=sit(...WS,y0,{hands:{l:L3(rel(...WS,y0,.34,.17,.4),rel(...WS,y0,.22,.45,.82),shrug),r:[B[0]-.02,B[1]-.05,B[2]+.03]},hand:{r:'fist'}});
  const chew=t>20.8&&t<22.3?Math.abs(Math.sin(t*13)):0;open=chew*.35;face.mouth=kf(t,[[18.8,.6],[22.3,.5],[22.6,-.15]]);face.brow=kf(t,[[18.8,.4],[22.3,.4],[22.6,1]]);
  p.hr=shrug*.18;p.hy=shrug*.15;p.lean=-.06+shrug*-.05}
 else if(s==6){p=sit(...WS,y0,{lean:.28});p.hp=.25+Math.sin(t*2.2)*.04;tong=kf(t,[[24.4,0],[24.6,1]]);open=.5;face.blink=.42+bl(t,[26.1])*.5;face.brow=-.2;face.sad=-.7;face.mouth=-.4;
  sq=[kf(t,[[24.4,1.08],[24.6,1]]),kf(t,[[24.4,.9],[24.6,.97]])];br=t*3.2}
 else if(s==7){const rec=ease(seg(t,28.55,28.75)),reach=ease(seg(t,27.4,28.3));
  p={pos:[WS[0],.46,2.72],yaw:0,lean:lerp(.25,.62,reach)*(1-rec)+.05*rec,feet:{l:[WS[0]+.13,ANK,2.28],r:[WS[0]-.13,ANK,2.28]},
   hands:{l:[WS[0]+.25,.45,2.9],r:L3(L3([WS[0]-.2,.5,2.95],[WS[0]-.1,.12,3.18],reach),[WS[0]-.3,.8,2.75],rec)},hand:{r:'fist'}};
  face.brow=kf(t,[[27.4,.5],[28.5,.5],[28.7,1]]);open=kf(t,[[28.5,0],[28.65,.8],[29.5,.4]]);face.mouth=kf(t,[[27.4,.2],[28.5,.2],[28.7,-.8]]);p.hy=kf(t,[[28.5,0],[28.8,.5]]);
  sq=[kf(t,[[28.55,1],[28.65,.9],[28.85,1.04],[29.0,1]]),kf(t,[[28.55,1],[28.65,1.12],[28.85,.97],[29.0,1]])]}
 else if(s==8){const yaw=Math.atan2(PALM[0]-(-.6),PALM[1]-(-.1));p=stand(-.6,-.1,yaw);p.hp=kf(t,[[30.9,0],[31.5,-.5]]);
  open=kf(t,[[31.8,0],[32.0,1.0],[33.0,.7]]);face.brow=kf(t,[[30.9,.3],[31.8,.3],[32.0,1.1]]);face.lookY=kf(t,[[30.9,0],[31.5,.8]]);face.mouth=0;
  p.hands={l:rel(-.6,-.1,yaw,.1,.3,.42),r:rel(-.6,-.1,yaw,.1,-.3,.42)};sq=[kf(t,[[31.9,1],[32.05,.9],[32.3,1]]),kf(t,[[31.9,1],[32.05,1.12],[32.3,1]])]}
 else if(s==9){p=sit(...PS,PY,{hands:{l:rel(...PS,PY,.34,.17,.4),r:rel(...PS,PY,.3,-.06,.8)},hand:{r:'fist'}});p.hp=-.22;face.lookY=.7;face.look=.3;face.mouth=kf(t,[[33.4,0],[35.5,0],[36.5,.6]]);face.brow=.5;p.hr=.12+Math.sin(t*1.5)*.04}
 else if(s==10){const tt=t<41.3?40.1:t,sniff=kf(tt,[[43.3,0],[43.8,1],[44.05,1],[44.25,0]]),hold=rel(...PS,PY,.42,-.12,.74),nose=rel(...PS,PY,.32,-.03,.98);
  const B=L3(hold,nose,sniff);B[1]+=(tt>45.8&&tt<46.4)?Math.sin(tt*50)*.015:0;ST.bottle=B;
  p=sit(...PS,PY,{lean:-.06+sniff*.12,hands:{l:rel(...PS,PY,.34,.17,.4),r:[B[0]-.0,B[1]+.08,B[2]-.04]},hand:{r:'fist'}});br=tt*2.2;
  const gag=seg(tt,44.15,46.8);face.brow=kf(tt,[[40.1,.6],[43.2,.6],[44.1,.2]]);face.sad=kf(tt,[[44.1,0],[44.3,-.8]]);face.blink=kf(tt,[[44.1,0],[44.25,1],[45.0,1],[45.2,.5],[45.9,.8]]);
  open=kf(tt,[[44.1,0],[44.25,.9],[44.9,.6],[45.6,.4]]);tong=kf(tt,[[44.1,0],[44.3,1],[45.0,1],[45.3,.4],[46.8,.4]]);face.mouth=kf(tt,[[40.1,.2],[44.1,.2],[44.3,-1]]);
  p.hy=(tt>45.0&&tt<45.8?Math.sin(tt*26)*.35:0);p.hp=kf(tt,[[43.6,.05],[44.1,.05],[44.3,-.25],[45,-.1]]);
  sq=gag>0?[kf(tt,[[44.15,1],[44.28,1.18],[44.5,.9],[44.75,1.05],[45.0,1],[45.85,1],[45.95,1.06],[46.1,.96],[46.3,1]]),kf(tt,[[44.15,1],[44.28,.8],[44.5,1.12],[44.75,.96],[45.0,1],[45.85,1],[45.95,.94],[46.1,1.05],[46.3,1]])]:[1,1]}
 else if(s==11){const c=rel(...PS,PY,.3,0,.66);ST.coco=c;p=sit(...PS,PY,{yaw:PY+Math.sin(t*3)*.1,hands:{l:rel(...PS,PY,.3,.14,.64),r:rel(...PS,PY,.3,-.14,.64)},hand:{l:'fist',r:'fist'}});
  p.hr=Math.sin(t*3)*.12;face.mouth=.95;face.blink=.88;face.brow=.6;sq=[kf(t,[[46.8,.9],[47.0,1.08],[47.25,1]]),kf(t,[[46.8,1.12],[47.0,.93],[47.25,1]])]}
 else if(s==12){p=sit(...PS,PY);face.look=-.3;face.lookY=-.4;p.hp=.25;face.mouth=kf(t,[[50.5,0],[52.5,.6]]);face.brow=.6}
 else if(s==13){p=sit(...PS,PY,{lean:.12,hands:{l:rel(...PS,PY,.34,.17,.4),r:rel(...PS,PY,.12,0,.8)},hand:{r:'fist'}});face.sad=-.8;face.brow=-.1;face.mouth=-.75;face.blink=kf(t,[[53.8,.2],[55.4,.2],[55.7,.55]]);p.hp=.15;open=kf(t,[[55.5,0],[55.8,.3]]);
  sq=[1,kf(t,[[55.5,1],[55.8,.95]])]}
 else{p=sit(...PS,PY);}
 p.breath=br;p.face=face;return {p,sq,open,tong}}

function applyHero(h){const P=hero.pose(h.p);// big eyes, lifted brows
 hero.eyes.forEach(e=>{e.scale.x*=1.9;e.scale.y*=1.75});hero.brows.forEach(b=>{b.position.y+=.03;b.scale.set(1.25,1.3,1.25)});
 hero.torso.scale.x=.52;hero.torso.scale.z=.48;
 hero.mouth.visible=h.open<.25;omouth.visible=h.open>=.25;omouth.scale.set(.03+h.open*.025,.02+h.open*.045,1);
 tongue.visible=h.tong>.02;tongue.scale.set(1,h.tong,1);
 const f=[(h.p.feet.l[0]+h.p.feet.r[0])/2,0,(h.p.feet.l[2]+h.p.feet.r[2])/2],pv=[(f[0]+h.p.pos[0])/2,0,(f[2]+h.p.pos[2])/2],[sx,sy]=h.sq;
 hero.g.scale.set(sx,sy,sx);hero.g.position.set(pv[0]*(1-sx),0,pv[2]*(1-sx));heroShadow.position.set(pv[0],.008,pv[2]);return P}

// ---------- cameras ----------
function camAt(s,u,t){const at=(p,l,fov)=>({p,l,fov});
 switch(s){
 case 0:{const k=ease(seg(t,.95,3.3));return at([WS[0]+lerp(2.9,2.3,k),lerp(2.1,1.0,k),WS[1]+lerp(1.2,.2,k)],[WS[0]+lerp(-.1,0,k),lerp(.15,.62,k),WS[1]+lerp(-.35,.1,k)],lerp(48,48,k))}
 case 1:{const a=lerp(.75,1.05,u);return at([Math.sin(a)*11.5,8.5,Math.cos(a)*11.5],[0,-1.2,0],44)}
 case 2:return at([WS[0]+lerp(3.0,2.6,u),1.2,WS[1]+.2],[WS[0],lerp(.95,.85,u),WS[1]+.05],46)
 case 3:{const k=easeOut(seg(t,10.4,10.85));return at([BAG1[0]+lerp(2.4,1.25,k)+u*.08,lerp(1.15,1.0,k),BAG1[1]+lerp(.35,.22,k)],[lerp(WS[0]+.4,BAG1[0]-.25,k),lerp(.75,.62,k),BAG1[1]],lerp(46,44,k))}
 case 4:return at([WS[0]+lerp(1.75,1.55,u),1.0,WS[1]-.02],[WS[0]+.3,.93,WS[1]-.02],42)
 case 5:return at([WS[0]+lerp(2.0,1.75,u),1.02,WS[1]+.45],[WS[0]+.1,.82,WS[1]+.08],44)
 case 6:return at([WS[0]+1.75,.92,WS[1]-.35],[WS[0]+.1,.78,WS[1]+.32],44)
 case 7:return at([WS[0]+lerp(3.3,3.0,u),1.25,3.25],[WS[0],.5,3.15],46)
 case 8:{const k=ease(seg(t,31.95,32.3));return at([-2.15,.7,-.75],[lerp(-.75,-1.05,k),lerp(1.35,2.45,k),lerp(-.18,-.95,k)],lerp(56,40,k))}
 case 9:{const F=Fv(PY);return at([PS[0]+F[0]*2.35,1.0,PS[1]+F[2]*2.35],[PS[0],1.5,PS[1]],50)}
 case 10:{const F=Fv(PY),S=Sv(PY),k=t<41.3?0:ease(seg(t,41.3,46.8));return at([PS[0]+F[0]*lerp(1.55,1.35,k)-S[0]*.25,1.08,PS[1]+F[2]*lerp(1.55,1.35,k)-S[2]*.25],[PS[0]+F[0]*.25,1.0,PS[1]+F[2]*.25],44)}
 case 11:{const F=Fv(PY),S=Sv(PY);return at([PS[0]+F[0]*lerp(1.7,1.5,u)+S[0]*.3,1.0,PS[1]+F[2]*lerp(1.7,1.5,u)+S[2]*.3],[PS[0]+F[0]*.2,.72,PS[1]+F[2]*.2],46)}
 case 12:return at([BSAND[0]-.75,lerp(.42,.5,u),BSAND[1]-.55],[BSAND[0],lerp(.2,.3,u),BSAND[1]],44)
 case 13:{const F=Fv(PY),S=Sv(PY),d=lerp(2.6,2.2,u);return at([PS[0]+F[0]*d-S[0]*.3,1.15,PS[1]+F[2]*d-S[2]*.3],[PS[0]+F[0]*.2,.62,PS[1]+F[2]*.2],46)}
 }}
function easeOut(x){x=clamp(x);return 1-Math.pow(1-x,3)}
function shakeAt(t){let x=0,y=0;for(const [t0,a] of shake){if(t>=t0&&t<t0+.6){const d=Math.exp(-(t-t0)*7)*a;x+=Math.sin(t*71+t0)*d;y+=Math.sin(t*59+t0*2)*d}}return [x,y]}
function punchAt(t){let k=0;for(const [t0,a] of punch)if(t>=t0)k+=a*Math.exp(-(t-t0)*6)*clamp((t-t0)/.05);return k}

function setCam(c,t,aspect=W/H){const [sx,sy]=shakeAt(t);cam.position.set(c.p[0]+sx,c.p[1]+sy,c.p[2]);cam.lookAt(c.l[0]+sx*.5,c.l[1]+sy*.5,c.l[2]);cam.fov=c.fov*(1-punchAt(t));cam.aspect=aspect;cam.updateProjectionMatrix()}
const scr=v=>{const q=new T.Vector3(...v).project(cam);return [(q.x+1)/2*W,(1-q.y)/2*H]};

// ---------- world state per frame ----------
const TQ=new T.Color(C.tq),TQD=new T.Color('#178F86'),SKY=new T.Color(C.sky),RAINSKY=new T.Color('#DDD6C8'),SUN=new T.Color(C.sunset);
function world(t,s){
 const dusk=ease(seg(t,53.7,54.3)),wet=s==12?ease(seg(t,50.5,50.9)):0;
 skyCol.copy(SKY).lerp(RAINSKY,wet).lerp(SUN,dusk);ocean.material.color.copy(TQ).lerp(TQD,dusk*.6);
 for(const d of dashes){d.position.y=-.07;d.scale.x=.7+.3*Math.sin(t*1.3+d.userData.ph)}
 const fs=1+.012*Math.sin(t*1.7);foam.scale.set(fs,fs,1);
 for(const f of fronds){f.rotation.z=-.35+Math.sin(t*1.1+f.rotation.y)*.04}
 // wave (shot 0)
 wave.visible=s==0&&t<1.5;wave.position.set(WS[0],-.05,kf(t,[[0,4.3],[.32,2.15],[.55,1.95],[1.45,4.2]]));
 for(const d of drops){const u=t-.3;d.visible=s==0&&u>0&&u<.75;d.position.set(WS[0]+d.userData.vx*u,.25+d.userData.vy*u-4.9*u*u,WS[1]+.1+d.userData.vz*u)}
 // bag
 bag.g.visible=s>=1&&s<=4;let bp=s<=1||(s==2&&!ST.bagLift)?[BAG0[0],0,BAG0[1]]:null;
 if(s==2){bp=[ST.bagPos[0],ST.bagPos[1]-.52+ (ST.bagLift>0?0:0),ST.bagPos[2]];bag.g.rotation.y=Math.PI/2}
 else if(s>=3){bp=[BAG1[0],0,BAG1[1]];bag.g.rotation.y=-Math.PI/2}else bag.g.rotation.y=Math.PI/2;
 if(s==2&&ST.bagLift<=0)bp=[BAG0[0],0,BAG0[1]];bag.g.position.set(...bp);
 const lid=s>=3?ease(seg(t,10.55,10.95)):0;bag.lidP.rotation.x=-lid*1.9;
 const rise=s>=3?ease(seg(t,10.95,11.5)):0,three=s==3?kf(t,[[11.95,0],[12.15,1.25],[12.5,1]]):0;
 bag.items.visible=s>=3;bag.items.position.y=rise*.3;bag.bt.g.position.y=.2+three*.18;bag.bt.g.rotation.y=three*2.4;
 bag.ph.visible=s<4;bag.bar.visible=s<5;
 // phone
 phone.visible=s==4;if(s==4){phone.position.set(...ST.phone);phone.rotation.set(0,Math.PI/2,.05);drawScreen(t)}
 granola.visible=s==5;if(s==5){granola.position.set(...ST.bar);granola.rotation.set(0,Math.PI/2,.5);gBar.scale.x=ST.bitten?.6:1;gBar.position.x=ST.bitten?-.034:0}
 // bottle
 bottle.g.visible=s==10||s>=12;bottle.cap.visible=true;
 if(s==10){bottle.g.position.set(ST.bottle[0],ST.bottle[1]-.12,ST.bottle[2]);bottle.g.rotation.set(0,0,.12);bottle.fill(.85);const g=ease(seg(t,41.5,43.3));bottle.colour(new T.Color(C.cream).lerp(new T.Color(C.murky),g).getStyle());bottle.bubbles(t,g,.85)}
 else if(s>=12){bottle.g.position.set(BSAND[0],0,BSAND[1]);bottle.g.rotation.set(0,0,0);bottle.cap.visible=false;bottle.fill(s==12?kf(t,[[51.0,0],[53.5,.9]]):.9);bottle.colour(C.tq);bottle.bubbles(t,0,1)}
 setRain(t,s==12&&t>50.55);
 // coconuts
 treeCocos[0].visible=s<11;coco.visible=s>=11;
 if(s==11)coco.position.set(...ST.coco);else if(s>=12){coco.position.set(...rel(...PS,PY,.12,.46,.13))}
}

// ---------- 2D overlay ----------
const CAPS=[[.1,1.3,'PICK WRONG…'],[1.42,3.33,'OUT OF WATER…|DAY *3*'],[3.5,5.58,'TINY ISLAND'],[5.7,7.72,'NO BOAT|NO PEOPLE'],[7.76,9.1,'JUST YOU…'],[9.15,10.45,'AND YOUR BACKPACK'],
 [10.57,11.95,'3 THINGS INSIDE'],[12.01,14.5,'*#3* SAVES YOU'],[14.59,15.55,'NUMBER ONE'],[15.59,16.52,'YOUR PHONE'],[16.56,18.8,'2% · NO SIGNAL'],[18.91,19.9,'NUMBER TWO'],[19.94,21.2,'GRANOLA BAR'],[21.26,22.42,'NICE…'],
 [22.49,24.42,'NOT THE PROBLEM'],[24.48,27.4,'*WATER* IS'],[27.47,28.52,'AND THE OCEAN?'],[28.57,30.9,'DRIES YOU OUT'],[31.0,32.1,'THEN YOU SPOT IT'],[32.16,33.4,'A COCONUT'],
 [33.45,34.38,'YOUR PLAN?'],[34.42,35.28,'CRACK IT'],[35.31,37.4,'POUR IT IN…'],[37.44,38.7,'EMPTY *BOTTLE*'],[38.74,40.1,'SAVE IT?'],[40.22,41.5,'EXCEPT…'],[41.58,43.5,'OPENED IN THE HEAT…'],[43.55,45.05,'BAD IN HOURS'],
 [45.07,45.85,'SOUR.'],[45.9,46.85,'FIZZY.'],[46.96,47.95,'THE COCONUT?'],[47.98,49.58,'PERFECT BOTTLE'],[49.62,50.6,'SEALED SHUT'],[50.68,52.05,'THE EMPTY *BOTTLE*?'],[52.1,53.9,'CATCH *RAIN*'],
 [54.01,55.55,'SUN GOING DOWN'],[55.59,57.25,'THROAT BURNING'],[57.32,59.55,'DRINK IT *NOW*…'],[59.59,61.0,'NOW ~or~ LATER?']];
const CAPX=510,CAPY=300;
function caption(t){for(const [a,b,txt] of CAPS){if(t<a||t>=b)continue;const lines=txt.split('|').map(l=>l.split(' '));const all=lines.flat(),n=all.length,span=Math.min(b-a,(b-a)*.75),wt=all.map(w=>w.replace(/[*~]/g,'').length+2),tot=wt.reduce((x,y)=>x+y,0);
  let acc=0;const starts=wt.map(w=>{const s=a+acc/tot*span*.85;acc+=w;return s});let i=0;
  let size=118;X.font=`900 ${size}px Inter`;for(const l of lines){const w=X.measureText(l.join(' ').replace(/[*~]/g,'')).width;if(w>860)size=Math.min(size,118*860/w)}
  lines.forEach((ws,li)=>{X.font=`900 ${size}px Inter`;const sp=size*.34,widths=ws.map(w=>{const sm=w.includes('~');X.font=`900 ${sm?size*.62:size}px Inter`;return X.measureText(w.replace(/[*~]/g,'')).width});
   const tw=widths.reduce((x,y)=>x+y,0)+sp*(ws.length-1);let x=CAPX-tw/2;const y=CAPY+li*size*1.12;
   ws.forEach((w,wi)=>{const st=starts[i],act=(i==n-1?b:starts[i+1])>t&&t>=st;i++;if(t<st){x+=widths[wi]+sp;return}
    const pop=1+.18*(1-ease(seg(t,st,st+.1)))+(act?.04:0),acc=w.includes('*'),sm=w.includes('~'),word=w.replace(/[*~]/g,''),fs=sm?size*.62:size;
    X.save();X.translate(x+widths[wi]/2,y-fs*.35);X.scale(pop,pop);X.font=`900 ${fs}px Inter`;X.textAlign='center';X.textBaseline='middle';X.lineJoin='round';
    X.lineWidth=fs*.17;X.strokeStyle=C.ink;X.strokeText(word,0,fs*.04);X.fillStyle=acc?C.tq:(act?'#FFFFFF':'#F6F1E4');X.fillText(word,0,0);X.restore();x+=widths[wi]+sp})})}}
function roundRect(x,y,w,h,r){X.beginPath();X.moveTo(x+r,y);X.arcTo(x+w,y,x+w,y+h,r);X.arcTo(x+w,y+h,x,y+h,r);X.arcTo(x,y+h,x,y,r);X.arcTo(x,y,x+w,y,r);X.closePath()}
function timer(t){const a=ease(seg(t,24.45,24.7)),cx=230,cy=960;X.save();X.translate(cx,cy);X.scale(a*1.3,a*1.3);X.rotate(Math.sin(t*9)*.03);
 roundRect(-80,-170,160,330,40);X.fillStyle='#FFFFFF';X.fill();X.lineWidth=14;X.strokeStyle=C.ink;X.stroke();
 const lvl=lerp(1,.12,ease(seg(t,24.7,27.3)));X.save();roundRect(-62,-152,124,294,28);X.clip();X.fillStyle=C.tq;X.fillRect(-62,142-294*lvl,124,294*lvl);X.restore();
 X.font='900 66px Inter';X.textAlign='center';X.lineJoin='round';X.lineWidth=12;X.strokeStyle=C.ink;X.strokeText('3 DAYS',0,-205);X.fillStyle='#FFFFFF';X.fillText('3 DAYS',0,-205);
 const tk=Math.floor(t*2)%2;X.fillStyle=C.ink;X.beginPath();X.arc(0,210,16,0,Math.PI*2);X.fill();X.fillRect(-4,170,8,40);X.restore();if(tk)void 0}
function redX(t){const a=seg(t,28.57,28.72),sc_=lerp(2.6,1,ease(a))+Math.sin((t-28.72)*30)*.04*Math.exp(-(t-28.72)*6)*(t>28.72);let [x,y]=scr([WS[0]-.05,0,3.5]);x=clamp(x,300,700);y=clamp(y,900,1350);
 X.save();X.translate(x,y);X.scale(sc_,sc_);X.globalAlpha=clamp(a*3);X.lineCap='round';for(const [w,c] of [[96,C.ink],[66,C.red]]){X.lineWidth=w;X.strokeStyle=c;X.beginPath();X.moveTo(-170,-170);X.lineTo(170,170);X.moveTo(170,-170);X.lineTo(-170,170);X.stroke()}X.restore()}
function cloud(cx,cy,w,h){X.beginPath();const n=11;for(let i=0;i<n;i++){const a=i/n*Math.PI*2,r=Math.min(w,h)*.3;X.moveTo(cx+Math.cos(a)*w*.42+r,cy+Math.sin(a)*h*.4);X.arc(cx+Math.cos(a)*w*.42,cy+Math.sin(a)*h*.4,r,0,Math.PI*2)}X.ellipse(cx,cy,w*.45,h*.42,0,0,Math.PI*2)}
function bubble(t){const a=ease(seg(t,33.45,33.75)),cx=520,cy=820,w=760,h=560;const head=scr([PS[0],1.25,PS[1]]);
 X.save();X.globalAlpha=a;
 for(const [k,r] of [[.2,22],[.38,34]]){X.beginPath();X.arc(lerp(head[0],cx,k),lerp(head[1]-90,cy+h*.45,k),r,0,Math.PI*2);X.fillStyle='#FFFFFF';X.fill();X.lineWidth=10;X.strokeStyle=C.ink;X.stroke()}
 X.translate(cx,cy);X.scale(.85+.15*a,.85+.15*a);X.translate(-cx,-cy);
 cloud(cx,cy,w,h);X.lineWidth=26;X.strokeStyle=C.ink;X.stroke();cloud(cx,cy,w,h);X.fillStyle='#FFFFFF';X.fill();
 // coconut cracks, pours into the bottle
 const crack=ease(seg(t,34.42,34.6)),pour=ease(seg(t,35.3,35.6))*(1-ease(seg(t,37.5,37.8))),fill=ease(seg(t,35.5,37.6)),cap=ease(seg(t,38.1,38.4));
 const kx=cx-150,ky=cy-20;X.lineWidth=10;X.strokeStyle=C.ink;
 for(const sd of [-1,1]){X.save();X.translate(kx+sd*crack*30,ky);X.rotate(sd==1?crack*.4+pour*1.4:-crack*.4);X.beginPath();X.arc(0,0,90,sd==1?-Math.PI/2:Math.PI/2,sd==1?Math.PI/2:Math.PI*1.5);X.closePath();X.fillStyle=C.brown;X.fill();X.stroke();
  if(crack>.5){X.beginPath();X.arc(0,0,66,sd==1?-Math.PI/2:Math.PI/2,sd==1?Math.PI/2:Math.PI*1.5);X.fillStyle=C.cream;X.fill()}X.restore()}
 if(crack<.2){X.fillStyle=C.ink;for(const [a,b] of [[-22,-18],[22,-18],[0,18]]){X.beginPath();X.arc(kx+a,ky+b,10,0,Math.PI*2);X.fill()}}
 const bx=cx+190,by=cy+190;
 if(pour>.05){X.lineCap='round';for(const [w,c] of [[30,C.ink],[18,C.cream]]){X.strokeStyle=c;X.lineWidth=w*pour;X.beginPath();X.moveTo(kx+90,ky+30);X.quadraticCurveTo(bx-20,ky+20,bx,by-200);X.stroke()}X.lineWidth=10;X.strokeStyle=C.ink}
 X.save();roundRect(bx-62,by-230,124,230,26);X.fillStyle='rgba(31,194,180,.35)';X.fill();X.clip();X.fillStyle=C.cream;X.fillRect(bx-62,by-230*fill*.85,124,230);X.restore();
 roundRect(bx-62,by-230,124,230,26);X.lineWidth=10;X.strokeStyle=C.ink;X.stroke();X.fillStyle=C.tq;X.fillRect(bx-28,by-270,56,42);X.strokeRect(bx-28,by-270,56,42);
 if(cap>0){X.fillStyle=C.ink;X.fillRect(bx-34,by-300+ (1-cap)*-60,68,34)}
 X.restore()}
function glints(t){const c=scr(ST.coco);for(let i=0;i<4;i++){const ph=(t*1.6+i*.27)%1,a=Math.sin(ph*Math.PI),ang=i*1.7+.4,r=150+i*18;const x=c[0]+Math.cos(ang)*r,y=c[1]+Math.sin(ang)*r*.8-30,s=24*a;
 X.save();X.translate(x,y);X.fillStyle=i%2?C.tq:'#FFFFFF';X.strokeStyle=C.ink;X.lineWidth=5;X.beginPath();X.moveTo(0,-s*2);X.quadraticCurveTo(0,0,s*2,0);X.quadraticCurveTo(0,0,0,s*2);X.quadraticCurveTo(0,0,-s*2,0);X.quadraticCurveTo(0,0,0,-s*2);X.fill();X.stroke();X.restore()}}
function label(txt,x,y,size,col){X.font=`900 ${size}px Inter`;X.textAlign='center';X.textBaseline='middle';X.lineJoin='round';X.lineWidth=size*.17;X.strokeStyle=C.ink;X.strokeText(txt,x,y);X.fillStyle=col;X.fillText(txt,x,y)}
const vig=(()=>{const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d'),g=x.createRadialGradient(W/2,H*.48,H*.32,W/2,H*.48,H*.75);g.addColorStop(0,'rgba(90,60,30,0)');g.addColorStop(1,'rgba(90,60,30,.28)');x.fillStyle=g;x.fillRect(0,0,W,H);return c})();
const grain=(()=>{const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d'),id=x.createImageData(256,256),r=rng(7);for(let i=0;i<id.data.length;i+=4){const v=r()*255;id.data[i]=id.data[i+1]=id.data[i+2]=v;id.data[i+3]=255}x.putImageData(id,0,0);return c})();
function flashAt(t){let a=0;for(const [t0,k] of flashes)if(t>=t0)a=Math.max(a,k*Math.exp(-(t-t0)*9));return a}

function shotAt(f){let s=0;for(let i=0;i<CUTS.length-1;i++)if(f>=CUTS[i])s=i;return s}
window.renderAt=function(t){t=clamp(t,0,DUR-1/60);const f=Math.round(t*FPS),s=shotAt(f),u=(f-CUTS[s])/(CUTS[s+1]-CUTS[s]);ST={};
 if(s<14){const h=heroAt(t,s);applyHero(h);world(t,s);setCam(camAt(s,u,t),t);R.setViewport(0,0,W,H);R.render(sc,cam);X.setTransform(1,0,0,1,0,0);X.drawImage(R.domElement,0,0)}
 else{// split screen: NOW (drinking) | LATER (sealed coconut)
  X.setTransform(1,0,0,1,0,0);const F=Fv(PY),S=Sv(PY);
  // left
  const yl=PY+.35;let h=heroAt(t,13);h.p=sit(...PS,yl,{lean:-.12,hands:{l:rel(...PS,yl,.3,.02,.86),r:rel(...PS,yl,.3,-.2,.86)},hand:{l:'fist',r:'fist'}});h.p.hp=-.3;h.p.hy=.35;h.p.breath=t*2;h.p.face={mouth:.4,brow:.5,sad:0,blink:.9,look:0,lookY:.3};h.open=0;h.tong=0;h.sq=[1,1];applyHero(h);
  world(t,13);skyCol.set(C.sunset);coco.visible=true;coco.position.set(...rel(...PS,yl,.34,-.1,.95));coco.rotation.z=.9;
  setCam({p:[PS[0]+Fv(yl+.5)[0]*3.6,1.15,PS[1]+Fv(yl+.5)[2]*3.6],l:[PS[0],.8,PS[1]],fov:40},t,(W/2)/H);R.setViewport(0,0,W/2,H);R.setScissor(0,0,W/2,H);R.setScissorTest(true);R.render(sc,cam);
  // right
  const look=Math.sin((t-57.1)*2.6);h=heroAt(t,13);h.p=sit(...PS,PY,{lean:.05});h.p.hy=look*.65;h.p.breath=t*2;h.p.face={mouth:-.3,brow:.7,sad:-.3,blink:bl(t,[59.0]),look:look*.7,lookY:0};h.open=0;h.tong=0;h.sq=[1,1];applyHero(h);
  coco.rotation.z=0;coco.position.set(...rel(...PS,PY,.85,0,.13));
  const cp=rel(...PS,PY,.3,0,.75);setCam({p:[cp[0]+F[0]*3.6,1.15,cp[2]+F[2]*3.6],l:[cp[0],.82,cp[2]],fov:40},t,(W/2)/H);R.setViewport(W/2,0,W/2,H);R.setScissor(W/2,0,W/2,H);R.render(sc,cam);R.setScissorTest(false);
  X.drawImage(R.domElement,0,0);const a=ease(seg(t,57.1,57.35));X.fillStyle=C.ink;X.fillRect(W/2-7,0,14,H);
  label('NOW',W/4,540,lerp(40,110,a),'#FFFFFF');label('LATER',W*.72,540,lerp(40,104,a),C.tq)}
 X.drawImage(vig,0,0);
 if(s==6)timer(t);if(s==7&&t>=28.57)redX(t);if(s==9)bubble(t);if(s==11)glints(t);
 caption(t);
 const fl=flashAt(t);if(fl>0){X.fillStyle=`rgba(255,255,255,${fl})`;X.fillRect(0,0,W,H)}
 X.save();X.globalAlpha=.045;X.globalCompositeOperation='overlay';X.translate(-((f*97)%256),-((f*57)%256));X.fillStyle=X.createPattern(grain,'repeat');X.fillRect(0,0,W+256,H+256);X.restore();
 return {t,f,sh:s}};
window.CUTF=CUTS;window.DUR=DUR;
document.fonts.load('900 100px Inter').then(()=>{window.READY=true});
