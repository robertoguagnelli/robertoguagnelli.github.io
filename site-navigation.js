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
  const original=main.querySelector('nav[aria-label="Project sections"],nav[aria-label="On this page"]');
  const index=document.createElement('nav');
  index.className='mobile-project-index';
  index.setAttribute('aria-label','Mobile project sections');
  if(original){
    original.classList.add('mobile-index-original');
    original.querySelectorAll('a[href^="#"]').forEach(a=>index.appendChild(a.cloneNode(true)));
  }else{
    // Wing CFD has no original index; use its existing section headings.
    main.querySelectorAll('section').forEach((section,i)=>{
      const heading=section.querySelector('h2');
      if(!heading)return;
      if(!section.id)section.id='study-section-'+i;
      const a=document.createElement('a');
      a.href='#'+section.id;
      a.textContent=(section.querySelector('.eyebrow')||heading).textContent.trim();
      index.appendChild(a);
    });
  }
  if(index.children.length)header.appendChild(index);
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
  index.addEventListener('click',e=>{if(e.target.closest('a')){travel=0;direction=0;}});
  if(mobile.addEventListener)mobile.addEventListener('change',reset);else mobile.addListener(reset);
  if(typeof ResizeObserver==='function')new ResizeObserver(measure).observe(header);
  window.addEventListener('resize',measure,{passive:true});
  reset();
})();
