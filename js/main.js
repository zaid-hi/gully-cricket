const $=s=>document.querySelector(s),TEST=new URLSearchParams(location.search).has('t'),snd=new Sound(),calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const gfx=new Gfx($('#c')),ren=gfx.ren;
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(48,1,.05,400);let world,batter,bowler,men,aunty,bat,ballM,blob,trail,ring,spot,coin,stumps=[],farS=[],life=null,bonusM;
const fit=()=>gfx.fit(cam);addEventListener('resize',fit);fit();
let touch=matchMedia('(hover:none) and (pointer:coarse)').matches;const setTouch=v=>{touch=v;document.body.classList.toggle('touch',v)};document.body.classList.toggle('touch',touch);
const store=(k,d)=>{try{return localStorage[k]??d}catch(e){return d}},save=(k,v)=>{try{localStorage[k]=v}catch(e){}};
const net=new Net({ready:()=>onReady(),msg:m=>onMsg(m),end:t=>{toMenu();$('#err').textContent=t},state:d=>{if(Array.isArray(d)&&d.every(Number.isFinite)&&G1&&!iBat())foeAim={x:clamp(d[0],-1.15,1.15),y:clamp(d[1],.1,1.6)}}});

// ---------- scene ----------
function build(){world=new World(scene);
  const K=[{shirt:0xe2503f,num:7,pant:0x2b3a67},{shirt:0x1f8f95,num:18,pant:0x5a4030,skin:0x8a5535}];
  batter=[new Person(scene,K[0]),new Person(scene,K[1])];bowler=batter;
  men=[{shirt:0xf2b134,num:10,cap:0x27598f},{shirt:0x7a4a86,num:45,skin:0x7b4a2e},{shirt:0x4d9a4f,num:3,skin:0xa56b45,cap:0xc7432e}].map(o=>new Person(scene,o));
  life=new Life(scene,world,snd);
  bat=makeBat();bat.scale.set(1.5,1,1.15);scene.add(bat);
  ballM=ink(new THREE.Mesh(new THREE.SphereGeometry(.05,20,14),toon(0xffffff,{map:canvasTex(256,128,g=>{g.fillStyle='#d9ee4a';g.fillRect(0,0,256,128);g.fillStyle='#e23a2e';g.fillRect(0,46,256,36);g.fillRect(96,0,34,128);g.fillStyle='#fff';g.fillRect(0,60,256,5)})})));ballM.castShadow=true;scene.add(ballM);
  blob=new THREE.Mesh(new THREE.CircleGeometry(.075,20),new THREE.MeshBasicMaterial({color:0x2a1c30,transparent:true,opacity:.5,depthWrite:false}));blob.rotation.x=-Math.PI/2;scene.add(blob);
  const ringOf=(a,b,c,o)=>new THREE.Mesh(new THREE.RingGeometry(a,b,40),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:o,side:THREE.DoubleSide,depthWrite:false,depthTest:false}));
  ring=ringOf(.095,.115,0xffffff,.9);ring.add(ringOf(0,.014,0xffffff,.9));ring.renderOrder=5;scene.add(ring);
  spot=ringOf(.19,.245,0xffcf33,.95);spot.add(ringOf(0,.055,0xffcf33,.95));spot.rotation.x=-Math.PI/2;spot.position.y=.02;scene.add(spot);
  const tg=new THREE.BufferGeometry();tg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(40*3),3));tg.setAttribute('color',new THREE.BufferAttribute(new Float32Array(40*4),4));const ix=[];for(let i=0;i<19;i++)ix.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2);tg.setIndex(ix);trail=new THREE.Mesh(tg,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,side:THREE.DoubleSide,depthWrite:false}));trail.frustumCulled=false;trail.p=[];scene.add(trail);
  // stumps on bricks, both ends
  const mk=(x,y,z,bail)=>{const g=stump(bail);g.position.set(x,y,z);g.home=g.position.clone();g.v=V();g.r=V();g.bail=bail;scene.add(g);return g};
  for(const [L,z] of [[stumps,0],[farS,-17]]){for(const x of [-.105,0,.105])L.push(mk(x,.39,z));for(const x of [-.052,.052])L.push(mk(x,.755,z,1))}
  const H=new Heap();for(const z of [0,-17])for(const x of [-.16,0,.16])H.box(.15,.08,.11,x?'#b5533c':'#c9674e',x,.04,z);scene.add(H.mesh());
  const face=t=>canvasTex(256,256,g=>{g.fillStyle='#f0c34a';g.fillRect(0,0,256,256);g.strokeStyle='#8f6418';g.lineWidth=10;g.beginPath();g.arc(128,128,108,0,7);g.stroke();g.fillStyle='#6b4710';g.textAlign='center';g.font='800 56px "Baloo Thambi 2",sans-serif';g.fillText(t,128,148)});
  coin=new THREE.Group();const cy=ink(new THREE.Mesh(new THREE.CylinderGeometry(.26,.26,.035,36),toon(0xd9a534)));coin.add(cy);for(const [t,s] of [['HEADS',1],['TAILS',-1]]){const m=new THREE.Mesh(new THREE.CircleGeometry(.25,36),toon(0xffffff,{map:face(t)}));m.position.y=s*.019;m.rotation.x=-s*Math.PI/2;coin.add(m)}coin.traverse(m=>m.castShadow=true);scene.add(coin);
  bonusM=new THREE.Mesh(new THREE.CircleGeometry(.8,36),new THREE.MeshBasicMaterial({map:canvasTex(256,256,g=>{for(const [q,c] of [[126,'#fffaeb'],[108,'#c7432e'],[84,'#fffaeb'],[62,'#ffcf33']]){g.fillStyle=c;g.beginPath();g.arc(128,128,q,0,7);g.fill()}g.fillStyle='#241a45';g.textAlign='center';g.font='800 84px "Baloo Thambi 2",sans-serif';g.fillText('x2',128,158)}),transparent:true}));scene.add(bonusM)}
function resetStumps(){for(const s of [...stumps,...farS]){s.position.copy(s.home);s.rotation.set(0,0,0);s.fly=0}}
function blast(e){(e.far?farS:stumps).forEach((s,i)=>{const near=Math.max(.25,1-Math.abs(s.home.x-e.x)*4.5),h=e.y;s.fly=1;s.v.set((s.home.x-e.x)*9+e.vx*.2+(Math.random()-.5)*1.4,s.bail?3+Math.random()*2.6:1.5+near*2.6+Math.random()*.8,e.vz*(s.bail?.13:.23)*near+.4);s.r.set((h>.36?1:-1)*(6+near*12)*(s.bail?1.5:1),(Math.random()-.5)*8,(Math.random()-.5)*9)})}
function stepStumps(dt){for(const L of [stumps,farS])for(const s of L)if(s.fly){s.v.y-=9.81*dt;s.position.addScaledVector(s.v,dt);s.rotation.x+=s.r.x*dt;s.rotation.z+=s.r.z*dt;s.rotation.y+=s.r.y*dt;const len=s.bail?.03:.35*Math.abs(Math.cos(s.rotation.x)*Math.cos(s.rotation.z))+.022;if(s.position.y<len){s.position.y=len;if(s.v.y<-.5)s.v.y*=-.32;else s.v.y=0;s.v.x*=.72;s.v.z*=.72;s.r.multiplyScalar(.62);if(!s.bail&&Math.abs(s.v.y)<.4){const to=Math.round(s.rotation.x/Math.PI-.5)*Math.PI+Math.PI/2;s.rotation.x+=(to-s.rotation.x)*Math.min(1,dt*11);s.r.x*=.8}}if(s.position.z>5){s.position.z=5;s.v.z*=-.3}}}

