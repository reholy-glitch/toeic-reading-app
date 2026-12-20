const Runner = (() => {
  function restore(ui={}) {
    state.runner=ui.gameMode!=='pokemon';
    // Before the selector existed, regular typing drafts contained only the stem.
    const legacyStem=!ui.gameMode && !ui.runner && ui.draft;
    state.otherDraft=legacyStem || ui.otherDraft || null;
    state.readPassages=new Set(ui.readPassages || []);
    state.typingMode=ui.typingMode!==false;
    if(state.runner || state.typingMode) state.mode='focus';
    restoreTyping(legacyStem ? null : ui.draft);
  }

  // Extract from a detached copy. Never change the reader or type table cells.
  function passage(q) {
    const p=PASSAGES[q.passageId];
    if(!p || state.readPassages.has(q.passageId)) return '';
    if(!p.docs) return p.body.join(' ').replace(/\{\{\d+\}\}/g,'____');
    const sheet=document.createElement('div');
    return p.docs.map(doc=>{
      sheet.innerHTML=doc.body.map(Reading.block).join('');
      sheet.querySelectorAll('table,.rd-meta,.rd-fields').forEach(el=>el.remove());
      const prose=[...sheet.querySelectorAll('p,li,h4,strong')].map(el=>el.textContent).join(' ');
      return prose.trim() ? [doc.heading,prose].filter(Boolean).join(' ') : '';
    }).join(' ');
  }

  function plan(q) {
    const clean=s=>normalizeTypingText(s).normalize('NFKD').replace(/[^\x20-\x7E\s]/g,'');
    const article=buildTypingPlan(clean(passage(q)));
    return article.chars ? {...article,article:true} : buildTypingPlan(clean(q.stem));
  }

  function toolbar() {
    document.body.classList.toggle('running-mode',state.runner);
    const btn=document.getElementById('run-mode');
    btn.setAttribute('aria-pressed',String(state.runner));
    document.getElementById('pokemon-mode').setAttribute('aria-pressed',String(!state.runner));
    document.getElementById('btn-toggle-mode').hidden=state.runner || state.typingMode;
  }

  function select(runner) {
    if(state.runner===runner) return;
    if(isDrillBlockingQuestion(state.currentId)){
      showCheerToast('🔒','請先答對 AI 類題','Finish the drill first.');
      return;
    }
    const draft=typingDraft();
    const incoming=state.otherDraft;
    state.otherDraft=draft;
    state.runner=runner;
    state.mode='focus';
    document.getElementById('btn-toggle-mode').textContent='清單模式 / List View';
    restoreTyping(incoming);
    updateTypingToolbarUI();
    render();
    saveState();
  }

  const events=['block','slime','star','mushroom'];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let frame,view;
  function paint(){
    if(!view) return;
    const {canvas,stage,boss,motion,track}=view;
    const p=motion.position;
    if(boss) Campaign.castle(canvas,Math.ceil(stage/10),motion.distance);
    else TrailWorld.draw(canvas,stage,p,motion.distance,track.offsetLeft+track.offsetWidth+32);
    // The camera follows the runner. Only the last stretch reveals the encounter.
    const approach=Math.max(0,Math.min(1,(p-.84)/.16));
    const remaining=boss ? (1-approach)*118+'px' : (1-approach)*canvas.clientWidth+'px';
    if(track.style.getPropertyValue('--remaining')!==remaining)
      track.style.setProperty('--remaining',remaining);
  }

  function tick(now){
    if(!view || !view.trail.isConnected || reduced.matches) return;
    const {motion:m,trail,sprite}=view;
    if(m.paused || !view.active) return;
    const dt=Math.min(.05,Math.max(0,(now-m.time)/1000));
    m.time=now;
    // Decay to walking speed between bursts; pauses never stop the scenery.
    const running=now-m.lastKey<520 && m.interval<230;
    const blend=1-Math.exp(-dt*7);
    m.speed+=((running?69:31)-m.speed)*blend;
    m.distance+=dt*m.speed;
    m.phase+=dt*m.speed/19;
    m.position+=(m.target-m.position)*(1-Math.exp(-dt*12));
    const phase=m.phase%1;
    sprite.style.backgroundPositionX=(-64*[0,1,2,1][Math.floor(phase*4)])+'px';
    sprite.style.transform='translateY('+(-Math.abs(Math.sin(phase*2*Math.PI))*m.speed/25).toFixed(2)+'px)';
    trail.classList.toggle('sprinting',m.speed>50);
    paint();
    frame=requestAnimationFrame(tick);
  }

  const observer=new ResizeObserver(paint);
  function start(){
    cancelAnimationFrame(frame);
    if(!view) return;
    const {motion:m,active,trail}=view;
    const animate=active && !m.paused && !reduced.matches;
    trail.classList.toggle('moving',animate);
    trail.classList.toggle('miss',active && m.paused);
    if(!animate){
      trail.classList.remove('sprinting');
      view.sprite.removeAttribute('style');
      if(reduced.matches) m.position=m.target;
    }else{
      m.time=performance.now();
      frame=requestAnimationFrame(tick);
    }
    paint();
  }
  reduced.addEventListener('change',start);

  function mount(){
    observer.disconnect();
    cancelAnimationFrame(frame);
    view=null;
    const canvas=document.querySelector('#trail canvas');
    if(!canvas) return;
    const trail=canvas.parentElement;
    const rt=typingRuntime[state.currentId];
    const active=trail.classList.contains('travelling');
    const progress=Number(trail.style.getPropertyValue('--progress'));
    const motion=rt.motion??={distance:0,speed:31,phase:0,interval:350,lastKey:-Infinity,
      paused:false,position:progress,target:progress};
    if(active) motion.target=progress;
    // Finish the last few pixels after the question card is replaced.
    if(!active && state.typingMode && !motion.arrived && motion.position<1 && !reduced.matches){
      const target=trail.querySelector('.goal,.boss-enemy');
      const span=trail.classList.contains('boss')?118:canvas.clientWidth;
      const gap=Math.min(1,(1-motion.position)/.16)*span;
      target?.animate([{marginLeft:gap+'px'},{marginLeft:'0px'}],{duration:230,easing:'ease-out'});
      motion.arrived=true;
    }
    view={canvas,trail,stage:Number(trail.dataset.stage),track:trail.querySelector('.track'),
      sprite:trail.querySelector('.runner span'),boss:trail.classList.contains('boss'),active,
      motion:active?motion:{...motion,position:1,target:1}};
    observer.observe(canvas);
    start();
  }

  function scene(q,rec){
    const rt=getTypingRuntime(q);
    const hurt=isDrillBlockingQuestion(q.id);
    const revived=rec.phase==='awaiting_retry' && rec.aiDrillPassed;
    const stage=q.id-100;
    const c=Campaign.info(stage);
    const ready=!state.typingMode || rt.unlocked;
    const win=rec.solved || (revived && !c.boss);
    const done=ready || hurt || revived || win;
    const i=(stage-1)%4;
    const progress=done ? 1 : rt.cursor/rt.chars.length;
    const label=hurt?'答對 AI 類題復活':revived?'復活成功':win?
      (c.boss?(c.hp?'命中！ HP −1':'魔王擊破！'):'過關！'):
      ready?(c.boss?'答對發射火球':'答對就'+['撞方塊','踩小怪','摘星星','吃蘑菇'][i]):
      rt.article?'閱讀接力 · 表格免打':c.boss?'打字蓄力 · 答對攻擊':'打完題幹解鎖挑戰';
    const classes=[c.boss?'boss':events[i],hurt?'hurt':'',win?'win':'',revived?'revived':'',
      c.boss&&!c.hp?'defeated':'',state.typingMode?'':'direct',done?'':'travelling'].join(' ');
    const target=rt.article&&!done?'':c.boss
      ? '<div class="boss-enemy">'+BossArt.html(c.n)+'</div><i class="boss-shot"></i><i class="boss-impact"></i>'
      : '<i class="goal">'+['?','','★',''][i]+'</i>';
    return `<section id="trail" class="${classes}" data-stage="${stage}" style="--progress:${progress}">
      <header class="trail-hud">
        <b>${c.boss?'BOSS':'STAGE'} <strong>${String(stage).padStart(2,'0')}</strong></b>
        <span>${label}</span>
        <div><small class="trail-coins">×${Math.min(5,Math.floor(progress*6))}</small><output>${Math.floor(progress*100)}%</output>
          <svg viewBox="0 0 11 10" width="20" height="18" shape-rendering="crispEdges" aria-hidden="true">
            <path fill="${hurt?'#62718a':'#ff5359'}" d="M1 1h1V0h2v1h1v1h1V1h1V0h2v1h1v1h1v3h-1v1H9v1H8v1H7v1H6v1H5V9H4V8H3V7H2V6H1V5H0V2h1Z"/>
            <path fill="#fff" d="M2 2h2v1H3v1H2Z"/>
          </svg>
        </div>
      </header>
      ${Campaign.bar(c)}
      <canvas aria-hidden="true"></canvas>
      <div class="track"><div class="runner"><span aria-hidden="true"></span></div>
      ${target}</div></section>${Campaign.map(c)}`;
  }

  function move(rt,error){
    const trail=document.getElementById('trail');
    if(!trail) return;
    const m=rt.motion;
    if(!m || !view || view.trail!==trail) return;
    const now=performance.now();
    const gap=now-m.lastKey;
    m.interval=gap>600?350:m.interval*.48+gap*.52;
    m.lastKey=now;
    const progress=rt.cursor/rt.chars.length;
    m.target=progress;
    trail.style.setProperty('--progress',progress);
    trail.querySelector('output').textContent=Math.floor(progress*100)+'%';
    const coins=trail.querySelector('.trail-coins');
    const count='×'+Math.min(5,Math.floor(progress*6));
    if(coins.textContent!==count){
      coins.textContent=count;
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
        coins.animate([{transform:'translateY(-3px)',color:'#fff'},{transform:'none'}],230);
    }
    if(m.paused!==error || reduced.matches){
      m.paused=error;
      if(error){m.interval=350;m.speed=31;}
      start();
    }
  }
  return {restore,plan,toolbar,select,scene,move,mount};
})();
