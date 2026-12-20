'use strict';
const el = id => document.getElementById(id);
const query = new URLSearchParams(location.search);
let zh = query.has('lang') ? query.get('lang') === 'zh' : navigator.language.startsWith('zh');
let near = query.get('view') === 'detail';
let mobile = innerWidth < 600;
const t = (en, cn) => zh ? cn : en;
const blue = '#007abb', sky = '#2faee2', wine = '#9f2951', gold = '#dc9115';
const ink = '#172f43', muted = '#476177', fine = '#d8e8f2';
const align = v => Math.round(v * 100) / 100;
const signed = (v,d=2) => (v > 0 ? '+' : '') + v.toFixed(d).replace('-', '−');
const clamp = (v,lo,hi) => Math.max(lo, Math.min(v,hi));
const line = (x1,y1,x2,y2,stroke=fine,w=1,dash='') =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${w}" stroke-dasharray="${dash || 'none'}"/>`;
const txt = (x,y,s,color=muted,anchor='middle',size=14,weight=500) =>
  `<text x="${x}" y="${y}" fill="${color}" text-anchor="${anchor}" font-size="${size}" font-weight="${weight}">${s}</text>`;
const path = (points,stroke,w=1.5,fill='none',extra='') =>
  `<path d="M${points.map(p=>p.map(align).join(',')).join(' L')}" stroke="${stroke}" stroke-width="${w}" fill="${fill}" stroke-linejoin="round" stroke-linecap="round" ${extra}/>`;
const circle = (x,y,r,color,stroke='none',w=1) =>
  `<circle cx="${align(x)}" cy="${align(y)}" r="${r}" fill="${color}" stroke="${stroke}" stroke-width="${w}"/>`;
const wrap = (w,h,art,alt) =>
  `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${alt}" viewBox="0 0 ${w} ${h}">${art}</svg>`;
