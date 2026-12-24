// Ball physics and gully rules. No drawing in here, so both browsers get the same answer from the same ball.
// x: right of the batter (off side), y: up, z: towards the camera. Batter's stumps at z 0, bowler's end at z -17.
const R=.036,G=9.81,DT=1/240,BATZ=-1.05,TC=.155,HOLDZ=-1.95,BLADEW=.099,BLADEL=.29,BATMID=.58,HALF=5.2,ROOF=7.6,ENDZ=-58,BACKZ=5.60,ENDH=4.8,TWIN=.115;
const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,k)=>a+(b-a)*k,rad=Math.PI/180;
const rngOf=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
// spots on the road a bowler can aim for
const PATCH=[{t:'crack',x:-.32,z:-4.3,r:.42},{t:'wet',x:.62,z:-3.1,r:.42},{t:'lid',x:.18,z:-6.6,r:.36},{t:'crack',x:.75,z:-7.6,r:.4}];
// windows: s side, z centre, y centre, w width, h height
const WINDOWS=[];for(const [s,z,y] of [[-1,-9,2],[-1,-18,2],[-1,-29,2],[-1,-40,2],[1,-7.5,2],[1,-21,2],[1,-33,2],[1,-43,2],[-1,-8,4.9],[-1,-20,4.9],[-1,-31,4.9],[1,-12,4.9],[1,-24,4.9],[1,-37,4.9],[-1,-49,2],[1,-51,2],[-1,-43,4.9],[1,-48,4.9]])WINDOWS.push({s,z,y,w:1.25,h:1.15});
// solid things: boxes and round posts
const BOXES=[{t:'scooter',x:-4.62,z:-12.6,w:.62,h:1.02,d:1.6},{t:'scooter',x:4.62,z:-27.5,w:.62,h:1.02,d:1.6},{t:'step',x:-4.95,z:-23.4,w:.5,h:.34,d:1.7},{t:'step',x:4.95,z:-15.6,w:.5,h:.34,d:1.7},{t:'step',x:-4.95,z:-35.5,w:.5,h:.34,d:1.7},{t:'cart',x:4.3,z:-39,w:1.1,h:1.05,d:1.9}];
const POSTS=[{t:'drum',x:4.65,z:-10.2,r:.34,h:.95},{t:'pole',x:-4.9,z:-15.6,r:.1,h:9},{t:'pole',x:4.9,z:-30.5,r:.1,h:9},{t:'drum',x:-4.65,z:-26.5,r:.34,h:.95}];
const FIELDS={Balanced:[[-2.4,-12.5],[2.2,-24],[-.4,-41]],Straight:[[1.1,-19.5],[-2,-33],[1.9,-46]],Attacking:[[2.8,-7],[-2.9,-8],[.2,-27]]};
const RUNUP=1.15,RUNT=1.75,FARZ=-15.9,NEARZ=-1.25,LANE=-1.15;
// painted targets on the walls: hit one off the bat and the ball's runs double. A cow sits in the road some overs.
const SPOTS=[[-1,-13.5,1.15],[1,-18.2,1.2],[-1,-31.5,1.3],[1,-36.2,1.5],[-1,-25,4.6],[1,-17.5,4.7],[-1,-37.4,1.3],[1,-24.2,1.15]].map(([s,z,y])=>({s,z,y,r:.8}));
function envOf(seed,inn,over){const r=rngOf(seed+inn*977+over*131);r();const b=SPOTS[Math.floor(r()*SPOTS.length)],cow=r()<.4?{x:(r()<.5?-1:1)*(1.4+r()*1.9),z:-20-r()*20,r:.62,h:1.05}:null;return{bonus:b,cow}}

// d: tx,tz where it should pitch, pace m/s, curl -1..1, spin 0..1, seed
function delivery(d){
  const p={x:d.rx??.45,y:2.08,z:-16.6},w={x:d.spin*-90,y:0,z:-d.curl*d.spin*215},sw=d.curl*(1-d.spin)*4.6;
  let vx=(d.tx-p.x)*1.4,vz=d.pace,vy=-1;const T=(d.tz-p.z);
  for(let i=0;i<9;i++){const b={p:{...p},v:{x:vx,y:vy,z:vz},w:{...w},sw};let t=0;while(b.p.y>R&&t<3){air(b);t+=DT}
    vx+=(d.tx-b.p.x)/t;vy+=(d.tz-b.p.z)/vz*(G*t*.5+2.1/t)*.55;vy=clamp(vy,-9,7)}
  return{p,v:{x:vx,y:vy,z:vz},w,sw}}
