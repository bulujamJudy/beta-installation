// Shared, local luminance sampler. Explicit operator changes rebuild cached targets.
const portraitOptions = {resolution:200,contrast:1.12,backgroundCutoff:.92};
let portraitCloud = [], portraitGlow, portraitGrain, portraitGrainCount = 0;
const portraitSource = new Image();
let portraitReady = false;
const portraitLimit = 1800;
const pointHash = i => {
  const n=Math.sin(i*127.1+17.3)*43758.5453;
  return n-Math.floor(n);
};
const clampPoint = (v,min=0,max=1) => Math.max(min,Math.min(max,v));

function samplePortrait() {
  if(!portraitReady) return;
  const canvas=document.createElement('canvas');
  canvas.width=portraitOptions.resolution;
  canvas.height=Math.round(canvas.width*portraitSource.naturalHeight/portraitSource.naturalWidth);
  const context=canvas.getContext('2d',{willReadFrequently:true});
  context.drawImage(portraitSource,0,0,canvas.width,canvas.height);
  const pixels=context.getImageData(0,0,canvas.width,canvas.height).data;
  const luminances=new Float32Array(canvas.width*canvas.height);
  for(let i=0;i<luminances.length;i++) {
    const at=i*4;
    luminances[i]=(pixels[at]*.2126+pixels[at+1]*.7152+pixels[at+2]*.0722)/255;
  }
  if(document.querySelector('#field')) portraitGrain=makeGrainPortrait(luminances,canvas.width,canvas.height);
  const weighted=[];
  let total=0;
  for(let y=0;y<canvas.height;y++) for(let x=0;x<canvas.width;x++) {
    const at=y*canvas.width+x;
    const luminance=luminances[at];
    if(luminance>=portraitOptions.backgroundCutoff) continue;
    const distance=5, stride=canvas.width*distance;
    const local=(luminances[y*canvas.width+Math.max(0,x-distance)]
      +luminances[y*canvas.width+Math.min(canvas.width-1,x+distance)]
      +luminances[Math.max(x,at-stride)]
      +luminances[Math.min((canvas.height-1)*canvas.width+x,at+stride)])*.25;
    const rgba=at*4;
    const chroma=(Math.max(pixels[rgba],pixels[rgba+1],pixels[rgba+2])-Math.min(pixels[rgba],pixels[rgba+1],pixels[rgba+2]))/255;
    const edge=Math.max(0,local-luminance);
    const shadow=clampPoint((.958-luminance)*1.27);
    const detail=edge*(.75+2.5*chroma);
    if(shadow<.018) continue;
    const ink=clampPoint(shadow**(1/portraitOptions.contrast)+detail*2.15);
    const lower=y/canvas.height;
    // Fade pale clothes and the lower image before they meet the white surround.
    const fade=1-clampPoint((lower-.61)/.35);
    const midtone=Math.max(0,1-Math.abs(luminance-.59)/.36);
    const nearWhite=chroma<.08 && luminance>.82 ? .29 : 1;
    const weight=(Math.min(.57,Math.sqrt(ink))*(.54+midtone*.75)+detail*5.7)
      *(.11+.89*fade**1.65)*nearWhite;
    if(weight<.02) continue;
    total+=weight;
    weighted.push({x,y,ink:ink*(.29+.71*fade),total});
  }
  if(!weighted.length) return;
  const sampled=[];
  let cursor=0;
  for(let i=0;i<portraitLimit;i++) {
    const threshold=(i+pointHash(i+19))*total/portraitLimit;
    while(cursor<weighted.length-1 && weighted[cursor].total<threshold) cursor++;
    const hit=weighted[cursor];
    const x=((hit.x+pointHash(i+13))/canvas.width-.5)*1.48;
    const y=((hit.y+pointHash(i+189))/canvas.height-.45)*1.82;
    const flowY=y+.17;
    const distance=Math.hypot(x,flowY);
    const normal=Math.max(.075,distance);
    sampled.push({
      x,y,distance,flowX:x/normal,flowY:flowY/normal,
      ink:hit.ink,
      depth:hit.ink*.09+pointHash(i+817)*.08
    });
  }
  // Coprime stride keeps the full image represented at every particle budget.
  portraitCloud=sampled.map((_,i)=>sampled[(i*811)%portraitLimit]);
  portraitGlow=document.createElement('canvas');
  portraitGlow.width=96;portraitGlow.height=120;
  const glow=portraitGlow.getContext('2d');
  glow.fillStyle='#2448d1';
  for(const point of portraitCloud) {
    glow.globalAlpha=.045+point.ink*.22;
    const x=(point.x/1.48+.5)*96,y=(point.y/1.82+.45)*120;
    glow.beginPath();glow.arc(x,y,1.8,0,Math.PI*2);glow.fill();
  }
  const blur=document.createElement('canvas');
  blur.width=96;blur.height=120;
  const brush=blur.getContext('2d');
  brush.filter='blur(1.4px)';
  brush.drawImage(portraitGlow,0,0);
  portraitGlow=blur;

}
portraitSource.addEventListener('load',()=>{portraitReady=true;samplePortrait();});
portraitSource.src='./assets/39b348ac4f2cc822424bac2a9f9a3278.jpg';

