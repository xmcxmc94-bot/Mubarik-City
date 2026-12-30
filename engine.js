'use strict';
const MC = {};
MC.clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
MC.mix=(a,b,t)=>a+(b-a)*t;
MC.smooth=(a,b,x)=>{let t=MC.clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
MC.dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
MC.sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
MC.cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
MC.norm=a=>{let l=Math.hypot(...a)||1;return a.map(x=>x/l)};
MC.rot=(x,z,a)=>[x*Math.cos(a)-z*Math.sin(a),x*Math.sin(a)+z*Math.cos(a)];
MC.rgb=h=>{let n=parseInt(h.replace('#',''),16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]};
MC.rng=s=>()=>{s=(Math.imul(1664525,s)+1013904223)>>>0;return s/4294967296};
MC.mul=(a,b)=>{let o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o};
MC.persp=(f,asp,n,far)=>{let s=1/Math.tan(f/2);return new Float32Array([s/asp,0,0,0,0,s,0,0,0,0,(far+n)/(n-far),-1,0,0,2*far*n/(n-far),0])};
MC.camera=(eye,dir)=>{let z=MC.norm(dir.map(v=>-v)),x=MC.norm(MC.cross([0,1,0],z)),y=MC.cross(z,x);
return {right:x,up:y,forward:z.map(v=>-v),view:new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-MC.dot(x,eye),-MC.dot(y,eye),-MC.dot(z,eye),1])}};
MC.project=(p,m,w,h)=>{let v=[...p,1],o=[0,0,0,0];for(let r=0;r<4;r++)for(let c=0;c<4;c++)o[r]+=m[c*4+r]*v[c];if(o[3]<.2)return null;return [(o[0]/o[3]*.5+.5)*w,(-o[1]/o[3]*.5+.5)*h,o[3]]};
// Each vertex stores position, face normal, color, and material.
MC.Batch=class{
 constructor(){this.v=[]}
 tri(a,b,c,col,mat=0,n=null){n=n||MC.norm(MC.cross(MC.sub(b,a),MC.sub(c,a)));for(let p of [a,b,c])this.v.push(...p,...n,...col,mat)}
 quad(a,b,c,d,col,mat=0,n=null){this.tri(a,b,c,col,mat,n);this.tri(a,c,d,col,mat,n)}
 box(x,y,z,w,h,l,col,ang=0,mat=0){
  let pts=[];for(let yy of [-.5,.5])for(let zz of [-.5,.5])for(let xx of [-.5,.5]){let [rx,rz]=MC.rot(xx*w,zz*l,ang);pts.push([x+rx,y+yy*h,z+rz])}
  for(let f of [[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]])this.quad(...f.map(i=>pts[i]),col,mat);
 }
 cone(x,y,z,r0,r1,h,col,n=8,mat=0,phase=0){
  for(let i=0;i<n;i++){let a=phase+i*2*Math.PI/n,b=phase+(i+1)*2*Math.PI/n;
   let p=[x+Math.cos(a)*r0,y,z+Math.sin(a)*r0],q=[x+Math.cos(b)*r0,y,z+Math.sin(b)*r0],r=[x+Math.cos(b)*r1,y+h,z+Math.sin(b)*r1],s=[x+Math.cos(a)*r1,y+h,z+Math.sin(a)*r1];
   this.quad(q,p,s,r,col,mat);if(r1>0)this.tri([x,y+h,z],r,s,col,mat,[0,1,0]);
  }
 }
 ell(x,y,z,rx,ry,rz,col,ang=0,mat=0,n=8,m=5){
  let pt=(a,b)=>{let [xx,zz]=MC.rot(Math.cos(a)*Math.sin(b)*rx,Math.sin(a)*Math.sin(b)*rz,ang);return [x+xx,y+Math.cos(b)*ry,z+zz]};
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){let a=i*2*Math.PI/n,b=j*Math.PI/m,da=2*Math.PI/n,db=Math.PI/m;
   this.quad(pt(a,b),pt(a+da,b),pt(a+da,b+db),pt(a,b+db),col,mat);
  }
 }
};
MC.Renderer=class{
 constructor(canvas){
  this.canvas=canvas;let g=this.g=canvas.getContext('webgl',{antialias:true,alpha:false,powerPreference:'high-performance'});if(!g)throw Error('WebGL unavailable');
  const compile=(type,s)=>{let a=g.createShader(type);g.shaderSource(a,s);g.compileShader(a);if(!g.getShaderParameter(a,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(a));return a};
  const program=(vs,fs)=>{let p=g.createProgram();g.attachShader(p,compile(g.VERTEX_SHADER,vs));g.attachShader(p,compile(g.FRAGMENT_SHADER,fs));g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));return p};
  this.p=program(`
   attribute vec3 aPos,aNormal,aColor;attribute float aMat;
   uniform mat4 uVP;varying vec3 vP,vN,vC;varying float vM;
   void main(){vP=aPos;vN=aNormal;vC=aColor;vM=aMat;gl_Position=uVP*vec4(aPos,1.);}
  `,`
   precision highp float;
   varying vec3 vP,vN,vC;varying float vM;
   uniform vec3 uEye,uSun,uFog;uniform float uDay,uTime,uFar,uTex,uRain;
   float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   void main(){
    vec3 n=normalize(vN),c=vC;
    if(vM>0.5&&vM<1.5){
     float a=sin(vP.x*.72+vP.z*.36+uTime*1.2)*.05+cos(vP.z*1.1-uTime*.8)*.035;
     n=normalize(vec3(a,1.,a*.7));vec3 v=normalize(uEye-vP);
     float fres=pow(1.-max(dot(n,v),0.),3.);
     c=mix(c,vec3(.42,.67,.77),fres*.65);c+=a*.55;
     c+=pow(max(dot(reflect(-uSun,n),v),0.),70.)*uDay*.65;
    }else if(vM<.5&&uTex>.5&&n.y>.85){
     float grain=hash(floor(vP.xz*2.));c*=1.-grain*.065*uTex;
    }
    float diff=max(dot(n,uSun),0.);
    float light=.35+uDay*.25+diff*(.18+uDay*.38);
    if(vM>2.5&&vM<3.5)c=mix(c*light,vec3(1.,.77,.42), (1.-uDay)*.85);
    else if(vM>1.5&&vM<2.5)c*=.8+uDay*.2;
    else c*=light;
    float dist=length(vP-uEye);float fog=1.-exp(-pow(dist/uFar,1.8)*1.7);
    gl_FragColor=vec4(mix(c,uFog,clamp(fog,0.,.98)),1.);
   }
  `);
  this.sky=program(`
   attribute vec2 a;varying vec2 v;void main(){v=a;gl_Position=vec4(a,1.,1.);}
  `,`
   precision highp float;varying vec2 v;
   uniform vec3 uForward,uRight,uUp,uSun,uFog;uniform float uAspect,uTan,uDay,uTime,uCloud,uRain;
   float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
   void main(){vec3 ray=normalize(uForward+uRight*v.x*uAspect*uTan+uUp*v.y*uTan);
    float y=max(ray.y,0.);vec3 zen=mix(vec3(.018,.035,.085),vec3(.16,.43,.68),uDay);
    vec3 col=mix(uFog,zen,pow(y,.55));
    float sun=max(dot(ray,uSun),0.);col+=vec3(1.,.73,.4)*pow(sun,220.)*uDay*.7;
    col+=vec3(1.,.86,.62)*smoothstep(.9990,.9996,sun)*uDay;
    if(ray.y>.05&&uCloud>.5){
     vec2 p=ray.xz/max(ray.y,.08)*1.45+vec2(uTime*.012,0.);
     float n=noise(p)*.58+noise(p*2.1)*.28+noise(p*4.2)*.14;
     float cl=smoothstep(.51-uRain*.14,.77,n)*smoothstep(.05,.22,ray.y)*min(1.,uCloud*.55);
     col=mix(col,mix(vec3(.25,.29,.36),vec3(.88,.90,.91),uDay*(1.-uRain*.5)),cl*.8);
    }gl_FragColor=vec4(col,1.);
   }
  `);
  this.u={};for(let n of ['uVP','uEye','uSun','uFog','uDay','uTime','uFar','uTex','uRain'])this.u[n]=g.getUniformLocation(this.p,n);
  this.a=['aPos','aNormal','aColor','aMat'].map(n=>g.getAttribLocation(this.p,n));
  this.su={};for(let n of ['uForward','uRight','uUp','uSun','uFog','uAspect','uTan','uDay','uTime','uCloud','uRain'])this.su[n]=g.getUniformLocation(this.sky,n);
  this.sb=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,this.sb);g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),g.STATIC_DRAW);
  this.sa=g.getAttribLocation(this.sky,'a');this.db=g.createBuffer();
 }
 upload(batch){let g=this.g,b=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,b);g.bufferData(g.ARRAY_BUFFER,new Float32Array(batch.v),g.STATIC_DRAW);return {b,n:batch.v.length/10}}
 dispose(m){this.g.deleteBuffer(m.b)}
 begin(eye,dir,env,opt,time){
  let g=this.g,c=this.canvas,ratio=Math.min(devicePixelRatio||1,opt.quality==='Low'?1:1.5);
  let maxH=Number(opt.resolution),h=Math.max(1,Math.min(maxH,Math.round(c.clientHeight*ratio))),w=Math.max(1,Math.round(h*c.clientWidth/c.clientHeight));
  if(c.width!==w||c.height!==h){c.width=w;c.height=h}g.viewport(0,0,w,h);
  let cam=MC.camera(eye,dir),tan=Math.tan(opt.fov*Math.PI/360),asp=w/h;
  this.vp=MC.mul(MC.persp(opt.fov*Math.PI/180,asp,.12,Number(opt.distance)*1.5),cam.view);
  g.disable(g.DEPTH_TEST);g.useProgram(this.sky);let u=this.su;
  for(let [k,v] of Object.entries({uForward:cam.forward,uRight:cam.right,uUp:cam.up,uSun:env.sun,uFog:env.fog}))g.uniform3fv(u[k],v);
  for(let [k,v] of Object.entries({uAspect:asp,uTan:tan,uDay:env.day,uTime:time,uCloud:opt.cloud==='Off'?0:opt.cloud==='High'?2:1,uRain:env.rain}))g.uniform1f(u[k],v);
  for(let a of this.a)g.disableVertexAttribArray(a);
  g.bindBuffer(g.ARRAY_BUFFER,this.sb);g.enableVertexAttribArray(this.sa);g.vertexAttribPointer(this.sa,2,g.FLOAT,false,0,0);g.drawArrays(g.TRIANGLES,0,6);g.disableVertexAttribArray(this.sa);
  g.clear(g.DEPTH_BUFFER_BIT);g.enable(g.DEPTH_TEST);g.useProgram(this.p);u=this.u;
  g.uniformMatrix4fv(u.uVP,false,this.vp);g.uniform3fv(u.uEye,eye);g.uniform3fv(u.uSun,env.sun);g.uniform3fv(u.uFog,env.fog);
  for(let [k,v] of Object.entries({uDay:env.day,uTime:time,uFar:Number(opt.distance),uTex:opt.texture==='Low'?0:opt.texture==='High'?2:1,uRain:env.rain}))g.uniform1f(u[k],v);
  this.eye=eye;
 }
 draw(m){if(!m||!m.n)return;let g=this.g;g.bindBuffer(g.ARRAY_BUFFER,m.b);let off=[0,12,24,36],size=[3,3,3,1];this.a.forEach((a,i)=>{g.enableVertexAttribArray(a);g.vertexAttribPointer(a,size[i],g.FLOAT,false,40,off[i])});g.drawArrays(g.TRIANGLES,0,m.n)}
 dynamic(batch){let g=this.g;g.bindBuffer(g.ARRAY_BUFFER,this.db);g.bufferData(g.ARRAY_BUFFER,new Float32Array(batch.v),g.DYNAMIC_DRAW);this.draw({b:this.db,n:batch.v.length/10})}
};
