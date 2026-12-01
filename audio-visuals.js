// Use the recording's actual waveform. No microphone access is needed.
const disclaimerCanvas = document.querySelector('#disclaimer-wave');
const waveContext = disclaimerCanvas.getContext('2d');
let recordingContext, recordingFrame, activeRecording;
let disclaimerSignal = null, crusherLoading = false, crusherReady = false;
const recordingCleanup = new WeakMap();

function unlockRecordingAudio() {
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  if(!AudioEngine) return;
  try {
    recordingContext ??= new AudioEngine();
    if(!crusherLoading && recordingContext.audioWorklet) {
      crusherLoading=true;
      recordingContext.audioWorklet.addModule('./voice-crusher.js')
        .then(()=>{crusherReady=true;}).catch(()=>{});
    }
    if(recordingContext.state==='suspended') recordingContext.resume().catch(()=>{});
  } catch {}
}
window.addEventListener('pointerdown',unlockRecordingAudio,{capture:true,once:true});
window.addEventListener('keydown',unlockRecordingAudio,{capture:true,once:true});

function monitorRecording(track,group) {
  if(!['human','disclaimers','beta'].includes(group) || !recordingContext) return;
  let source, analyser, crusher;
  try {
    analyser=recordingContext.createAnalyser();
    analyser.fftSize=256;
    source=recordingContext.createMediaElementSource(track);
    source.connect(analyser);
    if(group==='human' && crusherReady) {
      try {crusher=new AudioWorkletNode(recordingContext,'beta-voice-crusher');} catch {}
    }
    if(crusher) {
      analyser.connect(crusher);
      crusher.connect(recordingContext.destination);
    } else analyser.connect(recordingContext.destination);
  } catch { return; }
  const samples=new Float32Array(analyser.fftSize);
  track.addEventListener('playing',() => {
    if(tracks.get(group)!==track) return;
    activeRecording={track,source,analyser};
    if(group==='disclaimers') disclaimerCanvas.hidden=false;
    if(group==='beta') {window.voiceActive=true;window.betaAudioLevel=0;}
    let lastUpdate=0;
    const update=now=>{
      if(activeRecording?.track!==track) return;
      if(now-lastUpdate>=32) {
        lastUpdate=now;
        analyser.getFloatTimeDomainData(samples);
        let sum=0;
        for(const sample of samples) sum+=sample*sample;
        const energy=Math.min(1,Math.sqrt(sum/samples.length)*4);
        if(group==='human') {
          const position=track.currentTime*1000;
          const length=Number.isFinite(track.duration)?track.duration*1000:humanCut;
          const distortion=narrationDistortion(position,length);
          crusher?.parameters.get('amount').setTargetAtTime(distortion*.94,recordingContext.currentTime,.08);
          send('human-audio',{energy,position,duration:length});
        }
        else if(group==='beta') window.betaAudioLevel=energy;
        else disclaimerSignal={samples,energy};
      }
      recordingFrame=requestAnimationFrame(update);
    };
    cancelAnimationFrame(recordingFrame);
    recordingFrame=requestAnimationFrame(update);
  },{once:true});
  recordingCleanup.set(track,() => {
    if(activeRecording?.track===track) {
      cancelAnimationFrame(recordingFrame);
      activeRecording=null;
      disclaimerCanvas.hidden=true;
      disclaimerSignal=null;
      if(group==='human') send('human-audio',{energy:0});
      if(group==='beta') {window.voiceActive=false;window.betaAudioLevel=undefined;}
    }
    source.disconnect();
    analyser.disconnect();
    crusher?.disconnect();
  });
}
function stopRecordingMonitor(track) {
  recordingCleanup.get(track)?.();
  recordingCleanup.delete(track);
}

function pixelateCommercial(track) {
  if(!recordingContext || !crusherReady) return;
  try {
    const effect=new AudioWorkletNode(recordingContext,'beta-voice-crusher');
    effect.parameters.get('amount').value=.38;
    const source=recordingContext.createMediaElementSource(track);
    source.connect(effect);
    effect.connect(recordingContext.destination);
    recordingCleanup.set(track,()=>{
      source.disconnect();
      effect.disconnect();
    });
  } catch {}
}

function boostWarning(track) {
  if(!recordingContext || recordingContext.state!=='running') return;
  try {
    const gain=recordingContext.createGain();
    gain.gain.value=1.60;
    const limiter=recordingContext.createDynamicsCompressor();
    limiter.threshold.value=-4;
    limiter.knee.value=0;
    limiter.ratio.value=12;
    limiter.attack.value=.003;
    const source=recordingContext.createMediaElementSource(track);
    source.connect(gain);
    gain.connect(limiter);
    limiter.connect(recordingContext.destination);
    recordingCleanup.set(track,()=>{
      source.disconnect();
      gain.disconnect();
      limiter.disconnect();
    });
  } catch {}
}
