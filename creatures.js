// The projected organisms each have their own motion and drawing method.
function drawCreatures(t, opacity) {
  const ctx = drawingContext;
  for (const body of organisms) {
    const carried = filesInWater.some(file => file.owner === body);
    const clock = t + body.seed;
    const hue = (body.kind*39 + 193 + 38*Math.sin(clock*.14))%360;
    const size = body.size*(1+Math.min(feedCount,14)*.035);
    if(body.kind===9) {drawDotFieldCreature(body,t,hue,size,opacity,carried);continue;}
    if(body.kind===1) {drawGlobalLattice(body,clock,hue,size,opacity);continue;}
    ctx.save();
    ctx.translate(body.x,body.y);
    ctx.rotate(body.heading*creatureRotation[body.kind]);
    ctx.scale(size,size);
    ctx.lineWidth = .019;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.globalAlpha = opacity*(carried ? 1 : .84);
    creatureForms[body.kind](ctx,clock,hue,carried);
    ctx.restore();
  }
}

const creatureRotation = [0,0,1,.2,1,1,.18,1,0];
const colorOf = (h,l,a) => `hsla(${h},85%,${l}%,${a})`;
function membrane(ctx,x,y,rx,ry,hue) {
  const gradient = ctx.createRadialGradient(x-rx*.2,y-ry*.25,0,x,y,Math.max(rx,ry));
  gradient.addColorStop(0,colorOf(hue+40,64,.24));
  gradient.addColorStop(.78,colorOf(hue,42,.33));
  gradient.addColorStop(1,colorOf(hue+25,76,.18));
  ctx.fillStyle=gradient;
  ctx.strokeStyle=colorOf(hue,79,.75);
  ctx.beginPath();
  ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);
  ctx.fill();ctx.stroke();
}
const creatureForms = [
  function bubbles(ctx,t,h) {
    const circles=[{x:0,y:0,r:.55+.05*Math.sin(t*1.7)}];
    for(let i=0;i<5;i++) {
      const angle=i*1.257+t*.22, growth=(.5+.5*Math.sin(t*1.5+i))**2;
      const distance=.36+growth*.35;
      circles.push({x:Math.cos(angle)*distance,y:Math.sin(angle)*distance,r:.15+growth*.21});
    }
    drawBubbleUnion(circles,h);
  },
  null, // The lattice renders directly on the projection's fixed grid.
  (ctx,t,h) => polarCreature(ctx,t,h,3,true),
  (ctx,t,h) => polarCreature(ctx,t,h,4),
  function shell(ctx,t,h) {
    ctx.rotate(t*.16);
    for(let i=0;i<13;i++) {
      const u=(i+1)/13, a=i*.61, r=u*.74;
      ctx.save();ctx.translate(Math.cos(a)*r,Math.sin(a)*r);ctx.rotate(a);
      ctx.beginPath();ctx.moveTo(-u*.24,-u*.11);ctx.lineTo(u*.55,0);ctx.lineTo(-u*.24,u*.11);ctx.closePath();
      ctx.fillStyle=colorOf(h+i*10,54,.24);ctx.fill();
      ctx.strokeStyle=colorOf(h+i*10,76,.66);ctx.stroke();ctx.restore();
    }
  },
  (ctx,t,h) => polarCreature(ctx,t,h,6,true),
  (ctx,t,h) => polarCreature(ctx,t,h,7),
  function rings(ctx,t,h) {
    for(let i=0;i<4;i++) {
      ctx.save();
      ctx.rotate(i*.65+t*.34);
      const wobble=.14+.17*Math.abs(Math.sin(t*1.12+i*.8));
      membrane(ctx,0,0,.78-i*.1,wobble,h+i*22);
      ctx.restore();
    }
  },
  function flare(ctx,t,h,carried) {
    const burst=(.5+.5*Math.sin(t*(carried?3.6:2.1)))**5;
    for(let i=0;i<19;i++) {
      ctx.save();ctx.rotate(i*.331+t*.23);
      const reach=.56+burst*(.42+.21*Math.sin(i*8));
      ctx.beginPath();ctx.moveTo(.23,0);ctx.quadraticCurveTo(reach*.7,.11,reach,0);
      ctx.strokeStyle=colorOf(h+i*8,73,.45+burst*.37);ctx.stroke();
      ctx.restore();
    }
    membrane(ctx,0,0,.29,.29,h);
  }
];

