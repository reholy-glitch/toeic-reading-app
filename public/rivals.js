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
  return {avatar,register,react,opponent};
})();
