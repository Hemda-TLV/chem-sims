
"use strict";

const flame = document.getElementById("flame");
const spectrum = document.getElementById("spectrum");
const heightLock = document.getElementById("height-lock");
const selector = document.getElementById("species");
const compare = document.getElementById("compare");
const speciesNames = {fuel:"CH₄", oxygen:"O₂", nitrogen:"N₂", soot:"פיח", co:"CO", co2:"CO₂", water:"H₂O", ch:"CH*", c2:"C₂*", oh:"OH*"};
const gasMapCeilings = {fuel:1, oxygen:.21, nitrogen:.79, co:.12, co2:.22, water:.36};
const bounds = {x: 22, bottom: -5, top: 50};
let fitScale=false;
function updateBounds(){
 const top=fitScale?Math.max(50,Math.ceil(Math.max(flameHeight,reference?.flameHeight||0,point?.z||0)*1.15/10)*10):50;
 bounds.top=top; bounds.x=22*(top+5)/55;
}
const ambient = 22;
const heatScalePeak = 2100;
const colors = {cyan:"#8ce5dc", blue:"#9bbaff", gold:"#ffc376", pink:"#eea5ce", gray:"#b6c4c6", white:"#f3f5f1"};
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const bell = v => Math.exp(-v*v/2);
const mix = (a,b,t) => a + (b-a)*t;

let mode = "light";
let point = null;
let reference = null;
let geometry;
const gasOrder = ["co2","water","co","oxygen","fuel","nitrogen"];
const rasters = new Map();

function streamFunction(x,z) {
  const rise = 1/(1+Math.exp(-(z-8)/5));
  const width = 2.7 + .122*(z-bounds.bottom);
  return (.12+.88*rise)*width*width*(1-bell(x/width));
}

function convection(x,z) {
  const rise = 1/(1+Math.exp(-(z-8)/5));
  const width = 2.7 + .122*(z-bounds.bottom);
  const up = (.12+.88*rise)*bell(x/width);
  const across = Math.abs(x) < .01 ? 0 : -(streamFunction(x,z+.04)-streamFunction(x,z-.04))/(.08*x);
  return [across, up + .5*Math.min(2,jetSpeed)*bell(x/(burnerRadius+.11*Math.max(0,z)))*Math.exp(-Math.max(0,z)/20)];
}

function thermalEmission(wavelength, heat) {
  const temperature = heat + 273.15;
  const referenceTemperature = 1800;
  return (700/wavelength)**6 * Math.expm1(14387769/(700*referenceTemperature)) /
    Math.expm1(14387769/(wavelength*temperature));
}

function chemistryMarkup(entries,compact=false) {
  return entries.map(({title,description,equation})=>
    '<li>'+(title ? '<strong>'+title+'</strong>' : "")+
    (equation ? '<bdi class="equation" dir="ltr">'+equation.split(" ").map(term=>"<span>"+term+"</span>").join(" ")+'</bdi>' : "")+
    (description && (!compact || !equation) ? '<p>'+description+'</p>' : "")+'</li>'
  ).join("");
}

function readProbe(location,id,color) {
  if (!validModel()) return {location,id,color,reading:null,gases:null,zone:"מחוץ לטווח המודל",description:"שנו את קצב ההזנה כדי להציג אומדן ללהבה.",condition:conditionText(),processes:{main:[],optical:[]},entries:{main:[],optical:[]}};
  const reading=sample(location.x,location.z);
  const gases=gasFractions(reading);
  const [zone,description]=zoneText(reading,gases,location.z);
  const processes=reactionsAt(reading,gases,location.z);
  return {location,id,color,reading,gases,zone,description,condition:conditionText(),processes,entries:processes};
}
function referenceProbe(){return reference?.probe ?? null;}
function scaleColor(stops,t) {
  const k = clamp(t)*(stops.length-1);
  const lo = Math.min(stops.length-2,Math.floor(k));
  return stops[lo].map((v,i)=>Math.round(mix(v,stops[lo+1][i],k-lo)));
}

const background = [11,17,22];
const heatColors = [background,[39,49,109],[111,49,120],[197,58,73],[245,143,66],[255,243,161]];
const speciesColors = [background,[19,52,69],[22,91,106],[38,145,140],[142,222,197],[246,250,191]];