// Stipple a new texture from luminance. Only the generated pixels are drawn.
function makeGrainPortrait(luminances,sourceWidth,sourceHeight) {
  const texture=document.createElement('canvas');
  texture.width=360;
  texture.height=Math.round(texture.width*sourceHeight/sourceWidth);
  const layerCount=6;
  const sizes=[1,1.24,1.52];
  const bins=Array.from({length:12*layerCount*sizes.length},()=>new Path2D());
  portraitGrainCount=0;
  const hash=(x,y,salt)=>{
    let n=Math.imul(x+203,374761393)^Math.imul(y+733,668265263)^salt;
    n=Math.imul(n^(n>>>13),1274126177);
    return ((n^(n>>>16))>>>0)/4294967296;
  };
  const noise=(x,y,salt)=>{
    const ix=Math.floor(x),iy=Math.floor(y);
    const u=x-ix,v=y-iy;
    const a=hash(ix,iy,salt)*(1-u)+hash(ix+1,iy,salt)*u;
    const b=hash(ix,iy+1,salt)*(1-u)+hash(ix+1,iy+1,salt)*u;
    return a*(1-v)+b*v;
  };
  for(let y=0;y<texture.height;y++) for(let x=0;x<texture.width;x++) {
    const u=x/texture.width,v=y/texture.height;
    const warpX=(noise(x/13,y/13,37)-.5)*.053+(hash(x,y,71)-.5)*.027;
    const warpY=(noise(x/15,y/15,83)-.5)*.039+(hash(x,y,19)-.5)*.023;
    const original=luminances[Math.floor(v*sourceHeight)*sourceWidth+Math.floor(u*sourceWidth)];
    if(original>=portraitOptions.backgroundCutoff) continue;
    const sx=Math.floor(clampPoint(u+warpX,0,.9999)*sourceWidth);
    const sy=Math.floor(clampPoint(v+warpY,0,.9999)*sourceHeight);
    const luminance=luminances[sy*sourceWidth+sx];
    if(luminance>=portraitOptions.backgroundCutoff) continue;
    const shadow=clampPoint((.974-luminance)*1.20)**(.80/portraitOptions.contrast);
    const cluster=(noise(x/5,y/5,109)-.5)*.38+(noise(x/19,y/19,61)-.5)*.23;
    const speck=hash(x,y,97);
    const fade=1-clampPoint((v-.59)/.37);
    const probability=clampPoint(shadow*1.10+cluster*(.24+.76*shadow));
    const ink=speck<probability ? (.48+shadow*.55)*(.58+hash(x,y,177)*.42) : 0;
    const mist=speck<.27 ? .026+hash(x,y,16)*.066 : 0;
    if(hash(x,y,509)>.35) continue;
    const opacity=clampPoint(Math.max(ink,mist))*fade;
    if(opacity<.024) continue;
    const shade=shadow>.66?0:shadow>.32?1:2;
    const alpha=Math.min(3,Math.floor(opacity*4));
    const layer=Math.floor(hash(x,y,867)*layerCount);
    const radius=.48+hash(x,y,232)*.36+shadow*.15;
    const cx=x+.5,cy=y+.5;
    portraitGrainCount++;
    for(let variant=0;variant<sizes.length;variant++) {
      const path=bins[(layer*sizes.length+variant)*12+shade*4+alpha];
      const r=radius*sizes[variant];
      path.moveTo(cx+r,cy);
      path.arc(cx,cy,r,0,Math.PI*2);
    }
  }
  const colors=['#0e1436','#1e2b65','#324680'];
  const alphas=[.15,.43,.67,.94];
  return Array.from({length:layerCount},(_,layer)=>sizes.map((_,variant)=>{
    const cached=document.createElement('canvas');
    cached.width=texture.width;cached.height=texture.height;
    const brush=cached.getContext('2d');
    for(let i=0;i<12;i++) {
      brush.fillStyle=colors[Math.floor(i/4)];
      brush.globalAlpha=alphas[i%4];
      brush.fill(bins[(layer*sizes.length+variant)*12+i]);
    }
    return cached;
  }));
}