function air(b){const v=b.v,w=b.w,s=Math.hypot(v.x,v.y,v.z),k=.0125*s,m=.0011;
  const ax=-k*v.x+m*(w.y*v.z-w.z*v.y)+(b.sw||0),ay=-k*v.y-G+m*(w.z*v.x-w.x*v.z),az=-k*v.z+m*(w.x*v.y-w.y*v.x);
  v.x+=ax*DT;v.y+=ay*DT;v.z+=az*DT;b.p.x+=v.x*DT;b.p.y+=v.y*DT;b.p.z+=v.z*DT}
// a hollow ball meeting a surface: bounce, grip and spin all trade with each other
function bounce(b,nx,ny,nz,e,mu){const v=b.v,w=b.w,vn=v.x*nx+v.y*ny+v.z*nz;if(vn>=0)return 0;
  const jn=-(1+e)*vn,rx=-R*nx,ry=-R*ny,rz=-R*nz;
  let tx=v.x-vn*nx+w.y*rz-w.z*ry,ty=v.y-vn*ny+w.z*rx-w.x*rz,tz=v.z-vn*nz+w.x*ry-w.y*rx;const tl=Math.hypot(tx,ty,tz)||1e-9,j=Math.min(mu*jn,tl/2.5);tx*=-j/tl;ty*=-j/tl;tz*=-j/tl;
  v.x+=jn*nx+tx;v.y+=jn*ny+ty;v.z+=jn*nz+tz;const q=1/(2/3*R*R);w.x+=(ry*tz-rz*ty)*q;w.y+=(rz*tx-rx*tz)*q;w.z+=(rx*ty-ry*tx)*q;return-vn}

