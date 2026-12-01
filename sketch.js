/* Persistent p5-driven particle organism with a cached, offline atmospheric field. */
const field=document.querySelector('#field');
const ctx=field.getContext('2d',{alpha:false});
let W=0,H=0,mode='idle',split=false,tick=0,scroll=0,lastFrame=0;
let ecgScale = 1, sizeFrame = 0;
let ecgTravel = 0, ecgBeat = 0;
const signal = new Float32Array(241);
let signalHead = 0, sampleRemainder = 0;
let pointer={x:-1000,y:-1000,at:-Infinity},backgroundCanvas=null,previousBackground=null,transitionStarted=0,grainCanvas=null;
const N=portraitLimit,particles=[];
const prefersReduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const palette={paper:'#F2F2EE',cobalt:'#102BA8',electric:'#2448D1',indigo:'#080F5C',periwinkle:'#A5B5E3',yellow:'#F2D000'};

function organicPath(target,cx,cy,rx,ry,seed,phase=0){
  const count=24,pts=[];
  for(let i=0;i<count;i++){
    const a=i/count*Math.PI*2;
    const wave=1+.075*Math.sin(a*3+seed)+.045*Math.sin(a*5-seed*.7)+.025*Math.cos(a*8+phase);
    pts.push({x:cx+Math.cos(a)*rx*wave,y:cy+Math.sin(a)*ry*wave});
  }
  target.beginPath();
  const first={x:(pts[count-1].x+pts[0].x)/2,y:(pts[count-1].y+pts[0].y)/2};
  target.moveTo(first.x,first.y);
  for(let i=0;i<count;i++){
    const a=pts[i],b=pts[(i+1)%count];
    target.quadraticCurveTo(a.x,a.y,(a.x+b.x)/2,(a.y+b.y)/2);
  }
  target.closePath();
}
function makeGrain(){
  grainCanvas=document.createElement('canvas');grainCanvas.width=128;grainCanvas.height=128;
  const nctx=grainCanvas.getContext('2d'),image=nctx.createImageData(128,128);
  for(let i=0;i<image.data.length;i+=4){const v=105+Math.random()*110;image.data[i]=v;image.data[i+1]=v;image.data[i+2]=v;image.data[i+3]=Math.random()*36|0}
  nctx.putImageData(image,0,0);
}
function paintMass(target,cx,cy,rx,ry,color,seed,blur=28,alpha=1){
  target.save();target.globalAlpha=alpha;
  if('filter'in target)target.filter=`blur(${blur}px)`;
  organicPath(target,cx,cy,rx,ry,seed,tick*.018);
  const grad=target.createRadialGradient(cx-rx*.18,cy-ry*.24,rx*.025,cx,cy,Math.max(rx,ry)*1.12);
  grad.addColorStop(0,color);grad.addColorStop(.42,'rgba(36,72,209,.74)');grad.addColorStop(.74,'rgba(16,43,168,.35)');grad.addColorStop(1,'rgba(16,43,168,0)');
  target.fillStyle=grad;target.fill();target.restore();
}
function buildAtmosphere(nextMode=mode,nextSplit=split){
  if(!W||!H)return;
  if(backgroundCanvas&&!previousBackground){previousBackground=document.createElement('canvas');previousBackground.width=backgroundCanvas.width;previousBackground.height=backgroundCanvas.height;previousBackground.getContext('2d').drawImage(backgroundCanvas,0,0)}
  backgroundCanvas=document.createElement('canvas');backgroundCanvas.width=Math.max(1,Math.round(W*.62));backgroundCanvas.height=Math.max(1,Math.round(H*.62));
  const b=backgroundCanvas.getContext('2d'),sx=backgroundCanvas.width/W,sy=backgroundCanvas.height/H;b.setTransform(sx,0,0,sy,0,0);
  b.fillStyle=palette.paper;b.fillRect(0,0,W,H);
  const leftWidth=nextSplit?W*.4:W;
  if(nextSplit){b.fillStyle=palette.paper;b.fillRect(W*.4,0,W*.6,H)}
  const centerX=nextSplit?W*.19:W*.48,centerY=H*.47;
  if(nextMode==='idle'||nextMode==='disintegrate'){
    paintMass(b,W*.46,H*.48,W*.4,H*.38,'rgba(8,15,92,.94)',17,34,.97);
    paintMass(b,W*.18,H*.57,W*.28,H*.29,'rgba(16,43,168,.88)',4,38,.72);
    paintMass(b,W*.76,H*.27,W*.23,H*.31,'rgba(36,72,209,.72)',11,46,.56);
  }else if(nextMode==='face'||nextMode==='signature'){
    paintMass(b,centerX,centerY,leftWidth*.31,H*.39,'rgba(16,43,168,.86)',9,32,.66);
    paintMass(b,centerX-leftWidth*.07,centerY-H*.06,leftWidth*.2,H*.27,'rgba(8,15,92,.8)',3,40,.5);
  }else if(nextMode==='heartbeat'){
    paintMass(b,W*.5,H*.43,W*.52,H*.18,'rgba(16,43,168,.78)',21,24,.22);
  }else if(nextMode==='analysis'){
    for(let i=0;i<5;i++)paintMass(b,W*(.2+i*.15),H*(.34+(i%2)*.18),W*.12,H*.14,'rgba(16,43,168,.75)',i*5+1,26,.47);
  }else if(nextMode==='report'){
    paintMass(b,centerX,centerY,leftWidth*.29,H*.38,'rgba(16,43,168,.76)',3,33,.48);
  }else if(nextMode==='glitch'){
    paintMass(b,nextSplit?W*.2:W*.48,H*.48,nextSplit?W*.4:W*.54,H*.38,'rgba(8,15,92,.96)',19,18,.96);
    b.save();b.filter='none';b.globalAlpha=.94;
    for(let i=0;i<7;i++){const y=H*(.17+i*.105),x=(i%2?W*.05:W*.27);b.fillStyle=i%3===0?palette.yellow:palette.electric;b.globalAlpha=i%3===0?.86:.2;b.fillRect(x,y,W*(.27+((i*7)%12)/100),Math.max(2,H*.003))}
    b.restore();
  }
  if(grainCanvas){b.save();b.globalCompositeOperation='soft-light';b.globalAlpha=.24;b.fillStyle=b.createPattern(grainCanvas,'repeat');b.fillRect(0,0,W,H);b.restore()}
  if(nextSplit){
    b.save();b.filter='none';b.globalAlpha=.22;b.strokeStyle=palette.cobalt;b.lineWidth=1;b.beginPath();b.moveTo(W*.4,0);b.lineTo(W*.4,H);b.stroke();b.restore();
  }
  transitionStarted=performance.now();
}
function resize(){
  W=innerWidth;H=innerHeight;const d=1;
  field.width=Math.round(W*d);field.height=Math.round(H*d);ctx.setTransform(d,0,0,d,0,0);
  if(!grainCanvas)makeGrain();previousBackground=null;buildAtmosphere(mode,split);
}
resize();addEventListener('resize',resize);
function pointAtCharacter(event) {
  pointer.x=event.clientX;pointer.y=event.clientY;pointer.at=performance.now();
}
addEventListener('pointermove',pointAtCharacter,{passive:true});
addEventListener('pointerdown',pointAtCharacter,{passive:true});
addEventListener('pointerleave',()=>{pointer.x=-1000;pointer.y=-1000;pointer.at=-Infinity},{passive:true});