// ---------- match ----------
let G1=null,me=0,solo=true,level=+store('gullyLv',0),overs=+store('gullyOvers',1),kind=0,field='Balanced',tossN=0,toss=null;
let ph='menu',pt=0,ball=null,ballNo=0,acc=0,scale=1,stop=0,slow=0,rate=1,remote=null,foeAim={x:0,y:.6},aim={x:0,y:.6},shown={x:0,y:.6},steer=0,run=null,foeRdy=-1,myRdy=-1,late=null,botPlan=null,shake=0,cut=null,relT=0,holdB=null,paused=false,wide=0,deadT=0,env={},goQ=[],lastRes=null,CH=null,trialUsed=[0,0],inbox={},stepA=0;
let names=['You','Computer'];
const other=i=>1-i,batSide=()=>G1.inn%2?other(G1.first):G1.first,iBat=()=>!!G1&&batSide()===me,cur=()=>G1.inns[G1.inn],lim=()=>G1.inn<2?{b:G1.overs*6,w:3}:{b:1,w:1},send=m=>{if(!solo)net.tx(m)};
const show=(id,v)=>{$(id).hidden=!v},page=s=>{document.body.dataset.s=s;$('#menu').style.display=s==='menu'?'':'none'};
function toMenu(){net.leave();cut=null;ph='menu';G1=null;ball=null;toss=null;for(const i of ['#lobby','#toss','#set','#over'])show(i,false);paused=false;foeHold=sent=false;back=0;page('menu');holdUI();document.body.classList.remove('aim','bowl','bat','running');$('#err').textContent='';world.mend();resetStumps();life.scoldOff();life.chaseOff();life.cancel();life.hideCow();CH=null;show('#chase',false);show('#trial',false);bonusM.visible=false}
function onReady(){solo=false;foeHold=sent=false;setTimeout(syncHold,0);me=net.isHost?0:1;names=net.isHost?[net.name,net.foe]:[net.foe,net.name];if(names[0]===names[1])names[1]+=' 2';show('#lobby',false);tossN=0;if(net.isHost){hostToss()}}
const newSeed=()=>Math.random()*1e9|0;function hostToss(){const s=newSeed();send({k:'cfg',o:overs,s});startToss(overs,s)}
function startToss(o,seed=newSeed()){trialUsed=[0,0];foeRdy=myRdy=-1;/* reset here, not later: the friend's first 'ready' can arrive before our own */cut=holdB=run=null;CH=null;show('#chase',false);show('#trial',false);page('play');$('#hud').style.visibility='hidden';show('#over',false);G1=null;ball=null;ph='toss';world.mend();resetStumps();life.scoldOff();life.chaseOff();life.cancel();document.body.classList.remove('aim','bowl','bat','running');toss={o,seed,t:0,caller:solo?0:1-tossN%2,st:'up',res:null};tossN++;snd.coin();
  const mine=toss.caller===me;tossUI(mine?'Coin is up. Call it!':names[toss.caller]+' is calling',mine?[['Heads',()=>call('H')],['Tails',()=>call('T')]]:[])}
function tossUI(t,b){show('#toss',true);$('#tt').textContent=t;const r=$('#tb');r.replaceChildren(...b.map(([n,f])=>{const e=document.createElement('button');e.textContent=n;e.onclick=()=>{snd.click();f()};return e}));r.hidden=!b.length}
function call(c){if(!toss||toss.call)return;toss.call=c;send({k:'call',c});tossUI(names[toss.caller]+(names[toss.caller]==='You'?' called ':' called ')+(c==='H'?'heads':'tails'),[]);if(solo||net.isHost)flip(Math.random()<.5?'H':'T')}
function flip(r){if(!toss)return;if(!solo&&net.isHost)send({k:'res',r});toss.res=r;toss.st='down';toss.t=0;toss.win=toss.call===r?toss.caller:other(toss.caller)}
function landed(){toss.st='pick';const w=toss.win,f=toss.res==='H'?'Heads. ':'Tails. ';if(w===me)tossUI(f+'You won the toss',[['Bat first',()=>pick('bat')],['Bowl first',()=>pick('bowl')]]);else{tossUI(f+names[w]+' won the toss',[]);if(solo)setTimeout(()=>{if(ph==='toss')pick(Math.random()<.5?'bat':'bowl',1)},1300)}}
function pick(c,far){const w=toss.win,first=c==='bat'?w:other(w);if(!far)send({k:'pick',c});tossUI(names[w]+(w===me&&names[w]==='You'?' chose to ':' chose to ')+c,[]);const o=toss.o,seed=toss.seed;toss=null;setTimeout(()=>{if(ph==='toss'){show('#toss',false);$('#hud').style.visibility='';G1={first,seed,overs:o,inn:-1,inns:[]};ballNo=0;nextInns()}},solo?900:1100)}
function nextInns(){G1.inn++;G1.inns.push({r:0,w:0,b:0,log:[]});const t=iBat()?'You bat':'You bowl';banner(t,G1.inn>1?'Tied! One ball each':G1.inn%2?`${G1.inns[G1.inn-1].r+1} to win`:'',0);newBall(1.9)}
function newBall(wait=0){if(touch)mouse.set(0,iBat()?0:-.3);ballNo++;ball=null;late=null;run=null;remote=null;holdB=null;cut=null;stop=slow=0;scale=1;ph='wait';pt=-wait;botPlan=null;trail.p.length=0;resetStumps();world.mend();life.scoldOff();life.chaseOff();life.cancel();kinds();goQ=[];inbox={};lastRes=null;CH=null;show('#chase',false);show('#trial',false);
  env=envOf(G1.seed,G1.inn,Math.floor(cur().b/6));{const q=env.bonus;bonusM.visible=true;bonusM.position.set(q.s*(HALF-.07),q.y,q.z);bonusM.rotation.y=-q.s*Math.PI/2;if(env.cow)life.setCow(env.cow.z,env.cow.x);else life.hideCow()}if(ballNo>1&&life.between())pt=Math.min(pt,-1.5);
  men.forEach((m,i)=>{m.at={x:FIELDS[field][i][0],z:FIELDS[field][i][1]}});if(solo&&iBat()){const k=Object.keys(FIELDS);field=k[Math.floor((ballNo+tossN)/3)%3];kinds()}hud();myRdy=ballNo;send({k:'rdy',i:ballNo})}
function kinds(){for(const b of $('#kind').children)b.setAttribute('aria-pressed',+b.dataset.v===kind);$('#fld span').textContent=field}
function startRun(){if(held())return;run={t:0,rel:0,pts:[],down:!iBat()};ph='run';if(!iBat())send({k:'run',f:field})}
function release(d,far){if(ph!=='run')return;d.rx=.45;ball=new Ball(d,FIELDS[field],env);life.cancel();ball.see=foresee(d);ph='live';acc=0;run.rel=run.t;relT=0;trail.p.length=0;rate=1;
  if(!iBat()){send({k:'del',d});if(!solo){ball.remote=true;const g=clamp(net.ping,20,420)/1000+.13;rate=ball.see.t/(ball.see.t+g)}else{const s=botSwing(d,level);botPlan=s}}
  snd.whoosh(d.pace);if(!iBat()){const k=d.spin?'Spin':Math.abs(d.curl)>.3?'Swing':'Pace';tag(`${k}, ${Math.round(d.pace*3.6)} km/h`+(run.note?'\n'+run.note:''))}}
function swing(loft){if(held())return;if(ph==='chase'||(ball&&ball.phase==='hit')){doRun();return}if(ph!=='live'||!iBat()||!ball||ball.swing||ball.phase!=='bowl'||ball.b.p.z>-.4)return;// the swing reaches a little towards the ball, and the bat on screen moves with it
  const f=ball.see,n=Math.hypot(aim.x-f.x,aim.y-f.y),k=touch?(n<.9?.75:.35):n<.6?.6:0,s={x0:shown.x,y0:shown.y,x:lerp(aim.x,f.x,k),y:lerp(aim.y,f.y,k),t:ball.t,loft:!!loft,steer};ball.setSwing(s);send({k:'sw',s})}
function doRun(){if(held())return;if(ph==='chase'){tapRun();return}if(ph==='live'&&ball&&iBat()&&ball.go())send({k:'go',n:ball.n})}
function finish(res){if(ph!=='live')return;ph='dead';lastRes=res;const S=cur();if(res.wide){S.r++;S.log.push('wd')}else{S.b++;S.r+=res.runs;if(res.out)S.w++;S.log.push(res.out?'W':res.runs)}
  const big=res.how==='over the wall'||res.how==='boundary',mine=iBat();deadT=res.out?2.9:big?2.6:res.wide?1.4:res.runs?1.5:1.1;pt=0;
  if(res.out){const T={bowled:'BOWLED!','played on':'BOWLED!',caught:'CAUGHT!','run out':'RUN OUT!','on the roof':'OUT!','broke a window':'OUT!'};banner(T[res.how]||'OUT!',res.how==='played on'?'Off the bat and into the stumps':res.how==='on the roof'?'Ball is on the roof':res.how==='broke a window'?'Aunty is coming!':res.how==='run out'&&res.runs?`${res.runs} ${res.runs===1?'run':'runs'} counted`:'',1);if(!mine||solo)snd.drums(0);life.on(res.how==='on the roof'?'roof':'out')}
  else if(big){const six=res.runs===6||res.runs===12;banner(six?'SIX!':'FOUR!',res.dbl?`Hit the target! ${res.runs} runs`:'',0);snd.drums(six);life.on(six?'six':'four')}else if(res.dbl)banner(res.runs+' runs','Hit the target, runs doubled',0);else if(res.wide)banner('Wide','',0);else if(res.runs)banner(res.runs===1?'1 run':res.runs+' runs','',0);
  hud()}
