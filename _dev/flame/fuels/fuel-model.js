"use strict";
// Fuel-specific data and model. The view and probe engine live in flame-core.js.
const fuels={
 h2:{name:"מימן",formula:"H₂",c:0,h:2,o:0,mass:2.016,q:242,peak:1850,diff:3.2,soot:0,ch:0,c2:0},
 ch4:{name:"מתאן",formula:"CH₄",c:1,h:4,o:0,mass:16.04,q:802,peak:1750,diff:1.2,soot:.08,ch:.85,c2:.25},
 ethanol:{name:"אתאנול",formula:"C₂H₅OH",c:2,h:6,o:1,mass:46.07,q:1278,peak:1730,diff:1.05,soot:.10,ch:.75,c2:.32},
 butane:{name:"בוטאן",formula:"C₄H₁₀",c:4,h:10,o:0,mass:58.12,q:2658,peak:1740,diff:.95,soot:.48,ch:.95,c2:.65},
 acetylene:{name:"אצטילן",formula:"C₂H₂",c:2,h:2,o:0,mass:26.04,q:1256,peak:1950,diff:1.10,soot:1.45,ch:1.10,c2:1.25},
 wax:{name:"פרפין",formula:"C₂₅H₅₂",c:25,h:52,o:0,mass:352.69,q:15570,peak:1690,diff:1,soot:1,ch:1,c2:1}
};
for(const f of Object.values(fuels))f.oxygen=f.c+f.h/4-f.o/2;
let fuelKey="wax",basis="power",feed=50*1000/fuels.wax.q;
let flameHeight=33,stoich,peak,axialScale=1,radialScale=1,sootScale=1,decayLength=1;
const airMolarMass=.21*32+.79*28;
const baseline=fuels.wax,baselineFeed=50000/baseline.q,baselineStoich=baseline.mass/(baseline.mass+baseline.oxygen*airMolarMass/.21);
const baselineHeight=17.4*Math.pow(Math.log(.97/baselineStoich),1/1.63);
const currentFuel=()=>fuels[fuelKey];
const power=()=>feed*currentFuel().q/1000;
const validModel=()=>Number.isFinite(feed)&&feed>0&&Number.isFinite(power());
const extrapolated=()=>power()<2-1e-9||power()>150+1e-9;
const conditionText=()=>`${currentFuel().name} · ${currentFuel().formula} · ${feed.toFixed(2)} µmol/s · ${power().toFixed(2)} J/s`;
function updateModel(){
 const f=currentFuel(),p=power();
 stoich=f.mass/(f.mass+f.oxygen*airMolarMass/.21);
 const airRatio=feed*f.oxygen/(baselineFeed*baseline.oxygen);
 // Relative mixing scale, not a solved Roper or CFD flame.
 flameHeight=baselineHeight*Math.pow(Math.max(airRatio,.001),.65)/Math.pow(f.diff,.55);
 axialScale=flameHeight/baselineHeight;
 decayLength=flameHeight/Math.pow(Math.log(.97/stoich),1/1.63);
 radialScale=Math.pow(Math.max(p/50,.001),.20)*Math.pow(f.diff,.20);
 peak=f.peak;
 const relativeCarbon=feed*f.c/(baselineFeed*baseline.c);
 const volume=axialScale*radialScale**2;
 const residence=Math.sqrt(axialScale);
 sootScale=f.soot*relativeCarbon*residence/Math.max(.025,volume);
}
function centerFuel(z){return .97*Math.exp(-Math.pow(Math.max(0,z)/decayLength,1.63));}
function spread(z){z=Math.max(0,z)/axialScale;return .86+3.15*(1-Math.exp(-z/5.4))*Math.exp(-z/60)*radialScale;}
function reactionRadius(z){return spread(z)*Math.sqrt(2*Math.max(0,Math.log(centerFuel(z)/stoich)));}
function sample(x,z){
 const f=currentFuel(),zz=z/axialScale;
 const mixture=centerFuel(z)*bell(x/spread(z))*Math.exp(Math.min(0,z)*1.4);
 const ratio=mixture/stoich,separation=Math.log(Math.max(ratio,1e-7));
 const start=z>=0?1:Math.exp(z*2);
 const lean=clamp(ratio)**.72*start,rich=(1-mixture)/(1-stoich);
 const thermal=Math.min(lean,rich**1.63),hot=thermal*(.72+.28*(1-Math.exp(-Math.max(0,zz)/8.5)));
 const preheat=390*mixture*Math.exp(-Math.max(0,zz)/12)*start;
 const heat=ambient+(peak-ambient)*hot+preheat*(1-hot);
 const reaction=bell(separation/.31)*start;
 const soot=sootScale*bell((separation-1.05)/.66)*clamp((zz-3)/10)*clamp((flameHeight-z)/(6*axialScale));
 const ch=f.ch*reaction*(.17+.83*bell((zz-2.6)/6));
 const c2=f.c2*bell((separation-.29)/.42)*(.10+.85*bell((zz-4.5)/6.5))*start;
 const oh=bell((separation+.11)/.35)*(.46+.54*clamp(zz/20))*start;
 const hblue=f.c===0?.14*reaction:0;
 return {heat,reaction,mixture,separation,start,soot,ch,c2,oh,hblue,fuelKey};
}
function gasFractions(d){
 const f=fuels[d.fuelKey],fuelIn=d.mixture/f.mass,airIn=(1-d.mixture)/airMolarMass;
 const oxygenIn=.21*airIn,nitrogen=.79*airIn;
 const carbonToCO=f.c?(.015*Math.exp(2*Math.min(d.separation,0))+.63*(1-Math.exp(-.85*Math.max(d.separation,0)))):0;
 const carbonToSoot=f.c?Math.min(.25,.06*d.soot*clamp(d.separation)):0;
 const carbonToCO2=1-carbonToCO-carbonToSoot;
 const oxygenDemand=f.h/4-f.o/2+f.c*(carbonToCO2+.5*carbonToCO);
 const fuelReacted=d.start*Math.min(fuelIn,oxygenIn/oxygenDemand);
 const fuel=Math.max(0,fuelIn-fuelReacted),oxygen=Math.max(0,oxygenIn-oxygenDemand*fuelReacted);
 const co2=f.c*fuelReacted*carbonToCO2,co=f.c*fuelReacted*carbonToCO,water=f.h/2*fuelReacted;
 const total=fuel+oxygen+nitrogen+co2+co+water;
 return {fuel:fuel/total,oxygen:oxygen/total,nitrogen:nitrogen/total,co:co/total,co2:co2/total,water:water/total};
}
function emission(d,wavelength){
 const continuum=.76*d.soot*thermalEmission(wavelength,d.heat);
 const bands=d.oh*.64*bell((wavelength-309)/4)+d.ch*(.14*bell((wavelength-390)/3)+.62*bell((wavelength-431)/4))+d.c2*(.12*bell((wavelength-474)/5)+.15*bell((wavelength-516)/6))+d.hblue*(.17*bell((wavelength-405)/55)+.08*bell((wavelength-716)/5));
 return {continuum,bands,total:continuum+bands};
}
function zoneText(d,gases,z){
 const f=fuels[d.fuelKey];
 if(z<0)return ["סביב פתח ההזנה","דלק גזי מוזן אל הלהבה ואוויר מגיע מהסביבה."];
 if(d.reaction>.5)return ["מעטפת התגובה",f.c?"דלק וחמצן מגיעים משני צדדים. תוצרי בעירה מלאה הם CO₂ ואדי מים.":"מימן וחמצן מגיעים משני צדדים. תוצר הבעירה הוא אדי מים."];
 if(d.soot>.28)return ["אזור עשיר בפיח","בסביבה עשירה בדלק נוצרים חלקיקי פיח. להיטותם גורמת לזוהר צהוב; בהמשך הם יכולים להתחמצן."];
 if(gases.fuel>.035)return ["ליבה עשירה בדלק",f.c?"הדלק מתחמם בסביבה דלה בחמצן ועשוי להתפרק לצורוני ביניים.":"מימן מתחמם ומתפזר לעבר אזור התגובה."];
 if(gases.water>.014&&z>flameHeight*.7)return ["גזים עולים","תוצרי הבעירה מתדללים כשהם מתערבבים באוויר."];
 if(gases.co>.009)return ["אזור המעבר","CO יכול להיווצר במהלך הבעירה ולהמשיך להתחמצן."];
 return ["אוויר סביב הלהבה","הזרימה מביאה אוויר; חמצן מתפזר לעבר האזור שבו הוא נצרך."];
}
function balanceEquation(f,index){
 if(!f.c)index=0;
 const ox=f.h/4-f.o/2+(index===0?f.c:index===1?f.c/2:0);
 let n=1;while(!Number.isInteger(ox*n)||!Number.isInteger(f.h*n/2))n++;
 const term=(num,formula)=>num===0?null:(num===1?"":num+" ")+formula;
 const left=[term(n,f.formula+"(g)"),term(n*ox,"O₂(g)")].filter(Boolean).join(" + ");
 const right=[term(n*f.c,["CO₂(g)","CO(g)","C(s)"][index]),term(n*f.h/2,"H₂O(g)")].filter(Boolean).join(" + ");
 return left+" → "+right;
}
function reactionsAt(d,gases,z){
 const f=fuels[d.fuelKey],main=[],optical=[];
 const near=z>=0&&d.reaction>.36;
 if(z>=0&&d.separation>.28&&d.heat>460&&gases.fuel>.008&&f.c)main.push({title:"חימום ופירוק דלק",description:"סביבת דלק עשירה ודלה בחמצן; מנגנון הפירוק המלא אינו מחושב."});
 if(d.soot>.22&&d.separation>.4)main.push({title:"יצירת פיח · שלב מייצג",equation:"C₆H₆(g) + H·(g) → C₆H₅·(g) + H₂(g)",description:"דוגמה לשלב בדרך לגידול חלקיקים."});
 if(near){main.push({title:"בעירה מלאה · מאזן כולל",equation:balanceEquation(f,0)});
 if(f.c&&d.soot>.05)main.push({title:"חמצון פיח · שלב מייצג",equation:"C(s) + OH·(g) → CO(g) + H·(g)"});
 if(f.c&&gases.co>.003)main.push({title:"חמצון CO · שלב מייצג",equation:"CO(g) + OH·(g) → CO₂(g) + H·(g)"});
 if(!f.c)main.push({title:"שלב מייצג בבעירת מימן",equation:"H₂(g) + OH·(g) → H₂O(g) + H·(g)"});}
 if(!main.length)main.push({title:gases.fuel>.025?"הזנת דלק וערבוב":gases.water>.014?"דילול תוצרים":"כניסת אוויר",description:"המודל אינו פותר מנגנון תגובות מלא."});
 if(d.ch>.31)optical.push({title:"פליטה כחולה",equation:"CH*(g) → CH·(g) + hν",description:"פס סביב 431 ננומטר."});
 if(d.oh>.3)optical.push({title:"פליטה ב־UV",equation:"OH*(g) → OH·(g) + hν",description:"פס סביב 309 ננומטר; אינו מקור ישיר לאור הכחול הנראה."});
 if(d.hblue>.04)optical.push({title:"פליטה נראית חלשה במימן",description:"רצף כחול ופסי מים; אין פליטה מ־CH* או C₂*."});
 return {main,optical};
}
function initializeFuelControls(){
 const fuelSelect=document.getElementById('fuel-control'),basisSelect=document.getElementById('basis-control'),slider=document.getElementById('feed-control');
 const getFactor=(f,b)=>b==='carbon'?f.c:b==='oxygen'?f.oxygen:b==='power'?f.q/1000:1;
 const basisInfo={
   moles:{label:'קצב הזנת הדלק',unit:'µmol/s'},
   carbon:{label:'קצב הזנת אטומי הפחמן',unit:'µmol C/s'},
   power:{label:'אנרגיה לשנייה בבעירה מלאה',unit:'J/s'},
   oxygen:{label:'קצב צריכת חמצן בבעירה מלאה',unit:'µmol O₂/s'}
 };
 const selectedValue=()=>feed*getFactor(currentFuel(),basis);
 let minValue,maxValue,scheduled=0;
 const setText=(id,v)=>document.getElementById(id).textContent=v;
 const fmt=(v,unit)=>(v>0&&v<.01?v.toPrecision(2):v.toFixed(2))+' '+unit;
 function resetRange(){const factor=getFactor(currentFuel(),basis);minValue=Math.min(2000/currentFuel().q*factor,selectedValue());maxValue=Math.max(150000/currentFuel().q*factor,selectedValue());}
 function numbers(){
   const info=basisInfo[basis];
   setText('feed-label',info.label);setText('feed-value',fmt(selectedValue(),info.unit));setText('min-feed',fmt(minValue,info.unit));setText('max-feed',fmt(maxValue,info.unit));
   slider.setAttribute('aria-label',info.label);slider.setAttribute('aria-valuetext',fmt(selectedValue(),info.unit));
   setText('moles-value',fmt(feed,'µmol/s'));setText('carbon-value',fmt(feed*currentFuel().c,'µmol/s'));
   setText('oxygen-value',fmt(feed*currentFuel().oxygen,'µmol/s'));setText('power-value',fmt(power(),'J/s'));
   const warning=extrapolated()?'מחוץ לטווח הייחוס של המודל (2–150 J/s): אקסטרפולציה בלבד; אין ודאות שלהבה יציבה תתקיים. ':'';
   const h=flameHeight>bounds.top?'מעטפת התגובה חורגת מהתצוגה; אפשר להרחיב את קנה המידה. ':'';
   setText('condition-status',warning+h+(basis==='carbon'?'מימן אינו זמין בהשוואה זו: אין בו אטומי פחמן.':fuelKey==='h2'?'אי אפשר לקבע קצב הזנת פחמן חיובי בעת שימוש במימן.':''));
 }
 function display(syncSlider=true){
   clearTimeout(scheduled);scheduled=0;
   updateModel();updateBounds();rasters.clear();
   fuelSelect.querySelector('[value=h2]').disabled=basis==='carbon';
   basisSelect.querySelector('[value=carbon]').disabled=fuelKey==='h2';
   if(syncSlider)slider.value=clamp(Math.log(selectedValue()/minValue)/Math.log(maxValue/minValue))*1000;
   numbers();
   for(const b of document.querySelectorAll('[data-balance]'))b.disabled=fuelKey==='h2'&&b.dataset.balance!=='0';
   showBalance(fuelKey==='h2'?0:activeBalance);
   document.getElementById('legend').innerHTML=mode==='species'?speciesLegend():legends[mode];
   update();
 }
 fuelSelect.addEventListener('change',()=>{const next=fuelSelect.value;const factor=getFactor(fuels[next],basis);if(!factor){fuelSelect.value=fuelKey;return;}feed=feed*getFactor(currentFuel(),basis)/factor;fuelKey=next;display();});
 basisSelect.addEventListener('change',()=>{
   const next=basisSelect.value, nextFactor=getFactor(currentFuel(),next);
   if(!nextFactor){basisSelect.value=basis;return;}
   const conversion=nextFactor/getFactor(currentFuel(),basis);
   minValue*=conversion;maxValue*=conversion;basis=next;display();
 });
 slider.addEventListener('input',()=>{feed=minValue*Math.pow(maxValue/minValue,Number(slider.value)/1000)/getFactor(currentFuel(),basis);updateModel();numbers();clearTimeout(scheduled);scheduled=setTimeout(()=>display(false),180);});
 slider.addEventListener('change',()=>display(false));
 document.getElementById('reset-feed').addEventListener('click',()=>{feed=50000/currentFuel().q;resetRange();display();});
 document.getElementById('fit-scale').addEventListener('click',()=>{fitScale=!fitScale;document.getElementById('fit-scale').setAttribute('aria-pressed',String(fitScale));display();});
 resetRange();display();
}