// Stable IDs are reused across the image, ECG, analysis and disclaimer wave.
for(let i=0;i<N;i++) particles.push({
  x:W*.5,y:H*.45,vx:0,vy:0,
  a:pointHash(i+5001),b:pointHash(i+7001),r:.55+pointHash(i+8123)*.95,
  seed:pointHash(i+9861)*Math.PI*2
});
function setVisual(next,nextSplit=false){
  if (next==='heartbeat' && mode!==next) resetCharacterTrace();
  mode=next;split=nextSplit;scroll=0;buildAtmosphere(mode,split);
}
function resetCharacterTrace(){signal.fill(0);ecgBeat=0;sampleRemainder=0;ecgTravel=0;}
function pulse(u){const p=((u%1)+1)%1,q=(a,b)=>Math.exp(-Math.pow((p-a)/b,2));return .18*q(.17,.057)-.24*q(.34,.037)+q(.41,.036)-.44*q(.48,.041)+.28*q(.71,.081)}
function drawBackground(now){
  ctx.fillStyle=palette.paper;
  ctx.fillRect(0,0,W,H);
  ctx.save();
  ctx.globalAlpha=characterOptions.background;
  if(previousBackground) {
    const t=Math.min(1,(now-transitionStarted)/(prefersReduced?20:740));
    ctx.globalAlpha=(1-t)*characterOptions.background;
    ctx.drawImage(previousBackground,0,0,W,H);
    ctx.globalAlpha=t*characterOptions.background;
    if(t>=1) previousBackground=null;
  }
  ctx.drawImage(backgroundCanvas,0,0,W,H);
  ctx.restore();
}
function frame(now=performance.now()){
  if(document.hidden || field.hidden)return;
  const fps=prefersReduced?Math.min(20,characterOptions.fps):characterOptions.fps;
  if(now-lastFrame<1000/fps-3)return;
  const elapsed = Math.min(80,now-lastFrame);
  lastFrame=now;sizeFrame++;tick+=prefersReduced?.006:.015;
  const stage=document.querySelector('#stage');
  const stageId=stage.dataset.scene;
  const motion=updateCharacter(now,stageId,mode,stage.dataset.alert==='true',pointer,W,H);
  const visual=motion.visual;
  const held=window.ecgHeld||characterPreview.name==='EXAMINING' && now<characterPreview.until;
  if(visual==='heartbeat') {
    sampleRemainder+=elapsed;
    while(sampleRemainder>=20) {
      sampleRemainder-=20;
      ecgBeat=held ? ecgBeat+.025 : 0;
      signalHead=(signalHead+1)%signal.length;
      signal[signalHead]=held ? pulse(ecgBeat) : 0;
      ecgTravel=(ecgTravel+1/(signal.length-1))%1;
    }
  }
  const beatPhase=ecgBeat%1;
  const beat=Math.exp(-((beatPhase-.42)**2)/.014)+.39*Math.exp(-((beatPhase-.66)**2)/.019);
  ecgScale+=((held?1+.32*beat:1)-ecgScale)*.23;
  ctx.clearRect(0,0,W,H);drawBackground(now);
  drawFrontAtmosphere(now);
  if(visual==='heartbeat') drawHeartbeatOcean(now);

  if(typeof disclaimerCanvas!=='undefined' && !disclaimerCanvas.hidden) {drawDisclaimerParticles(now);return;}
  const mobile=W<700;
  const targetScale=split?Math.min(H*.43,W*.195):Math.min(H*(mobile?.46:.52),W*.68);
  motion.scale=characterLerp(motion.scale ?? targetScale,targetScale,.075);
  motion.cx=characterLerp(motion.cx ?? W*.5,split?W*.20:W*.50,.087);
  const scale=motion.scale,cx=motion.cx,cy=H*.49;
  const portraitScale=scale*motion.zoom;
  const portraitMode=visual==='face'||visual==='signature'||visual==='report'||visual==='glitch';
  drawFrontGridAndDots(now);
  if(portraitMode && portraitGrain) drawPortraitGrain(now,cx,cy,portraitScale,motion);
  if(portraitMode && portraitGlow) {
    ctx.save();
    ctx.globalAlpha=characterOptions.glow*(.045+.17*motion.visibility);
    ctx.drawImage(portraitGlow,cx-portraitScale*.74,cy-portraitScale*.819,portraitScale*1.48,portraitScale*1.82);
    ctx.restore();
  }
  if(portraitMode && !portraitCloud.length) return;
  ctx.save();
  const budget=characterParticleBudget(stageId);
  const groups=Array.from({length:20},()=>new Path2D());
  for(let i=0;i<budget;i++){
    const p=particles[i],f=portraitCloud[i],a=i*2.399963,r=Math.sqrt((i+.5)/budget);let x,y;
    if(visual==='idle'){
      const angle=a+tick*.08,rad=r*(.7+.2*Math.sin(a*3+tick*.3));x=cx+Math.cos(angle)*rad*scale*1.52;y=cy+Math.sin(angle)*rad*scale*1.12+Math.sin(a*2+tick)*scale*.05;
      const dx=x-pointer.x,dy=y-pointer.y,dist=Math.hypot(dx,dy);if(dist<scale*.44&&dist>1){const force=(1-dist/(scale*.44))*scale*.055;x+=dx/dist*force;y+=dy/dist*force}
    }else if(visual==='heartbeat'){
      const u=(i/budget+ecgTravel)%1;
      const distance=u*(signal.length-1);
      const sample=Math.floor(distance);
      const first=signal[(signalHead+signal.length-sample)%signal.length];
      const second=signal[(signalHead+signal.length-sample-1)%signal.length];
      const voltage=first+(second-first)*(distance-sample);
      const waveWidth=split?W*.35:W*.81;
      const center=split?W*.20:W*.50;
      const voicePulse=motion.energy*(.58+.42*Math.sin(now*.012-u*10)**2);
      x=center+(u-.5)*waveWidth*(1+(ecgScale-1)*.51+motion.energy*.048);
      y=H*.48-voltage*H*.30*ecgScale*(1+voicePulse*.28)
        +(p.a-.5)*(Math.max(4,H*.008)+voicePulse*H*.036);
      
    }else if(visual==='analysis'){
      const group=Math.floor(p.b*5),a2=a+tick*.17;x=cx+(group-2)*scale*.32+Math.cos(a2)*r*scale*.2;y=cy+Math.sin(a2)*r*scale*.24;
    }else if(visual==='report'&&i%7===0){
      const column=Math.floor(p.b*6);x=(split?W*.5:W*.5)+(column-2.5)*scale*.2+(p.a-.5)*scale*.05;y=H*.27+Math.floor(p.a*5)*scale*.12+Math.sin(tick*.4+column)*5;
    }else if(visual==='disintegrate'){
      x=p.x+Math.sin(p.seed+tick*3)*scale*.19;
      y=p.y-Math.abs(Math.cos(p.seed+tick*2))*1.8;
    }else{
      const ink=f?.ink ?? .45;
      const px=f?.x ?? 0,py=f?.y ?? 0;
      const spread=motion.spread*characterOptions.dispersion;
      const breathe=1+(prefersReduced?0:.023*Math.sin(now*.00155));
      const drift=(.008+characterOptions.abstraction*.027)+spread*(.33+p.b*.67);
      const peripheral=(p.b>.91 ? 1.6 : 1);
      const phase=now*.0012+p.seed*5;
      const band=Math.floor((py+.8)*15);
      const broken=motion.intrusion>.2 && (band+Math.floor(now/116))%5===0;
      const offset=broken ? Math.sin(band*4.7+now*.022)*motion.intrusion*.18 : 0;
      // Each sampled pixel carries an outward direction. Outer grains travel
      // farther, while the denser core keeps the image recognizable.
      const distance=f?.distance ?? 0;
      const sweep=motion.flow*(p.b>.67 ? .81+distance*.97 : .21+distance*.29);
      const flowX=(f?.flowX ?? 0)*sweep;
      const flowY=(f?.flowY ?? 0)*sweep;
      x=cx+(flowX+px*breathe+motion.yaw*(.42+(f?.depth ?? 0))+offset+Math.sin(phase)*drift*peripheral)*portraitScale;
      y=cy+(flowY*.83+py*breathe+Math.cos(phase*.81)*drift*peripheral+ink*spread*.17)*portraitScale;
    }
    if(visual==='heartbeat') {
      // Settle into the trace quickly so momentum cannot round off the peaks.
      const mix=Math.min(1,.26+(now-transitionStarted)/850);
      p.x+=(x-p.x)*mix;p.y+=(y-p.y)*mix;
      p.vx=0;p.vy=0;
    } else {
      p.vx=(p.vx+(x-p.x)*motion.cohesion)*.77;
      p.vy=(p.vy+(y-p.y)*motion.cohesion)*.77;
      p.x+=p.vx;p.y+=p.vy;
    }
    const isHeartbeat=visual==='heartbeat';
    const ink=f?.ink ?? .56;
    const broken=motion.intrusion>.37 && p.b<.12 && Math.sin(Math.floor(now/138)+i*.19)>.2;
    if(portraitMode && broken) continue;
    const opacity=portraitMode ? (.17+ink*.53+motion.energy*.12)*motion.visibility*(p.b>.73 ? 1-motion.flow*.75:1) : .47+ink*.35;
    const glitch=motion.intrusion>.1 && p.a<motion.intrusion*.31;
    const tone=isHeartbeat?0:glitch?4:ink>.68?0:ink>.38?1:ink>.13?2:3;
    const displayScale=Math.max(1,Math.min(W,H)/900);
    const sizeVariation=.81+pointHash(i*13+sizeFrame*1801)*.83;
    const radius=(isHeartbeat ? Math.max(1.05,H*.0019)*(.76+p.r*.20)*(1+motion.energy*.85)
      : p.r*displayScale*(.94+.70*ink+motion.energy*.23)*sizeVariation)*characterOptions.size;
    const bucket=isHeartbeat?3:Math.min(3,Math.floor(Math.max(0,opacity)*4));
    const path=groups[tone*4+bucket];
    path.moveTo(p.x+radius,p.y);
    path.arc(p.x,p.y,radius,0,Math.PI*2);
  }
  const colors=['#080c32','#102ba8','#4263d0','#8fa4e4','#d6264e'];
  for(let index=0;index<20;index++) {
    ctx.fillStyle=colors[Math.floor(index/4)];
    ctx.globalAlpha=visual==='heartbeat'?.98:[.08,.29,.59,.97][index%4]*characterOptions.opacity*(portraitMode ? Math.min(1,.38+motion.visibility):1);
    ctx.fill(groups[index]);
  }
  ctx.restore();
  if(visual==='analysis'){
    ctx.save();ctx.strokeStyle='#102ba82a';ctx.lineWidth=.8;for(let i=0;i<7;i++){const x=cx+(i-3)*scale*.29,y=cy+Math.sin(tick*.2+i)*scale*.1;ctx.beginPath();ctx.arc(x,y,scale*.14,0,Math.PI*2);ctx.stroke();if(i<6){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+scale*.29,y+Math.sin(i)*scale*.1);ctx.stroke()}}ctx.restore();
  }
}
function fallbackLoop(now){frame(now);requestAnimationFrame(fallbackLoop)}