function apparentColor(x,z) {
  // Same local emissions and line-of-sight integration; display-only tone mapping.
  // Cyan/violet balance is an illustrative camera-like mapping, not a calibrated RGB spectrum.
  let gold=0, red=0, innerBlue=0, outerBlue=0;
  for(let y=.175;y<15.2;y+=.35){
    const d=sample(Math.hypot(x,y),z);
    gold+=d.soot*thermalEmission(610,d.heat)*.70;
    red+=d.soot*thermalEmission(680,d.heat)*.70;
    const blue=(d.ch*.82+d.c2*.28+d.hblue*.60)*.70;
    const innerFraction=d.inner/Math.max(1e-9,d.inner+d.outer);
    innerBlue+=blue*innerFraction;
    outerBlue+=blue*(1-innerFraction);
  }
  const warm=1-Math.exp(-gold*2.2), glow=1-Math.exp(-red*1.35);
  const white=warm**3.4;
  const inner=(1-Math.exp(-innerBlue*1.8))*(1-.93*warm);
  const outer=(1-Math.exp(-outerBlue*.27))*(1-.95*warm);
  // Soft, saturated blue-violet envelope, stronger cyan reaction front, warm-white soot.
  return [clamp(11+glow*244+inner*24+outer*69,0,255),
    clamp(17+warm*151+glow*16+white*72+inner*213+outer*52,0,255),
    clamp(22+warm**2*99+white*106+inner*240+outer*167,0,255)];
}

function getRaster() {
  const key = mode === "species" ? selector.value : mode;
  if (rasters.has(key)) return rasters.get(key);
  const raster = document.createElement("canvas");
  raster.width = 208;
  raster.height = 226;
  const ctx = raster.getContext("2d");
  const image = ctx.createImageData(raster.width,raster.height);
  for (let j=0;j<raster.height;j++) {
    const z = mix(bounds.top,bounds.bottom,j/(raster.height-1));
    for (let i=0;i<Math.ceil(raster.width/2);i++) {
      const x = mix(-bounds.x,bounds.x,i/(raster.width-1));
      const d = sample(x,z);
      let rgb;
      if (mode === "light") rgb = apparentColor(x,z);
      else if (mode === "heat") rgb = scaleColor(heatColors,(d.heat-ambient)/(heatScalePeak-ambient));
      else if (mode === "species") {
        const species = selector.value;
        const fraction = gasMapCeilings[species] ? gasFractions(d)[species]/gasMapCeilings[species] : d[species];
        rgb = scaleColor(speciesColors,Math.sqrt(fraction));
      }
      else rgb = scaleColor([background,[23,47,53],[31,76,68]],d.reaction*.38);
      image.data.set([...rgb,255],4*(j*raster.width+i));
      image.data.set([...rgb,255],4*(j*raster.width+(raster.width-1-i)));
    }
  }
  ctx.putImageData(image,0,0);
  rasters.set(key,raster);
  return raster;
}

function prepare(canvas) {
  const {width,height} = canvas.getBoundingClientRect();
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(width*ratio);
  canvas.height = Math.round(height*ratio);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(ratio,0,0,ratio,0,0);
  return {ctx,width,height};
}

function arrow(ctx,x,y,dx,dy,color) {
  if (Math.hypot(dx,dy)<2) return;
  const tipX = x+dx, tipY = y+dy, a = Math.atan2(dy,dx), head = 4.5;
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.moveTo(x,y); ctx.lineTo(tipX,tipY);
  ctx.lineTo(tipX-head*Math.cos(a-.56),tipY-head*Math.sin(a-.56));
  ctx.moveTo(tipX,tipY);
  ctx.lineTo(tipX-head*Math.cos(a+.56),tipY-head*Math.sin(a+.56));
  ctx.stroke();
}