// after a wicket: aunty's chase if a window broke, then the batter may call it a trial ball, once a match
function post(){const R=lastRes,bat=iBat();if(R&&R.out){
    if(R.how==='broke a window'&&!CH){life.scoldOff();cut=null;ph='chase';pt=0;CH={lead:.55,t:0,end:0,sent:0,bot:4.2+Math.random()*2.4};life.chaseStart(ball.broken??0,batter[batSide()]);show('#chase',true);$('#chase p').textContent=bat?(touch?'Tap RUN fast!':'Run! Click or tap Space fast'):names[batSide()]+' is running from aunty';return}
    if(!trialUsed[batSide()]&&G1.inn<2&&!R.asked){R.asked=1;ph='trial';pt=0;if(bat){show('#trial',true)}else banner('',names[batSide()]+' may call trial ball',0);return}}
  after()}
function tapRun(){if(CH&&!CH.end&&iBat()){CH.lead=Math.min(1,CH.lead+.075);snd.step(.8,0)}}
function chaseTick(dt){const C=CH,bat=iBat();C.t+=dt;if(!C.end){if(bat||solo){if(!bat)C.lead=Math.min(1,C.lead+.075*C.bot*dt);C.lead-=dt*(.27+C.t*.035);if(!solo&&C.t-C.sent>.12){C.sent=C.t;send({k:'lead',v:+C.lead.toFixed(3)})}if(C.lead<=0||C.t>5){const c=C.lead<=0;send({k:'cend',c});chaseOver(c)}}
      else{C.lead+=((inbox.lead??.55)-C.lead)*Math.min(1,dt*9);if(inbox.cend!==undefined)chaseOver(inbox.cend);else if(C.t>14)chaseOver(false)}}
  C.view=life.chaseTick(dt,clamp(C.lead,0,1));$('#chase i').style.width=clamp(C.lead,0,1)*100+'%';if(C.end&&C.t-C.end>3){life.chaseOff();show('#chase',false);post()}}
function chaseOver(c){CH.end=CH.t;life.chaseEnd(c);if(c){const S=cur(),n=Math.min(2,S.r);S.r-=n;banner('CAUGHT!',n?`Aunty takes ${n} ${n===1?'run':'runs'} away`:'By the ear',1)}else banner('ESCAPED!','Aunty will remember this',0);hud()}
function trialAns(y){show('#trial',false);if(ph!=='trial')return;if(iBat())send({k:'trial',y});if(!y){after();return}const S=cur();trialUsed[batSide()]=1;S.w--;S.b--;S.r-=lastRes.runs;S.log.pop();S.log.push('TB');lastRes=null;banner('TRIAL BALL!','Not out. That was the only one',0);snd.claps(1);hud();ph='dead';pt=0;deadT=1.7}
function after(){const S=cur(),L=lim(),I=G1.inns,chase=G1.inn%2===1,won=chase&&S.r>I[G1.inn-1].r;if(S.w>=L.w||S.b>=L.b||won){if(chase){if(S.r===I[G1.inn-1].r){nextInns();return}gameOver();return}nextInns();return}newBall()}
function gameOver(){ph='over';const I=G1.inns,n=G1.inn,w=I[n].r>I[n-1].r?batSide():other(batSide()),S=I[n],mine=w===me;$('#oh').textContent=mine?'You won!':names[w]+' won';
  const by=n>1?'Decided by a one-ball shootout.':w===batSide()?`Chased it down with ${3-S.w} ${3-S.w===1?'wicket':'wickets'} left.`:`By ${I[0].r-S.r} ${I[0].r-S.r===1?'run':'runs'}.`;$('#ot').textContent=`${names[G1.first]} ${I[0].r}/${I[0].w}, ${names[other(G1.first)]} ${I[1].r}/${I[1].w}. ${by}`;$('#again').textContent='Play again';$('#again').disabled=false;document.body.classList.remove('aim','bowl','bat','running');$('#need').hidden=true;startWin(w,mine)}
// winner in the middle with the bat up, friends run in, fireworks behind; the result card comes after it
let WIN=null,party;const WX=.1,WZ=-6.6;
function startWin(w,mine){WIN={w,mine,t:0,beat:0,card:false};cut=null;slow=stop=0;const q=$('#sub');q.className='';const b=$('#big');b.className='';void b.offsetWidth;b.textContent=mine?'You won!':names[w]+' won!';b.className='win';document.body.classList.add('won');party.start(snd,WX,WZ,calm);snd.drums(1);snd.claps(1);snd.kids(mine?'cheer':'groan')}
function endWin(){WIN=null;party.stop();for(const m of [...men,...batter])m.g.position.y=0;$('#big').className='';document.body.classList.remove('won')}
function winTick(dt,now){const W=WIN;W.t+=dt;party.tick(dt);if(!W.card&&W.t>2.9){W.card=true;show('#over',true)}if(W.t>W.beat+1.7&&W.t<7){W.beat=W.t;snd.claps(.7);if(W.mine)snd.kids('cheer')}
  const hop=(f,h,o=0)=>calm?0:Math.abs(Math.sin(now*f+o))*h*clamp(W.t*2,0,1),A=batter[W.w],L=batter[other(W.w)],s=Math.sin(now*5),y=hop(5,.34);
  A.move(WX,WZ,.12,0,dt,{stand:1,hands:[V(WX-.48,1.6+.1*s,WZ+.06),V(WX+.4,1.68,WZ+.06)],elbow:[V(-1,-.3,0),V(1,-.3,0)],look:V(WX,2,WZ+4)});A.g.position.y=y;const H=A.arm[1][2].position;bat.visible=true;setBat(bat,{h:V(H.x,H.y+y,H.z),d:V(.3+.12*s,1,.12).normalize(),n:V(0,-.1,1).normalize()});
  L.move(2.05,WZ+.5,-.35,0,dt,{stand:1,lean:.16,crouch:.08,hands:[V(1.87,1.62,WZ+.62),V(2.2,1.62,WZ+.68)],look:V(1.6,.1,WZ+2.4)});L.g.position.y=0;
  men.forEach((m,i)=>{m.g.visible=true;const a=[[-1.15,-.35],[1.05,-1],[-.75,-1.5]][i%3],x=WX+a[0],z=WZ+a[1];m.cx??=x;m.cz??=z-8;if(!W['s'+i]){W['s'+i]=1;const d=Math.hypot(m.cx-x,m.cz-z);if(d>8){m.cx=x+(m.cx-x)*8/d;m.cz=z+(m.cz-z)*8/d}}const dx=x-m.cx,dz=z-m.cz,d=Math.hypot(dx,dz),st=Math.min(d,dt*6);if(d>.04){m.cx+=dx/d*st;m.cz+=dz/d*st;m.g.position.y=0;m.move(m.cx,m.cz,Math.atan2(dx,dz),6,dt,{})}
    else{const k=Math.sin(now*6+i*2);m.move(x,z,-a[0]*.35,0,dt,{stand:1,hands:[V(x-.46,1.62+.1*k,z+.06),V(x+.46,1.62-.1*k,z+.06)],elbow:[V(-1,-.3,0),V(1,-.3,0)],look:V(WX,1.9,WZ+2)});m.g.position.y=hop(5.6,.26,i*1.3)}})}