function drawDisclaimerParticles(now) {
  const w=disclaimerCanvas.clientWidth,h=disclaimerCanvas.clientHeight;
  if(disclaimerCanvas.width!==w || disclaimerCanvas.height!==h) {
    disclaimerCanvas.width=w;disclaimerCanvas.height=h;
  }
  waveContext.clearRect(0,0,w,h);
  const samples=disclaimerSignal?.samples, energy=disclaimerSignal?.energy ?? 0;
  const waveCount=Math.min(N,Math.ceil(characterOptions.count/3)*3);
  const perLayer=waveCount/3;
  for(let i=0;i<waveCount;i++) {
    const p=particles[i],u=(i%perLayer)/(perLayer-1),layer=Math.floor(i/perLayer);
    const x=w*(.07+.86*u)+Math.sin(now*.028+u*11+layer)*energy*w*.026;
    const index=samples ? u*(samples.length-1) : 0;
    const start=Math.floor(index);
    const sample=samples ? samples[start]+((samples[start+1]??samples[start])-samples[start])*(index-start) : 0;
    const envelope=Math.sin(Math.PI*u);
    const vibration=Math.sin(now*.032+u*17+layer*.9)*energy*h*.16+Math.sin(now*.062+p.seed)*energy*h*.043;
    const y=h*.5+envelope*(Math.tanh(sample*3.1)*h*(.30+layer*.055)+vibration+(layer-1)*energy*h*.045);
    p.vx=(p.vx+(x-p.x)*.16)*.72;p.vy=(p.vy+(y-p.y)*.24)*.69;
    p.x+=p.vx;p.y+=p.vy;
    const size=(1.1+p.r)*(1+energy*2.7);
    waveContext.fillStyle=layer===0?'#f2f5ff':layer===1?'#a3bbffbb':'#557eff96';
    waveContext.beginPath();waveContext.arc(p.x,p.y,size*.53,0,Math.PI*2);waveContext.fill();
  }
}

