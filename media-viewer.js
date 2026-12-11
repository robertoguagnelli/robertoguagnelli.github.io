/* One accessible full-screen viewer for static evidence. Never intercept CAD or video. */
(() => {
 const main=document.querySelector('main');
 if(!main || typeof HTMLDialogElement==='undefined' || !HTMLDialogElement.prototype.showModal)return;
 const icons={prev:'<path d="m15 18-6-6 6-6"/>',next:'<path d="m9 18 6-6-6-6"/>',minus:'<path d="M5 12h14"/>',plus:'<path d="M12 5v14M5 12h14"/>',fit:'<path d="M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m13-5v3a2 2 0 0 1-2 2h-3"/>',close:'<path d="m18 6-12 12M6 6l12 12"/>'};
 const button=(key,label)=>'<button type="button" data-media-action="'+key+'" aria-label="'+label+'" title="'+label+'"><svg viewBox="0 0 24 24" aria-hidden="true">'+icons[key]+'</svg></button>';
 const dialog=document.createElement('dialog');
 dialog.className='portfolio-media-dialog';
 dialog.setAttribute('aria-label','Full-screen media viewer');
 dialog.innerHTML='<div class="media-toolbar"><div class="media-tools">'+button('prev','Previous image')+'<output class="media-counter" aria-live="polite"></output>'+button('next','Next image')+'</div><div class="media-tools">'+button('minus','Zoom out')+'<output class="media-zoom-level">100%</output>'+button('plus','Zoom in')+button('fit','Fit to screen')+button('close','Close viewer (Escape)')+'</div></div><div class="media-stage" aria-label="Image preview. Pinch or use zoom controls. Swipe to browse."><div class="media-message">Loading…</div></div><p class="media-caption"></p>';
 document.body.append(dialog);
 const stage=dialog.querySelector('.media-stage'),caption=dialog.querySelector('.media-caption'),counter=dialog.querySelector('.media-counter'),level=dialog.querySelector('.media-zoom-level');
 const controls=Object.fromEntries([...dialog.querySelectorAll('button')].map(b=>[b.dataset.mediaAction,b]));
 const mediaPattern=/\.(?:avif|webp|png|jpe?g|gif|svg)(?:[?#].*)?$/i;
 let items=[],index=0,opener=null,node=null,w=0,h=0,fit=1,zoom=1,x=0,y=0,loadId=0,blob=null;
 const selector='figure img, figure svg.fd-chart, button[data-full] img, .ls-cg, .fd-matrix-row';
 const eligible=el=>{
  if(el.closest('.video-launch,[data-video],video,canvas,.viewer,.cadbox'))return false;
  const control=el.closest('a,button');
  if(!control)return true;
  return control.matches('button[data-full]')||(control.tagName==='A'&&mediaPattern.test(control.href));
 };
 const describe=el=>{
  const control=el.closest('a,button');
  const isSvg=el instanceof SVGElement, isDiagram=el.matches('.ls-cg,.fd-matrix-row');
  const url=isSvg||isDiagram?null:control?.dataset.full||(control?.tagName==='A'&&mediaPattern.test(control.href)?control.href:el.src);
  if(!url&&!isSvg&&!isDiagram)return null;
  const title=el.closest('figure')?.querySelector('figcaption')?.textContent.trim()||el.getAttribute('alt')||el.querySelector('title')?.textContent||el.getAttribute('aria-label')||'Engineering diagram';
  return {el,control,url,title,key:url?new URL(url,location.href).href:el,isSvg,isDiagram};
 };
 const register=()=>{
  for(const el of main.querySelectorAll(selector)){
   if(!eligible(el))continue;
   const target=el.closest('a,button')||el;
   if(target.hasAttribute('data-media-enlarge'))continue;
   target.setAttribute('data-media-enlarge','');
   target.setAttribute('aria-haspopup','dialog');
   if(target===el){el.tabIndex=0;el.setAttribute('role','button');el.setAttribute('aria-label','Enlarge: '+(describe(el)?.title||'project media'));}
  }
 };
 register();
 // Carousel replicas retain these attributes when cloned; selection is delegated.
 const visible=el=>!el.closest('[hidden]')&&(!el.closest('details:not([open])')||!!el.closest('summary'));
 const collect=selected=>{
  const result=[],seen=new Set();
  for(const el of main.querySelectorAll(selector)){
   if(!eligible(el)||(!visible(el)&&el!==selected))continue;
   const item=describe(el);
   if(item&&!seen.has(item.key)){seen.add(item.key);result.push(item);}
  }
  return result;
 };
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const layout=()=>{
  if(!node||!w||!h)return;
  fit=Math.min(Math.max(1,stage.clientWidth-24)/w,Math.max(1,stage.clientHeight-24)/h);
  draw();
 };
 const draw=()=>{
  const maxX=Math.max(0,(w*fit*zoom-stage.clientWidth)/2),maxY=Math.max(0,(h*fit*zoom-stage.clientHeight)/2);
  x=clamp(x,-maxX,maxX);y=clamp(y,-maxY,maxY);
  if(node)node.style.transform='translate(-50%,-50%) translate('+x+'px,'+y+'px) scale('+(fit*zoom)+')';
  stage.classList.toggle('is-zoomed',zoom>1.001);
  level.textContent=Math.round(zoom*100)+'%';
  controls.minus.disabled=zoom<=1.001;controls.plus.disabled=zoom>=8;
 };
 const setZoom=(value,cx=stage.clientWidth/2,cy=stage.clientHeight/2)=>{
  const old=zoom;zoom=clamp(value,1,8);
  const dx=cx-stage.clientWidth/2,dy=cy-stage.clientHeight/2;
  x=dx+(x-dx)*zoom/old;y=dy+(y-dy)*zoom/old;
  draw();
 };
 const clear=()=>{if(blob){URL.revokeObjectURL(blob);blob=null;}node=null;w=h=0;stage.replaceChildren();};
 const message=t=>{const p=document.createElement('div');p.className='media-message';p.textContent=t;stage.replaceChildren(p);};
 const svgUrl=source=>{
  const copy=source.cloneNode(true);
  copy.setAttribute('xmlns','http://www.w3.org/2000/svg');
  const box=source.viewBox.baseVal;
  if(box.width&&box.height){copy.setAttribute('width',box.width);copy.setAttribute('height',box.height);}
  const originals=[source,...source.querySelectorAll('*')],clones=[copy,...copy.querySelectorAll('*')];
  originals.forEach((original,i)=>{
   const computed=getComputedStyle(original);
   for(const prop of ['fill','stroke','stroke-width','stroke-dasharray','stroke-linecap','stroke-linejoin','font-family','font-size','font-weight','text-anchor','opacity']){
    const v=computed.getPropertyValue(prop);if(v)clones[i].style.setProperty(prop,v);
   }
  });
  copy.removeAttribute('class');copy.removeAttribute('style');
  blob=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)],{type:'image/svg+xml'}));
  return blob;
 };
 const render=()=>{
  const item=items[index];if(!item)return;
  const id=++loadId;clear();zoom=1;x=y=0;
  counter.textContent=(index+1)+' / '+items.length;
  controls.prev.disabled=index===0;controls.next.disabled=index===items.length-1;
  caption.textContent=item.title;draw();
  if(item.isDiagram){
   const copy=item.el.cloneNode(true);
   copy.querySelectorAll('[id]').forEach(e=>e.removeAttribute('id'));
   copy.removeAttribute('id');copy.removeAttribute('tabindex');copy.removeAttribute('role');copy.removeAttribute('data-media-enlarge');
   copy.classList.add('media-content','media-diagram');
   copy.style.width='640px';copy.style.maxWidth='none';copy.style.height='auto';
   if(item.el.matches('.fd-matrix-row')){copy.style.background='#081a2f';copy.style.padding='24px';}
   stage.append(copy);node=copy;w=copy.offsetWidth;h=copy.offsetHeight;layout();return;
  }
  message('Loading…');
  const img=new Image();img.className='media-content';img.alt=item.title;img.draggable=false;
  img.onload=()=>{if(id!==loadId||!dialog.open)return;node=img;w=img.naturalWidth;h=img.naturalHeight;img.style.width=w+'px';img.style.height=h+'px';stage.replaceChildren(img);layout();};
  img.onerror=()=>{if(id===loadId)message('This image could not be loaded.');};
  img.src=item.isSvg?svgUrl(item.el):item.url;
 };
 const move=step=>{const next=index+step;if(next>=0&&next<items.length){index=next;render();}};
 const open=(selected,target)=>{
  const item=describe(selected);if(!item)return;
  items=collect(selected);index=items.findIndex(i=>i.key===item.key);
  if(index<0){items.push(item);index=items.length-1;}
  opener=target;dialog.showModal();document.documentElement.classList.add('media-viewer-open');render();controls.close.focus({preventScroll:true});
 };
 const trigger=target=>{
  const el=target.closest('[data-media-enlarge]');
  if(!el||!main.contains(el))return null;
  const media=el.matches(selector)?el:el.querySelector('img,svg.fd-chart');
  return media&&eligible(media)?{el,media}:null;
 };
 document.addEventListener('click',event=>{
  if(!(event.target instanceof Element)||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  const t=trigger(event.target);if(!t)return;
  event.preventDefault();event.stopImmediatePropagation();open(t.media,t.el);
 },true);
 document.addEventListener('keydown',event=>{
  if(dialog.open||!['Enter',' '].includes(event.key)||!(event.target instanceof Element))return;
  const t=trigger(event.target);
  if(!t||t.el.matches('a,button'))return;
  event.preventDefault();open(t.media,t.el);
 });
 controls.close.onclick=()=>dialog.close();
 controls.prev.onclick=()=>move(-1);controls.next.onclick=()=>move(1);
 controls.plus.onclick=()=>setZoom(zoom*1.5);controls.minus.onclick=()=>setZoom(zoom/1.5);
 controls.fit.onclick=()=>{zoom=1;x=y=0;draw();};
 dialog.addEventListener('keydown',event=>{
  if(event.key==='Escape')return;
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-','=','0'].includes(event.key)){
   event.preventDefault();
   if(event.key==='+'||event.key==='=')setZoom(zoom*1.5);
   else if(event.key==='-')setZoom(zoom/1.5);
   else if(event.key==='0')controls.fit.click();
   else if(zoom<=1.001){if(event.key==='ArrowLeft')move(-1);if(event.key==='ArrowRight')move(1);}
   else{x+=event.key==='ArrowLeft'?55:event.key==='ArrowRight'?-55:0;y+=event.key==='ArrowUp'?55:event.key==='ArrowDown'?-55:0;draw();}
  }
 });
 const pointers=new Map();let gesture=null,swipe=null;
 const pos=e=>{const r=stage.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};};
 const pair=()=>{const [a,b]=[...pointers.values()];return {distance:Math.hypot(a.x-b.x,a.y-b.y),cx:(a.x+b.x)/2,cy:(a.y+b.y)/2};};
 stage.addEventListener('pointerdown',e=>{
  if(e.button!==0||!node)return;
  const p=pos(e);pointers.set(e.pointerId,p);stage.setPointerCapture(e.pointerId);
  if(pointers.size===1){swipe={x:p.x,y:p.y,at:performance.now(),zoom};gesture=null;}
  if(pointers.size===2){gesture=pair();swipe=null;}
  stage.classList.add('is-dragging');
 });
 stage.addEventListener('pointermove',e=>{
  if(!pointers.has(e.pointerId))return;
  const prev=pointers.get(e.pointerId),p=pos(e);pointers.set(e.pointerId,p);
  if(pointers.size===2){const next=pair();if(gesture&&gesture.distance>0){setZoom(zoom*next.distance/gesture.distance,gesture.cx,gesture.cy);x+=next.cx-gesture.cx;y+=next.cy-gesture.cy;draw();}gesture=next;}
  else if(pointers.size===1&&zoom>1.001){x+=p.x-prev.x;y+=p.y-prev.y;draw();}
 });
 const release=(e,cancel=false)=>{
  if(!pointers.has(e.pointerId))return;
  const p=pos(e);pointers.delete(e.pointerId);gesture=null;
  if(!pointers.size){stage.classList.remove('is-dragging');if(!cancel&&swipe&&swipe.zoom<=1.001&&zoom<=1.001&&performance.now()-swipe.at<900){const dx=p.x-swipe.x,dy=p.y-swipe.y;if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.3)move(dx<0?1:-1);}swipe=null;}
 };
 stage.addEventListener('pointerup',e=>release(e));
 stage.addEventListener('pointercancel',e=>release(e,true));
 stage.addEventListener('lostpointercapture',e=>release(e,true));
 stage.addEventListener('wheel',e=>{e.preventDefault();const p=pos(e);setZoom(zoom*Math.exp(-e.deltaY*.0015),p.x,p.y);},{passive:false});
 stage.addEventListener('dblclick',e=>{const p=pos(e);setZoom(zoom>1.001?1:2.5,p.x,p.y);});
 if(typeof ResizeObserver==='function')new ResizeObserver(()=>{if(dialog.open)layout();}).observe(stage);
 else window.addEventListener('resize',()=>{if(dialog.open)layout();});
 dialog.addEventListener('close',()=>{
  loadId++;clear();pointers.clear();gesture=swipe=null;stage.classList.remove('is-dragging');
  document.documentElement.classList.remove('media-viewer-open');
  if(opener?.isConnected)opener.focus({preventScroll:true});
  opener=null;
 });
})();
