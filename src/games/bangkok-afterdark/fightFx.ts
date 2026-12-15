type Spark = {x:number;y:number;level:number;age:number};
type Lantern = {x:number;y:number;vy:number;size:number;phase:number;hue:string};
const palette=['#ffb84f','#ff562c','#29f6ff','#ff84b1'];
export function effects(canvas: HTMLCanvasElement) {
  const ctx=canvas.getContext('2d')!;
  const bursts:Spark[]=[];
  const ribbon:Spark[]=[];
  const lanterns:Lantern[]=[];
  let w=0,h=0,time=0;
  function seedLanterns() {
    lanterns.length=0;
    const hues=['#ffad38','#ff5ca8','#29f6ff','#ffd86b'];
    for(let i=0;i<14;i++) {
      lanterns.push({
        x:Math.random()*Math.max(320,w),
        y:Math.random()*Math.max(320,h),
        vy:14+Math.random()*22,
        size:3.5+Math.random()*4.5,
        phase:Math.random()*Math.PI*2,
        hue:hues[i%hues.length],
      });
    }
  }
  function resize(width:number,height:number) {
    w=width;h=height;
    const ratio=Math.min(devicePixelRatio,2);
    canvas.width=w*ratio;
    canvas.height=h*ratio;
    ctx.setTransform(ratio,0,0,ratio,0,0);
    if (!lanterns.length) seedLanterns();
    clear();
  }
  function clear() { bursts.length=ribbon.length=0;ctx.clearRect(0,0,w,h); }
  function hit(x:number,y:number,level:number) {
    bursts.push({x,y,level,age:0});
  }
  function draw(dt:number, enabled:boolean, scale:number, tip:readonly number[],level:number) {
    if (!enabled) return clear();
    ctx.clearRect(0,0,w,h);
    time+=dt;
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    ctx.strokeStyle='#a7dcff';
    ctx.globalAlpha=.19;
    ctx.lineWidth=.65;
    ctx.beginPath();
    for(let i=0;i<64;i++) {
      const x=((i*.618+1-(time*.12)%1)%1)*w;
      const y=((i*.391+time*(1.34+i%3*.21))%1)*h;
      ctx.moveTo(x,y);
      ctx.lineTo(x-1.1,y+8);
    }
    ctx.stroke();
    // Floating Yaowarat Khom Loy sky-lanterns & neon street bokeh embers
    for (const ln of lanterns) {
      ln.y -= ln.vy * dt;
      ln.x += Math.sin(time * 1.4 + ln.phase) * 9 * dt;
      if (ln.y < -18) {
        ln.y = h + 16;
        ln.x = Math.random() * Math.max(1, w);
      }
      const glowR = ln.size * 3.1;
      const g = ctx.createRadialGradient(ln.x, ln.y, 0, ln.x, ln.y, glowR);
      g.addColorStop(0, '#fff7d4');
      g.addColorStop(0.32, ln.hue);
      g.addColorStop(1, ln.hue + '00');
      ctx.globalAlpha = 0.24 + 0.12 * Math.sin(time * 2.8 + ln.phase);
      ctx.fillStyle = g;
      ctx.fillRect(ln.x - glowR, ln.y - glowR, glowR * 2, glowR * 2);
    }
    for(const t of ribbon)t.age+=dt;
    while (ribbon[0]?.age>.16) ribbon.shift();
    if(level>=0)ribbon.push({x:tip[0],y:tip[1],age:0,level});
    for(let i=1;i<ribbon.length;i++) {
      const a=ribbon[i-1], b=ribbon[i];
      ctx.lineCap='round';
      for (const r of [1,.5,.13]) {
        ctx.globalAlpha=(1-a.age/.16)*(.94-.82*r);
        ctx.lineWidth=Math.max(1,(.07+.045*b.level)*scale*r*i/ribbon.length);
        ctx.strokeStyle=r<.2?'#fff8cb':palette[b.level];
        ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
      }
    }
    for(const b of bursts) {
      const k=b.level, p=b.age/(.37+k*.085);
      if(p>=1)continue;
      const color=palette[k];
      const radius=scale*(.37+k*.155);
      ctx.save();
      ctx.translate(b.x,b.y);
      ctx.strokeStyle=color;
      const light=ctx.createRadialGradient(0,0,0,0,0,radius);
      light.addColorStop(0,'#fff9d9');light.addColorStop(.21,color);light.addColorStop(1,color+'00');
      ctx.fillStyle=light;
      ctx.globalAlpha=.85*(1-p)**6;
      ctx.fillRect(-radius,-radius,radius*2,radius*2);
      // Petal shapes briefly open around the final impacts.
      if (k>=2) {
        ctx.save();
        const r=radius*(.43+.83*p);
        ctx.rotate(p*1.4);
        ctx.globalAlpha=.76*(1-p)**2;
        ctx.lineWidth=scale*.012;
        ctx.strokeStyle=color;
        ctx.fillStyle=color+'35';
        for(let i=0;i<12;i++) {
          ctx.rotate(Math.PI/6);
          ctx.beginPath();
          ctx.moveTo(.24*r,0);
          ctx.quadraticCurveTo(.62*r,-.31*r,r,0);
          ctx.quadraticCurveTo(.65*r,.24*r,.24*r,0);
          ctx.fill();ctx.stroke();
          if(k===3) {
            ctx.beginPath();ctx.moveTo(1.1*r,0);ctx.lineTo(1.72*r,0);ctx.stroke();
          }
        }
        ctx.restore();
      }
      for(let j=0;j<=k;j++){
        ctx.globalAlpha=(1-p)**2*.85;
        ctx.lineWidth=1+scale*.036*(1-p)**4;
        ctx.beginPath();
        ctx.ellipse(0,0,radius*(.09+1.22*Math.sqrt(p))/(1+j*.31),
          radius*(.15+Math.sqrt(p))/(j+.91),j*1.2,0,Math.PI*2);ctx.stroke();
      }
      for(let i=0;i<17+k*13;i++){
        const angle=i*2.399+Math.sin(i*74)*.28;
        const speed=radius*(.24+(i*1.724)%1);
        const length=(.05+.35*(1-p))*(1-p)*speed;
        const travel=speed*(.09+1.42*p);
        const x=travel*Math.cos(angle),y=travel*Math.sin(angle)+scale*p*p*.42;
        ctx.globalAlpha=(1-p)**1.5;
        ctx.strokeStyle=i%3===0?'#fff4c9':color;
        ctx.lineWidth=(i%5===0?4:1.6)*(1-p);
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+length*Math.cos(angle),y+length*Math.sin(angle));ctx.stroke();
      }
      // Yaowarat electric neon arcs radiating on big combos & jackpots
      if (k >= 1) {
        const arcCount = k >= 2 ? 6 : 3;
        ctx.lineWidth = Math.max(1.2, scale * 0.015 * (1 - p));
        for (let a = 0; a < arcCount; a++) {
          const baseAng = (Math.PI * 2 * a) / arcCount + time * 3.2;
          const reach = radius * (0.45 + 1.05 * p);
          const midAng = baseAng + Math.sin(time * 28 + a * 7) * 0.28;
          ctx.globalAlpha = (1 - p) * 0.85;
          ctx.strokeStyle = a % 2 === 0 ? '#29f6ff' : '#ff84b1';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(midAng) * reach * 0.52, Math.sin(midAng) * reach * 0.52);
          ctx.lineTo(Math.cos(baseAng) * reach, Math.sin(baseAng) * reach);
          ctx.stroke();
        }
      }
      ctx.restore();
      b.age+=dt;
    }
    while(bursts.length&&bursts[0].age>=(.37+bursts[0].level*.085))bursts.shift();
    ctx.restore();
  }
  return {draw,hit,clear,resize};
}
