(()=>{
  const pauseIcon='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 4h5v16H5zM14 4h5v16h-5z"/></svg>';
  const playIcon='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 4v16l13-8z"/></svg>';
  const initialized=new WeakSet();
  const states=new Map();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const hydrate=video=>{
    if(video.dataset.src){video.src=video.dataset.src;delete video.dataset.src;}
    let changed=false;
    video.querySelectorAll('source[data-src]').forEach(source=>{source.src=source.dataset.src;delete source.dataset.src;changed=true;});
    if(changed)video.load();
  };
  const syncPlayback=video=>{
    const state=states.get(video);
    if(!state)return;
    if(!video.isConnected){video.pause();states.delete(video);nearObserver?.unobserve(video);visibleObserver?.unobserve(video);return;}
    if(!state.visible||document.hidden||video.hidden||!state.wantsPlay){if(!video.paused)video.pause();return;}
    hydrate(video);
    if(video.paused&&!state.pending){
      state.pending=true;
      video.play().catch(()=>{}).finally(()=>{state.pending=false;if(!state.visible||document.hidden||video.hidden||!state.wantsPlay)video.pause();});
    }
  };
  const nearObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting){hydrate(entry.target);nearObserver.unobserve(entry.target);}
  },{rootMargin:'240px'}):null;
  const visibleObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
    for(const entry of entries){const state=states.get(entry.target);if(state){state.visible=entry.isIntersecting;syncPlayback(entry.target);}}
  },{threshold:0}):null;
  document.addEventListener('visibilitychange',()=>states.forEach((_,video)=>syncPlayback(video)));
  const motionChanged=()=>states.forEach((state,video)=>{if(!state.manual)state.wantsPlay=!reduced.matches;syncPlayback(video);});
  if(reduced.addEventListener)reduced.addEventListener('change',motionChanged);else reduced.addListener(motionChanged);
  const formatTime=seconds=>{
    const s=Math.max(0,Math.floor(seconds||0));
    return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
  };
  function setup(video){
    if(initialized.has(video)||!video.parentNode)return;
    initialized.add(video);
    video.removeAttribute('autoplay');
    video.loop=true;
    video.muted=true;
    video.playsInline=true;
    video.controls=false;
    video.removeAttribute('controls');
    video.setAttribute('loop','');
    video.setAttribute('muted','');
    video.setAttribute('playsinline','');
    video.setAttribute('disablepictureinpicture','');
    video.preload='metadata';
    let shell=video.parentElement;
    if(shell.classList.contains('cfd-video-crop')||shell.classList.contains('portfolio-video-shell')){
      shell.classList.add('portfolio-video-shell');
    }else{
      shell=document.createElement('div');
      shell.className='portfolio-video-shell';
      video.parentNode.insertBefore(shell,video);
      shell.appendChild(video);
    }
    const button=document.createElement('button');
    button.type='button';
    button.className='portfolio-video-toggle';
    shell.appendChild(button);
    const progress=document.createElement('div');
    progress.className='portfolio-video-progress';
    progress.hidden=true;
    const seek=document.createElement('input');
    seek.type='range';
    seek.min='0';
    seek.max='1000';
    seek.step='1';
    seek.value='0';
    seek.setAttribute('aria-label','Video playback position');
    progress.appendChild(seek);
    shell.appendChild(progress);
    // Reveal the timeline only near the controls, on touch, or via keyboard.
    let fadeTimer=0;
    let dragging=false;
    const keyboardFocus=()=>seek.matches(':focus-visible');
    const hideProgress=()=>{
      clearTimeout(fadeTimer);
      if(!dragging&&!keyboardFocus())shell.classList.remove('progress-visible');
    };
    const revealProgress=()=>{
      if(progress.hidden)return;
      shell.classList.add('progress-visible');
      clearTimeout(fadeTimer);
      if(!dragging&&!keyboardFocus())fadeTimer=setTimeout(hideProgress,1800);
    };
    shell.addEventListener('pointermove',event=>{
      if(event.pointerType==='touch')return;
      const bounds=shell.getBoundingClientRect();
      if(bounds.bottom-event.clientY<=72&&event.clientY>=bounds.top)revealProgress();
      else if(!dragging)hideProgress();
    });
    shell.addEventListener('pointerleave',event=>{
      if(event.pointerType!=='touch')hideProgress();
    });
    shell.addEventListener('pointerdown',event=>{
      if(event.pointerType==='touch'||event.target===button||button.contains(event.target))revealProgress();
    });
    seek.addEventListener('pointerdown',()=>{
      dragging=true;
      revealProgress();
    });
    const finishSeeking=()=>{
      if(!dragging)return;
      dragging=false;
      revealProgress();
    };
    window.addEventListener('pointerup',finishSeeking,{passive:true});
    window.addEventListener('pointercancel',finishSeeking,{passive:true});
    seek.addEventListener('focus',revealProgress);
    seek.addEventListener('blur',hideProgress);
    seek.addEventListener('keydown',revealProgress);
    const syncButton=()=>{
      const paused=video.paused;
      button.innerHTML=paused?playIcon:pauseIcon;
      button.setAttribute('aria-label',(paused?'Play: ':'Pause: ')+(video.getAttribute('aria-label')||'video'));
      button.title=paused?'Play video':'Pause video';
    };
    const syncProgress=()=>{
      const duration=video.duration;
      const long=Number.isFinite(duration)&&duration>10&&video.getAttribute('aria-label')!=='Vertical lift test';
      progress.hidden=!long;
      if(!long){hideProgress();return;}
      const fraction=Math.max(0,Math.min(1,video.currentTime/duration));
      seek.value=String(Math.round(1000*fraction));
      seek.style.setProperty('--video-progress',100*fraction+'%');
      seek.setAttribute('aria-valuetext',formatTime(video.currentTime)+' of '+formatTime(duration));
    };
    button.addEventListener('click',()=>{
      const state=states.get(video);
      state.manual=true;
      state.wantsPlay=video.paused;
      if(state.wantsPlay){hydrate(video);video.play().catch(syncButton);}
      else video.pause();
    });
    seek.addEventListener('input',()=>{
      if(Number.isFinite(video.duration)&&video.duration>10){
        video.currentTime=video.duration*Number(seek.value)/1000;
        syncProgress();
        revealProgress();
      }
    });
    ['play','pause','ended'].forEach(event=>video.addEventListener(event,syncButton));
    ['loadedmetadata','durationchange','timeupdate','seeking','seeked','ended','emptied'].forEach(event=>video.addEventListener(event,syncProgress));
    states.set(video,{visible:!visibleObserver,wantsPlay:!reduced.matches,manual:false,pending:false});
    if(nearObserver)nearObserver.observe(video);else hydrate(video);
    if(visibleObserver)visibleObserver.observe(video);else syncPlayback(video);
    syncButton();
    syncProgress();
  }
  function scan(root){
    if(root.nodeType!==1&&root.nodeType!==9)return;
    if(root.matches&&root.matches('video'))setup(root);
    root.querySelectorAll('video').forEach(setup);
  }
  scan(document);
  new MutationObserver(records=>{
    for(const record of records){for(const node of record.addedNodes)scan(node);if(record.type==='attributes'&&record.target.matches('video'))syncPlayback(record.target);}
  }).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
})();