let ask=false,foeAsk=false;function again(){if(solo){startToss(overs);return}ask=true;send({k:'again'});$('#again').textContent='Waiting for '+net.foe;$('#again').disabled=true;both()}
function both(){if(ask&&foeAsk&&net.isHost){ask=foeAsk=false;hostToss()}}
const num=(o,...k)=>o&&typeof o==='object'&&k.every(q=>Number.isFinite(o[q]));
// ---------- pausing for both ----------
// either player leaving the window or opening the menu stops the match on both screens; it restarts after a short count
let away=false,foeHold=false,sent=false,back=0,gc=0;const inMatch=()=>!!(G1||toss)&&ph!=='over'&&ph!=='menu',held=()=>inMatch()&&(paused||away||foeHold||back>0);
function syncHold(){const h=paused||away;if(h!==sent&&!solo&&net.live){sent=h;send({k:'hold',v:h})}if(inMatch())back=1.5;holdUI()}
function setAway(v){if(v===away)return;away=v;if(v&&run&&run.down&&!run.rel&&!iBat()){run.down=false;run.up=RUNUP;run.fl={s:1.2,sx:0}}/* the bowler let go by leaving: bowl a plain straight one */syncHold()}
let holdWas='';function holdUI(){const on=held()&&!paused,t=!on?'':away?'Paused|Click here to carry on':foeHold?names[other(me)]+' stepped away|Paused until they are back':'Get ready|';if(t!==holdWas){holdWas=t;const [a,b]=t.split('|');$('#hold').hidden=!on;if(on){$('#hold b').textContent=a;$('#hold span').textContent=b}}
  const T=away&&!solo&&inMatch()?names[other(me)]+' is waiting':'Gully Cricket';if(document.title!==T)document.title=T}
addEventListener('blur',()=>setAway(true));addEventListener('focus',()=>{if(!document.hidden)setAway(false)});document.addEventListener('visibilitychange',()=>setAway(document.hidden||!document.hasFocus()));addEventListener('pagehide',()=>setAway(true));addEventListener('pageshow',()=>{if(!document.hidden)setAway(false)});addEventListener('pointerdown',()=>setAway(false),true);
function onMsg(m){
  if(m.k==='hold'){foeHold=net.away=!!m.v;if(inMatch())back=1.5;holdUI();return}
  if(m.k==='cfg'&&!net.isHost){ask=foeAsk=false;startToss([1,2,5].includes(m.o)?m.o:2,m.s|0)}
  else if(m.k==='call'&&toss&&toss.caller!==me&&(m.c==='H'||m.c==='T'))call2(m.c);else if(m.k==='res'&&toss&&!net.isHost)flip(m.r==='H'?'H':'T');
  else if(m.k==='pick'&&toss&&toss.win!==me){if(toss.st!=='pick')landed();pick(m.c==='bat'?'bat':'bowl',1)}
  else if(m.k==='rdy')foeRdy=m.i|0;else if(m.k==='again'){foeAsk=true;if(!ask)$('#ot').textContent+=' '+net.foe+' wants a rematch.';both()}
  else if(!G1)return;else if(m.k==='run'&&iBat()&&(ph==='wait'||ph==='aim')){if(FIELDS[m.f])setField(m.f);startRun()}
  else if(m.k==='fld'&&iBat()&&FIELDS[m.f]&&ph!=='live')setField(m.f);
  else if(m.k==='del'&&iBat()&&num(m.d,'tx','tz','pace','curl','spin','seed')){const d=m.d;if(ph!=='run')startRun();run.t=Math.max(run.t,.9);release({tx:clamp(d.tx,-1.6,1.6),tz:clamp(d.tz,-11,-.9),pace:clamp(d.pace,11,29),curl:clamp(d.curl,-1,1),spin:clamp(d.spin,0,1),seed:d.seed|0},1)}
  else if(m.k==='sw'&&!iBat()&&ball&&num(m.s,'x','y','t'))ball.swing={x:clamp(m.s.x,-1.3,1.3),y:clamp(m.s.y,0,1.8),t:m.s.t,loft:!!m.s.loft,steer:clamp(+m.s.steer||0,-1,1)};
  else if(m.k==='go'&&!iBat()&&ball)goQ.push(m.n|0);else if(m.k==='lead'&&Number.isFinite(m.v))inbox.lead=clamp(m.v,0,1);else if(m.k==='cend')inbox.cend=!!m.c;else if(m.k==='trial')inbox.trial=!!m.y;
  else if(m.k==='meet'&&!iBat()&&ball&&Number.isFinite(m.n)&&(!m.h||(num(m.h.v,'x','y','z')&&num(m.h.p,'x','y','z')&&num(m.h.w,'x','y','z'))))remote={n:m.n|0,h:m.h};
  else if(m.k==='done'&&!iBat()&&m.i===ballNo&&m.r){late={runs:clamp(m.r.runs|0,0,12),dbl:!!m.r.dbl,out:!!m.r.out,wide:!!m.r.wide,how:String(m.r.how).slice(0,20),at:gc}}}
function call2(c){toss.call=c;tossUI(names[toss.caller]+' called '+(c==='H'?'heads':'tails'),[]);if(net.isHost)flip(Math.random()<.5?'H':'T')}
function setField(f){field=f;kinds();men.forEach((m,i)=>{m.at={x:FIELDS[f][i][0],z:FIELDS[f][i][1]}})}

// ---------- words on screen ----------
function banner(t,s,out){const b=$('#big'),q=$('#sub');b.className=q.className='';void b.offsetWidth;b.textContent=t;q.textContent=s||'';b.className='on'+(out?' out stay':'');q.className='on'}
let tagT;function tag(t){const e=$('#tag');e.textContent=t;e.className='on';clearTimeout(tagT);tagT=setTimeout(()=>e.className='',1700)}
function hud(){if(!G1)return;const S=cur(),L=lim(),o=n=>Math.floor(n/6)+'.'+n%6;$('#sn').textContent=names[batSide()]+' batting';$('#sr').textContent=S.r+'/'+S.w;$('#so').textContent=G1.inn>1?'One-ball shootout':`Over ${o(S.b)} of ${G1.overs}`;const n=G1.inn%2?G1.inns[G1.inn-1].r+1-S.r:0;const lb=L.b-S.b,w=names[batSide()],nd=$('#need');nd.hidden=!(n>0&&lb>0);if(!nd.hidden){nd.children[0].textContent=`${w} ${w==='You'?'need':'needs'} ${n}`;nd.children[1].textContent=`from ${lb} ${lb===1?'ball':'balls'}`}
  let c=0;const l=[];for(let i=S.log.length-1;i>=0;i--){const x=S.log[i]==='wd'||S.log[i]==='TB';if(!x&&c===((S.b-1)%6)+1&&S.b)break;if(!x)c++;l.unshift(S.log[i])}$('#log').replaceChildren(...l.slice(-9).map(v=>{const e=document.createElement('li');e.textContent=v===0?'•':v;e.className=v==='W'?'W':v>=4?'b':'';return e}))}
function hint(){let t='';if(G1&&iBat()&&ph==='live'&&ball&&ball.phase==='hit'&&!ball.thrown&&!(ball.held>0)&&ball.after>.15)t=ball.leg?(ball.prog>.45&&!ball.want?(touch?'Tap RUN again for another':'Click again for another'):''):touch?'Tap RUN to take a run':'Click or press W to run';if(G1&&(ph==='wait'&&pt>-.4||ph==='aim'||ph==='run'||ph==='live'&&ball&&ball.phase==='bowl')){const n=cur().b;if(iBat())t=!solo&&foeRdy<ballNo?'Waiting for '+net.foe:n<4||ph==='aim'?touch?'Drag to put the bat in line with the ball. HIT along the ground, LOB over the top':'The bat follows your mouse. Left click: along the ground. Right click or Space: lob it. Hold A or D to aim.':'';else if(!solo&&foeRdy<ballNo)t='Waiting for '+net.foe;else if(ph==='run')t=run.rel?'':'Flick up and let go in the green';else if(touch)t='Drag to pick the spot. Hold BOWL, flick up. Angle it to '+(kind?'spin':'swing');else t=kind?'Point, hold the button, flick up at an angle to turn it':'Point, hold the button, flick up. Harder is faster, an angle makes it swing'}if($('#hint').textContent!==t)$('#hint').textContent=t}

// ---------- controls ----------
const ray=new THREE.Raycaster(),mouse=new THREE.Vector2(),hitP=V(),pBat=new THREE.Plane(V(0,0,1),.82);let mark={x:0,z:-4.5};
function point(){ray.setFromCamera(mouse,cam);if(!G1)return;if(iBat()){if(touch){aim.x=clamp(mouse.x*1.1,-1.15,1.15);aim.y=clamp(.65+mouse.y*.75,.12,1.55)}else if((ph==='wait'||ph==='aim'||ph==='run'||ph==='live')&&ray.ray.intersectPlane(pBat,hitP)){aim.x=clamp(hitP.x,-1.15,1.15);aim.y=clamp(hitP.y,.12,1.55)}}else if(ph==='wait'||ph==='aim'){
  // the pitch looks short from the bowler's end, so half the screen covers its whole length
  mark.x=clamp(-mouse.x*2.4,-.95,.95);mark.z=clamp(lerp(-9,-1.5,(mouse.y+.8)/1.1),-9,-1.5)}}
