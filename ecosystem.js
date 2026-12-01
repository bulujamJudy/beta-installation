const caption = document.querySelector('#caption');
const whiteout=document.querySelector('#recovery-whiteout');
let humanEnergy=0, humanEnergyAt=0, humanPosition, humanDuration, recoveryWidth=0, recoveryHeight=0;
let warningFadeAt = 0, warningBounds;
let phase = '0', time = Date.now(), warningUntil = 0, filesInWater = [], bursts = [];
const creatureCap = 28, particlesPerCreature = 31;
const blankScenes = new Set(['0','1','1.1','2']);
const dust = [], visibleDust = [], glyphRain = [];
const dustLayers = [
  {speed:.045, size:1.32, hue:201, tilt:.08},
  {speed:.076, size:1.14, hue:222, tilt:-.17},
  {speed:.112, size:.92, hue:249, tilt:.26},
  {speed:.146, size:.73, hue:183, tilt:-.31},
  {speed:-.184, size:.58, hue:269, tilt:.38}
];
let feedCount = 0, warningDots, ambientBlue, starCloud, interruptedUntil = 0;
let organisms = [], nodes = [], reformAt = 0, influx = null, nextStagedFileAt = 0;
function transition(scene, started) {
  if (scene === phase && started === time) return;
  if (scene !== '3' && scene !== '3.1' && warningUntil === Infinity) {
    warningFadeAt=Date.now();warningUntil=warningFadeAt+1500;
  }
  if(scene==='7.1'||scene==='7.2') {humanEnergyAt=0;humanPosition=undefined;humanDuration=undefined;}
  phase = scene;
  if (scene === '1') { influx = null; nextStagedFileAt = 0; organisms = []; nodes = []; filesInWater = []; bursts = []; feedCount = 0; warningUntil = 0; }
  time = started;
  if (scene === '7.3') {
    reformAt = Date.now();
    for (const node of nodes) {
      const angle = Math.random()*Math.PI*2;
      const speed = 1+Math.random()*11;
      node.vx = Math.cos(angle)*speed;
      node.vy = Math.sin(angle)*speed;
    }
    filesInWater = filesInWater.slice(-3);
    filesInWater.forEach(file => {file.empty = true;});
  }
}
channel.onmessage = ({data}) => {
  if (['snapshot','scene'].includes(data.type)) transition(data.scene,data.time);
  if (data.type === 'human-audio') {humanEnergy=data.energy;humanEnergyAt=Date.now();if(Number.isFinite(data.position)) humanPosition=data.position;if(Number.isFinite(data.duration)) humanDuration=data.duration;}
  if (data.type === 'interruption') interruptedUntil = Date.now()+1350;
  if (data.type === 'warning' || (data.type==='snapshot' && data.warningActive && !warningUntil)) {
    warningUntil=Infinity;warningFadeAt=0;prepareWarning();
  }
  if (data.type === 'warning-fade' && Date.now()<warningUntil) { warningFadeAt = Date.now(); warningUntil = warningFadeAt+1500; }
  if (data.type === 'ecosystem-reset') {
    filesInWater = [];
    bursts = [];
    warningUntil = 0;
    influx = null;
    nextStagedFileAt = 0;
    organisms = []; nodes = []; feedCount = 0;
  }
  if (data.type === 'files') for (const [index,name] of data.names.entries()) {
    filesInWater.push({name,spacing:data.spacing || 720,spin:random(-.34,.34),angle:random(-.45,.45),bob:random(100),bornAt:Date.now(),x:random(width*.12,width*.88),y:height+60,goal:random(height*.28,height*.76),empty:false,active:false,contact:0,owner:null,grabbed:0,arrival:Date.now()+index*(data.spacing || 720)});
    if (filesInWater.length > 24) filesInWater.shift();
  }
};
setInterval(() => channel.postMessage({type:'hello'}),2500);
function spawnCreature() {
  const index=organisms.length;
  const variant=index%14;
  const side=index%3;
  const size = Math.min(width,height)*[.13,.086,.041,.105,.054,.074,.106,.053,.082,.033,.064,.043,.091,.037][variant]*(index<14?1:random(.63,1.05));
  const body = {
    x:side===0 ? -size*3 : side===1 ? width+size*3 : random(width),
    y:side===2 ? height+size*3 : random(height*.30,height*.84),
    size, vx:0,vy:0,seed:random(1000),kind:[0,1,9,3,4,5,6,7,8,0,3,1,6,2][variant],fed:0,heading:0,pointCount:index<6?78:particlesPerCreature
  };
  organisms.push(body);
  for(let i=0;i<body.pointCount;i++) {
    nodes.push({body,i,j:random(),k:random(),x:body.x,y:body.y,vx:0,vy:0});
  }
}
function setup() {
  pixelDensity(1);
  createCanvas(windowWidth,windowHeight);
  frameRate(30);
  ambientBlue = makeGradient();
  starCloud = makeStarCloud();
  for(let i=0;i<42;i++) glyphRain.push({x:random(),phase:random(),speed:random(.045,.18),cycle:random(34),size:random(.65,1.35)});
  for(const layer of dustLayers) {
    layer.points=Array.from({length:55},()=>({
      x:random(-1,1),y:random(-1,1),z:random(-1,1),size:random(.55,1.23)
    }));
    dust.push(layer);
  }
  channel.postMessage({type:'hello'});
}
function windowResized() {resizeCanvas(windowWidth,windowHeight);}
function makeGradient() {
  const tile = createGraphics(180,180);
  const ctx = tile.drawingContext;
  const gradient = ctx.createRadialGradient(90,90,0,90,90,90);
  gradient.addColorStop(0,'#15397042');
  gradient.addColorStop(.48,'#14275020');
  gradient.addColorStop(1,'#00000000');
  ctx.fillStyle=gradient;
  ctx.fillRect(0,0,180,180);
  return tile;
}
function drawEnvironment(t) {
  const size = Math.min(width,height);
  for (let i=0;i<6;i++) {
    const x = width*(.5+Math.sin(t*.09+i*2.1)*.41);
    const y = height*(.5+Math.cos(t*.13+i*1.7)*.43);
    const radius = size*(.62+(i%3)*.17);
    push();
    translate(x,y);
    rotate(i);
    image(ambientBlue,-radius*.65,-radius*.5,radius*1.3,radius);
    pop();
  }
}
function drawFile(file,t) {
  const ext = file.name.split('.').pop();
  const unit = Math.max(1.45,height/700);
  const x=file.x+Math.sin(t*1.5+file.bob)*4*unit;
  const y=file.y+Math.cos(t*1.7+file.bob)*4*unit;
  file.drawX=x;file.drawY=y;
  drawFileBox(x,y,unit,file.name);
  push();
  translate(x,y);
  scale(unit);
  rotate(file.angle+(Date.now()-file.bornAt)*.001*file.spin+Math.sin(t*1.25+file.bob)*.17);
  fill(236,file.empty?60:230);
  noStroke();
  beginShape();vertex(-12,-18);vertex(5,-18);vertex(12,-11);vertex(12,14);vertex(-12,14);endShape(CLOSE);
  fill(130);triangle(5,-18,12,-11,5,-11);
  pop();
  push();
  noStroke();textAlign(CENTER,CENTER);
  textSize(8*unit);fill(15,file.empty?100:255);
  text(ext.toUpperCase(),x,y+2*unit);
  textSize(11*unit);
  fill(255,file.empty?85:240);
  text(file.name,file.x,file.y+26*unit);
  pop();
}
function draw() {
  background(0);
  const now = Date.now(), t = now*.001, elapsed = now-time;
  const forming = phase === '7.2' || phase === '7.1';
  const frozen = phase === '7' || forming;
  const frantic = phase === '6';
  const disperse = reformAt && now-reformAt < 1900;
  const narrationElapsed=humanPosition ?? elapsed;
  const fade=forming ? clampWhiteout((narrationElapsed-(humanDuration ?? humanCut)+2000)/2000) : 0;
  whiteout.style.opacity=fade;
  whiteout.style.setProperty('--whiteout-edge',.35+fade*.65);
  const cue = forming ? humanCues.findLastIndex(([at]) => at <= narrationElapsed) : -1;
  caption.classList.toggle('recovered',phase==='7.3');
  caption.textContent = phase==='7.3' ? 'RECOVERY COMPLETE' : cue < 0 ? '' : humanCues[cue][1];
  if(phase==='7.3') {
    background(255);
    if(recoveryWidth!==width || recoveryHeight!==height) {
      recoveryWidth=width;recoveryHeight=height;
      const ctx=drawingContext;
      ctx.save();ctx.font='900 100px Arial,sans-serif';
      const measured=ctx.measureText('RECOVERY COMPLETE').width;
      ctx.restore();
      caption.style.setProperty('--recovery-size',Math.min(width*.96/measured*100,height*.78)+'px');
    }
    return;
  }
  if(phase==='8') return;
  if (blankScenes.has(phase)) return;
  const interrupted = frozen || ((phase==='2.2' || now<interruptedUntil) && now>=warningUntil);
  const arriving=!disperse && now>=nextStagedFileAt
    ? filesInWater.find(file=>!file.active && now>=file.arrival) : null;
  if(arriving) {
    const x=arriving.x;
    influx={time:now,x};
    if(!frozen) for(const body of organisms) {
      const dx=body.x-x,dy=body.y-height;
      const distance=Math.max(1,Math.hypot(dx,dy));
      const force=Math.max(1,height/850)*4.6;
      body.vx+=dx/distance*force;
      body.vy+=dy/distance*force;
    }
  }
  const ctx=drawingContext;
  ctx.save();
  let spread=0;
  if(influx && now-influx.time<1250) {
    const elapsed=(now-influx.time)/1000;
    spread=(1-Math.exp(-elapsed*27))*Math.exp(-elapsed*4.3)*.145;
    ctx.translate(influx.x,height);
    ctx.scale(1+spread,1+spread);
    ctx.translate(-influx.x,-height);
  }
  drawEnvironment(t);
  drawStarCloud(t,interrupted);
  if (organisms.length) {drawDust();if(!forming) {drawSignals(t);drawGlyphRain(t);}}
  if (!disperse) {
    for (const file of filesInWater) {
      if (now < file.arrival) continue;
      if (!file.active) {
        if(file.spacing && file!==arriving) continue;
        if(file.spacing) nextStagedFileAt=now+file.spacing;
        file.active = true;
        if(!frozen) {
          feedCount++;
          const target = Math.min(creatureCap,6+Math.max(0,feedCount-3)*2);
          while (organisms.length < target) spawnCreature();
        }
      }
      if(frozen) {
        if(forming) {
          const target=fileBorderPosition(file);
          file.x+=(target.x-file.x)*.055;
          file.y+=(target.y-file.y)*.055;
        } else if(!file.owner) file.y+=(file.goal-file.y)*.017;
        drawFile(file,t);
        continue;
      }
      if (file.owner && now >= file.releaseAt) {
        file.previousOwner = file.owner;
        file.releasedAt = now;
        file.owner = null;
      }
      if (!file.owner) file.y += (file.goal-file.y)*.025;
      else {
        const body = file.owner;
        file.x += (constrain(body.x-Math.cos(body.heading)*body.size*.7,width*.08,width*.92)-file.x)*.11;
        file.y += (constrain(body.y-Math.sin(body.heading)*body.size*.7,height*.10,height*.90)-file.y)*.11;
      }
      if (file.empty) file.x += Math.sin(t+file.goal)*.12;
      drawFile(file,t);
    }
  }
  if(!frozen && !disperse) {
    const contenders = selectContenders(now);
    for (const body of organisms) {
      let closest, priority = Infinity, distance = Infinity;
      for (const file of contenders.has(body)?filesInWater:[]) {
        if (file.empty || now < file.arrival || file.y > height) continue;
        if (file.owner === body) {closest=file;break;}
        const gap = Math.hypot(file.x-body.x,file.y-body.y);
        const score = gap + (file.owner ? Math.hypot(width,height)*2 : 0);
        if (score < priority) {closest=file;distance=gap;priority=score;}
      }
      const turn = noise(body.seed,t*.11)*TAU*2;
      const unit = Math.max(1,Math.min(width,height)/850);
      const speed = (contenders.has(body) && frantic ? .6 : .19)*unit;
      body.vx = body.vx*.93 + Math.cos(turn)*speed;
      body.vy = body.vy*.93 + Math.sin(turn)*speed;
      if (closest) {
        if (closest.owner !== body) {
          const pull = speed*(closest.owner ? 2.6 : 3.8);
          body.vx += (closest.x-body.x)/Math.max(16,distance)*pull;
          body.vy += (closest.y-body.y)/Math.max(16,distance)*pull;
          if (!closest.owner && distance < Math.max(25,body.size*.75) && now-closest.grabbed > 720 &&
              (closest.previousOwner !== body || now-closest.releasedAt > 2000)) {
            closest.owner = body;
            closest.grabbed = now;
            closest.releaseAt = now+random(1000,10000);
            body.fed = now;
          }
        } else {
          body.vx += Math.cos(turn+1)*speed*2;
          body.vy += Math.sin(turn+1)*speed*2;
        }

      }
      steerAroundScreen(body,now,unit,Boolean(closest));
      // Slow turns keep the fibers trailing the organism as its course changes.
      const heading = Math.atan2(body.vy,body.vx);
      body.heading += Math.atan2(Math.sin(heading-body.heading),Math.cos(heading-body.heading))*.035;
      body.x += body.vx;
      body.y += body.vy;
      const margin = body.size*3.5;
      if (body.x < -margin || body.x > width+margin || body.y < -margin || body.y > height+margin) {
        body.vx += (width*.5-body.x)*.018;
        body.vy += (height*.5-body.y)*.018;
        body.x = constrain(body.x,-margin,width+margin);
        body.y = constrain(body.y,-margin,height+margin);
      }
    }
    separateOrganisms();
    for(const body of organisms) keepCreatureInFrame(body,spread,influx?.x ?? width*.5);
  }
  const figure=window.BetaFigure;
  const figureSize=Math.min(height*.44,width*.57);
  const voiced=forming && now-humanEnergyAt<230 ? humanEnergy : 0;
  const position=narrationElapsed;
  const instability=forming ? Math.min(1,Math.max(0,(position-humanCut*.70)/(humanCut*.30)))**1.45 : 0;
  const tremor=instability*(.13+voiced*.87);
  if(forming && figure) {
    figure.setPose(cue===7 ? 0 : Math.sin(t*.7)*.27,.07,Math.sin(t*.6)*.05);
    figure.drawGuide(drawingContext,width*.5,height*.48,figureSize,.09);
  }
  const warning = now < warningUntil;
  const warningAlpha = warningFadeAt ? Math.max(0,(warningUntil-now)/1500) : 1;
  const dotSize = Math.max(3.5,height*.0042);
  for (const body of organisms) {
    const beat = noise(body.seed+500,t*2.5);
    body.glow = Math.pow(Math.max(0,(beat-.35)*1.55),2);
    body.morph = noise(body.seed,t*.52);
  }
  noFill();
  strokeWeight(dotSize);
  for (let i=0;i<nodes.length;i++) {
    const node = nodes[i], body = node.body;
    const u = node.i/body.pointCount;
    let x = node.x, y = node.y, red = 0;
    if (forming) {
      if(figure) {
        const target=node.humanTarget ??= figure.humanTarget(i,node.j,node.k);
        const point=figure.project(target.x,target.y,target.z);
        const calm=cue===7?.28:1;
        const movement=(.008+voiced*.19+tremor*.26)*figureSize*calm;
        x=width*.5+point.x*figureSize*(1+voiced*.27)+Math.sin(t*(23+tremor*21)+i*1.7)*movement;
        y=height*.48-point.y*figureSize*(1+voiced*.21)+Math.cos(t*(19+tremor*18)+i*2.1)*movement*.63;
      }
      red=narrationElapsed/humanCut>node.k?1:0;
    } else if (disperse) {
      node.x += node.vx; node.y += node.vy;
      node.vx *= .975; node.vy *= .975;
    } else if (warning && warningDots?.length && i%3===0) {
      const [wx,wy] = warningDots[(i*19)%warningDots.length];
      const sx=width*.92/warningBounds.width, sy=height*.78/warningBounds.height;
      x=width*.5+(wx-warningBounds.x)*sx+random(-.65,.65)*sx;
      y=height*.5+(wy-warningBounds.y)*sy+random(-.45,.45)*sy;
      red = 1;
    } else if (!frozen) {
      const pulse = 1+.06*Math.sin(t*2+body.seed)+.25*Math.max(0,1-(now-body.fed)/1500);
      const size = body.size*(1+Math.min(feedCount,14)*.055)*pulse;
      const [along,across] = creatureShape(node,u,t,size);
      const cosHeading = Math.cos(body.heading), sinHeading = Math.sin(body.heading);
      x = body.x+along*cosHeading-across*sinHeading;
      y = body.y+along*sinHeading+across*cosHeading;
    }
    if (!disperse) {
      const ease = forming ? .013 + node.j*.038 : Math.min(.18,.045 + Math.max(0,now-reformAt)*.00002);
      node.x += (x-node.x)*ease;
      node.y += (y-node.y)*ease;
    }
    node.warningAlpha = warningAlpha;
    node.warning = Boolean(warning && warningDots?.length && i%3===0 && !frozen && !disperse);
    node.red = red;
    node.density = 0;
  }
  const dissolved = forming || frozen || disperse;
  const reform = reformAt ? Math.max(0,Math.min(1,(now-reformAt-1900)/2200)) : 1;
  if (!dissolved) drawCreatures(t,reform);
  drawParticleNetwork(t,dotSize*(forming?1.75+voiced*2.9+tremor*1.8:1),dissolved,1-reform*.82);
  if (!dissolved) drawFileTethers();
  bursts = bursts.filter(p => p.life > 0);
  for (const particle of bursts) {
    particle.life -= .025;
    particle.x += (particle.body.x-particle.x)*.055+random(-3,3);
    particle.y += (particle.body.y-particle.y)*.055+random(-3,3);
    stroke(255,particle.life*230);point(particle.x,particle.y);
  }
  ctx.restore();
  if(warning && !dissolved) {
    ctx.save();
    ctx.fillStyle=`rgba(0,0,0,${warningAlpha*.82})`;
    ctx.fillRect(0,0,width,height);
    ctx.restore();
    drawWarningSurface(t,warningAlpha);
  }
}
function prepareWarning() {
  if (warningDots) return;
  const mask=document.createElement('canvas');
  mask.width=220;mask.height=72;
  const ctx=mask.getContext('2d');
  ctx.font='900 53px Arial';
  ctx.fillStyle='white';
  ctx.fillText("DON’T",5,56);
  const pixels=ctx.getImageData(0,0,mask.width,mask.height).data;
  warningDots=[];
  for(let y=0;y<mask.height;y+=2) for(let x=0;x<mask.width;x+=2) {
    if(pixels[(y*mask.width+x)*4+3]>125) warningDots.push([x,y]);
  }
  if(!warningDots.length) return;
  const xs=warningDots.map(dot=>dot[0]),ys=warningDots.map(dot=>dot[1]);
  const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
  warningBounds={x:(left+right)/2,y:(top+bottom)/2,width:right-left,height:bottom-top};
}

