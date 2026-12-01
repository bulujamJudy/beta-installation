import {GridHelper, Group, PerspectiveCamera, Vector3} from './vendor/three/three.module.min.js';

// The same camera and pose project both figures into the existing p5 particle field.
const camera = new PerspectiveCamera(2*Math.atan(1/4)*180/Math.PI,1,.1,20);
camera.position.set(0,0,4);
camera.updateMatrixWorld();
const pose = new Group();
const point = new Vector3();
const grid = new GridHelper(2.4,10);
grid.position.y = -.98;
grid.updateMatrix();
const gridVertices = grid.geometry.getAttribute('position');
const first = new Vector3(), second = new Vector3();

function setPose(yaw,pitch,roll) {
  pose.rotation.set(pitch,yaw,roll);
  pose.updateMatrix();
}
function project(x,y,z) {
  return point.set(x,-y,z).applyMatrix4(pose.matrix).project(camera);
}
function doctorDepth(x,y) {
  const head = Math.sqrt(Math.max(0,1-(x/.61)**2-((y+.48)/.53)**2));
  const torso = Math.sqrt(Math.max(0,1-(x/1.1)**2-((y-.57)/.64)**2));
  const nose = .16*Math.exp(-((x/.12)**2+((y+.31)/.16)**2));
  return Math.max(.36*head,.20*torso)+nose;
}
function humanTarget(index,u,v) {
  const angle=v*Math.PI*2, z=2*u-1;
  const rim=Math.sqrt(1-z*z);
  const a=Math.cos(angle)*rim, b=Math.sin(angle)*rim;
  const region=index%10;
  if(region<5) {
    const jaw=.82+.18*(1-b)*.5;
    const nose=.15*Math.exp(-((a/.24)**2+((b-.16)/.34)**2))*Math.max(0,z);
    return {x:a*.37*jaw,y:-.58+b*.48,z:z*.29+nose};
  }
  if(region===5) return {x:a*.18,y:-.10+b*.26,z:z*.18};
  return {x:a*(.68-.16*b),y:.52+b*.53,z:z*.25};
}
function drawGuide(ctx,x,y,scale,alpha) {
  ctx.save();
  ctx.globalAlpha=alpha;
  ctx.strokeStyle='#ff728d';
  ctx.lineWidth=1;
  ctx.beginPath();
  for(let index=0;index<gridVertices.count;index+=2) {
    first.fromBufferAttribute(gridVertices,index).applyMatrix4(grid.matrix).applyMatrix4(pose.matrix).project(camera);
    second.fromBufferAttribute(gridVertices,index+1).applyMatrix4(grid.matrix).applyMatrix4(pose.matrix).project(camera);
    ctx.moveTo(x+first.x*scale,y-first.y*scale);
    ctx.lineTo(x+second.x*scale,y-second.y*scale);
  }
  ctx.stroke();
  ctx.restore();
}
window.BetaFigure = {setPose,project,doctorDepth,humanTarget,drawGuide};