const cv=$('#c');cv.addEventListener('contextmenu',e=>e.preventDefault());
const flickPt=e=>{if(!(run&&run.down&&ph==='run'&&!iBat()))return;const l=e.getCoalescedEvents?e.getCoalescedEvents():[];for(const q of l.length?l:[e])run.pts.push([q.timeStamp,q.clientX/innerHeight,q.clientY/innerHeight])};
cv.addEventListener('pointermove',e=>{if(e.pointerType==='touch'){if(drag&&drag.id===e.pointerId){const m=Math.min(innerWidth,innerHeight)*.62;mouse.set(clamp(drag.mx+(e.clientX-drag.x)/m,-1,1),clamp(drag.my-(e.clientY-drag.y)/m,-1,1))}return}at(e);flickPt(e)});
const at=e=>mouse.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);let drag=null;
cv.addEventListener('mousedown',e=>{if(touch||paused||!G1||!iBat())return;at(e);point();swing(e.button===2)});
cv.addEventListener('pointerdown',e=>{snd.start();const t=e.pointerType==='touch';if(t!==touch)setTouch(t);if(paused||!G1)return;
  // on a phone, the left thumb drags the bat or the landing spot from wherever it is
  if(t){if(!drag){drag={id:e.pointerId,x:e.clientX,y:e.clientY,mx:mouse.x,my:mouse.y};cv.setPointerCapture(e.pointerId)}return}
  at(e);if(iBat())return;
  if(e.button===2){kind=1-kind;kinds();return}if(ph==='aim'&&e.button===0){cv.setPointerCapture(e.pointerId);point();startRun();run.pts.push([e.timeStamp,e.clientX/innerHeight,e.clientY/innerHeight])}});
const dropDrag=e=>{if(drag&&drag.id===e.pointerId)drag=null};cv.addEventListener('pointerup',dropDrag);cv.addEventListener('pointercancel',dropDrag);
for(const [id,l] of [['#hit',false],['#lob',true]])$(id).addEventListener('pointerdown',e=>{e.preventDefault();snd.start();swing(l)});
$('#run').addEventListener('pointerdown',e=>{e.preventDefault();snd.start();doRun()});$('#trial button').onclick=()=>trialAns(true);
{const b=$('#ball');b.addEventListener('pointerdown',e=>{e.preventDefault();snd.start();if(ph!=='aim'||iBat()||paused)return;b.setPointerCapture(e.pointerId);startRun();run.pts.push([e.timeStamp,e.clientX/innerHeight,e.clientY/innerHeight])});
  b.addEventListener('pointermove',e=>flickPt(e));b.addEventListener('pointerup',e=>letGo(e));b.addEventListener('pointercancel',e=>letGo(e))}
for(const q of ['#pad','#hud'])$(q).addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('gesturestart',e=>e.preventDefault());document.addEventListener('dblclick',e=>e.preventDefault());
const letGo=e=>{if(ph==='run'&&run&&run.down&&!iBat()&&e.button!==2){run.down=false;run.up=run.t;run.fl=flickOf(run.pts)}};cv.addEventListener('pointerup',letGo);cv.addEventListener('pointercancel',letGo);
// fastest stretch of the mouse in the last quarter second: screen heights per second, and how sideways it went
function flickOf(p){let best=0,sx=0;const n=p.length,end=n?p[n-1][0]:0;for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const dt=(p[j][0]-p[i][0])/1000;if(dt<.03||dt>.13||end-p[j][0]>260)continue;const up=p[i][2]-p[j][2],dx=p[j][1]-p[i][1],s=Math.hypot(up,dx)/dt;if(up>0&&s>best){best=s;sx=dx/Math.hypot(up,dx)}}return{s:best,sx}}
function bowlNow(){const f=run.fl||flickOf(run.pts),off=Math.abs(run.up??run.t)-RUNUP,on=Math.abs(off)<.1,pow=f.s<.25?.45:clamp((f.s-.25)/3.2,0,1),wild=Math.max(0,(f.s-4.2)/5),g=gauss,er=(on?.035:.07+Math.min(.12,Math.abs(off)*.16))+Math.min(.25,wild*.3);run.note=on?'Right on the line':off<0?'Early':'Late';
  const curl=clamp(-f.sx*1.7,-1,1)*(f.s<.25?0:1);release({tx:clamp(mark.x+g()*er,-1.5,1.5),tz:clamp(mark.z+g()*er*3.2,-10,-1),pace:kind?13.2+pow*4.3+(on?.3:0):18.2+pow*7.6+(on?.9:-.4),curl,spin:kind?.9:0,seed:Math.random()*2**31|0})}
const keys={};addEventListener('keydown',e=>{if(e.target.tagName==='INPUT')return;const k=e.key.toLowerCase();if(k==='escape'&&G1&&ph!=='over'){pause(!paused);return}if(paused||held())return;keys[k]=1;if(e.repeat)return;if(k===' '&&G1&&iBat()){e.preventDefault();swing(true)}if((k==='w'||k==='arrowup')&&G1)doRun();if(k==='t'&&ph==='trial'&&iBat())trialAns(true);if((k==='a'||k==='d')&&ph==='chase')tapRun();if(k==='1'||k==='2'){kind=k-1;kinds()}if(k==='f')cycle();if(k==='m')snd.set(snd.vol?0:.8)});addEventListener('keyup',e=>keys[e.key.toLowerCase()]=0);addEventListener('blur',()=>{for(const k in keys)keys[k]=0});
function cycle(){if(!G1||iBat()||ph==='live'||ph==='run')return;const k=Object.keys(FIELDS);setField(k[(k.indexOf(field)+1)%3]);send({k:'fld',f:field});snd.click()}
function pause(v){paused=v;syncHold();show('#set',v);$('#sh').textContent='Paused';$('#v1').value=snd.vol;$('#v2').value=snd.street;if(v)$('#res').focus();else document.activeElement.blur()}

// ---------- each frame ----------
const camP=V(3,2.6,3),camL=V(0,1.2,-10);let fov=48,wantFov=48;
function events(){for(const e of ball.ev.splice(0)){const far=clamp(-e.z/45,0,1),pan=e.x/6*(iBat()||ball.phase==='hit'?1:-1);
  if(e.k==='swing')snd.swish(e.s.loft);
  else if(e.k==='hit'){const h=e.h;snd.bat(h.q,h.edge,0);stop=h.edge?.02:.035+h.q*.06;shake=calm?0:h.edge?.1:.18+h.q*.55;if(!h.edge)wide=h.q*5;world.puff(e.x,e.y,e.z,h.edge?3:5+Math.round(h.q*8),h.q>.8?0xffe27a:0xfff6df,.07,2.4);if(iBat()||solo){const a=Math.abs(h.te);if(iBat())tag(h.edge?'Edged':h.block?'Blocked':(a<.28?h.q>.8?'Middled!':'Good timing':h.te>0?'Early':'Late')+`\n${Math.round(h.speed*3.6)} km/h`)}hitAt=performance.now()}
  else if(e.k==='ground'){snd.ground(e.s,e.t,pan,far);if(e.s>1.2)world.puff(e.x,.05,e.z,e.s>4?5:3,e.t==='wet'?0xb9d3dc:0xe3cfae,.08,.8)}
  else if(e.k==='wall'){snd.wall(e.s,e.t,pan,far);if(e.t==='cow'){life.cowHit();tag('Moo')}else if(e.t==='wall'&&e.s>2)life.on(e.s>9?'wallbang':'near',e);if(e.s>3)world.puff(e.x,e.y,e.z,4,0xfff0d0,.12,.9)}
  else if(e.k==='stumps'){snd.stumps();blast(e);slow=1.15;shake=calm?0:.6;cut=e.far?{p:V(1.9,.8,-14.2),l:V(-.1,.6,-17.2),t:0,f:44}:{p:V(1.75,.62,-2.5),l:V(0,.55,.3),t:0,f:42};world.puff(e.x,.3,e.far?-17:0,6,0xe3cfae,.12,1.4)}
  else if(e.k==='bonus'){snd.coin();tag('Target! Runs doubled')}else if(e.k==='home'){snd.click();tag(ball.runs+(ball.runs===1?' run':' runs'))}else if(e.k==='throw')snd.swish(false)
  else if(e.k==='glass'){snd.glass(pan);world.smash(e.w,e.s);const w=WINDOWS[e.w];cut={p:V(w.s*(HALF-4.6),w.y+.4,w.z+3.6),l:V(w.s*HALF,w.y+.75,w.z),t:-.35,f:44};life.scoldStart(e.w);life.on('glass',e)}
  else if(e.k==='catch'||e.k==='gather'){snd.catch();holdB=ball.holder;if(e.k==='catch')slow=.35}
  else if(e.k==='drop'){snd.catch();tag('Dropped!');life.on('drop',e)}else if(e.k==='misfield')snd.catch();
  else if(e.k==='dead'){if(solo||iBat()){send({k:'done',i:ballNo,r:ball.res});finish(ball.res)}}}}
