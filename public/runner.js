const Runner = (() => {
  function restore(ui={}) {
    state.runner=ui.gameMode!=='pokemon';
    // Before the selector existed, regular typing drafts contained only the stem.
    const legacyStem=!ui.gameMode && !ui.runner && ui.draft;
    state.otherDraft=legacyStem || ui.otherDraft || null;
    state.readPassages=new Set(ui.readPassages || []);
    if(state.runner) {
      state.mode='focus';
      state.typingMode=true;
    }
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
    document.getElementById('btn-toggle-mode').disabled=state.runner;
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
  function scene(q,rec){
    const rt=getTypingRuntime(q);
    const hurt=isDrillBlockingQuestion(q.id);
    const win=rec.solved || (rec.phase==='awaiting_retry' && rec.aiDrillPassed);
    const done=win || hurt || rt.unlocked;
    const i=(q.id-101)%4;
    const label=hurt?'需要復活 · 答對 AI 類題':win?(rec.solved?'過關！':'復活成功！'):rt.article?'閱讀接力 · 表格免打':rt.unlocked?'選答案 · '+['撞方塊','踩小怪','摘星星','吃蘑菇'][i]:'打完題幹 · 解鎖挑戰';
    return '<section id="trail" class="'+events[i]+(hurt?' hurt':win?' win':'')+'" style="--progress:'+
      (done?1:rt.cursor/rt.chars.length)+'"><header><b>STAGE '+(q.id-100)+'</b><span>'+label+'</span><b>'+(hurt?'♡':'♥')+'</b></header>'+
      '<div class="hills"></div><div class="track"><div class="runner"><span aria-hidden="true"></span></div>'+
      (rt.article&&!done?'<i class="flag">⚑</i>':'<i class="goal">'+['?','','★',''][i]+'</i>')+'</div></section>';
  }

  let timer;
  function move(rt,error){
    const trail=document.getElementById('trail');
    if(!trail) return;
    const now=performance.now();
    trail.style.setProperty('--step',Math.min(280,Math.max(75,now-(rt.lastStep||0)))+'ms');
    rt.lastStep=now;
    trail.style.setProperty('--progress',rt.cursor/rt.chars.length);
    trail.classList.toggle('moving',!error);
    clearTimeout(timer);
    timer=setTimeout(()=>trail.classList.remove('moving'),330);
    const hint=document.querySelector('#typing-hint-'+rt.qid+' span');
    if(hint) hint.textContent=error?'按錯了！請直接重打這個字元。':'依序打字 · 錯字停下 · 空格線自動跳過';
  }
  return {restore,plan,toolbar,select,scene,move};
})();