function drawFileTethers() {
  if(!organisms.length) return;
  const ctx=drawingContext;
  const unit=Math.max(1,height/850);
  ctx.save();
  ctx.lineWidth=unit*.8;
  for(const file of filesInWater) {
    if(!file.active || file.empty || file.drawY>height || file.drawX===undefined) continue;
    const count=organisms.length>8?2:1;
    const start=Math.floor(random(organisms.length));
    for(let i=0;i<count;i++) {
      const body=organisms[(start+i)%organisms.length];
      const angle=random(TAU), radius=random(.15,.7)*body.size;
      ctx.strokeStyle=colorOf(random(165,245),82,random(.13,.46));
      ctx.beginPath();
      ctx.moveTo(file.drawX+random(-8,8)*unit,file.drawY+random(-10,10)*unit);
      ctx.lineTo(body.x+Math.cos(angle)*radius,body.y+Math.sin(angle)*radius);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawGlobalLattice(body,t,hue,size,opacity) {
  const cell=Math.max(9,Math.min(width,height)*.020);
  const startX=Math.floor((body.x-size)/cell);
  const endX=Math.ceil((body.x+size)/cell);
  const startY=Math.floor((body.y-size)/cell);
  const endY=Math.ceil((body.y+size)/cell);
  const ctx=drawingContext;
  ctx.save();
  ctx.lineWidth=Math.max(1,cell*.055);
  for(let row=startY;row<=endY;row++) for(let col=startX;col<=endX;col++) {
    const x=col*cell, y=row*cell;
    const dx=(x+cell*.5-body.x)/size, dy=(y+cell*.5-body.y)/size;
    const distance=Math.hypot(dx,dy);
    const wave=.08*Math.sin(col*.82+row*.64+t*2.4);
    const expansion=.82+.14*Math.sin(t*1.3)+wave;
    const alpha=Math.max(0,Math.min(1,(expansion-distance)*3))*opacity;
    if(alpha<.025) continue;
    const band=Math.max(0,Math.min(1,.5+.36*dx+.26*dy));
    const tint=hue-38+band*125;
    ctx.fillStyle=colorOf(tint,48+band*19,alpha*.48);
    const edge= Math.min(1,distance**1.8*1.75);
    const flicker=.22+.78*noise(col*.41,row*.41,t*4);
    ctx.strokeStyle=colorOf(tint+74*noise(row*.37,col*.31,t*1.8),79,alpha*edge*flicker);
    ctx.fillRect(x,y,cell,cell);
    ctx.strokeRect(x,y,cell,cell);
  }
  ctx.restore();
}

function drawBubbleUnion(circles,hue) {
  const ctx=drawingContext;
  const gradient=ctx.createRadialGradient(-.18,-.23,0,0,0,.99);
  gradient.addColorStop(0,colorOf(hue+38,62,.34));
  gradient.addColorStop(1,colorOf(hue,39,.17));
  ctx.fillStyle=gradient;
  ctx.beginPath();
  for(const circle of circles) {
    ctx.moveTo(circle.x+circle.r,circle.y);
    ctx.arc(circle.x,circle.y,circle.r,0,TAU);
    ctx.closePath();
  }
  ctx.fill();
  ctx.strokeStyle=colorOf(hue,81,.81);
  ctx.beginPath();
  for(const circle of circles) {
    const cuts=[0,TAU];
    for(const neighbor of circles) {
      if(circle===neighbor) continue;
      const dx=neighbor.x-circle.x,dy=neighbor.y-circle.y,d=Math.hypot(dx,dy);
      if(d>=circle.r+neighbor.r || d<=Math.abs(circle.r-neighbor.r)) continue;
      const direction=Math.atan2(dy,dx);
      const angle=Math.acos((circle.r**2+d**2-neighbor.r**2)/(2*circle.r*d));
      cuts.push((direction-angle+TAU)%TAU,(direction+angle+TAU)%TAU);
    }
    cuts.sort((a,b)=>a-b);
    for(let i=1;i<cuts.length;i++) {
      const start=cuts[i-1],end=cuts[i],mid=(start+end)*.5;
      const x=circle.x+Math.cos(mid)*circle.r,y=circle.y+Math.sin(mid)*circle.r;
      if(circles.some(other=>other!==circle && Math.hypot(x-other.x,y-other.y)<other.r)) continue;
      ctx.moveTo(circle.x+Math.cos(start)*circle.r,circle.y+Math.sin(start)*circle.r);
      ctx.arc(circle.x,circle.y,circle.r,start,end);
    }
  }
  ctx.stroke();
}

function polarCreature(ctx,t,hue,lobes,filled=false) {
  ctx.rotate(t*(lobes%2 ? .18 : -.15));
  const period = filled ? 3.1 : 3.8;
  for(let ring=0;ring<5;ring++) {
    const age=(t/period+ring/5)%1;
    const scale=.14+age*1.04;
    const envelope=Math.min(1,age/.10)*Math.min(1,(1-age)/.28);
    if(envelope<.01) continue;
    ctx.beginPath();
    for(let i=0;i<=84;i++) {
      const a=i*TAU/84;
      const r=scale*(.70+.23*Math.cos(lobes*a+t*1.3-age*.95));
      const x=r*Math.cos(a), y=r*Math.sin(a);
      if(i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
    }
    ctx.closePath();
    if(filled || age>.62) {
      ctx.fillStyle=colorOf(hue+age*90,55,envelope*(filled?.26:.11));
      ctx.fill();
    }
    if(!filled) {
      ctx.strokeStyle=colorOf(hue+age*100,76,envelope*.76);
      ctx.stroke();
    }
  }
}

// Stationary grid points swell toward the moving core, then shrink behind it.
function drawDotFieldCreature(body,t,hue,size,opacity,carried) {
  const motion = body.dotMotion ??= {scale:1,velocity:0,trail:[],lastSample:0,wasCarrying:false};
  if (carried && !motion.wasCarrying) motion.velocity += .32;
  motion.wasCarrying = carried;
  const target = (carried ? 1.42 : .96) + .13*Math.sin(t*3+body.seed);
  motion.velocity = (motion.velocity+(target-motion.scale)*.12)*.8;
  motion.scale += motion.velocity;

  if (t-motion.lastSample >= .052) {
    motion.trail.push({x:body.x,y:body.y});
    if (motion.trail.length > 10) motion.trail.shift();
    motion.lastSample = t;
  }

  const spacing = Math.max(6,size*.15);
  const radius = size*1.65;
  const left = Math.max(0,Math.floor((body.x-radius)/spacing));
  const right = Math.min(Math.floor(width/spacing),Math.ceil((body.x+radius)/spacing));
  const top = Math.max(0,Math.floor((body.y-radius)/spacing));
  const bottom = Math.min(Math.floor(height/spacing),Math.ceil((body.y+radius)/spacing));

  push();
  noFill();
  for(let i=1;i<motion.trail.length;i++) {
    const a=motion.trail[i-1], b=motion.trail[i];
    const freshness=i/motion.trail.length;
    stroke(colorOf(hue+30,81,opacity*freshness*.63));
    strokeWeight(Math.max(1,spacing*.28*freshness));
    line(a.x,a.y,b.x,b.y);
  }

  noStroke();
  for(let row=top;row<=bottom;row++) for(let col=left;col<=right;col++) {
    const x=(col+.5)*spacing, y=(row+.5)*spacing;
    const proximity=Math.max(0,1-Math.hypot(x-body.x,y-body.y)/radius);
    if(proximity<=.025) continue;
    const shimmer=noise(col*.32,row*.32,t*1.6);
    const bloom=proximity**1.65;
    const diameter=spacing*(.07+1.52*bloom)*motion.scale*(.77+shimmer*.50);
    const tint=hue+shimmer*105+proximity*26;
    fill(colorOf(tint,55+35*bloom,opacity*(.14+.76*bloom)));
    circle(x,y,diameter);
  }
  pop();
}
