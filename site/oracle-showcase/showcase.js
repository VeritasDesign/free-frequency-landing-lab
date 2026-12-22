(()=>{'use strict';
const $=id=>document.getElementById(id),frame=$('oracle-demo-frame'),range=$('oracle-demo-swipe'),sat=$('oracle-demo-satellite'),rel=$('oracle-demo-relief'),caption=$('oracle-demo-caption'),status=$('oracle-demo-status'),zoom=$('oracle-demo-zoom');
if(!frame||!range||!sat||!rel)return;
const path='./oracle-showcase/';
const scenes={
 bahamas:{caption:'Tongue of the Ocean, Bahamas',right:'Seafloor relief',credit:'Contains modified Copernicus Sentinel-2 data (9 Nov 2025). Relief: GEBCO Bathymetric Compilation Group 2026 (GEBCO_2026 Grid, DOI 10.5285/4f68d5c7-45eb-f999-e063-7086abc036fa), 15 arc-second modeled grid. Not for navigation or safety at sea.'},
 peru:{caption:'Cordillera Blanca, Peru',right:'Surface relief',credit:'Contains modified Copernicus Sentinel-2 data (7 Aug 2026). Relief produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. Derived 30 m surface relief, not bare earth. The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.'}
};
let current='bahamas',scaled=false,sequence=0,started=false;
function split(){frame.style.setProperty('--split',range.value+'%');}
function scale(){frame.style.setProperty('--scale',scaled?'1.4':'1');zoom.setAttribute('aria-pressed',String(scaled));zoom.textContent=scaled?'Zoom −':'Zoom +';}
async function choose(id){if(!scenes[id])return;started=true;const token=++sequence;current=id;range.value=50;scaled=false;split();scale();caption.textContent=scenes[id].caption;$('oracle-demo-right').textContent=scenes[id].right;$('oracle-demo-credit').textContent=scenes[id].credit;document.querySelectorAll('.oracle-demo-controls button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.scene===id)));
 status.textContent='Loading the aligned image pair…';sat.style.visibility='hidden';rel.style.visibility='hidden';
 sat.src=path+id+'-satellite.jpg';rel.src=path+id+'-relief.jpg';sat.loading='eager';rel.loading='eager';
 try{await Promise.all([sat.decode(),rel.decode()]);if(token!==sequence)return;sat.style.visibility='visible';rel.style.visibility='visible';status.textContent='Drag the divider to compare.';}
 catch{if(token===sequence)status.textContent='The image pair could not load. Try the location again.';}
}
range.addEventListener('input',split);
frame.addEventListener('pointerdown',e=>{if(e.target!==range)return;const r=frame.getBoundingClientRect();range.value=Math.round(Math.max(0,Math.min(100,(e.clientX-r.left)/r.width*100)));split();});
frame.addEventListener('pointermove',e=>{if(e.target!==range||!(e.buttons&1))return;const r=frame.getBoundingClientRect();range.value=Math.round(Math.max(0,Math.min(100,(e.clientX-r.left)/r.width*100)));split();});
zoom.addEventListener('click',()=>{scaled=!scaled;scale();});
document.querySelectorAll('.oracle-demo-controls button').forEach(b=>b.addEventListener('click',()=>choose(b.dataset.scene)));
if('IntersectionObserver' in window){const io=new IntersectionObserver(entries=>{if(entries.some(x=>x.isIntersecting)){io.disconnect();if(!started)choose(current);}},{rootMargin:'180px'});io.observe(frame);}
else choose(current);
})();
