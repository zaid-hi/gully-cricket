// The Chennai street. Everything is built from code: no downloaded models or photos.
const V=(x,y,z)=>new THREE.Vector3(x,y,z),COL=h=>new THREE.Color(h);
const ramp=(()=>{const t=new THREE.DataTexture(new Uint8Array([0,0,190,255]),4,1,THREE.RedFormat);t.minFilter=t.magFilter=THREE.NearestFilter;t.needsUpdate=true;return t})();
const toon=(c,o)=>new THREE.MeshToonMaterial({color:c,gradientMap:ramp,...o});
const INK=new THREE.MeshBasicMaterial({color:0x1b1430,side:THREE.BackSide});
INK.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=position+normalize(position==vec3(0.)?vec3(0.,1.,0.):normal)*.014;')};
const ink=m=>{const o=new THREE.Mesh(m.geometry,INK);o.userData.ink=1;m.add(o);return m};
// gathers many coloured shapes into one mesh, so the whole street is cheap to draw
class Heap{constructor(){this.p=[];this.n=[];this.c=[]}
  add(g,col,x=0,y=0,z=0,rx=0,ry=0,rz=0){g=g.index?g.toNonIndexed():g;const m=new THREE.Matrix4().compose(V(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),V(1,1,1)),P=g.attributes.position,N=g.attributes.normal,q=new THREE.Matrix3().getNormalMatrix(m),v=V(),c=COL(col);
    for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i).applyMatrix4(m);this.p.push(v.x,v.y,v.z);v.fromBufferAttribute(N,i).applyMatrix3(q).normalize();this.n.push(v.x,v.y,v.z);this.c.push(c.r,c.g,c.b)}return this}
  box(w,h,d,col,x,y,z,rx,ry,rz){return this.add(new THREE.BoxGeometry(w,h,d),col,x,y,z,rx,ry,rz)}
  cyl(r,r2,h,col,x,y,z,rx,ry,rz,n=14){return this.add(new THREE.CylinderGeometry(r,r2,h,n),col,x,y,z,rx,ry,rz)}
  mesh(o){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));const m=new THREE.Mesh(g,toon(0xffffff,{vertexColors:true,...o}));m.castShadow=m.receiveShadow=true;return m}}
function canvasTex(w,h,f){const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}
const plane=(w,h,tex,o)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),toon(0xffffff,{map:tex,transparent:true,polygonOffset:true,polygonOffsetFactor:-2,...o}));m.receiveShadow=true;return m};

