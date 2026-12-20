'use strict';
const defaults={height:12,diameter:18,wavelength:546.1,offset:0,count:1024};
const counts=[256,1024,4096];
const n=Number(query.get('count'));
let state={height:param('height',12,0,20),diameter:param('diameter',18,4,20),
  wavelength:param('wavelength',546.1,450,680),offset:param('offset',0,-8,4),
  count:counts.includes(n)?n:1024};
let solution,chart;
function init(){
  startLab(false);
  el('title').textContent=t('Singlet ray tracer','单片透镜光线追迹');
  el('summary').textContent=t('Trace light through a biconvex lens and find the sensor position that gives the smallest RMS spot.','追踪光线穿过双凸透镜的路径，寻找均方根光斑半径最小的传感器位置。');
  el('chart1').textContent=t('Through-focus curve','离焦曲线');
  el('chart2').textContent=t('Spot diagram','点列图');
  el('key1').innerHTML=legend([blue,t('Current','当前值'),'circle'],[wine,t('Minimum','最小值'),'circle']);
  el('key2').innerHTML='<label>'+t('Rays ','光线数 ')+'<select id="count">'+counts.map(v=>'<option>'+v+'</option>').join('')+'</select></label>';
  el('count').value=state.count;
  el('count').onchange=e=>change('count',Number(e.target.value));
  el('model').innerHTML='<p>'+t('A point 144 mm in front of the first surface illuminates a stop 3 mm before the glass. The N-BK7 lens has radii +48 and −48 mm, a center thickness of 6 mm and a clear diameter of 25 mm. Sensor offset is measured from the paraxial image plane at 546.1 nm.','物点在第一面前方 144 mm，光阑在第一面前方 3 mm。N-BK7 透镜两面半径为 +48 和 −48 mm，中心厚度 6 mm，通光直径 25 mm。传感器偏移以 546.1 nm 下的近轴像面为零点。')+
    '</p><p>'+t('The side view traces 11 meridional rays. The spot diagram uses equal-area pupil samples and a circle at the RMS radius about the centroid. Best focus minimizes geometric RMS radius for one field point and wavelength. The model omits diffraction, coatings and manufacturing errors.','侧视图追踪 11 条子午光线，点列图按光瞳等面积采样。虚线圆以光斑质心为圆心，半径等于均方根半径。最佳焦面仅针对当前物点和波长。模型忽略衍射、镀膜和制造误差。')+
    ' <a href="https://media.schott.com/api/public/content/41e799d0bf874807a0bb8e702fbb75b5">SCHOTT N-BK7</a></p>';
  control('first','wavelength',t('Wavelength','波长'),450,680,.1,[[486.1,'486.1','#0079cd'],[546.1,'546.1','#008b81'],[656.3,'656.3',wine]]);
  control('second','height',t('Object height','物高'),0,20,.1);
  control('third','diameter',t('Stop diameter','光阑直径'),4,20,.1);
  control('fourth','offset',t('Sensor offset','传感器偏移'),-8,4,.001);
  el('run').onclick=()=>change('offset',Math.abs(solution.bestOffset-state.offset)<1e-7?0:solution.bestOffset);
  el('csv').onclick=()=>{
    const {height,diameter,wavelength,offset}=state;
    const data=solution.spots.map(([x,y],i)=>[i+1,x.toFixed(7),y.toFixed(7),height,diameter,wavelength,offset.toFixed(7)]);
    download('spot-diagram','sample,dx_um,dy_um,object_height_mm,stop_mm,wavelength_nm,sensor_offset_mm',data);
  };
  chartInput(r=>change('offset',Number(chart.pick(r).toFixed(3))));
  render();
}
function change(id,value){state[id]=value;render();}
function opticalView(m,color){
  const w=mobile?500:840,h=mobile?316:322,mid=near?160:166;
  const sy=near?8.8:6.15, sx=near?sy:(w-72)/230;
  const x=z=>near?w/2+(z-3)*sx:29+(z+144)*sx;
  const y=v=>mid-v*sy;
  let art=benchBase(w,h,mid);
  const fs=mobile?17:14;
  const g=Singlet.geometry;
  const cap=Array.from({length:81},(_,i)=>{
    const yy=g.radius*(i/40-1);
    return [g.r1-Math.sqrt(g.r1*g.r1-yy*yy),yy];
  });
  const lens=[...cap,...cap.slice().reverse().map(([z,v])=>[6-z,v]),cap[0]];
  art+=path(lens.map(([z,v])=>[x(z),y(v)]),'#167ca7',1.65,'url(#glass)');
  art+=line(x(3),y(12.5),x(3),y(-12.5),'#5199b8',1,'3 3');
  const rays=m.rays.map(r=>r.map(([z,v])=>[x(z),y(v)]));
  if(near) for(const ray of rays){
    for(const [i,j,edge] of [[0,1,0],[4,3,w]]){
      const [a,b]=ray[i],[c,d]=ray[j];
      ray[i]=[edge,b+(d-b)*(edge-a)/(c-a)];
    }
  }
  art+=beam(rays,5,color);
  const stopX=x(g.stopZ);
  for(const sign of [-1,1]){
    const y0=y(sign*state.diameter/2);
    art+=line(stopX,y0,stopX,y(sign*(near?13:15)),ink,4)+line(stopX-4,y0,stopX+4,y0,ink,2);
  }
  const labelY=near?26:38;
  art+=txt(stopX-14,labelY,t('Stop','光阑'),ink,'end',fs,620)+
       txt(x(3)+8,labelY,'N-BK7',blue,'start',fs,660);
  if(!near){
    const s=x(m.imageZ),o=x(-144),v=y(state.height);
    art+=line(o,mid,o,v,ink,2.7)+circle(o,v,4.6,ink,'white',1.2);
    art+=txt(o-9,26,t('Object','物面'),ink,'start',fs,610);
    art+=line(x(m.referenceZ),mid-93,x(m.referenceZ),mid+93,wine,1.2,'4 5');
    art+=sensor(s,mid-95,mid+95);
    art+=txt(s+10,53,t('Sensor','传感器'),ink,'end',fs,610);
    art+=circle(s,y(m.cy),4.1,wine,'white',1.2);
    art+=ruler(x,mobile?-120:-140,80,mobile?40:20,h-38,fs-1);
  }else{
    const limit=mobile?20:40;
    art+=ruler(x,-limit,limit,10,h-38,fs-1);
  }
  plot('bench',w,h,art);
  el('key').innerHTML=legend([color,t('Meridional rays','子午光线')],[gold,t('Chief ray','主光线')],
    ...(near?[]:[[wine,t('Reference plane','参考像面'),'dash']]));
  el('note').textContent=near?t('Equal scales · mm','等比例 · mm'):t('Axial scale in mm · Height exaggerated','横轴单位 mm · 纵向放大');
}
function focusPlot(m){
  const top=Math.max(m.curve[0][1],m.curve.at(-1)[1]);
  const factor=10**Math.floor(Math.log10(top/4));
  const step=[1,1.25,1.5,2,2.5,3,4,5,6,7,8,9,10].find(a=>a*factor>=top/4)*factor;
  chart=axes(-8,4,0,step*4,[-8,-6,-4,-2,0,2,4],[0,step,step*2,step*3,step*4],
    t('Sensor offset (mm)','传感器偏移 (mm)'),t('RMS radius (µm)','RMS 半径 (µm)'));
  const {x,y,w,h,bottom}=chart;
  const points=m.curve.map(([a,b])=>[x(a),y(b)]);
  let art=chart.art+path([[x(-8),bottom],...points,[x(4),bottom]],'none',0,'#e6f6ff')+
    path(points,blue,2.4)+line(x(m.bestOffset),y(m.bestRms),x(m.bestOffset),bottom,wine,1.5,'4 3')+
    line(x(state.offset),y(m.rms),x(state.offset),bottom,blue,1.5,'4 3')+
    circle(x(m.bestOffset),y(m.bestRms),6.4,wine,'white',1.2)+circle(x(state.offset),y(m.rms),4.1,blue,'white',1.5);
  plot('interactive',w,h,art);
  el('caption1').textContent=t('Drag on the curve to move the sensor. Minimum RMS radius is ','沿曲线拖动即可移动传感器。最小 RMS 半径为 ')+m.bestRms.toFixed(2)+
    t(' µm at ',' µm，对应偏移量为 ')+signed(m.bestOffset,3)+t(' mm.',' mm。');
}
function spotPlot(m,color){
  const w=mobile?392:500,h=248,mid=122,cx=w*.38,R=104;
  const reach=m.spots.reduce((a,[x,y])=>Math.max(a,Math.abs(x),Math.abs(y)),0);
  const base=10**Math.floor(Math.log10(reach));
  const radius=Math.ceil(reach*1.05/base*4)*base/4, scale=R/radius;
  let art='';
  for(let i=-2;i<=2;i++){
    const d=i*R/2;
    art+=line(cx-R,mid+d,cx+R,mid+d,i===0?'#9bb2c3':fine)+line(cx+d,mid-R,cx+d,mid+R,i===0?'#9bb2c3':fine);
  }
  const points=m.spots.map(([u,v])=>'M'+align(cx+u*scale)+' '+align(mid-v*scale)+'h.01').join(' ');
  art+='<path d="'+points+'" fill="none" stroke="'+color+'" stroke-width="'+(state.count===4096?1.45:2.5)+'" stroke-linecap="round" opacity=".78"/>';
  art+='<circle cx="'+cx+'" cy="'+mid+'" r="'+(m.rms*scale)+'" stroke="'+wine+'" stroke-width="1.65" stroke-dasharray="5 3" fill="none"/>';
  art+=circle(cx,mid,2.7,ink,'white',1);
  const x=cx+R+20;
  art+=txt(x,53,t('RMS radius','RMS 半径'),muted,'start',13)+txt(x,78,m.rms.toFixed(2)+' µm',wine,'start',mobile?15:18,650);
  art+=txt(x,118,t('Centroid y','质心 y'),muted,'start',13)+txt(x,141,m.cy.toFixed(3)+' mm',ink,'start',mobile?15:18,620);
  art+=line(x,182,x+R*.7,182,ink,2.2)+line(x,177,x,187,ink,1.8)+line(x+R*.7,177,x+R*.7,187,ink,1.8);
  art+=txt(x,205,Number((radius*.7).toPrecision(4))+' µm',ink,'start',14);
  art+=txt(cx,244,t('Relative to centroid','相对质心坐标'),muted,'middle',13);
  plot('detail',w,h,art);
  el('caption2').textContent=t('The dashed circle shows the RMS radius. The view auto-scales to the outermost sampled rays.','虚线圆表示 RMS 半径。点列图会随光斑大小自动缩放，比较时请看比例尺。');
}
function render(){
  viewSwitch();
  const m=solution=Singlet.solve(state);
  const {wavelength,height,diameter,offset}=state;
  const color=wavelength<495?'#0779d0':wavelength<570?'#00847d':wavelength<620?'#bc6910':'#aa2645';
  read('wavelength',wavelength,wavelength.toFixed(1)+' nm');read('diameter',diameter,diameter.toFixed(1)+' mm');
  read('height',height,height.toFixed(1)+' mm');read('offset',offset,signed(offset,3)+' mm');
  el('readings').innerHTML=metric(t('RMS radius','RMS 半径'),m.rms.toFixed(2),'µm','blue')+
    metric(t('Refractive index','折射率'),m.index.toFixed(5))+
    metric(t('Focal length','等效焦距'),m.efl.toFixed(2),'mm')+
    metric(t('Best offset','最佳偏移'),signed(m.bestOffset,3),'mm','wine');
  el('run').innerHTML=icon('focus')+(Math.abs(offset-m.bestOffset)<1e-7?t('Return to reference','回到参考像面'):t('Find best focus','一键对焦'));
  opticalView(m,color);focusPlot(m);spotPlot(m,color);
}
init();
