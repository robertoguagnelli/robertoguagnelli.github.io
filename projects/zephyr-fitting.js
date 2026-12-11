
async function loadFitting(){const c=document.querySelector('#view'),status=document.querySelector('#status'),g=c.getContext('webgl2',{antialias:true});if(!g)throw Error('WebGL 2 is required.');
const prog=g.createProgram();function shader(type,src){const s=g.createShader(type);g.shaderSource(s,src);g.compileShader(s);if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s));g.attachShader(prog,s)}
shader(g.VERTEX_SHADER,`#version 300 es
layout(location=0) in vec3 pos;uniform vec4 ang;uniform vec2 scale;uniform float roll;out vec3 q;void main(){vec3 a=pos/64.-vec3(-108.5767,-19.40685,-50.);a.xz=mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*a.xz;float x=ang.x*a.x+ang.y*a.z,z=-ang.y*a.x+ang.x*a.z;q=vec3(x,ang.z*a.y-ang.w*z,ang.w*a.y+ang.z*z);gl_Position=vec4(q.xy*scale,-q.z/500.,1.);}`);
shader(g.FRAGMENT_SHADER,`#version 300 es
precision highp float;in vec3 q;out vec4 color;void main(){vec3 n=normalize(cross(dFdx(q),dFdy(q)));float l=.30+.36*max(0.,dot(n,normalize(vec3(-.4,.65,.8))))+.12*abs(n.y);color=vec4(vec3(l*1.10,l*1.18,l*1.23),1.);}`);g.linkProgram(prog);g.useProgram(prog);g.enable(g.DEPTH_TEST);g.clearColor(.083,.145,.196,1);
const res=await fetch('../images/zephyr/fitting.bin');
if(!res.ok)throw Error('Mesh unavailable');
const bytes=await res.arrayBuffer(),data=new DataView(bytes);
let pos=0;
function next(){const size=data.getUint32(pos,true);pos+=4;const block=new Uint8Array(bytes,pos,size);pos+=size;return block}
const base=[next(),next()],steps=[];
while(pos<bytes.byteLength)steps.push([next(),next()]);
async function unpack(s){return new Response(new Blob([s]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()}
async function upload(pair){let [v,i]=await Promise.all(pair.map(unpack));const vao=g.createVertexArray();g.bindVertexArray(vao);for(const [type,buf] of [[g.ARRAY_BUFFER,v],[g.ELEMENT_ARRAY_BUFFER,i]]){g.bindBuffer(type,g.createBuffer());g.bufferData(type,buf,g.STATIC_DRAW)}g.enableVertexAttribArray(0);g.vertexAttribPointer(0,3,g.SHORT,false,0,0);return [vao,i.byteLength/4]}

const exact=await upload(base),models=await Promise.all(steps.map(upload));
const bar=document.querySelector('#bar'),play=document.querySelector('#play'),val=document.querySelector('#val');
let yaw=.20,pitch=-.48,zoom=1,t=6.5,visible=false,running=false,last=0,drag=null,scheduled=false;
const uniform=name=>g.getUniformLocation(prog,name),ang=uniform('ang'),scale=uniform('scale'),rot=uniform('roll');
function request(){if(!scheduled){scheduled=true;requestAnimationFrame(frame)}}
function pause(){running=false;play.textContent='Play';last=0}
bar.oninput=()=>{pause();t=+bar.value*.065;request()};
play.onclick=()=>{if(running){pause();return}if(t===6.5)t=0;running=true;play.textContent='Pause';request()};
document.querySelector('#reset').onclick=()=>{t=6.5;yaw=.20;pitch=-.48;zoom=1;pause();request()};
c.onpointerdown=e=>{pause();drag=[e.clientX,e.clientY];c.setPointerCapture(e.pointerId)};
c.onpointermove=e=>{if(!drag)return;yaw+=(e.clientX-drag[0])*.009;pitch=Math.max(-1.55,Math.min(1.55,pitch+(e.clientY-drag[1])*.009));drag=[e.clientX,e.clientY];request()};
c.onlostpointercapture=()=>drag=null;
c.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();pause();yaw+=(e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0)*.12;pitch=Math.max(-1.55,Math.min(1.55,pitch+(e.key==='ArrowDown'?.12:e.key==='ArrowUp'?-.12:0)));request()};
function setZoom(value){zoom=Math.max(.6,Math.min(3,value));request()}
document.querySelector('#fitzoomin')?.addEventListener('click',()=>setZoom(zoom*1.2));
document.querySelector('#fitzoomout')?.addEventListener('click',()=>setZoom(zoom/1.2));
c.addEventListener('wheel',e=>{if(!e.ctrlKey)return;e.preventDefault();setZoom(zoom*Math.exp(-.001*e.deltaY))},{passive:false});
function frame(now){
 scheduled=false;
 if(last&&running&&visible)t=(t+Math.min(.1,(now-last)/1000))%12.5;
 last=running&&visible?now:0;

 const k=Math.min(50,Math.round(t/6.5*50)),roll=Math.max(0,(t-6.5)/6)*2*Math.PI;
 bar.value=k*2;val.value=k*2+' %';status.textContent=k===0?'Initial volume':k===50?'Final geometry':'Material removal';
 const r=Math.min(2,devicePixelRatio),w=Math.round(c.clientWidth*r),h=Math.round(c.clientHeight*r);
 if(c.width!==w||c.height!==h){c.width=w;c.height=h}
 g.viewport(0,0,w,h);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
 const s=Math.min(w/495,h/Math.max(220,480*Math.abs(Math.sin(yaw-roll)*Math.sin(pitch))))*zoom;
 g.uniform2f(scale,2*s/w,2*s/h);g.uniform4f(ang,Math.cos(yaw),Math.sin(yaw),Math.cos(pitch),Math.sin(pitch));g.uniform1f(rot,roll);
 for(const m of k===50?[exact]:[exact,models[k]]){g.bindVertexArray(m[0]);g.drawElements(g.TRIANGLES,m[1],g.UNSIGNED_INT,0)}
 if(running&&visible)request()
}
if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
 t=0;running=true;play.textContent='Pause';
}
new IntersectionObserver(([entry])=>{
 visible=entry.isIntersecting;
 last=0;
 if(visible)request();
}).observe(c);
new ResizeObserver(request).observe(c);request()
}
const fittingObserver=new IntersectionObserver(([entry],observer)=>{
 if(!entry.isIntersecting)return;
 observer.disconnect();
 loadFitting().catch(()=>{document.querySelector('#fitting .viewer').hidden=true;document.querySelector('#fitFallback').hidden=false});
},{rootMargin:'450px'});
fittingObserver.observe(document.querySelector('#fitting'));
