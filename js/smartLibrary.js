import { renderPaged, deferredInput } from './pagedGallery.js';
/** Atellie ZtudioZ 4.5 — biblioteca integrada. Collections are optional item metadata. */
import { $, esc, toast, openModal, sanitizeUrl, formatDate, renderEmptyState } from './ui.js';
import { getItems, getItem, getObjectURL, saveItem } from './store.js';

const studyLabels = { anatomy:'Anatomia', poses:'Poses e Gestos', expressions:'Expressões', perspective:'Perspectiva', environments:'Cenários' };
const fold = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').trim();
const names = i => Array.isArray(i.collections) ? i.collections.filter(c => typeof c === 'string' && c.trim()) : [];
const category = i => i.type === 'study' ? (studyLabels[i.category] || i.category || '') : (i.category || '');
const materials = () => getItems().filter(i => i.type === 'ref' || i.type === 'study');
const imageBlob = i => i.blob instanceof Blob && i.blob.size > 0;
const distinct = values => [...new Map(values.filter(Boolean).map(v => [fold(v),v])).values()].sort((a,b)=>a.localeCompare(b,'pt-BR'));
// Built-in collection labels are available even when no items are assigned.
// Membership is still stored only in existing item metadata; never seed or rewrite user records.
const featuredCollections = {
  personagens: { name:'Personagens', icon:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5 20v-2a7 7 0 0 1 14 0v2"/></svg>' },
  inspiracoes: { name:'Inspirações', icon:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4L12 3Z"/><path d="M19 2v4M17 4h4"/></svg>' }
};
const collectionNames = items => distinct([...items.flatMap(names), ...Object.values(featuredCollections).map(c=>c.name)]);
const defaults = () => ({q:'',type:'',category:'',tag:'',project:'',collection:'',media:'',fav:false,sort:'recent',duplicates:false,layout:'grid'});
let state = defaults(), lastRoute = '', selected = new Set(), duplicateGroups = [], scanSignature = '';

export function filterMaterials(items, f, projects = [], groups = []) {
  const terms = fold(f.q).split(/\s+/).filter(Boolean);
  const project = projects.find(p=>p.id===f.project);
  const linked = new Set([...(project?.refIds || []), ...(project?.lightingRefIds || []), ...(project?.studyIds || [])]);
  const dupIds = new Set(groups.flatMap(g=>g.ids));
  return items.filter(i => {
    return (!f.type || i.type===f.type) && (!f.category || fold(category(i))===f.category)
      && (!f.tag || (i.tags||[]).some(t=>fold(t)===f.tag))
      && (!f.project || (project && linked.has(i.id)))
      && (!f.collection || (f.collection==='__none__' ? !names(i).length : names(i).some(n=>fold(n)===f.collection)))
      && (!f.media || (f.media==='image' ? imageBlob(i) : f.media==='link' ? !imageBlob(i)&&!!i.url : !imageBlob(i)&&!i.url))
      && (!f.fav || i.fav) && (!f.duplicates || dupIds.has(i.id)) && (!terms.length || (()=>{const search=fold([i.name,i.desc,i.notes,i.category,category(i),i.url,...(i.tags||[]),...names(i)].join(' '));return terms.every(t=>search.includes(t));})());
  }).sort((a,b)=> f.sort==='name' ? String(a.name).localeCompare(String(b.name),'pt-BR') : f.sort==='old' ? (a.created||0)-(b.created||0) : f.sort==='updated' ? (b.updated||0)-(a.updated||0) : (b.created||0)-(a.created||0));
}

// Exact binary duplicates, not visual similarity. Size first, hash second, byte equality last.
// Hash only narrows candidates; collisions cannot create false duplicate groups.
export async function findDuplicateMaterials(items, onProgress=()=>{}) {
  const buckets = new Map(), groups = [], failures = [];
  for (const i of items.filter(imageBlob)) {
    const list = buckets.get(i.blob.size)||[]; list.push(i); buckets.set(i.blob.size,list);
  }
  const candidates = [...buckets.values()].filter(b=>b.length>1).flat();
  const hashes = new Map(); let processed=0;
  for (const i of candidates) {
    try {
      let hash=2166136261;
      // Read bounded chunks to keep large image scans responsive.
      for(let off=0;off<i.blob.size;off+=1024*1024){
        const bytes=new Uint8Array(await i.blob.slice(off,off+1024*1024).arrayBuffer());
        for(const byte of bytes) hash=Math.imul(hash^byte,16777619);
      }
      const key=`${i.blob.size}:${hash>>>0}`;
      const matches=hashes.get(key)||[]; matches.push(i); hashes.set(key,matches);
    } catch { failures.push(i.id); }
    onProgress(++processed,candidates.length);
    if(processed%8===0) await new Promise(r=>setTimeout(r,0));
  }
  async function equal(a,b){
    for(let off=0;off<a.size;off+=1024*1024){
      const [x,y]=await Promise.all([a.slice(off,off+1024*1024).arrayBuffer(),b.slice(off,off+1024*1024).arrayBuffer()]);
      const aa=new Uint8Array(x),bb=new Uint8Array(y); if(aa.length!==bb.length||aa.some((v,j)=>v!==bb[j])) return false;
    } return true;
  }
  for(const list of hashes.values()){
    if(list.length<2) continue;
    const sets=[];
    for(const i of list){
      try {
        let match=null; for(const s of sets){if(await equal(s[0].blob,i.blob)){match=s;break;}}
        if(match) match.push(i); else sets.push([i]);
      } catch { failures.push(i.id); }
    }
    for(const s of sets.filter(s=>s.length>1)) groups.push({ids:s.map(i=>i.id),size:s[0].blob.size});
  }
  return {groups,failures};
}
const signature = items => JSON.stringify(items.map(i=>[i.id,i.updated,i.blob?.size||0]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))));

