/** Análise determinística local. Não realiza reconhecimento semântico nem envia dados. */
export function analyzePixels(data, width, height) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || data.length !== width*height*4) throw new Error('Imagem inválida.');
  const histogram = new Map(), zones = Array(9).fill(0), zoneCounts = Array(9).fill(0);
  let count=0, lum=0, lum2=0, sat=0, warm=0, cool=0, shadows=0, lights=0;
  for(let i=0;i<data.length;i+=4){
    if(data[i+3]<128) continue;
    const r=data[i],g=data[i+1],b=data[i+2], l=(.2126*r+.7152*g+.0722*b)/255, max=Math.max(r,g,b), min=Math.min(r,g,b), s=max?(max-min)/max:0;
    count++;lum+=l;lum2+=l*l;sat+=s;shadows+=l<.25?1:0;lights+=l>.75?1:0;
    if(s>.18){if(r>b+20)warm++;if(b>r+20)cool++;}
    const p=i/4, x=p%width,y=Math.floor(p/width), z=Math.min(2,Math.floor(y*3/height))*3+Math.min(2,Math.floor(x*3/width));zones[z]+=l;zoneCounts[z]++;
    const key=[r>>4,g>>4,b>>4].join(',');const bucket=histogram.get(key)||[0,0,0,0];bucket[0]+=r;bucket[1]+=g;bucket[2]+=b;bucket[3]++;histogram.set(key,bucket);
  }
  if(!count)throw new Error('A imagem não contém pixels suficientemente opacos.');
  const colors=[];for(const [r,g,b,n] of [...histogram.values()].sort((a,b)=>b[3]-a[3])){
    const rgb=[r,g,b].map(v=>Math.round(v/n));if(colors.some(c=>Math.hypot(...c.rgb.map((v,i)=>v-rgb[i]))<35))continue;
    colors.push({rgb,h:'#'+rgb.map(v=>v.toString(16).padStart(2,'0')).join('').toUpperCase(),n:`Cor ${colors.length+1}`});if(colors.length===6)break;
  }
  const average=lum/count,contrast=Math.sqrt(Math.max(0,lum2/count-average**2)),saturation=sat/count;
  const tone=average<.35?'escura':average>.65?'clara':'intermediária';
  const temperature=warm>cool*1.4&&warm>count*.08?'quente':cool>warm*1.4&&cool>count*.08?'fria':'neutra ou mista';
  const tags=[`luminosidade ${tone}`,`temperatura ${temperature}`,contrast>.23?'contraste alto':contrast<.12?'contraste baixo':'contraste médio',saturation>.55?'cores saturadas':saturation<.2?'baixa saturação':'saturação moderada'];
  const cells=zones.map((v,i)=>zoneCounts[i]?v/zoneCounts[i]:null);const brightest=cells.reduce((best,v,i)=>v!==null&&(best===-1||v>cells[best])?i:best,-1);
  return {colors:colors.map(({h,n})=>({h,n})),tags,average,contrast,saturation,shadows:shadows/count,lights:lights/count,temperature,cells,brightest,
    summary:`Imagem de luminosidade ${tone}, temperatura ${temperature} e ${tags[2]}.`,
    composition:`A região ${['superior esquerda','superior central','superior direita','central esquerda','central','central direita','inferior esquerda','inferior central','inferior direita'][brightest]} tem a maior luminosidade média. Isso não identifica o foco narrativo ou os objetos da cena.`,
    nextSteps:[contrast<.12?'Experimente separar luz e sombra para reforçar a leitura.':'Compare os valores em escala de cinza para avaliar a hierarquia.', 'Teste a distribuição dos pontos de interesse com a grade de terços.', 'Use as cores dominantes como ponto de partida e ajuste conforme a intenção artística.']};
}
export function normalizeSuggestions(raw){
  const text=(v,max=3000)=>typeof v==='string'?v.trim().slice(0,max):'';
  const tags=[...new Set((Array.isArray(raw?.tags)?raw.tags:[]).filter(t=>typeof t==='string').map(t=>text(t,40)).filter(Boolean))].slice(0,12);
  const colors=[...new Set((Array.isArray(raw?.colors)?raw.colors:[]).map(c=>typeof c==='string'?c:c?.h).filter(c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c)).map(c=>c.toUpperCase()))].slice(0,8).map((h,i)=>({h,n:`Cor ${i+1}`}));
  return {summary:text(raw?.summary),composition:text(raw?.composition),answer:text(raw?.answer,6000),tags,colors,nextSteps:(Array.isArray(raw?.nextSteps)?raw.nextSteps:[]).map(t=>text(t,500)).filter(Boolean).slice(0,8)};
}
export async function readArtwork(blob){
  if(!(blob instanceof Blob)||blob.size>25*1024*1024||!/^image\/(png|jpeg|webp|gif|bmp|avif)$/i.test(blob.type))throw new Error('Escolha PNG, JPEG, WebP, GIF, BMP ou AVIF de até 25 MB.');
  const url=URL.createObjectURL(blob);
  try{
    const img=new Image();await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Tempo limite de leitura.')),10000);img.onload=()=>{clearTimeout(timer);resolve()};img.onerror=()=>{clearTimeout(timer);reject(new Error('Não foi possível ler a imagem.'))};img.src=url;});
    if(!img.naturalWidth||!img.naturalHeight)throw new Error('Imagem vazia.');
    const canvas=document.createElement('canvas'), scale=Math.min(1,192/Math.max(img.naturalWidth,img.naturalHeight));canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0,canvas.width,canvas.height);
    const result=analyzePixels(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height);
    const preview=document.createElement('canvas'), factor=Math.min(1,1024/Math.max(img.naturalWidth,img.naturalHeight));preview.width=Math.max(1,Math.round(img.naturalWidth*factor));preview.height=Math.max(1,Math.round(img.naturalHeight*factor));const p=preview.getContext('2d');p.fillStyle='#ffffff';p.fillRect(0,0,preview.width,preview.height);p.drawImage(img,0,0,preview.width,preview.height);
    return {result, image:preview.toDataURL('image/jpeg',.85),width:img.naturalWidth,height:img.naturalHeight};
  }finally{URL.revokeObjectURL(url);}
}
