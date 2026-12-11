async function initializeViewer() {
  const canvas=document.querySelector('#model3'),container=canvas.closest('.cadbox'),caption=document.querySelector('#cadcaption'),pause=document.querySelector('#cadpause');
  const gl=canvas.getContext('webgl2',{antialias:true});
  if (!gl) throw Error('WebGL');
  const response=await fetch('../images/zephyr/airframe.bin');
  if(!response.ok)throw Error('Mesh unavailable');
  // Two uint32 counts, quantized XYZ positions, normals, material and part IDs, then triangle indices.
  const bytes=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const [count, indexCount] = new Uint32Array(bytes, 0, 2);
  const positions=Float32Array.from(new Int16Array(bytes,8,3*count),v=>v/8000);
  const normals=Float32Array.from(new Int8Array(bytes,8+6*count,3*count),v=>v/100);
  const materials=new Uint8Array(bytes,8+9*count,count),parts=new Uint8Array(bytes,8+10*count,count);
  const indices = new Uint32Array(bytes.slice(8 + 11 * count));
  if (indices.length !== indexCount) throw Error("Incomplete CAD mesh");
  const vs=`#version 300 es
  in vec3 p; in vec3 n; in float materialId; in float partId; uniform float spin; uniform float separation; uniform float gearSpread; uniform float mechSpin; uniform vec3 flight; uniform vec2 ang; uniform vec2 scale; uniform vec2 offset; uniform vec3 target; out vec3 normal; out vec3 pos; out vec3 objNormal; flat out int matId; flat out int part;
  vec3 rot(vec3 v) {
    float a=cos(ang.x),b=sin(ang.x),c=cos(ang.y),d=sin(ang.y);
    float x=v.x*a-v.z*b,z=v.x*b+v.z*a;
    return vec3(x,v.y*c-z*d,v.y*d+z*c);
  }
  void main() {
    vec3 pp=p,nn=n;
    part=int(partId+0.5);
    if(mechSpin!=0.0&&part>=30) {
      float aa=part==31?mechSpin:-mechSpin/30.0;
      float cc=cos(aa),ss=sin(aa);
      mat2 rr=mat2(cc,ss,-ss,cc);
      if(part==31) {
        vec2 o=vec2(-.0445,-.21345);
        pp.xy=rr*(pp.xy-o)+o;
        nn.xy=rr*nn.xy;
      }else{vec2 o=vec2(-.1784,.16175);
        pp.yz=rr*(pp.yz-o)+o;
        nn.yz=rr*nn.yz;
      }}
    if(part>=20&&part<=22) {
      pp.z+=float(part-21)*gearSpread;
    }
    if(part>=2 && part<=5 && spin!=0.0) {
      float cx=part<=3?-.55:.55;
      float cz=(part==2||part==4)?.687:-.413;
      float a=spin*((part==2||part==5)?1.0:-1.0);
      float c=cos(a),s=sin(a);
      vec2 d=pp.xz-vec2(cx,cz);
      pp.xz=vec2(c*d.x-s*d.y,s*d.x+c*d.y)+vec2(cx,cz);
      nn.xz=vec2(c*nn.x-s*nn.z,s*nn.x+c*nn.z);
    }
    if(part==1||part==8||part==10||part>=30)pp.y-=separation; float ca=cos(flight.x),sa=sin(flight.x); pp.xy=mat2(ca,sa,-sa,ca)*pp.xy; nn.xy=mat2(ca,sa,-sa,ca)*nn.xy; vec3 q=rot(pp-target);
    normal=rot(nn);
    pos=p;
    objNormal=nn;
    matId=int(materialId+0.5);
    float k=1.0/(1.0+q.z*0.14);
    gl_Position=vec4(q.xy*scale*k+offset,clamp(q.z*0.35,-0.99,0.99),1.0);
  }`;
  const fs=`#version 300 es
  precision highp float; precision highp int; in vec3 normal; in vec3 pos; in vec3 objNormal; flat in int matId; flat in int part; out vec4 color; uniform int focusScene; uniform float focusStrength; uniform float ghost; uniform int passMode; uniform float gearMaterial; uniform int gearInstalled; uniform int mechanismView;
  float wave(float x) {
    float f=max(fwidth(x),0.0001);
    return sin(x)*exp(-0.32*f*f);
  }
  float twill(vec2 p) {
    p=mat2(0.7071,-0.7071,0.7071,0.7071)*p*1050.0;
    float a=wave(p.x),b=wave(p.y);
    float over=0.5+0.5*wave((p.x+p.y)*0.5);
    return mix(a,b,over)*0.5+0.5;
  }
  float weave(vec3 p,vec3 n) {
    vec3 w=pow(abs(n),vec3(5.0));
    w/=max(dot(w,vec3(1)),0.001);
    return dot(w,vec3(twill(p.yz),twill(p.xz),twill(p.xy)));
  }
  void main() {
    if(focusScene==6 && part==9) discard; vec3 n=normalize(normal);
    if(!gl_FrontFacing)n=-n;
    vec3 on=normalize(objNormal);
    float tex=weave(pos,on);
    float lines=wave(pos.y*1900.0);
    float grain=wave(pos.x*2700.0+wave(pos.z*370.0)*2.0);
    vec3 b=vec3(.13,.15,.17);
    float rough=.45,metal=0.0;
    if(matId==0) {
      b=mix(vec3(.075,.085,.095),vec3(.26,.28,.30),tex);
      rough=.30;
    }
    else if(matId==1) {
      b=mix(vec3(.14,.15,.16),vec3(.32,.34,.36),tex);
      rough=.48;
    }
    else if(matId==2) {
      b=vec3(.78,.78,.74)*(0.90+0.10*tex);
      rough=.48;
    }
    else if(matId==3) {
      b=vec3(.14,.16,.18)*(1.0+.055*lines);
      rough=.72;
    }
    else if(matId==4) {
      b=vec3(.60,.65,.69)*(1.0+.055*grain);
      rough=.25;
      metal=.8;
    }
    else if(matId==5) {
      b=vec3(.12,.135,.15)*(0.94+0.06*tex);
      rough=.32;
    }
    else if(matId==6) {
      b=vec3(.68,.46,.24)*(1.0+.13*wave(pos.z*320.0+wave(pos.x*90.0)));
      rough=.85;
    }
    else if(matId==7) {
      b=vec3(.055,.19,.15)*(1.0+.045*grain);
      rough=.62;
    }
    else if(matId==8) {
      b=vec3(.26,.29,.32)*(1.0+.04*lines);
      rough=.30;
      metal=.6;
    }
    else if(matId==9) {
      b=vec3(.61,.30,.13);
      rough=.34;
      metal=.65;
    }
    else if(matId==10) {
      b=mix(vec3(.09,.10,.11),vec3(.23,.25,.26),tex);
      rough=.28;
    }
    if(part>=20&&part<=22) {
      b=mix(vec3(.21,.24,.27),part==21?vec3(.72,.30,.43):vec3(.72,.69,.61),gearMaterial);
      rough=.58;
    }vec3 v=vec3(0,0,-1);
    vec3 l=normalize(vec3(-.50,.82,-.85));
    vec3 fill=normalize(vec3(.85,.35,-.55));
    vec3 back=normalize(vec3(.3,.65,.9));
    float key=max(dot(n,l),0.0),f=max(dot(n,fill),0.0),r=max(dot(n,back),0.0);
    float rim=pow(1.0-max(dot(n,v),0.0),3.0);
    float spec=pow(max(dot(n,normalize(l+v)),0.0),mix(95.0,8.0,rough));
    vec3 lit=b*(.88+1.08*key+.53*f+.35*r)+spec*mix(vec3(.20),b,metal)*.65+rim*vec3(.045,.075,.095);
    if(part>=20&&part<=22) {
      lit=b*(.74+.83*key+.44*f+.32*r)+spec*.22+rim*vec3(.13,.15,.17);
    }
    if(gearInstalled==1) {
      bool isGear=(matId==2&&part==0);
      if(isGear)lit=mix(lit,vec3(.30,.80,.93)*(.8+.2*key),.85);
      else lit*=.55;
    } // Region-based highlighting, preserving original material detail.
    float ax=abs(pos.x); bool motorMat=(matId==4||matId==5||matId==8||matId==9);
    bool lift=(ax>0.38 && ax<0.79 && (pos.z<-.22||pos.z>.47) && pos.y>-.24 && motorMat);
    bool pusher=(ax<.25 && pos.z<.02 && pos.z>-.28 && motorMat);
    bool wingTail=((matId==0||matId==1||matId==10) && (ax>.12||pos.z<-.45));
    bool shell=(matId==2 && ax<.18 && pos.z>-.10 && pos.z<.45 && pos.y>-.29);
    bool joint=(part==6||part==7); bool clipRegion=(part==8 && pos.z<.17 && pos.y>-.118);
    bool delivery=(part==1||part>=30);
    bool avionics=(part==10);
    bool selected=(focusScene==3&&(lift||pusher))||(focusScene==4&&wingTail)||(focusScene==5&&shell)||(focusScene==6&&(joint||clipRegion))||(focusScene==7&&delivery)||(focusScene==8&&avionics);
    if(focusScene>=3 && focusScene<=8 && focusScene!=9) {
      if(selected) {
        vec3 hi=vec3(.13,.70,.88)*(.72+.28*key)+spec*.15;
        lit=mix(lit,hi,focusStrength*(focusScene==7||focusScene==8?1.0:.78));
      }else{lit*=1.0-.20*focusStrength;
      }}
    if(mechanismView==1) {
      vec3 tone=part==31?vec3(.85,.64,.35):part==30?vec3(.38,.75,.90):vec3(.67,.72,.77);
      lit=tone*(.65+.75*key+.24*f)+spec*.3;
    }bool casing=(part==8);
    bool transparentPart=(focusScene==7 && !delivery) || (focusScene==8 && !avionics) || ((focusScene!=7 && focusScene!=8) && casing); if(passMode==1 && transparentPart) discard; if(passMode==2 && !transparentPart) discard;
    if(passMode==2 && focusScene==7 && avionics && ghost>.97) discard; float alpha=focusScene==7?(casing?.12:(avionics?0.0:.065)):.12; color=vec4(clamp(lit,0.0,1.0),passMode==2?mix(1.0,alpha,ghost):1.0);
  }`;
  function shader(type,src) {
    let s=gl.createShader(type);
    gl.shaderSource(s,src);
    gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    return s}
  let program=gl.createProgram();
  gl.attachShader(program,shader(gl.VERTEX_SHADER,vs));
  gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fs));
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  function attr(name,data) {
    let b=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,b);
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
    let loc=gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc,3,gl.FLOAT,false,0,0)}
  const droneVAO=gl.createVertexArray();
  gl.bindVertexArray(droneVAO);
  attr('p',positions);
  attr('n',normals);
  let mb=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,mb);
  gl.bufferData(gl.ARRAY_BUFFER,materials,gl.STATIC_DRAW);
  let ml=gl.getAttribLocation(program,'materialId');
  gl.enableVertexAttribArray(ml);
  gl.vertexAttribPointer(ml,1,gl.UNSIGNED_BYTE,false,0,0);
  let pb=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,pb);
  gl.bufferData(gl.ARRAY_BUFFER,parts,gl.STATIC_DRAW);
  let pl=gl.getAttribLocation(program,"partId");
  gl.enableVertexAttribArray(pl);
  gl.vertexAttribPointer(pl,1,gl.UNSIGNED_BYTE,false,0,0);
  let ix=indices;
  let ib=gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ix,gl.STATIC_DRAW);
  gl.enable(gl.DEPTH_TEST);
  const loc=name=>gl.getUniformLocation(program,name);
  const u=Object.fromEntries(['ang','scale','target','focusScene','focusStrength','ghost','passMode','separation'].map(k=>[k,loc(k)]));
  let scene=6,yaw,pitch,zoom=1,elapsed=0,paused=matchMedia('(prefers-reduced-motion: reduce)').matches,visible=false,drag=null,tick=0,previous=0;
  function reset() {
    yaw=scene===6?3.3:4.71;
    pitch=scene===6?-.44:0;
    elapsed=0;
    zoom=1;
    request();
  }
  function render(time) {
    tick=0;
    if(!visible)return;
    if(previous&&!paused)elapsed+=Math.min(.12,(time-previous)/1000);
    previous=time;
    const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(devicePixelRatio,1.5);
    if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)) {
      canvas.width=Math.round(w*d);
      canvas.height=Math.round(h*d);
    }
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clearColor(0,0,0,0);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const inside=scene===7;
    const phase=elapsed%7;
    const ease=x=>x*x*(3-2*x);
    const sep=phase<2?.18*(1-ease(phase/2)):phase<4?0:phase<6?.18*ease((phase-4)/2):.18;
    gl.uniform1f(u.separation,inside?0:sep);
    gl.uniform2f(u.ang,yaw,pitch);
    const size=inside?Math.min(w*.85,h*1.18)*3.25:Math.min(w*.78,h*1.33)*1.19;
    gl.uniform2f(u.scale,size*zoom/w,size*zoom/h);
    gl.uniform3fv(u.target,inside?[0,-.23,.12]:[0,-.17,.05]);
    gl.uniform1i(u.focusScene,scene);
    gl.uniform1f(u.focusStrength,1);
    gl.uniform1f(u.ghost,inside?1:0);
    gl.uniform1i(u.passMode,inside?1:0);
    gl.drawElements(gl.TRIANGLES,ix.length,gl.UNSIGNED_INT,0);
    if(inside) {
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      gl.uniform1i(u.passMode,2);
      gl.drawElements(gl.TRIANGLES,ix.length,gl.UNSIGNED_INT,0);
      gl.disable(gl.CULL_FACE);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
    if(!inside&&!paused)request();
  }
  function request() {
    if(visible&&!tick)tick=requestAnimationFrame(render);
  }
  function update() {
    pause.textContent=paused?'Play':'Pause';
    pause.hidden=scene===7;
    for(const b of container.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',Number(b.dataset.view)===scene);
    caption.textContent=scene===6?'The fuselage rises into the wing. Rotate the model to follow the removable joint through the assembly sequence.':'The transparent shell reveals the winch installation. I designed its mount in CAD and contributed to the winch concept.';
  }
  for(const b of container.querySelectorAll('[data-view]'))b.onclick=()=> {
    scene=Number(b.dataset.view);
    reset();
    update();
  };
  pause.onclick=()=> {
    paused=!paused;
    previous=0;
    update();
    request()};
  document.querySelector('#cadreset').onclick=reset;
  function setZoom(value) {
    zoom=Math.max(.6,Math.min(3,value));
    request();
  }
  container.querySelector('#cadzoomin')?.addEventListener('click',()=>setZoom(zoom*1.2));
  container.querySelector('#cadzoomout')?.addEventListener('click',()=>setZoom(zoom/1.2));
  canvas.addEventListener('wheel',e=>{
    if(!e.ctrlKey)return;
    e.preventDefault();
    setZoom(zoom*Math.exp(-.001*e.deltaY));
  },{passive:false});
  canvas.onpointerdown=e=> {
    drag=[e.clientX,e.clientY];
    canvas.setPointerCapture(e.pointerId)};
  canvas.onpointermove=e=> {
    if(!drag)return;
    // The aircraft shader uses the opposite depth sign from the fitting viewer.
    yaw+=(e.clientX-drag[0])*.009;
    pitch=Math.max(-1.55,Math.min(1.55,pitch-(e.clientY-drag[1])*.009));
    drag=[e.clientX,e.clientY];
    request()};
  canvas.onlostpointercapture=()=>drag=null;
  canvas.onkeydown=e=> {
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();
    yaw+=(e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0)*.12;
    pitch=Math.max(-1.55,Math.min(1.55,pitch+(e.key==='ArrowUp'?.12:e.key==='ArrowDown'?-.12:0)));
    request()};
  new ResizeObserver(request).observe(canvas);
  new IntersectionObserver(([entry])=> {
    visible=entry.isIntersecting;
    previous=0;
    request()}).observe(canvas);
  reset();
  update();
}
const viewerObserver = new IntersectionObserver(entries => {
  if (!entries.some(entry => entry.isIntersecting)) return;
  viewerObserver.disconnect();
  initializeViewer().catch(error => {
    console.warn('Using pre-rendered CAD views', error.message);
    showRenderedViews();
  });
}, {rootMargin:'320px'});
viewerObserver.observe(document.querySelector('.cadbox'));

