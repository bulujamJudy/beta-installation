// Pose changes move the image-derived portrait as data, without facial rigging.
const characterOptions = {
  count:800, size:1, opacity:.92, abstraction:.34, dispersion:1,
  glow:.74, background:.64, speech:1, fps:30
};
const characterParticleBudget=scene=>Math.min(portraitLimit,Math.round(characterOptions.count*(scene==='6'?.76:1)));
const characterPreview = {name:'',until:0,started:0};
const characterMotion = {energy:0,zoom:1,cohesion:.065,spread:0,yaw:0,intrusion:0,visibility:0};
const characterLerp=(a,b,t)=>a+(b-a)*t;

function setCharacterPreview(name) {
  const now=performance.now();
  Object.assign(characterPreview,{name,started:now,until:name?now+6500:0});
}
function updateCharacter(now,scene,visual,alert,pointer,width) {
  const preview=now<characterPreview.until ? characterPreview.name : '';
  const dormant=preview==='DORMANT'||(!preview&&scene==='0');
  const waking=preview==='WAKING'||(!preview&&scene==='1'&&now-(window.characterAwakeAt ?? -10000)<1600);
  const intrusion=preview==='INTERRUPTED' ? .94 : alert ? .72 : scene==='6' ? (window.characterIntrusion ?? 0) : 0;
  const speaking=preview==='SPEAKING'||window.voiceActive;
  const accent=Math.exp(-Math.max(0,now-(window.voiceAccent ?? now))/220);
  const voiceLevel=window.betaAudioLevel;
  const syllables=.55+.45*Math.sin(now*.009)**2;
  const drive=Number.isFinite(voiceLevel) ? voiceLevel : (.19+.65*accent)*syllables*(window.voiceVolume ?? 1);
  const m=characterMotion;
  const level=speaking?clampPoint((drive+(preview==='SPEAKING'?.2:0))*characterOptions.speech):0;
  m.energy=characterLerp(m.energy,level,level>m.energy?.42:.20);
  const zoom=1+m.energy*.34;
  m.zoom=characterLerp(m.zoom,zoom,zoom>m.zoom?.37:.24);
  const wakeTime=now-(preview==='WAKING'?characterPreview.started:(window.characterAwakeAt ?? 0));
  m.wakePulse=waking ? Math.sin(clampPoint(wakeTime/1180)*Math.PI)*.24 : 0;
  m.flow=characterLerp(m.flow ?? 0,dormant ? 0 : m.energy*.39+m.wakePulse,.21);
  m.cohesion=characterLerp(m.cohesion,dormant?.031:intrusion?.043:waking?.068:.077,.10);
  m.spread=characterLerp(m.spread,dormant?.19:intrusion?.082:.012,.07);
  m.visibility=characterLerp(m.visibility,dormant?.20:1,waking?.041:.088);
  m.intrusion=characterLerp(m.intrusion,intrusion,.23);
  const presence=window.characterPresence;
  const x=presence && now-presence.at<1000 ? presence.x : now-pointer.at<4500 ? pointer.x/width : .5;
  const gaze=preview==='GAZE' ? Math.sin(now*.002)*.74 : clampPoint((x-.5)*2,-1,1);
  m.yaw=characterLerp(m.yaw,dormant?0:gaze*.078,.065);
  m.visual=preview==='EXAMINING' ? 'heartbeat' : preview || (scene==='2.2'&&intrusion) ? 'face' : visual;
  return m;
}