let hitAt=0,stT=0;
function live(dt){relT+=dt;
  if(!iBat()&&solo&&botPlan&&ball.t>=botPlan.t&&!ball.swing)ball.setSwing({x0:shown.x,y0:shown.y,...botPlan});
  acc+=dt*scale*(ball.phase==='bowl'?rate:1);let n=0;while(acc>=DT&&n++<60){acc-=DT;
    if(ball.remote&&ball.phase==='bowl'){if(!remote&&ball.b.p.z+ball.b.v.z*DT*1.02>=HOLDZ){acc=0;break}if(remote&&remote.h&&ball.n+1>=remote.n){ball.n=remote.n;ball.apply(remote.h);ball.rest(ball.b.p.z-.01);remote=null;continue}}
    if(!iBat()&&solo&&botPlan&&!ball.swing&&ball.t>=botPlan.t)ball.setSwing({x0:shown.x,y0:shown.y,...botPlan});
    if(ball.phase==='hit'){if(ball.remote&&goQ.length&&ball.n>=goQ[0]&&!ball.leg){goQ.shift();ball.go()}else if(ball.remote&&goQ.length&&ball.n>=goQ[0]&&ball.prog>.45){goQ.shift();ball.go()}if(solo&&!iBat()&&ball.n%12===0&&botRun(ball,[.4,.22,.1][level]))ball.go()}
    ball.step();if(ball.met&&!ball.told&&iBat()){ball.told=true;const h=ball.hitInfo;send({k:'meet',n:ball.n,h:h&&{block:h.block,v:h.v,w:h.w,p:h.p,q:h.q,edge:h.edge,te:h.te,u:h.u,speed:h.speed}})}}
  events();if(late&&ph==='live'&&(ball.res||gc-late.at>2.2))finish(late)}
// the bat follows the mouse; this same position is what the ball is checked against
function trackBat(dt){if(!G1)return;const src=ball&&ball.swing?ball.swing:iBat()?aim:solo?(ball?{x:lerp(shown.x,ball.see.x,.12),y:.55}:{x:0,y:.55}):foeAim,k=damp(iBat()?60:18,dt);shown.x+=(src.x-shown.x)*k;shown.y+=(src.y-shown.y)*k;
  if(ball&&!ball.remote)ball.bat=shown}
const damp=(k,dt)=>1-Math.exp(-k*dt);
function frame(dt,now){
  if(held()){if(!paused&&!away&&!foeHold)back-=dt;holdUI();if(held()){draw(0,now);return}}else back=0;
  gc+=dt;
  pt+=dt;if(stop>0){stop-=dt;scale=.04}else if(slow>0){slow-=dt;scale=slow>.25?.16:lerp(1,.16,slow/.25)}else scale=1;
  const sg=(keys.a||keys.arrowleft?-1:0)+(keys.d||keys.arrowright?1:0);steer+=(sg-steer)*damp(22,dt);
  if(ph==='toss')tossTick(dt);
  if(ph==='wait'&&pt>=0&&(solo||(foeRdy>=ballNo&&myRdy===ballNo))){ph='aim';pt=0}
  if(ph==='aim'&&solo&&iBat()&&pt>.9)startRun();
  if(ph==='run'){run.t+=dt;if(iBat()){if(solo&&run.t>=RUNUP)release(botBall(level))}else if((!run.down&&run.t>=RUNUP-.2)||run.t>1.62)bowlNow()}
  else if(run&&run.rel)run.t+=dt*scale;
  if(G1)point();trackBat(dt);
  if(ball&&(ph==='live'||ph==='dead'))live(dt);
  if(ph==='dead'&&pt>deadT)post();if(ph==='chase')chaseTick(dt);
  if(ph==='trial'){if(iBat()){if(pt>3.2)trialAns(false)}else if(solo){if(pt>1)trialAns(Math.random()<.5)}else if(inbox.trial!==undefined)trialAns(inbox.trial);else if(pt>15)trialAns(false)}
  if(G1&&iBat()&&!solo&&(stT+=dt)>.05){stT=0;net.state([+aim.x.toFixed(3),+aim.y.toFixed(3)])}
  draw(dt,now)}