function drawDust() {
  const ctx=drawingContext;
  const halfWidth=width*.5,halfHeight=height*.5;
  const radius=Math.max(1.35,1.24*width/height);
  const elapsed=millis()*.001;
  const dotScale=Math.max(4.9,height*.0058);
  visibleDust.length=0;
  ctx.save();
  ctx.globalCompositeOperation='lighter';
  for(const layer of dust) {
    const orbit=elapsed*layer.speed+layer.hue*.05;
    const c=Math.cos(orbit),s=Math.sin(orbit);
    const pitch=Math.cos(layer.tilt),tilt=Math.sin(layer.tilt);
    const hue=layer.hue+Math.sin(elapsed*.23+layer.tilt*4)*31;
    ctx.fillStyle=colorOf(hue,76,77,1);
    const stride=phase==='4'||phase==='6' ? 3 : 1;
    for(let index=0;index<layer.points.length;index+=stride) {
      const dot=layer.points[index];
      const rotatedX=dot.x*c+dot.z*s;
      const rotatedZ=dot.z*c-dot.x*s;
      const worldY=dot.y*1.25*pitch-rotatedZ*radius*tilt;
      const worldZ=(dot.y*1.25*tilt+rotatedZ*radius*pitch)*.84;
      const distance=3.7-worldZ;
      if(distance<.8) continue;
      const zoom=3.1/distance;
      const x=halfWidth+rotatedX*radius*zoom*halfHeight;
      const y=halfHeight+worldY*zoom*halfHeight;
      const size=dotScale*layer.size*dot.size*zoom;
      if(x < -size || x > width+size || y < -size || y > height+size) continue;
      const fog=Math.exp(-.048*distance*distance);
      ctx.globalAlpha=.12+fog*.66;
      ctx.beginPath();ctx.arc(x,y,size*.5,0,TAU);ctx.fill();
      dot.screenX=x;dot.screenY=y;visibleDust.push(dot);
    }
  }
  ctx.globalCompositeOperation='source-over';
  ctx.globalAlpha=1;
  if(visibleDust.length>1) for(let i=0;i<(phase==='4'||phase==='6'?4:11);i++) {
    const a=visibleDust[Math.floor(random(visibleDust.length))];
    const b=visibleDust[Math.floor(random(visibleDust.length))];
    if(a===b) continue;
    ctx.strokeStyle=`rgba(141,188,255,${random(.045,.17)})`;
    ctx.lineWidth=Math.max(.7,height*.0006);
    ctx.beginPath();ctx.moveTo(a.screenX,a.screenY);ctx.lineTo(b.screenX,b.screenY);ctx.stroke();
  }
  ctx.restore();
}
function creatureShape(node,u,t,size) {
  const {body,i,j,k} = node;
  const a = k*TAU, r = Math.sqrt(j), wave = t*1.45+body.seed;
  const pulse = 1+Math.sin(wave+a*3)*.14;
  let x,y;
  switch(body.kind) {
    case 0: { // Budding bubble colony
      const bud = i%5, angle = bud*TAU/5+wave*.12;
      const radius = (bud===0 ? .61 : .22+.07*Math.sin(wave+bud))*(1+.5*Math.pow(Math.max(0,Math.sin(wave*.55+bud)),5));
      const offset = bud===0 ? 0 : .68;
      x=Math.cos(a)*radius*pulse+Math.cos(angle)*offset;
      y=Math.sin(a)*radius*pulse+Math.sin(angle)*offset;
      break;
    }
    case 1: { // Breathing lattice
      const col=i%10-4.5, row=Math.floor(i/10)-4;
      x=col*.18+Math.floor(Math.sin(wave*.45+row*.4)*2)*.18;
      y=row*.18+Math.floor(Math.cos(wave*.41+col*.46)*2)*.18;
      break;
    }
    case 2:
    case 3:
    case 5:
    case 6: { // Samples from the same family of oscillating polar curves.
      const lobes=body.kind+1;
      const radius=r*(.65+.28*Math.cos(a*lobes+wave));
      x=Math.cos(a)*radius;
      y=Math.sin(a)*radius;
      break;
    }
    case 4: // Spiral shell
      x=Math.cos(u*TAU*2.6+wave*.2)*u*pulse;
      y=Math.sin(u*TAU*2.6+wave*.2)*u*pulse;
      break;
    case 7: // Folding torus
      x=Math.cos(a)*(.72+j*.18);
      y=Math.sin(a)*(.36+.22*Math.sin(wave))+Math.cos(a*2+wave)*.23;
      break;
    case 9: // The dot field collapses into the moving creature’s core.
      x=Math.cos(a)*r*.86;
      y=Math.sin(a)*r*.86;
      break;
    default: // Deforming star
      x=Math.cos(a)*r*(.75+.42*Math.cos(5*a+wave*.35));
      y=Math.sin(a)*r*(.75+.42*Math.cos(5*a+wave*.35));
  }
  return [x*size,y*size];
}

