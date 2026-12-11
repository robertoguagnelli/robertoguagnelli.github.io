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
    if(!mobile.matches || root.classList.contains('anchor-scroll-in-progress'))return;
    if(y<65){compact(false);travel=0;return;}
    if(Math.abs(delta)<1)return;
    const next=delta>0?1:-1;
    if(next!==direction){travel=0;direction=next;}
    travel+=Math.abs(delta);
    if(next===1 && travel>=24 && y>120 && !header.querySelector(':focus-visible'))compact(true);
    if(next===-1 && travel>=14)compact(false);
  };
  window.addEventListener('scroll',()=>{if(!queued){queued=true;requestAnimationFrame(update);}},{passive:true});
  header.addEventListener('focusin',event=>{if(mobile.matches && event.target===logo)compact(false);});
  if(mobile.addEventListener)mobile.addEventListener('change',reset);else mobile.addListener(reset);
  if(typeof ResizeObserver==='function')new ResizeObserver(measure).observe(header);
  window.addEventListener('resize',measure,{passive:true});
  reset();
})();

/* Shared scrollspy: original desktop index and one mobile-only strip. */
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
  const strip=document.createElement('nav');
  strip.className='mobile-project-index';
  strip.setAttribute('aria-label','Mobile project sections');
  items.forEach(item=>{
    const link=document.createElement('a');
    link.href=item.link.getAttribute('href');
    link.textContent=item.link.textContent.trim();
    item.mobileLink=link;
    strip.appendChild(link);
  });
  header.appendChild(strip);
  const reveal=item=>{
    if(!item || desktop.matches || !strip.clientWidth)return;
    const rect=item.mobileLink.getBoundingClientRect(),bounds=strip.getBoundingClientRect();
    // Scroll only the horizontal index, never the page.
    if(rect.left<bounds.left+10)strip.scrollLeft+=rect.left-bounds.left-10;
    else if(rect.right>bounds.right-10)strip.scrollLeft+=rect.right-bounds.right+10;
  };
  items.forEach(item=>item.target.classList.add('project-scroll-target'));
  let active=null,queued=false;
  const mark=item=>{
    if(active===item)return;
    if(active){active.link.removeAttribute('aria-current');active.mobileLink.removeAttribute('aria-current');}
    active=item;
    if(active){active.link.setAttribute('aria-current','location');active.mobileLink.setAttribute('aria-current','location');reveal(active);}
  };
  const measure=()=>{
    root.style.setProperty('--project-header-height',header.getBoundingClientRect().height+'px');
    root.style.setProperty('--project-index-height',nav.getBoundingClientRect().height+'px');
  };
  const update=()=>{
    queued=false;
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
  const reset=()=>{root.classList.toggle('project-scrollspy',desktop.matches);measure();schedule();if(!desktop.matches)requestAnimationFrame(()=>reveal(active));};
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

/* Hash navigation aligns the actual heading, not the padded section boundary. */
(() => {
  const root=document.documentElement;
  const header=document.querySelector('body > .site-header');
  const main=document.querySelector('main');
  const index=main&&main.querySelector('nav[aria-label="Project sections"],nav[aria-label="On this page"]');
  if(!header || !main)return;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const GAP=32;
  let sequence=0,initialCancelled=false,activeHash=null;
  const height=el=>el&&el.getClientRects().length?el.getBoundingClientRect().height:0;
  const measure=()=>{
    root.style.setProperty('--anchor-header-height',height(header)+'px');
    root.style.setProperty('--anchor-index-height',height(index)+'px');
  };
  root.classList.add('anchor-navigation');
  measure();
  if(typeof ResizeObserver==='function'){
    const observer=new ResizeObserver(measure);
    observer.observe(header);
    if(index)observer.observe(index);
  }
  window.addEventListener('resize',measure,{passive:true});
  const resolve=hash=>{
    if(!hash || hash==='#')return null;
    try{return document.getElementById(decodeURIComponent(hash.slice(1)));}catch{return null;}
  };
  const heading=target=>{
    if(target===main || target.matches('h1,h2,h3,h4,h5,h6'))return target;
    return target.querySelector('h1,h2,h3,h4,h5,h6')||target;
  };
  const destination=target=>{
    if(target===main)return 0;
    const title=heading(target);
    const indexBefore=index && (index.compareDocumentPosition(target)&Node.DOCUMENT_POSITION_FOLLOWING);
    const offset=height(header)+(indexBefore?height(index):0)+GAP;
    const y=window.scrollY+title.getBoundingClientRect().top-offset;
    return Math.max(0,Math.min(y,root.scrollHeight-window.innerHeight));
  };
  const instant=y=>{
    root.classList.add('anchor-instant');
    window.scrollTo({top:y,left:window.scrollX,behavior:'auto'});
    root.classList.remove('anchor-instant');
  };
  const unlock=()=>{root.classList.remove('anchor-scroll-in-progress');activeHash=null;};
  const cancel=()=>{
    initialCancelled=true;
    sequence++;
    unlock();
  };
  const navigate=(hash,smooth,focus=false)=>{
    const target=resolve(hash);
    if(!target)return;
    const token=++sequence;
    activeHash=hash;
    root.classList.add('anchor-scroll-in-progress');
    if(focus){
      const focusTarget=target===main?main:heading(target);
      if(!focusTarget.matches('a,button,input,select,textarea,[tabindex]'))focusTarget.setAttribute('tabindex','-1');
      focusTarget.focus({preventScroll:true});
    }
    // Recalculate after any in-flight header transition, then correct the final position.
    const start=performance.now();
    let previous=window.scrollY,stable=0;
    const finish=()=>{
      if(token!==sequence)return;
      instant(destination(target));
      requestAnimationFrame(()=>{if(token===sequence){measure();instant(destination(target));unlock();}});
    };
    const y=destination(target);
    if(!smooth || reduced.matches){
      instant(y);
      requestAnimationFrame(finish);
      return;
    }
    window.scrollTo({top:y,left:window.scrollX,behavior:'smooth'});
    const settle=now=>{
      if(token!==sequence)return;
      const current=window.scrollY;
      stable=Math.abs(current-previous)<0.5?stable+1:0;
      previous=current;
      if((now-start>250 && stable>=6) || now-start>1800)finish();
      else requestAnimationFrame(settle);
    };
    requestAnimationFrame(settle);
  };
  document.addEventListener('click',event=>{
    if(event.defaultPrevented || event.button!==0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)return;
    const link=event.target.closest('a[href]');
    if(!link || link.hasAttribute('download') || (link.target && link.target!=='_self'))return;
    const url=new URL(link.href,location.href);
    if(url.origin!==location.origin || url.pathname!==location.pathname || url.search!==location.search || !resolve(url.hash))return;
    event.preventDefault();
    initialCancelled=true;
    if(location.hash!==url.hash)history.pushState(null,'',url.hash);
    navigate(url.hash,true,true);
  });
  window.addEventListener('hashchange',()=>{if(location.hash!==activeHash)navigate(location.hash,false);});
  window.addEventListener('popstate',()=>{if(location.hash && location.hash!==activeHash)navigate(location.hash,false);});
  window.addEventListener('wheel',cancel,{passive:true});
  window.addEventListener('touchstart',cancel,{passive:true});
  window.addEventListener('keydown',event=>{if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(event.key))cancel();});
  const initial=location.hash;
  if(initial){
    const alignInitial=()=>{if(!initialCancelled && location.hash===initial)navigate(initial,false);};
    requestAnimationFrame(alignInitial);
    if(document.readyState!=='complete')window.addEventListener('load',alignInitial,{once:true});
    if(document.fonts)document.fonts.ready.then(alignInitial);
  }
})();
