'use strict';
(()=>{
 const canvas=document.getElementById('core'),stage=document.getElementById('core-stage');
 const loading=document.getElementById('core-loading'),caption=document.getElementById('core-caption');
 const angleButton=document.getElementById('still-angle'),poster=document.getElementById('core-poster');
 const controls=document.getElementById('core-controls'),motion=document.getElementById('motion'),reset=document.getElementById('reset');
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
 const startX=.60,startY=-.32,startZ=-.22;
 let alive=true,paused=false,visible=true,gl=null,raf=0,program=null,renderMeshes=[],x=startX,y=startY,z=startZ,last=0,held=null,needFrame=true,observer=null;
 let stillIndex=0; const stillImages=['./assets/continuum.webp','./assets/continuum-1.webp','./assets/continuum-2.webp'];
 function still(reason){alive=false;cancelAnimationFrame(raf);canvas.hidden=true;stage.classList.remove('ready');loading.hidden=true;controls.hidden=true;angleButton.hidden=false;caption.textContent=reason;observer?.disconnect();}
 angleButton.addEventListener('click',()=>{stillIndex=(stillIndex+1)%stillImages.length;poster.src=stillImages[stillIndex];caption.textContent='Rendered view '+(stillIndex+1)+' of '+stillImages.length;});
 if(reduced.matches){still('Still view · reduced motion');return}
 try{gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:true,premultipliedAlpha:false,preserveDrawingBuffer:false,powerPreference:'low-power'})}
 catch{still('Rendered 3D view');return}
 if(!gl){still('Rendered 3D view');return}
 const vertex=`
 attribute vec3 aPos;
 attribute vec3 aNormal;
 uniform vec3 uRot;
 uniform float uAspect;
 varying vec3 vNormal;
 varying vec3 vPosition;
 vec3 rotate(vec3 p){
   float cx=cos(uRot.x),sx=sin(uRot.x),cy=cos(uRot.y),sy=sin(uRot.y),cz=cos(uRot.z),sz=sin(uRot.z);
   p=vec3(cz*p.x-sz*p.y,sz*p.x+cz*p.y,p.z);
   p=vec3(p.x,cx*p.y-sx*p.z,sx*p.y+cx*p.z);
   return vec3(cy*p.x+sy*p.z,p.y,-sy*p.x+cy*p.z);
 }
 void main(){
   vec3 p=rotate(aPos);
   vNormal=rotate(aNormal); vPosition=p;
   float k=1.0/(1.0-p.z*.045);
   float scale=.52;
   gl_Position=vec4(p.x*k*scale/max(1.0,uAspect),p.y*k*scale*min(1.0,uAspect),-p.z*.22,1.0);
 }`;
 const fragment=`
 precision mediump float;
 varying vec3 vNormal;
 varying vec3 vPosition;
 uniform vec3 uBase;
 uniform float uCobalt;
 float band(vec3 r,vec3 dir,float sharp){return pow(max(dot(r,normalize(dir)),0.0),sharp);}
 void main(){
   vec3 n=normalize(vNormal);
   vec3 v=normalize(vec3(0.0,0.0,7.0)-vPosition);
   vec3 r=reflect(-v,n);
   float a=band(r,vec3(-.55,.72,1.0),6.0);
   float b=band(r,vec3(.82,.30,-.50),14.0);
   float c=band(r,vec3(-.8,-.20,-.40),5.0);
   float d=band(r,vec3(.1,-1.0,.4),13.0);
   float stripe=smoothstep(.73,.82,dot(r,normalize(vec3(-.35,.92,.58))))*(1.0-smoothstep(.88,.96,dot(r,normalize(vec3(-.35,.92,.58)))));
   vec3 env=vec3(.115,.143,.19)+a*vec3(1.52,1.58,1.72)+b*vec3(.88,1.02,1.36)+c*vec3(.63,.69,.84)+d*vec3(.48,.52,.62)+stripe*vec3(.35,.41,.49);
   float fres=pow(1.0-max(dot(n,v),0.0),3.0);
   float diffuse=max(dot(n,normalize(vec3(-.5,.75,1.0))),0.0);
   vec3 col=env*uBase+fres*vec3(.13,.18,.25)+diffuse*.10*uBase;
   if(uCobalt>0.5) col=env*mix(uBase,vec3(.80,.88,1.0),fres*.75)+a*a*vec3(.46,.50,.61)+diffuse*vec3(.015,.07,.21);
   col=col/(col+vec3(.56));
   col=pow(max(col,vec3(0.0)),vec3(.67));
   gl_FragColor=vec4(col,1.0);
 }`;
 const compile=(type,source)=>{const sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)){gl.deleteShader(sh);throw Error('Shader compilation failed');}return sh};
 const path=t=>[(1.13+.36*Math.cos(3*t))*Math.cos(2*t),(1.13+.36*Math.cos(3*t))*Math.sin(2*t),.48*Math.sin(3*t)];
 const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,k)=>a.map(v=>v*k);
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const norm=a=>mul(a,1/(Math.hypot(...a)||1));
 function knot(){
  const v=[],indices=[],segments=192,sides=28;
  for(let i=0;i<segments;i++){
   const t=i/segments*2*Math.PI,p=path(t),tangent=norm(sub(path(t+.001),path(t-.001))),b=norm(cross(tangent,[0,0,1])),n=norm(cross(b,tangent));
   for(let j=0;j<sides;j++){
    const a=j/sides*2*Math.PI,co=Math.cos(a),si=Math.sin(a);
    v.push(...add(p,add(mul(b,.25*co),mul(n,.32*si))),...norm(add(mul(b,co/.25),mul(n,si/.32))));
   }
  }
  for(let i=0;i<segments;i++)for(let j=0;j<sides;j++){
   const a=i*sides+j,b=((i+1)%segments)*sides+j,c=((i+1)%segments)*sides+(j+1)%sides,d=i*sides+(j+1)%sides;
   indices.push(a,b,c,a,c,d);
  }
  return {v,indices};
 }
 function sphere(){
  const v=[],indices=[],rings=24,segments=48;
  for(let i=0;i<=rings;i++){const theta=Math.PI*i/rings;for(let j=0;j<=segments;j++){
   const phi=2*Math.PI*j/segments,n=[Math.sin(theta)*Math.cos(phi),Math.sin(theta)*Math.sin(phi),Math.cos(theta)];
   v.push(...mul(n,.36),...n);
  }}
  for(let i=0;i<rings;i++)for(let j=0;j<segments;j++){
   const a=i*(segments+1)+j,b=a+segments+1;indices.push(a,b,a+1,b,b+1,a+1);
  }
  return {v,indices};
 }
 function mesh(data,base,cobalt){
  const vertices=gl.createBuffer(),indices=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,vertices);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data.v),gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(data.indices),gl.STATIC_DRAW);
  return {vertices,indices,n:data.indices.length,base,cobalt};
 }
 let loc;
 function resize(){
  if(!alive)return;
  const w=stage.clientWidth,h=stage.clientHeight,dpr=Math.min(window.devicePixelRatio||1,window.innerWidth<=760?1.25:1.5,2);
  const W=Math.max(1,Math.round(w*dpr)),H=Math.max(1,Math.round(h*dpr));
  if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;gl.viewport(0,0,W,H);needFrame=true;}
 }
 function draw(now){
  if(!alive||!visible){raf=0;return}
  const elapsed=last?Math.min((now-last)/1000,.06):0;last=now;
  if(!paused&&!held){y+=elapsed*.20;needFrame=true;}
  if(needFrame){
   resize();gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   gl.useProgram(program);gl.uniform3f(loc.rot,x,y,z);gl.uniform1f(loc.aspect,canvas.width/canvas.height);
   for(const m of renderMeshes){
    gl.bindBuffer(gl.ARRAY_BUFFER,m.vertices);
    gl.vertexAttribPointer(loc.pos,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(loc.normal,3,gl.FLOAT,false,24,12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.indices);
    gl.uniform3fv(loc.base,m.base);gl.uniform1f(loc.cobalt,m.cobalt);
    gl.drawElements(gl.TRIANGLES,m.n,gl.UNSIGNED_SHORT,0);
   }
   needFrame=false;
  }
  if(!stage.classList.contains('ready')){stage.classList.add('ready');loading.hidden=true;caption.textContent='Drag to rotate';controls.hidden=false;angleButton.hidden=true;}
  raf=(!paused||held||needFrame)?requestAnimationFrame(draw):0;
 }
 function request(){if(alive&&visible&&!raf){last=0;raf=requestAnimationFrame(draw)}}
 function invalidate(){needFrame=true;request()}
 try{
  const vs=compile(gl.VERTEX_SHADER,vertex),fs=compile(gl.FRAGMENT_SHADER,fragment);
  program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
  gl.deleteShader(vs);gl.deleteShader(fs);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Shader link failed');
  loc={pos:gl.getAttribLocation(program,'aPos'),normal:gl.getAttribLocation(program,'aNormal'),rot:gl.getUniformLocation(program,'uRot'),aspect:gl.getUniformLocation(program,'uAspect'),base:gl.getUniformLocation(program,'uBase'),cobalt:gl.getUniformLocation(program,'uCobalt')};
  gl.enableVertexAttribArray(loc.pos);gl.enableVertexAttribArray(loc.normal);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
  renderMeshes=[mesh(knot(),new Float32Array([.81,.88,1.0]),0),mesh(sphere(),new Float32Array([.11,.25,.65]),1)];
  if(gl.getError()!==gl.NO_ERROR)throw Error('3D setup failed');
  canvas.hidden=false;resize();request();
 }catch(error){still('Rendered 3D view');return}
 motion.addEventListener('click',()=>{paused=!paused;motion.textContent=paused?'Play':'Pause';motion.setAttribute('aria-pressed',String(paused));motion.setAttribute('aria-label',paused?'Play motion':'Pause motion');invalidate()});
 reset.addEventListener('click',()=>{x=startX;y=startY;z=startZ;invalidate()});
 canvas.addEventListener('pointerdown',e=>{if(e.button!==0&&e.pointerType==='mouse')return;held={id:e.pointerId,px:e.clientX,py:e.clientY};canvas.setPointerCapture(e.pointerId);request()});
 canvas.addEventListener('pointermove',e=>{if(!held||held.id!==e.pointerId)return;const dx=e.clientX-held.px,dy=e.clientY-held.py;held.px=e.clientX;held.py=e.clientY;y+=dx*.009;x=Math.max(-1.55,Math.min(1.55,x+dy*.007));invalidate()});
 function release(e){if(held&&held.id===e.pointerId){held=null;invalidate()}}
 canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);canvas.addEventListener('lostpointercapture',release);
 window.addEventListener('resize',invalidate,{passive:true});
 if('ResizeObserver'in window){const resizeObserver=new ResizeObserver(invalidate);resizeObserver.observe(stage);}
 if('IntersectionObserver'in window){observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible){needFrame=true;request()}else{cancelAnimationFrame(raf);raf=0}},{threshold:.02});observer.observe(stage)}
 document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(raf);raf=0}else invalidate()});
 reduced.addEventListener?.('change',e=>{if(e.matches)still('Still view · reduced motion')});
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();still('Rendered 3D view')});
})();