class Ball{
  constructor(d,field,env){this.d=d;this.env=env||{};this.runs=0;this.side=0;this.leg=0;this.prog=0;this.eta=9;const l=delivery(d);this.b={p:l.p,v:l.v,w:l.w,sw:l.sw};this.n=0;this.ev=[];this.rnd=rngOf(d.seed);this.phase='bowl';this.hitInfo=null;this.bounced=0;this.far=0;this.after=0;this.res=null;this.swing=null;this.pitched=null;this.touch=false;this.broken=null;
    this.f=(field||FIELDS.Balanced).map(([x,z])=>({x,z,hx:x,hz:z,wait:0,run:0,look:0,has:false,dive:0}))}
  get t(){return this.n*DT}
  say(k,o){this.ev.push({k,x:this.b.p.x,y:this.b.p.y,z:this.b.p.z,...o})}
  end(o){if(!this.res){if(this.dbl&&o.runs&&!o.wide){o.runs*=2;o.dbl=true}this.res=o;this.say('dead')}}
  // take a run. Pressing again late in a run turns straight round for another
  go(){if(this.phase!=='hit'||this.res||this.thrown||this.after<.12)return false;if(this.leg){if(this.prog<.45||this.want)return false;this.want=true}else{this.leg=1;this.prog=0}this.say('run');return true}
  get runZ(){const a=this.side?FARZ:NEARZ,b=this.side?NEARZ:FARZ,k=this.leg?this.prog:0;return a+(b-a)*k}
  runner(){if(!this.leg)return;const t=this.prog*RUNT;this.prog+=DT/RUNT*(t<.3?.55+t*1.8:1.05);if(this.prog>=1){this.runs++;this.side^=1;this.prog=0;this.leg=0;this.say('home');if(this.want&&!this.thrown&&!this.held){this.leg=1}this.want=false}}
  // a fielder has it: pick up, then throw at the end the batter is running to
  throwing(){const p=this.b.p,h=this.holder;
    if(this.held>0){this.held-=DT;p.x=h.x;p.y=1.25;p.z=h.z;if(this.held<=0){if(!this.leg){this.end({runs:this.runs,how:'runs'});return}
      const z=this.side?0:-17,d=Math.hypot(h.x,h.z-z);this.thrown={x:h.x,z:h.z,to:z,t:0,T:d/18+.1,ok:this.rnd()<clamp(.94-d*.012,.5,.93),mx:(this.rnd()-.5)*1.3};this.say('throw',{d})}}
    else if(this.thrown){const q=this.thrown;if(!q.done){q.t+=DT;const k=Math.min(1,q.t/q.T);p.x=lerp(q.x,q.ok?0:q.mx,k);p.z=lerp(q.z,q.to,k);p.y=lerp(1.5,.45,k)+q.T*q.T*1.6*4*k*(1-k)*.6;if(k===1){q.done=1;if(q.ok&&this.leg){this.gone=true;this.say('stumps',{vx:0,vy:1,vz:q.to?-9:9,far:!!q.to});this.end({out:true,runs:this.runs,how:'run out'})}else if(!this.leg)this.end({runs:this.runs,how:'runs'});else this.say('ground',{s:4,t:'road'})}}
      else if(!this.leg)this.end({runs:this.runs,how:'runs'})}}
  // batter pressed the button: t in ball time, x,y where the middle of the bat will be
  setSwing(s){if(!this.swing){this.swing=s;this.say('swing',{s})}}
  step(){const b=this.b,p=b.p,v=b.v,z0=p.z;this.n++;if(this.phase==='hit')this.runner();if(this.held>0||this.thrown){this.after+=DT;if(!this.res)this.throwing();return}air(b);
    if(this.phase==='bowl'){this.meet();if(this.phase==='bowl'&&this.t>4)this.end({runs:0,how:'dot'})}
    this.rest(z0)}
  rest(z0){const b=this.b,p=b.p,v=b.v;
    if(!this.gone&&Math.max(z0,p.z)>=0&&Math.min(z0,p.z)<=0){
      if(!this.res&&Math.abs(p.x)<.13+R&&p.y<.74+R){this.gone=true;this.say('stumps',{vx:v.x,vy:v.y,vz:v.z});v.z*=.35;v.x=v.x*.5+(p.x>0?1:-1)*(1+this.rnd()*2);v.y=1.5+this.rnd();b.sw=0;this.end({out:true,runs:0,how:this.hitInfo?'played on':'bowled'})}
      else if(this.phase==='bowl'&&!this.res){this.phase='past';this.pastT=this.t;if(Math.abs(p.x)>1.05){this.say('wide');this.end({runs:1,wide:true,how:'wide'})}}}
    this.ground();this.solid();
    if(this.phase==='hit'){this.after+=DT;if(!this.res){this.fielders();const sp=Math.hypot(v.x,v.y,v.z);if(!this.leg&&!this.held&&!this.res&&(this.after>9||(p.z>-3&&sp<1.2&&this.after>1.1)||(sp<.2&&this.after>4.5)))this.end({runs:this.runs,how:'runs'})}}
    else if(this.phase==='past'&&!this.res&&this.t-this.pastT>.55)this.end({runs:0,how:this.swing?'missed':'left'})}
  ground(){const b=this.b,p=b.p,v=b.v;if(p.y>=R)return;p.y=R;let nx=0,nz=0,e=clamp(.73-.013*-v.y,.45,.7),mu=.5,t='road';
    for(const q of PATCH)if((p.x-q.x)**2+(p.z-q.z)**2<q.r*q.r){t=q.t;if(t==='crack'){nx=(this.rnd()-.5)*.2;nz=(this.rnd()-.5)*.12}else if(t==='wet'){e*=.62;mu=.12}else{e=Math.min(.86,e*1.17);mu=.3}}
    const vy=-v.y;if(vy>.55){const ny=Math.sqrt(1-nx*nx-nz*nz);const s=bounce(b,nx,ny,nz,e,mu);b.sw=0;this.bounced++;if(!this.pitched&&this.phase==='bowl')this.pitched={x:p.x,z:p.z};this.say('ground',{s,t})}
    else{v.y=0;b.sw=0;const s=Math.hypot(v.x,v.z),k=Math.max(0,1-(t==='wet'?5:2.5)*DT/Math.max(s,.01));v.x*=k;v.z*=k;b.w.x=v.z/R;b.w.z=-v.x/R;if(this.phase==='hit')this.bounced=this.bounced||1}}
  wall(nx,nz,e,mu,t,o){const s=bounce(this.b,nx,0,nz,e,mu);if(s>.6)this.say('wall',{s,t,...o});if(this.phase==='hit')this.touch=true;return s}
  solid(){const b=this.b,p=b.p,v=b.v;
    for(const s of [-1,1])if(p.x*s>HALF-R){if(p.y>ROOF){if(p.x*s>HALF+.8&&!this.res){this.say('roof');if(this.phase==='hit')this.end({out:true,runs:0,how:'on the roof'})}continue}
      const w=v.x*s>0&&WINDOWS.findIndex(q=>q.s===s&&Math.abs(p.z-q.z)<q.w/2&&Math.abs(p.y-q.y)<q.h/2),sp=Math.abs(v.x);p.x=s*(HALF-R);
      if(w!==false&&w>=0&&sp>5&&this.phase==='hit'&&!this.res){this.broken=w;this.say('glass',{w,s:sp});v.x*=-.12;v.z*=.3;this.end({out:true,runs:0,how:'broke a window'})}else{const q=this.env.bonus;if(q&&!this.dbl&&!this.res&&this.phase==='hit'&&q.s===s&&(p.z-q.z)**2+(p.y-q.y)**2<q.r*q.r&&v.x*s>0){this.dbl=true;this.say('bonus')}this.wall(-s,0,.62,.4,'wall')}}
    if(p.z<ENDZ+R){if(this.phase==='hit'&&!this.res)this.end(p.y>ENDH?{runs:6,how:'over the wall'}:{runs:this.bounced||this.touch?Math.max(4,this.runs):6,how:'boundary'});if(p.y<ENDH){p.z=ENDZ+R;this.wall(0,1,.55,.4,'wall')}}
    if(p.z>BACKZ-R){p.z=BACKZ-R;this.wall(0,-1,.4,.5,'gate')}
    for(const q of BOXES){const dx=p.x-q.x,dz=p.z-q.z,ox=q.w/2+R-Math.abs(dx),oz=q.d/2+R-Math.abs(dz),oy=q.h+R-p.y;if(ox<=0||oz<=0||oy<=0)continue;
      if(oy<ox&&oy<oz){p.y=q.h+R;const s=bounce(b,0,1,0,.5,.4);if(s>.6)this.say('wall',{s,t:q.t})}else if(ox<oz){const n=dx>0?1:-1;p.x=q.x+n*(q.w/2+R);this.wall(n,0,.5,.4,q.t)}else{const n=dz>0?1:-1;p.z=q.z+n*(q.d/2+R);this.wall(0,n,.5,.4,q.t)}}
    for(const q of this.env.cow&&this.phase!=='bowl'?[...POSTS,{...this.env.cow,t:'cow'}]:POSTS){const dx=p.x-q.x,dz=p.z-q.z,r=Math.hypot(dx,dz);if(r<q.r+R&&p.y<q.h){const nx=dx/(r||1),nz=dz/(r||1);p.x=q.x+nx*(q.r+R);p.z=q.z+nz*(q.r+R);this.wall(nx,nz,.6,.4,q.t)}}}
  // the ball only counts as hit if it touches the blade that is drawn on screen
  meet(){if(this.remote)return;const p=this.b.p,s=this.swing,t=s?this.t-s.t:-1;if(p.z<-2.5)return;if(p.z>-.2){this.met=true;return}
    if((!s&&!this.bat)||(t>.3&&t<1.25)){this.dn=null;return}
    const k=bladeAt(this.bat||s,clamp(this.t/.3,0,1),s,t),x=p.x-k.m.x,y=p.y-k.m.y,z=p.z-k.m.z,n=k.n,d=k.d,dn=x*n.x+y*n.y+z*n.z,was=this.dn;this.dn=dn;const near=R+.03;
    if(was===undefined||was===null||was<=near||dn>near||dn<-.4)return;
    const w=x*d.x+y*d.y+z*d.z,u=x*(d.y*n.z-d.z*n.y)+y*(d.z*n.x-d.x*n.z)+z*(d.x*n.y-d.y*n.x);if(Math.abs(u)>BLADEW+.045||Math.abs(w)>BLADEL+.045)return;
    p.x+=n.x*(near-dn);p.y+=n.y*(near-dn);p.z+=n.z*(near-dn);const h=contact(this.b,{u:u/(BLADEW+.045),along:w/(BLADEL+.045),te:k.te,block:k.te===null,n,cross:k.cross>.5,loft:s&&s.loft,steer:s?s.steer:0});if(h){this.met=true;this.apply(h)}}
  apply(h){this.b.v={...h.v};this.b.w={...h.w};this.b.p={...h.p};this.b.sw=0;this.phase='hit';this.bounced=0;this.touch=false;this.hitInfo=h;this.say('hit',{h})}
  fielders(){if(!this.f.length)return;const p=this.b.p,v=this.b.v;if(this.n%12===0||!this.plan){this.plan=1;let best=null;const go=[];
      this.f.forEach((f,i)=>{let hit=null;for(let t=.05;t<3.2;t+=.08){const k=Math.exp(-.28*t);let x=p.x+v.x*t*k,z=p.z+v.z*t*k,y=p.y+v.y*t-4.9*t*t;if(x>HALF)x=2*HALF-x;if(x<-HALF)x=-2*HALF-x;x=clamp(x,-HALF+.4,HALF-.4);z=clamp(z,ENDZ+.5,BACKZ-.5);if(y>2.1&&v.y>-30)continue;const need=Math.max(0,Math.hypot(x-f.x,z-f.z)-.35)/4.7;if(need<=t){hit={x,z,t};break}}
        if(!hit)hit={x:clamp(p.x+v.x*.6,-HALF+.5,HALF-.5),z:clamp(p.z+v.z*.8,ENDZ+.6,BACKZ-.5),t:4+Math.hypot(p.x-f.x,p.z-f.z)*.1};go[i]=hit;if(!best||hit.t<best.t)best={...hit,i}});
      this.eta=best.t;this.etaP=best;this.f.forEach((f,i)=>{f.go=i===best.i||go[i].t<best.t+.25?go[i]:{x:lerp(f.hx,go[i].x,.35),z:lerp(f.hz,go[i].z,.25)}})}
    for(const f of this.f){f.wait=Math.max(0,f.wait-DT);f.dive=Math.max(0,f.dive-DT);const dx=f.go.x-f.x,dz=f.go.z-f.z,d=Math.hypot(dx,dz),top=this.after<.24||f.wait>.15?0:4.7;f.run+=clamp((d>.1?top:0)-f.run,-22*DT,15*DT);if(d>.03){const m=Math.min(d,f.run*DT);f.x+=dx/d*m;f.z+=dz/d*m;f.dx=dx/d;f.dz=dz/d}
      const r=Math.hypot(p.x-f.x,p.z-f.z);if(r<.82&&p.y<2.2&&!f.wait&&this.after>.1){const s=Math.hypot(v.x,v.y,v.z),fly=!this.bounced&&!this.touch,ch=fly?clamp(1.12-Math.max(0,s-11)/27-Math.max(0,r-.35)*.8,.08,.96):clamp(1.2-Math.max(0,s-9)/24-Math.max(0,r-.4)*.6,.12,1);f.wait=.5;f.dive=r>.5?.5:.0;
        if(this.rnd()<ch){f.has=true;this.holder=f;this.say(fly?'catch':'gather',{s});v.x=v.y=v.z=0;if(fly)this.end({out:true,runs:0,how:'caught'});else this.held=.5;return}
        this.say(fly?'drop':'misfield',{s});const k=fly?.3:.72;v.x=v.x*k+(this.rnd()-.5)*3;v.z*=k;v.y=Math.abs(v.y)*.3+1;this.bounced=this.bounced||(fly?1:0)}}}
}
// Where the blade is, for drawing and for hitting. a: where the player holds it, ready 0..1, sw: the swing, t: seconds since the click.
// m middle of the blade, d handle to toe, n the way the face points, te: -1 late to 1 early (null when it is just held there)
const unit=v=>{const l=Math.hypot(v.x,v.y,v.z)||1;v.x/=l;v.y/=l;v.z/=l;return v},mix3=(a,b,k)=>({x:lerp(a.x,b.x,k),y:lerp(a.y,b.y,k),z:lerp(a.z,b.z,k)});
const SW0=.04,SW1=.27;
function bladeAt(a,ready,sw,t){let x=a.x,y=a.y;const on=sw&&t>=0&&t<1.25;if(on){const k=Math.min(1,t/.07);x=lerp(sw.x0??sw.x,sw.x,k);y=lerp(sw.y0??sw.y,sw.y,k)}
  const cr=clamp((y-.92)/.16,0,1),dir=z=>unit(mix3({x:.08,y:-1,z},{x:1,y:-.1,z:z*.6},cr)),face=(d,yaw)=>{const n={x:Math.sin(yaw),y:0,z:-Math.cos(yaw)},q=n.x*d.x+n.y*d.y+n.z*d.z;return unit({x:n.x-q*d.x,y:n.y-q*d.y,z:n.z-q*d.z})};
  const idle=()=>{const d=dir(.12+.16*ready);return{m:{x,y,z:-.82+.12*ready},d,n:face(d,0),te:null,cross:cr}};if(!on)return idle();
  const zone=k=>{const te=(k-.5)*2,yaw=((sw.steer||0)*(sw.loft?11:22)-te*(sw.loft?13:27)-24*cr)*rad,d=dir(lerp(.42,sw.loft?-.5:-.3,k));return{m:{x,y,z:lerp(-.5,-1.6,k)},d,n:face(d,yaw),te,cross:cr}};
  const go=(p,q,k)=>({m:mix3(p.m,q.m,k),d:unit(mix3(p.d,q.d,k)),n:unit(mix3(p.n,q.n,k)),te:null,cross:cr});
  if(t<SW0)return go(idle(),zone(0),t/SW0);if(t<=SW1)return zone((t-SW0)/(SW1-SW0));
  const fd=unit({x:-.5,y:.5,z:.7}),fo={m:{x:x-.5+fd.x*BATMID,y:(sw.loft?1.62:1.42)+fd.y*BATMID,z:-1.45+fd.z*BATMID},d:fd,n:unit({x:-.6,y:.3,z:-.4})};
  if(t<.45){const k=(t-SW1)/(.45-SW1),e=zone(1),md={m:{x:x-.12,y:1.35,z:-1.75},d:unit({x:-.15,y:.1,z:-1}),n:{x:0,y:1,z:0}};return k<.4?go(e,md,k/.4):go(md,fo,(k-.4)/.6)}
  return t<.85?fo:go(fo,idle(),(t-.85)/.4)}
