const Runner = (() => {
  function restore(ui={}) {
    state.runner=ui.gameMode!=='pokemon';
    // Before the selector existed, regular typing drafts contained only the stem.
    const legacyStem=!ui.gameMode && !ui.runner && ui.draft;
    state.otherDraft=legacyStem || ui.otherDraft || null;
    state.readPassages=new Set(ui.readPassages || []);
    if(state.runner) state.typingMode=true;
    if(state.typingMode) state.mode='focus';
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
    document.getElementById('btn-toggle-mode').hidden=state.typingMode;
    document.getElementById('btn-toggle-typing').hidden=state.runner;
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
    state.typingMode=true;
    state.mode='focus';
    document.getElementById('btn-toggle-mode').textContent='清單模式 / List View';
    restoreTyping(incoming);
    updateTypingToolbarUI();
    render();
    saveState();
  }

  const events=['block','slime','star','mushroom'];
  const observer=new ResizeObserver(()=>paint());
  let frame, timer;
  function paint(){
    const canvas=document.querySelector('#trail canvas');
    if(!canvas || !canvas.clientWidth) return;
    const trail=canvas.parentElement;
    TrailWorld.draw(canvas,Number(trail.dataset.stage),Number(trail.style.getPropertyValue('--progress')));
  }

  function mount(){
    observer.disconnect();
    const canvas=document.querySelector('#trail canvas');
    if(!canvas) return;
    observer.observe(canvas);
    paint();
  }

  function scene(q,rec){
    const rt=getTypingRuntime(q);
    const hurt=isDrillBlockingQuestion(q.id);
    const revived=rec.phase==='awaiting_retry' && rec.aiDrillPassed;
    const win=rec.solved || revived;
    const done=win || hurt || rt.unlocked;
    const stage=q.id-100;
    const i=(stage-1)%4;
    const progress=done ? 1 : rt.cursor/rt.chars.length;
    const label=hurt?'答對 AI 類題復活':revived?'復活成功':win?'過關！':rt.article?'閱讀接力 · 表格免打':rt.unlocked?'答對就'+['撞方塊','踩小怪','摘星星','吃蘑菇'][i]:'打完題幹解鎖挑戰';
    const classes=[events[i],hurt?'hurt':'',win?'win':'',revived?'revived':''].join(' ');
    return `<section id="trail" class="${classes}" data-stage="${stage}" style="--progress:${progress}">
      <header class="trail-hud">
        <b>STAGE <strong>${String(stage).padStart(2,'0')}</strong></b>
        <span>${label}</span>
        <div><small class="trail-coins">×${Math.min(5,Math.floor(progress*6))}</small><output>${Math.floor(progress*100)}%</output>
          <svg viewBox="0 0 11 10" width="20" height="18" shape-rendering="crispEdges" aria-hidden="true">
            <path fill="${hurt?'#62718a':'#ff5359'}" d="M1 1h1V0h2v1h1v1h1V1h1V0h2v1h1v1h1v3h-1v1H9v1H8v1H7v1H6v1H5V9H4V8H3V7H2V6H1V5H0V2h1Z"/>
            <path fill="#fff" d="M2 2h2v1H3v1H2Z"/>
          </svg>
        </div>
      </header>
      <canvas aria-hidden="true"></canvas>
      <div class="track"><div class="runner"><span aria-hidden="true"></span></div>
      ${rt.article&&!done?'<i class="flag">⚑</i>':'<i class="goal">'+['?','','★',''][i]+'</i>'}</div></section>`;
  }

  function move(rt,error){
    const trail=document.getElementById('trail');
    if(!trail) return;
    const now=performance.now();
    trail.style.setProperty('--step',Math.min(280,Math.max(75,now-(rt.lastStep||0)))+'ms');
    rt.lastStep=now;
    const progress=rt.cursor/rt.chars.length;
    trail.style.setProperty('--progress',progress);
    trail.querySelector('output').textContent=Math.floor(progress*100)+'%';
    const coins=trail.querySelector('.trail-coins');
    const count='×'+Math.min(5,Math.floor(progress*6));
    if(coins.textContent!==count){
      coins.textContent=count;
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
        coins.animate([{transform:'translateY(-3px)',color:'#fff'},{transform:'none'}],230);
    }
    trail.classList.toggle('miss',error);
    trail.classList.add('moving');
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(paint);
    clearTimeout(timer);
    timer=setTimeout(()=>trail.classList.remove('moving','miss'),330);
  }
  return {restore,plan,toolbar,select,scene,move,mount};
})();
