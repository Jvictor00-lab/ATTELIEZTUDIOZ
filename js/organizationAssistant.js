/** Organization suggestions use metadata only, never a remote request. */
import {getItems,getItem,saveItem} from './store.js';
import {esc,toast} from './ui.js';
const arr=v=>Array.isArray(v)?v:[];
const fold=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const stop=new Set(['para','com','uma','das','dos','que','por','como','sem','nos','nas','sobre','mais','seu','sua','este','esta','isso','the','and']);
const tokens=v=>new Set(fold(v).split(/[^\p{L}\p{N}]+/u).filter(t=>t.length>=3&&!stop.has(t)));
const labels={ref:'Referência',study:'Estudo',pal:'Paleta',proj:'Projeto',char:'Personagem',idea:'Ideia',task:'Tarefa',goal:'Meta',folder:'Pasta',file:'Arquivo',resource:'Recurso'};
const active=i=>i&&!i.deletedAt&&Object.hasOwn(labels,i.type);
const text=i=>[i.name,i.desc,i.category,i.body,i.notes,i.alias,i.role,i.universe,i.creator,i.resourceKind,...arr(i.tags),...arr(i.collections)].join(' ');
function links(i){return new Set(['refIds','studyIds','paletteIds','lightingRefIds','projectIds','characterIds','fileProjectIds','fileCharacterIds'].flatMap(k=>arr(i[k])));}
export function relatedMaterials(items,source,query='',limit=12){
 const terms=tokens(source?text(source):query),sourceLinks=source?links(source):new Set();
 const queryTerms=tokens(query);return items.filter(i=>active(i)&&i.id!==source?.id).map(i=>{
  const words=tokens(text(i)),shared=[...terms].filter(t=>words.has(t)),matched=[...queryTerms].filter(t=>words.has(t));
  const direct=!!source&&(sourceLinks.has(i.id)||links(i).has(source.id));
  const sharedTags=source?arr(i.tags).filter(t=>arr(source.tags).some(s=>fold(s)===fold(t))):[];
  const score=direct?100+shared.length:shared.length+sharedTags.length*3;
  return {item:i,score:score+matched.length*2,reasons:[...(direct?['Vínculo cadastrado']:[]),...sharedTags.map(t=>'Tag: '+t),...shared.slice(0,5).map(t=>'Termo: '+t),...matched.slice(0,5).map(t=>'Busca: '+t)],matches:matched.length};
 }).filter(r=>r.score>0&&(!queryTerms.size||r.matches===queryTerms.size)).sort((a,b)=>b.score-a.score||String(a.item.name).localeCompare(String(b.item.name),'pt-BR')).slice(0,limit);
}
export function organizationSuggestions(items,source){
 if(!source||!['ref','study'].includes(source.type))return {tags:[],collections:[]};
 const related=relatedMaterials(items,source,'',20).filter(r=>['ref','study'].includes(r.item.type));
 const rank=(key,max)=>{const existing=new Set(arr(source[key]).map(fold)),map=new Map();for(const {item,score} of related)for(const value of arr(item[key])){if(typeof value!=='string'||!value.trim()||value.length>(key==='tags'?40:80))continue;const k=fold(value);if(existing.has(k))continue;const old=map.get(k);map.set(k,{value:old?.value||value,weight:(old?.weight||0)+score});}return [...map.values()].sort((a,b)=>b.weight-a.weight||a.value.localeCompare(b.value,'pt-BR')).slice(0,max).map(x=>x.value);};
 return {tags:rank('tags',8),collections:rank('collections',6)};
}
export function organizationOverview(items){const all=items.filter(active),media=all.filter(i=>['ref','study'].includes(i.type));return {untagged:media.filter(i=>!arr(i.tags).length).length,uncollected:media.filter(i=>!arr(i.collections).length).length,ideas:all.filter(i=>i.type==='idea'&&!arr(i.projectIds).length&&!arr(i.characterIds).length).length,tasks:all.reduce((n,i)=>n+(i.type==='task'&&!i.done?1:i.type==='proj'?arr(i.tasks).filter(t=>t&&!t.done).length:0),0)};}
export function renderOrganizationAssistant(root){
 const container=root.querySelector('#org59');if(!container)return;
 let sourceId='',query='',busy=false;
 container.innerHTML=`<div class="artist50-result-head"><div><span class="artist50-eyebrow">ORGANIZAÇÃO INTELIGENTE · 5.9</span><h3>Encontre conexões no seu acervo</h3></div><span class="artist50-badge">Local · sem API</span></div><p class="artist50-muted">Recomendações por palavras, tags e vínculos cadastrados. Não reconhece o conteúdo visual nem usa um modelo semântico.</p><div id="org59Stats" class="artist50-metrics"></div><div class="org59-inputs"><label class="form-label">Material de referência<select id="org59Source" class="form-select"></select></label><label class="form-label">Pesquisar no acervo<input type="search" id="org59Query" class="form-input" placeholder="Ex.: personagem luz fantasia" maxlength="200"></label></div><div id="org59Suggestions"></div><div id="org59Results" class="org59-results" aria-live="polite"></div>`;
 const q=id=>container.querySelector('#'+id);
 function draw(){const items=getItems().filter(active),source=items.find(i=>i.id===sourceId);if(!source)sourceId='';const overview=organizationOverview(items);q('org59Stats').innerHTML=[['Sem tags',overview.untagged,'#library'],['Sem coleção',overview.uncollected,'#library?collection=__none__'],['Ideias sem vínculo',overview.ideas,'#ideas'],['Tarefas pendentes',overview.tasks,'#planner']].map(([n,v,href])=>`<div><strong>${v}</strong><span>${n}</span><a href="${href}">Revisar →</a></div>`).join('');q('org59Source').innerHTML='<option value="">Escolha um material (opcional)</option>'+items.map(i=>`<option value="${esc(i.id)}" ${sourceId===i.id?'selected':''}>${esc(i.name||'Sem nome')} · ${labels[i.type]}</option>`).join('');
 const suggestions=organizationSuggestions(items,source),has=suggestions.tags.length||suggestions.collections.length;
 q('org59Suggestions').innerHTML=source&&['ref','study'].includes(source.type)?`<h4>Sugestões para ${esc(source.name)}</h4>${has?`<p class="artist50-muted">Baseadas em materiais relacionados. Selecione o que deseja adicionar.</p>${['tags','collections'].map(k=>suggestions[k].length?`<h4>${k==='tags'?'Tags':'Coleções'}</h4><div class="artist50-tags">${suggestions[k].map(v=>`<label><input type="checkbox" data-org59-kind="${k}" value="${esc(v)}"> ${esc(v)}</label>`).join('')}</div>`:'').join('')}<button id="org59Apply" class="btn btn-primary btn-sm" ${busy?'disabled':''}>Aplicar selecionados</button>`:'<p class="artist50-muted">Não há sugestões novas com base no acervo atual.</p>'}`:'';
 const results=source||query.trim()?relatedMaterials(items,source,query):[];
 q('org59Results').innerHTML=`<h4>${source?'Materiais relacionados':'Resultados da pesquisa'}</h4>${results.length?results.map(({item,reasons})=>`<article class="org59-result" data-id="${esc(item.id)}"><div><small>${labels[item.type]}</small><strong>${esc(item.name||'Sem nome')}</strong><p>${esc(reasons.join(' · '))}</p></div>${['task','goal','folder','file'].includes(item.type)?`<a class="btn btn-secondary btn-sm" href="#search?q=${encodeURIComponent(item.name||'')}">Encontrar</a>`:'<button class="btn btn-secondary btn-sm" data-action="view">Abrir</button>'}</article>`).join(''):`<p class="artist50-muted">${source||query.trim()?'Nenhuma conexão encontrada. Experimente outros termos ou tags.':'Escolha um material ou digite uma busca.'}</p>`}`;
 }
 q('org59Source').addEventListener('change',e=>{sourceId=e.target.value;draw();});let timer;q('org59Query').addEventListener('input',e=>{query=e.target.value;clearTimeout(timer);timer=setTimeout(()=>{if(container.isConnected)draw();},150);});
 container.addEventListener('click',async e=>{if(e.target.closest('#org59Apply')===null||busy)return;const item=getItem(sourceId);if(!item||!['ref','study'].includes(item.type))return;const patch={};for(const k of ['tags','collections']){const additions=[...container.querySelectorAll(`[data-org59-kind="${k}"]:checked`)].map(x=>x.value);patch[k]=[...arr(item[k])];for(const v of additions)if(!patch[k].some(t=>fold(t)===fold(v)))patch[k].push(v);if(patch[k].length>50){toast('Limite de 50 tags ou coleções.','error');return;}}if(!container.querySelector('[data-org59-kind]:checked')){toast('Selecione uma sugestão.','info');return;}busy=true;e.target.disabled=true;try{await saveItem({...item,...patch},{historyMeta:{operation:'organization-assistant'}});toast('Sugestões aplicadas.','success');}catch(err){toast(err.message,'error');}finally{busy=false;if(container.isConnected)draw();}});draw();
}