function drawParticleNetwork(t,dotSize,suppressLinks,bodyOpacity) {
  const ctx = drawingContext;
  const reach = dotSize*9, reachSquared = reach*reach;
  const warningNodes = [];
  ctx.save();
  ctx.lineCap = 'round';
  for (const body of organisms) body.hue = (body.kind*47+t*19+Math.sin(t*.63+body.seed)*48)%360;
  function connect(group, hue) {
    for(let i=0;i<group.length;i++) {
      const a = group[i];
      let links = 0;
      for(let j=i+1;j<group.length && links<4;j++) {
        const b = group[j], dx=a.x-b.x,dy=a.y-b.y,dist=dx*dx+dy*dy;
        if(dist>=reachSquared) continue;
        const near=1-Math.sqrt(dist)/reach;
        a.density+=near;b.density+=near;links++;
        ctx.strokeStyle = `hsla(${hue},90%,76%,${near*.46})`;
        ctx.lineWidth = dotSize*(.07+near*.58);
        ctx.beginPath();ctx.moveTo(a.x,a.y);
        if (near>.3 && (i+j+Math.floor(t*14))%17===0) {
          ctx.lineTo((a.x+b.x)*.5+Math.sin(t*61+i)*dotSize*2,(a.y+b.y)*.5+Math.cos(t*53+j)*dotSize*2);
        }
        ctx.lineTo(b.x,b.y);ctx.stroke();
      }
    }
  }
  if (!suppressLinks) {
    for(const node of nodes) if(node.warning) warningNodes.push(node);
    ctx.globalAlpha = warningNodes[0]?.warningAlpha ?? 1;
    connect(warningNodes,351);
  }
  const stride=phase==='6' && !suppressLinks ? 3 : 1;
  for(let i=0;i<nodes.length;i+=stride) {
    const node=nodes[i];
    if(!suppressLinks && !node.warning && node.body.pointCount>particlesPerCreature && node.i%2) continue;
    ctx.globalAlpha = node.warning ? node.warningAlpha : suppressLinks ? 1 : bodyOpacity;
    const hue = node.red ? 351 : suppressLinks ? 220 : node.body.hue+node.k*72;
    const glow = Math.min(1,node.density*.33+node.body.glow*.5);
    const flicker=.58+.42*Math.sin(t*(1.5+node.k*4)+node.i*1.7)**2;
    const size=dotSize*(.66+.38*flicker+.44*glow);
    if(node.body.kind===1 && !node.warning && !suppressLinks && bodyOpacity<.25) continue;
    const alpha = Math.min(1,(.32+node.j*.36+glow*.45)*flicker);
    if(glow>.45) {
      ctx.fillStyle = `hsla(${hue},95%,70%,${glow*.13})`;
      ctx.beginPath();ctx.arc(node.x,node.y,dotSize*(.9+glow),0,TAU);ctx.fill();
    }
    ctx.fillStyle = `hsla(${hue},95%,${node.red?61:78+glow*14}%,${alpha})`;
    if(node.body.kind===1 && !node.red && !suppressLinks) {
      ctx.globalAlpha=.19*flicker;
      ctx.strokeStyle=ctx.fillStyle;
      ctx.strokeRect(node.x-node.body.vx*3-size,node.y-node.body.vy*3-size,size*2,size*2);
      ctx.globalAlpha=1;
      ctx.fillRect(node.x-size*.46,node.y-size*.46,size*.92,size*.92);
    } else if(node.body.kind===4 && !node.red && !suppressLinks) {
      ctx.beginPath();ctx.moveTo(node.x,node.y-size*.66);
      ctx.lineTo(node.x+size*.58,node.y+size*.48);ctx.lineTo(node.x-size*.58,node.y+size*.48);
      ctx.closePath();ctx.fill();
    } else {
      ctx.beginPath();ctx.arc(node.x,node.y,size*.47,0,TAU);ctx.fill();
    }
  }
  ctx.restore();
}

