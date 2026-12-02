"use strict";
// Model adapter for the same rendering/probe engine as fuel simulation v6.
const currentFuel=()=>({name:'מתאן',formula:'CH₄'});
const feed=50000/802, burnerRadius=2;
let oxygenPercent=0, flameHeight=37, coneHeight=0, primary=0, methane=1, oxygen=0, nitrogen=0, phi=Infinity, premix=0, outerWeight=1, lit=1, jetSpeed=0, peak=1750, innerPeak=1750;
const validModel=()=>true;
const conditionText=()=>`מתאן · ${oxygenPercent.toFixed(2)}% O₂ בתערובת`;
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
function updateModel(){
 oxygen=oxygenPercent/100; methane=1-oxygen/.21; nitrogen=oxygen*.79/.21;
 primary=oxygen/(2*methane); phi=primary?1/primary:Infinity;
 jetSpeed=feed*1e-6*0.0242/(Math.PI*(burnerRadius/1000)**2)/methane;
 // Empirical-shape approximation only. Rich partially premixed flames can have a reaction front even outside homogeneous flammability limits.
 premix=smooth(.18,.69,primary);
 lit=smooth(.05,.065,methane);
 const speed=.38*Math.exp(-2.6*(Math.min(phi,4)-1.06)**2);
 // Cone construction is regularized away from freely propagating mixture conditions.
 const coneH=burnerRadius*Math.sqrt(Math.max(.35,(jetSpeed/Math.max(.085,speed))**2-1));
 coneHeight=clamp(coneH,4,35);
 outerWeight=1-smooth(.66,1,primary);
 const diffusionH=37*Math.pow(Math.max(0,1-primary),.55);
 flameHeight=lit<.001?0:Math.max(diffusionH, premix*coneHeight+outerWeight*8, premix*coneHeight+2);
 peak=1750+110*smooth(.1,.8,primary);
 innerPeak=ambient+(1860-ambient)*Math.exp(-.45*(Math.min(phi,3)-1.04)**2);
 if(phi<1) innerPeak=ambient+(innerPeak-ambient)*(.75+.25*lit);
}
function reactionRadius(z){const t=clamp(z/Math.max(flameHeight,1));return burnerRadius*(1-t)**.7+4.5*Math.sin(Math.PI*t)*outerWeight;}
function innerRadius(z){return burnerRadius*Math.max(0,1-z/coneHeight);}
function sample(x,z){
 const r=Math.abs(x), h=Math.max(flameHeight,1), t=clamp(z/h), rr=reactionRadius(z);
 const axial=1-smooth(h-1,h+5,z), base=smooth(-.15,1,z), positive=z>=0?1:0;
 // Local mixture: molar fraction of inlet stream before reaction; the balance is ambient air.
 const spread=burnerRadius+.14*Math.max(0,z);
 const core= Math.exp(-Math.pow(r/spread,3))*Math.exp(-Math.max(0,z)/Math.max(9,h*1.2));
 const stoich=primary<1?.21/(.21+2*methane-oxygen):1;
 // Preserve a cold, nearly undiluted jet inside the cone. Outside, diffuse into ambient.
 const signed=r-innerRadius(z); const normal=(signed)/Math.sqrt(1+(burnerRadius/coneHeight)**2);
 const coneGate=base*(1-smooth(coneHeight-.6,coneHeight+1.0,z));
 const inner=lit*premix*bell(normal/.32)*coneGate;
 const burnedCone=premix*smooth(-.2,.6,normal)*base*axial;
 const inside=(1-smooth(-.6,.2,normal))*(1-smooth(coneHeight-.3,coneHeight+1,z));
 const contourMix=clamp(stoich*Math.exp((rr-r)/Math.max(.65,1.5+.03*z)));
 let mixIn=clamp(mix(contourMix,Math.max(core,inside),premix));
 if(primary<1)mixIn=mix(mixIn,contourMix,outerWeight*.8);
 if(z<0)mixIn=r<burnerRadius?1:0;
 if(z>h)mixIn*=Math.exp(-(z-h)/7);
 const outer=lit*outerWeight*bell((r-rr)/.78)*base*(1-smooth(h-.5,h+1.4,z));
 const diffBurn=outerWeight*base*axial*(.24+.76*bell((r-rr)/3.6));
 const progress=clamp(lit*positive*(burnedCone+diffBurn*(1-burnedCone)));
 const localF=mixIn*methane, localO=mixIn*oxygen+(1-mixIn)*.21;
 const richness=localO?2*localF/localO:10;
 const separation=Math.log(Math.max(richness,1e-7));
 const thermalOuter=lit*outerWeight*base*axial*bell((r-rr)/3.2)*(.76+.24*smooth(0,7,z));
 const thermalInner=lit*premix*base*axial*smooth(-.35,.65,normal)*bell((r-Math.max(innerRadius(z),0))/Math.max(2.5,spread*.73));
 const heat=ambient+Math.max((peak-ambient)*thermalOuter,(innerPeak-ambient)*thermalInner);
 const soot=lit*.48*Math.exp(-6.5*primary)*(1-.55*premix)*base*axial*bell((r-Math.max(0,rr-2.0))/1.65)*smooth(2,9,z)*(1-smooth(h*.78,h,z));
 const ch=.85*outer+.97*inner* Math.exp(-.75*(Math.min(phi,3)-1.1)**2);
 const c2=.3*outer*Math.exp(-primary*2)+.42*inner*smooth(.9,1.6,phi);
 const oh=.8*outer+.9*inner*Math.exp(-.95*(Math.min(phi,3)-.95)**2);
 return {heat,reaction:clamp(inner+outer),inner,outer,mixture:mixIn,separation,soot,ch,c2,oh,hblue:0,localF,localO,localN:mixIn*nitrogen+(1-mixIn)*.79,progress};
}
function gasFractions(d){
 // Balanced reduced chemistry: CH4 + O2 -> CO2/CO/C + H2O. No equilibrium or H2 chemistry.
 const coShare=.52*smooth(.95,3,Math.exp(d.separation)), sootShare=Math.min(.035,.045*d.soot);
 const co2Share=1-coShare-sootShare, demand=1+co2Share+.5*coShare;
 const reacted=d.progress*Math.min(d.localF,d.localO/demand);
 const fuel=Math.max(0,d.localF-reacted), oxygen=Math.max(0,d.localO-demand*reacted), nitrogen=d.localN;
 const co=coShare*reacted,co2=co2Share*reacted,water=2*reacted,total=fuel+oxygen+nitrogen+co+co2+water;
 return {fuel:fuel/total,oxygen:oxygen/total,nitrogen:nitrogen/total,co:co/total,co2:co2/total,water:water/total};
}
function emission(d,wavelength){
 const continuum=.76*d.soot*thermalEmission(wavelength,d.heat);
 const bands=d.oh*.64*bell((wavelength-309)/4)+d.ch*(.14*bell((wavelength-390)/3)+.62*bell((wavelength-431)/4))+d.c2*(.12*bell((wavelength-474)/5)+.15*bell((wavelength-516)/6));
 return {continuum,bands,total:continuum+bands};
}
function zoneText(d,g,z){
 if(z<0)return ['פתח המבער','תערובת המתאן והאוויר מוזנת לפני התגובה.'];
 if(lit<.001)return ['תערובת מדוללת במתאן','תוספת האוויר מדללת את הדלק; אין חזית בעירה יציבה לפי קירוב המודל.'];
 if(d.inner>.25)return ['חזית בעירה פנימית','חמצן ומתאן מגיעים יחד בתערובת המוזנת.'];
 if(d.outer>.25)return ['מעטפת בעירת דיפוזיה','חמצן נוסף מתפזר מהאוויר הסובב אל גזים עשירים בדלק או תוצרי ביניים.'];
 if(g.fuel>.03&&d.heat<450)return ['תערובת לפני תגובה','הגזים זורמים אל חזית התגובה.'];
 if(d.soot>.05)return ['אזור פיח לוהט','חלקיקי הפיח פולטים קרינה תרמית רציפה.'];
 if(g.water>.012)return ['גזים לאחר תגובה','תוצרי הבעירה מתערבבים עם האוויר.'];
 return ['אוויר וסביבת הלהבה','הגזים מתערבבים ומתפזרים.'];
}
function balanceEquation(f,index){return ['CH₄(g) + 2 O₂(g) → CO₂(g) + 2 H₂O(g)','2 CH₄(g) + 3 O₂(g) → 2 CO(g) + 4 H₂O(g)','CH₄(g) + O₂(g) → C(s) + 2 H₂O(g)'][index];}
function reactionsAt(d,g,z){const main=[],optical=[]; if(d.reaction>.2)main.push({title:'בעירה מלאה · מאזן כולל',equation:balanceEquation(null,0)});if(g.co>.005&&d.reaction>.1)main.push({title:'חמצון CO · שלב מייצג',equation:'CO(g) + OH·(g) → CO₂(g) + H·(g)'});if(!main.length)main.push({title:'ערבוב והסעת גזים',description:'אין פתרון קינטי מלא במודל.'});if(d.ch>.08)optical.push({title:'פליטה כחולה',equation:'CH*(g) → CH·(g) + hν',description:'431 nm'});if(d.oh>.08)optical.push({title:'פליטה בתחום UV',equation:'OH*(g) → OH·(g) + hν',description:'309 nm; לא האור הכחול הנראה.'});if(d.c2>.08)optical.push({title:'פסי C₂*',description:'פליטה מולקולרית סביב 474 ו־516 ננומטר.'});return {main,optical};}
function initializeFuelControls(){
 const slider=document.getElementById('oxygen-control');let timer;
 const text=(id,v)=>document.getElementById(id).textContent=v;
 function numbers(){text('oxygen-value',oxygenPercent.toFixed(2)+'%');text('ch4-value',(methane*100).toFixed(2)+'%');text('o2-value',(oxygen*100).toFixed(2)+'%');text('n2-value',(nitrogen*100).toFixed(2)+'%');text('primary-value',(primary*100).toFixed(1)+'%');text('phi-value',Number.isFinite(phi)?phi.toFixed(2):'—');text('flow-value',(feed/methane).toFixed(1)+' µmol/s');text('condition-status',lit<.001?`מתאן: ${(methane*100).toFixed(2)}% — התערובת מדוללת מכדי לקיים להבה לפי קירוב המודל (גבול דליקות כ־5% מתאן).`:methane<.065?'קרוב לגבול הדליקות העני: תוספת האוויר מדללת את המתאן. יציבות הלהבה אינה מחושבת.':'');slider.setAttribute('aria-valuetext',oxygenPercent.toFixed(2)+' אחוז חמצן');}
 function commit(){clearTimeout(timer);updateModel();updateBounds();rasters.clear();numbers();update();}
 function input(){oxygenPercent=Number(slider.value);updateModel();numbers();clearTimeout(timer);timer=setTimeout(commit,170);}
 slider.addEventListener('input',input);slider.addEventListener('change',commit);
 for(const b of document.querySelectorAll('[data-o2]'))b.addEventListener('click',()=>{slider.value=b.dataset.o2;oxygenPercent=Number(slider.value);commit();});
 document.getElementById('fit-scale').addEventListener('click',e=>{fitScale=!fitScale;e.target.setAttribute('aria-pressed',String(fitScale));commit();});
 commit();
}