// bat meets ball: u and along say where on the blade (-1..1), te how early or late
function contact(b,s){const te=s.te||0,p=b.p,v=b.v,cross=s.cross;
  const u=clamp(s.u,-1,1),along=clamp(s.along,-1,1),Q=s.block?.22*(1-u*u):(1-.8*u*u)*(1-.5*along*along)*(1-.62*te*te),edge=Math.abs(u)>.76;
  if(s.block&&!edge){const n=s.n,q=v.x*n.x+v.y*n.y+v.z*n.z,j=-1.2*q,nv={x:(v.x+j*n.x)*.8,y:Math.min(1.2,(v.y+j*n.y)*.6),z:v.z+j*n.z};return{v:nv,w:{x:0,y:0,z:0},p:{...p},q:Math.max(0,Q),edge:false,block:true,cross,te:0,u,speed:Math.hypot(nv.x,nv.y,nv.z)}}
  let yaw,pit,Vb=21.5*(1-.45*te*te)*(s.loft?1.07:1);
  if(edge){const k=(Math.abs(u)-.76)/.24;Vb=s.block?0:5-3*k;if(cross){yaw=-12*rad;pit=u>0?(48+26*k)*rad:-50*rad}else{yaw=Math.sign(u)*(52+30*k)*rad;pit=(8+14*k)*rad}}
  else{const uu=u*Math.abs(u)*(cross?0:30);yaw=((s.steer||0)*(s.loft?11:22)-te*(s.loft?13:27)+uu*(s.loft?.5:1)+(cross?-24:0))*rad;pit=(s.loft?25+te*9:1.5+te*7)*rad+(cross?u*Math.abs(u)*32*rad+(s.loft?0:-3*rad):0)}
  const c=Math.cos(pit),n={x:Math.sin(yaw)*c,y:Math.sin(pit),z:-Math.cos(yaw)*c},rel=(v.x-n.x*Vb)*n.x+(v.y-n.y*Vb)*n.y+(v.z-n.z*Vb)*n.z;if(rel>=0)return null;
  let j=-(1+.05+.45*Math.max(0,Q))*.86*rel,keep=edge?1:.55,o={x:n.x*(v.x*n.x+v.y*n.y+v.z*n.z),y:n.y*(v.x*n.x+v.y*n.y+v.z*n.z),z:n.z*(v.x*n.x+v.y*n.y+v.z*n.z)};
  const nv={x:o.x+(v.x-o.x)*keep+j*n.x,y:o.y+(v.y-o.y)*keep+j*n.y,z:o.z+(v.z-o.z)*keep+j*n.z};
  // a left-click shot stays down, a lob goes up and over
  if(!edge){const h=Math.hypot(nv.x,nv.z),lo=s.loft?.5:-.12,hi=s.loft?.72:.06;nv.y=clamp(nv.y,h*lo,h*hi);if(s.loft){const k=Math.hypot(nv.x,nv.y,nv.z);const c=Math.min(1.12,(26+9*Math.max(0,Q))/k);nv.x*=c;nv.y*=c;nv.z*=c}}
  return{v:nv,w:{x:s.loft?70:-60,y:-u*40,z:0},p:{...p},q:Math.max(0,Q),edge,cross,te,u,speed:Math.hypot(nv.x,nv.y,nv.z)}}
