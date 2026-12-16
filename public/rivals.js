const Rivals = (() => {
  const active=new Set(), images=new Map();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  // National Pokédex numbers, PokeAPI pokemon_species_names (zh-Hant / en).
  const species = [null,
    ["妙蛙種子", "Bulbasaur"],
    ["妙蛙草", "Ivysaur"],
    ["妙蛙花", "Venusaur"],
    ["小火龍", "Charmander"],
    ["火恐龍", "Charmeleon"],
    ["噴火龍", "Charizard"],
    ["傑尼龜", "Squirtle"],
    ["卡咪龜", "Wartortle"],
    ["水箭龜", "Blastoise"],
    ["綠毛蟲", "Caterpie"],
    ["鐵甲蛹", "Metapod"],
    ["巴大蝶", "Butterfree"],
    ["獨角蟲", "Weedle"],
    ["鐵殼蛹", "Kakuna"],
    ["大針蜂", "Beedrill"],
    ["波波", "Pidgey"],
    ["比比鳥", "Pidgeotto"],
    ["大比鳥", "Pidgeot"],
    ["小拉達", "Rattata"],
    ["拉達", "Raticate"],
    ["烈雀", "Spearow"],
    ["大嘴雀", "Fearow"],
    ["阿柏蛇", "Ekans"],
    ["阿柏怪", "Arbok"],
    ["皮卡丘", "Pikachu"],
    ["雷丘", "Raichu"],
    ["穿山鼠", "Sandshrew"],
    ["穿山王", "Sandslash"],
    ["尼多蘭", "Nidoran♀"],
    ["尼多娜", "Nidorina"],
    ["尼多后", "Nidoqueen"],
    ["尼多朗", "Nidoran♂"],
    ["尼多力諾", "Nidorino"],
    ["尼多王", "Nidoking"],
    ["皮皮", "Clefairy"],
    ["皮可西", "Clefable"],
    ["六尾", "Vulpix"],
    ["九尾", "Ninetales"],
    ["胖丁", "Jigglypuff"],
    ["胖可丁", "Wigglytuff"],
    ["超音蝠", "Zubat"],
    ["大嘴蝠", "Golbat"],
    ["走路草", "Oddish"],
    ["臭臭花", "Gloom"],
    ["霸王花", "Vileplume"],
    ["派拉斯", "Paras"],
    ["派拉斯特", "Parasect"],
    ["毛球", "Venonat"],
    ["摩魯蛾", "Venomoth"],
    ["地鼠", "Diglett"],
    ["三地鼠", "Dugtrio"],
    ["喵喵", "Meowth"],
    ["貓老大", "Persian"],
    ["可達鴨", "Psyduck"],
    ["哥達鴨", "Golduck"],
    ["猴怪", "Mankey"],
    ["火爆猴", "Primeape"],
    ["卡蒂狗", "Growlithe"],
    ["風速狗", "Arcanine"],
    ["蚊香蝌蚪", "Poliwag"],
    ["蚊香君", "Poliwhirl"],
    ["蚊香泳士", "Poliwrath"],
    ["凱西", "Abra"],
    ["勇基拉", "Kadabra"],
    ["胡地", "Alakazam"],
    ["腕力", "Machop"],
    ["豪力", "Machoke"],
    ["怪力", "Machamp"],
    ["喇叭芽", "Bellsprout"],
    ["口呆花", "Weepinbell"],
    ["大食花", "Victreebel"],
    ["瑪瑙水母", "Tentacool"],
    ["毒刺水母", "Tentacruel"],
    ["小拳石", "Geodude"],
    ["隆隆石", "Graveler"],
    ["隆隆岩", "Golem"],
    ["小火馬", "Ponyta"],
    ["烈焰馬", "Rapidash"],
    ["呆呆獸", "Slowpoke"],
    ["呆殼獸", "Slowbro"],
    ["小磁怪", "Magnemite"],
    ["三合一磁怪", "Magneton"],
    ["大蔥鴨", "Farfetch’d"],
    ["嘟嘟", "Doduo"],
    ["嘟嘟利", "Dodrio"],
    ["小海獅", "Seel"],
    ["白海獅", "Dewgong"],
    ["臭泥", "Grimer"],
    ["臭臭泥", "Muk"],
    ["大舌貝", "Shellder"],
    ["刺甲貝", "Cloyster"],
    ["鬼斯", "Gastly"],
    ["鬼斯通", "Haunter"],
    ["耿鬼", "Gengar"],
    ["大岩蛇", "Onix"],
    ["催眠貘", "Drowzee"],
    ["引夢貘人", "Hypno"],
    ["大鉗蟹", "Krabby"],
    ["巨鉗蟹", "Kingler"],
    ["霹靂電球", "Voltorb"],
    ["頑皮雷彈", "Electrode"],
    ["蛋蛋", "Exeggcute"],
    ["椰蛋樹", "Exeggutor"],
    ["卡拉卡拉", "Cubone"],
    ["嘎啦嘎啦", "Marowak"],
    ["飛腿郎", "Hitmonlee"],
    ["快拳郎", "Hitmonchan"],
    ["大舌頭", "Lickitung"],
    ["瓦斯彈", "Koffing"],
    ["雙彈瓦斯", "Weezing"],
    ["獨角犀牛", "Rhyhorn"],
    ["鑽角犀獸", "Rhydon"],
    ["吉利蛋", "Chansey"],
    ["蔓藤怪", "Tangela"],
    ["袋獸", "Kangaskhan"],
    ["墨海馬", "Horsea"],
    ["海刺龍", "Seadra"],
    ["角金魚", "Goldeen"],
    ["金魚王", "Seaking"],
    ["海星星", "Staryu"],
    ["寶石海星", "Starmie"],
    ["魔牆人偶", "Mr. Mime"],
    ["飛天螳螂", "Scyther"],
    ["迷唇姐", "Jynx"],
    ["電擊獸", "Electabuzz"],
    ["鴨嘴火獸", "Magmar"],
    ["凱羅斯", "Pinsir"],
    ["肯泰羅", "Tauros"],
    ["鯉魚王", "Magikarp"],
    ["暴鯉龍", "Gyarados"],
    ["拉普拉斯", "Lapras"],
    ["百變怪", "Ditto"],
    ["伊布", "Eevee"],
    ["水伊布", "Vaporeon"],
    ["雷伊布", "Jolteon"],
    ["火伊布", "Flareon"],
    ["多邊獸", "Porygon"],
    ["菊石獸", "Omanyte"],
    ["多刺菊石獸", "Omastar"],
    ["化石盔", "Kabuto"],
    ["鐮刀盔", "Kabutops"],
    ["化石翼龍", "Aerodactyl"],
    ["卡比獸", "Snorlax"],
    ["急凍鳥", "Articuno"],
    ["閃電鳥", "Zapdos"],
    ["火焰鳥", "Moltres"],
    ["迷你龍", "Dratini"],
    ["哈克龍", "Dragonair"],
    ["快龍", "Dragonite"],
    ["超夢", "Mewtwo"],
    ["夢幻", "Mew"]
  ];
  function opponent(qid) {
    const index=((qid-101)*37+(activeTestId==='test2'?100:0))%150;
    const id=index+1+(index>=24?1:0);
    const [zh,en]=species[id];
    return {id,zh,en};
  }
  function avatar(qid, defeated=false) {
    const {id,zh,en}=opponent(qid);
    return `<canvas class="rival" data-enemy="${id}" data-question="${qid}" data-down="${+defeated}" width="96" height="96" aria-label="對手 ${zh} ${en}"></canvas>`;
  }
  // Each canvas has its own playback clock. Use only actions in its species atlas.
  const moves = {
    watch: ['LookUp','Nod','DeepBreath','Sit','Float','Head','Hover','Eat','Pose','Shake','TailWhip'],
    flourish: ['Dance','Twirl','Appeal','FlapAround','RearUp','Special0','Rumble','LeapForth','Pull'],
    counter: ['SpAttack','QuickStrike','Strike','Punch','Jab','Kick','Uppercut','Lick','Shock','Slam',
      'Stomp','MultiStrike','MultiScratch','Ricochet','Gas','Emit','Slice','Slap','Shoot'],
    stagger: ['LostBalance','Trip','TumbleBack','Cringe','Withdraw','Pain','HitGround','Tumble'],
    rest: ['EventSleep','Sleep'],
    fall: ['Faint','Sink','Laying','HitGround','Hurt']
  };
  function pick(c,group,fallback){
    const available=moves[group].filter(name=>c.clips[name]);
    const next=c.turns[group] ?? Number(c.dataset.enemy);
    c.turns[group]=next+1;
    return available.length ? available[next%available.length] : fallback;
  }
  function init(c,now){
    if(c.clips)return;
    c.clips=opponentClips[c.dataset.enemy];
    c.turns={};
    c.lastInput=now;
    c.nextIdle=now+950+(+c.dataset.enemy%7)*130;
    c.idleStep=0;
    c.move='Idle';
    c.since=now;
    c.until=0;
    c.priority=0;
    c.queue=[];
    c.down=c.dataset.down==='1';
    c.fall=pick(c,'fall','Hurt');
  }
  const observer=new IntersectionObserver(entries=>{
    for(const {target:c,isIntersecting} of entries){
      if (!isIntersecting || !c.isConnected) {active.delete(c);continue}
      active.add(c);
      init(c,performance.now());
      const id=c.dataset.enemy;
      if (!images.has(id)){
        const img=new Image();
        img.src='/opponents/'+id+'.png';
        images.set(id,img);
      }
    }
  },{rootMargin:'80px'});
  function register(){
    observer.disconnect();
    active.clear();
    document.querySelectorAll('.rival').forEach(c=>observer.observe(c));
  }
  function play(c,now,sequence,priority){
    const [[name,duration,effect],...rest]=sequence;
    c.move=c.clips[name]?name:'Idle';
    c.effect=effect||'';
    c.launched=false;
    c.since=now;
    c.until=now+duration;
    c.priority=priority;
    c.queue=rest;
  }
  function react(qid,event){
    const now=performance.now();
    for(const c of document.querySelectorAll('.rival[data-question="'+qid+'"]')){
      init(c,now);
      if(c.down && event!=='Faint')continue;
      c.lastInput=now;
      c.nextIdle=now+1450;
      if(reduced.matches)continue;
      // Avoid restarting a multi-frame gesture on every fast keystroke.
      const rank={Faint:6,Attack:5,Combo:4,Counter:4,Charge:3,Touch:3,Hurt:2}[event]||1;
      if(now<c.until && (rank<c.priority || (rank===c.priority && now-c.since<(rank>=4?320:190))))continue;
      const special=()=>pick(c,'counter','Attack');
      let seq;
      switch(event){
        case 'Faint':
          seq=[['Hurt',180,'hit'],[pick(c,'stagger','Rotate'),370,'knock'],[c.fall,490,'fall']];
          break;
        case 'Attack':
          seq=[['Charge',230,'charge'],[special(),480,'strike'],['Double',420,'strike'],
               [pick(c,'flourish','Hop'),540,'cheer']];
          break;
        case 'Counter':
          c.turns.responses=(c.turns.responses||0)+1;
          seq=[[c.turns.responses%3===0?'Attack':special(),460,'strike'],['Walk',240,'recover']];
          break;
        case 'Combo':
          seq=[[pick(c,'stagger','Rotate'),410,'knock'],[c.clips.Wake?'Wake':'Hop',360,'recover']];
          break;
        case 'Touch':
          seq=[[pick(c,'flourish','Rotate'),460,'cheer'],[pick(c,'watch','Hop'),520,'bounce']];
          break;
        case 'Charge':
          seq=[['Charge',390,'charge'],[pick(c,'watch','Swing'),350,'ready']];
          break;
        case 'Hurt':
          seq=[[pick(c,'stagger','Hurt'),265,'hit']];
          break;
        default:
          seq=[[event,360,'bounce']];
      }
      if(c.effect==='sleep' && rank<=3)seq.unshift([c.clips.Wake?'Wake':'Hop',310,'bounce']);
      play(c,now,seq,rank);
    }
  }
  function ambient(c,now){
    if(now<c.until)return;
    if(c.queue.length){play(c,now,c.queue,c.priority);return}
    if(c.down){c.move=c.fall;c.effect='down';return}
    if(now-c.lastInput>24000){
      if(c.effect!=='sleep')play(c,now,[[pick(c,'rest','Sleep'),1300,'sleep']],0);
      return;
    }
    if(now>=c.nextIdle){
      const phase=c.idleStep++%6;
      const choices=[
        [phase===0?pick(c,'watch','Hop'):'Hop',670,'bounce'],
        ['Walk',1050,'patrol'],
        [phase===2?pick(c,'flourish','Rotate'):'Rotate',620,'cheer'],
        ['Charge',490,'charge'],
        [phase===4?pick(c,'watch','Swing'):'Swing',750,'ready'],
        ['Hop',460,'bounce']
      ];
      play(c,now,[choices[phase]],0);
      c.nextIdle=c.until+1050+Math.random()*900;
    }else if(c.move!=='Idle'){
      c.move='Idle';c.effect='';c.since=now;c.priority=0;
    }
  }
  function sparks(ctx,x,y,t,color){
    if(t<=0 || t>=1)return;
    ctx.fillStyle=color;
    for(let i=0;i<7;i++){
      const a=i*2*Math.PI/7;
      const r=7+26*t;
      const size=t<.65?4:2;
      ctx.fillRect(Math.round(x+Math.cos(a)*r),Math.round(y+Math.sin(a)*r+8*t*t),size,size);
    }
  }
  const ranged=new Set(['Shoot','SpAttack','Emit','Gas','Shock','Special0']);
  function launch(c){
    const track=c.closest('.buddy-track');
    if(!track)return;
    const pet=document.getElementById('pixel-buddy');
    if(pet.hidden)return;
    const a=c.getBoundingClientRect(),b=pet.getBoundingClientRect(),r=track.getBoundingClientRect();
    const x=a.x+a.width/2-r.x, y=a.y+a.height*.56-r.y;
    const dx=b.x+b.width/2-r.x-x;
    if(Math.abs(dx)<50 || Math.abs(dx)>r.width)return;
    const shot=document.createElement('i');
    const hue=(Number(c.dataset.enemy)*47+15)%360;
    shot.style.cssText='position:absolute;pointer-events:none;z-index:2;width:9px;height:9px;background:#fff7cf;'+
      'left:'+x+'px;top:'+y+'px;color:hsl('+hue+' 94% 63%);box-shadow:0 0 0 3px currentColor,0 0 13px 4px currentColor';
    track.append(shot);
    const frames=[0,.25,.5,.75,1].map(t=>({
      transform:'translate('+dx*t+'px,'+(-Math.sin(t*Math.PI)*r.height*.22)+'px) rotate('+360*t+'deg)',
      opacity:t===1?0:1
    }));
    shot.animate(frames,{duration:330,easing:'ease-in'}).finished.then(()=>shot.remove());
  }
  function paint(c,now){
    const img=images.get(c.dataset.enemy);
    if(!img?.naturalWidth)return;
    if(reduced.matches){
      if(c.staticFrame)return;
      c.staticFrame=true;
      c.move=c.down?c.fall:'Idle';c.effect=c.down?'down':'';
    }else{
      c.staticFrame=false;
      if(c.effect==='down')return;
      ambient(c,now);
    }
    const [y,w,h,counts,hit,boxes]=c.clips[c.move];
    const total=counts.reduce((a,b)=>a+b,0);
    const elapsed=now-c.since;
    const effect=c.effect;
    const loop=c.move==='Idle'||effect==='sleep'||effect==='patrol';
    const progress=effect==='down'?1:reduced.matches?0:Math.min(1,elapsed/Math.max(1,c.until-c.since));
    let tick=loop&& !reduced.matches?elapsed*(effect==='patrol' ? .1 : .06)%total:progress*total;
    let i=0;
    while(i<counts.length-1 && tick>=counts[i])tick-=counts[i++];
    const size=Math.max(c.clips.Idle[1],c.clips.Idle[2]);
    const [sx,sy,sw,sh]=boxes?.[i]||[0,0,w,h];
    const scale=Math.min(74/size,90/sw,84/sh);
    const dw=Math.round(sw*scale),dh=Math.round(sh*scale);
    const travelX=boxes?(sx+sw/2-w/2)*18/w:0;
    const lift=boxes?(h-sy-sh)*14/h:0;
    const ctx=c.getContext('2d');
    const pulse=Math.sin(progress*Math.PI);
    const impact=hit>0?counts.slice(0,hit).reduce((a,b)=>a+b,0)/total:.46;
    const lunge=Math.max(0,1-Math.abs(progress-impact)*2.3);
    let dx=0,dy=0,flip=false,angle=0;
    if(!reduced.matches){
      dy=Math.sin(elapsed/235)*1.8;
      if(effect==='strike'){
        const shot=ranged.has(c.move);
        dx=(shot?-6:c.closest('.challenger')?32:17)*lunge;
        dy=-7*lunge;
        if(shot && !c.launched && progress>=impact){c.launched=true;launch(c)}
      }
      if(effect==='patrol'){
        dx=Math.sin(progress*Math.PI)*14;
        flip=progress>.5;
        dy=-2*Math.abs(Math.sin(progress*6*Math.PI));
      }
      if(effect==='knock'){dx=-13*pulse;dy=-10*pulse;angle=-12*pulse}
      if(effect==='hit')dx=-7*pulse+Math.sin(progress*15)*3;
      if(effect==='bounce'||effect==='cheer')dy=-7*pulse;
      if(effect==='charge')dx=Math.sin(elapsed/28)*1.6;
      if(effect==='recover')dx=-5*pulse;
      if(effect==='fall'||effect==='down'){angle=-22*progress;dy=7*progress}
    }
    ctx.clearRect(0,0,96,96);
    ctx.imageSmoothingEnabled=false;
    ctx.fillStyle='#080b2266';
    ctx.beginPath();ctx.ellipse(48,90,Math.min(28,dw*.4),4,0,0,Math.PI*2);ctx.fill();
    ctx.save();
    ctx.translate(Math.round(Math.min(96-dw/2,Math.max(dw/2,48+travelX+dx*.35))),Math.round(Math.max(dh/2,92-dh/2-lift)));
    ctx.rotate(angle*Math.PI/180);
    if(flip)ctx.scale(-1,1);
    ctx.drawImage(img,i*w+sx,y+sy,sw,sh,-Math.round(dw/2),-Math.round(dh/2),dw,dh);
    ctx.restore();
    if(effect==='hit'||effect==='knock')sparks(ctx,60,50,progress,'#ffe67c');
    if(effect==='strike')sparks(ctx,70,47,(progress-impact)*2.2,'#8deaff');
    if(effect==='charge')sparks(ctx,48,54,1-progress,'#ffe499');
    if(effect==='sleep'){
      ctx.fillStyle='#d1ecff';ctx.font='bold 14px monospace';
      if(c.closest('.challenger:not(.left-side)')){
        ctx.translate(96,0);ctx.scale(-1,1);
        ctx.fillText('Zz',12,24+Math.round(dy));
        ctx.setTransform(1,0,0,1,0,0);
      }else ctx.fillText('zZ',66,24+Math.round(dy));
    }
    c.style.transform='translate('+Math.round(dx*.65)+'px,'+Math.round(dy)+'px)';
    c.style.opacity=effect==='down' ? .35 : effect==='fall'?1-progress*.65:1;
    c.style.filter=effect==='hit'?'brightness(1.27) drop-shadow(0 0 4px #ff605c)':effect==='charge'?'drop-shadow(0 0 6px #ffd554)':'';
    c.dataset.action=c.move;
  }
  function swapSide(rival,left){
    if(rival.classList.contains('left-side')===left)return;
    const before=rival.getBoundingClientRect().left;
    rival.getAnimations().forEach(a=>a.cancel());
    rival.classList.toggle('left-side',left);
    if(reduced.matches)return;
    const delta=before-rival.getBoundingClientRect().left;
    rival.animate([{transform:'translateX('+delta+'px)'},{transform:'translateX('+(delta*.55)+'px)',opacity:.45,offset:.36},{transform:'none'}],
      {duration:330,easing:'ease-out'});
  }
  document.addEventListener('pointerdown',e=>{
    const c=e.target.closest('.rival');
    if(c && !c.closest('.challenger'))react(c.dataset.question,'Touch');
  });
  setInterval(()=>{
    if(document.hidden)return;
    const now=performance.now();
    for(const c of active)paint(c,now);
  },40);
  return {avatar,register,react,opponent,swapSide};
})();
