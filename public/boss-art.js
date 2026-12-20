// Gameplay frames from the supplied SMC SMW Bosses sheets.
// Boom Boom and King Boo by Smuglutena. Bowser by Smuglutena and SAD.
const BossArt = (() => {
  // Atlas row, frame cycle (ms), movement, color treatment
  const cast = [
    [0,850,'brace','none'],
    [1,1260,'float','none'],
    [2,860,'brace','none'],
    [3,420,'float','none'],
    [4,890,'float','saturate(1.9) hue-rotate(45deg)'],
    [5,930,'float','none'],
    [0,570,'brace','hue-rotate(-20deg) saturate(1.6)'],
    [4,640,'float','hue-rotate(-25deg) saturate(2.7) brightness(.84)'],
    [6,660,'brace','none'],
    [7,780,'brace','saturate(1.4)']
  ];
  const css=document.createElement('style');
  css.textContent=`
    .boss-figure{display:block;position:relative;width:80px;height:80px;pointer-events:none}
    .boss-figure::after{content:"";position:absolute;inset:0;image-rendering:pixelated;
      background:url('/boss-atlas.png') 0 var(--boss-row) / 320px 640px no-repeat;
      filter:var(--boss-tint) drop-shadow(0 2px 0 #170b2b70);
      animation:boss-cycle var(--boss-period) steps(4) infinite;
      transform-origin:center bottom}
    .boss-figure::before{content:"";position:absolute;bottom:0;left:10px;width:60px;
      height:7px;border-radius:50%;background:#16133368}
    .boss-figure.float::after{animation-name:boss-cycle,boss-float;
      animation-duration:var(--boss-period),1.85s;animation-timing-function:steps(4),ease-in-out}
    .boss-figure.brace::after{animation-name:boss-cycle,boss-brace;
      animation-duration:var(--boss-period),1.6s;animation-timing-function:steps(4),steps(4)}
    @keyframes boss-cycle{to{background-position-x:-320px}}
    @keyframes boss-float{0%,100%{transform:translate(-2px,-4px)}50%{transform:translate(2px,-14px)}}
    @keyframes boss-brace{0%,100%{transform:none}50%{transform:scale(1.025,.96)}}
    @media(prefers-reduced-motion:reduce){.boss-figure::after{animation:none!important}}
  `;
  document.head.appendChild(css);
  function html(index){
    const [row,period,motion,tint]=cast[index-1]||cast[0];
    return `<span aria-hidden="true" class="boss-figure ${motion}" style="--boss-row:${-80*row}px;--boss-period:${period}ms;--boss-tint:${tint==='none'?'brightness(1)':tint}"></span>`;
  }
  return {html};
})();