function showRenderedViews() {
  const panel = document.querySelector('.cadbox');
  const caption = panel.querySelector('#cadcaption');
  const video = document.createElement('video');
  video.src = '../images/zephyr/joint-motion.mp4';
  video.poster = '../images/zephyr/joint-open.webp';
  video.setAttribute('aria-label', 'Fuselage moving into the center wing joint');
  video.playsInline = true;
  video.controls = true;
  video.muted = true;
  video.loop = true;

  const cutaway = new Image();
  cutaway.src = '../images/zephyr/winch-cutaway.webp';
  cutaway.alt = 'Winch and drum highlighted in the transparent fuselage';
  const buttons = panel.querySelectorAll('[data-view]');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  panel.querySelector('.cadtools').remove();
  panel.querySelector('canvas').replaceWith(video, cutaway);

  function selectView(button) {
    const inside = button.dataset.view === '7';
    for (const choice of buttons) choice.setAttribute('aria-pressed', choice === button);
    video.hidden = inside;
    cutaway.hidden = !inside;
    caption.textContent = inside
      ? 'The transparent shell reveals the winch installation. I designed its mount in CAD and contributed to the winch concept.'
      : 'The fuselage rises into the wing. The blue fittings show how the removable joint aligns.';
    if (inside) video.pause();
    else if (!reducedMotion) video.play().catch(() => { video.controls = true; });
  }

  for (const button of buttons) button.onclick = () => selectView(button);
  selectView(panel.querySelector('[aria-pressed="true"]'));
}
