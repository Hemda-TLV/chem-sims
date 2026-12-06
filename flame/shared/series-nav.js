(function(){"use strict";
const entries=[["01-candle", "להבת הנר"], ["02-gravity", "עוצמת הכבידה"], ["03-fuels", "סוג הדלק"], ["04-bunsen", "ערבוב מוקדם במבער בונזן"], ["05-wick", "קוטר הפתיל"], ["06-oxygen", "ריכוז החמצן"], ["07-pressure", "לחץ האטמוספרה"], ["08-gases", "הגז המלווה"], ["09-flame-tests", "מבחני להבה"]];
function build(){
 const header=document.querySelector('main > header'); if(!header||document.querySelector('.series-nav'))return;
 const current=location.pathname.split('/').pop(); const idx=entries.findIndex(e=>e[0]+'.html'===current); if(idx<0)return;
 const style=document.createElement('style');style.textContent=`
 main>header:has(.series-title-row){margin-bottom:10px}
 .series-title-row{display:flex;align-items:center;justify-content:space-between;gap:8px 18px;flex-wrap:wrap;margin-bottom:3px}
 main>header .series-title-row h1{font-size:clamp(1.5rem,3vw,2.2rem);letter-spacing:-.025em;line-height:1.14;margin:0;min-width:0}
 .series-nav{display:flex;align-items:center;gap:6px;flex-wrap:wrap;max-width:100%;font:13px/1.3 Arial,sans-serif;direction:rtl}
 .series-nav a,.series-nav select{box-sizing:border-box;color:var(--ink,#f3f5f1);background:var(--panel,#182125);border:1px solid var(--line,#35474b);border-radius:7px;min-height:32px;padding:5px 9px;font:inherit;text-decoration:none;max-width:100%}
 .series-nav a{display:inline-flex;align-items:center;gap:5px;white-space:nowrap}.series-nav a:hover,.series-nav select:hover{border-color:var(--aqua,#8ce5dc)}
 .series-nav a:focus-visible,.series-nav select:focus-visible{outline:2px solid var(--focus,#f9dba3);outline-offset:2px}
 .series-nav svg{width:15px;height:15px;flex:none;stroke:currentColor;fill:none;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
 .series-nav select{width:clamp(150px,20vw,230px);cursor:pointer}
 @media(max-width:620px){.series-title-row{gap:8px}.series-nav{width:100%}.series-nav select{flex:1;min-width:0;width:auto}}
 `;document.head.append(style);
 const row=document.createElement('div');row.className='series-title-row';
 const h=header.querySelector('h1');if(!h)return;h.before(row);row.append(h);
 const nav=document.createElement('nav');nav.className='series-nav';nav.setAttribute('aria-label','ניווט בין סימולציות');
 const home=document.createElement('a');home.href='../index.html';home.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 10 9-7 9 7v10h-6v-7H9v7H3z"/></svg>דף השער';nav.append(home);
 const sel=document.createElement('select');sel.setAttribute('aria-label','מעבר לסימולציה אחרת');entries.forEach((e,i)=>{const o=document.createElement('option');o.value=e[0]+'.html';o.textContent=(i+1)+'. '+e[1];o.selected=i===idx;sel.append(o)});sel.addEventListener('change',()=>{if(sel.value!==current)location.href=sel.value});nav.append(sel);row.append(nav);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',build);else build();
})();