/** Bounded rendering; filtering and bulk operations remain independent of pagination. */
export const PAGE_SIZE = 60;
export function pageSlice(items, page=0, size=PAGE_SIZE) {
  const pages=Math.max(1,Math.ceil(items.length/size));
  const index=Math.max(0,Math.min(pages-1,Number.isFinite(page)?Math.trunc(page):0));
  const start=index*size;
  return {index,pages,start,end:Math.min(start+size,items.length),items:items.slice(start,start+size)};
}
const states=new WeakMap();
export function renderPaged(container,items,render,{key='',empty=()=>{},wrap=html=>html}={}) {
  let state=states.get(container);
  if(!state){
    const pager=document.createElement('nav');
    pager.className='gallery62-pager';pager.setAttribute('aria-label','Paginação dos materiais');
    container.after(pager);state={page:0,key,pager};states.set(container,state);
  }
  if(state.key!==key){state.key=key;state.page=0;}
  function draw(focus){
    const p=pageSlice(items,state.page);state.page=p.index;
    if(items.length)container.innerHTML=wrap(p.items.map(render).join(''));else empty(container);
    const pager=state.pager;pager.hidden=p.pages<=1;
    pager.innerHTML=`<span role="status" aria-live="polite">${items.length?p.start+1:0}–${p.end} de ${items.length} · Página ${p.index+1}/${p.pages}</span><div><button type="button" class="btn btn-secondary btn-sm" data-page62="prev" ${p.index===0?'disabled':''}>← Anterior</button><button type="button" class="btn btn-secondary btn-sm" data-page62="next" ${p.index===p.pages-1?'disabled':''}>Próxima →</button></div>`;
    if(focus){const target=pager.querySelector(`[data-page62="${focus}"]:not(:disabled)`)||pager.querySelector('button:not(:disabled)');target?.focus({preventScroll:true});container.scrollIntoView({block:'start',behavior:'instant'});}
  }
  state.pager.onclick=e=>{const b=e.target.closest('button[data-page62]');if(!b||b.disabled)return;state.page+=b.dataset.page62==='next'?1:-1;draw(b.dataset.page62);};
  draw();
}
/** Debounce per mounted view; queued callbacks cannot touch a detached page. */
export function deferredInput(element,callback,delay=150){
  let timer;
  return ()=>{clearTimeout(timer);timer=setTimeout(()=>{if(element.isConnected)callback();},delay);};
}
