const $=id=>document.getElementById(id);
const form=$('search'),input=$('q'),results=$('results'),status=$('status'),filter=$('filter');
const catalog=[
 {title:'Oddfellow Hall redevelopment: City Council minutes',url:'https://cityofmidlandmi.gov/AgendaCenter/ViewFile/Minutes/_12182023-2717#page=2',source:'City of Midland',context:'Official City Council record · December 18, 2023.',tags:'oddfellows odd fellows oddfellow hall downtown building rodd redevelopment council brownfield'},
 {title:'Oddfellow Building redevelopment: Downtown Development Authority agenda',url:'https://cityofmidlandmi.gov/AgendaCenter/ViewFile/Agenda/_10092024-2830#page=3',source:'City of Midland',context:'Official agenda · October 9, 2024.',tags:'oddfellows odd fellows oddfellow hall downtown building rodd redevelopment agenda brownfield'},
 {title:'Frequency · official website',url:'https://www.frequencyengine.com/',source:'Frequency',context:'Direct site match · not a paid placement.',tags:'frequency engine free workshop website software frequencyengine'},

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
const midland=q=>/\bmidland\b/i.test(q)&&/\b(michigan|mi|4864[0125678])\b/i.test(q);
const topic=q=>terms(q).filter(w=>!midland(q)||!['midland','michigan'].includes(w));
const tidy=q=>midland(q)?q.replace(/\bodd(?:d+)?[ -]*f[eoa]llows?\b/gi,'Odd Fellows'):q;
const localRelevance=(q,title,context='')=>{
 if(!midland(q))return true;
 const parts=words(title+' '+context),tags=topic(q);
 const locality=parts.includes('midland')||parts.includes('michigan');
 return locality&&(!tags.length||tags.some(w=>related(w,parts)));
};
const related=(word,parts)=>parts.some(x=>x===word||(word.length>=4&&(x.startsWith(word)||x.length>=4&&word.startsWith(x))));
const score=(q,s)=>terms(q).reduce((n,w)=>n+Number(related(w,words(s))),0);
const normalizeUrl=s=>{
 try{const u=new URL(s);if(u.protocol!=='https:'||u.username||u.password)return null;return u;}catch{return null}
};
function combine(groups,q){
 const map=new Map();
 groups.forEach(({rows},b)=>rows.slice(0,9).forEach((r,i)=>{
  const url=normalizeUrl(r.url);if(!url||!r.title)return;
  const key=r.type==='research'?'research:'+words(r.title.normalize('NFKC')).join(' '):url.href.split('#')[0].replace(/\/$/,'');
  const weight=(1/(6+i))+(b===0?.08:0)+(.07*score(q,r.title)/Math.max(1,terms(q).length));
  const prev=map.get(key);
  if(prev){prev.score=Math.max(prev.score,weight);prev.via.add(r.source);}
  else map.set(key,{...r,url:url.href,score:weight,via:new Set([r.source])});
 }));
 return [...map.values()].sort((a,b)=>b.score-a.score||a.title.localeCompare(b.title));
}
function onDevice(q){
 if(!midland(q))return [];
 const subjects=topic(q);
 return catalog.map(x=>({...x,type:'local',rank:subjects.filter(w=>related(w,words(x.tags))).length}))
   .filter(x=>x.rank>0||!subjects.length&&x.title.startsWith('Emergency notices')).sort((a,b)=>b.rank-a.rank);
}
function encyclopedia(name,host){
 return {name,async run(q,signal){
  const url=new URL('/w/api.php',host);
  url.search=new URLSearchParams({action:'query',list:'search',srsearch:q,srlimit:'7',srprop:'snippet',format:'json',origin:'*'});
  const data=await read(url,signal,{'Api-User-Agent':'FrequencySearch/0.1 (https://www.frequencyengine.com/)'});
  if(!Array.isArray(data.query?.search))throw Error('unexpected-response');
  return data.query.search.filter(x=>typeof x.title==='string'&&Number.isSafeInteger(x.pageid)&&x.pageid>0&&(name!=='Wikivoyage'||score(q,x.title)>=1)&&localRelevance(q,x.title,String(x.snippet??'').replace(/<[^>]*>/g,' '))).map(x=>({title:x.title,url:host+'/wiki/'+encodeURIComponent(x.title.replaceAll(' ','_')),source:name,type:'reference',context:name==='Wikipedia'?'Reference article':'Place and travel guide'}));
 }};
}
const providers=[
 encyclopedia(names[0],'https://en.wikipedia.org'),
 encyclopedia(names[1],'https://en.wikivoyage.org'),
 {name:'Open Library',async run(q,signal){
  const u=new URL('https://openlibrary.org/search.json');u.search=new URLSearchParams({q,limit:'7',fields:'key,title,subtitle,first_publish_year,author_name'});
  const j=await read(u,signal);if(!Array.isArray(j.docs))throw Error('unexpected-response');
  return j.docs.flatMap(x=>{
   if(typeof x.title!=='string'||!/^\/works\/OL[0-9]+W$/.test(x.key??'')||!localRelevance(q,x.title,x.subtitle??''))return [];
   const by=Array.isArray(x.author_name)?x.author_name.filter(n=>typeof n==='string').slice(0,2).join(', '):'';
   return [{title:x.title,url:'https://openlibrary.org'+x.key,type:'books',source:'Open Library',context:[by,Number.isInteger(x.first_publish_year)?x.first_publish_year:null].filter(Boolean).join(' · ')||'Book catalog entry'}];
  });
 }},
 {name:'Europe PMC',async run(q,signal){
  if(midland(q))return [];
  const u=new URL('https://www.ebi.ac.uk/europepmc/webservices/rest/search');u.search=new URLSearchParams({query:q,pageSize:'7',format:'json'});
  const j=await read(u,signal);if(!Array.isArray(j.resultList?.result))throw Error('unexpected-response');
  return j.resultList.result.flatMap(x=>{
   if(typeof x.title!=='string'||score(q,x.title)<Math.max(1,Math.ceil(terms(q).length*.55))||!/^[A-Z]+$/.test(x.source??'')||!/^[-A-Za-z0-9]+$/.test(x.id??''))return [];
   return [{title:x.title,url:'https://europepmc.org/article/'+x.source+'/'+x.id,type:'research',source:'Europe PMC',context:[x.source==='PPR'?'Preprint':x.journalTitle,x.pubYear].filter(Boolean).join(' · ')||'Research record'}];
  });
 }},
 {name:names[2],async run(q,signal){
  const u=new URL('https://api.crossref.org/works');
  u.search=new URLSearchParams({'query.bibliographic':q,rows:'9',select:'title,DOI,publisher,published,type'});
  const data=await read(u,signal);
  if(!Array.isArray(data.message?.items))throw Error('unexpected-response');
  return data.message.items.flatMap(x=>{
   const title=x.title?.[0],doi=x.DOI;
   if(typeof title!=='string'||typeof doi!=='string'||!/^10\.\d{4,9}\/\S+$/i.test(doi)||score(q,title)<Math.max(1,Math.ceil(terms(q).length*.55))||!localRelevance(q,title))return [];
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
const archiveProvider={name:'Internet Archive',async run(q,signal){
 const normalized=midland(q)?q.replace(/\bmi\b/gi,'Michigan'):q;
 const keys=terms(normalized).slice(0,8);
 if(!keys.length)return [];
 const exact=keys.map(w=>'('+['title','subject','description'].map(field=>field+':"'+w+'"').join(' OR ')+')').join(' AND ');
 const u=new URL('https://archive.org/advancedsearch.php');
 u.search=new URLSearchParams([['q','mediatype:texts AND '+exact],...['identifier','title','date','year'].map(f=>['fl[]',f]),['rows','12'],['output','json']]);
 const data=await read(u,signal);
 if(!Array.isArray(data.response?.docs))throw Error('unexpected-response');
 return data.response.docs.flatMap(x=>{
  if(typeof x.title!=='string'||typeof x.identifier!=='string'||!/^[A-Za-z0-9_.-]{1,150}$/.test(x.identifier)||x.identifier==='.'||x.identifier==='..')return [];
  const year=[x.year,x.date].flat().map(s=>String(s??'').match(/^(1[0-9]{3}|20[0-9]{2})(?:$|-)/)?.[1]).find(Boolean);
  return [{title:x.title,url:'https://archive.org/details/'+encodeURIComponent(x.identifier),source:'Internet Archive',type:'archive',context:year?'Catalog date: '+year:'Catalog date not listed'}];
 });
}};
let running=null,fetching=false,batch=[],links=[],archiveMode=false;
function setScope(archive){
 if(archiveMode===archive)return;
 running?.abort();running=null;archiveMode=archive;
 $('standard-mode').setAttribute('aria-pressed',String(!archive));
 $('archive-mode').setAttribute('aria-pressed',String(archive));
 $('archive-intro').hidden=!archive;
 $('examples').hidden=archive;$('archive-examples').hidden=!archive;
 $('filter-label').hidden=archive;results.replaceChildren();$('checks').replaceChildren();status.textContent='';
 $('answer').hidden=true;document.body.classList.remove('has-query');
 input.focus();
}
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
 $('checks').replaceChildren(...batch.map(x=>node('li',x.name+' · '+(x.state==='ok'?x.rows.length+' matching '+(x.rows.length===1?'result':'results'):labels[x.state]))));
}
async function search(){
 const q=input.value.trim().replace(/\s+/g,' ');if(!q)return;
 const isArchive=archiveMode;
 running?.abort();const run=running=new AbortController();
 const link=new URL('https://duckduckgo.com/');link.searchParams.set('q',q);$('web').href=link;
 $('answer').hidden=false;$('examples').hidden=true;$('archive-examples').hidden=true;document.body.classList.add('has-query');
 fetching=true;batch=[];links=[];filter.value='all';draw();
 const query=tidy(q);
 const chosen=isArchive?[archiveProvider]:providers.filter(p=>p.name!=='Europe PMC'||!midland(query));
 const done=await Promise.all(chosen.map(async p=>{
  const timeout=AbortSignal.timeout(7200),signal=AbortSignal.any([run.signal,timeout]);
  try{return {name:p.name,state:'ok',rows:await p.run(query,signal)}}
  catch(e){return {name:p.name,state:timeout.aborted?'timeout':e.message==='limited'?'limited':'failed',rows:[]}}
 }));
 if(run!==running)return;
 fetching=false;batch=done;links=combine(isArchive?done:[{rows:onDevice(query)},...done],query);draw();
}
form.addEventListener('submit',e=>{e.preventDefault();search()});
filter.addEventListener('change',draw);
$('standard-mode').addEventListener('click',()=>setScope(false));
$('archive-mode').addEventListener('click',()=>setScope(true));
for(const id of ['examples','archive-examples'])$(id).addEventListener('click',e=>{if(e.target.tagName==='BUTTON'){input.value=e.target.textContent;search();}});