function drawSignals(t) {
  const ctx = drawingContext, unit = Math.max(1,height/850);
  ctx.save();
  ctx.lineWidth=unit;
  for(let i=0;i<12;i++) {
    const cycle=t*(.06+i*.004)+i*.731;
    const phase=cycle%1;
    ctx.globalAlpha=Math.sin(phase*Math.PI)**3*.20;
    ctx.strokeStyle=ctx.fillStyle='#88b9f1';
    ctx.beginPath();
    if(i%2===0) {
      const y=phase*height;
      ctx.moveTo(0,y);ctx.lineTo(width,y);
    } else {
      const x=phase*width;
      ctx.moveTo(x,0);ctx.lineTo(x,height);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function makeStarCloud() {
  const tile=createGraphics(420,420);
  const ctx=tile.drawingContext;
  const next=()=>random();
  ctx.translate(210,210);
    const haze = ctx.createRadialGradient(0,0,0,0,0,205);
    haze.addColorStop(0,'#3956ab55');
    haze.addColorStop(.36,'#6262aa27');
    haze.addColorStop(1,'#151d5900');
    ctx.fillStyle=haze;
    ctx.fillRect(-210,-210,420,420);
    for(let i=0;i<390;i++) {
      const x=(next()+next()-1)*198;
      const y=x*.25+((next()+next()-1)*62);
      const r=.3+next()*1.6;
      ctx.fillStyle=colorOf(192+next()*88,78,.12+next()*.53);
      ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();
    }
  return tile;
}
function drawStarCloud(t,interrupted) {
  const ctx=drawingContext;
  const size=Math.min(width,height);
  ctx.save();
  ctx.globalAlpha=interrupted?.12:.48;
  for(let i=0;i<3;i++) {
    ctx.save();
    ctx.translate(width*(.22+i*.28)+Math.sin(t*.11+i)*size*.04,height*(.22+i*.25));
    ctx.rotate(-.48+i*.12);
    ctx.drawImage(starCloud.canvas,-size*.55,-size*.55,size*1.1,size*1.1);
    ctx.restore();
  }
  ctx.restore();
}

function drawGlyphRain(t) {
  const symbols='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const unit=Math.max(1,height/780);
  push();
  noStroke();
  textFont('monospace');
  for(const drop of glyphRain) {
    const progress=t*drop.speed+drop.phase;
    const lap=Math.floor(progress);
    const y=(progress-lap)*height;
    const x=((drop.x+lap*.381966)%1)*width;
    const glyph=Math.floor(t*(7+drop.size*5)+drop.cycle+lap*7)%symbols.length;
    const size=13*unit*drop.size;
    textSize(size);
    fill(150,201,239,45+drop.size*28);
    text(symbols[glyph],x,y);
    fill(86,142,211,24);
    text(symbols[(glyph+13)%symbols.length],x,y-size*1.25);
  }
  pop();
}

function drawWarningSurface(t,alpha) {
  const ctx=drawingContext;
  if(!warningBounds) return;
  const sx=width*.91/warningBounds.width, sy=height*.68/warningBounds.height;
  ctx.save();
  ctx.globalAlpha=alpha;
  ctx.fillStyle='#ff476d';
  const size=Math.max(2.3,Math.min(width,height)*.006);
  for(let i=0;i<warningDots.length;i+=2) {
    const [x,y]=warningDots[i];
    const dx=Math.sin(t*67+i*2.17)*size,dy=Math.cos(t*53+i*1.31)*size;
    ctx.fillRect(width*.5+(x-warningBounds.x)*sx+dx,height*.5+(y-warningBounds.y)*sy+dy,size,size);
  }
  ctx.restore();
}
function drawFileBox(x,y,unit,name) {
  const ctx=drawingContext;
  ctx.save();
  ctx.font=`${11*unit}px Arial`;
  const half=Math.max(21*unit,ctx.measureText(name).width*.5+12*unit);
  const left=x-half,right=x+half,top=y-26*unit,bottom=y+37*unit;
  ctx.lineWidth=Math.max(1,unit*.55);
  ctx.strokeStyle=phase==='7.1'||phase==='7.2'?'#8fc0ff0b':'#8fc0ff29';
  ctx.beginPath();
  ctx.moveTo(0,top);ctx.lineTo(width,top);
  ctx.moveTo(0,bottom);ctx.lineTo(width,bottom);
  ctx.moveTo(left,0);ctx.lineTo(left,height);
  ctx.moveTo(right,0);ctx.lineTo(right,height);
  ctx.stroke();
  ctx.strokeStyle='#a1cbff9e';
  ctx.strokeRect(left,top,right-left,bottom-top);
  ctx.restore();
}

function separateOrganisms() {
  const growth=1+Math.min(feedCount,14)*.035;
  const clearance=[1.02,1.05,1.05,1.05,1.02,1.05,1.05,.93,1.04,1.42];
  for(let pass=0;pass<4;pass++) {
    for(let i=0;i<organisms.length;i++) for(let j=i+1;j<organisms.length;j++) {
      const a=organisms[i],b=organisms[j];
      const spacing=(a.size*clearance[a.kind]+b.size*clearance[b.kind])*growth*.88+2;
      let dx=b.x-a.x,dy=b.y-a.y;
      if(Math.abs(dx)>=spacing || Math.abs(dy)>=spacing) continue;
      if(dx===0 && dy===0) dx=.01;
      const distance=Math.hypot(dx,dy);
      if(distance>=spacing) continue;
      const nx=dx/distance,ny=dy/distance;
      const push=(spacing-distance)*.51;
      a.x-=nx*push;a.y-=ny*push;
      b.x+=nx*push;b.y+=ny*push;
      const approach=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;
      if(approach>0) {
        const impulse=approach*.38;
        a.vx-=nx*impulse;a.vy-=ny*impulse;
        b.vx+=nx*impulse;b.vy+=ny*impulse;
      }
    }
  }
}

function selectContenders(now) {
  const files=filesInWater.filter(file=>file.active&&!file.empty&&file.y<=height);
  const picked=new Set(files.map(file=>file.owner).filter(Boolean));
  const candidates=[];
  for(const body of organisms) {
    if(picked.has(body)) continue;
    let distance=Infinity;
    for(const file of files) {
      const recentlyReleased=file.previousOwner===body && now-file.releasedAt<=2000;
      if(recentlyReleased && !file.owner) continue;
      distance=Math.min(distance,Math.hypot(file.x-body.x,file.y-body.y));
    }
    if(Number.isFinite(distance)) candidates.push({body,distance});
  }
  candidates.sort((a,b)=>a.distance-b.distance);
  for(const {body} of candidates) {
    if(picked.size>=2) break;
    picked.add(body);
  }
  return picked;
}

function keepCreatureInFrame(body,spread,originX) {
  const stretch=body.kind===9 ? 1.68 : body.kind===4 ? 1.3 : 1.16;
  const extent=body.size*(1+Math.min(feedCount,14)*.035)*stretch;
  const insetX=Math.min(width*.46,extent), insetY=Math.min(height*.46,extent);
  const left=(insetX+originX*spread)/(1+spread);
  const right=(width-insetX+originX*spread)/(1+spread);
  const top=(insetY+height*spread)/(1+spread);
  const bottom=(height-insetY+height*spread)/(1+spread);
  const isInside=body.x>=left && body.x<=right && body.y>=top && body.y<=bottom;
  body.entered ||= isInside;
  if(!body.entered) {
    body.vx+=(Math.max(left,Math.min(right,body.x))-body.x)*.015;
    body.vy+=(Math.max(top,Math.min(bottom,body.y))-body.y)*.015;
    return;
  }
  const x=Math.max(left,Math.min(right,body.x));
  const y=Math.max(top,Math.min(bottom,body.y));
  if(x!==body.x && (body.x-x)*body.vx>0) body.vx*=-.32;
  if(y!==body.y && (body.y-y)*body.vy>0) body.vy*=-.32;
  body.x=x;body.y=y;
}

function steerAroundScreen(body,now,unit,pursuing) {
  if(!body.entered) return;
  const edgeX=Math.min(width*.42,body.size*1.75);
  const edgeY=Math.min(height*.42,body.size*1.75);
  const corner=(body.x<edgeX||body.x>width-edgeX)&&(body.y<edgeY||body.y>height-edgeY);
  if(corner && !body.wasAtCorner) body.roamUntil=0;
  body.wasAtCorner=corner;
  const reached=body.roamX!==undefined && Math.hypot(body.x-body.roamX,body.y-body.roamY)<body.size*.55;
  if(!body.roamUntil || now>body.roamUntil || reached) {
    body.roamUntil=now+random(5000,10000);
    body.roamX=random(width*(body.x<width*.5?.55:.17),width*(body.x<width*.5?.83:.45));
    body.roamY=random(height*.18,height*.82);
  }
  const dx=body.roamX-body.x,dy=body.roamY-body.y;
  const gap=Math.max(1,Math.hypot(dx,dy));
  const force=unit*(corner?.62:pursuing?.04:.29);
  body.vx+=dx/gap*force;
  body.vy+=dy/gap*force;
}

function fileBorderPosition(file) {
  const index=filesInWater.indexOf(file);
  const side=index%4;
  const count=Math.ceil((filesInWater.length-side)/4);
  const fraction=(Math.floor(index/4)+1)/(count+1);
  const unit=Math.max(1.45,height/700);
  const ctx=drawingContext;
  ctx.save();
  ctx.font=`${11*unit}px Arial`;
  const nameWidth=ctx.measureText(file.name).width;
  ctx.restore();
  const insetX=Math.min(width*.34,Math.max(25*unit,nameWidth*.5+18*unit));
  const spanX=Math.max(0,width-2*insetX);
  const insetY=Math.min(height*.18,48*unit);
  if(side===0) return {x:insetX+fraction*spanX,y:insetY};
  if(side===2) return {x:insetX+fraction*spanX,y:height-insetY};
  const y=insetY+fraction*(height-insetY*2);
  return {x:side===1 ? width-insetX : insetX,y};
}


function clampWhiteout(value) {
  const progress=Math.max(0,Math.min(1,value));
  return progress*progress*(3-2*progress);
}