function roadTex(){return canvasTex(1024,6000,(g,w,h)=>{const r=rngOf(5),sx=w/8.6,sz=h/57,X=x=>(x+4.3)*sx,Z=z=>(z+51)*sz;
  g.fillStyle='#b9a58f';g.fillRect(0,0,w,h);
  for(let i=0;i<900;i++){g.fillStyle=['#c4b19a55','#a8947f55','#cdbba255','#9c8a7844'][i%4];g.beginPath();g.ellipse(r()*w,r()*h,20+r()*120,10+r()*60,r()*3,0,7);g.fill()}
  for(let i=0;i<9000;i++){g.fillStyle=r()<.5?'#8b796a55':'#dccab255';g.fillRect(r()*w,r()*h,2+r()*3,2+r()*3)}
  // concrete slabs and side drains
  g.strokeStyle='#8f7d6b';g.lineWidth=5;for(let z=-48;z<5;z+=5.3){g.beginPath();g.moveTo(0,Z(z));g.lineTo(w,Z(z)+r()*8-4);g.stroke()}
  g.fillStyle='#8d7b6c';g.fillRect(0,0,.32*sx,h);g.fillRect(w-.32*sx,0,.32*sx,h);g.strokeStyle='#6d5c50';g.lineWidth=3;for(let z=0;z<h;z+=70){g.strokeRect(0,z,.32*sx,70);g.strokeRect(w-.32*sx,z,.32*sx,70)}
  // worn pitch
  const gr=g.createLinearGradient(0,Z(-17),0,Z(0));gr.addColorStop(0,'#d9c5a600');gr.addColorStop(.2,'#d9c5a6aa');gr.addColorStop(.9,'#d9c5a6aa');gr.addColorStop(1,'#d9c5a600');g.fillStyle=gr;g.fillRect(X(-1.1),Z(-18),2.2*sx,19*sz);
  const chalk=(x0,z0,x1,z1,lw=9)=>{for(let k=0;k<3;k++){g.strokeStyle='rgba(255,252,240,'+(.45+.2*r())+')';g.lineWidth=lw*(.6+r()*.5);g.setLineDash([30+r()*60,2+r()*7]);g.beginPath();g.moveTo(X(x0)+r()*4,Z(z0)+r()*4);g.lineTo(X(x1)+r()*4,Z(z1)+r()*4);g.stroke()}g.setLineDash([])};
  chalk(-1.3,-1.25,1.3,-1.25);chalk(-1.3,0,1.3,0,6);chalk(-1.3,-15.8,1.3,-15.8);chalk(-1.05,-1.25,-1.05,.3,6);chalk(1.05,-1.25,1.05,.3,6);
  LINES.forEach((l,i)=>{chalk(-3.9,-l,3.9,-l,12);g.save();g.translate(X(i%2?-2.8:2.8),Z(-l-1.5));g.scale(1,1.9);g.font='800 150px "Baloo Thambi 2",sans-serif';g.textAlign='center';g.fillStyle='rgba(255,252,240,.8)';g.fillText(i+1,0,30);g.restore()});
  // spots worth aiming at
  for(const q of PATCH){const x=X(q.x),z=Z(q.z),a=q.r*sx,b=q.r*sz;if(q.t==='wet'){g.fillStyle='#7d6c61cc';g.beginPath();for(let i=0;i<=20;i++){const t=i/20*6.283,k=.86+.16*Math.sin(t*3+1);g.lineTo(x+Math.cos(t)*a*k,z+Math.sin(t)*b*k)}g.fill();g.fillStyle='#a9c4cf88';g.beginPath();g.ellipse(x-a*.2,z-b*.2,a*.5,b*.3,.4,0,7);g.fill()}
    else if(q.t==='lid'){g.fillStyle='#5d5a66';g.beginPath();g.ellipse(x,z,a,b,0,0,7);g.fill();g.strokeStyle='#3d3a48';g.lineWidth=6;g.stroke();g.lineWidth=5;g.strokeStyle='#7d7a88';for(let i=-3;i<4;i++){g.beginPath();g.moveTo(x+i*a*.24,z-b*.62);g.lineTo(x+i*a*.24,z+b*.62);g.stroke()}}
    else{g.strokeStyle='#5b4a40';for(let i=0;i<6;i++){g.lineWidth=6-i*.6;let px=x,pz=z,t=i*1.05+r()*.5;g.beginPath();g.moveTo(px,pz);for(let k=0;k<4;k++){t+=(r()-.5)*1.1;px+=Math.cos(t)*a*.27;pz+=Math.sin(t)*b*.27;g.lineTo(px,pz)}g.stroke()}}}
  // kolams at the doorsteps
  for(const [kx,kz] of [[-3.1,-23.4],[3.1,-15.6],[-3.1,-35.5]]){g.save();g.translate(X(kx),Z(kz));g.strokeStyle='#fffdf4';g.lineWidth=5;for(let i=0;i<8;i++){g.rotate(Math.PI/4);g.beginPath();g.ellipse(34,0,30,14,0,0,7);g.stroke();g.beginPath();g.arc(66,0,7,0,7);g.stroke()}g.beginPath();g.arc(0,0,72,0,7);g.stroke();g.restore()}
})}
const sign=(lines,bg,fg,w=512,h=200)=>canvasTex(w,h,(g)=>{g.fillStyle=bg;g.fillRect(0,0,w,h);g.strokeStyle=fg;g.lineWidth=8;g.strokeRect(12,12,w-24,h-24);g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';lines.forEach(([t,s],i)=>{g.font='800 '+s+'px "Baloo Thambi 2",sans-serif';g.fillText(t,w/2,h*(i+.55)/lines.length+4,w-50)})});

class World{
  constructor(scene){this.s=scene;const H=new Heap(),r=rngOf(21);this.glass=[];
    scene.background=COL(0x8fd0ea);scene.fog=new THREE.Fog(0xbfe3ea,55,150);
    // sky
    const sky=new THREE.Mesh(new THREE.SphereGeometry(180,24,12),new THREE.MeshBasicMaterial({side:THREE.BackSide,fog:false,map:canvasTex(1024,512,(g,w,h)=>{const k=g.createLinearGradient(0,0,0,h);k.addColorStop(0,'#3f9fd8');k.addColorStop(.36,'#86cfe9');k.addColorStop(.5,'#ffe9c0');k.addColorStop(1,'#ffe9c0');g.fillStyle=k;g.fillRect(0,0,w,h);for(let i=0;i<16;i++){const x=r()*w,y=h*(.18+r()*.22),s=18+r()*26;g.fillStyle='#ffffffd8';for(let j=0;j<6;j++){g.beginPath();g.ellipse(x+(j-2.5)*s*.8,y-Math.sin(j/5*3.14)*s*.55,s,s*.62,0,0,7);g.fill()}g.fillStyle='#ffe3c388';g.fillRect(x-s*2.4,y+s*.35,s*4.8,s*.25)}})}));scene.add(sky);
    const road=new THREE.Mesh(new THREE.PlaneGeometry(8.6,57),toon(0xffffff,{map:roadTex()}));road.rotation.x=-Math.PI/2;road.position.set(0,0,-22.5);road.receiveShadow=true;scene.add(road);
    const far=new THREE.Mesh(new THREE.PlaneGeometry(260,260),toon(0xa9b98a));far.rotation.x=-Math.PI/2;far.position.y=-.06;scene.add(far);
    // houses
    const P=[['#2fa79b','#f4e3b2','#c4452f'],['#f2b134','#fff3d6','#27598f'],['#e58a8f','#fbe9d9','#6b3f7a'],['#7fb7d9','#fff6e4','#d1622b'],['#f0dcb4','#c4452f','#2b7a63'],['#a9cf8d','#fff3d6','#8a3b2c'],['#e9804f','#ffe8bd','#275c7a'],['#b69bd0','#fff2dc','#c99a22']];
    for(const s of [-1,1]){let z=6,i=s<0?0:3;while(z>-51){const d=Math.min(6.5+r()*3.2,z+51.5),c=P[i++%P.length],zc=z-d/2,X=x=>s*(HALF+x);
        H.box(6,ROOF-.5,d-.04,c[0],X(3),(ROOF-.5)/2,zc);H.box(.08,.95,d-.04,c[2],X(-.005),.475,zc);H.box(.2,.2,d,c[1],X(-.02),3.45,zc);H.box(.34,.16,d,c[1],X(-.05),ROOF-.55,zc);
        H.box(.18,.62,d-.04,c[1],X(.09),ROOF-.2,zc);for(let k=.5;k<d-.3;k+=.62)H.box(.06,.3,.3,c[0],X(-.02),ROOF-.2,z-k);
        if(r()<.75){const tx=X(2.2+r()),tz=zc+(r()-.5)*d*.4;H.cyl(.75,.75,1.2,r()<.5?'#2c2c38':'#e8b12f',tx,ROOF+.6,tz);H.cyl(.35,.75,.3,r()<.5?'#2c2c38':'#e8b12f',tx,ROOF+1.35,tz)}
        if(r()<.6)H.box(2.2,1.9,2.4,c[1],X(4),ROOF+.6,zc);
        H.cyl(.05,.05,ROOF-.6,'#d9d2c4',X(-.09),ROOF/2-.3,z-.25);z-=d}}
    // windows, with a pane that can break
    WINDOWS.forEach((w,i)=>{const X=x=>w.s*(HALF-x),sh=['#2b6f9c','#b6432f','#2f7f5b','#7a4a86'][i%4];H.box(.05,w.h+.2,w.w+.2,'#fff3dc',X(.01),w.y,w.z);H.box(.05,w.h,w.w,'#2a2440',X(.02),w.y,w.z);
      H.box(.5,.08,w.w+.5,'#efe3cb',X(.24),w.y+w.h/2+.22,w.z);H.box(.14,.07,w.w+.3,'#efe3cb',X(.07),w.y-w.h/2-.1,w.z);
      for(const k of [-1,1]){H.box(.05,w.h,.42,sh,X(.16),w.y,w.z+k*(w.w/2+.17),0,k*w.s*.5,0)}
      if(w.y>3){H.box(.18,.18,w.w,'#a34d2e',X(.12),w.y-w.h/2-.2,w.z);for(let k=0;k<5;k++)H.add(new THREE.IcosahedronGeometry(.13,0),k%2?'#4d9a4f':'#ef5d6f',X(.14),w.y-w.h/2-.04,w.z-w.w/2+.15+k*w.w/5)}
      const pane=new THREE.Mesh(new THREE.PlaneGeometry(w.w,w.h),new THREE.MeshBasicMaterial({map:this.paneTex??=canvasTex(256,256,(g)=>{const k=g.createLinearGradient(0,0,256,256);k.addColorStop(0,'#9adbe8');k.addColorStop(1,'#3f7fa6');g.fillStyle=k;g.fillRect(0,0,256,256);g.fillStyle='#ffffff66';g.beginPath();g.moveTo(40,256);g.lineTo(130,0);g.lineTo(175,0);g.lineTo(85,256);g.fill();g.strokeStyle='#fff3dc';g.lineWidth=14;g.strokeRect(0,0,256,256);g.beginPath();g.moveTo(128,0);g.lineTo(128,256);g.moveTo(0,128);g.lineTo(256,128);g.stroke()})}));pane.position.set(X(.06),w.y,w.z);pane.rotation.y=-w.s*Math.PI/2;scene.add(pane);this.glass.push(pane)});
    // doors with steps
    BOXES.filter(b=>b.t==='step').forEach((b,i)=>{const s=Math.sign(b.x),c=['#8a3b2c','#1f6f78','#6b3f7a'][i];H.box(.1,2.3,1.25,'#fff3dc',s*(HALF-.02),1.45,b.z);H.box(.1,2.12,1.02,c,s*(HALF-.05),1.4,b.z);for(const k of [-.25,.25])for(const y of [.95,1.85])H.box(.03,.7,.36,'#ffffff',s*(HALF-.1),y,b.z+k*1.0);H.box(b.w,b.h,b.d,'#b5533c',b.x,b.h/2,b.z);H.box(b.w+.04,.05,b.d+.04,'#e8d9bd',b.x,b.h,b.z)
      ;for(let k=0;k<7;k++)H.add(new THREE.SphereGeometry(.07,6,5),k%2?'#f6a21e':'#f7d23e',s*(HALF-.12),2.55-Math.sin(k/6*3.14)*.16,b.z-.55+k*1.1/6)});
    // scooters
    BOXES.filter(b=>b.t==='scooter').forEach((b,i)=>{const c=i?'#d8453b':'#3aa6a0',s=Math.sign(b.x),L=(dx,y,dz)=>[b.x+dx,y,b.z+dz];for(const k of [-.55,.55]){H.cyl(.24,.24,.12,'#2a2733',...L(0,.24,k),0,0,Math.PI/2);H.cyl(.12,.12,.14,'#d5d2ca',...L(0,.24,k),0,0,Math.PI/2)}
      H.box(.3,.34,.7,c,...L(0,.55,.38));H.add(new THREE.SphereGeometry(.24,12,8),c,...L(0,.5,.62));H.box(.28,.1,.72,'#33283a',...L(0,.78,.34));H.box(.3,.07,.5,c,...L(0,.3,-.12));H.box(.36,.62,.08,c,...L(0,.6,-.44),-.2);H.cyl(.03,.03,.6,'#444',...L(0,.85,-.5),-.25);H.box(.56,.05,.05,'#33283a',...L(0,1.05,-.44));H.add(new THREE.SphereGeometry(.1,10,8),'#fff2b8',...L(0,.98,-.56))});
    // tender coconut cart
    {const b=BOXES.find(q=>q.t==='cart');H.box(b.w,.12,b.d,'#8b5a35',b.x,.72,b.z);for(const k of [-.6,.6])for(const m of [-1,1]){H.cyl(.33,.33,.06,'#3a2d3a',b.x+m*.5,.33,b.z+k,0,0,Math.PI/2);H.cyl(.08,.08,.08,'#d9b24a',b.x+m*.5,.33,b.z+k,0,0,Math.PI/2)}for(let i=0;i<16;i++)H.add(new THREE.IcosahedronGeometry(.17,1),i%3?'#5ba34d':'#7cbb52',b.x-.35+(i%4)*.24,.92+(i>11?.2:0),b.z-.65+((i>>2)%3)*.45);H.cyl(.03,.03,1.5,'#6b4328',b.x,1.5,b.z);H.add(new THREE.ConeGeometry(1.15,.45,8),'#e2503f',b.x,2.4,b.z)}
    // drums, poles, wires, washing
    POSTS.forEach((p,i)=>{if(p.t==='drum'){const c=i%2?'#2e7dbd':'#2e7dbd';H.cyl(p.r,p.r*.94,p.h,c,p.x,p.h/2,p.z,0,0,0,18);for(const y of [.3,.62])H.cyl(p.r+.02,p.r+.02,.05,'#1f5f95',p.x,y,p.z,0,0,0,18);H.cyl(p.r-.04,p.r-.04,.03,'#b9e4ef',p.x,p.h,p.z)}
      else{H.cyl(p.r*.8,p.r,p.h,'#8d8a86',p.x,p.h/2,p.z);H.box(1.2,.09,.09,'#6d5a4a',p.x,p.h-.5,p.z);for(const k of [-.5,0,.5])H.cyl(.05,.05,.14,'#d7ece8',p.x+k,p.h-.38,p.z);H.box(.3,.45,.2,'#b7b3a8',p.x,1.8,p.z+.12)}});
    const wire=(a,b,sag,c='#2b2433',t=.013)=>{const m=a.clone().lerp(b,.5);m.y-=sag;H.add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a,m,b),10,t,4),c)};
    for(let k=-1;k<2;k++){wire(V(-4+k*.5,8.6,-15.6),V(4+k*.5,8.6,-30.5),.9);wire(V(4+k*.5,8.6,-30.5),V(-3+k,8.7,-52),1);wire(V(-4+k*.5,8.6,-15.6),V(3+k,8.7,7),1)}
    for(const [z,y] of [[-26,6.1],[-34.5,6]]){wire(V(-HALF,y,z),V(HALF,y,z),.35,'#f5f1e4');const cs=['#e2503f','#fff3dc','#f2b134','#2b6f9c','#e58a8f','#2f9e8f'];for(let k=0;k<6;k++){const x=-3+k*1.15,yy=y-.35*(1-((x)/HALF)**2)*.5*1.0-.02;H.box(.6+.2*(k%2),k%3?.75:1.15,.03,cs[(k+(z<-30?2:0))%6],x,yy-(k%3?.38:.58),z,.05,0,0)}}
    // end wall, gate behind the batter, neighbours beyond
    H.box(8.8,ENDH,.4,'#e9d6ae',0,ENDH/2,ENDZ-.2);H.box(9,.18,.6,'#c4452f',0,ENDH+.05,ENDZ-.2);H.box(8.8,.9,.42,'#2b6f9c',0,.45,ENDZ-.19);
    H.box(8.8,2.6,.3,'#d9b98a',0,1.3,BACKZ+.15);
    for(let i=0;i<9;i++){const x=-26+i*6.5+r()*2,h=6+r()*7;H.box(5.5,h,5,P[i%8][0],x,h/2,-62-r()*8);H.box(5.7,.3,5.2,P[i%8][1],x,h,-62-r()*4)}
    for(const [x,z,h] of [[-6.5,-55,11],[7.5,-57,13],[2,-60,12],[-8,-30,12.5],[9,-14,12],[8.5,-42,11.5]]){let px=x,py=0;for(let k=0;k<7;k++){H.cyl(.13,.17,h/7+.1,'#9a7656',px,py+h/14,z,0,0,-.05);px+=.08*k*.35;py+=h/7}for(let k=0;k<9;k++){const a=k/9*6.283;for(let j=0;j<4;j++){const d=.45+j*.62,y=py+.35-j*j*.17;H.box(.72,.05,.42-j*.08,j%2?'#3f9a4c':'#4fae55',px+Math.cos(a)*d,y,z+Math.sin(a)*d,0,-a,-.12-j*.24)}}for(let k=0;k<4;k++)H.add(new THREE.SphereGeometry(.17,8,6),'#c08a3a',px+Math.cos(k*1.6)*.25,py,z+Math.sin(k*1.6)*.25)}
    for(const [x,z] of [[-7,-48],[6.2,-52]])for(let k=0;k<9;k++)H.add(new THREE.IcosahedronGeometry(1.1+r()*.6,1),k%2?'#5aa552':'#6fb85a',x+(r()-.5)*3.4,8.3+r()*2.2,z+(r()-.5)*3);
    scene.add(H.mesh());
    // painted signs
    const put=(t,w,h,s,y,z)=>{const m=plane(w,h,t);m.position.set(s*(HALF-.05),y,z);m.rotation.y=-s*Math.PI/2;scene.add(m)};
    put(sign([['சாலை தேநீர்',74],['ROADSIDE TEA',50]],'#c4452f','#ffe9a8'),2.6,1.02,-1,2.78,-12.9);put(sign([['KUTTY CYCLE MART',50],['சைக்கிள்',70]],'#1d4f86','#ffd23e'),2.6,1.02,1,2.78,-24.2);put(sign([['NO BALL GAMES',60],['விளையாடாதே',66]],'#fff3dc','#b8301f'),2.3,.9,1,2.45,-13.1);put(sign([['XEROX  STD  TAILOR',52]],'#f2b134','#3a1f4a',512,120),2.9,.7,-1,2.9,-32.4);
    const e=plane(7.6,3.1,canvasTex(1520,620,(g,w,h)=>{g.textAlign='center';g.fillStyle='#fffdf2';g.font='800 330px "Baloo Thambi 2",sans-serif';g.fillStyle='rgba(43,111,156,.92)';g.fillText('4',w*.5,h*.86);g.font='800 92px "Baloo Thambi 2",sans-serif';g.fillStyle='rgba(196,69,47,.95)';g.fillText('OVER THE WALL = 6',w*.5,h*.2);g.fillStyle='rgba(29,42,92,.85)';g.font='700 70px "Baloo Thambi 2",sans-serif';g.save();g.translate(w*.17,h*.62);g.rotate(-.09);g.fillText('Ravi ♥ Bat',0,0);g.restore();g.save();g.translate(w*.83,h*.6);g.rotate(.07);g.fillText('OUT is OUT',0,0);g.restore()}));e.position.set(0,2.6,ENDZ+.03);scene.add(e);
    // light
    scene.add(new THREE.HemisphereLight(0xdff2ff,0xd9a878,1.55));const sun=this.sun=new THREE.DirectionalLight(0xffe2b0,2.7);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-15,right:15,top:15,bottom:-15,near:1,far:70});sun.shadow.bias=-.0006;sun.shadow.normalBias=.03;scene.add(sun,sun.target);this.focus(0,-5);
    // crows
    this.crows=[0,1,2,3].map(i=>{const g=new THREE.Group(),b=ink(new THREE.Mesh(new THREE.SphereGeometry(.13,8,6),toon(0x2b2838)));b.scale.set(.8,.8,1.5);g.add(b);const w=[-1,1].map(s=>{const m=new THREE.Mesh(new THREE.BoxGeometry(.5,.02,.2),toon(0x2b2838));m.geometry.translate(s*.25,0,0);g.add(m);return m});g.userData={w,i};scene.add(g);return g});
    this.bits=[];this.shard=new THREE.MeshBasicMaterial({color:0xbfeef5,side:THREE.DoubleSide});this.dustM=canvasTex(64,64,g=>{const k=g.createRadialGradient(32,32,4,32,32,31);k.addColorStop(0,'#fff');k.addColorStop(.6,'#ffffffcc');k.addColorStop(.75,'#fff0');g.fillStyle=k;g.fillRect(0,0,64,64)})}
  focus(x,z){const s=this.sun,q=Math.round(z/1.5)*1.5;s.target.position.set(0,0,q);s.position.set(16,27,q+13)}
  puff(x,y,z,n,col=0xe8d5b5,sz=.12,sp=1.2){for(let i=0;i<n;i++){const m=new THREE.Sprite(new THREE.SpriteMaterial({map:this.dustM,color:col,transparent:true,depthWrite:false}));m.position.set(x,y,z);const a=Math.random()*6.28;m.userData={v:V(Math.cos(a)*sp*Math.random(),Math.random()*sp,Math.sin(a)*sp*Math.random()),l:.45+Math.random()*.3,t:0,s:sz*(.6+Math.random())};this.s.add(m);this.bits.push(m)}}
  smash(i,spd){const p=this.glass[i],w=WINDOWS[i];p.visible=false;for(let k=0;k<46;k++){const g=new THREE.BufferGeometry(),a=.05+Math.random()*.14;g.setAttribute('position',new THREE.Float32BufferAttribute([0,a,0,a*.8,-a*.4,0,-a*.6,-a*.6,0],3));const m=new THREE.Mesh(g,this.shard);m.position.set(w.s*(HALF-.1),w.y+(Math.random()-.5)*w.h,w.z+(Math.random()-.5)*w.w);m.userData={v:V(-w.s*(1+Math.random()*3.5),Math.random()*2.5,(Math.random()-.5)*3),l:2.6,t:0,g:1,r:V(Math.random()*9,Math.random()*9,Math.random()*9)};this.s.add(m);this.bits.push(m)}}
  mend(){this.glass.forEach(p=>p.visible=true)}
  tick(dt,t){for(const c of this.crows){const i=c.userData.i,a=t*(.16+.03*i)+i*1.7,R1=11+i*4;c.position.set(Math.cos(a)*R1,13+i*1.3+Math.sin(t*.7+i),-34+Math.sin(a)*R1);c.rotation.y=-a;const f=Math.sin(t*(7+i))*(.5+.5*Math.sin(t*.6+i*2)>.4?.7:.08);c.userData.w[0].rotation.z=-f;c.userData.w[1].rotation.z=f}
    this.bits=this.bits.filter(m=>{const u=m.userData;u.t+=dt;if(u.t>u.l){this.s.remove(m);m.material!==this.shard?m.material.dispose():m.geometry.dispose();return false}m.position.addScaledVector(u.v,dt);if(u.g){u.v.y-=9.8*dt;if(m.position.y<.02){m.position.y=.02;u.v.set(0,0,0);m.rotation.x=Math.PI/2}else{m.rotation.x+=u.r.x*dt;m.rotation.y+=u.r.y*dt}}else{u.v.multiplyScalar(1-2.5*dt);const k=u.t/u.l;m.scale.setScalar(u.s*(1+k*2.2));m.material.opacity=.85*(1-k)}return true})}
}