const heartbeatWater = [
  {color:[122,157,244],center:.38,thickness:.55,speed:.77,phase:0,alpha:.48},
  {color:[50,93,201],center:.53,thickness:.44,speed:-.56,phase:2,alpha:.40},
  {color:[111,139,230],center:.65,thickness:.30,speed:.44,phase:4,alpha:.32}
].map(layer=>{
  const strip=document.createElement('canvas');
  strip.width=1;strip.height=128;
  const water=strip.getContext('2d');
  const shade=water.createLinearGradient(0,0,0,128);
  const [r,g,b]=layer.color;
  shade.addColorStop(0,`rgba(${r},${g},${b},0)`);
  shade.addColorStop(.29,`rgba(${r},${g},${b},${layer.alpha*.56})`);
  shade.addColorStop(.5,`rgba(${r},${g},${b},${layer.alpha})`);
  shade.addColorStop(1,`rgba(${r},${g},${b},0)`);
  water.fillStyle=shade;
  water.fillRect(0,0,1,128);
  return {...layer,strip};
});
function drawHeartbeatOcean(now) {
  const t=prefersReduced ? 0 : now*.001;
  const columns=52;
  for(const layer of heartbeatWater) for(let index=0;index<columns;index++) {
    const x0=Math.floor(index*W/columns),x1=Math.floor((index+1)*W/columns);
    const u=(index+.5)/columns;
    const angle=u*8+layer.speed*t+layer.phase;
    const crest=Math.sin(angle)*.095+Math.sin(u*13-t*.43+layer.phase)*.032;
    const thickness=H*layer.thickness*(.94+.09*Math.cos(angle));
    const y=H*(layer.center+crest)-thickness*.5;
    ctx.drawImage(layer.strip,x0,y,x1-x0,thickness);
  }
}

