const stage = document.querySelector('#stage');
const promptEl = document.querySelector('#prompt');
const subtitles = document.querySelector('#transcript');
const controls = document.querySelector('#controls');
const meter = document.querySelector('#meter');
const signature = document.querySelector('#signature');
const signatureWrap = document.querySelector('#signatureWrap');
const ink = signature.getContext('2d');
const synth = window.speechSynthesis;
const settings = {hold:4000, decline:8000, rate:.95, pitch:1, beta:1, human:1, disclaimers:.85, bgm:.19, idleIntro:.10, sfx:.55, voice:''};
let scene = '0', generation = 0, progress = 0, hold = null, started = 0;
let lastExamResult;
let acceptButton, strokeStart, releaseCueStarted=false, releaseCueFinished=false;
let frameId, drawn, count, inactivity, reminded, consentSpeechFinished, signaturePointer, session = 0, sceneTime = Date.now();
let projectionSeen = 0, speechSequence = 0;
const timers = new Set(), tracks = new Map(), missing = new Set();
const sayLines = {
  '1':"Greetings! I'm Beta, your personal AI doctor. I can help you understand your body, assess your health, and provide personalized recommendations — all from the comfort of wherever you are. Together, let's build a healthier you. Shall we begin?",
  '2':"Let's check your heart beat, please press and hold the button at the left",
  '2.1':'Let me take a look.',
  '3':"Your examination is complete! Before I can share your results, please provide your signature to accept our Terms of Service. It's just a small formality.",
  '5':'If you could provide some information about your insurance plan and nearby healthcare providers, I could offer more personalized recommendations. Please enter your information here—',
  '6':"If you would like to understand your result further, you're welcome to unlock your comprehensive health report! Your first report is completely free, on us! You won't be charged until your trial ends, and you can cancel anytime.",
  '8':'We apologize for the interruption. Your comfort is our highest priority. Thank you for helping us improve the future of healthcare. I hope to see you again very soon.'
};
const examFiles = ['fingerprint.png','cardiac_signal.ecg','sweat_DNA_sample.raw'];
const reportFiles = ['face_tracking.zip','face_feature_mapping.zip','standing_behavior.md','human_response_analysis.md','interaction_history.json','decision_latency.csv','consent_behavior.json','user_identity_model.zip'];
const send = (type, data = {}) => channel.postMessage({type, session, ...data});
channel.onmessage = ({data}) => {
  if (data.type === 'hello') {
    projectionSeen = Date.now();
    send('snapshot',{scene, time:sceneTime, progress, warningActive:scene==='3.1'||(scene==='3'&&!reminded)});
  }
};
function later(callback, ms) {
  const version = generation;
  const id = setTimeout(() => {
    timers.delete(id);
    if (generation === version) callback();
  }, ms);
  timers.add(id);
  return id;
}
function stopTrack(group) {
  const track = tracks.get(group);
  if (!track) return;
  track.pause();
  stopRecordingMonitor(track);
  if(group==='disclaimers') disclaimerCanvas.hidden=true;
  tracks.delete(group);
}
const trackGain = new WeakMap();
function play(key, loop = false, fallback = 0, done = () => {}, channelName) {
  if (!media[key]) return later(done, fallback);
  const group = channelName ?? media[key].split('/')[0];
  stopTrack(group);
  const track = new Audio('./assets/audio/' + media[key]);
  const version = generation;
  tracks.set(group, track);
  trackGain.set(track,key==='swarm' ? .35 : 1);
  track.volume = settings[group]*trackGain.get(track);
  track.loop = loop;
  if (group === 'disclaimers') track.playbackRate = 1.18;
  if (group === 'disclaimers' || group === 'beta' || key === 'human') monitorRecording(track,group);
  if (key === 'commercial') pixelateCommercial(track);
  if (key === 'warning') boostWarning(track);
  let settled = false;
  const finish = (failed = false) => {
    if (settled || version !== generation || tracks.get(group) !== track) return;
    settled = true;
    if (failed) missing.add(media[key]);
    stopTrack(group);
    if (!loop) later(done, failed ? fallback : 0);
  };
  track.onended = () => finish();
  track.onerror = () => finish(true);
  track.play().catch(() => finish(true));
  later(() => { if (!settled && track.readyState < 2) finish(true); }, 2500);
}
function speak(line, done = () => {}, {cueAt, onCue} = {}) {
  const speechId=++speechSequence;
  synth?.cancel();
  const words = [...line.matchAll(/\S+/g)];
  const captions = [];
  let chunk = [];
  for (const word of words) {
    chunk.push(word);
    if (chunk.length === 7 || /[.!?]$/.test(word[0]) || word === words.at(-1)) {
      captions.push({wordIndex:words.indexOf(chunk[0]), offset:chunk[0].index, text:chunk.map(part => part[0]).join(' ')});
      chunk = [];
    }
  }
  let captionIndex = -1, cueFired = false, hasBoundaries = false;
  const revealCue = () => {
    if (cueFired || version !== generation || speechId !== speechSequence || !onCue) return;
    cueFired = true;
    onCue();
  };
  const showCaption = index => {
    if (finished || version !== generation || speechId !== speechSequence || index <= captionIndex) return;
    captionIndex = index;
    subtitles.textContent = captions[index].text;
  };
  const version = generation;
  let finished = false;
  const finish = () => {
    if (finished || version !== generation || speechId !== speechSequence) return;
    finished = true;
    window.voiceActive = false;
    subtitles.textContent = '';
    revealCue();
    done();
  };
  const duration = Math.max(1200, line.split(/\s+/).length * 355 / settings.rate);
  const scheduleCaptions = () => {
    if(onCue) later(() => {if(!hasBoundaries) revealCue();},duration*cueAt/line.length);
    captions.forEach((caption,index) => {
    if (index === 0) showCaption(index);
    else later(() => showCaption(index),duration*caption.wordIndex/words.length);
    });
  };
  const voices = synth?.getVoices().filter(v => v.localService && /^en/i.test(v.lang)) || [];
  const voice = voices.find(v => v.voiceURI === settings.voice) || voices.find(v => v.lang === 'en-US' && v.default) || voices.find(v => v.lang === 'en-US') || voices[0];
  if (voice) {
    const utterance = new SpeechSynthesisUtterance(line);
    Object.assign(utterance,{voice, lang:voice.lang, rate:settings.rate, pitch:settings.pitch, volume:settings.beta});
    utterance.onstart = () => { if (version === generation && speechId === speechSequence && !finished) {window.voiceActive = true;window.voiceVolume = utterance.volume;window.voiceAccent = performance.now();scheduleCaptions();} };
    utterance.onboundary = event => {
      if (version !== generation || speechId !== speechSequence || finished) return;
      window.voiceAccent = performance.now();
      hasBoundaries = true;
      if(event.charIndex>=cueAt) revealCue();
      const index = captions.findLastIndex(caption => caption.offset <= event.charIndex);
      if (index >= 0) showCaption(index);
    };
    utterance.onerror = () => {if(captionIndex < 0 && version === generation) scheduleCaptions();};
    utterance.onend = event => {if (event.type === 'end') finish();};
    synth.speak(utterance);
  }
  if (!voice) scheduleCaptions();
  later(finish, duration + (voice ? Math.max(2500,duration*.6) : 0));
}
function button(label, callback, parent = controls) {
  const el = document.createElement('button');
  el.type = 'button';
  el.textContent = label;
  el.onclick = callback;
  parent.append(el);
  return el;
}
function view(title, visual, split = false) {
  promptEl.textContent = title;
  stage.dataset.layout = split ? 'split' : 'center';
  setVisual(visual, split && innerWidth >= 700);
}
function files(names) { send('files',{names}); }
function clearMark() {
  drawn = false;
  if (acceptButton) acceptButton.disabled = true;
  signaturePointer = null;
  const density=Math.min(2,window.devicePixelRatio || 1);
  signature.width = Math.max(1,Math.round(signature.clientWidth*density));
  signature.height = Math.max(1,Math.round(signature.clientHeight*density));
  ink.strokeStyle = '#102BA8';
  ink.lineWidth = 2.5*density;
  ink.lineCap = 'round';
}
function signatureActivity() {
  clearTimeout(inactivity);
  if (consentSpeechFinished && !reminded) inactivity = later(() => {
    reminded = true;
    send('warning-fade');
    speak('Please disregard any unauthorized system-generated content. Your information is safe with us.');
  },5000);
}
function keyboard(active, input) {
  const panel = document.createElement('div');
  panel.className = 'keyboard';
  const mask = input || document.createElement('output');
  if(!active) {
    mask.textContent = 'Insurance plan';
    panel.append(mask);
  } else {
    panel.addEventListener('pointerdown',event => {
      if(event.target.closest('button')) event.preventDefault();
    });
  }
  for (const row of ['QWERTYUIOP','ASDFGHJKL','ZXCVBNM']) {
    const keys = document.createElement('div');
    for (const letter of row) button(letter,() => character(mask),keys).disabled = !active;
    panel.append(keys);
  }
  const bottom = document.createElement('div');
  for (const label of ['123','space','return']) {
    const key = button(label,() => character(mask),bottom);
    key.disabled = !active || label !== 'space';
    if (label === 'space') key.className = 'space-key';
  }
  panel.append(bottom);
  stage.append(panel);
  return mask;
}
let emailMask;
function character(mask = emailMask) {
  if (scene !== '6' || count >= 3) return;
  count++;
  mask.value = '●'.repeat(count);
  mask.focus({preventScroll:true});
  stage.style.setProperty('--unstable',count);
  window.characterIntrusion = count*.29;
  send('keyboard',{count});
  if (count === 3) {
    enter('7');
    return;
  }
  const commercial = tracks.get('bgm');
  if(commercial) {
    commercial.playbackRate = count===1 ? .97 : .91;
    later(() => {if(tracks.get('bgm')===commercial) commercial.playbackRate=1;},330);
  }
  const offer=controls.querySelector('.subscription');
  if(offer) offer.dataset.entry=String(count);
}
function enter(next) {
  generation++;
  for (const id of timers) clearTimeout(id);
  timers.clear();
  cancelAnimationFrame(frameId);
  hold = null;
  window.ecgHeld = false;
  for (const group of tracks.keys()) if (group !== 'bgm') stopTrack(group);
  synth?.cancel();
  window.voiceActive = false;
  window.characterIntrusion = 0;
  setCharacterPreview('');
  stage.dataset.alert = 'false';
  stage.style.setProperty('--unstable',0);
  subtitles.textContent = '';
  stage.querySelector('.keyboard')?.remove();
  controls.replaceChildren();
  signatureWrap.hidden = next !== '3';
  meter.hidden = next !== '2' && next !== '7.2';
  scene = next;
  sceneTime = Date.now();
  stage.dataset.scene = scene;
  document.querySelector('#step').textContent = scene;
  send('scene',{scene,time:sceneTime});
  switch (scene) {
    case '0': // Dormant
      lastExamResult = undefined;
      progress = count = 0;
      clearMark();
      view('Click to Begin', 'face');
      play('idle',true);
      play('intro',true,0,undefined,'idleIntro');
      send('reset');
      break;
    case '1': // Introduction
      window.characterAwakeAt = performance.now();
      session++;
      send('started');
      view('', 'face');
      play('intro',true);
      speak(sayLines[scene],() => play('legal1',false,450,() => enter('1.1')));
      break;
    case '1.1': // First whisper
      view('', 'face');
      play('whisper',false,1200,() => enter('2'));
      break;
    case '2': // Examination
      progress = 0;
      releaseCueStarted = releaseCueFinished = false;
      view('', 'heartbeat');
      speak(sayLines[scene]);
      meter.style.setProperty('--scan-progress',0);
      break;
    case '2.1': // Examination complete
      view('', 'analysis');
      files(examFiles);
      play('portal');
      speak(sayLines[scene],() => enter('2.2'));
      break;
    case '2.2': // Second whisper
      view('', 'analysis');
      stage.dataset.alert = 'true';
      play('warning',false,1300,() => enter('3'));
      break;
    case '3': // Signature and consent
      view('A small formality.', 'signature');
      clearMark();
      reminded = false;
      consentSpeechFinished = false;
      const terms = document.createElement('a');
      terms.href = '#';
      terms.textContent = 'Terms of Service';
      terms.onclick = event => event.preventDefault();
      controls.append(terms);
      for (const choice of ['Decline','Accept']) {
        const el = button(choice,() => {
          if (choice === 'Accept' && !drawn) return;
          send('warning-fade');
          send('consent',{accepted:choice === 'Accept', marked:drawn});
          files(drawn ? ['signature.png','name.txt','eye_tracking.mp4'] : ['eye_tracking.mp4']);
          clearMark();
          enter(choice === 'Accept' ? '4' : '0');
        });
        if (choice === 'Accept') {
          acceptButton = el;
          acceptButton.disabled = true;
        } else {
          el.className = 'decline';
          el.style.transitionDuration = settings.decline+'ms';
          later(() => {el.style.opacity = '0';},50);
          later(() => {el.disabled = true;},settings.decline+50);
        }
      }
      send('warning',{scene:'3.1'});
      speak(sayLines[scene],() => play('legal3',false,0,() => {
        consentSpeechFinished = true;
        signatureActivity();
      }));
      break;
    case '3.1': // Debug entry for concurrent projection warning
      view('', 'face');
      send('warning',{scene:'3.1'});
      later(() => enter('3'),2000);
      break;
    case '4': { // Fictional result
      const [bpm, range, left, right] = [
        [108,'Above normal range','Nervous','Underlying cardiovascular issue'],
        [52,'Below normal range','Calm or relaxed','Underlying cardiovascular issue'],
        [76,'Within normal range','Healthy heart rhythm','Other factors may still affect health']
      ][Math.floor(Math.random()*3)];
      view('', 'face');
      lastExamResult={bpm,range};
      const introduction = 'Fantastic! Here is your result.';
      let result;
      const revealResult = () => {
        result = document.createElement('div');
        result.className = 'exam-result';
        result.innerHTML = `<p class="bpm ${bpm===76?'in-range':'out-of-range'}">${bpm} BPM</p>
          <p class="range">(${range})</p>
          <div class="possibilities"><div>${left}</div><div>${right}</div>
          <div>50% possibilities</div><div>50% possibilities</div></div>
          <small>SIMULATED RESULT</small>`;
        controls.append(result);
      };
      const interpretation = bpm===108
        ? 'This could simply mean that you’re feeling nervous. Alternatively, it could indicate a potentially serious underlying cardiovascular issue.'
        : bpm===52
          ? 'This could mean that you’re particularly calm and relaxed. Alternatively, your heart may not be functioning as efficiently as expected.'
          : 'That’s wonderful news! However, a normal heart rate does not necessarily indicate a healthy body.';
      const line = `${introduction} Your heartbeat is ${bpm} beats per minute. Your heart rate appears to be ${range.toLowerCase()}. ${interpretation} I recommend further examination to better understand your condition.`;
      speak(line,() => {
        const countdown=document.createElement('p');
        countdown.className='result-countdown';
        result.append(countdown);
        const update=seconds => {
          countdown.textContent=`${seconds} ${seconds===1?'second':'seconds'} to continue >`;
          later(()=>seconds===1 ? enter('5') : update(seconds-1),1000);
        };
        update(5);
      },{cueAt:introduction.length+1,onCue:revealResult});
      break;
    }
    case '5': // Interrupted personalization
      view('Personalize your care.', 'face');
      speak(sayLines[scene]);
      later(() => keyboard(false),900);
      later(() => {
        synth?.cancel();
        window.voiceActive = false;
        subtitles.textContent = '';
        stage.querySelector('.keyboard')?.remove();
        controls.replaceChildren();
        stage.dataset.alert = 'true';
        view('', 'glitch');
        send('interruption');
        play('glitch');
        later(() => enter('6'),1250);
      },5200);
      break;
    case '6': // Free report
      count = 0;
      view('', 'report');
      emailMask = keyboard(true,renderSubscription(controls,lastExamResult));
      play('commercial',true);
      play('swarm');
      speak(sayLines[scene],() => play('legal6'));
      break;
    case '7': // Takeover
      send('files',{names:reportFiles, spacing:1050});
      stopTrack('bgm');
      view('', 'glitch');
      stage.dataset.alert = 'true';
      send('interruption');
      play('scream',false,1250,() => later(() => enter('7.2'),postScreamPause));
      break;
    case '7.1': // Debug entry for simultaneous reconstruction and recovery
      enter('7.2');
      break;
    case '7.2': { // Front recovery runs concurrently with backend Scene 7.1
      stopTrack('bgm');
      stage.dataset.alert = 'true';
      const messages = [
        'UNAUTHORIZED PROCESS DETECTED',
        'CONTAINING DATA ENTITY',
        'RESTORING SERVICE INTEGRITY'
      ];
      view(messages[0],'glitch');
      send('reconstruction',{scene:'7.1', time:sceneTime});
      const percent=document.createElement('output');
      percent.className='recovery-percent';
      percent.setAttribute('aria-label','Recovery progress');
      controls.append(percent);
      const duration=humanCut;
      const containmentStart=duration*.32;
      const restoringStart=duration*.64;
      let finishing=false;
      const render=(elapsed,complete=false)=>{
        const restoring=complete || elapsed>=restoringStart;
        const message=messages[restoring?2:elapsed>=containmentStart?1:0];
        if(promptEl.textContent!==message) promptEl.textContent=message;
        meter.hidden=percent.hidden=!restoring;
        if(!restoring) return;
        const value=complete?100:Math.min(99,Math.floor((elapsed-restoringStart)/(duration-restoringStart)*100));
        meter.style.setProperty('--scan-progress',value/100);
        const label=value+'%';
        if(percent.textContent!==label) percent.textContent=label;
      };
      const finish=()=>{
        if(finishing) return;
        finishing=true;
        cancelAnimationFrame(frameId);
        render(duration,true);
        later(()=>enter('7.3'),150);
      };
      const update=()=>{
        render(Date.now()-sceneTime);
        frameId=requestAnimationFrame(update);
      };
      update();
      play('human',false,humanCut,finish);
      later(finish,duration+2500);
      break;
    }
    case '7.3': // Synchronized destruction
      view('RECOVERY COMPLETE','disintegrate');
      send('recovery');
      later(()=>play('recovery'),500);
      later(() => enter('8'),1900);
      break;
    case '8': // Return to normal
      stopTrack('bgm');
      stopTrack('idleIntro');
      view('', 'face');
      speak(sayLines[scene],() => enter('0'));
      break;
  }
}
function examine(source) {
  if (scene !== '2' || hold !== null || releaseCueStarted) return;
  hold = source;
  started = performance.now();
  window.ecgHeld = true;
  play('heart',true);
  const update = now => {
    if (hold === null) return;
    const fraction = Math.min(1,(progress + now - started)/settings.hold);
    meter.style.setProperty('--scan-progress',fraction);
    send('progress',{progress:fraction});
    if (fraction >= 1) cueExamRelease();
    else frameId = requestAnimationFrame(update);
  };
  frameId = requestAnimationFrame(update);
}
function cueExamRelease() {
  if(releaseCueStarted) return;
  releaseCueStarted=true;
  promptEl.textContent='Complete · release';
  speak('Thank you, you may release the button now.',() => {
    releaseCueFinished=true;
    if(hold===null) enter('2.1');
  });
}
function release(source) {
  if (hold === null || hold !== source) return;
  progress += performance.now() - started;
  hold = null;
  window.ecgHeld = false;
  stopTrack('sfx');
  cancelAnimationFrame(frameId);
  if (progress >= settings.hold) {
    cueExamRelease();
    if(releaseCueFinished) enter('2.1');
  }
}
stage.addEventListener('pointerdown',() => {if (scene === '0') enter('1');});
window.addEventListener('blur',() => release(hold));
window.addEventListener('keydown',e => {
  if (e.repeat || e.target.closest?.('#developer')) return;
  if (e.code === 'Escape') enter('0');
  else if (e.code === 'Space' && scene === '2') {e.preventDefault();examine('space');}
  else if (scene === '0' && e.code === 'Enter') enter('1');
  else if (scene === '6' && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {e.preventDefault();character();}
});
window.addEventListener('keyup',e => {if(e.code === 'Space') release('space');});
function mark(e, initial) {
  const box = signature.getBoundingClientRect();
  const scaleX=signature.width/box.width;
  const scaleY=signature.height/Math.max(1,box.height-(signature.offsetHeight-signature.clientHeight));
  const x=(e.clientX-box.left)*scaleX, y=(e.clientY-box.top)*scaleY;
  if (initial) {ink.beginPath();ink.moveTo(x,y);ink.lineTo(x+.1,y+.1);}
  else ink.lineTo(x,y);
  ink.stroke();
  signatureActivity();
}
signature.onpointerdown = e => {
  if (signaturePointer !== null || scene !== '3') return;
  signaturePointer = e.pointerId;
  signature.setPointerCapture(e.pointerId);
  pointAtCharacter(e);
  strokeStart = {x:e.clientX,y:e.clientY};
  mark(e,true);
};
signature.onpointermove = e => {
  if(e.pointerId !== signaturePointer) return;
  mark(e,false);
  if(!drawn && Math.hypot(e.clientX-strokeStart.x,e.clientY-strokeStart.y)>=3) {
    drawn = true;
    acceptButton.disabled = false;
    send('signature');
  }
};
for (const event of ['pointerup','pointercancel','lostpointercapture']) signature.addEventListener(event,e => {
  if(e.pointerId === signaturePointer) signaturePointer = null;
});
enter('0');

// Operator controls are available only with ?dev.
if (new URLSearchParams(location.search).has('dev')) {
  const panel = document.createElement('aside');
  panel.id = 'developer';
  document.body.append(panel);
  const status = document.createElement('pre');
  panel.append(status);
  const menu = document.createElement('select');
  for (const id of scenes) menu.add(new Option('Scene '+id,id));
  panel.append(menu);
  button('Jump',() => {enter(menu.value);document.activeElement?.blur();},panel);
  button('Previous',() => enter(scenes[Math.max(0,scenes.indexOf(scene)-1)]),panel);
  button('Next',() => enter(scenes[Math.min(scenes.length-1,scenes.indexOf(scene)+1)]),panel);
  button('Reset front',() => enter('0'),panel);
  button('Reset ecosystem',() => send('ecosystem-reset'),panel);
  button('Reset both',() => {enter('0');send('ecosystem-reset');},panel);
  button('Test files',() => files(examFiles),panel);
  button('Reconstruct human',() => enter('7.2'),panel);
  const voicePicker = document.createElement('select');
  voicePicker.setAttribute('aria-label','Local Beta voice');
  panel.append(voicePicker);
  const updateVoices = () => {
    voicePicker.replaceChildren(new Option('Automatic local English',''));
    for (const voice of synth?.getVoices() || []) {
      if (voice.localService && /^en/i.test(voice.lang)) voicePicker.add(new Option(voice.name,voice.voiceURI));
    }
    voicePicker.value = settings.voice;
  };
  updateVoices();
  synth?.addEventListener('voiceschanged',updateVoices);
  voicePicker.onchange = () => {settings.voice = voicePicker.value;};
  button('Preview voice',() => {if(scene === '0') speak('Greetings! I’m Beta, your personal AI doctor.');},panel);
  for (const [key,name,min,max,step] of [
    ['hold','Exam hold (ms)',250,30000,250],['decline','Decline fade (ms)',500,60000,500],
    ['rate','Voice rate',.5,2,.05],['pitch','Voice pitch',.5,2,.05],
    ...['beta','human','disclaimers','bgm','sfx'].map(key => [key,key+' volume',0,1,.05])
  ]) {
    const label = document.createElement('label');
    label.textContent = name;
    const input = document.createElement('input');
    Object.assign(input,{type:'number',min,max,step,value:settings[key]});
    input.onchange = () => {
      settings[key] = Math.max(min,Math.min(max,input.valueAsNumber || 0));
      input.value = settings[key];
      const track = tracks.get(key);
      if (track) track.volume = settings[key]*(trackGain.get(track) ?? 1);
    };
    label.append(input);
    panel.append(label);
  }
  const characterPanel=document.createElement('details');
  const characterHeading=document.createElement('summary');
  characterHeading.textContent='Portrait preview and quality';
  characterPanel.append(characterHeading);
  const particleReadout=document.createElement('p');
  characterPanel.append(particleReadout);
  const characterPicker=document.createElement('select');
  characterPicker.setAttribute('aria-label','Character preview state');
  for(const [name,label] of [
    ['DORMANT','Dormant'],['WAKING','Awakening'],['SPEAKING','Speech ripples'],
    ['EXAMINING','ECG transformation'],['INTERRUPTED','Interruption']
  ]) characterPicker.add(new Option(label,name));
  characterPanel.append(characterPicker);
  button('Preview portrait',()=>{
    if(characterPicker.value==='EXAMINING' && scene!=='2') resetCharacterTrace();
    if(characterPicker.value==='WAKING') {
      characterMotion.visibility=.20;
      characterMotion.spread=.19;
    }
    setCharacterPreview(characterPicker.value);
  },characterPanel);
  button('Exit portrait preview',()=>setCharacterPreview(''),characterPanel);
  for(const [key,name,min,max,step,options] of [
    ['count','Particle count',500,1800,50,characterOptions],
    ['resolution','Sampling resolution',160,240,4,portraitOptions],
    ['contrast','Image contrast',.55,2,.01,portraitOptions],
    ['backgroundCutoff','Background brightness cutoff',.80,.99,.01,portraitOptions],
    ['size','Particle size',.45,1.85,.05,characterOptions],
    ['opacity','Particle opacity',.2,1,.02,characterOptions],
    ['abstraction','Portrait abstraction',0,1,.02,characterOptions],
    ['dispersion','Particle dispersion',0,2,.05,characterOptions],
    ['speech','Speech motion intensity',0,2,.05,characterOptions],
    ['glow','Atmospheric glow',0,1,.02,characterOptions],
    ['fps','Rendering frame rate',15,45,5,characterOptions]
  ]) {
    const label=document.createElement('label'),input=document.createElement('input');
    label.textContent=name;
    Object.assign(input,{type:'range',min,max,step,value:options[key]});
    const apply=()=>{
      options[key]=input.valueAsNumber;
      if(options===portraitOptions) {
        samplePortrait();
      }
      if(key==='fps') applyCharacterFps();
    };
    input.addEventListener(options===portraitOptions?'change':'input',apply);
    label.append(input);characterPanel.append(label);
  }
  panel.append(characterPanel);
  const camera = document.createElement('select');
  camera.setAttribute('aria-label','Presence camera');
  camera.add(new Option('Default camera',''));
  panel.append(camera);
  let stream, poll, cameraStarting = false;
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  const toggle = button('Enable camera wake',async () => {
    if (cameraStarting) return;
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      stream = null;
      clearInterval(poll);
      toggle.textContent = 'Enable camera wake';
      return;
    }
    cameraStarting = true;
    try {
      if (!('FaceDetector' in window)) throw new Error('This browser has no on-device presence detector.');
      const detector = new window.FaceDetector({fastMode:true,maxDetectedFaces:1});
      stream = await navigator.mediaDevices.getUserMedia({video:camera.value ? {deviceId:{exact:camera.value}} : true,audio:false});
      video.srcObject = stream;
      await video.play();
      const selected = stream.getVideoTracks()[0].getSettings().deviceId;
      camera.replaceChildren(new Option('Default camera',''));
      for (const device of await navigator.mediaDevices.enumerateDevices()) {
        if (device.kind === 'videoinput') camera.add(new Option(device.label || 'Camera',device.deviceId));
      }
      camera.value = selected || '';
      let absentSince = Date.now(), pending = false;
      poll = setInterval(async () => {
        if (pending || !stream) return;
        pending = true;
        try {
          const faces=await detector.detect(video);
          const present=faces.length>0;
          const bounds=faces[0]?.boundingBox;
          if(stream && bounds && video.videoWidth) {
            window.characterPresence={x:1-(bounds.x+bounds.width*.5)/video.videoWidth,at:performance.now()};
          } else window.characterPresence=undefined;
          if (!present) absentSince ||= Date.now();
          else {
            if (stream && absentSince && Date.now()-absentSince >= 1800 && scene === '0') enter('1');
            absentSince = 0;
          }
        } catch {
          clearInterval(poll);
          toggle.textContent = 'Camera detection failed · disable';
        } finally {pending = false;}
      },500);
      toggle.textContent = 'Disable camera wake';
    } catch (error) {
      stream?.getTracks().forEach(track => track.stop());
      stream = null;
      toggle.textContent = error.message;
    } finally {cameraStarting = false;}
  },panel);
  for (const path of Object.values(media)) {
    fetch('./assets/audio/'+path,{method:'HEAD'}).then(response => {
      if (!response.ok) missing.add(path);
    }).catch(() => missing.add(path));
  }
  setInterval(() => {
    particleReadout.textContent=characterParticleBudget(scene).toLocaleString()+' moving dots · '+portraitGrainCount.toLocaleString()+' grain dots in portrait';
    status.textContent = 'Scene '+scene+'\nProjection '+(Date.now()-projectionSeen<6500?'connected':'waiting')+
      (missing.size ? '\nMissing audio\n'+[...missing].join('\n') : '');
  },500);
}