function tossTick(dt){const T=toss;if(!T)return;T.t+=dt;if(T.st==='up'){const k=1-Math.exp(-T.t*3.2);coin.position.set(0,.9+1.05*k+Math.sin(T.t*2)*.04,-5.2);coin.rotation.x+=dt*(20*Math.exp(-T.t*.8)+7)}else if(T.st==='down'){const k=Math.min(1,T.t/.62),e=T.res==='H'?0:Math.PI;if(T.from===undefined){T.from=coin.rotation.x;T.to=Math.ceil((T.from+9-e)/6.28319)*6.28319+e;T.y=coin.position.y}coin.position.y=lerp(T.y,.035,k*k);coin.rotation.x=lerp(T.from,T.to,k);if(k===1&&!T.snd){T.snd=1;snd.coinLand()}if(T.t>1.25)landed()}}
function people(dt,sdt,now){if(WIN){if(ph==='over'){winTick(dt,now);return}endWin()}
  const B=batter[G1?batSide():0],O=batter[G1?other(batSide()):1],b=ball&&ball.b.p;
  if(ph==='toss'||!G1){batter[0].move(-1.05,-5.6,.9,0,dt,{stand:1,look:coin.position.clone()});batter[1].move(1.05,-5.6,-.9,0,dt,{stand:1,look:coin.position.clone()});if(!G1&&ph==='menu'){batter[0].move(-1.6,-6.2,.35,0,dt,{stand:1});batter[1].move(1.9,-9.5,-.3,0,dt,{stand:1})}bat.visible=false}
  else{// batter
    bat.visible=ph!=='chase'&&!(CH&&ph==='trial');const st=ball&&ball.swing?ball.t-ball.swing.t:-1,ready=ball?clamp(ball.t/.3,0,1):run?clamp((run.t-.55)/.5,0,1)*.35:0,p=batPose(shown,ph==='run'||ph==='live'||ph==='dead'?ready:0,ball&&ball.swing,st);
    const cr=clamp((shown.y-.85)/.2,0,1),sw=st>0?clamp(st/TC,0,1)*(1-clamp((st-.8)/.4,0,1)):0,bx=shown.x-.6-cr*.22,low=clamp((.55-shown.y)/.5,0,1);setBat(bat,p);const g=p.d,hL=p.h.clone().addScaledVector(g,.05),hR=p.h.clone().addScaledVector(g,.15);
    const rz=ball&&ball.phase==='hit'&&(ball.leg||ball.runs||ball.side)?ball.runZ:null;
    if(ph==='chase'||(CH&&ph==='trial')){}else if(rz!==null){const to=ball.leg?(ball.side?0:Math.PI):(ball.side?0:Math.PI),k=clamp((ball.runs+ball.prog)*5,0,1),x=lerp(bx,LANE,k),sp=ball.leg?6.5:0,F=Math.cos(to);B.move(x,rz,to,sp*scale,dt,{stand:1,look:b?V(b.x,b.y,b.z):undefined});if(!ball.leg||true){const H=B.arm[1][2].position;setBat(bat,{h:H.clone(),d:V(0,ball.leg?.35:-.8,F*(ball.leg?1:.5)).normalize(),n:V(1,0,0)})}if(ball.leg&&Math.sin(B.ph)*(B.ls||1)<0){B.ls=-(B.ls||1);snd.step(.5,0)}}else
    B.pose({x:bx+.1*sw,z:BATZ+.12-.34*sw,yaw:Math.PI/2,twist:sw*.95-.15*ready,crouch:.12+.17*low+.05*ready+.05*sw,lean:.24+.16*low,tilt:.1*sw,hands:[hL,hR],elbow:[V(.3,.1,-1),V(-.4,-.3,1)],look:b&&ph==='live'?V(b.x,b.y,b.z):V(.4,1.4,-16),feet:[V(bx-.02,0,BATZ-.24-.24*sw),V(bx+.02,0,BATZ+.27)],turn:[.35+.5*sw,0]});
    // bowler
    const t=run?run.t:0,F=ph==='wait'||ph==='aim'||!run?null:run,ez=t=>-28+(28-17.15)*clamp(t/RUNUP,0,1)**1.12;let z=F?F.rel?ez(Math.min(F.rel,RUNUP))+Math.max(0,F.rel-RUNUP)*.8:ez(t)+Math.max(0,t-RUNUP)*.8:-28;
    if(!F){O.move(.7,-28,0,0,dt,{stand:1,look:V(0,.8,0)});if(!ball)hold.copy(O.arm[1][2].position)}
    else if(!F.rel){const sp=t<RUNUP?8:1,near=clamp((t-RUNUP+.3)/.3,0,1);O.x0=z;const a=-2.6+near*1.5,sh=V(.7-.2,1.3,z);O.move(.7,z,0,sp,dt,near>0?{hands:[V(.95,lerp(1.1,1.75,near),z+.35),V(.46,1.24+Math.cos(a)*-.5,z-Math.abs(Math.sin(a))*.5)],lean:-.06*near+.2*(1-near)}:{});hold.copy(O.arm[1][2].position);if(Math.sin(O.ph)*(O.ls||1)<0){O.ls=-(O.ls||1);if(t<RUNUP)snd.step(iBat()?.35:.7,.1)}}
    else{const u=F.t-F.rel;if(u<.75){const a=clamp(u/.26,0,1),q=Math.PI*.5-a*2.6,zz=z+Math.min(u*3.4,1.5),sh=V(.5,1.3,zz);O.pose({x:.7+u*.35,z:zz,yaw:-.1,twist:.5-a*1.1,lean:.12+.5*Math.sin(Math.min(1,u/.5)*Math.PI*.6),crouch:.06+.1*a,hands:[V(1,lerp(1.6,.85,a),zz+.25-.5*a),V(.47-a*.0+a*.3,1.42+Math.sin(q)*.54,zz+Math.cos(q)*.54)],feet:[V(.76,0,z+.5),V(.62,.02+.25*Math.sin(clamp(u/.6,0,1)*3.14),z-.45+clamp(u/.6,0,1)*1.7)]});O.lx=.7+u*.35;O.lz=zz}else O.move(O.lx,O.lz,0,0,dt,{stand:1,look:b?V(b.x,b.y,b.z):undefined})}}
  men.forEach((m,i)=>{m.g.visible=ph!=='chase';const f=ball&&ball.f[i],a=m.at||{x:FIELDS.Balanced[i][0],z:FIELDS.Balanced[i][1]};m.cx??=a.x;m.cz??=a.z;if(f&&ball.phase==='hit'){const sp=ball.res&&ph==='dead'?0:f.run,yaw=sp>.6?Math.atan2(f.dx,f.dz):b?Math.atan2(b.x-f.x,b.z-f.z):0;m.cx=f.x;m.cz=f.z;const near=b&&Math.hypot(b.x-f.x,b.z-f.z)<1.15&&b.y<2.3&&!(holdB&&holdB!==f),h=near?V(b.x,Math.max(.08,b.y),b.z):null,o={look:b?V(b.x,b.y,b.z):undefined};if(h){const s=V(Math.cos(yaw),0,-Math.sin(yaw)).multiplyScalar(.05);if(holdB===f){const y=ball.res&&ball.res.out?1.75:1.05;h.set(f.x+Math.sin(yaw)*.3,lerp(b.y,y,clamp(pt*3,0,1)),f.z+Math.cos(yaw)*.3);m.hand=h}o.hands=[h.clone().add(s),h.clone().sub(s)];if(b.y<.6&&holdB!==f){o.crouch=.38;o.lean=.6}}m.move(f.x,f.z,yaw,sp*scale,dt,o)}
    else{const dx=a.x-m.cx,dz=a.z-m.cz,d=Math.hypot(dx,dz),sp=d>.05?Math.min(3.2,d*3):0;if(d>.02){m.cx+=dx*Math.min(1,sp*dt/d);m.cz+=dz*Math.min(1,sp*dt/d)}m.move(m.cx,m.cz,sp>.6?Math.atan2(dx,dz):Math.atan2(-m.cx,-m.cz),sp,dt,{stand:ph==='menu'||ph==='toss'||ph==='over'})}});
  if(ph==='live'||ph==='dead')life.scoldTick(dt,now)}
const hold=V();
function view(dt){let P=V(),L=V(),k=5;wantFov=48;const b=ball&&ball.b.p;
  if(ph==='menu'||!G1&&ph!=='toss'){const t=performance.now()/9000;P.set(2.4+Math.sin(t)*.5,1.75,1.6);L.set(-.3,2.1,-14);k=2}
  else if(ph==='toss'){P.set(0,1.25,-1.9);L.set(0,toss&&toss.st!=='up'?.45:1.4,-5.4);k=3.5;if(toss&&toss.st!=='up'&&toss.t>.35){P.set(0,1.55,-3.9);L.set(0,.0,-5.3)}}
  else if(WIN&&ph==='over'){const u=WIN.t,a=calm?0:Math.sin(u*.32)*.42;P.set(WX+Math.sin(a)*4.6,1.15+Math.min(.5,u*.12),WZ+Math.cos(a)*4.6);L.set(WX+.3,lerp(2,1.5,clamp((u-2.6)/.8,0,1)),WZ-1);wantFov=lerp(40,50,clamp(u/2.5,0,1));k=WIN.cam?6:99;WIN.cam=1}
  else if(ph==='chase'&&CH&&CH.view){P.copy(CH.view.p);L.copy(CH.view.l);wantFov=CH.view.f;k=CH.on?14:99;CH.on=1}
  else if(cut&&(cut.t+=dt)>0){P.copy(cut.p);L.copy(cut.l);wantFov=cut.f;k=cut.on?3:99;cut.on=1}
  else if(ball&&ball.phase==='hit'&&(iBat()||relT>0)){const up=clamp((-b.z-6)/34,0,1),e=up*up*(3-2*up);P.set(clamp(b.x*.2,-1,1)+.5*e,2.1+e*3.6,3.9);L.set(b.x*.6*(.4+e*.6),Math.max(.8,b.y*.6),Math.min(b.z*.8,-8));k=ball.after<.05?2:3.6;if(!iBat()&&!ball.cutBat){ball.cutBat=1;k=99}wantFov=lerp(50,33,e)}

  else if(iBat()){P.set(shown.x*.22+.16,1.98,3.75);L.set(.1+shown.x*.1,.98,-9);if(ph==='live')wantFov=45;if(!cam.was)k=99}
  else{const z=run&&!run.rel?clamp(run.t/RUNUP,0,1):run?1:0,q=z*z*(3-2*z);P.set(-.7,lerp(3.3,3,q),lerp(-35.6,-23.6,q));L.set(-.05,.55,-3.2);wantFov=lerp(23,28,q);k=z?9:5;if(cam.was!==2)k=99}
  cam.was=G1?cut&&cut.t>0?3:ball&&ball.phase==='hit'?3:iBat()?1:2:0;
  const d=damp(k,dt);if(k>90){camP.copy(P);camL.copy(L);fov=wantFov}else{camP.lerp(P,d);camL.lerp(L,damp(k*1.5,dt));fov+=(wantFov-fov)*damp(5,dt)}
  shake*=Math.exp(-9*dt);wide*=Math.exp(-7*dt);cam.position.copy(camP);cam.position.y=Math.max(.35,cam.position.y);const T=performance.now()/1000;cam.position.x+=Math.sin(T*71)*shake*.05;cam.position.y+=Math.sin(T*83+1)*shake*.05;cam.lookAt(camL);cam.rotation.z+=Math.sin(T*61)*shake*.012;const f=fov+wide*(1)+(cam.aspect<1.3?(1.3-cam.aspect)*26:0);if(Math.abs(cam.fov-f)>.01){cam.fov=f;cam.updateProjectionMatrix()}
  world.focus(0,b&&ball.phase==='hit'?clamp(b.z+2,-44,-6):-6)}
