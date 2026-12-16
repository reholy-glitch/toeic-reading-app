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
    const [w] = word(q);
    const health = rec.solved ? 0 : hp(typingRuntime[q.id]);
    const badges = titles.map((t,i) => (stats.flags & (1<<i) ? '★ ' : '☆ ') + t).join('　');
    return `<div class="word-fight" id="fight-${q.id}">
      <div class="foe">${rec.solved?'✓': '◥ ◣ ◢ ◤'}<br>${w.toUpperCase()}</div>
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
  function type(q,rt,ok) {
    learn();
    if (rt.cursor===rt.chars.length && !rt.wrongCount) stats.flags |= 32;
    const el = document.getElementById('fight-'+q.id);
    if (!el) return;
    el.querySelector('progress').value = el.querySelector('b').textContent = hp(rt);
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
  return {restore,card,type,win,learn,snapshot:()=>({...stats,charge:pikaGlobalCharge})};
})();
const Buddy = (() => {
  const pet = document.getElementById('pixel-buddy');
  const ctx = pet.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const sheets = {};
  let x=12, y=innerHeight-135, goal=null, drag=null, activity=Date.now(), wander=0;
  let action='',until=0,previous='',start=0;
  function play(name,ms=650) {
    activity=Date.now();
    action=name;
    until=activity+ms;
    goal=null;
    previous='';
  }
  function position() {
    x=Math.max(0,Math.min(innerWidth-pet.offsetWidth,x));
    y=Math.max(0,Math.min(innerHeight-pet.offsetHeight,y));
    pet.style.left=x+'px';
    pet.style.top=y+'px';
  }
  pet.onpointerdown=e=>{
    pet.setPointerCapture(e.pointerId);
    drag={x:e.clientX-x,y:e.clientY-y};
    wander=Date.now()+9000; play('Hop');
  };
  pet.onpointermove=e=>{
    if (!drag) return;
    x=e.clientX-drag.x;
    y=e.clientY-drag.y;
    position();
  };
  pet.onlostpointercapture=()=>{drag=null;play('Hop')};
  pet.onpointerenter=()=>{if(Date.now()>until)play('LookUp',480)};
  addEventListener('resize',()=>{goal=null;position()});
  addEventListener('keydown',()=>activity=Date.now());
  function tick() {
    const now=Date.now();
    pet.hidden=!document.querySelector('.word-fight') || !document.getElementById('login-overlay').classList.contains('hidden') ||
      (state.pikaInPokeball && !(action==='Hurt' && now<until));
    if (pet.hidden || document.hidden) return;
    pet.style.filter = pikaGlobalCharge>=100 ? 'drop-shadow(0 0 6px gold)' : '';
    pet.style.clipPath = now<until && ['Attack','Shock'].includes(action) ? 'none' : '';
    position();
    const rest=now-activity>30000 && pikaGlobalCharge<100;
    if(!drag && !rest && now>until && now>wander && !reduced.matches && pikaGlobalCharge<100){
      wander=now+8500;
      goal={x:Math.random()<.5?4:innerWidth-pet.offsetWidth-4,y:Math.random()*(innerHeight-pet.offsetHeight)};
    }
    let name=now<until?action:rest?'Sleep':pikaGlobalCharge>=100?'Charge':'Idle';
    let row=0;
    if (goal && !drag && !rest && now>until && pikaGlobalCharge<100){
      const dx=goal.x-x,dy=goal.y-y,len=Math.hypot(dx,dy);
      if(len<9) goal=null;
      else {
        x+=8*dx/len;y+=8*dy/len;position();
        row=dx>0?6:2;
        name='Walk';
      }
    }
    const s=sheets[name];
    if(!s?.img.naturalWidth) return;
    if(previous!==name){start=now;previous=name}
    let t=((now-start)*.06)%s.total, i=0;
    while(i<s.times.length-1 && t>=s.times[i]) t-=s.times[i++];
    if(reduced.matches)i=0;
    if((row+1)*s.h>s.img.height)row=0;
    ctx.clearRect(0,0,80,80);
    ctx.drawImage(s.img,i*s.w,row*s.h,s.w,s.h,40-s.w/2,40-s.h/2,s.w,s.h);
  }
  fetch('/sprite/0025/AnimData.xml').then(r=>r.text()).then(xml=>{
    const doc=new DOMParser().parseFromString(xml,'application/xml');
    for(const a of doc.querySelectorAll('Anim')){
      const read=k=>a.querySelector(k)?.textContent;
      const name=read('Name');
      if(!['Idle','Walk','LookUp','Sleep','Hop','Charge','Attack','Shock','Hurt','Pose'].includes(name))continue;
      const times=Array.from(a.querySelectorAll('Duration'),n=>Number(n.textContent));
      const img=new Image();
      img.src='/sprite/0025/'+name+'-Anim.png';
      sheets[name]={img,w:+read('FrameWidth'),h:+read('FrameHeight'),times,total:times.reduce((v,n)=>v+n,0)};
    }
    setInterval(tick,40);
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
  return {play,strike};
})();