function drawFlame() {
  const {ctx,width,height} = prepare(flame);
  const scale = Math.min((width-47)/(2*bounds.x),(height-38)/(bounds.top-bounds.bottom));
  const left = (width-2*bounds.x*scale)/2;
  const top = (height-(bounds.top-bounds.bottom)*scale)/2-3;
  const plotWidth = 2*bounds.x*scale, plotHeight = (bounds.top-bounds.bottom)*scale;
  const X = x => left+(x+bounds.x)*scale;
  const Y = z => top+(bounds.top-z)*scale;
  geometry = {X,Y,scale};
  if (!validModel()) {
    ctx.fillStyle="#0b1116";ctx.fillRect(0,0,width,height);ctx.fillStyle=colors.gold;ctx.font="15px Arial";ctx.textAlign="center";
    ctx.fillText("קצב ההזנה מחוץ לטווח ההדמיה",width/2,height/2-8);ctx.fillStyle=colors.gray;ctx.font="13px Arial";ctx.fillText("שנו את ההזנה. הנתונים המחושבים נשמרים.",width/2,height/2+17);return;
  }
  ctx.drawImage(getRaster(),left,top,plotWidth,plotHeight);
  ctx.strokeStyle = "#50646d50";
  ctx.fillStyle = colors.gray;
  ctx.lineWidth = 1;
  ctx.font = "12px Arial";
  ctx.textAlign = "right";
  const tick=Math.max(10,Math.ceil(bounds.top/80)*10);
  for (let z=0;z<=bounds.top;z+=tick/2) {
    ctx.beginPath(); ctx.moveTo(left-5,Y(z)); ctx.lineTo(left,Y(z)); ctx.stroke();
    if (z%tick===0) ctx.fillText(String(z),left-8,Y(z)+4);
  }
  ctx.fillText("מ״מ",left-18,top-7);
  if (mode!=="light" && lit>.001) {
    ctx.lineWidth=1.15;
    ctx.strokeStyle="#e7f0ee8a";
    ctx.setLineDash([3,4]);
    if(outerWeight>.08){ctx.beginPath();
    for (let z=0;z<Math.min(flameHeight,bounds.top);z+=Math.max(.28,bounds.top/300)) ctx.lineTo(X(reactionRadius(z)),Y(z));
    if(flameHeight<=bounds.top)ctx.lineTo(X(0),Y(flameHeight));else ctx.moveTo(X(-reactionRadius(bounds.top)),Y(bounds.top));
    for (let z=Math.min(flameHeight,bounds.top);z>=0;z-=Math.max(.28,bounds.top/300)) ctx.lineTo(X(-reactionRadius(z)),Y(z));
    ctx.stroke();}
    if(premix>.12){ctx.strokeStyle="#9bbaff";ctx.beginPath();ctx.moveTo(X(-burnerRadius),Y(0));ctx.lineTo(X(0),Y(coneHeight));ctx.lineTo(X(burnerRadius),Y(0));ctx.stroke();}
    ctx.setLineDash([]);
  }
  if (mode==="flow") {
    ctx.lineWidth=1.3;
    for (let z=1;z<=Math.min(bounds.top-3,flameHeight+10);z+=Math.max(5,bounds.top/16)) {
      for (let x=-17;x<=17;x+=3.4) {
        const [across,up] = convection(x,z);
        arrow(ctx,X(x),Y(z),scale*4.1*across,-scale*4.1*up,"#a8bbcaad");
      }
    }
    for (let z=4;outerWeight>.08 && z<Math.min(flameHeight-1,bounds.top);z+=Math.max(2,flameHeight/6)) {
      for (const side of [-1,1]) {
        const r = reactionRadius(z);
        const dz = .2;
        const slope = (reactionRadius(z+dz)-reactionRadius(z-dz))/(2*dz);
        const norm = Math.hypot(1,slope);
        const nx = side/norm, nz = -slope/norm;
        arrow(ctx,X(side*r+1.9*nx),Y(z+1.9*nz),-1.65*scale*nx,1.65*scale*nz,colors.cyan);
        arrow(ctx,X(side*r-2.0*nx),Y(z-2.0*nz),1.65*scale*nx,-1.65*scale*nz,colors.gold);
      }
    }
  }
  ctx.fillStyle="#53666e";ctx.strokeStyle="#8a9ba4";ctx.lineWidth=1;
  if(mode==="light"){
    // Cylindrical metallic burner in appearance; other modes retain the section through the tube.
    const xl=X(-burnerRadius-.65), xr=X(burnerRadius+.65), yy=Y(0), hh=-bounds.bottom*scale;
    const metal=ctx.createLinearGradient(xl,0,xr,0);
    for(const [pos,col] of [[0,"#303b41"],[.12,"#778084"],[.34,"#c3cbd0"],[.48,"#eef0ef"],[.58,"#a3acb0"],[.8,"#656d72"],[1,"#30383e"]])metal.addColorStop(pos,col);
    ctx.fillStyle=metal;ctx.fillRect(xl,yy,xr-xl,hh);
    ctx.beginPath();ctx.ellipse((xl+xr)/2,yy,(xr-xl)/2,Math.max(1,.16*scale),0,0,Math.PI*2);ctx.fillStyle="#263239";ctx.fill();ctx.strokeStyle="#c7d0d2";ctx.stroke();
    ctx.beginPath();ctx.moveTo(xl,yy+2);ctx.lineTo(xl,yy+hh);ctx.moveTo(xr,yy+2);ctx.lineTo(xr,yy+hh);ctx.strokeStyle="#627079";ctx.stroke();
  }else{
    for(const side of [-1,1]){const x=side<0?-burnerRadius-.65:burnerRadius;ctx.fillRect(X(x),Y(0),.65*scale,-bounds.bottom*scale);ctx.strokeRect(X(x),Y(0),.65*scale,-bounds.bottom*scale);}
  }
  if(mode==='flow'&&premix>.1){for(const x of [-1.6,0,1.6])arrow(ctx,X(x),Y(-3),0,-4.3*scale,colors.blue);}

  if (reference && heightLock.checked) {
    ctx.strokeStyle="#eea5ce70";
    ctx.lineWidth=1;
    ctx.setLineDash([5,5]);
    ctx.beginPath();
    ctx.moveTo(X(-bounds.x),Y(reference.z));
    ctx.lineTo(X(bounds.x),Y(reference.z));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const overlap=reference && point && Math.hypot(reference.x-point.x,reference.z-point.z)<.2;
  for (const [probe,color,id] of [[reference,colors.pink,"A"],[point,colors.white,"B"]]) {
    if (!probe || probe.z>bounds.top || Math.abs(probe.x)>bounds.x) continue;
    const px=X(probe.x), py=Y(probe.z);
    const radius=overlap && id==="A" ? 9 : 6;
    ctx.beginPath(); ctx.arc(px,py,radius,0,Math.PI*2); ctx.moveTo(px-10,py); ctx.lineTo(px-4,py);
    ctx.moveTo(px+4,py); ctx.lineTo(px+10,py); ctx.moveTo(px,py-10); ctx.lineTo(px,py-4);
    ctx.moveTo(px,py+4); ctx.lineTo(px,py+10);
    ctx.lineWidth=3.5; ctx.strokeStyle="#101619"; ctx.stroke();
    ctx.lineWidth=1.45; ctx.strokeStyle=color; if(id==="A"&&reference?.condition!==conditionText())ctx.setLineDash([3,3]); ctx.stroke();ctx.setLineDash([]);
    if (reference) {
      const direction = id==="A" ? -1 : 1;
      const labelX=clamp(px+17*direction,9,width-9);
      ctx.font="bold 13px Arial";
      ctx.textAlign="center";
      ctx.lineWidth=3;
      ctx.strokeStyle="#101619";
      ctx.strokeText(id,labelX,py-9);
      ctx.fillStyle=color;
      ctx.fillText(id,labelX,py-9);
    }
  }
}

const graphKey = (color,text) => '<span class="inline-legend"><i class="dot" style="--swatch:'+color+'"></i>'+text+'</span>';

function drawSpectrum(d,ref) {
  const {ctx,width,height} = prepare(spectrum);
  const left=43, right=width-16, top=19, bottom=height-31;
  const X = wave => mix(left,right,(wave-290)/460);
  const current=[], pinned=[];
  const gasOnly=document.getElementById("bands-only").checked;
  for (let wave=290;wave<=750;wave+=1) {
    current.push(d ? emission(d,wave) : {total:0,continuum:0,bands:0});
    pinned.push(ref ? emission(ref,wave)[gasOnly?"bands":"total"] : 0);
  }
  const signalMax=Math.max(0,...current.map(a=>gasOnly?a.bands:a.total),...pinned);
  const max = 1.07*Math.max(.025,signalMax);
  const Y = value => mix(bottom,top,value/max);
  ctx.fillStyle="#9bbaff16"; ctx.fillRect(left,top,X(380)-left,bottom-top);
  ctx.font="12px Arial"; ctx.textAlign="center"; ctx.fillStyle=colors.gray;
  ctx.fillText("UV",(left+X(380))/2,13); ctx.fillText("אור נראה",(X(380)+right)/2,13);
  ctx.strokeStyle="#516368";
  ctx.beginPath(); ctx.moveTo(left,top); ctx.lineTo(left,bottom); ctx.lineTo(right,bottom); ctx.stroke();
  for (const wave of [300,400,500,600,700]) {
    ctx.fillText(String(wave),X(wave),bottom+15);
    ctx.beginPath(); ctx.moveTo(X(wave),bottom); ctx.lineTo(X(wave),bottom+4);ctx.stroke();
  }
  ctx.fillText("אורך גל (ננומטר)",(left+right)/2,height-2);
  for(const fraction of [0,.5,1]){const value=max*fraction;ctx.font="10px Arial";ctx.textAlign="right";ctx.fillStyle=colors.gray;ctx.fillText(value.toFixed(2),left-5,Y(value)+3);ctx.strokeStyle="#51636855";ctx.beginPath();ctx.moveTo(left,Y(value));ctx.lineTo(right,Y(value));ctx.stroke();}
  ctx.textAlign="center";
  if ((!d && !ref) || signalMax<.001) {
    const message = d || ref ? "הפליטה בנקודה זו זניחה במודל" :
      point ? "הספקטרום המקומי מוצג בדגימת חתך הגזים" : "בחרו נקודה כדי להציג ספקטרום";
    ctx.font="14px Arial";
    ctx.fillText(message,(left+right)/2,(top+bottom)/2+4);
    return;
  }
  function trace(values,color,dash,weight) {
    ctx.beginPath(); ctx.strokeStyle=color;ctx.setLineDash(dash);ctx.lineWidth=weight;
    values.forEach((value,i)=>ctx.lineTo(X(i+290),Y(value)));
    ctx.stroke(); ctx.setLineDash([]);
  }
  if (ref) trace(pinned,colors.pink,[6,4],1.8);
  if (!d) return;
  if(!gasOnly){trace(current.map(a=>a.total),colors.white,[],2.4);
  trace(current.map(a=>a.continuum),colors.gold,[3,3],1.5);}
  trace(current.map(a=>a.bands),colors.blue,[3,3],1.5);
  ctx.font="11px Arial";
  for (const [wave,label] of [[309,"OH*"],[431,"CH*"],[516,"C₂*"],[716,"H₂O"]]) {
    const value=current[wave-290].bands;
    if (value<max*.09) continue;
    ctx.fillStyle=colors.blue;
    ctx.fillText(label,X(wave),Math.max(top+10,Y(value)-7));
  }
}

function coordinatesText({x,z}) {
  const lateral = Math.abs(x)<.05 ? "על הציר" :
    Math.abs(x).toFixed(1)+" מ״מ "+(x>0?"מימין":"משמאל")+" לציר";
  const height = Math.abs(z).toFixed(1)+(z>=0 ? " מ״מ מעל פתח ההזנה" : " מ״מ מתחת לפתח ההזנה");
  return height+" · "+lateral;
}

function probeLabel(probe) {
  return '<bdi class="probe-id" style="--probe-color:'+probe.color+'">'+probe.id+'</bdi>';
}

function summaryMarkup(probe,paired) {
  const {reading,location,description,zone}=probe;
  const rounded=reading && (reading.heat<35 ? ambient : 50*Math.round(reading.heat/50));
  return '<div class="probe-summary">'+(paired ? probeLabel(probe) : "")+'<strong class="probe-name">'+zone+'</strong>'+
    '<p class="condition">'+probe.condition+'</p><p class="point">'+coordinatesText(location)+(reading ? ' · <bdi class="probe-temperature">≈ '+formatted(rounded)+' °C</bdi>' : "")+'</p>'+
    '</div>';
}

function compositionMarkup(probes) {
  const paired=probes.length>1;
  const headings=probes.map(probe=>'<th scope="col">'+(paired ? probeLabel(probe) : "נקודה נבחרת")+'</th>').join("");
  const gasRows=gasOrder.map(key=>{
    const cells=probes.map(({gases,color})=>{
      if (!gases) return "<td>—</td>";
      const fraction=gases[key];
      return '<td><div class="species-value" style="--probe-color:'+color+'">'+
        '<span class="track" aria-hidden="true"><span class="bar" style="width:'+100*fraction+'%"></span></span>'+
        '<bdi class="fraction">'+formatFraction(fraction)+'</bdi></div></td>';
    }).join("");
    return '<tr><th scope="row"><bdi>'+speciesNames[key]+'</bdi></th>'+cells+'</tr>';
  }).join("");
  const sootCells=probes.map(({reading})=>{
    if (!reading) return "<td>—</td>";
    const level=reading.soot;
    return "<td>"+(level<.05?"זניחה":level<.30?"נמוכה":level<.65?"בינונית":"גבוהה")+"</td>";
  }).join("");
  return '<caption class="caption">הרכב הגזים במודל, באחוז מולי</caption>'+
    '<thead><tr><th scope="col">צורון</th>'+headings+'</tr></thead><tbody>'+
    gasRows+'<tr><th scope="row">פיח מוצק<span class="caption"> · יחסי</span></th>'+sootCells+'</tr></tbody>';
}

function renderProcessColumns(target,probes,kind,showEmpty=false) {
  const paired=probes.length>1;
  target.classList.toggle("paired",paired);
  target.innerHTML=probes.map(probe=>{
    const entries=probe.entries[kind];
    if (!entries.length) return showEmpty ? "<div></div>" : "";
    return '<div>'+(paired ? probeLabel(probe) : "")+(kind==='main'?'<p class="caption">'+probe.description+'</p>':'')+'<ul class="chemistry-list">'+chemistryMarkup(entries,kind==="main")+'</ul></div>';
  }).join("");
}

function redrawPlots() {
  drawFlame();
  drawSpectrum(point && validModel() ? sample(point.x,point.z) : null, referenceProbe()?.reading ?? null);
}
function update() {
  const paired=Boolean(reference);
  compare.disabled=!point || (!validModel() && !reference);
  compare.textContent=paired ? "הסרת נקודת A" : "שמירת נקודה להשוואה";
  document.getElementById("height-control").hidden=!paired;
  document.getElementById("probe-results").hidden=!point;
  document.getElementById("probe-empty").hidden=Boolean(point);
  const current=point ? readProbe(point,"B",colors.white) : null;
  const pinned=referenceProbe();
  const probes=pinned && current ? [pinned,current] : current ? [current] : pinned ? [pinned] : [];
  const optical=document.getElementById("optical-events");
  optical.hidden=!probes.some(probe=>probe.processes.optical.length);
  if (current) {
    const summaries=document.getElementById("probe-summaries");
    summaries.classList.toggle("paired",paired);
    summaries.innerHTML=probes.map(probe=>summaryMarkup(probe,paired)).join("");
    const composition=document.getElementById("composition");
    composition.hidden=!probes.some(probe=>probe.gases);
    composition.innerHTML=composition.hidden ? "" : compositionMarkup(probes);
    document.getElementById("wick-note").hidden=true;
    renderProcessColumns(document.getElementById("reaction-columns"),probes,"main",true);
    if (!optical.hidden) renderProcessColumns(document.getElementById("optical-columns"),probes,"optical",true);
  }
  const legend=[];
  const gasOnly=document.getElementById("bands-only").checked;
  if (pinned?.reading) legend.push(graphKey(colors.pink,gasOnly?"פליטת גזים · A":"פליטה כוללת · A"));
  if(current?.reading){if(!gasOnly)legend.push(graphKey(colors.white,paired ? "פליטה כוללת · B" : "פליטה כוללת"),graphKey(colors.gold,paired ? "פיח חם · B" : "פיח חם"));legend.push(graphKey(colors.blue,paired ? "פליטת גזים · B" : "פליטת גזים"));}
  document.getElementById("spectral-key").innerHTML=legend.join("");
  document.getElementById("spectral-note").textContent=legend.length
    ? "עוצמה ביחידות מודל יחסיות. סולם משותף ל־A ול־B; גובה הציר מותאם לעקומות."
    : "העקומות מציגות עוצמה יחסית שחושבה במודל.";
  drawFlame();
  drawSpectrum(current?.reading,pinned?.reading);
}

function formatted(value) {return value.toLocaleString("en-US");}

function formatFraction(fraction) {
  const percent = fraction*100;
  if (percent < .0001) return "0%";
  if (percent < .1) return "&lt;0.1%";
  return percent.toFixed(percent>=10 ? 0 : 1)+"%";
}

function speciesLegend() {
  const species = selector.value;
  const ceiling = gasMapCeilings[species];
  const caption = ceiling
    ? "אחוז מולי · "+graphKey("#0b1116","0%")+graphKey("#f6fabf",formatFraction(ceiling))
    : graphKey("#1e5d69","כמות יחסית נמוכה")+graphKey("#f6fabf","כמות יחסית גבוהה");
  return caption+" · קווים מקווקווים: חזיתות תגובה משוערות (כחול – פנימית).";
}

const legends = {
  light:"מראה מהצד, מסכימת האור לאורך קו הראייה. לחצו על הלהבה או על האוויר סביבה כדי לדגום נקודה בחתך.",
  heat:graphKey("#27316d","טמפרטורה נמוכה")+graphKey("#c53a49","טמפרטורת ביניים")+graphKey("#fff3a1","טמפרטורה גבוהה")+
    `<span class="inline-legend">טווח במודל <bdi>${formatted(ambient)}–${formatted(100*Math.round(heatScalePeak/100))} °C</bdi> בקירוב</span> · קווים מקווקווים: חזיתות תגובה משוערות (כחול – פנימית).`,
  flow:graphKey("#a8bbca","זרימת גז כוללת")+graphKey(colors.cyan,"דיפוזיית O₂ פנימה")+graphKey(colors.gold,"דיפוזיית דלק החוצה")+graphKey(colors.blue,"הזנת תערובת")+
    " · קווים מקווקווים: חזיתות תגובה משוערות (כחול – פנימית)."
};

const modeButtons = [...document.querySelectorAll("[data-mode]")];
for (const button of modeButtons) {
  button.addEventListener("click",()=>{
    mode = button.dataset.mode;
    for (const sibling of modeButtons) sibling.setAttribute("aria-pressed",String(sibling===button));
    selector.hidden = mode!=="species";
    document.getElementById("legend").innerHTML=mode==="species" ? speciesLegend() : legends[mode];
    drawFlame();
  });
}
selector.addEventListener("change",()=>{
  document.getElementById("legend").innerHTML=speciesLegend();
  drawFlame();
});
compare.addEventListener("click",()=>{
  if (!point) return;
  reference = reference ? null : {...point,flameHeight,condition:conditionText(),probe:readProbe({...point},"A",colors.pink)};
  heightLock.checked=Boolean(reference);
  update();
});
heightLock.addEventListener("change",()=>{
  if (reference && heightLock.checked) point={...point,z:reference.z};
  update();
});
function setPoint(x,z) {
  if(!validModel())return;
  const height=reference && heightLock.checked ? reference.z : clamp(z,bounds.bottom,bounds.top);
  point = {x:clamp(x,-bounds.x,bounds.x),z:height};
  update();
}
flame.addEventListener("click",event=>{
  const box = flame.getBoundingClientRect();
  setPoint((event.clientX-box.left-geometry.X(0))/geometry.scale,
    (geometry.Y(0)-(event.clientY-box.top))/geometry.scale);
});
flame.addEventListener("keydown",event=>{
  const movement={ArrowLeft:[-.5,0],ArrowRight:[.5,0],ArrowUp:[0,.5],ArrowDown:[0,-.5]};
  if (!(event.key in movement)) return;
  event.preventDefault();
  const [dx,dz]=movement[event.key];
  const old=point||{x:0,z:4};
  setPoint(old.x+dx,old.z+dz);
});
document.getElementById("legend").innerHTML = legends.light;
const balanceButtons=[...document.querySelectorAll("[data-balance]")];
const balanceList=document.getElementById("balance-list");
function showBalance(index) {
  const equation=balanceEquation(currentFuel(),index);
  activeBalance=index;
  balanceList.innerHTML=chemistryMarkup([{equation}]);
  for (const button of balanceButtons) {
    button.setAttribute("aria-pressed",String(Number(button.dataset.balance)===index));
  }
}
for (const button of balanceButtons) {
  button.addEventListener("click",()=>showBalance(Number(button.dataset.balance)));
}
let activeBalance=0;
initializeFuelControls();
showBalance(0);
document.getElementById("bands-only").addEventListener("change",update);
const resize=new ResizeObserver(redrawPlots);
resize.observe(flame);
resize.observe(spectrum);
update();
