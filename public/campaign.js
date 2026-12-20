const Campaign=(()=>{
  const names=['邦邦','害羞幽靈王','庫巴','飛翼邦邦','狂暴幽靈王','庫巴飛船','烈焰邦邦','暗影幽靈王','暗黑庫巴','最終庫巴'];
  const lands=['晴空丘陵','暮光森林','月影湖畔','雲端草原','琥珀山谷','星夜海岸','翡翠群峰','落日城門','幽月要塞','熔岩王城'];
  const palettes=[
    ['#201941','#633c92','#724e96','#3c285e','#f6b1f0','#ba438a'],
    ['#071d3f','#227fa8','#367193','#1f3959','#a0ffff','#16add0'],
    ['#361830','#ba3c3a','#8a4550','#43253d','#ffe877','#ef5117']
  ];
  function info(stage){
    const n=Math.ceil(stage/10), first=101+(n-1)*10, pos=(stage-1)%10;
    const solved=Array.from({length:10},(_,j)=>getRecord(first+j).solved);
    const hp=solved.slice(7).filter(x=>!x).length;
    return {n,pos,first,solved,hp,boss:pos>=7,name:names[n-1],land:lands[n-1]};
  }

  function bar(c){
    const path=c.solved.map((ok,j)=>'<i class="'+(ok?'cleared ':'')+(j===c.pos?'here ':'')+(j>=7?'fort':'')+'" title="Q'+(j+c.first)+'">'+(ok?'✓':j>=7?'◆':'')+'</i>').join('');
    const medals=names.filter((_,i)=>[108,109,110].every(id=>getRecord(id+10*i).solved)).length;
    const stats=c.boss
      ? '<b class="boss-title">'+c.name+'</b><div class="hp-meter" aria-label="魔王剩餘 '+c.hp+' 格血">'+[1,2,3].map(i=>'<i class="'+(c.hp>=i?'alive':'')+'"></i>').join('')+'</div><strong>HP '+c.hp+'/3</strong>'
      : '<b>'+c.land+'</b><div class="trail-dots">'+path+'</div><strong title="已擊敗魔王">♛ '+medals+'/10</strong>';
    return '<div class="chapter-strip"><em>W'+String(c.n).padStart(2,'0')+'</em>'+stats+'</div>';
  }

  // The arena is drawn in half-resolution pixel units. Keep its floor
  // aligned with the same 25px baseline as the outdoor levels.
  function castle(canvas,n,distance){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h) return;
    if(canvas.width!==w) canvas.width=w;
    if(canvas.height!==h) canvas.height=h;
    const g=canvas.getContext('2d'), W=Math.ceil(w/2);
    g.setTransform(2,0,0,2,0,0);
    const [sky,fog,light,rock,spark,fire]=palettes[n===10?2:(n-1)%3];
    const box=(x,y,a,b,color)=>{g.fillStyle=color;g.fillRect(x,y,a,b)};
    const grad=g.createLinearGradient(0,0,0,62);
    grad.addColorStop(0,sky);grad.addColorStop(1,fog);
    box(0,0,W,80,grad);
    for(let i=0;i<54;i++) box((i*83)%W,(i*13)%47,1,1,i%3?spark:light);
    const moon=Math.floor(W*.52);
    for(let y=-11;y<=11;y++){
      const r=Math.round(Math.sqrt(125-y*y));
      box(moon-r,20+y,r*2,1,y<4?'#fff4ce':spark);
    }
    for(let i=-1;i<W/18+19;i++){
      const x=i*18-Math.floor(distance*.075)%306,y=34+(i*7+19)%17;
      box(x,y,14,26,rock);
      for(let j=0;j<3;j++){box(x+j*5,y-3,4,4,rock);box(x+2+j*4,y+4,1,3,spark)}
    }
    box(0,55,W,12,fire);
    for(let j=0;j<W;j+=5) box(j,55+j%7,3+j%5,1,spark);
    for(let x=-18-Math.floor(distance*.24)%64;x<W+48;x+=64){
      for(let j=0;j<8;j++) box(x-4,j*8,12,7,sky);
      for(let j=0;j<4;j++) box(x-25+j*5,j*4,54-j*10,4,sky);
      box(x-6,16,16,3,light);box(x-4,19,2,42,rock);box(x-6,60,16,8,rock);
      box(x-2,32,8,3,light);box(x+1,35,2,4,rock);
      for(let j=0;j<6;j++)box(x-1+j%2,30-j*2,6-Math.floor(j*.8),2,j<2?spark:fire);
    }
    box(0,67.5,W,13,'#111326');box(0,67.5,W,1.5,spark);
    for(let y=69;y<80;y+=6) for(let x=(y===69?0:-8)-Math.floor(distance/2)%16;x<W;x+=16){
      box(x,y,15,5,rock);box(x,y,15,1,light);box(x+1,y+1,1,2,light);
    }
    g.resetTransform();
  }

  function sound(id,correct){
    const c=info(id-100);
    if(!c.boss) return playTypingSound(correct?'unlock':'error');
    if(!state.typingSound) return;
    try{
      audioCtx ||= new AudioContext();
      if(audioCtx.state==='suspended') audioCtx.resume();
      const notes=!correct?[246,165,98]:c.hp?[220,440,110,82]:[330,494,659,784,988,1318];
      notes.forEach((hz,i)=>{
        const t=audioCtx.currentTime+.06+i*(c.hp ? .095 : .125);
        const osc=audioCtx.createOscillator(),gain=audioCtx.createGain();
        osc.type=i%2?'square':'triangle';
        osc.frequency.value=hz;
        gain.gain.setValueAtTime(.046,t);
        gain.gain.exponentialRampToValueAtTime(.0001,t+.32);
        osc.connect(gain);gain.connect(audioCtx.destination);
        osc.start(t);osc.stop(t+.33);
      });
    }catch{}
  }
  function map(current){
    const worlds=names.map((name,i)=>{
      const c=info(i*10+8);
      const qid=c.first+7+Math.max(0,c.solved.slice(7).indexOf(false));
      const rank=c.hp?'HP '+c.hp+'/3':'♛ 已擊破';
      return `<button type="button" data-jump="${qid}" class="${c.hp?'':'conquered'}">
        <span class="portrait">${BossArt.html(i+1)}</span>
        <span><strong>${name}</strong><small>W${i+1} · Q${c.first+7}–${c.first+9}</small></span>
        <b>${rank}</b></button>`;
    });
    return `<details class="boss-map"><summary>魔王圖鑑 · 10 個世界<span>本關　${current.name}　Q${current.first+7}–${current.first+9}</span></summary>
      <p>選擇魔王前往挑戰。每答對一題扣一格血，答對 AI 類題可復活，重試原題才能造成傷害。</p>
      <div>${worlds.join('')}</div></details>`;
  }
  return {info,bar,castle,sound,map};
})();