const defs = `<defs>
 <pattern id="paper" width="24" height="24" patternUnits="userSpaceOnUse">
  <path d="M0 24V0H24" fill="none" stroke="#dfecf4" stroke-width=".85"/>
 </pattern>
 <linearGradient id="glass" x1="0" x2="1" y1="0.2" y2=".65">
  <stop stop-color="#90d2f1"/><stop offset=".22" stop-color="#e8faff"/><stop offset=".52" stop-color="#94dcff"/><stop offset=".8" stop-color="#d4f4ff"/><stop offset="1" stop-color="#5faed9"/>
 </linearGradient>
 <linearGradient id="glass2" x1="0" x2="1" y1="0" y2=".5">
  <stop stop-color="#edbad0"/><stop offset=".38" stop-color="#fff7fa"/><stop offset=".8" stop-color="#ffd4df"/><stop offset="1" stop-color="#dc86a2"/>
 </linearGradient>
 <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><path d="M1 0V6" stroke="#516d7e" stroke-width="2"/></pattern>
</defs>`;
function benchBase(w,h,y){
  return defs + `<rect x="0" y="0" width="${w}" height="${h}" fill="url(#paper)" rx="10"/>` +
    line(0,y,w,y,'#7898ab',1.1,'7 6');
}
function sensor(x,y1,y2){
  return `<rect x="${x}" y="${y1}" width="8" height="${y2-y1}" fill="url(#hatch)"/>` +
    line(x,y1,x,y2,ink,2);
}
function beam(rays, main, color=blue) {
  const a=rays[0], b=rays[rays.length-1];
  return path([...a,...b.slice().reverse()],'none',0,color,'opacity=".085"')+
    rays.map((r,i)=>path(r,i===main?gold:color,i===main?2:1.25,'none',
      'opacity="'+(i===main||i===0||i===rays.length-1?1:.52)+'"')).join('');
}
function plot(id,w,h,art){
  el(id).innerHTML = wrap(w,h,art,el(id==='bench'?'traceTitle':id==='detail'?'chart2':'chart1').textContent);
}
function metric(title,value,unit='',cls=''){
  return `<div><dt>${title}</dt><dd class="${cls}">${value}<small>${unit}</small></dd></div>`;
}
function legend(...items) {
  return items.map(([color,name,style=''])=>`<span><i style="--c:${color}" class="${style}"></i>${name}</span>`).join('');
}
function icon(name){
  const d={save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',share:'M9 15l6-6M10 6l2-2a5 5 0 1 1 7 7l-2 2M14 18l-2 2a5 5 0 1 1-7-7l2-2',
    reset:'M4 4v6h6M4 10a8.5 8.5 0 1 1 1.6 7',play:'M6 3v18l14-9Z',pause:'M6 4h3v16H6zM15 4h3v16h-3z',
    focus:'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0'}[name];
  return `<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" fill="${['play','pause'].includes(name)?'currentColor':'none'}"><path d="${d}"/></svg>`;
}
function control(place, id, label, min, max, step, presets=[]) {
  const choices=presets.map(([value,text,c])=>`<button data-value="${value}">${c?'<i class="dot" style="--c:'+c+'"></i>':''}${text}</button>`).join('');
  el(place).innerHTML=`<div class="input-title"><label for="${id}">${label}</label><output for="${id}" id="${id}Out"></output></div>
   <input type="range" id="${id}" min="${min}" max="${max}" step="${step}">
   ${choices?'<div class="presets">'+choices+'</div>':'<div class="ticks"><span>'+min+'</span><span>'+max+'</span></div>'}`;
  el(id).oninput=e=>change(id,Number(e.target.value));
  el(place).querySelectorAll('button').forEach(b=>b.onclick=()=>change(id,Number(b.dataset.value)));
}
function read(id,value,text) {
  const node=el(id);
  node.value=value;
  node.style.setProperty('--progress', (value-node.min)/(node.max-node.min)*100+'%');
  el(id+'Out').value=text;
  node.setAttribute('aria-valuetext',text);
  node.parentNode.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',Math.abs(Number(b.dataset.value)-value)<1e-7));
}
function param(key,fallback,min,max){
  const v=query.get(key);
  return v!==null && v.trim() && Number.isFinite(Number(v)) ? clamp(Number(v),min,max) : fallback;
}
function download(name,head,rows){
  const csv=[head,...rows.map(r=>r.join(','))].join('\n')+'\n';
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
  const a=document.createElement('a');
  a.href=url; a.download=name+'.csv'; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function chartInput(map) {
  const box=el('interactive');
  const set=e=>{
    const area=box.firstElementChild.getBoundingClientRect();
    map(clamp((e.clientX-area.left)/area.width,0,1));
  };
  box.onpointerdown=e=>{box.setPointerCapture(e.pointerId); set(e);};
  box.onpointermove=e=>{if(box.hasPointerCapture(e.pointerId))set(e);};
}
function startLab(isZoom) {
  document.documentElement.lang=zh?'zh-CN':'en';
  el('sibling').href='https://richard-2718.github.io/'+(isZoom?'singlet-ray-tracer':'finite-conjugate-zoom')+'/?lang='+(zh?'zh':'en');
  el('sibling').textContent=isZoom?t('Singlet lab ↗','单片镜实验 ↗'):t('Zoom lab ↗','变焦实验 ↗');
  el('lang').textContent=zh?'English':'中文';
  el('lang').onclick=()=>{zh=!zh;init();};
  el('csv').innerHTML=icon('save')+t('Export CSV','导出 CSV');
  el('share').innerHTML=icon('share')+t('Copy link','复制链接');
  el('share').onclick=async()=>{
    const url=new URL(location.href);
    const data=Object.fromEntries(Object.entries(state).map(([k,v])=>[k,Number(v.toFixed(7))]));
    url.search=new URLSearchParams({...data,lang:zh?'zh':'en',view:near?'detail':'full'});
    try {await navigator.clipboard.writeText(url.href);
      el('share').textContent=t('Link copied','已复制');
      setTimeout(()=>el('share').innerHTML=icon('share')+t('Copy link','复制链接'),1800);
    } catch {window.prompt(t('Copy these settings','复制当前参数链接'),url.href);}
  };
  el('adjust').textContent=t('Parameters','参数调节');
  el('reset').innerHTML=icon('reset')+t('Reset','重置');
  el('reset').onclick=()=>{state={...defaults};near=false;init();};
  el('traceTitle').textContent=t('Ray diagram','光路图');
  el('wide').textContent=t('Full path','完整光路');
  el('near').textContent=isZoom?t('Lens groups','镜组特写'):t('Lens detail','镜片特写');
  el('wide').onclick=()=>{near=false;render();};
  el('near').onclick=()=>{near=true;render();};
  el('about').textContent=t('Model and assumptions','模型与适用范围');
}
function viewSwitch(){
  el('wide').setAttribute('aria-pressed',!near);
  el('near').setAttribute('aria-pressed',near);
}
window.addEventListener('resize',()=>{const m=innerWidth<600;if(m!==mobile){mobile=m;render();}});
function axes(xmin,xmax,ymin,ymax,xTicks,yTicks,xlabel,ylabel) {
  const w=mobile?400:560, h=mobile?236:246, left=52, right=w-24, top=32, bottom=h-46;
  const x=v=>left+(v-xmin)/(xmax-xmin)*(right-left);
  const y=v=>bottom-(v-ymin)/(ymax-ymin)*(bottom-top);
  let art=txt(5,15,ylabel,muted,'start',13)+txt((left+right)/2,h-3,xlabel,muted,'middle',13);
  for (const v of xTicks) art+=line(x(v),top,x(v),bottom)+txt(x(v),bottom+20,v,muted,'middle',13);
  for (const v of yTicks) art+=line(left,y(v),right,y(v))+txt(left-8,y(v)+4,v,muted,'end',13);
  art+=line(left,top,left,bottom,'#9fbace')+line(left,bottom,right,bottom,'#9fbace');
  const pick=ratio=>xmin+(xmax-xmin)*clamp((w*ratio-left)/(right-left),0,1);
  return {w,h,left,right,top,bottom,x,y,art,pick};
}
function ruler(x, from, to, step, baseline, size=13){
  let art=line(x(from),baseline,x(to),baseline,'#94adbe');
  const count=Math.round((to-from)/step*5);
  for(let i=0;i<=count;i++){
    const z=from+i*step/5;
    art+=line(x(z),baseline,x(z),baseline+(i%5?4:9),'#94adbe');
    if(i%5===0)art+=txt(x(z),baseline+size+13,z,muted,'middle',size);
  }
  return art;
}