const atmosphereWisp=(()=>{
  const tile=document.createElement('canvas');
  tile.width=tile.height=256;
  const brush=tile.getContext('2d');
  paintMass(brush,128,128,98,68,'rgba(52,89,212,.74)',26,15);
  return tile;
})();
const frontDots=Array.from({length:78},()=>({
  x:Math.random(),y:Math.random(),phase:Math.random()*Math.PI*2,
  speed:.08+Math.random()*.23,size:.55+Math.random()*.9
}));
function drawFrontAtmosphere(now) {
  const t=prefersReduced ? 0 : now*.001;
  const positions=[[-.08,.26],[.38,-.08],[1.03,.30],[.88,.94],[.19,1.02]];
  ctx.save();
  ctx.globalAlpha=(mode==='heartbeat'?.30:.62)*characterOptions.background;
  for(let i=0;i<positions.length;i++) {
    const [x,y]=positions[i];
    ctx.save();
    ctx.translate(W*(x+Math.sin(t*.38+i)*.09),H*(y+Math.cos(t*.32+i*1.5)*.10));
    ctx.rotate(i*.87+Math.sin(t*.30+i)*.32);
    ctx.drawImage(atmosphereWisp,-W*.59,-H*.59,W*1.18,H*1.18);
    ctx.restore();
  }
  ctx.restore();
}
function drawFrontGridAndDots(now) {
  const t=prefersReduced ? 0 : now*.001;
  ctx.save();
  const spacing=Math.max(30,Math.min(W,H)*.057);
  ctx.strokeStyle='rgba(255,255,255,.258)';
  ctx.lineWidth=1;
  ctx.beginPath();
  for(let x=W*.5%spacing;x<W;x+=spacing){ctx.moveTo(x,0);ctx.lineTo(x,H);}
  for(let y=H*.5%spacing;y<H;y+=spacing){ctx.moveTo(0,y);ctx.lineTo(W,y);}
  ctx.stroke();
  for(let i=0;i<frontDots.length;i++) {
    const dot=frontDots[i];
    const x=W*((dot.x+t*(.015+dot.speed*.06))%1);
    const y=H*(dot.y+Math.cos(t*dot.speed*.86+dot.phase)*.024);
    ctx.fillStyle=i%2 ? '#fff' : palette.electric;
    ctx.globalAlpha=(i%2?.74:.32)*(.76+.24*Math.sin(t*.8+dot.phase));
    ctx.beginPath();
    ctx.arc(x,y,dot.size*Math.max(1,Math.min(W,H)/650),0,Math.PI*2);
    ctx.fill();
  }
  ctx.restore();
}

