(() => {
  const header=document.querySelector('body > .site-header');
  const nav=document.querySelector('nav[aria-label="Project sections"]');
  if(!header || !nav) return;
  const root=document.documentElement;
  const update=()=>{
    root.style.setProperty('--aircraft-header-height',header.getBoundingClientRect().height+'px');
    root.style.setProperty('--aircraft-nav-height',nav.getBoundingClientRect().height+'px');
  };
  update();
  if(typeof ResizeObserver==='function'){
    const observer=new ResizeObserver(update);
    observer.observe(header);observer.observe(nav);
  }
  window.addEventListener('resize',update,{passive:true});
  if(document.fonts)document.fonts.ready.then(update);
})();