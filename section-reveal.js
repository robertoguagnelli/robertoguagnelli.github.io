/* Subtle, one-shot section entrances. Content is never hidden before entering.
   Only opacity and translation are animated; no layout properties or scroll polling. */
(() => {
  const main=document.querySelector('main');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  if(!main || motion.matches || !('IntersectionObserver' in window) || typeof Element.prototype.animate!=='function')return;
  const root=document.documentElement;
  const sections=[...main.querySelectorAll('section')].filter(section=>!section.parentElement.closest('section'));
  if(!sections.length)return;
  const active=new Map();
  const stop=section=>{
    const animation=active.get(section);
    if(animation){active.delete(section);animation.cancel();}
  };
  const stopAll=()=>{for(const section of active.keys())stop(section);};
  let remaining=0;
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(!entry.isIntersecting)continue;
      const section=entry.target;
      observer.unobserve(section);
      remaining--;
      if(motion.matches || root.classList.contains('anchor-scroll-in-progress') ||
         section.contains(document.activeElement) || entry.boundingClientRect.top<0)continue;
      // Web Animations leaves the normal styles and anchor geometry intact after completion.
      const animation=section.animate([
        {opacity:0.88,transform:'translateY(12px)'},
        {opacity:1,transform:'translateY(0px)'}
      ],{duration:350,easing:'cubic-bezier(0.2,0.65,0.3,1)',fill:'none'});
      active.set(section,animation);
      const release=()=>{if(active.get(section)===animation)active.delete(section);};
      animation.onfinish=release;
      animation.oncancel=release;
    }
    if(remaining<=0)observer.disconnect();
  },{threshold:0});
  const viewportHeight=document.documentElement.clientHeight;
  // The first screen and sections already passed stay immediately readable, including deep links.
  for(const section of sections){
    if(section.getBoundingClientRect().top>=viewportHeight){
      remaining++;
      observer.observe(section);
    }
  }
  if(!remaining)return;
  // Do not move a heading while a hash-navigation offset is being calculated.
  document.addEventListener('click',event=>{
    if(event.target instanceof Element && event.target.closest('a[href*="#"]'))stopAll();
  },true);
  window.addEventListener('hashchange',stopAll);
  // Interaction always wins over a decorative entrance.
  const stopOnInteraction=event=>{
    if(!(event.target instanceof Element))return;
    for(const section of active.keys())if(section.contains(event.target))stop(section);
  };
  main.addEventListener('focusin',stopOnInteraction);
  main.addEventListener('pointerdown',stopOnInteraction,{passive:true});
  const change=()=>{if(motion.matches){observer.disconnect();stopAll();}};
  if(motion.addEventListener)motion.addEventListener('change',change);
  else motion.addListener(change);
})();
