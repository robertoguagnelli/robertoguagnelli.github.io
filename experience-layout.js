/* Align corresponding summary rows without stretching a closed card when its neighbour opens. */
(() => {
 const overview=document.querySelector('#experience .experience-overview');
 if(!overview)return;
 const cards=[...overview.querySelectorAll(':scope > .experience-card')];
 if(cards.length!==2)return;
 const desktop=matchMedia('(min-width:721px)');
 const groups=['.employer-heading','.experience-lead','.experience-highlight:not(.experience-collaboration)','.experience-collaboration','.career-expanded > summary'].map(selector=>cards.map(card=>card.querySelector(selector)).filter(Boolean));
 let queued=false,lastWidth=-1;
 const sync=()=>{
   queued=false;
   groups.forEach(group=>group.forEach(el=>el.style.removeProperty('min-height')));
   if(!desktop.matches)return;
   const heights=groups.map(group=>Math.ceil(Math.max(0,...group.map(el=>el.getBoundingClientRect().height))));
   groups.forEach((group,i)=>{if(group.length===cards.length)group.forEach(el=>el.style.minHeight=heights[i]+'px');});
 };
 const schedule=()=>{if(!queued){queued=true;requestAnimationFrame(sync);}};
 window.addEventListener('resize',schedule,{passive:true});
 if(desktop.addEventListener)desktop.addEventListener('change',schedule);else desktop.addListener(schedule);
 if(typeof ResizeObserver==='function'){
   const observer=new ResizeObserver(entries=>{
     const width=entries[0].contentRect.width;
     if(Math.abs(width-lastWidth)>0.5){lastWidth=width;schedule();}
   });
   observer.observe(overview);
 }
 if(document.fonts)document.fonts.ready.then(schedule);
 sync();
})();
