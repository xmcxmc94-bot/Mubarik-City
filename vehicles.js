'use strict';
const VEH_TYPES={
 sedan:{w:1.9,l:4.5,max:42},sport:{w:2,l:4.3,max:57},suv:{w:2.1,l:4.9,max:38},
 truck:{w:2.5,l:7,max:29},bus:{w:2.5,l:10,max:27},bike:{w:.8,l:2.2,max:44},
 plane:{w:10,l:8,max:85,air:true},jet:{w:12,l:11,max:115,air:true},heli:{w:7,l:8,max:47,air:true,heli:true}
};
const carColors=['#38698b','#a55742','#d6c9a9','#5c7d71','#77758d','#b18d48'];
function wheel(b,x,y,z,r,w){
 let n=10;
 for(let i=0;i<n;i++){let a=i*2*Math.PI/n,q=(i+1)*2*Math.PI/n;
  let p=[x-w/2,y+Math.cos(a)*r,z+Math.sin(a)*r],s=[x+w/2,y+Math.cos(a)*r,z+Math.sin(a)*r],
  t=[x+w/2,y+Math.cos(q)*r,z+Math.sin(q)*r],u=[x-w/2,y+Math.cos(q)*r,z+Math.sin(q)*r];
  b.quad(p,s,t,u,C('#20262b'));
  for(let sign of [-1,1]){let xx=x+sign*w/2;
   b.tri([xx,y,z],[xx,y+Math.cos(a)*r,z+Math.sin(a)*r],[xx,y+Math.cos(q)*r,z+Math.sin(q)*r],C('#333b40'),0,[sign,0,0]);
   b.tri([xx+sign*.01,y,z],[xx+sign*.01,y+Math.cos(a)*r*.5,z+Math.sin(a)*r*.5],[xx+sign*.01,y+Math.cos(q)*r*.5,z+Math.sin(q)*r*.5],C('#9ca6a9'),0,[sign,0,0]);
  }
 }
}
function vehicleShape(type,color){
 let b=new MC.Batch(),col=C(color),glass=C('#304d60'),rub=C('#263039'),trim=C('#a7afae');
 if(!VEH_TYPES[type].air){
  if(type==='bike'){
   wheel(b,0,.42,-.78,.42,.19);wheel(b,0,.42,.8,.42,.2);
   b.box(0,.75,0,.42,.42,1.45,col);b.box(0,1.03,.4,.42,.17,.75,rub);
   b.box(0,1.13,-.72,.76,.09,.10,trim);b.box(0,1.02,-.85,.35,.24,.15,C('#f6d994'),0,2);
  }else{
   let t=VEH_TYPES[type],w=t.w,l=t.l,truck=type==='truck',bus=type==='bus',suv=type==='suv';
   let rad=bus||truck?.47:.34;
   b.box(0,.62,0,w,.55,l,col);b.box(0,.35,0,w*.83,.16,l*.83,rub);
   if(bus){
    b.box(0,1.52,0,w,1.62,l*.94,col);
    for(let z=-l/2+.7;z<l/2-.5;z+=1.2)for(let s of [-1,1])b.box(s*(w/2+.015),1.85,z,.035,.82,.96,glass);
    b.box(0,1.82,-l*.472,w*.85,.9,.05,glass);
   }else if(truck){
    b.box(0,1.45,-l*.28,w*.94,1.45,l*.35,col);b.box(0,1.8,-l*.455,w*.8,.65,.06,glass);
    b.box(0,1.43,l*.19,w*.93,1.43,l*.52,C('#849293'));
   }else{
    let roof=suv?1.85:1.43,rl=suv?l*.65:l*.49;
    b.box(0,(.88+roof)/2,.12,w*.83,roof-.88,rl,glass);
    b.box(0,roof+.035,.12,w*.85,.12,rl*.94,col);
    for(let s of [-1,1])b.box(s*w*.418,(roof+.9)/2,.2,.08,roof-.86,.14,col);
    if(type==='sport'){b.box(0,.99,l*.38,w*.92,.10,.35,col);b.box(0,.92,-l*.33,w*.76,.1,l*.26,col)}
   }
   for(let s of [-1,1]){
    for(let z of [-l*.32,l*.32])wheel(b,s*w*.49,rad,z,rad,.23);
    b.box(s*w*.31,.68,-l/2-.025,w*.24,.18,.07,C('#f8e1ac'),0,2);
    b.box(s*w*.33,.66,l/2+.025,w*.21,.17,.07,C('#d85245'),0,2);
   }
   b.box(0,.5,-l/2-.04,w*.42,.12,.08,rub);
  }
 }else{
  let jet=type==='jet',heli=type==='heli',l=VEH_TYPES[type].l,w=VEH_TYPES[type].w;
  b.ell(0,1.2,0,heli?1:jet?.82:.7,heli?1:.78,l/2,col,0,0,12,7);
  b.ell(0,1.55,-l*.24,heli?.83:.62,.48,l*.19,glass,0,0,10,5);
  if(heli){
   b.box(0,1.25,l*.43,.31,.34,l*.48,col);b.box(0,1.7,l*.63,.14,1.1,.64,col);
   for(let s of [-1,1]){b.box(s*.83,.22,0,.12,.13,3.1,trim);b.box(s*.75,.47,0,.11,.5,1.2,trim)}
   b.cone(0,1.8,0,.16,.11,.65,trim,8);
  }else{
   b.box(0,1.13,0,w,.19,jet?1.55:1.25,col);
   b.box(0,1.37,l*.35,w*.39,.15,.9,col);
   b.box(0,1.8,l*.37,.19,1.15,.9,col);
   if(jet)for(let s of [-1,1])b.ell(s*2,1.1,.45,.42,.43,1.2,trim);
   for(let z of [-l*.26,l*.23])for(let s of [-1,1])wheel(b,s*.53,.3,z,.29,.18);
  }
 }
 return b.v;
}
const shapes={};
for(let t of Object.keys(VEH_TYPES))for(let col of carColors)shapes[t+col]=vehicleShape(t,col);
function addVehicle(x,z,type,yaw=0,color=0,traffic=false){
 let v={x,z,y:surfaceHeight(x,z)+.08,type,yaw,color:carColors[color%carColors.length],speed:0,throttle:0,pitch:0,roll:0,traffic,route:Math.random()*1000,grounded:true};
 vehicles.push(v);return v;
}
const vehicles=[];
function setupVehicles(){
 vehicles.length=0;
 for(let [x,z,t,a,c] of [
  [-176,181,'sedan',0,0],[-184,193,'sport',0,1],[-176,205,'suv',0,3],[-184,219,'bike',0,4],
  [-64,315,'truck',0,5],[-55,328,'bus',0,2],[-296,80,'sport',Math.PI/2,5],
  [680,115,'sedan',Math.PI/2,2],[680,130,'suv',Math.PI/2,3],
  [650,225,'plane',Math.PI/2,2],[790,-360,'jet',Math.PI/2,0],[745,-155,'heli',0,1]
 ])addVehicle(x,z,t,a,c);
 for(let i=0;i<36;i++){
  let row=i%10,z=-660+row*120+3.5,x=-630+(i*71)%900;
  let v=addVehicle(x,z,i%11===0?'bus':i%7===0?'suv':'sedan',Math.PI/2,i%6,true);
  v.row=row;v.route=x;
 }
}
function transformShape(out,src,v,roll=0){
 let a=v.yaw||0,p=v.pitch||0,r=roll||0,ca=Math.cos(a),sa=Math.sin(a),cp=Math.cos(p),sp=Math.sin(p),cr=Math.cos(r),sr=Math.sin(r);
 for(let i=0;i<src.length;i+=10){
  let x=src[i],y=src[i+1],z=src[i+2];
  let xx=x*cr-y*sr,yy=x*sr+y*cr,yyy=yy*cp-z*sp,zz=yy*sp+z*cp;
  out.v.push(v.x+xx*ca-zz*sa,v.y+yyy,v.z+xx*sa+zz*ca);
  x=src[i+3];y=src[i+4];z=src[i+5];xx=x*cr-y*sr;yy=x*sr+y*cr;yyy=yy*cp-z*sp;zz=yy*sp+z*cp;
  out.v.push(xx*ca-zz*sa,yyy,xx*sa+zz*ca,src[i+6],src[i+7],src[i+8],src[i+9]);
 }
}
function drawVehicle(b,v,t,detail){
 let typ=v.type,shape=shapes[typ+v.color]||shapes[typ+carColors[0]];
 if(v.traffic&&!detail){
  let col=C(v.color),[dx,dz]=MC.rot(0,.08,v.yaw);
  b.box(v.x,v.y+.6,v.z,1.9,.65,4.5,col,v.yaw);
  b.box(v.x+dx,v.y+1.13,v.z+dz,1.55,.68,2.2,C('#365366'),v.yaw);
  b.box(v.x+dx,v.y+1.5,v.z+dz,1.57,.1,2.1,col,v.yaw);return;
 }
 transformShape(b,shape,v,v.roll);
 if(typ==='heli'){
  let rot=t*38;for(let i=0;i<2;i++)b.box(v.x,v.y+2.55,v.z,6.8,.045,.14,C('#333b40'),v.yaw+rot+i*Math.PI/2);
 }else if(typ==='plane'){
  let [dx,dz]=MC.rot(0,-4.1,v.yaw);b.box(v.x+dx,v.y+1.2,v.z+dz,.11,1.8,.07,C('#343d42'),v.yaw+t*12);
 }
 if(detail&&v.grounded){
  let y=height(v.x,v.z)+.035,dim=VEH_TYPES[typ];
  b.ell(v.x,y,v.z,dim.w*.64,.025,dim.l*.52,C('#515b55'),v.yaw,0,8,3);
 }
}
function vehicleNear(x,z,y,max=5){
 let best=null,dist=max;
 for(let v of vehicles){let d=Math.hypot(x-v.x,z-v.z,Math.max(0,Math.abs(y-v.y)-2));if(d<dist){dist=d;best=v}}
 return best;
}
function vehicleBlocked(v,x,z,y){
 let dim=VEH_TYPES[v.type],rad=v.type==='bike'?.48:v.type==='bus'?2.2:v.type==='truck'?2:dim.air?2.1:1.12;
 if(blocked(x,z,rad,y))return true;
 for(let o of vehicles)if(o!==v&&Math.abs(o.y-y)<2.4&&Math.hypot(o.x-x,o.z-z)<rad+(VEH_TYPES[o.type].air?2:1.1))return true;
 return false;
}
function drive(v,dt,input){
 let typ=VEH_TYPES[v.type],ground=surfaceHeight(v.x,v.z)+.09;
 if(typ.air){
  if(typ.heli){
   let target=(input.up?1:0)-(input.down?1:0);
   v.speed=MC.mix(v.speed,target*typ.max,Math.min(1,dt*1.4));
   v.yaw+=((input.right?1:0)-(input.left?1:0))*dt*1.2;
   v.roll=MC.mix(v.roll,-((input.right?1:0)-(input.left?1:0))*.18,dt*3);
   v.pitch=MC.mix(v.pitch,v.speed/typ.max*.16,dt*2);
   v.y+=((input.jump?1:0)-(input.crouch?1:0))*dt*15;
  }else{
   v.throttle=MC.clamp(v.throttle+((input.up?1:0)-(input.down?1:0))*dt*.55,0,1);
   let target=v.throttle*typ.max;
   v.speed=MC.mix(v.speed,target,dt*.65);
   let turn=(input.right?1:0)-(input.left?1:0);
   v.yaw+=turn*dt*(v.grounded?.4:.65)*Math.min(1,Math.abs(v.speed)/18);
   let pit=(input.pitchUp||input.jump?1:0)-(input.pitchDown||input.crouch?1:0);
   v.pitch=MC.mix(v.pitch,pit*.36,dt*2.2);v.roll=MC.mix(v.roll,-turn*(v.grounded?.04:.55),dt*2.5);
   let stall=v.type==='jet'?48:31;
   let lift=MC.smooth(stall*.76,stall*1.2,v.speed);
   if(v.grounded){if(lift>.25&&v.pitch>.035){v.y+=v.speed*Math.sin(v.pitch)*lift*dt;v.grounded=false}}
   else v.y+=(v.speed*Math.sin(v.pitch)*lift-(1-lift)*12)*dt;
  }
  if(typ.heli)v.grounded=false;
  let xx=v.x+Math.sin(v.yaw)*v.speed*dt,zz=v.z-Math.cos(v.yaw)*v.speed*dt;
  let floor=surfaceHeight(xx,zz)+.1;
  if(v.y<=floor){let landing=!v.grounded;v.y=floor;v.grounded=true;if(landing){v.pitch=0;v.roll=0}if(!typ.heli&&v.throttle<.25)v.speed=Math.max(0,v.speed-dt*7)}
  else if(v.y>floor+.6)v.grounded=false;
  if(!vehicleBlocked(v,xx,zz,v.y)){v.x=xx;v.z=zz}else{v.speed*=.25;v.throttle*=.6}
  v.y=MC.clamp(v.y,floor,650);
 }else{
  let up=input.up?1:0,down=input.down?1:0;
  let acc=up*12-down*(v.speed>1?23:8);
  v.speed+=acc*dt;v.speed*=Math.exp(-dt*(up||down?.11:.68));v.speed=MC.clamp(v.speed,-9,typ.max);
  let steer=(input.right?1:0)-(input.left?1:0);
  v.yaw+=steer*dt*MC.clamp(v.speed/5,-1.7,1.7)*.62;
  let xx=v.x+Math.sin(v.yaw)*v.speed*dt,zz=v.z-Math.cos(v.yaw)*v.speed*dt;
  if(!vehicleBlocked(v,xx,zz,ground)){v.x=xx;v.z=zz}else v.speed*=-.23;
  let target=surfaceHeight(v.x,v.z)+.07;v.y=MC.mix(v.y,target,Math.min(1,dt*12));
  v.roll=MC.mix(v.roll,-steer*Math.min(.065,Math.abs(v.speed)*.0015),dt*5);
 }
}
function trafficUpdate(dt,t){
 for(let v of vehicles)if(v.traffic){
  let next=-660+Math.ceil((v.route+660)/120)*120,red=Math.floor(t/18)%2===1;
  let stopped=red&&next-v.route>8&&next-v.route<14;
  if(!stopped)v.route+=dt*(7+v.color.length%4);if(v.route>290)v.route=-650;
  v.x=v.route;v.z=-660+v.row*120+3.5;v.y=9.1;v.yaw=Math.PI/2;v.speed=stopped?0:8;
 }
}
setupVehicles();