function card(i, duplicate) {
  const url = getObjectURL(i.thumb instanceof Blob ? i.thumb : null) || getObjectURL(imageBlob(i)?i.blob:null) || sanitizeUrl(i.url||'');
  return `<article class="card sl45-card" data-id="${esc(i.id)}" data-type="${esc(i.type)}">
    <div class="card-media sl45-media"><button type="button" class="studio-open-image" data-action="view" aria-label="Abrir ${esc(i.name||'material')}">${url?`<img loading="lazy" decoding="async" src="${esc(url)}" alt="${esc(i.name)}">`:'<span class="sl45-placeholder">Sem imagem</span>'}</button>
      <label class="sl45-select"><input type="checkbox" data-sl-select="${esc(i.id)}" ${selected.has(i.id)?'checked':''} aria-label="Selecionar ${esc(i.name)}"><span>Selecionar</span></label>
    </div><div class="card-body"><div class="sl45-meta"><span>${i.type==='study'?'Estudo':'Referência'}</span>${i.fav?'<span>★ Favorito</span>':''}${duplicate?'<span class="sl45-duplicate">Arquivo repetido</span>':''}</div>
    <h3 class="card-title">${esc(i.name||'Sem nome')}</h3><div class="sl45-meta">${esc(category(i)||'Sem categoria')} · ${i.created?esc(formatDate(i.created)):'Sem data'}</div>
    <div class="sl45-chips">${names(i).map(n=>`<button class="sl45-chip" data-sl-collection="${esc(fold(n))}">${esc(n)}</button>`).join('')}${(i.tags||[]).map(t=>`<button class="sl45-chip sl45-tag" data-sl-tag="${esc(fold(t))}">#${esc(t)}</button>`).join('')}</div>
    <div class="sl45-actions"><button class="btn btn-ghost btn-sm" data-action="view">Abrir</button><button class="btn btn-ghost btn-sm" data-action="edit">Editar</button><button class="btn btn-ghost btn-sm" data-action="fav" aria-label="${i.fav?'Remover dos favoritos':'Favoritar'}">${i.fav?'★':'☆'}</button>${i.type==='ref'?'<button class="btn btn-ghost btn-sm" data-action="compare">Comparar</button>':''}<button class="btn btn-ghost btn-sm btn-danger" data-action="delete">Excluir</button></div></div></article>`;
}

export function renderSmartLibrary({setPageTitle, filters={}}={}) {
  setPageTitle?.('Biblioteca inteligente','Acervo visual com mural inspirado no Pinterest');
  const route=location.hash;
  if(route!==lastRoute){state={...defaults(),type:['ref','study'].includes(filters.type)?filters.type:'',collection:fold(filters.collection||'')};selected.clear();lastRoute=route;}
  const root=$('#content');
  root.innerHTML=`<section id="smartLibrary45" class="sl45 sl45-pinterest"><div class="sl45-hero"><div><div class="sl45-eyebrow">ATELLIE ZTUDIOZ / ACERVO</div><h2>Sua coleção de ideias</h2><p>Reúna referências e estudos. Descubra conexões entre os materiais que você já salvou.</p></div><div class="sl45-actions"><button class="btn btn-primary" data-action="import">Importar imagens</button><button class="btn btn-secondary" data-action="dash-new-study">Novo estudo</button><button class="btn btn-secondary" data-action="new-ref-link">Adicionar link</button></div></div>
    <div class="sl45-stats" id="slStats"></div><div class="sl45-workspace"><aside class="sl45-side"><h3>Minhas coleções</h3><p>Seus murais temáticos, sem duplicar os arquivos.</p><div id="slCollections"></div><a class="btn btn-ghost btn-sm" href="#library?mode=classic">Estudos por categoria →</a><a class="btn btn-ghost btn-sm" href="#refs">Referências tradicionais →</a></aside>
    <div class="sl45-main"><div class="sl45-filters"><label class="sl45-search">Pesquisar<input class="form-input" id="slSearch" type="search" placeholder="Nome, descrição, categoria, tag ou coleção…" value="${esc(state.q)}"></label><div id="slFilters" class="sl45-filtergrid"></div><div class="sl45-actions"><label class="form-check"><input type="checkbox" id="slFav" ${state.fav?'checked':''}> Apenas favoritos</label><button class="btn btn-ghost btn-sm" id="slReset">Limpar filtros</button><button class="btn btn-secondary btn-sm" id="slLayout">${state.layout==='grid'?'Lista':'Grade'}</button><button class="btn btn-secondary btn-sm" id="slScan">Verificar duplicatas</button></div><div id="slScanStatus" role="status" class="sl45-caption">A verificação analisa arquivos locais idênticos; não compara imagens visualmente semelhantes.</div></div>
    <div class="sl45-bulk"><span id="slCount" aria-live="polite"></span><div class="sl45-actions"><button class="btn btn-ghost btn-sm" id="slSelectAll">Selecionar resultados</button><button class="btn btn-ghost btn-sm" id="slClearSelection">Limpar seleção</button><button class="btn btn-primary btn-sm" id="slAddCollection">Adicionar à coleção</button><button class="btn btn-secondary btn-sm" id="slRemoveCollection">Remover da coleção</button></div></div><div id="slDuplicateGroups"></div><div id="slResults" class="sl45-results"></div></div></div></section>`;
  const el=root.querySelector('#smartLibrary45'), get=id=>el.querySelector('#'+id);
  let current=[], busy=false;
  function options(label,key,values){return `<label>${label}<select class="form-select" data-sl-filter="${key}">${values.map(([v,n])=>`<option value="${esc(v)}" ${state[key]===v?'selected':''}>${esc(n)}</option>`).join('')}</select></label>`;}
  function refresh(){
    if(!el.isConnected)return;
    const all=materials(), projects=getItems().filter(i=>i.type==='proj'), collections=collectionNames(all);
    if(scanSignature && scanSignature!==signature(all)){duplicateGroups=[];scanSignature='';state.duplicates=false;get('slScanStatus').textContent='A verificação analisa arquivos locais idênticos; não compara imagens visualmente semelhantes.';}
    const counts=[['Materiais',all.length],['Referências',all.filter(i=>i.type==='ref').length],['Estudos',all.filter(i=>i.type==='study').length],['Coleções',collections.length]];
    get('slStats').innerHTML=counts.map(([n,v])=>`<div><strong>${v}</strong><span>${n}</span></div>`).join('');
    const collectionCounts=new Map();
    for(const i of all)for(const k of new Set(names(i).map(fold)))collectionCounts.set(k,(collectionCounts.get(k)||0)+1);
    const collectionCount=k=>collectionCounts.get(k)||0;
    const collectionButton = (k,n,c) => {
      const featured = Object.hasOwn(featuredCollections,k) ? featuredCollections[k] : null;
      const cover = featured ? all.find(i=>names(i).some(c=>fold(c)===k) && (imageBlob(i) || i.thumb instanceof Blob)) : null;
      const coverUrl = cover ? getObjectURL(cover.thumb instanceof Blob ? cover.thumb : cover.blob) : '';
      const thumbnail = coverUrl ? `<img loading="lazy" decoding="async" src="${esc(coverUrl)}" alt="">` : featured?.icon || '';
      return `<button type="button" class="sl45-collection ${featured?'sl45-featured-collection':''} ${state.collection===k?'active':''}" data-sl-collection="${esc(k)}" aria-pressed="${state.collection===k}">${featured?`<span class="sl45-featured-icon">${thumbnail}</span><span class="sl45-featured-label"><strong>${esc(n)}</strong><small>${c} ${c===1?'material':'materiais'}</small></span>`:`<span>${esc(n)}</span><span>${c}</span>`}</button>`;
    };
    get('slCollections').innerHTML=[collectionButton('','Todos os materiais',all.length),collectionButton('__none__','Sem coleção',all.filter(i=>!names(i).length).length),...Object.entries(featuredCollections).map(([k,c])=>collectionButton(k,c.name,collectionCount(k))),...collections.filter(n=>!Object.hasOwn(featuredCollections,fold(n))).map(n=>collectionButton(fold(n),n,collectionCount(fold(n))))].join('');
    const filtersList=[['Tipo','type',[['','Todos'],['ref','Referências'],['study','Estudos']]],['Categoria','category',[['','Todas'],...distinct(all.map(category)).map(v=>[fold(v),v])]],['Tag','tag',[['','Todas'],...distinct(all.flatMap(i=>i.tags||[])).map(v=>[fold(v),v])]],['Projeto','project',[['','Todos'],...projects.map(p=>[p.id,p.name])]],['Conteúdo','media',[['','Todos'],['image','Imagem local'],['link','Link externo'],['none','Sem imagem ou link']]],['Ordenar','sort',[['recent','Mais recentes'],['old','Mais antigos'],['updated','Última alteração'],['name','Nome A–Z']]]];
    for(const [,k,v] of filtersList)if(!v.some(([x])=>x===state[k]))state[k]=v[0][0];
    if(state.collection && state.collection!=='__none__'&&!collections.some(c=>fold(c)===state.collection))state.collection='';
    get('slFilters').innerHTML=filtersList.map(a=>options(...a)).join('');
    current=filterMaterials(all,state,projects,duplicateGroups); const ids=new Set(current.map(i=>i.id)); selected=new Set([...selected].filter(id=>ids.has(id)));
    const dupIds=new Set(duplicateGroups.flatMap(g=>g.ids));
    get('slResults').classList.toggle('is-list',state.layout==='list');get('slLayout').textContent=state.layout==='grid'?'Lista':'Grade';
    renderPaged(get('slResults'),current,i=>card(i,dupIds.has(i.id)),{key:JSON.stringify(state),empty:c=>renderEmptyState(c,{icon:'📚',title:'Nenhum material encontrado',text:'Ajuste os filtros ou adicione novas referências e estudos.'})});
    get('slDuplicateGroups').innerHTML=scanSignature?`<div class="sl45-duplicate-panel"><div><strong>${duplicateGroups.length} grupo(s) de arquivos idênticos</strong><p>Nenhum arquivo foi excluído. Revise os materiais antes de decidir o que fazer.</p></div><button class="btn btn-secondary btn-sm" id="slOnlyDuplicates" ${duplicateGroups.length?'':'disabled'}>${state.duplicates?'Mostrar todos':'Mostrar duplicatas'}</button></div>${state.duplicates?duplicateGroups.map((g,i)=>`<div class="sl45-caption">Grupo ${i+1}: ${g.ids.map(id=>esc(getItem(id)?.name||id)).join(' · ')}</div>`).join(''):''}`:'';
    updateSelection();
  }
  function updateSelection(){get('slCount').textContent=`${current.length} resultado(s) · ${selected.size} selecionado(s)`;for(const id of ['slAddCollection','slRemoveCollection','slClearSelection'])get(id).disabled=busy||!selected.size;get('slSelectAll').disabled=busy||!current.length;}
  async function manage(remove){
    const ids=[...selected]; if(!ids.length||busy)return;
    const existing=collectionNames(materials());
    await openModal(`<form><div class="form-group"><label class="form-label" for="slCollectionName">Nome da coleção</label><input id="slCollectionName" class="form-input" name="name" maxlength="80" required list="slCollectionOptions" value="${esc(state.collection && state.collection!=='__none__'?existing.find(c=>fold(c)===state.collection)||'':'')}"><datalist id="slCollectionOptions">${existing.map(n=>`<option value="${esc(n)}"></option>`).join('')}</datalist></div><p>${ids.length} material(is) selecionado(s). ${remove?'Apenas o vínculo será removido.':'Uma coleção nova será criada se o nome ainda não existir.'}</p></form>`,{title:remove?'Remover da coleção':'Adicionar à coleção',submitText:remove?'Remover vínculo':'Organizar',onSubmit:async(fd)=>{
      if(busy)return false;const raw=String(fd.get('name')||'').trim(); if(!raw||raw.length>80||fold(raw)==='__none__')throw new Error('Informe um nome válido de até 80 caracteres.');
      const canonical=existing.find(c=>fold(c)===fold(raw))||raw;
      const targets=ids.map(getItem).filter(i=>i && ['ref','study'].includes(i.type));
      if(!remove&&targets.some(i=>names(i).length>=50&&!names(i).some(n=>fold(n)===fold(raw))))throw new Error('Limite de 50 coleções por material.');
      busy=true;updateSelection();let changed=0;
      try{for(const i of targets){const before=names(i);const after=remove?before.filter(n=>fold(n)!==fold(raw)):before.some(n=>fold(n)===fold(raw))?before:[...before,canonical];if(after!==before&&after.length!==before.length){await saveItem({...i,collections:after},{historyMeta:{collection:canonical,operation:remove?'unlink':'link'}});changed++;}}toast(`${changed} material(is) atualizado(s).`,'success');return true;}
      catch(err){toast(`${changed} material(is) atualizado(s) antes do erro: ${err.message}`,'error');return false;}
      finally{busy=false;refresh();}
    }});
  }
  const scheduleSearch=deferredInput(el,refresh);
  get('slSearch').addEventListener('input',e=>{state.q=e.target.value;scheduleSearch();});
  el.addEventListener('change',e=>{const t=e.target;if(t.dataset.slFilter){state[t.dataset.slFilter]=t.value;refresh();}else if(t.id==='slFav'){state.fav=t.checked;refresh();}else if(t.dataset.slSelect){t.checked?selected.add(t.dataset.slSelect):selected.delete(t.dataset.slSelect);updateSelection();}});
  el.addEventListener('click',async e=>{
    const b=e.target.closest('button');if(!b||busy)return;
    if(b.dataset.slCollection!==undefined){state.collection=b.dataset.slCollection;refresh();}
    else if(b.dataset.slTag!==undefined){state.tag=b.dataset.slTag;refresh();}
    else if(b.id==='slReset'){const layout=state.layout;state={...defaults(),layout};get('slSearch').value='';get('slFav').checked=false;refresh();}
    else if(b.id==='slLayout'){state.layout=state.layout==='grid'?'list':'grid';refresh();}
    else if(b.id==='slSelectAll'){current.forEach(i=>selected.add(i.id));refresh();}
    else if(b.id==='slClearSelection'){selected.clear();refresh();}
    else if(b.id==='slAddCollection'||b.id==='slRemoveCollection')await manage(b.id==='slRemoveCollection');
    else if(b.id==='slOnlyDuplicates'){state.duplicates=!state.duplicates;refresh();}
    else if(b.id==='slScan'){
      b.disabled=true;const snapshot=materials(), sig=signature(snapshot);get('slScanStatus').textContent='Verificando arquivos locais…';
      try{const result=await findDuplicateMaterials(snapshot,(n,total)=>{if(el.isConnected)get('slScanStatus').textContent=`Verificando ${n}/${total} arquivos candidatos…`;});if(!el.isConnected)return;if(sig!==signature(materials())){get('slScanStatus').textContent='Acervo alterado; execute a verificação novamente.';return;}duplicateGroups=result.groups;scanSignature=sig;state.duplicates=false;refresh();get('slScanStatus').textContent=`${snapshot.filter(imageBlob).length} imagens locais consideradas; ${result.failures.length} falha(s) de leitura. Apenas arquivos idênticos.`;}
      catch(err){toast(err.message,'error');}finally{if(el.isConnected)b.disabled=false;}
    }
  });
  refresh();
}