let characterSketch;
function applyCharacterFps(){characterSketch?.frameRate(prefersReduced?Math.min(20,characterOptions.fps):characterOptions.fps);}
const p5Available=typeof window.p5==='function';document.documentElement.dataset.renderer=p5Available?'p5':'canvas-fallback';
if(p5Available){new window.p5(p=>{p.setup=()=>{characterSketch=p;p.noCanvas();applyCharacterFps();};p.draw=()=>frame(performance.now())})}else fallbackLoop();

function drawPortraitGrain(now,cx,cy,scale,motion) {
  const width=scale*1.48,height=scale*1.82;
  const left=cx-width*.5+motion.yaw*scale*.25+(prefersReduced?0:Math.sin(now*.0011)*scale*.008);
  const top=cy-height*.45+(prefersReduced?0:Math.cos(now*.0014)*scale*.009);
  ctx.save();
  ctx.globalAlpha=characterOptions.opacity*motion.visibility;
  const amplitude=prefersReduced ? 0 : scale*(.005+motion.energy*.052+motion.intrusion*.025);
  const spacing=motion.energy*scale*.11;
  // Dots are interleaved across layers, so they shake without bending the image.
  const tick=Math.floor(now/45), fraction=(now%45)/45;
  for(let i=0;i<portraitGrain.length;i++) {
    const seed=tick*41+i*171;
    const direction=i*Math.PI*2/portraitGrain.length;
    const dx=Math.cos(direction)*spacing+(characterLerp(pointHash(seed),pointHash(seed+41),fraction)-.5)*2*amplitude;
    const dy=Math.sin(direction)*spacing*.76+(characterLerp(pointHash(seed+83),pointHash(seed+124),fraction)-.5)*2*amplitude;
    const variants=portraitGrain[i];
    const index=prefersReduced?1:Math.floor(pointHash(sizeFrame*173+i*71)*variants.length);
    ctx.drawImage(variants[index],left+dx,top+dy,width,height);
  }
  ctx.restore();
}
