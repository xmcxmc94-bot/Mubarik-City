'use strict';
const WORLD={size:2400,chunk:240,buildings:[],roads:[],props:[],labels:[],landmarks:[],chunks:new Map()};
const C=MC.rgb;
const palette={grass:C('#668c51'),dry:C('#a39463'),forest:C('#416c45'),sand:C('#d4bd83'),rock:C('#777b70'),road:C('#414951'),curb:C('#9b9d94'),mark:C('#e3d7aa'),water:C('#327f92'),glass:C('#40667d'),dark:C('#283b48'),metal:C('#777d81'),white:C('#d9d6c7')};
function hash2(x,z){let n=Math.imul(x|0,374761393)+Math.imul(z|0,668265263);n=(n^(n>>>13));return ((Math.imul(n,1274126177)^(n>>>16))>>>0)/4294967295}
function noise(x,z){let a=Math.floor(x),b=Math.floor(z),u=x-a,v=z-b;u=u*u*(3-2*u);v=v*v*(3-2*v);return MC.mix(MC.mix(hash2(a,b),hash2(a+1,b),u),MC.mix(hash2(a,b+1),hash2(a+1,b+1),u),v)}
function rectDist(x,z,x0,x1,z0,z1){return Math.hypot(Math.max(x0-x,0,x-x1),Math.max(z0-z,0,z-z1))}
function riverX(z){return -1070+Math.sin(z*.0035)*135}
const peaks=[[-1700,-1450,240,430],[-700,-1740,310,470],[100,-1880,380,500],[1000,-1600,270,450],[1800,-1200,200,410]];
function height(x,z){
 let h=9+(noise(x*.003,z*.003)-.5)*35+(noise(x*.009,z*.009)-.5)*7;
 for(let [px,pz,a,r] of peaks){let d=((x-px)**2+(z-pz)**2)/(r*r);h+=a*Math.exp(-d*1.7)}
 let flat=Math.min(rectDist(x,z,-670,310,-670,550),rectDist(x,z,420,1500,-590,560));
 h=MC.mix(9,h,MC.smooth(0,190,flat));
 let river=Math.abs(x-riverX(z));h=MC.mix(-5,h,MC.smooth(36,88,river));
 let lake=Math.hypot((x+1650)/1.2,z-250);h=MC.mix(-5,h,MC.smooth(145,235,lake));
 h=MC.mix(h,-13,MC.smooth(1570,1740,z));
 return h;
}
function cityArea(x,z){return x>=-660&&x<=300&&z>=-660&&z<=540}
function airportArea(x,z){return x>=420&&x<=1500&&z>=-590&&z<=560}
function terrainColor(x,z,y){
 if(y<2)return palette.sand;
 if(z>1510)return palette.sand;
 let a=noise(x*.011,z*.011),b=noise(x*.002,z*.002);
 if(y>115){let t=MC.smooth(115,230,y);return palette.grass.map((v,i)=>MC.mix(v,palette.rock[i],t))}
 return palette.grass.map((v,i)=>MC.mix(MC.mix(v,palette.forest[i],b*.55),palette.dry[i],a*.27));
}
function addBuilding(x,z,w,d,h,type,name,base=9.25){
 let b={x,z,w,d,h,type,name,base};WORLD.buildings.push(b);
 if(name)WORLD.labels.push({x,y:base+h+2,z,text:name,range:type==='terminal'?380:160});
 return b;
}
function addRoad(x,z,w,d,y=9.08,marks=true){
 let vertical=d>w,len=vertical?d:w,n=Math.ceil(len/60);
 for(let i=0;i<n;i++){let v=-len/2+(i+.5)*len/n;WORLD.roads.push({x:x+(vertical?0:v),z:z+(vertical?v:0),w:vertical?w:len/n+.01,d:vertical?len/n+.01:d,y,marks})}
}
function splitRoad(x0,z0,x1,z1,width,bridge=false){
 let dx=x1-x0,dz=z1-z0,len=Math.hypot(dx,dz),n=Math.ceil(len/24);
 for(let i=0;i<n;i++){let t=(i+.5)/n,x=x0+dx*t,z=z0+dz*t,y=bridge?Math.max(9.12,height(x,z)+.15):Math.max(2,height(x,z)+.18);
  WORLD.roads.push({x,z,w:width,d:len/n+.05,y,ang:Math.atan2(dx,dz),marks:true,bridge});
 }
}
function setupWorld(){
 let rng=MC.rng(71823);
 // City blocks sit between a connected, orthogonal street network.
 for(let i=0;i<=8;i++)addRoad(-660+i*120,-60,18,1200);
 for(let j=0;j<=10;j++)addRoad(-180,-660+j*120,960,18,9.1);
 let named={
  '2,3':['Mubarik Grand Hotel','hotel',62],
  '4,4':['Mubarik Central Hospital','hospital',32],
  '5,6':['Mubarik Academy','school',23],
  '3,7':['Mubarik Motors','dealer',15],
  '6,3':['Mubarik Plaza','tower',112],
  '1,6':['Mubarik Market','shop',20],
  '5,8':['Skyline Restaurant','restaurant',19],
  '7,7':['Mubarik Fuel','fuel',10]
 };
 let parks=new Set(['1,2','4,6','6,7','0,4','3,2']);
 for(let i=0;i<8;i++)for(let j=0;j<10;j++){
  let x=-600+i*120,z=-600+j*120,sp=named[i+','+j];
  WORLD.props.push({type:'block',x,z});
  if(parks.has(i+','+j)){WORLD.props.push({type:'park',x,z});continue}
  if(sp){let [name,type,h]=sp;addBuilding(x,z,type==='tower'?42:66,type==='tower'?42:60,h,type,name);
   WORLD.landmarks.push({x,z,name});}
  else if(rng()<.25){let h=45+rng()*90;addBuilding(x,z,33+rng()*12,35+rng()*12,h,'tower',null)}
  else if(rng()<.35){for(let s of [-1,1])addBuilding(x+s*22,z,32,48,10+rng()*16,'house',null)}
  else addBuilding(x,z,52+rng()*19,46+rng()*19,18+rng()*35,rng()<.5?'office':'apartments',null);
 }
 splitRoad(-2250,420,-660,420,20,true);
 splitRoad(300,480,1510,480,20,true);
 splitRoad(500,-510,500,480,16,true);
 splitRoad(-180,-660,-180,-1640,16,false);
 // Airport apron, terminal, hangars and tower.
 addBuilding(935,-35,185,74,22,'terminal','MUBARIK INTERNATIONAL AIRPORT');
 addBuilding(805,-120,55,50,19,'hangar','Hangar A');
 addBuilding(1080,-120,55,50,19,'hangar','Hangar B');
 addBuilding(1190,-85,25,25,46,'tower','Control Tower');
 WORLD.landmarks.push({x:935,z:-35,name:'Mubarik International Airport'});
 WORLD.landmarks.push({x:-180,z:-1450,name:'Mountain View'});
 WORLD.landmarks.push({x:-1650,z:250,name:'Lake Mubarik'});
 WORLD.landmarks.push({x:250,z:1700,name:'South Beach'});
 WORLD.props.push({type:'airport',x:960,z:200});
 WORLD.props.push({type:'runway',x:960,z:225});
 WORLD.props.push({type:'runway',x:960,z:-360});
 for(let [x,z] of [[-168,170],[-408,-310],[72,290],[312,470],[512,420],[740,175],[1200,170],[-648,430],[-168,-720]]){
  WORLD.props.push({type:'sign',x,z});WORLD.labels.push({x,y:13.2,z,text:'MUBARIK',range:100,sign:true});
 }
 // The fuel stop and viewing points outside the city.
 for(let [x,z,name] of [[-1350,680,'Mubarik Roadhouse'],[700,830,'Coast Cafe']]){
  addBuilding(x,z,28,23,9,'restaurant',name,height(x,z)+.2);WORLD.landmarks.push({x,z,name});
 }
}
setupWorld();
WORLD.bridges=WORLD.roads.filter(r=>r.bridge);
function surfaceHeight(x,z){
 let h=height(x,z);
 for(let r of WORLD.bridges){
  if(Math.abs(x-r.x)>35||Math.abs(z-r.z)>35)continue;
  let [dx,dz]=MC.rot(x-r.x,z-r.z,-(r.ang||0));
  if(Math.abs(dx)<r.w/2&&Math.abs(dz)<r.d/2)h=Math.max(h,r.y+.06);
 }
 return h;
}
function local(x,z,dx,dz,a){let [u,v]=MC.rot(dx,dz,a);return [x+u,z+v]}
function faceWindow(b,x,y,z,w,h,d,col){
 // Thin glass panels facing each street.
 b.quad([x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z],col,3);
}
function buildingMesh(b,o,quality,shadow,far=false){
 let {x,z,w,d,h,base:y,type}=o;
 let cols={tower:'#83949b',hotel:'#b9a78e',hospital:'#c7c8bc',school:'#ba9d79',dealer:'#899d9d',shop:'#ad997c',restaurant:'#a88970',fuel:'#a4aaa1',terminal:'#a6b3b6',hangar:'#879398',house:'#a58c76',office:'#909b9c',apartments:'#b19e89'};
 let col=C(cols[type]||'#9aa6a8');
 // Flat projected shadow on the block, with a short sunward offset.
 if(shadow!=='Off'){
  let k=shadow==='Low'?.5:1;
  b.box(x+Math.min(h*.19,15)*k,y+.04,z+Math.min(h*.13,10)*k,w+Math.min(h*.3,23)*k,.025,d+Math.min(h*.2,16)*k,C('#687269'));
 }
 b.box(x,y+h/2,z,w,h,d,col);
 if(far){
  // Distant facade bands keep silhouettes recognizable with fewer triangles.
  b.box(x,y+h+.35,z,w+1,.7,d+1,C('#68777d'));
  for(let yy=y+3;yy<y+h-1;yy+=Math.max(8,h/7)){
   for(let s of [-1,1]){
    let zz=z+s*(d/2+.04),xx=x+s*(w/2+.04),gl=palette.glass;
    b.quad([x-w/2+.5,yy,zz],[x+w/2-.5,yy,zz],[x+w/2-.5,yy+1.7,zz],[x-w/2+.5,yy+1.7,zz],gl,3);
    b.quad([xx,yy,z-d/2+.5],[xx,yy,z+d/2-.5],[xx,yy+1.7,z+d/2-.5],[xx,yy+1.7,z-d/2+.5],gl,3);
   }
  }
  return;
 }
 if(type==='house'){
  let top=y+h;
  b.quad([x-w/2-1,top,z-d/2-1],[x+w/2+1,top,z-d/2-1],[x+w/2+1,top+4,z],[x-w/2-1,top+4,z],C('#765b4b'));
  b.quad([x-w/2-1,top+4,z],[x+w/2+1,top+4,z],[x+w/2+1,top,z+d/2+1],[x-w/2-1,top,z+d/2+1],C('#765b4b'));
 }else{
  b.box(x,y+h+.35,z,w+1,.7,d+1,C('#68777d'));
  if(h>28)b.box(x,y+h+2,z,w*.34,3,d*.3,C('#75858b'));
 }
 let glass=type==='hospital'?C('#567988'):palette.glass;
 let floor=type==='tower'?4.2:4.5;
 let step=quality==='Low'?floor*2:floor;
 for(let yy=y+2.5;yy<y+h-1;yy+=step){
  let wh=Math.min(2.4,step*.6);
  for(let side of [-1,1]){
   let zz=z+side*(d/2+.025);
   if(type==='terminal'||type==='dealer'||type==='tower'){
    b.quad([x-w/2+.6,yy-wh/2,zz],[x+w/2-.6,yy-wh/2,zz],[x+w/2-.6,yy+wh/2,zz],[x-w/2+.6,yy+wh/2,zz],glass,3);
    if(quality!=='Low')for(let xx=x-w/2+5;xx<x+w/2;xx+=5)b.box(xx,yy,zz,.22,wh+.1,.09,col);
   }else for(let xx=x-w/2+3;xx<x+w/2-1;xx+=quality==='Low'?8:5)
    faceWindow(b,xx,yy,zz,2.1,wh,0,glass);
   let xx=x+side*(w/2+.03);
   b.quad([xx,yy-wh/2,z-d/2+1],[xx,yy-wh/2,z+d/2-1],[xx,yy+wh/2,z+d/2-1],[xx,yy+wh/2,z-d/2+1],glass,3);
  }
 }
 b.box(x,y+1.5,z+d/2+.07,3,3,.15,C('#35464e'));
 if(type!=='house'&&h<60){
  // Entrance canopy, planters and street-side parking bays.
  b.box(x,y+3.35,z+d/2+1.4,7,.24,3,C('#75858a'));
  for(let s of [-1,1]){
   b.box(x+s*5,y+.24,z+d/2+2,2.2,.48,2.2,C('#73756c'));
   b.ell(x+s*5,y+1,z+d/2+2,1,.9,1,C('#527348'),0,0,6,4);
  }
  if(type==='dealer'||type==='hospital'||type==='shop'||type==='hotel'){
   for(let xx=x-w/2+1;xx<x+w/2;xx+=3.2)b.box(xx,y+.07,z-d/2-3,.12,.025,4.8,palette.mark);
  }
 }
 if(type==='hospital'){b.box(x,y+h+1.8,z,3,1.8,1,C('#ba4843'));b.box(x,y+h+1.8,z,1,3.5,1,C('#ba4843'))}
 if(type==='fuel'){
  b.box(x,y+4.8,z+d/2+10,34,.45,15,C('#416b77'));
  for(let s of [-1,1]){b.box(x+s*13,y+2.35,z+d/2+10,.45,4.7,.45,C('#a7b1ad'));b.box(x+s*7,y+1,z+d/2+10,1.2,2,1.5,C('#a9b8af'))}
 }
}
function tree(b,x,y,z,r,kind=0){
 b.cone(x,y,z,r*.11,r*.075,r*1.3,C('#66513a'),6);
 if(kind===1){
  for(let j=0;j<3;j++)b.cone(x,y+r*(.7+j*.52),z,r*(1-j*.19),0,r*1.45,C(j===2?'#50754b':'#3d6845'),7);
 }else{
  b.ell(x,y+r*1.7,z,r,r*1.1,r,C('#527b43'),0,0,7,4);
  b.ell(x+r*.46,y+r*1.6,z,r*.67,r*.72,r*.67,C('#67894d'),0,0,6,3);
 }
}
function palm(b,x,y,z,r){
 b.cone(x,y,z,.27,.15,r*2.5,C('#826d48'),6);
 let top=y+r*2.5;
 for(let i=0;i<7;i++){
  let a=i*Math.PI*2/7,dx=Math.cos(a)*r,dz=Math.sin(a)*r;
  b.quad([x,top,z],[x+dx*.5-dz*.19,top+.22*r,z+dz*.5+dx*.19],
   [x+dx,top-.22*r,z+dz],[x+dx*.5+dz*.19,top+.22*r,z+dz*.5-dx*.19],C('#47734b'));
 }
}
function lamp(b,x,y,z,side=1){
 b.cone(x,y,z,.17,.10,7.4,palette.metal,5);
 b.box(x+side*.9,y+7.3,z,2.2,.16,.17,palette.metal);
 b.box(x+side*1.8,y+7.2,z,1,.18,.5,C('#e7d8a0'),0,2);
}
function roadMesh(b,r){
 let {x,z,w,d,y,ang=0,marks,bridge}=r;
 b.box(x,y,z,w,.12,d,palette.road,ang);
 if(!marks)return;
 let alongZ=d>=w,len=alongZ?d:w;
 for(let t=-len/2+4;t<len/2-2;t+=10){
  let [xx,zz]=MC.rot(alongZ?0:t,alongZ?t:0,ang);
  b.box(x+xx,y+.075,z+zz,alongZ?.18:3,.025,alongZ?3:.18,palette.mark,ang);
 }
 if(bridge&&len>10)for(let s of [-1,1]){
  let [xx,zz]=MC.rot(alongZ?s*(w/2-.2):0,alongZ?0:s*(d/2-.2),ang);
  b.box(x+xx,y+.42,z+zz,alongZ?.28:w,.7,alongZ?d:.28,palette.curb,ang);
 }
}
function airportMesh(b){
 // Apron and taxiways are added once in the airport's home chunk.
 b.box(960,9.12,58,570,.14,220,C('#696e6c'));
 b.box(960,9.19,152,850,.12,19,C('#545957'));
 b.box(960,9.19,-270,850,.12,18,C('#545957'));
 for(let x=720;x<1210;x+=25)b.box(x,9.22,52,.35,.03,155,palette.mark);
 for(let i=0;i<12;i++){b.box(725+i*42,9.24,105,28,.03,.5,palette.mark)}
}
function runwayMesh(b,x,z){
 b.box(x,9.2,z,900,.18,42,C('#42494c'));
 for(let xx=x-420;xx<x+425;xx+=28)b.box(xx,9.31,z,13,.025,.8,C('#e1e2d8'));
 for(let s of [-1,1]){
  b.box(x,9.31,z+s*19,885,.025,.6,C('#d7d8ce'));
  for(let xx of [x-425,x+425])for(let k=0;k<4;k++)b.box(xx,9.32,z+s*(3+k*3.5),12,.03,1.4,C('#e3e4dc'));
  for(let xx=x-440;xx<x+445;xx+=30)b.box(xx,9.36,z+s*21.5,.65,.18,.65,C('#e1bb68'),0,2);
 }
}
function chunkKey(x,z){return Math.floor(x/240)+','+Math.floor(z/240)}
function buildChunk(cx,cz,quality,shadow,far=false){
 let b=new MC.Batch(),x0=cx*240,z0=cz*240,step=20;
 for(let x=x0;x<x0+240;x+=step)for(let z=z0;z<z0+240;z+=step){
  let a=[x,height(x,z),z],q=[x+step,height(x+step,z),z],r=[x+step,height(x+step,z+step),z+step],s=[x,height(x,z+step),z+step];
  let col=terrainColor(x+10,z+10,(a[1]+r[1])/2);
  b.tri(a,s,q,col);b.tri(q,s,r,col);
 }
 for(let r of WORLD.roads)if(chunkKey(r.x,r.z)===cx+','+cz)roadMesh(b,r);
 for(let o of WORLD.props){
  if(chunkKey(o.x,o.z)!==cx+','+cz)continue;
  if(o.type==='block'){
   b.box(o.x,9.16,o.z,100,.22,100,palette.curb);
   if(quality!=='Low'){
    for(let s of [-1,1]){tree(b,o.x+s*44,9.3,o.z+35,2.1,0);lamp(b,o.x+s*45,9.3,o.z-30,-s)}
    // Traffic signals at block corners.
    b.cone(o.x+48,9.3,o.z+48,.15,.12,5,C('#515c61'),6);
    b.box(o.x+48,14,o.z+48,.65,1.7,.55,C('#303b40'));
    b.box(o.x+48,14.5,o.z+48.3,.32,.32,.08,C('#c15442'),0,2);
    b.box(o.x+48,13.5,o.z+48.3,.32,.32,.08,C('#5a9b66'),0,2);
   }
  }
  if(o.type==='airport')airportMesh(b);
  if(o.type==='runway')runwayMesh(b,o.x,o.z);
  if(o.type==='park'){
   b.box(o.x,9.32,o.z,84,.12,84,C('#61874e'));
   b.box(o.x,9.40,o.z,3,.04,84,C('#b7ad91'));
   b.box(o.x,9.42,o.z,84,.04,3,C('#b7ad91'));
   for(let i=0;i<8;i++){let a=i*Math.PI/4;tree(b,o.x+Math.cos(a)*29,9.4,o.z+Math.sin(a)*29,2.4,i%2)}
  }
  if(o.type==='sign'){
   b.cone(o.x-2,9,o.z,.12,.12,4,C('#69767a'),6);b.cone(o.x+2,9,o.z,.12,.12,4,C('#69767a'),6);
   b.box(o.x,13.1,o.z,6,1.65,.26,C('#285971'));
  }
 }
 for(let o of WORLD.buildings)if(chunkKey(o.x,o.z)===cx+','+cz)buildingMesh(b,o,quality,shadow,far);
 let rng=MC.rng((Math.imul(cx+103,73856093)^Math.imul(cz+211,19349663))>>>0);
 let count=far?18:quality==='Low'?18:quality==='High'?65:38;
 for(let i=0;i<count;i++){
  let x=x0+rng()*240,z=z0+rng()*240,y=height(x,z);
  if(cityArea(x,z)||airportArea(x,z)||y<3||WORLD.roads.some(r=>Math.abs(x-r.x)<r.w/2+7&&Math.abs(z-r.z)<r.d/2+7)||WORLD.buildings.some(o=>Math.abs(x-o.x)<o.w/2+8&&Math.abs(z-o.z)<o.d/2+8))continue;
  if(y>165||rng()<.13){b.ell(x,y+1,z,2+rng()*5,1+rng()*3,2+rng()*4,palette.rock,0,0,6,3)}
  else if(far)b.cone(x,y-.2,z,3.5,0,8,C('#49734a'),6);
  else if(z>1370)palm(b,x,y-.2,z,2.5+rng()*1.5);
  else if(rng()<.78)tree(b,x,y-.2,z,2.5+rng()*3.4,rng()<.5?1:0);
  else if(quality!=='Low')for(let k=0;k<4;k++)b.cone(x+(rng()-.5)*2,y,z+(rng()-.5)*2,.22,0,.5,C(k%2?'#bca861':'#ac7685'),4);
 }
 if(!far&&quality!=='Low'&&noise(cx*.7+3,cz*.7+8)>.48){
  let tx=x0+65+rng()*110,tz=z0+65+rng()*110;
  for(let i=0;i<14;i++){
   let x=tx+(rng()-.5)*60,z=tz+(rng()-.5)*60,y=height(x,z);
   if(cityArea(x,z)||airportArea(x,z)||y<4||y>150||WORLD.roads.some(r=>Math.abs(x-r.x)<r.w/2+12&&Math.abs(z-r.z)<r.d/2+12)||WORLD.buildings.some(o=>Math.abs(x-o.x)<o.w/2+12&&Math.abs(z-o.z)<o.d/2+12))continue;
   tree(b,x,y-.35,z,2.5+rng()*2.5,1);
  }
 }
 return b;
}
function getChunk(renderer,cx,cz,quality,shadow,far=false){
 let key=cx+','+cz+(far?',far':',near');
 if(!WORLD.chunks.has(key)){let mesh=renderer.upload(buildChunk(cx,cz,quality,shadow,far));WORLD.chunks.set(key,{mesh,used:0})}
 return WORLD.chunks.get(key);
}
function clearChunks(renderer){for(let c of WORLD.chunks.values())renderer.dispose(c.mesh);WORLD.chunks.clear()}
function blocked(x,z,r=1,y=9){
 if(Math.abs(x)>WORLD.size-5||Math.abs(z)>WORLD.size-5)return true;
 for(let o of WORLD.buildings)if(y<o.base+o.h&&y+2>o.base&&Math.abs(x-o.x)<o.w/2+r&&Math.abs(z-o.z)<o.d/2+r)return true;
 return false;
}
