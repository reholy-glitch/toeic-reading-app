const Battle = (() => {
  const dictionary = {
    reviewers:'評論者',
    components:'零組件',
    departure:'出發',
    clients:'客戶',
    competition:'競賽',
    election:'選舉',
    resignation:'辭職',
    process:'流程',
    deliveries:'配送',
    volunteers:'志工',
    magazine:'雜誌',
    demand:'需求',
    forecast:'預報',
    payment:'付款',
    comments:'評論',
    museum:'博物館',
    contract:'合約',
    subscription:'訂閱',
    refund:'退款',
    seminar:'研討會',
    publication:'出版物',
    confirm:'確認',
    companies:'公司',
    advertising:'廣告',
    return:'退回',
    obtain:'取得',
    who:'誰',
    done:'完成',
    advertised:'刊登廣告',
    advantage:'優勢',
    paragraph:'段落',
    promote:'推廣',
    recommend:'推薦',
    night:'夜晚',
    intend:'打算',
    costs:'費用',
    shipping:'運送',
    experience:'經驗',
    award:'獎項',
    postings:'公告',
    package:'包裹',
    safety:'安全',
    critics:'評論家',
    recovery:'復原',
    flights:'航班',
    system:'系統',
    library:'圖書館',
    corporations:'企業',
    documents:'文件',
    supply:'供應',
    government:'政府',
    investor:'投資者',
    proposal:'提案',
    permit:'許可證',
    accessories:'配件',
    housing:'住宅',
    receive:'收到',
    important:'重要的',
    inconvenience:'不便',
    coupon:'優惠券',
    responsibilities:'職責',
    entries:'參賽作品',
    notified:'收到通知',
    complete:'完成',
    express:'表達',
    clothes:'衣物',
    book:'書籍',
    advised:'建議',
    discount:'折扣',
    charge:'費用',
    tickets:'票券',
    exhibit:'展覽',
    newspaper:'報紙',
    ticket:'票',
    apply:'申請',
    program:'計畫',
    evaluation:'評估',
    what:'什麼',
    which:'哪一個',
    when:'何時',
    why:'為什麼',
    how:'如何',

    financial:'財務的',district:'地區',building:'建築物',company:'公司',meeting:'會議',
    schedule:'行程表',employees:'員工',employee:'員工',customer:'顧客',customers:'顧客',
    manager:'經理',office:'辦公室',business:'商業',order:'訂單',service:'服務',report:'報告',
    information:'資訊',application:'申請',position:'職位',advertisement:'廣告',notice:'公告',
    article:'文章',letter:'信件',message:'訊息',email:'電子郵件',mentioned:'提到的',
    suggested:'暗示的',indicated:'指出的',likely:'可能的',purpose:'目的',according:'根據（according to）',
    imply:'暗示',suggest:'建議、暗示',probably:'很可能',request:'要求',event:'活動',
    store:'商店',offer:'提供',product:'產品',products:'產品',website:'網站',conference:'會議',
    hotel:'旅館',restaurant:'餐廳',available:'可用的',delivery:'配送',purchase:'購買',
    project:'專案',travel:'旅行',training:'訓練',department:'部門',recently:'最近',
    before:'在……之前',after:'在……之後',during:'在……期間',because:'因為',should:'應該',
    would:'將會',about:'關於',following:'下列的',review:'複習',easy:'容易的',easiest:'最容易的'
  };
  const titles = ['初次勝利','雷電新星','勢不可擋','百怪斬','千怪討伐者','完美打字','勤學者','傳奇訓練師'];
  let stats, timer;
  const level = () => 1 + Math.floor(stats.xp / 100);
  function restore(data = {}) {
    stats = {xp:0, wins:0, best:0, day:0, days:0, flags:0, ...data};
    pikaGlobalCharge = state.pikaInPokeball ? 0 : stats.charge || 0;
  }
  function word(q) {
    const blocked = new Set(Object.values(q.options).join(' ').toLowerCase().match(/[a-z]+/g));
    const pool = [];
    for (const old of QUESTIONS) {
      if (old.id === q.id) continue;
      for (const key of getRecord(old.id).wrongAttempts) {
        const w = old.options[key]?.trim().toLowerCase();
        if (/^[a-z]{2,18}$/.test(w) && !blocked.has(w)) {
          const note = dictionary[w] || old.wrongReasons?.[key]?.zh;
          if (note) pool.push([w,note]);
        }
      }
    }
    if (pool.length) return pool[q.id % pool.length];
    const words = (q.stem.toLowerCase().match(/[a-z]+/g) || [])
      .filter(w => Object.hasOwn(dictionary,w) && !blocked.has(w));
    const w = words.sort((a,b) => Number(["who","what","which","when","why","how"].includes(a))-Number(["who","what","which","when","why","how"].includes(b)) || b.length-a.length)[0] || 'review';
    return [w,dictionary[w]];
  }
  function hp(rt) {
    return rt?.chars.length ? Math.max(1,100-Math.floor(99*(rt.cursor-rt.errors.size)/rt.chars.length)) : 100;
  }
  function card(q,rec) {
    const {zh,en}=Rivals.opponent(q.id);
    const health = rec.solved ? 0 : hp(typingRuntime[q.id]);
    const badges = titles.map((t,i) => (stats.flags & (1<<i) ? '★ ' : '☆ ') + t).join('　');
    return `<div class="word-fight" id="fight-${q.id}">
      <div class="foe">${Rivals.avatar(q.id,rec.solved)}<span>${rec.solved?'✓ ':''}${zh}<small class="block text-slate-200">${en}</small></span></div>
      <div style="flex:1;min-width:78px"><progress max="100" value="${health}"></progress>
      <div>HP <b>${health}</b> · ⚡<span class="energy">${pikaGlobalCharge}</span>%</div></div>
      <details><summary>Lv.${level()} · ${stats.xp} EXP</summary>
      <div>擊敗 ${stats.wins}　最高連擊 ${stats.best}　連續學習 ${stats.days} 天<br>${badges}</div></details></div>`;
  }
  function learn() {
    const d = new Date();
    const today = Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000;
    if (today !== stats.day) {
      stats.days = stats.day === today-1 ? stats.days+1 : 1;
      stats.day = today;
      if (stats.days>=7) stats.flags |= 64;
    }
  }
  function refreshHp(q,rt){
    const el=document.getElementById('fight-'+q.id);
    const label=document.querySelector('#typing-arena-'+q.id+' .challenger small');
    if(label)label.textContent=Rivals.opponent(q.id).zh+' · HP '+hp(rt);
    if(el)el.querySelector('progress').value=el.querySelector('b').textContent=hp(rt);
  }
  function type(q,rt,ok) {
    Rivals.react(q.id,ok ? (rt.combo%8===0?'Combo':'Hurt') : 'Counter');
    learn();
    if (rt.cursor===rt.chars.length && !rt.wrongCount) stats.flags |= 32;
    const el = document.getElementById('fight-'+q.id);
    if (!el) return;
    refreshHp(q,rt);
    document.querySelectorAll('.word-fight .energy').forEach(n=>n.textContent=pikaGlobalCharge);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if(ok){
      const n=document.createElement('i');
      n.textContent='−'+Math.max(1,Math.floor(99/rt.chars.length));
      n.style.cssText='position:absolute;color:#ffcf52;pointer-events:none';
      el.querySelector('.foe').append(n);
      n.animate([{transform:'translateY(0)'},{transform:'translateY(-28px)',opacity:0}],360).finished.then(()=>n.remove());
    }
    el.querySelector('.foe').animate([{transform:'translateX(3px)',color:ok?'#fff':'#ff5067'},{transform:'none'}],130);
  }
  function win(q) {
    learn();
    const [w,note] = word(q);
    const total = Math.min(100,pikaGlobalCharge+20+(state.streak%3===0?30:0));
    const full = total===100;
    pikaGlobalCharge = full ? 0 : total;
    stats.wins++;
    stats.xp += 25;
    stats.best = Math.max(stats.best,state.streak,state.bestStreak || 0);
    const before = stats.flags;
    [true,full,stats.best>=10,stats.wins>=100,stats.wins>=1000,false,false,level()>=50]
      .forEach((earned,i)=>{if(earned) stats.flags |= 1<<i});
    const unlocked = titles.filter((t,i)=>(stats.flags ^ before)&(1<<i));
    const toast = document.getElementById('word-result');
    toast.textContent = (full?'⚡ MAX · ':'') + w.toUpperCase()+' · '+note+'　+25 EXP '+unlocked.join(' ');
    toast.hidden = false;
    if (full && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      toast.animate([{transform:'scale(.8)'},{transform:'scale(1.08)',boxShadow:'0 0 34px gold'},{transform:'none'}],420);
    clearTimeout(timer);
    timer = setTimeout(()=>toast.hidden=true,2000);
    return full;
  }
  return {restore,card,type,win,learn,hp,refreshHp,snapshot:()=>({...stats,charge:pikaGlobalCharge})};
})();
const Buddy = (() => {
  const pet = document.getElementById('pixel-buddy');
  const ctx = pet.getContext('2d',{willReadFrequently:true});
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const sheets = {};
  const clamp = (n,min,max) => Math.max(min,Math.min(n,max));
  let x=80, y=innerHeight/2, goal=null, drag=null, activity=performance.now();
  let action='',until=0,lock=0,manual=0,previous='',start=0,last=0,hits=0;
  let facing=0, lastFrame='', arrived=0, idleAt=0;
  let view;
  pet.style.clipPath='none';
  function measure(){
    const vv=window.visualViewport;
    const l=vv?.offsetLeft||0,t=vv?.offsetTop||0;
    let r=l+(vv?.width||innerWidth), b=t+(vv?.height||innerHeight);
    const panel=document.getElementById('ai-tutor-drawer')?.getBoundingClientRect();
    if(panel?.width){
      if(panel.left>0 && panel.left>l+180)r=Math.min(r,panel.left);
      else if(panel.top>t+145)b=Math.min(b,panel.top);
    }
    const header=document.querySelector('header.sticky');
    const top=header && getComputedStyle(header).position==='sticky' ? header.getBoundingClientRect().bottom : 0;
    const scale=r-l<550 || b-t<350 ? 3 : r-l<950 ? 4 : 5;
    return {l,t:top<b-160?Math.max(top,t):t,r,b,scale,radius:13*scale+4};
  }
  function bound(px,py){
    const {l,t,r,b,radius}=view;
    return {x:clamp(px,l+radius,r-radius),y:clamp(py,t+radius,b-radius)};
  }
  function play(name,ms=650){
    const now=performance.now();
    activity=now;
    action=name;
    until=now+ms;
    if(['Shock','Hurt','Attack','Pose'].includes(name))lock=until;
    previous='';
  }
  function follow(qid,kind,rect){
    const now=performance.now();
    if(drag || (kind==='focus' && now<manual))return;
    rect ||= document.getElementById('fight-'+qid)?.getBoundingClientRect();
    if(!rect)return;
    view=measure();
    const {l,t,r,b,radius}=view;
    const cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;
    const safe=rect.avoid || rect;
    const gap=radius+7;
    // Run in the margin beside a line, or along the top/bottom of a full-width exercise.
    const left=safe.left-l>=2*radius+7,right=r-safe.right>=2*radius+7;
    const track=document.getElementById('typing-text-'+qid);
    const onTrack=track?.previousElementSibling?.classList.contains('buddy-track') && Math.abs(track.getBoundingClientRect().top-safe.top)<1;
    if(onTrack && safe.top>=t+2*radius && safe.top<=b+radius){
      goal=bound(clamp(cx,safe.left+radius,safe.right-radius),safe.top-radius-12);
    }else if(left || right){
      const useLeft=left && (!right || cx<(safe.left+safe.right)/2);
      goal=bound(useLeft?safe.left-gap:safe.right+gap,cy);
    }else{
      const above=safe.top-t>=2*radius+7;
      const below=b-safe.bottom>=2*radius+7;
      const up=above || (!below && cy>(t+b)/2);
      goal=bound(cx,up?safe.top-gap:safe.bottom+gap);
      if(Math.abs(goal.y-cy)<gap) goal=bound(cx<(l+r)/2?r:l,goal.y);
    }
    facing=goal.x<cx-18?1:goal.x>cx+18?7:0;
    if(kind==='focus')return;
    activity=now;
    manual=0;
    if(now<lock)return;
    if(kind==='error')play('Hurt',290);
    else if(kind==='backspace')play('LookUp',300);
    else if(kind==='unlock')play('Pose',710);
    else if(kind==='select')play('Charge',300);
    else if(kind==='hover')play('Nod',330);
    else if(kind==='type' && now>=until){
      play(++hits%4===0?'Hop':'Nod',340);
    }
  }
  pet.onpointerdown=e=>{
    if(drag)return;
    pet.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX-x,y:e.clientY-y};
    goal=null;
    play('Hop',420);
  };
  pet.onpointermove=e=>{
    if(e.pointerId!==drag?.id)return;
    ({x,y}=bound(e.clientX-drag.x,e.clientY-drag.y));
  };
  pet.onlostpointercapture=()=>{
    drag=null;
    manual=performance.now()+7000;
    play('Hop',420);
  };
  pet.onpointerenter=()=>{if(performance.now()>until && !goal)play('LookUp',480)};
  function resize(){
    view=measure();
    if(goal)goal=bound(goal.x,goal.y);
  }
  resize();
  addEventListener('resize',resize);
  window.visualViewport?.addEventListener('resize',resize);
  window.visualViewport?.addEventListener('scroll',resize);
  // Crop only transparent margins. Preserve the XML anchor across changes in frame size.
  let pivotX=0,pivotY=0;
  function draw(name,row,now){
    const s=sheets[name];
    if(!s?.img.naturalWidth)return;
    if(previous!==name){start=now;previous=name}
    let time=((now-start)*(name==='Walk' ? .145 : .06))%s.total,i=0;
    while(i<s.times.length-1 && time>=s.times[i])time-=s.times[i++];
    if(reduced.matches)i=0;
    if((row+1)*s.h>s.img.height)row=0;
    const k=view.scale;
    const key=[name,row,i,k].join('/');
    if(lastFrame!==key){
      lastFrame=key;
      pet.width=s.w;pet.height=s.h;
      ctx.drawImage(s.img,i*s.w,row*s.h,s.w,s.h,0,0,s.w,s.h);
      const image=ctx.getImageData(0,0,s.w,s.h);
      let left=s.w,top=s.h,right=-1,bottom=-1;
      for(let j=3;j<image.data.length;j+=4){
        if(!image.data[j])continue;
        const px=(j>>2)%s.w,py=Math.floor((j>>2)/s.w);
        left=Math.min(left,px);top=Math.min(top,py);
        right=Math.max(right,px);bottom=Math.max(bottom,py);
      }
      if(right<left)return;
      pet.width=right-left+1;pet.height=bottom-top+1;
      ctx.putImageData(image,-left,-top);
      pet.style.width=pet.width*k+'px';pet.style.height=pet.height*k+'px';
      pivotX=(s.w/2-left)*k;
      pivotY=(s.h/2-7-top)*k;
    }
    const bob=reduced.matches?0:Math.sin(now/(name==='Walk'?42:240))*k*.55;
    pet.style.left=Math.round(clamp(x-pivotX,view.l,view.r-pet.width*k))+'px';
    pet.style.top=Math.round(clamp(y-pivotY+bob,view.t,view.b-pet.height*k))+'px';
  }
  function tick(){
    const now=performance.now();
    const elapsed=Math.min(now-last,55);
    last=now;
    pet.hidden=!document.querySelector('.word-fight') || !document.getElementById('login-overlay').classList.contains('hidden') ||
      (state.pikaInPokeball && !(action==='Hurt' && now<until));
    if(pet.hidden || document.hidden)return;
    const ready=pikaGlobalCharge>=100;
    const rest=now-activity>30000 && !ready;
    pet.style.filter=ready?'drop-shadow(0 0 7px gold)':'drop-shadow(0 4px 3px #17113655)';
    if(!goal && !drag && now>manual && !rest){
      view=measure();
      goal=bound(view.l,view.t+(view.b-view.t)*.63);
    }
    let row=facing;
    let name=now<until?action:rest?'Sleep':ready?'Charge':'Idle';
    if(goal && !drag){
      const dx=goal.x-x,dy=goal.y-y,len=Math.hypot(dx,dy);
      pet.style.pointerEvents=len>3?'none':'auto';
      if(len>3 && !reduced.matches){
        const step=Math.min(len,elapsed*Math.max(.75,len/128));
        x+=dx*step/len;y+=dy*step/len;
        if(now>=lock && name!=='Hurt'){
          row=(Math.round(Math.atan2(dx,dy)*4/Math.PI)+8)%8;
          name='Walk';
          arrived=now;
        }
      }else{
        x=goal.x;y=goal.y;
        if(name==='Idle' && now-arrived<310)name='Nod';
      }
    }
    if(name==='Idle' && now>idleAt){
      idleAt=now+4300;
      play(Math.random()<.5?'LookUp':'Hop',400);
    }
    draw(name,row,now);
    // When the exercise is offscreen, keep the companion out of the text.
    const pane=document.querySelector('.reading-pane');
    let covered=false;
    if(pane && !drag){
      const area=pane.getBoundingClientRect(), box=pet.getBoundingClientRect();
      covered=box.left<area.right && box.right>area.left && box.top<area.bottom && box.bottom>area.top;
    }
    pet.style.visibility=covered?'hidden':'';
  }
  fetch('/sprite/0025/AnimData.xml').then(r=>r.text()).then(xml=>{
    const doc=new DOMParser().parseFromString(xml,'application/xml');
    for(const a of doc.querySelectorAll('Anim')){
      const read=k=>a.querySelector(k)?.textContent;
      const name=read('Name');
      if(!['Idle','Walk','LookUp','Sleep','Hop','Charge','Attack','Shock','Hurt','Pose','Nod'].includes(name))continue;
      const times=Array.from(a.querySelectorAll('Duration'),n=>Number(n.textContent));
      const img=new Image();
      img.src='/sprite/0025/'+name+'-Anim.png';
      sheets[name]={img,w:+read('FrameWidth'),h:+read('FrameHeight'),times,total:times.reduce((v,n)=>v+n,0)};
    }
    setInterval(tick,25);
  }).catch(()=>pet.hidden=true);
  function strike(q,full){
    play(full?'Shock':'Attack',full?850:440);
    const target=document.querySelector('#fight-'+q.id+' .foe');
    if (!target || reduced.matches) return;
    const a=pet.getBoundingClientRect(),b=target.getBoundingClientRect();
    const dx=b.left+b.width/2-a.left-a.width/2,dy=b.top+b.height/2-a.top-a.height/2;
    const bolt=document.createElement('div');
    bolt.className='strike';
    Object.assign(bolt.style,{left:a.left+a.width/2+'px',top:a.top+a.height/2+'px',width:Math.hypot(dx,dy)+'px',rotate:Math.atan2(dy,dx)+'rad',height:full?'48px':'17px'});
    document.body.append(bolt);
    bolt.animate([{scale:'0 1'},{scale:'1 1',offset:.4},{opacity:0}],full?620:320).finished.then(()=>bolt.remove());
    if(typeof confetti==='function')confetti({particleCount:full?68:12,spread:100,ticks:45,colors:['#ffcb39','#fffbd1','#58dbff'],origin:{x:b.left/innerWidth,y:b.top/innerHeight}});
  }
  return {play,strike,follow};
})();