const lastB=V(),rq=new THREE.Quaternion();
function draw(dt,now){if(dt){people(dt,dt*scale,now);stepStumps(dt*scale);world.tick(dt*(slow>0?scale:1),now);life.tick(dt,now,{ph,ball,iBat:iBat(),camPos:cam.position,cam});view(dt)}
  const S=G1&&ball&&!WIN,p=S?ball.b.p:null,on=G1&&ph!=='over';ballM.visible=blob.visible=!!(S||(on&&run)||(on&&(ph==='wait'||ph==='aim')));
  if(S){if(holdB){const m=men[ball.f.indexOf(holdB)];if(m&&m.hand)ballM.position.copy(m.hand)}else{const x=ball.held>0||ball.thrown||ball.res?0:Math.min(acc,DT);ballM.position.set(p.x+ball.b.v.x*x,p.y+ball.b.v.y*x,p.z+ball.b.v.z*x)}const w=ball.b.w,a=Math.hypot(w.x,w.y,w.z);if(a>1&&!holdB){rq.setFromAxisAngle(_v.set(w.x/a,w.y/a,w.z/a),Math.min(a,70)*dt*scale);ballM.quaternion.premultiply(rq)}}else ballM.position.copy(hold);
  blob.position.set(ballM.position.x,.012,ballM.position.z);blob.scale.setScalar(1+ballM.position.y*.22);blob.material.opacity=.55/(1+ballM.position.y*.5);
  // streak behind the ball
  const T=trail.p,q=ballM.position;if(S&&dt&&scale>.1&&!holdB){T.unshift(q.clone());if(T.length>14)T.pop()}else if(holdB&&T.length)T.pop();const A=trail.geometry.attributes,c=ball&&ball.phase==='hit'&&ball.hitInfo.q>.75?[1,.82,.2]:[1,1,.94];for(let i=0;i<20;i++){const u=T[Math.min(i,T.length-1)]||q,n=T[Math.min(i+1,T.length-1)]||q,d=_v.copy(u).sub(n),s=V().crossVectors(d,_d.copy(cam.position).sub(u)).normalize().multiplyScalar(.045*(1-i/14));if(!(s.length()>0))s.set(0,0,0);if(i>=T.length-1)s.set(0,0,0);for(const k of [0,1]){A.position.setXYZ(i*2+k,u.x+(k?-s.x:s.x),u.y+(k?-s.y:s.y),u.z+(k?-s.z:s.z));A.color.setXYZW(i*2+k,...c,Math.max(0,.55*(1-i/13)))}}A.position.needsUpdate=A.color.needsUpdate=true;trail.visible=!!S;
  const mineB=on&&iBat(),pre=ph==='wait'||ph==='aim'||ph==='run'||(ph==='live'&&ball&&ball.phase==='bowl');ring.visible=false;if(ring.visible){const s=ball&&ball.swing;ring.position.set(s?s.x:aim.x,s?s.y:aim.y,BATZ);ring.lookAt(cam.position)}
  spot.visible=on&&(mineB?ph==='live'&&ball&&ball.phase==='bowl'&&!ball.pitched:pre&&!(ball&&ball.pitched));if(spot.visible){const m=mineB?{x:ball.d.tx,z:ball.d.tz}:mark;spot.position.x=m.x;spot.position.z=m.z;mineB?spot.scale.setScalar(.8):spot.scale.set(1.25,2.7,1)}
  coin.visible=ph==='toss';document.body.classList.toggle('aim',!!(on&&!paused&&pre));document.body.classList.toggle('bowl',!!(on&&!iBat()&&pre&&ph!=='live'));document.body.classList.toggle('bat',!!(on&&iBat()&&pre));document.body.classList.toggle('running',!!(on&&iBat()&&((ph==='live'&&ball&&ball.phase==='hit')||(ph==='chase'&&!CH?.end))));
  if(on&&!iBat())$('#pin').style.left=clamp(run?(run.up??run.t)/1.62:0,0,1)*100+'%';hint();if(!mute)ren.render(scene,cam)}

// ---------- buttons ----------
const pickOne=(id,get,set)=>{const r=()=>{for(const b of $(id).children)b.setAttribute('aria-pressed',+b.dataset.v===get())};$(id).onclick=e=>{const b=e.target.closest('button');if(b){snd.start();snd.click();set(+b.dataset.v);r()}};r()};
pickOne('#lv',()=>level,v=>{level=v;save('gullyLv',v)});for(const q of ['#ov','#ov2'])pickOne(q,()=>overs,v=>{overs=v;save('gullyOvers',v);for(const b of document.querySelectorAll('#ov button,#ov2 button'))b.setAttribute('aria-pressed',+b.dataset.v===v)});pickOne('#kind',()=>kind,v=>{kind=v;kinds()});
$('#nm').value=store('gullyName','');const myName=()=>{const n=cleanName($('#nm').value,'Player');save('gullyName',$('#nm').value);return n};
$('#solo').onclick=()=>{snd.start();net.leave();solo=true;me=0;names=['You','Computer'];tossN=0;startToss(overs)};
$('#host').onclick=async e=>{snd.start();const b=e.currentTarget;$('#err').textContent='';b.disabled=true;b.textContent='Opening a room';try{const c=await net.host(myName());if(c){$('#code').textContent=c;show('#lobby',true);$('#menu').style.display='none'}}catch(x){$('#err').textContent=x.message}b.disabled=false;b.textContent='Host a room'};
$('#jf').onsubmit=async e=>{e.preventDefault();snd.start();const c=$('#cd').value.toUpperCase().replace(/[^A-Z]/g,''),b=e.target.querySelector('button');if(c.length!==5){$('#err').textContent='Room codes are 5 letters.';return}$('#err').textContent='';b.disabled=true;b.textContent='Joining';try{await net.join(c,myName())}catch(x){$('#err').textContent=x.message}b.disabled=false;b.textContent='Join'};
const WEB=location.protocol.startsWith('http');
{const c=(new URLSearchParams(location.search).get('room')||'').toUpperCase().replace(/[^A-Z]/g,'').slice(0,5);if(c.length===5){$('#cd').value=c;$('#jf label').textContent='Your friend\'s room code is filled in';$('#jf button').classList.add('go');$('#nm').focus()}}
const copier=(id,label,text)=>{let tm;$(id).onclick=async()=>{let t='Copied';try{await navigator.clipboard.writeText(text())}catch(e){t='Could not copy';getSelection().selectAllChildren($('#code'))}$(id).textContent=t;clearTimeout(tm);tm=setTimeout(()=>$(id).textContent=label,1500)}};
copier('#copy','Copy code',()=>$('#code').textContent);copier('#copyl','Copy link',()=>location.origin+location.pathname+'?room='+$('#code').textContent);show('#copyl',WEB);
$('#lback').onclick=$('#quit').onclick=$('#om').onclick=()=>toMenu();$('#res').onclick=()=>pause(false);$('#cog').onclick=()=>pause(true);$('#again').onclick=again;$('#fld').onclick=e=>{cycle();e.currentTarget.blur()};$('#v1').oninput=e=>snd.set(+e.target.value);$('#v2').oninput=e=>snd.setAir(+e.target.value);
let mute=0;const STEP=new URLSearchParams(location.search).has('step');let lt=0;const loop=t=>{gfx.calm=ph!=='live'&&ph!=='run';gfx.frame(t-lt);const dt=Math.min(.05,(t-lt)/1000||0);lt=t;if(dt)frame(dt,t/1000);requestAnimationFrame(loop)};
Promise.race([document.fonts.load('800 40px "Baloo Thambi 2"','Aதே'),new Promise(r=>setTimeout(r,2500))]).catch(()=>{}).then(()=>{build();party=new Party(scene);view(0);gfx.warm(scene,cam,world);party.stop();if(!STEP)requestAnimationFrame(loop);if(TEST)window.__g={gfx,step(n,dt=1/60){mute=1;for(let i=0;i<n;i++){lt+=dt*1000;if(i===n-1)mute=0;frame(dt,lt/1000)}},run(f,max=1200){for(let i=0;i<max;i++){mute=1;frame(1/60,(lt+=16.67)/1000);if(f()){mute=0;frame(1e-4,lt/1000);return i}}mute=0;return -1},ren,cam,world,net,snd,get life(){return life},doRun,envOf,botRun,get s(){return{held:held(),CH,env,trialUsed,ph,ball,G1,me,run,toss,rate,scale,ballNo,foeRdy,remote,names,field}},aim,mark,mouse,swing,release,startRun,startToss,call,pick,foresee,botBall,cam3:{camP,camL},batter,men,set level(v){level=v}}});
