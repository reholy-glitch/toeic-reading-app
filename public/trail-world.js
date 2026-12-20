// Small repeating pixel planes. Render the scenery once per biome and scroll
// the layers at independent rates without introducing subpixel interpolation.
const TrailWorld = (() => {
  const themes = [
    ['#499deb','#8ddfff','#ffeeba','#fffdf1','#d4f5fa','#91c9db','#67adbd','#438da5','#5ebee3','#a3f4ef','#237887','#1b5969','#32ab84','#91db69','#e4f882','#643e45','#bb7344','#edaa58','#ff6980'],
    ['#886fcf','#fb9f91','#ffdc87','#fff8ce','#ffd3b1','#d08ca1','#a56899','#735692','#bf7ba7','#ffbc98','#67446e','#493759','#b64865','#fe8361','#ffdf78','#4e3249','#90505b','#d78458','#fff4b0'],
    ['#18285b','#4857ab','#81c8ec','#fff6cc','#9da9de','#535eac','#41488f','#323879','#344a9b','#79caeb','#24305d','#161e44','#246f85','#4ec6ba','#a7ffe1','#171a41','#3e3867','#615894','#ff98be']
  ];
  const cache = [];
  const period = 288;
  function build(id) {
    const [sky,mid,haze,white,shade,far,peak,ridge,lake,shine,wood,edge,deep,leaf,lime,soil,dirt,sand,bloom]=themes[id];
    const planes=[];
    let ctx;
    function layer(speed) {
      const c=document.createElement('canvas');
      c.width=period;c.height=68;
      ctx=c.getContext('2d');
      planes.push({c,speed});
    }
    function box(x,y,w,h,color) {
      ctx.fillStyle=color;
      x=(x%period+period)%period;
      ctx.fillRect(x,y,w,h);
      if(x+w>period) ctx.fillRect(x-period,y,w,h);
    }
    function orb(x,y,r,color){
      for(let dy=-r;dy<=r;dy++){
        const dx=Math.round(Math.sqrt(r*r-dy*dy));
        box(x-dx,y+dy,dx*2+1,1,color);
      }
    }
    layer(5);
    const grad=ctx.createLinearGradient(0,0,0,49);
    grad.addColorStop(0,sky);grad.addColorStop(.67,mid);grad.addColorStop(1,haze);
    box(0,0,period,68,grad);
    if(id===2) for(let i=0;i<92;i++) box(i*59,(i*i*7+i)%39,1,1,i%3?shade:white);
    const sunY=16;
    const sun=document.createElement("canvas");sun.width=32;sun.height=32;ctx=sun.getContext("2d");
    { const x=16;
      ctx.globalAlpha=.15;orb(x,sunY,14,white);orb(x,sunY,11,white);
      ctx.globalAlpha=1;orb(x,sunY,8,white);
      if(id===2) orb(x-4,sunY-3,7,sky);
    }
    layer(18);
    for(let i=0;i<6;i++){
      const x=i*48+8,y=[19,31,12,23,8,26][i];
      const r=i%2?5:8;
      ctx.globalAlpha=id===2 ? .44 : .91;
      for(const [dx,dy,size] of [[-r,0,r-3],[0,-2,r],[r,0,r-2]]){
        orb(x+dx,y+dy,size,shade);orb(x+dx,y+dy-2,size-1,white);
      }
      box(x-2*r,y+3,4*r,2,shade);box(x-2*r+5,y+2,3*r,1,white);
      box(x+2*r+2,y+4,4,1,shade);
    }
    for(let j=0;j<2;j++){
      layer(j?59:32);
      for(let x=0;x<period;x+=2){
        const a=2*Math.PI*(x+17*j)/period;
        const y=Math.round(38+j*8+7*Math.sin(a*3)+4*Math.cos(a*7)+2*Math.cos(a*11));
        box(x,y,2,59-y,j?ridge:far);
        box(x,y,2,2,j?peak:shade);
        if(!j&&y<32)box(x,y,2,33-y+(x%6===0?1:0),white);
        if(j&&x%6===0)box(x,y-2,1,5,ridge);
      }
    }
    layer(76);
    box(0,51,period,17,lake);box(0,51,period,1,shine);
    for(let i=0;i<72;i++)box(i*47,53+i*7%14+i%6,1+i%9,1,i%4?shine:peak);
    layer(115);
    for(let i=0;i<6;i++){
      const x=[17,44,106,126,205,266][i],y=[38,50,45,32,47,50][i];
      box(x-2,y,5,68-y,edge);box(x-1,y,2,68-y,wood);
      box(x-1,y+8,1,58-y,sand);
      for(const [dx,dy,r] of [[0,3,10],[-7,1,6],[7,1,6],[0,-5,8]]){
        orb(x+dx,y+dy,r,wood);
        orb(x+dx,y+dy-1,r-1,deep);
        orb(x+dx-1,y+dy-3,r-3,leaf);
        box(x+dx-3,y+dy-r+1,4,1,lime);
      }
      for(let k=0;k<5;k++)box(x-7+k*3,y+(k*7+i)%11-7,2,2,k%2?lime:bloom);
    }
    layer(184);
    for(let x=0;x<period;x+=4){
      const y=67-Math.round(4*Math.cos(x*Math.PI/48)+2*Math.sin(x*Math.PI/18));
      orb(x,y,5,wood);orb(x,y,4,deep);box(x-1,y-4,3,1,leaf);
    }
    for(let x=8;x<period;x+=32){
      box(x,61,1,7,edge);box(x-2,64,2,2,lime);box(x+1,63,2,2,leaf);
      orb(x,60,2,x%64===8?white:bloom);box(x,60,1,1,'#ffb423');
    }
    layer(236);
    box(0,0,period,13,soil);
    for(let x=0;x<period;x+=16){
      box(x,5,15,8,dirt);box(x,7,1,6,sand);
      box(x+4,9,3,2,soil);box(x+5,11,2,1,sand);box(x+10,7,2,2,sand);
      box(x+12,11,2,2,soil);box(x,4,15,2,soil);
      for(let k=0;k<16;k+=4){
        box(x+k,1,4,k%8?4:5,edge);box(x+k,1,4,k%8?3:4,deep);
        box(x+k,1,3,k%8?2:3,leaf);
      }
      box(x,1,16,1,lime);
    }
    const coin=document.createElement('canvas');
    coin.width=8;coin.height=12;
    ctx=coin.getContext('2d');
    box(1,0,5,11,'#924620');box(0,1,7,9,'#924620');
    box(1,1,5,8,'#ffc122');box(2,2,3,6,'#e77718');
    box(3,2,2,5,'#ffe764');box(1,2,1,4,white);box(2,1,2,1,white);
    return {planes,sun,coin};
  }
  function draw(canvas,stage,progress,distance,playerX){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    if(canvas.width!==w)canvas.width=w;
    if(canvas.height!==h)canvas.height=h;
    const ctx=canvas.getContext('2d');
    ctx.imageSmoothingEnabled=false;
    const id=Math.floor(Math.max(0,stage-1)/4)%themes.length;
    const {planes,sun,coin}=cache[id]??=build(id);
    const p=Math.min(1,Math.max(0,progress||0));
    planes.forEach(({c,speed},i)=>{
      const floor=i===planes.length-1;
      const y=floor?h-25:h-25-136;
      for(let x=-Math.round(distance*speed/236)%(period*2);x<w;x+=period*2)
        ctx.drawImage(c,x,y,period*2,136);
      if(i===0)ctx.drawImage(sun,Math.round(w*.31)-32,id===1?16:0,64,64);
    });
    for(let n=1;n<=5;n++){
      const at=n/6;
      const x=Math.round(playerX+(at-p)*w*1.6);
      if(p<at) ctx.drawImage(coin,x-7,h-76-6*(n%2),16,24);
    }
  }
  return {draw};
})();
