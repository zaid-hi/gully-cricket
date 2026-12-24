// Every sound is made here. Hits are built the way wood and a hollow ball ring: a short click plus a few tones that die quickly.
class Sound{
  constructor(){this.vol=+(localStorage.gullyVol??.8);this.street=+(localStorage.gullyAir??.5)}
  start(){if(this.x){this.x.resume();return}const x=this.x=new AudioContext(),m=this.m=x.createGain(),c=x.createDynamicsCompressor();c.threshold.value=-14;c.ratio.value=3.5;c.attack.value=.002;c.release.value=.14;m.gain.value=this.vol*2.5;m.connect(c).connect(x.destination);
    const n=this.nz=x.createBuffer(1,x.sampleRate*2,x.sampleRate),d=n.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    // a narrow street: a few early slaps off the walls, then a short tail
    const ir=x.createBuffer(2,x.sampleRate*.55,x.sampleRate);for(let ch=0;ch<2;ch++){const q=ir.getChannelData(ch);for(let i=0;i<q.length;i++){const t=i/x.sampleRate;q[i]=(Math.random()*2-1)*Math.exp(-t*13)*.16*(t>.012)}for(const [t,g] of [[.021,.5],[.034,.34],[.052,.26],[.083,.17],[.12,.1]])q[Math.floor((t+ch*.0031)*x.sampleRate)]+=g}
    const v=x.createConvolver();v.normalize=false;v.buffer=ir;this.wet=x.createGain();this.wet.gain.value=.3;const lp=x.createBiquadFilter();lp.type='lowpass';lp.frequency.value=3600;this.wet.connect(v).connect(lp).connect(m);this.air()}
  set(v){this.vol=v;localStorage.gullyVol=v;if(this.m)this.m.gain.setTargetAtTime(v*2.5,this.x.currentTime,.03)}
  setAir(v){this.street=v;localStorage.gullyAir=v;if(this.airG)this.airG.gain.setTargetAtTime(v*.02,this.x.currentTime,.1)}
  out(pan=0,send=1){const g=this.x.createGain(),p=this.x.createStereoPanner();p.pan.value=clamp(pan,-.8,.8);g.connect(p);p.connect(this.m);if(send){const s=this.x.createGain();s.gain.value=send;p.connect(s).connect(this.wet)}return g}
  tone(o,t,f,g,dec,f2,type='sine'){const a=this.x.createOscillator(),e=this.x.createGain();a.type=type;a.frequency.setValueAtTime(f,t);if(f2)a.frequency.exponentialRampToValueAtTime(f2,t+dec*.6);e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(g,t+.0012);e.gain.exponentialRampToValueAtTime(.0001,t+dec);a.connect(e).connect(o);a.start(t);a.stop(t+dec+.02)}
  hiss(o,t,type,f,q,g,dec,att=.001){const s=this.x.createBufferSource(),b=this.x.createBiquadFilter(),e=this.x.createGain();s.buffer=this.nz;b.type=type;b.frequency.value=f;b.Q.value=q;e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(g,t+att);e.gain.exponentialRampToValueAtTime(.0001,t+att+dec);s.connect(b).connect(e).connect(o);s.start(t,Math.random()*1.5);s.stop(t+att+dec+.03)}
  get ok(){return this.x&&this.x.state==='running'}
  // q 0..1 how well it was middled
  bat(q,edge,pan){if(!this.ok)return;const t=this.x.currentTime,o=this.out(pan,edge?.6:.5+q*.3),j=.97+Math.random()*.06;
    if(edge){this.hiss(o,t,'bandpass',2600,1.2,.35,.014);this.tone(o,t,1180*j,.22,.05);this.tone(o,t,1930*j,.1,.03);this.tone(o,t,620*j,.12,.05);return}
    const g=.5+q*.5;this.hiss(o,t,'lowpass',1500+q*900,.7,.55*g,.012);this.hiss(o,t,'bandpass',900,1.1,.35*g,.028);
    // the thock: low body, wood ring, hollow ball
    this.tone(o,t,(235-q*55)*j,.75*g,.09+q*.1,(150-q*30)*j);this.tone(o,t,432*j,.56*g,.06+q*.05);this.tone(o,t,745*j,.36*g,.045+q*.025);this.tone(o,t,1210*j,.13*g,.026);this.tone(o,t+.002,335*j,.24*g,.07,280*j,'triangle');if(q>.8)this.tone(o,t,78,.5,.2,52)}
  swish(p){if(!this.ok)return;const t=this.x.currentTime,o=this.out(0,.1),s=this.x.createBufferSource(),b=this.x.createBiquadFilter(),e=this.x.createGain();s.buffer=this.nz;b.type='bandpass';b.Q.value=1.3;b.frequency.setValueAtTime(350,t);b.frequency.exponentialRampToValueAtTime(p?1500:1150,t+.12);b.frequency.exponentialRampToValueAtTime(300,t+.26);e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(p?.15:.11,t+.11);e.gain.linearRampToValueAtTime(0,t+.27);s.connect(b).connect(e).connect(o);s.start(t,Math.random());s.stop(t+.3)}
  ground(s,k,pan,far){if(!this.ok)return;const t=this.x.currentTime,g=clamp(s/8,.05,1)*(1-.65*far),o=this.out(pan,.5),j=.95+Math.random()*.1;if(k==='lid'){for(const [f,a,d] of [[410,.16,.3],[667,.1,.24],[1130,.05,.16]])this.tone(o,t,f*j,a*g,d)}
    this.tone(o,t,190*j,.38*g,.075,125*j);this.tone(o,t,365*j,.3*g,.05);this.tone(o,t,640*j,.12*g,.028);this.hiss(o,t,'lowpass',k==='wet'?2600:1300,.6,(k==='wet'?.28:.16)*g,k==='wet'?.06:.022)}
  wall(s,k,pan,far){if(!this.ok)return;const t=this.x.currentTime,g=clamp(s/14,.05,1)*(1-.6*far),o=this.out(pan,.9),j=.94+Math.random()*.12;if(k==='drum'){for(const [f,a,d] of [[118,.55,.34],[196,.3,.26],[322,.12,.18]])this.tone(o,t,f*j,a*g,d);this.hiss(o,t,'lowpass',900,.6,.2*g,.03)}else if(k==='scooter'||k==='pole'){for(const [f,a,d] of [[520,.16,.16],[873,.1,.13],[1420,.045,.08]])this.tone(o,t,f*j,a*g,d);this.hiss(o,t,'bandpass',1800,1,.12*g,.02)}else{this.tone(o,t,150*j,.42*g,.08,95);this.tone(o,t,300*j,.18*g,.05);this.hiss(o,t,'lowpass',1700,.6,.26*g,.026)}}
  stumps(){if(!this.ok)return;const t=this.x.currentTime,o=this.out(0,.9);this.hiss(o,t,'lowpass',2400,.7,.5,.018);this.tone(o,t,170,.55,.12,110);[0,.006,.055,.098,.16,.235,.33].forEach((d,i)=>{const j=.9+Math.random()*.25,g=(i<2?.5:.3)*(1-i*.09);this.tone(o,t+d,690*j,g*.55,.075);this.tone(o,t+d,1130*j,g*.4,.05);this.tone(o,t+d,1790*j,g*.17,.032);this.hiss(o,t+d,'bandpass',2100,1.4,g*.24,.01)})}
  glass(pan){if(!this.ok)return;const t=this.x.currentTime,o=this.out(pan,.7);this.hiss(o,t,'highpass',2600,.6,.3,.09);this.hiss(o,t,'bandpass',1500,1,.3,.04);for(let i=0;i<20;i++)this.tone(o,t+.01+Math.random()**2*.65,1700+Math.random()*3300,.045*(1-i/28),.05+Math.random()*.13)}
  catch(){if(!this.ok)return;const t=this.x.currentTime,o=this.out(0,.6);this.hiss(o,t,'lowpass',1600,.7,.9,.05);this.tone(o,t,210,.45,.08,120)}
  step(g,pan){if(!this.ok)return;const t=this.x.currentTime,o=this.out(pan,.15);this.hiss(o,t,'lowpass',620+Math.random()*250,.7,.16*g,.05);this.hiss(o,t+.02,'bandpass',2300,.8,.025*g,.05)}
  whoosh(p){if(!this.ok)return;this.swish(p>23)}
  coin(){if(!this.ok)return;const t=this.x.currentTime,o=this.out(0,.6);for(const [f,a,d] of [[2350,.11,.7],[3920,.05,.5],[5480,.02,.3]])this.tone(o,t,f,a,d)}
  coinLand(){if(!this.ok)return;const t=this.x.currentTime,o=this.out(0,.6);let d=0;for(let i=0;i<9;i++){this.tone(o,t+d,1980+i*18,.09*(1-i/10),.09);this.tone(o,t+d,3300,.035*(1-i/10),.06);d+=.12*Math.pow(.78,i)}}
  click(){if(!this.ok)return;const t=this.x.currentTime,o=this.out(0,.1);this.tone(o,t,520,.12,.05,400);this.hiss(o,t,'lowpass',1800,.7,.06,.01)}
  // street drums, for boundaries and wickets
  drums(big){if(!this.ok)return;const t=this.x.currentTime+.16,o=this.out(0,.5);o.gain.value=.5;const lo=(d,g)=>{this.tone(o,t+d,128,.6*g,.2,66);this.hiss(o,t+d,'lowpass',500,.7,.2*g,.03)},hi=(d,g)=>{this.tone(o,t+d,430,.2*g,.055,330);this.hiss(o,t+d,'bandpass',1500,1.2,.32*g,.035)};
    const b=.105;[[0,1,0],[1,0,.6],[2,0,.8],[3,1,0],[4,0,.9],[5,0,.5],[6,1,1]].concat(big?[[7,0,.6],[8,1,0],[9,0,.7],[10,0,.9],[11,1,0],[11.5,0,.7],[12,1,1]]:[]).forEach(([k,l,h])=>{if(l)lo(k*b,l);if(h)hi(k*b,h)});this.claps(big?1.7:1)}
  claps(d){if(!this.ok)return;const t=this.x.currentTime+.1,o=this.out(.1,.5);o.gain.value=.5;for(let i=0;i<d*26;i++){const a=Math.random();this.hiss(o,t+a*d,'bandpass',1000+Math.random()*900,1.8,.13*(1-a*.7)*(.5+Math.random()*.5),.02)}}
  air(){const x=this.x,g=this.airG=x.createGain();g.gain.value=this.street*.02;g.connect(this.m);const s=x.createBufferSource(),b=x.createBiquadFilter();s.buffer=this.nz;s.loop=true;b.type='lowpass';b.frequency.value=330;s.connect(b).connect(g);s.start();
    // a bird now and then, never on a beat
    const bird=()=>{if(this.ok&&this.street>.02&&!document.hidden){const t=x.currentTime,o=this.out(Math.random()*1.4-.7,.8),f=2100+Math.random()*900,n=2+Math.random()*3|0;for(let i=0;i<n;i++)this.tone(o,t+i*.17,f*(1+.05*i),.016*this.street,.13,f*1.22)}setTimeout(bird,5000+Math.random()*9000)};setTimeout(bird,3000)}
}
