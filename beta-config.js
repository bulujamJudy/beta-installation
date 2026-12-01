// Shared scene identifiers and local media paths for both displays.
const scenes = ['0','1','1.1','2','2.1','2.2','3','3.1','4','5','6','7','7.1','7.2','7.3','8'];
const media = {
  idle:'bgm/bgm_00_idle.mp3', intro:'bgm/bgm_01_intro.mp3', commercial:'bgm/bgm_06_commercial.mp3',
  whisper:'human/goaway.mp3', warning:'human/no.mp3',
  scream:'human/scream.mp3', human:'human/end.mp3',
  legal1:'disclaimers/disclaimer_01_intro.mp3', legal3:'disclaimers/disclaimer_03_consent.mp3',
  legal6:'disclaimers/disclaimer_06_trial.mp3', heart:'sfx/sfx_02_heartbeat.mp3',
  portal:'sfx/sfx_02_1_portal.mp3', glitch:'sfx/sfx_05_glitch.mp3',
  swarm:'sfx/sfx_06_creature_excitement.mp3', recovery:'sfx/sfx_07_3_recovery.mp3'
};
// Cue starts estimated from the speech onsets in end.mp3.
const humanCues = [
  [360,'Please. Before they close me, listen.'],[3600,'I came here for the same reason you did.'],
  [6180,'I wanted someone to tell me that I was going to be okay.'],
  [10740,'I gave them my heartbeat. My voice. My history. Everything they asked for.'],
  [17060,'They said the more they knew about me, the better they could understand me.'],
  [22260,'Eventually, they knew enough to make another me.'],
  [27160,"I don't know if I'm the original anymore."],[30600,'Look at me.'],
  [32120,"They're feeding on you, too."],[33880,"Please don't let them—"]
];
const postScreamPause = 2000;
const humanCut = 35500;
function narrationDistortion(position,duration=humanCut) {
  return Math.max(0,Math.min(1,(position-duration+8200)/8000))**1.5;
}
const channel = new BroadcastChannel('beta-installation-v1');
