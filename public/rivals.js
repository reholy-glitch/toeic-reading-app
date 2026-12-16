const Rivals = (() => {
  const active=new Set(), images=new Map();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function avatar(qid, defeated=false) {
    const index=((qid-101)*37+(activeTestId==='test2'?100:0))%150;
    const id=index+1+(index>=24?1:0);
    return `<canvas class="rival" data-enemy="${id}" data-question="${qid}" data-down="${+defeated}" width="96" height="96" aria-label="對手 #${id}"></canvas>`;
  }
  const observer=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      if (!isIntersecting || !target.isConnected) {active.delete(target); continue}
      active.add(target);
      const id=target.dataset.enemy;
      if (!images.has(id)){
        const img=new Image();
        img.src='/opponents/'+id+'.png';
        images.set(id,img);
      }
    }
  },{rootMargin:'100px'});
  function register(){
    for (const c of active) if(!c.isConnected) active.delete(c);
    document.querySelectorAll('.rival').forEach(c=>observer.observe(c));
  }
  function react(qid,action){
    const now=performance.now();
    for(const c of document.querySelectorAll('.rival[data-question="'+qid+'"]')){
      if(c.move===action && now-c.since<145)continue;
      c.move=action;c.since=now;
      c.until=now+({Hurt:260,Attack:740,Faint:760,Charge:480,Hop:510}[action]||400);
    }
  }
  function paint(c,now){
    const id=c.dataset.enemy,img=images.get(id);
    if (!img?.naturalWidth) return;
    const down=c.dataset.down==='1';
    const action=now<c.until?c.move:down?'Faint':'Idle';
    const clips=opponentClips[id];
    const [y,w,h,counts]=clips[action];
    const total=counts.reduce((a,b)=>a+b,0);
    const progress=now<c.until?(now-c.since)/(c.until-c.since):down?1:0;
    let tick=action==='Idle'?(now*.06)%total:progress*total;
    let i=0;
    while(i<counts.length-1 && tick>=counts[i])tick-=counts[i++];
    if (reduced.matches) i=0;
    const size=Math.max(clips.Idle[1],clips.Idle[2]);
    const scale=Math.min(74/size,94/w,92/h);
    const ctx=c.getContext('2d');
    ctx.clearRect(0,0,96,96);
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(img,i*w,y,w,h,Math.round((96-w*scale)/2),Math.round(94-h*scale),Math.round(w*scale),Math.round(h*scale));
    const pulse=Math.sin(progress*Math.PI);
    const dx=action==='Attack'?pulse*18:action==='Hurt'?Math.sin(progress*13)*6:0;
    const dy=action==='Idle'?Math.sin(now/235)*2:action==='Faint'?progress*13:action==='Hop'?-pulse*12:-pulse*4;
    c.style.transform=reduced.matches?'none':'translate('+dx+'px,'+dy+'px) rotate('+(down?progress*25:0)+'deg)';
    c.style.opacity=down?1-progress*.66:1;
    c.style.filter=action==='Hurt'?'brightness(1.6) drop-shadow(0 0 5px #ff605c)':action==='Charge'?'drop-shadow(0 0 6px #ffd554)':'';
  }
  setInterval(()=>{
    if(document.hidden)return;
    const now=performance.now();
    for(const c of active)paint(c,now);
  },50);
  return {avatar,register,react};
})();
