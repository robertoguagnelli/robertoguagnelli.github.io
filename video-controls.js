(()=>{
  const pauseIcon='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 4h5v16H5zM14 4h5v16h-5z"/></svg>';
  const playIcon='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 4v16l13-8z"/></svg>';
  const initialized=new WeakSet();
  const formatTime=seconds=>{
    const s=Math.max(0,Math.floor(seconds||0));
    return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
  };
  function setup(video){
    if(initialized.has(video)||!video.parentNode)return;
    initialized.add(video);
    video.loop=true;
    video.muted=true;
    video.playsInline=true;
    video.controls=false;
    video.removeAttribute('controls');
    video.setAttribute('loop','');
    video.setAttribute('muted','');
    video.setAttribute('playsinline','');
    video.setAttribute('disablepictureinpicture','');
    if(video.preload==='none')video.preload='metadata';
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
      button.setAttribute('aria-label',paused?'Play video':'Pause video');
      button.title=paused?'Play video':'Pause video';
    };
    const syncProgress=()=>{
      const duration=video.duration;
      const long=Number.isFinite(duration)&&duration>10;
      progress.hidden=!long;
      if(!long){hideProgress();return;}
      const fraction=Math.max(0,Math.min(1,video.currentTime/duration));
      seek.value=String(Math.round(1000*fraction));
      seek.style.setProperty('--video-progress',100*fraction+'%');
      seek.setAttribute('aria-valuetext',formatTime(video.currentTime)+' of '+formatTime(duration));
    };
    button.addEventListener('click',()=>{
      if(video.paused)video.play().catch(syncButton);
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
    for(const record of records)for(const node of record.addedNodes)scan(node);
  }).observe(document.body,{childList:true,subtree:true});
})();
