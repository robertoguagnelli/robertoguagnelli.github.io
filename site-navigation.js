document.querySelectorAll('[data-cv-download]').forEach(function (link) {
  link.addEventListener('click', function (event) {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    window.open(link.href, '_blank', 'noopener,noreferrer');
    var download = document.createElement('a');
    download.href = link.href;
    download.download = 'Roberto_Guagnelli_CV.pdf';
    download.hidden = true;
    document.body.appendChild(download);
    download.click();
    download.remove();
  });
});

/* Mobile project navigation. Desktop and the homepage retain their original layout. */
(() => {
  if(document.body.classList.contains('home-page')) return;
  const header=document.querySelector('body > .site-header');
  const main=document.querySelector('main');
  if(!header || !main) return;
  const root=document.documentElement;
  const mobile=matchMedia('(max-width:720px)');
  const logo=header.querySelector('.logo');
  let lastY=Math.max(0,window.scrollY),travel=0,direction=0,queued=false;
  const measure=()=>root.style.setProperty('--mobile-case-header-height',header.getBoundingClientRect().height+'px');
  const compact=on=>{
    header.classList.toggle('is-compact',on);
    if(logo){if(on)logo.setAttribute('tabindex','-1');else logo.removeAttribute('tabindex');}
    measure();
  };
  const reset=()=>{
    root.classList.toggle('mobile-case-navigation',mobile.matches);
    compact(false);lastY=Math.max(0,window.scrollY);travel=0;direction=0;
  };
  const update=()=>{
    queued=false;
    const y=Math.max(0,window.scrollY),delta=y-lastY;
    lastY=y;
    if(!mobile.matches)return;
    if(y<65){compact(false);travel=0;return;}
    if(Math.abs(delta)<1)return;
    const next=delta>0?1:-1;
    if(next!==direction){travel=0;direction=next;}
    travel+=Math.abs(delta);
    if(next===1 && travel>=24 && y>120 && !header.contains(document.activeElement))compact(true);
    if(next===-1 && travel>=14)compact(false);
  };
  window.addEventListener('scroll',()=>{if(!queued){queued=true;requestAnimationFrame(update);}},{passive:true});
  header.addEventListener('focusin',()=>{if(mobile.matches)compact(false);});
  if(mobile.addEventListener)mobile.addEventListener('change',reset);else mobile.addListener(reset);
  if(typeof ResizeObserver==='function')new ResizeObserver(measure).observe(header);
  window.addEventListener('resize',measure,{passive:true});
  reset();
})();

/* Scrollspy for the original desktop project index. No cloned navigation. */
(() => {
  const header=document.querySelector('body > .site-header');
  const nav=document.querySelector('main nav[aria-label="Project sections"],main nav[aria-label="On this page"]');
  if(!header || !nav) return;
  const root=document.documentElement;
  const desktop=matchMedia('(min-width:721px)');
  const items=[...nav.querySelectorAll('a[href^="#"]')].map(link=>{
    const target=document.getElementById(decodeURIComponent(link.hash.slice(1)));
    return target?{link,target}:null;
  }).filter(Boolean);
  if(!items.length)return;
  items.forEach(item=>item.target.classList.add('project-scroll-target'));
  let active=null,queued=false;
  const mark=item=>{
    if(active===item)return;
    if(active)active.link.removeAttribute('aria-current');
    active=item;
    if(active)active.link.setAttribute('aria-current','location');
  };
  const measure=()=>{
    root.style.setProperty('--project-header-height',header.getBoundingClientRect().height+'px');
    root.style.setProperty('--project-index-height',nav.getBoundingClientRect().height+'px');
  };
  const update=()=>{
    queued=false;
    if(!desktop.matches){mark(null);return;}
    const top=header.getBoundingClientRect().height+nav.getBoundingClientRect().height;
    const line=top+Math.max(12,Math.min(72,(window.innerHeight-top)*0.12));
    let current=null;
    for(const item of items){
      const rect=item.target.getBoundingClientRect();
      if(rect.top<=line && rect.bottom>top)current=item;
      if(rect.top>line)break;
    }
    if(!current){
      // In a gap between sections, prefer the next visible section.
      current=items.find(item=>{const r=item.target.getBoundingClientRect();return r.bottom>top && r.top<window.innerHeight;})||null;
    }
    if(window.scrollY+window.innerHeight>=document.documentElement.scrollHeight-3){
      current=items[items.length-1];
    }
    mark(current);
  };
  const schedule=()=>{if(!queued){queued=true;requestAnimationFrame(update);}};
  const reset=()=>{root.classList.toggle('project-scrollspy',desktop.matches);measure();schedule();};
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',reset,{passive:true});
  window.addEventListener('hashchange',schedule);
  window.addEventListener('load',schedule,{once:true});
  if(desktop.addEventListener)desktop.addEventListener('change',reset);else desktop.addListener(reset);
  if(typeof ResizeObserver==='function'){
    const observer=new ResizeObserver(()=>{measure();schedule();});
    observer.observe(header);observer.observe(nav);
    items.forEach(item=>observer.observe(item.target));
  }
  if(document.fonts)document.fonts.ready.then(reset);
  reset();
})();
