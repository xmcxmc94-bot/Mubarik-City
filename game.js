'use strict';
const $=id=>document.getElementById(id),worldCanvas=$('world'),labels=$('labels'),lc=labels.getContext('2d');
let renderer;
try{renderer=new MC.Renderer(worldCanvas)}catch(e){$('menu').classList.add('hidden');$('fallback').classList.remove('hidden');throw e}
const waterBatch=new MC.Batch();
waterBatch.quad([-2400,1,-2400],[-2400,1,2400],[2400,1,2400],[2400,1,-2400],palette.water,1,[0,1,0]);
const waterMesh=renderer.upload(waterBatch);
const defaults={quality:'Medium',resolution:'1080',screen:'Windowed',shadow:'Medium',texture:'Medium',distance:'750',cloud:'Medium',vsync:'On',fps:'60',sensitivity:55,fov:72,music:22,sound:65,weather:'Auto'};
const defaultKeys={forward:'KeyW',back:'KeyS',left:'KeyA',right:'KeyD',jump:'Space',sprint:'ShiftLeft',crouch:'KeyC',enter:'KeyF',camera:'KeyV',map:'KeyM',missions:'KeyJ',horn:'KeyH',lights:'KeyL',signal:'KeyQ',pitchUp:'ArrowUp',pitchDown:'ArrowDown'};
const keyNames={forward:'Forward / accelerate',back:'Back / brake',left:'Steer left',right:'Steer right',jump:'Jump / lift / takeoff',sprint:'Sprint',crouch:'Crouch / descend',enter:'Enter / exit vehicle',camera:'Switch camera',map:'Open map',missions:'Missions',horn:'Horn',lights:'Headlights',signal:'Indicator',pitchUp:'Aircraft nose up',pitchDown:'Aircraft nose down'};
function readStore(key,fallback){try{return JSON.parse(localStorage.getItem(key))||fallback}catch(e){return fallback}}
function writeStore(key,val){try{localStorage.setItem(key,JSON.stringify(val));return true}catch(e){return false}}
let opt={...defaults,...readStore('mc-settings',{})},binds={...defaultKeys,...readStore('mc-keys',{})};
let mode='main',returnMode='main',keys=new Set(),pending=null,vehicle=null,third=false,camYaw=0,camPitch=0,orbit=0,orbitPitch=0,player={x:-180,z:185,y:9.1,vy:0,ground:true},time=0,simTime=0,last=0,drawTime=0,noticeTime=0,waypoint=null,mission=null,missionIndex=0,lights=true,indicator=false,locked=false,renderQuality=opt.quality,frameCounter=0;
let weatherList=['Sunny','Cloudy','Rainy','Foggy','Sunset'],weather='Sunny',env={};
let chunkQueue=[],chunkFrame=0,atlasBase=null,atlasDirty=true,lastHud=0,nearVehicle=null,editingSettings=false,settingsReturn='main',selectedLandmark=null;
const tasks=[
 {name:'City drive',desc:'Drive through the city checkpoints and reach Mubarik Motors.',kind:'Drive',points:[[-180,185,9],[-420,180,9],[-420,-180,9],[-300,180,9]]},
 {name:'Airport circuit',desc:'Fly through the airport and coastline checkpoints.',kind:'Flight',points:[[650,225,14],[1150,225,65],[1450,600,95],[700,700,70]]},
 {name:'Explorer trail',desc:'Visit the airport, lake and southern beach.',kind:'Explore',points:[[935,-35,9],[-1650,250,0],[250,1600,4]]}
];
function toast(s){$('notice').textContent=s;$('notice').style.opacity=1;noticeTime=3}
function setMode(m){
 mode=m;keys.clear();pending=null;
 $('hud').classList.toggle('hidden',m!=='play');$('mapScreen').classList.toggle('hidden',m!=='map');
 $('menu').classList.toggle('hidden',m==='play'||m==='map'||m==='closed');
 if(m!=='play'&&document.pointerLockElement)document.exitPointerLock();
 if(m==='play'){$('menu').classList.add('hidden');initAudio();capture()}
}
function capture(){try{let p=worldCanvas.requestPointerLock();if(p&&p.catch)p.catch(()=>{})}catch(e){}}
function menuShell(eyebrow,title,body){
 $('menuContent').className='settingsPanel';$('menuContent').innerHTML='<div class="eyebrow">'+eyebrow+'</div><h2>'+title+'</h2>'+body;
}
function mainMenu(){
 setMode('main');$('menuContent').className='menuContent';
 $('menuContent').innerHTML='<div class="eyebrow">Open-world sandbox</div><h1>MUBARIK<br><span>CITY</span></h1><div class="subtle">CITY • COAST • SKY</div><div class="menuButtons"><button class="primary" data-action="play">▶ &nbsp; Play free roam</button><button data-action="load">Load saved game</button><button data-action="settings">Settings</button><button data-action="controls">Controls</button><button data-action="exit">Exit</button></div><div class="subtle">MUBARIK CITY / WORLD SIMULATOR</div>';
}
function pauseMenu(){
 setMode('pause');menuShell('Session paused','Mubarik City','<div class="menuButtons"><button class="primary" data-action="resume">Resume</button><button data-action="save">Save position</button><button data-action="load">Load saved game</button><button data-action="settings">Settings</button><button data-action="controls">Controls</button><button data-action="missions">Challenges & missions</button><button data-action="main">Main menu</button></div>');
}
function back(){
 if(mode==='controls'&&editingSettings){editingSettings=false;openSettings(settingsReturn);return}
 if(returnMode==='play')setMode('play');else if(returnMode==='pause')pauseMenu();else mainMenu()
}
function openSettings(from=mode){
 returnMode=from;setMode('settings');
 let choices={quality:['Low','Medium','High'],resolution:['720','1080','1440'],screen:['Windowed','Fullscreen'],shadow:['Off','Low','Medium','High'],texture:['Low','Medium','High'],distance:['500','750','1050'],cloud:['Off','Medium','High'],vsync:['On','Off'],fps:['30','60','90','120','Unlimited'],weather:['Auto',...weatherList]};
 let names={quality:'Graphics quality',resolution:'Resolution (height)',screen:'Display mode',shadow:'Shadow quality',texture:'Texture quality',distance:'Draw distance (m)',cloud:'Cloud quality',vsync:'VSync preference',fps:'FPS limit',weather:'Weather',sensitivity:'Mouse sensitivity',fov:'Field of view',music:'Music volume',sound:'Sound volume'};
 let fields='';
 for(let [k,arr] of Object.entries(choices))fields+='<div class="setting"><label for="opt-'+k+'">'+names[k]+'</label><select id="opt-'+k+'" data-opt="'+k+'">'+arr.map(v=>'<option '+(String(opt[k])===v?'selected':'')+' value="'+v+'">'+v+(k==='resolution'?'p':'')+'</option>').join('')+'</select></div>';
 for(let [k,min,max] of [['sensitivity',10,100],['fov',55,100],['music',0,100],['sound',0,100]])fields+='<div class="setting"><label for="opt-'+k+'">'+names[k]+' <span id="val-'+k+'">'+opt[k]+'</span></label><input id="opt-'+k+'" data-opt="'+k+'" type="range" min="'+min+'" max="'+max+'" value="'+opt[k]+'"></div>';
 menuShell('Preferences','Settings','<div class="settingsGrid">'+fields+'</div><p class="subtle">Browser display refresh controls VSync. Shadow quality changes contact shadows. Fullscreen requires browser permission.</p><div class="row"><button data-action="bindings">Keyboard controls</button><button data-action="defaults">Reset settings</button><button class="primary" data-action="back">Back</button></div>');
}
function controls(from=mode,editing=false){
 returnMode=from;setMode('controls');
 let rows=Object.entries(keyNames).map(([k,n])=>'<div>'+n+'</div>'+(editing?'<button class="keybind" data-bind="'+k+'">'+prettyKey(binds[k])+'</button>':'<kbd>'+prettyKey(binds[k])+'</kbd>')).join('');
 menuShell('Input guide',editing?'Keyboard controls':'Controls','<p>Mouse to look. Click the world to capture the pointer. Esc releases it.</p><div class="controlGrid">'+rows+'</div><p>Planes and jets use throttle, steer and pitch. Hold lift to take off. Reduce throttle and descend gently to land. Helicopters use forward, back, lift and descend.</p><div class="row"><button data-action="bindings">'+(editing?'Edit keys':'Rebind keys')+'</button><button class="primary" data-action="back">Back</button></div>');
}
function prettyKey(k){return k.replace(/^Key/,'').replace(/^Digit/,'').replace('ShiftLeft','Left Shift').replace('ShiftRight','Right Shift').replace('Arrow','↑↓←→'===''?'':'Arrow ')}
function openMissions(from=mode){
 returnMode=from;setMode('missions');
 menuShell('Activities','Challenges & missions','<div class="menuButtons">'+tasks.map((t,i)=>'<button data-action="mission'+i+'"><strong>'+t.name+'</strong><br><span class="subtle">'+t.kind+' · '+t.desc+'</span></button>').join('')+'<button data-action="free">Free roam</button></div><button data-action="back">Back</button>');
}
function startPlay(){setMode('play');toast('Free roam · F near a vehicle to enter');}
function resetPlayer(){player={x:-180,z:185,y:9.1,vy:0,ground:true};vehicle=null;camYaw=0;camPitch=0;orbit=0;orbitPitch=0;third=false;mission=null;waypoint=null;simTime=0;setupVehicles();startPlay()}
function saveGame(){
 let data={player:{...player},camYaw,camPitch,third,simTime,vehicleIndex:vehicle?vehicles.indexOf(vehicle):-1,vehicles:vehicles.map(v=>({...v})),waypoint,mission,missionIndex};
 toast(writeStore('mc-save',data)?'Position saved.':'Browser storage is unavailable.');
}
function loadGame(){
 let s=readStore('mc-save',null);if(!s){toast('No saved game yet.');return}
 if(!s.player||!Array.isArray(s.vehicles)){toast('Save could not be loaded.');return}
 player={...s.player};vehicles.splice(0,vehicles.length,...s.vehicles);vehicle=vehicles[s.vehicleIndex]||null;
 camYaw=s.camYaw||0;camPitch=s.camPitch||0;third=!!s.third;simTime=s.simTime||0;waypoint=s.waypoint||null;mission=s.mission??null;missionIndex=s.missionIndex||0;setMode('play');toast('Saved position loaded.');
}
function setFullscreen(on){
 try{let p=on?document.documentElement.requestFullscreen():document.fullscreenElement?document.exitFullscreen():null;if(p&&p.catch)p.catch(()=>{toast('Fullscreen was denied by the browser.');opt.screen='Windowed';writeStore('mc-settings',opt)})}catch(e){toast('Fullscreen is unavailable.')}
}
$('menuContent').addEventListener('click',e=>{
 let b=e.target.closest('button');if(!b)return;
 if(b.dataset.bind){pending=b.dataset.bind;b.textContent='Press a key…';return}
 let a=b.dataset.action;if(!a)return;
 if(a==='play')resetPlayer();else if(a==='resume')setMode('play');else if(a==='main')mainMenu();else if(a==='save')saveGame();else if(a==='load')loadGame();
 else if(a==='settings')openSettings(mode);else if(a==='controls')controls(mode);else if(a==='missions')openMissions(mode);
 else if(a==='back')back();else if(a==='bindings'){
  let r=returnMode;
  if(mode==='settings'){settingsReturn=r;editingSettings=true}
  controls(r,true)
 }
 else if(a==='defaults'){let r=returnMode;opt={...defaults};binds={...defaultKeys};writeStore('mc-settings',opt);writeStore('mc-keys',binds);clearChunks(renderer);openSettings(r);toast('Defaults restored.')}
 else if(a==='free'){mission=null;missionIndex=0;waypoint=null;setMode('play');toast('Free roam.')}
 else if(a.startsWith('mission')){mission=Number(a.slice(7));missionIndex=0;waypoint=null;setMode('play');toast(tasks[mission].name+' started. Follow the blue markers.')}
 else if(a==='exit'){setMode('closed');$('menu').classList.remove('hidden');$('menuContent').className='menuContent';$('menuContent').innerHTML='<div class="eyebrow">Session ended</div><h2>Thanks for visiting</h2><button class="primary" data-action="main">Back to main menu</button>';try{window.close()}catch(e){}}
});
$('menuContent').addEventListener('input',e=>{
 let k=e.target.dataset.opt;if(!k)return;let old=opt[k],v=e.target.value;
 opt[k]=['sensitivity','fov','music','sound'].includes(k)?Number(v):v;
 if($('val-'+k))$('val-'+k).textContent=v;
 if((k==='quality'||k==='shadow')&&old!==v){clearChunks(renderer);renderQuality=opt.quality}
 if(k==='screen'&&old!==v)setFullscreen(v==='Fullscreen');
 writeStore('mc-settings',opt);
});
document.addEventListener('fullscreenchange',()=>{opt.screen=document.fullscreenElement?'Fullscreen':'Windowed';writeStore('mc-settings',opt)});
document.addEventListener('keydown',e=>{
 if(pending){e.preventDefault();if(e.code!=='Escape'){binds[pending]=e.code;writeStore('mc-keys',binds)}let r=returnMode;pending=null;controls(r,true);return}
 if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Tab'].includes(e.code)&&mode==='play')e.preventDefault();
 if(e.repeat){keys.add(e.code);return}
 if(e.code==='Escape'){
  if(mode==='play')pauseMenu();else if(mode==='map')closeMap();else if(mode==='pause')setMode('play');else if(mode==='settings'||mode==='controls'||mode==='missions')back();return;
 }
 if(mode==='map'&&e.code===binds.map){closeMap();return}
 if(mode!=='play')return;
 if(e.code===binds.map){openMap();return}
 if(e.code===binds.missions){openMissions('play');return}
 if(e.code===binds.enter){toggleVehicle();return}
 if(e.code===binds.camera){third=!third;orbit=0;orbitPitch=0;toast(third?'Third-person camera':'First-person camera');return}
 if(e.code===binds.horn){horn();return}
 if(e.code===binds.lights){lights=!lights;toast(lights?'Lights on':'Lights off');return}
 if(e.code===binds.signal){indicator=(Number(indicator)+1)%3;toast(['Indicator off','Left indicator','Right indicator'][indicator]);return}
 keys.add(e.code);
});
document.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('blur',()=>{keys.clear();if(mode==='play')pauseMenu()});
document.addEventListener('pointerlockchange',()=>{let now=document.pointerLockElement===worldCanvas;if(locked&&!now&&mode==='play')pauseMenu();locked=now});
document.addEventListener('mousemove',e=>{
 if(mode!=='play'||document.pointerLockElement!==worldCanvas)return;
 let sens=.0008+opt.sensitivity*.000035;
 if(vehicle){orbit+=e.movementX*sens;orbitPitch=MC.clamp(orbitPitch-e.movementY*sens,-.9,.9)}
 else{camYaw+=e.movementX*sens;camPitch=MC.clamp(camPitch-e.movementY*sens,-1.45,1.45)}
});
worldCanvas.addEventListener('click',()=>{if(mode==='play'&&!document.pointerLockElement)capture()});
function held(k){return keys.has(binds[k])}
function toggleVehicle(){
 if(vehicle){
  if(VEH_TYPES[vehicle.type].air&&!vehicle.grounded&&vehicle.y-height(vehicle.x,vehicle.z)>5){toast('Land before exiting the aircraft.');return}
  let [dx,dz]=MC.rot(VEH_TYPES[vehicle.type].w/2+1.3,0,vehicle.yaw);
  let x=vehicle.x+dx,z=vehicle.z+dz;
  if(blocked(x,z,.45,height(x,z))){toast('No room to exit on this side.');return}
  player={x,z,y:surfaceHeight(x,z)+.12,vy:0,ground:true};camYaw=vehicle.yaw;camPitch=0;
  vehicle.speed=0;vehicle.throttle=0;vehicle.traffic=false;vehicle=null;orbit=0;toast('Exited vehicle.');return;
 }
 let v=vehicleNear(player.x,player.z,player.y,7);
 if(!v){toast('Move closer to a vehicle.');return}
 vehicle=v;v.traffic=false;v.speed=0;v.throttle=0;orbit=0;orbitPitch=0;camYaw=v.yaw;camPitch=0;toast('Entered '+v.type+'.');
}
function walk(dt){
 let f=(held('forward')?1:0)-(held('back')?1:0),r=(held('right')?1:0)-(held('left')?1:0),l=Math.hypot(f,r)||1;
 let speed=held('crouch')?2:held('sprint')?9:5.1;
 let dx=(Math.sin(camYaw)*f+Math.cos(camYaw)*r)/l*speed*dt,dz=(-Math.cos(camYaw)*f+Math.sin(camYaw)*r)/l*speed*dt;
 function can(x,z){if(blocked(x,z,.42,player.y))return false;for(let v of vehicles)if(Math.abs(v.y-player.y)<2&&Math.hypot(v.x-x,v.z-z)<(VEH_TYPES[v.type].air?2.4:1.45))return false;return true}
 if(can(player.x+dx,player.z))player.x+=dx;if(can(player.x,player.z+dz))player.z+=dz;
 if(held('jump')&&player.ground&&!held('crouch')){player.vy=7;player.ground=false}
 player.vy-=18*dt;player.y+=player.vy*dt;
 let floor=surfaceHeight(player.x,player.z)+.13;
 if(player.y<=floor){player.y=floor;player.vy=0;player.ground=true}
 if((f||r)&&player.ground)footstep(dt,speed);
}
function update(dt){
 simTime+=dt;trafficUpdate(dt,simTime);
 if(mode==='play'){
  if(vehicle){
   drive(vehicle,dt,{up:held('forward'),down:held('back'),left:held('left'),right:held('right'),jump:held('jump'),crouch:held('crouch'),pitchUp:held('pitchUp'),pitchDown:held('pitchDown')});
   player.x=vehicle.x;player.z=vehicle.z;player.y=vehicle.y;camYaw=vehicle.yaw;
  }else walk(dt);
  if(mission!==null){
   let task=tasks[mission],p=task.points[missionIndex];
   let dist=Math.hypot(player.x-p[0],player.z-p[1]),airOK=task.kind!=='Flight'||(vehicle&&VEH_TYPES[vehicle.type].air);
   let driveOK=task.kind!=='Drive'||(vehicle&&!VEH_TYPES[vehicle.type].air);
   if(dist<(task.kind==='Flight'?65:22)&&airOK&&driveOK&&(task.kind!=='Flight'||Math.abs(player.y-p[2])<45)){
    missionIndex++;if(missionIndex>=task.points.length){mission=null;missionIndex=0;toast('Challenge completed!')}else toast('Checkpoint reached.');
   }
  }
  if(waypoint&&Math.hypot(player.x-waypoint.x,player.z-waypoint.z)<15){waypoint=null;toast('Waypoint reached.')}
 }
 if(noticeTime>0){noticeTime-=dt;if(noticeTime<=0)$('notice').style.opacity=0}
}
function getEnvironment(){
 let hour=(9+simTime/100)%24,cycle=opt.weather==='Auto'?weatherList[Math.floor(simTime/100)%weatherList.length]:opt.weather;
 weather=cycle;let ang=(hour-6)/24*Math.PI*2,day=MC.clamp(Math.sin(ang)*1.7+.12,.08,1);
 if(weather==='Sunset')day=.74;
 let sun=MC.norm(weather==='Sunset'?[.8,.18,-.55]:[Math.cos(ang)*.65,Math.max(.08,Math.sin(ang)),-.42]);
 let fog=weather==='Foggy'?[.62,.69,.70]:weather==='Rainy'?[.37,.44,.50]:weather==='Sunset'?[.82,.56,.39]:[.53,.69,.79];
 fog=fog.map(v=>v*(.34+.66*day));
 return {day,sun,fog,hour,rain:weather==='Rainy'?1:0};
}
function cameraView(){
 if(mode==='main'||mode==='closed'||(mode!=='play'&&returnMode==='main'&&!vehicle&&simTime===0)){
  let eye=[-400+Math.sin(time*.08)*28,105+Math.sin(time*.13)*4,340];
  return [eye,MC.norm(MC.sub([-55,29,-120],eye))];
 }
 let base=vehicle?vehicle.y+1.45:player.y+(held('crouch')?1.05:1.68);
 let yaw=vehicle?vehicle.yaw+orbit:camYaw,pitch=vehicle?orbitPitch:camPitch;
 let dir=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch)];
 if(vehicle&&!third){
  let [dx,dz]=MC.rot(0,VEH_TYPES[vehicle.type].air?-1.3:-.65,vehicle.yaw);
  return [[vehicle.x+dx,base,vehicle.z+dz],[Math.sin(yaw)*Math.cos(pitch+vehicle.pitch),Math.sin(pitch+vehicle.pitch),-Math.cos(yaw)*Math.cos(pitch+vehicle.pitch)]];
 }
 if(third){
  let dist=vehicle?(VEH_TYPES[vehicle.type].air?19:9):5.2;
  let x=player.x-Math.sin(yaw)*dist,z=player.z+Math.cos(yaw)*dist,y=base+dist*.43-pitch*dist*.5;
  y=Math.max(surfaceHeight(x,z)+1.3,y);
  if(blocked(x,z,.4,y)){x=player.x;z=player.z;y=base+1.3}
  let eye=[x,y,z],target=[player.x+dir[0]*3,base+dir[1]*3,player.z+dir[2]*3];
  return [eye,MC.norm(MC.sub(target,eye))];
 }
 return [[player.x,base,player.z],dir];
}
function pedestrian(b,x,z,y,a,t,c){
 let walk=Math.sin(t*5)*.17;
 b.box(x,y+1.14,z,.42,.62,.27,C(c),a);
 b.ell(x,y+1.64,z,.18,.22,.18,C('#b89174'),a,0,6,4);
 for(let s of [-1,1]){
  let [dx,dz]=MC.rot(s*.12,s*walk,a);
  b.box(x+dx,y+.48,z+dz,.15,.84,.17,C('#39434b'),a);
  let [ax,az]=MC.rot(s*.29,-s*walk,a);
  b.box(x+ax,y+1.04,z+az,.13,.55,.16,C('#ae896e'),a);
 }
}
function drawPeople(b,eye){
 if(opt.quality==='Low')return;
 let colors=['#59768a','#9a715c','#697d69','#a49776','#6b657e'];
 for(let i=0;i<80;i++){
  let x=-600+(i%8)*120,z=-600+Math.floor(i/8)*120;
  for(let k=0;k<2;k++){
   let t=simTime*(.75+k*.2)+i*5+k*82,q=(t%160),dx,dz,a;
   if(q<40){dx=-42+q*2.1;dz=45;a=Math.PI/2}
   else if(q<80){dx=42;dz=45-(q-40)*2.1;a=0}
   else if(q<120){dx=42-(q-80)*2.1;dz=-39;a=-Math.PI/2}
   else{dx=-42;dz=-39+(q-120)*2.1;a=Math.PI}
   if(Math.hypot(x+dx-eye[0],z+dz-eye[2])<85)pedestrian(b,x+dx,z+dz,9.3,a,t,colors[(i+k)%colors.length]);
  }
 }
}
function drawMissionMarker(b,x,z,y,t){
 let col=C('#65d7ed');
 for(let i=0;i<20;i++){let a=i*Math.PI*2/20,r=3.3;
  b.ell(x+Math.cos(a)*r,y+2+Math.sin(t*2)*.3,z+Math.sin(a)*r,.23,.23,.23,col,0,2,5,3);
 }
 b.cone(x,y+.1,z,3.8,3.8,.14,col,24,2);
}
function dynamicWorld(eye){
 let b=new MC.Batch(),dist=Number(opt.distance);
 for(let v of vehicles){
  if(v===vehicle&&!third)continue;
  let d=Math.hypot(v.x-eye[0],v.z-eye[2]);if(d>Math.min(dist,350))continue;
  drawVehicle(b,v,time,d<110&&opt.shadow!=='Off');
  if(lights&&v===vehicle&&!VEH_TYPES[v.type].air){
   let [dx,dz]=MC.rot(0,-VEH_TYPES[v.type].l/2-1.4,v.yaw);
   b.ell(v.x+dx,height(v.x,v.z)+.17,v.z+dz,1.1,.035,2,C('#b3a675'),v.yaw,2,8,3);
  }
  if(v===vehicle&&!VEH_TYPES[v.type].air&&held('back'))for(let s of [-1,1]){
   let [dx,dz]=MC.rot(s*VEH_TYPES[v.type].w*.33,VEH_TYPES[v.type].l/2+.05,v.yaw);
   b.box(v.x+dx,v.y+.72,v.z+dz,.34,.22,.1,C('#ff4238'),v.yaw,2);
  }
  if(indicator&&v===vehicle&&Math.sin(time*6)>0)for(let s of [Number(indicator)===1?-1:1]){
   let [dx,dz]=MC.rot(s*VEH_TYPES[v.type].w/2,-VEH_TYPES[v.type].l/2,v.yaw);
   b.box(v.x+dx,v.y+.7,v.z+dz,.22,.18,.18,C('#ffb347'),v.yaw,2);
   [dx,dz]=MC.rot(s*VEH_TYPES[v.type].w/2,VEH_TYPES[v.type].l/2,v.yaw);
   b.box(v.x+dx,v.y+.7,v.z+dz,.22,.18,.18,C('#ffb347'),v.yaw,2);
  }
 }
 drawPeople(b,eye);
 if(third&&!vehicle&&mode!=='main'){
  pedestrian(b,player.x,player.z,player.y,camYaw,simTime*1.1,'#426780');
  if(opt.shadow!=='Off')b.ell(player.x, height(player.x,player.z)+.16,player.z,.55,.03,.65,C('#4e5b54'),0,0,8,3);
 }
 if(mission!==null){let p=tasks[mission].points[missionIndex];drawMissionMarker(b,p[0],p[1],Math.max(height(p[0],p[1]),p[2]),time)}
 if(waypoint){let y=height(waypoint.x,waypoint.z);drawMissionMarker(b,waypoint.x,waypoint.z,y+2,time)}
 return b;
}
function streamWorld(eye,dir){
 let rad=Number(opt.distance),cx=Math.floor(eye[0]/240),cz=Math.floor(eye[2]/240),range=Math.ceil(rad/240)+1,vis=[];
 for(let x=cx-range;x<=cx+range;x++)for(let z=cz-range;z<=cz+range;z++){
  if(x<-10||x>=10||z<-10||z>=10)continue;
  let dx=x*240+120-eye[0],dz=z*240+120-eye[2],d=Math.hypot(dx,dz);
  if(d>rad+140)continue;
  if(d>250&&(dx*dir[0]+dz*dir[2])/d<-.35)continue;
  let far=d>390;vis.push({x,z,d,far,key:x+','+z+(far?',far':',near')});
 }
 vis.sort((a,b)=>a.d-b.d);
 let budget=opt.quality==='Low'?3:2;
 for(let v of vis){
  let chunk=WORLD.chunks.get(v.key);
  if(!chunk&&budget>0){chunk=getChunk(renderer,v.x,v.z,opt.quality,opt.shadow,v.far);budget--}
  if(chunk){chunk.used=frameCounter;renderer.draw(chunk.mesh)}
 }
 if(WORLD.chunks.size>130&&frameCounter%90===0){
  let old=[...WORLD.chunks.entries()].sort((a,b)=>a[1].used-b[1].used);
  for(let [k,v] of old.slice(0,WORLD.chunks.size-110)){renderer.dispose(v.mesh);WORLD.chunks.delete(k)}
 }
}
function overlayGraphics(vp,eye){
 let w=labels.clientWidth,h=labels.clientHeight,ratio=Math.min(devicePixelRatio||1,1.5);
 if(labels.width!==Math.round(w*ratio)||labels.height!==Math.round(h*ratio)){labels.width=Math.round(w*ratio);labels.height=Math.round(h*ratio)}
 lc.setTransform(ratio,0,0,ratio,0,0);lc.clearRect(0,0,w,h);
 if(mode==='play'||mode==='main'){
  for(let o of WORLD.labels){
   let d=Math.hypot(o.x-eye[0],o.z-eye[2]);if(d>o.range||d<4)continue;
   let p=MC.project([o.x,o.y,o.z],vp,w,h);if(!p||p[0]<-100||p[0]>w+100||p[1]<0||p[1]>h)continue;
   let fs=o.sign?MC.clamp(270/d,12,34):MC.clamp(750/d,9,16);
   lc.font='800 '+fs+'px Segoe UI,Arial';lc.textAlign='center';lc.textBaseline='middle';
   let tw=lc.measureText(o.text).width;lc.fillStyle=o.sign?'#17384ce8':'#102332b8';lc.fillRect(p[0]-tw/2-5,p[1]-fs*.7,tw+10,fs*1.4);
   lc.fillStyle='#e7f4ef';lc.fillText(o.text,p[0],p[1]);
  }
 }
 if(mode==='play'&&weather==='Rainy'){
  lc.strokeStyle='#d1e5f04f';lc.lineWidth=1;
  let count=opt.quality==='Low'?45:110;
  for(let i=0;i<count;i++){
   let x=((i*137.39+time*63)%(w+40))-20,y=(i*83.71+time*610)%(h+30)-15;
   lc.beginPath();lc.moveTo(x,y);lc.lineTo(x-5,y+18);lc.stroke();
  }
 }
 if(mode==='play'&&vehicle&&!third){
  // A simple cockpit frame stays anchored to the screen.
  let air=VEH_TYPES[vehicle.type].air;
  lc.fillStyle='#16232ce8';lc.beginPath();lc.moveTo(0,h);lc.lineTo(0,h*.92);lc.lineTo(w*.2,h*(air?.79:.84));lc.lineTo(w*.8,h*(air?.79:.84));lc.lineTo(w,h*.92);lc.lineTo(w,h);lc.fill();
  lc.fillStyle='#a8d8de';lc.font='700 14px monospace';lc.textAlign='center';lc.fillText(Math.round(Math.abs(vehicle.speed)*3.6)+' KM/H',w/2,h*.91);
 }
}
function render(t){
 let env=getEnvironment();let [eye,dir]=cameraView();renderer.begin(eye,dir,env,opt,t);
 streamWorld(eye,dir);renderer.draw(waterMesh);
 let dyn=dynamicWorld(eye);renderer.dynamic(dyn);
 overlayGraphics(renderer.vp,eye);
 if(mode==='play'&&t-lastHud>.15){updateHud();lastHud=t}
}
function updateHud(){
 let zone=airportArea(player.x,player.z)?'Mubarik International Airport':cityArea(player.x,player.z)?'Mubarik City':player.z>1550?'South Beach':player.z<-1000?'Northern Highlands':Math.abs(player.x+1650)<260&&Math.abs(player.z-250)<260?'Lake Mubarik':'Mubarik County';
 let dir=['N','NE','E','SE','S','SW','W','NW'][Math.round(((camYaw%(Math.PI*2)+Math.PI*2)%(Math.PI*2))/(Math.PI/4))%8];
 $('location').textContent=zone+' · '+dir;
 $('weatherTag').textContent=weather+' · '+String(Math.floor(getEnvironment().hour)).padStart(2,'0')+':00 · '+Math.round(player.y)+' m';
 $('speed').textContent=vehicle?Math.round(Math.abs(vehicle.speed)*3.6):'';
 $('gear').textContent=vehicle?(VEH_TYPES[vehicle.type].air?'KM/H · '+Math.round(vehicle.y-height(vehicle.x,vehicle.z))+' M':'KM/H · '+vehicle.type.toUpperCase()):'';
 document.querySelector('.speedWrap').style.display=vehicle?'block':'none';
 nearVehicle=vehicle?null:vehicleNear(player.x,player.z,player.y,7);
 $('prompt').textContent=vehicle?'Press '+prettyKey(binds.enter)+' to exit vehicle':nearVehicle?'Press '+prettyKey(binds.enter)+' to enter '+nearVehicle.type:'';
 if(vehicle&&VEH_TYPES[vehicle.type].air)$('prompt').textContent=prettyKey(binds.forward)+' throttle · '+prettyKey(binds.jump)+' lift · '+prettyKey(binds.crouch)+' descend';
 $('missionHud').textContent=mission!==null?tasks[mission].name+' · Checkpoint '+(missionIndex+1)+' / '+tasks[mission].points.length:waypoint?'Waypoint · '+Math.round(Math.hypot(waypoint.x-player.x,waypoint.z-player.z))+' m':'';
 drawMini();
}
function baseMap(){
 if(atlasBase)return atlasBase;
 let c=document.createElement('canvas');c.width=c.height=600;let ctx=c.getContext('2d'),im=ctx.createImageData(600,600);
 for(let j=0;j<600;j++)for(let i=0;i<600;i++){
  let x=(i/600-.5)*4800,z=(j/600-.5)*4800,y=height(x,z),col=y<1?[46,104,130]:terrainColor(x,z,y).map(v=>Math.round(v*255));
  if(y>80)col=col.map(v=>Math.round(v*.88));
  let k=(j*600+i)*4;im.data[k]=col[0];im.data[k+1]=col[1];im.data[k+2]=col[2];im.data[k+3]=255;
 }
 ctx.putImageData(im,0,0);
 let m=x=>(x/4800+.5)*600;
 ctx.fillStyle='#6b7171';for(let r of WORLD.roads)ctx.fillRect(m(r.x-r.w/2),m(r.z-r.d/2),Math.max(1,r.w/8),Math.max(1,r.d/8));
 ctx.fillStyle='#898f87';ctx.fillRect(m(420),m(-590),1080/8,1150/8);
 ctx.fillStyle='#424d54';for(let z of [225,-360])ctx.fillRect(m(510),m(z-21),900/8,42/8);
 ctx.fillStyle='#535b5c';for(let o of WORLD.buildings)ctx.fillRect(m(o.x-o.w/2),m(o.z-o.d/2),o.w/8,o.d/8);
 atlasBase=c;return c;
}
function mapPoint(x,z,size){return [(x/4800+.5)*size,(z/4800+.5)*size]}
function dotMap(ctx,x,y,r,col){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=col;ctx.fill()}
function drawAtlas(){
 let c=$('atlas'),ctx=c.getContext('2d'),s=c.width;ctx.drawImage(baseMap(),0,0,s,s);
 for(let l of WORLD.landmarks){let [x,y]=mapPoint(l.x,l.z,s);dotMap(ctx,x,y,5,'#f4d59a');ctx.strokeStyle='#263a42';ctx.stroke()}
 if(mission!==null){let p=tasks[mission].points[missionIndex],[x,y]=mapPoint(p[0],p[1],s);dotMap(ctx,x,y,7,'#6ce6fb')}
 if(waypoint){let [x,y]=mapPoint(waypoint.x,waypoint.z,s);dotMap(ctx,x,y,7,'#dd78df')}
 let [x,y]=mapPoint(player.x,player.z,s);dotMap(ctx,x,y,8,'#79e1ee');ctx.strokeStyle='#0b2430';ctx.lineWidth=2;ctx.stroke();
}
function drawMini(){
 let c=$('mini'),ctx=c.getContext('2d'),s=c.width,base=baseMap(),scale=600/4800,px=(player.x/4800+.5)*600,pz=(player.z/4800+.5)*600,span=38;
 ctx.clearRect(0,0,s,s);ctx.save();ctx.beginPath();ctx.arc(s/2,s/2,s/2,0,Math.PI*2);ctx.clip();
 ctx.fillStyle='#557a50';ctx.fillRect(0,0,s,s);
 ctx.translate(s/2,s/2);ctx.rotate(camYaw);ctx.drawImage(base,px-span/2,pz-span/2,span,span,-s/2,-s/2,s,s);
 if(waypoint){let dx=(waypoint.x-player.x)*scale*s/span,dz=(waypoint.z-player.z)*scale*s/span;dotMap(ctx,dx,dz,5,'#e18adb')}
 if(mission!==null){let p=tasks[mission].points[missionIndex];dotMap(ctx,(p[0]-player.x)*scale*s/span,(p[1]-player.z)*scale*s/span,5,'#62ecff')}
 ctx.restore();ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(s/2,s/2-13);ctx.lineTo(s/2-9,s/2+9);ctx.lineTo(s/2,s/2+5);ctx.lineTo(s/2+9,s/2+9);ctx.closePath();ctx.fill();
 ctx.fillStyle='#fff';ctx.font='bold 15px Arial';ctx.textAlign='center';ctx.fillText('N',s/2,19);
}
function openMap(){
 setMode('map');$('landmarks').innerHTML='';selectedLandmark=null;$('travel').disabled=true;
 for(let l of WORLD.landmarks){
  let b=document.createElement('button');b.textContent=l.name;b.onclick=()=>{selectedLandmark=l;$('travel').disabled=false;waypoint={x:l.x,z:l.z};drawAtlas();toast('Waypoint set.')};$('landmarks').append(b)
 }drawAtlas();
}
function closeMap(){setMode('play')}
$('closeMap').onclick=closeMap;$('clearMark').onclick=()=>{waypoint=null;selectedLandmark=null;$('travel').disabled=true;drawAtlas()};
$('atlas').onclick=e=>{let r=e.currentTarget.getBoundingClientRect();selectedLandmark=null;$('travel').disabled=true;waypoint={x:((e.clientX-r.left)/r.width-.5)*4800,z:((e.clientY-r.top)/r.height-.5)*4800};drawAtlas();toast('Waypoint set.')};
$('travel').onclick=()=>{
 if(!selectedLandmark)return;
 if(vehicle&&VEH_TYPES[vehicle.type].air&&!vehicle.grounded){toast('Land before fast traveling.');return}
 if(vehicle){vehicle.speed=0;vehicle.throttle=0;vehicle=null}
 let l=selectedLandmark,x=l.x,z=l.z,o=WORLD.buildings.find(b=>b.x===x&&b.z===z);
 if(l.name==='Mubarik International Airport'){x=650;z=228.5}
 else if(l.name==='South Beach'){x=250;z=1540}
 else if(l.name==='Lake Mubarik'){x=-1430;z=250}
 else if(o)x+=o.w/2+6;
 if(blocked(x,z,.5,surfaceHeight(x,z)))z+=15;
 player={x,z,y:surfaceHeight(x,z)+.13,vy:0,ground:true};camYaw=0;camPitch=0;waypoint=null;
 setMode('play');toast('Arrived at '+l.name+'.');
};
function loop(ms){
 requestAnimationFrame(loop);
 let t=ms/1000,limit=opt.fps==='Unlimited'?0:1/Number(opt.fps);
 if(last&&t-last<limit-.001)return;
 let dt=last?Math.min(.05,Math.max(0,t-last)):0;last=t;time=t;frameCounter++;
 if(mode==='play')update(dt);
 render(t);audioUpdate();
}
mainMenu();requestAnimationFrame(loop);