// where and when an untouched ball reaches the bat, used by the computer batter
// should the computer run? Compare its run with the pick-up and throw
function botRun(b,nerve=.35){if(b.res||b.thrown||b.held>0||b.want||b.phase!=='hit'||b.after<.3||!b.etaP)return false;if(b.leg&&b.prog<.6)return false;const side=b.leg?b.side^1:b.side,to=side?0:-17,q=b.etaP,need=(b.leg?(1-b.prog)*RUNT:0)+RUNT*1.06,have=q.t+.5+Math.hypot(q.x,q.z-to)/18+.1;
  const h=b.b.p,v=b.b.v;if(!b.bounced&&!b.touch&&h.y>1&&b.after<1.2&&!b.leg)return false;return have-need>nerve}
function foresee(d){const k=new Ball(d,[]);while(k.b.p.z<BATZ&&k.t<4)k.step();return{x:k.b.p.x,y:k.b.p.y,t:k.t}}
const gauss=()=>{let s=0;for(let i=0;i<6;i++)s+=Math.random();return(s-3)/.707};
// computer: 0 easy, 1 medium, 2 hard
function botSwing(d,lv){const f=foresee(d),er=[1.8,1.25,.78][lv];if(Math.abs(f.x)>.95&&Math.random()<.85)return null;const hard=d.spin>.5?1.12:1+(d.pace-21)*.025;
  const loft=Math.random()<(f.y>.35&&f.y<1?.42:.2);return{x:clamp(f.x,-1.2,1.2)+gauss()*.052*er*hard,y:clamp(f.y+gauss()*.075*er,.1,1.6),t:f.t-TC+gauss()*.031*er*hard,loft,steer:Math.round(Math.random()*2-1)*(loft?.4:.8)}}
function botBall(lv){const r=Math.random(),spin=Math.random()<.3?.85:0,ac=[.34,.2,.1][lv],curl=clamp(gauss()*(.4+lv*.15),-1,1);
  return{tx:clamp((Math.random()<.7?0.05:.4)-curl*(spin?.45:.12)+gauss()*ac*1.3,-.9,.9),tz:clamp((r<.18+lv*.06?-1.9:r<.8?-4.3:-7)+gauss()*(.6+ac),-9,-1.4),pace:spin?14.5+Math.random()*2:18.5+lv*1.7+Math.random()*3,curl,spin,seed:Math.random()*2**31|0}}
if(typeof module!=='undefined')module.exports={bladeAt,botRun,envOf,Ball,delivery,contact,foresee,botSwing,botBall,FIELDS,BATZ,TC,DT};
