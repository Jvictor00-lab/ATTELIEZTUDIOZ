/** Relations are derived from canonical record fields, never duplicated. */
export const typeLabels={proj:'Projetos',char:'Personagens',idea:'Ideias',ref:'Referências',study:'Estudos',pal:'Paletas',resource:'Recursos externos',file:'Arquivos',folder:'Pastas',task:'Tarefas',goal:'Metas'};
const rules={proj:[['refIds',['ref'],'Referência do projeto'],['paletteIds',['pal'],'Paleta do projeto'],['studyIds',['study'],'Estudo do projeto'],['lightingRefIds',['ref'],'Iluminação do projeto']],char:[['projectIds',['proj'],'Personagem do projeto'],['refIds',['ref'],'Referência do personagem'],['studyIds',['study'],'Estudo do personagem'],['paletteIds',['pal'],'Paleta do personagem']],idea:[['projectIds',['proj'],'Ideia do projeto'],['characterIds',['char'],'Ideia do personagem'],['materialIds',['ref','study'],'Material da ideia']],study:[['refIds',['ref'],'Referência do estudo']],resource:[['projectIds',['proj'],'Recurso do projeto'],['characterIds',['char'],'Recurso do personagem']],folder:[['folderId',['folder'],'Pasta superior'],['coverRefId',['ref','study'],'Capa da pasta']]};
const fileRules=[['folderId',['folder'],'Material da pasta'],['fileProjectIds',['proj'],'Arquivo do projeto'],['fileCharacterIds',['char'],'Arquivo do personagem']];
const arr=v=>Array.isArray(v)?v:[];
export function connectionIndex(items){
 const all=new Map(items.filter(i=>i&&typeof i.id==='string').map(i=>[i.id,i]));
 const active=new Map([...all].filter(([,i])=>!i.deletedAt));const adjacent=new Map(),issues=[];
 function add(source,id,types,label){if(typeof id!=='string'||!id)return;const target=all.get(id);let reason=!target?'ausente':target.deletedAt?'na lixeira':!types.includes(target.type)?'tipo incompatível':source.id===id?'autovínculo':'';
  if(reason){issues.push({sourceId:source.id,targetId:id,label,reason});return;}
  for(const [a,b] of [[source.id,id],[id,source.id]]){if(!adjacent.has(a))adjacent.set(a,new Map());const map=adjacent.get(a);if(!map.has(b))map.set(b,new Set());map.get(b).add(label);}
 }
 for(const i of active.values()){
  for(const [key,types,label] of [...(rules[i.type]||[]),...(['ref','study','file'].includes(i.type)?fileRules:[])]){const ids=Array.isArray(i[key])?i[key]:[i[key]];for(const id of new Set(ids))add(i,id,types,label);}
  if(i.type==='proj'){for(const b of arr(i.boards))for(const el of arr(b?.elements))if(el?.refId)add(i,el.refId,['ref'],'Referência no moodboard');}
 }
 const dedup=new Map(issues.map(i=>[JSON.stringify([i.sourceId,i.targetId,i.label,i.reason]),i]));
 return {active,adjacent,issues:[...dedup.values()]};
}
export function relatedTo(index,id){return [...(index.adjacent.get(id)||[])].map(([target,labels])=>({item:index.active.get(target),labels:[...labels]})).filter(x=>x.item).sort((a,b)=>a.item.type.localeCompare(b.item.type)||String(a.item.name).localeCompare(String(b.item.name),'pt-BR'));}
export const foldConnection=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export function filterConnectionItems(index,q='',type=''){const terms=foldConnection(q).split(/\s+/).filter(Boolean);return [...index.active.values()].filter(i=>(!type||i.type===type)&&terms.every(t=>foldConnection([i.name,i.category,...arr(i.tags)].join(' ')).includes(t))).sort((a,b)=>String(a.name).localeCompare(String(b.name),'pt-BR'));}
export function connectionHref(i){const id=encodeURIComponent(i.id);const route={proj:'project',char:'character',idea:'idea',resource:'resource'}[i.type];if(route)return `#${route}?id=${id}`;if(i.type==='folder')return `#files?folder=${id}`;if(i.type==='file')return `#files?focus=${id}`;if(i.type==='task'||i.type==='goal')return `#planner?tab=${i.type==='goal'?'goals':'kanban'}&q=${encodeURIComponent(i.name||'')}`;return '';}
