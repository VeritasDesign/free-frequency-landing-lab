const $=id=>document.getElementById(id);
const form=$('search'),input=$('q'),results=$('results'),status=$('status'),filter=$('filter');
const catalog=[
 {title:'Edenville and Sanford dam failures: state investigation',url:'https://www.michigan.gov/egle/about/organization/water-resources/dam-safety/edenville-sanford',source:'Michigan EGLE',context:'Official investigation and final report for the May 2020 failures.',tags:'midland michigan sanford edenville dam failure failures investigation 2020 flood'},
 {title:'Emergency notices from the City of Midland',url:'https://www.cityofmidlandmi.gov/Rss.aspx',source:'City of Midland',context:'Official city feeds and notices.',tags:'midland michigan flood emergency weather roads alerts news advice notices safety'},
 {title:'Midland flood notice: April 2, 2026',url:'https://www.cityofmidlandmi.gov/CivicAlerts.aspx?AID=5368&ARC=7070',source:'City of Midland',context:'Historical notice, not a current warning.',tags:'midland michigan flooding flood river water april 2026'},
 {title:'Tittabawassee River at Midland: USGS gauge',url:'https://waterdata.usgs.gov/monitoring-location/USGS-04156000/',source:'U.S. Geological Survey',context:'Official stream gauge; open USGS for observations.',tags:'midland michigan flood flooding tittabawassee river gauge water levels'},
 {title:'Midland County Road Commission',url:'https://www.midlandroads.com/',source:'Midland County Road Commission',context:'Official county road information.',tags:'midland michigan county roads closures closure detour road construction'},
];
const names=['Wikipedia','Wikivoyage','Crossref'];
const labels={
 ok:'Available',failed:'Unavailable on this search',limited:'Rate limited. Try again later.',timeout:'Didn’t respond in time.'
};
const node=(name,s,cl)=>{const e=document.createElement(name);if(s)e.textContent=s;if(cl)e.className=cl;return e;};
const words=s=>s.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu)??[];
const common=new Set(['a','an','and','the','of','in','mi','is','what','how','to','at','on','from','for','near','about']);
const terms=q=>[...new Set(words(q).filter(x=>!common.has(x)))];
const related=(word,parts)=>parts.some(x=>x===word||(word.length>=4&&(x.startsWith(word)||x.length>=4&&word.startsWith(x))));
const score=(q,s)=>terms(q).reduce((n,w)=>n+Number(related(w,words(s))),0);
const normalizeUrl=s=>{
 try{const u=new URL(s);if(u.protocol!=='https:'||u.username||u.password)return null;u.hash='';return u;}catch{return null}
};
function combine(groups,q){
 const map=new Map();
 groups.forEach(({rows},b)=>rows.slice(0,9).forEach((r,i)=>{
  const url=normalizeUrl(r.url);if(!url||!r.title)return;
  const key=r.type==='research'?'research:'+words(r.title.normalize('NFKC')).join(' '):url.href.replace(/\/$/,'');
  const weight=(1/(6+i))+(b===0?.08:0)+(.07*score(q,r.title)/Math.max(1,terms(q).length));
  const prev=map.get(key);
  if(prev){prev.score=Math.max(prev.score,weight);prev.via.add(r.source);}
  else map.set(key,{...r,url:url.href,score:weight,via:new Set([r.source])});
 }));
 return [...map.values()].sort((a,b)=>b.score-a.score||a.title.localeCompare(b.title));
}
function onDevice(q){
 const ts=terms(q),place=/\bmidland\b/i.test(q);
 if(!place)return [];
 const meaningful=ts.filter(x=>x!=='midland'&&x!=='michigan');
 return catalog.map(x=>({...x,type:'reference',rank:meaningful.filter(w=>related(w,words(x.tags))).length}))
   .filter(x=>x.rank>0||!meaningful.length).sort((a,b)=>b.rank-a.rank);
}
function encyclopedia(name,host){
 return {name,async run(q,signal){
  const url=new URL('/w/api.php',host);
  url.search=new URLSearchParams({action:'query',list:'search',srsearch:q,srlimit:'7',srprop:'',format:'json',origin:'*'});
  const data=await read(url,signal,{'Api-User-Agent':'FrequencySearch/0.1 (https://www.frequencyengine.com/)'});
  if(!Array.isArray(data.query?.search))throw Error('unexpected-response');
  return data.query.search.filter(x=>typeof x.title==='string'&&Number.isSafeInteger(x.pageid)&&x.pageid>0&&(name!=='Wikivoyage'||score(q,x.title)>=1)).map(x=>({title:x.title,url:host+'/wiki/'+encodeURIComponent(x.title.replaceAll(' ','_')),source:name,type:'reference',context:name==='Wikipedia'?'Reference article':'Place and travel guide'}));
 }};
}
const providers=[
 encyclopedia(names[0],'https://en.wikipedia.org'),
 encyclopedia(names[1],'https://en.wikivoyage.org'),
 {name:names[2],async run(q,signal){
  const u=new URL('https://api.crossref.org/works');
  u.search=new URLSearchParams({'query.bibliographic':q,rows:'9',select:'title,DOI,publisher,published,type'});
  const data=await read(u,signal);
  if(!Array.isArray(data.message?.items))throw Error('unexpected-response');
  return data.message.items.flatMap(x=>{
   const title=x.title?.[0],doi=x.DOI;
   if(typeof title!=='string'||typeof doi!=='string'||!/^10\.\d{4,9}\/\S+$/i.test(doi)||score(q,title)<Math.max(1,Math.ceil(terms(q).length*.55)))return [];
   const type=x.type==='posted-content'?'Preprint / posted content':x.type==='journal-article'?'Journal article':null;
   const year=x.published?.['date-parts']?.[0]?.[0],publisher=typeof x.publisher==='string'?x.publisher:null;
   return [{title,url:'https://doi.org/'+doi.split('/').map(encodeURIComponent).join('/'),source:'Crossref',type:'research',context:[type,publisher,Number.isInteger(year)?year:null].filter(Boolean).join(' · ')}];
  });
 }}
];
async function read(url,signal,headers){
 const r=await fetch(url,{signal,credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',headers});
 if(r.status===429)throw Error('limited');
 if(!r.ok)throw Error('unavailable');
 return r.json();
}
let running=null,fetching=false,batch=[],links=[];
function draw(){
 const view=links.filter(x=>filter.value==='all'||x.type===filter.value);
 results.replaceChildren();
 if(view.length===0&&!fetching)results.append(node('li',links.length?'No matches in this filter.':batch.some(x=>x.state==='ok')?'No matches in the sources that responded. Try different words or search the wider web.':'No providers responded. Try again or search the wider web.'));
 for(const r of view){
  const li=node('li'),source=node('div',[...r.via].join(' + ')+' · '+new URL(r.url).hostname,'source');
  const a=node('a',r.title);a.href=r.url;a.target='_blank';a.rel='noreferrer';
  li.append(source,a);if(r.context)li.append(node('p',r.context));results.append(li);
 }
 status.textContent=fetching?'Searching sources…':view.length+' '+(view.length===1?'result':'results')+(batch.some(x=>x.state!=='ok')?' · Some sources couldn’t respond.':'');
 $('checks').replaceChildren(...batch.map(x=>node('li',x.name+' · '+labels[x.state])));
}
async function search(){
 const q=input.value.trim().replace(/\s+/g,' ');if(!q)return;
 running?.abort();const run=running=new AbortController();
 const link=new URL('https://duckduckgo.com/');link.searchParams.set('q',q);$('web').href=link;
 $('answer').hidden=false;$('examples').hidden=true;document.body.classList.add('has-query');
 fetching=true;batch=[];links=[];filter.value='all';draw();
 const done=await Promise.all(providers.map(async p=>{
  const timeout=AbortSignal.timeout(7200),signal=AbortSignal.any([run.signal,timeout]);
  try{return {name:p.name,state:'ok',rows:await p.run(q,signal)}}
  catch(e){return {name:p.name,state:timeout.aborted?'timeout':e.message==='limited'?'limited':'failed',rows:[]}}
 }));
 if(run!==running)return;
 fetching=false;batch=done;links=combine([{rows:onDevice(q)},...done],q);draw();
}
form.addEventListener('submit',e=>{e.preventDefault();search()});
filter.addEventListener('change',draw);
$('examples').addEventListener('click',e=>{if(e.target.tagName==='BUTTON'){input.value=e.target.textContent;search();}});
