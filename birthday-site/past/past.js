const el = id => document.getElementById(id);
const intro=el('intro'), atlas=el('atlas'), point=el('point'), sheet=el('sheet'), oceanScreen=el('ocean-screen');
const ending=el('ending'), canvas=document.querySelector('canvas'), ctx=canvas.getContext('2d');
const photo=new Image(); photo.src=past.image;
const seaPhoto=new Image(); seaPhoto.src='../assets/sea-water.jpg';
const backdrop=new Image(); backdrop.src=past.backdrop;
const loaded=Promise.all([photo.decode(),backdrop.decode(),seaPhoto.decode()]);
const u=(180+past.longitude)/360, v=(90-past.latitude)/180;
point.style.left=u*100+'%'; point.style.top=v*100+'%';
sheet.style.transformOrigin=u*100+'% '+v*100+'%';
intro.textContent=past.intro; el('legend').textContent=past.map; ending.textContent=past.cake;
const ms=past.ms, wait=t=>new Promise(r=>setTimeout(r,t));
const system=matchMedia('(prefers-reduced-motion:reduce)');
function quiet(){
  try{return system.matches||['pause','reduce'].some(k=>localStorage.getItem('forest-'+k)==='true')}catch{return system.matches}
}
document.documentElement.classList.toggle('reduced',quiet());
async function fade(node,to,time){
  const from=getComputedStyle(node).opacity;
  node.style.opacity=to;
  await node.animate([{opacity:from},{opacity:to}],{duration:quiet()?160:time,easing:'ease-in-out'}).finished;
}
async function introduce(){
  await fade(intro,1,ms.intro); await wait(ms.read);
  await Promise.all([fade(atlas,1,ms.map),fade(intro,0,ms.map)]);
  await loaded; point.disabled=false;
}
const scene = document.querySelector('main');
function enter(state) { scene.dataset.state = state; }
enter(past.states.map);
let zoom=0, wave=1, active=false, seaOnly=false;
const smooth=t=>t*t*(3-2*t);
function draw(time){
  const w=innerWidth,h=innerHeight,ratio=Math.min(devicePixelRatio,1.5);
  if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  }
  ctx.setTransform(ratio,0,0,ratio,0,0);
  const iw=photo.naturalWidth,ih=photo.naturalHeight;
  const cover=Math.max(w/iw,h/ih);
  const scale=cover*(1+zoom*.08);
  const dw=iw*scale,dh=ih*scale;
  const x=(w-dw)/2,y=(h-dh)/2;
  ctx.fillStyle='#17232a';ctx.fillRect(0,0,w,h);
  if(seaOnly){
    const sw=seaPhoto.naturalWidth, sh=seaPhoto.naturalHeight;
    const seaScale=Math.max(w/sw,h/sh);
    const seaWidth=sw*seaScale, seaHeight=sh*seaScale;
    ctx.drawImage(seaPhoto,0,0,sw,sh,(w-seaWidth)/2,(h-seaHeight)/2,seaWidth,seaHeight);
  } else {
    ctx.drawImage(photo,x,y,dw,dh);
  }
  if(wave>0&&!quiet()){
    const t=time/1000;
    for(let row=0;row<h;row+=3){
      const d=row/h;
      const dy=wave*(2*Math.sin(d*12-t*.8)+d*2*Math.sin(d*51+t*1.15));
      const dx=wave*(2+d*3)*Math.sin(d*21+t*.69);
      ctx.drawImage(photo,(-x-dx)/scale,(row-y-dy)/scale,w/scale,3/scale,0,row,w,3);
    }
  }
}
function paint(t){draw(t);if(active)requestAnimationFrame(paint)}
function tween(duration,change){
  const start=performance.now();
  return new Promise(done=>{function tick(now){const t=Math.min(1,(now-start)/duration);change(smooth(t));if(t===1)done();else requestAnimationFrame(tick)}requestAnimationFrame(tick)});
}
point.onclick=async()=>{
  if (point.disabled || scene.dataset.state !== past.states.map) return;
  point.disabled = true;
  enter(past.states.zooming);
  siteSound.cue('ocean');
  const pin = point.getBoundingClientRect();
  const map = sheet.getBoundingClientRect();
  sheet.style.transformOrigin = ((pin.left + pin.width/2 - map.left)/map.width*100) + '% ' +
    ((pin.top + pin.height/2 - map.top)/map.height*100) + '%';
  const duration = quiet() ? 220 : ms.approach;
  oceanScreen.style.opacity = 0;
  oceanScreen.hidden = false;
  await Promise.all([
    fade(el('legend'), 0, 400),
    sheet.animate([{transform:'scale(1)'},{transform:quiet()?'scale(1.015)':'scale(8)'}],
      {duration, easing:'ease-in-out', fill:'forwards'}).finished,
    (async () => {
      await wait(duration * .5);
      await fade(oceanScreen, 1, duration * .5);
    })()
  ]);
  atlas.hidden = true;
  enter(past.states.ocean);
  await wait(Math.max(past.oceanMinDuration, ms.sea));
  enter(past.states.cake);
  canvas.hidden = false;
  canvas.style.opacity = 1;
  draw(performance.now());
  await fade(oceanScreen, 0, ms.settle);
  oceanScreen.hidden = true;
  active = !quiet();
  if (active) requestAnimationFrame(paint);
  if(quiet()){
    wave=0;const still=document.createElement('canvas');still.width=canvas.width;still.height=canvas.height;still.getContext('2d').drawImage(canvas,0,0);canvas.after(still);still.style.opacity=1;
    zoom=1;draw(0);await fade(still,0,160);still.remove();
  }else{
    await tween(ms.settle,t=>wave=1-t);
    await tween(ms.reveal,t=>zoom=t);
  }
  active=false;zoom=1;wave=0;draw(0);
  await fade(ending,1,ms.text);
  // A burst of taps during the reveal must end before another tap can advance.
  let lastTap=performance.now();
  const mark=()=>{lastTap=performance.now()};
  document.addEventListener('pointerdown',mark,true);
  do{await wait(450)}while(performance.now()-lastTap<430);
  document.removeEventListener('pointerdown',mark,true);ending.disabled=false;
};
ending.onclick = async () => {
  if (ending.disabled) return;
  ending.disabled = true;
  const frame = document.createElement('iframe');
  frame.name = 'linbao-story';
  frame.title = '写给未来的你';
  frame.className = 'winter-entry';
  frame.inert = true;
  const ready = new Promise(resolve => {
    function onReady(event) {
      if (event.source !== frame.contentWindow || event.data !== 'winter-painted') return;
      window.removeEventListener('message', onReady);
      resolve();
    }
    window.addEventListener('message', onReady);
  });
  frame.src = past.next;
  scene.append(frame);
  await ready;
  enter(past.states.futureQuestion);
  await fade(frame, 1, ms.exit);
  frame.inert = false;
  frame.focus();
};
addEventListener('resize',()=>{if(photo.complete&&zoom===1)draw(0)});
addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
introduce();
