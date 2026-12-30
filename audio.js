'use strict';
// All sounds are synthesized locally. No external audio files are required.
let ac=null,master=null,amb=null,eng=null,engGain=null,musicGain=null,noiseGain=null,nextNote=0,nextBird=0,stepClock=0,noteIndex=0;
function initAudio(){
 if(ac){if(ac.state==='suspended')ac.resume().catch(()=>{});return}
 try{
  ac=new (window.AudioContext||window.webkitAudioContext)();
  master=ac.createGain();master.gain.value=.5;master.connect(ac.destination);
  let buf=ac.createBuffer(1,ac.sampleRate*3,ac.sampleRate),d=buf.getChannelData(0);
  let last=0;for(let i=0;i<d.length;i++){last=(last+.025*(Math.random()*2-1))/1.025;d[i]=last*3}
  amb=ac.createBufferSource();amb.buffer=buf;amb.loop=true;
  let filter=ac.createBiquadFilter();filter.type='lowpass';filter.frequency.value=650;
  noiseGain=ac.createGain();noiseGain.gain.value=.06;amb.connect(filter);filter.connect(noiseGain);noiseGain.connect(master);amb.start();
  eng=ac.createOscillator();eng.type='sawtooth';eng.frequency.value=42;
  let ef=ac.createBiquadFilter();ef.type='lowpass';ef.frequency.value=240;engGain=ac.createGain();engGain.gain.value=0;
  eng.connect(ef);ef.connect(engGain);engGain.connect(master);eng.start();
  musicGain=ac.createGain();musicGain.gain.value=.025;musicGain.connect(master);
 }catch(e){}
}
function tone(freq,dur,gain,dest,shape='sine',endFreq=null){
 if(!ac||!dest)return;let t=ac.currentTime,o=ac.createOscillator(),g=ac.createGain();
 o.type=shape;o.frequency.setValueAtTime(freq,t);if(endFreq)o.frequency.exponentialRampToValueAtTime(Math.max(20,endFreq),t+dur);
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,gain),t+.015);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
 o.connect(g);g.connect(dest);o.start();o.stop(t+dur+.02);
}
function horn(){initAudio();if(!ac)return;tone(315,.42,.18,master,'square');tone(390,.42,.11,master,'triangle')}
function footstep(dt,speed){
 stepClock+=dt*speed;if(stepClock>2.2){stepClock=0;if(ac)tone(85,.09,.035*opt.sound/100,master,'triangle',38)}
}
function audioUpdate(){
 if(!ac)return;
 let t=ac.currentTime,vol=opt.sound/100,playing=mode==='play';
 master.gain.setTargetAtTime(vol*.8,t,.15);
 noiseGain.gain.setTargetAtTime(playing?(weather==='Rainy'?.25:.065)+(vehicle&&VEH_TYPES[vehicle.type].air?.08:0):.025,t,.3);
 engGain.gain.setTargetAtTime(playing&&vehicle?.11:0,t,.12);
 if(vehicle){let air=VEH_TYPES[vehicle.type].air;eng.frequency.setTargetAtTime((air?55:38)+Math.abs(vehicle.speed)*(air?1.5:3.3),t,.1)}
 if(musicGain)musicGain.gain.setTargetAtTime(opt.music/100*.11,t,.3);
 if(t>nextNote&&opt.music>0){
  let notes=[130.81,164.81,196,246.94,174.61,220,196,164.81];
  tone(notes[noteIndex++%notes.length],2.1,.14,musicGain,'sine');
  nextNote=t+1.8;
 }
 if(playing&&t>nextBird&&weather!=='Rainy'&&!vehicle){
  tone(950+Math.random()*400,.18,.017,master,'sine',1650);nextBird=t+8+Math.random()*16;
 }
}
