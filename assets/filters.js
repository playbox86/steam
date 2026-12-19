import {PAGE_SIZE} from './config.js?v=47f92604be938b7c';
import {loadManifest,loadCardRange,loadFilterChunk,loadCardsForEntries} from './data-loader.js?v=47f92604be938b7c';

async function loadFilterRange(name,start,end,signal){
  const m=await loadManifest(false,signal);
  const info=m.filters?.[name]||{count:0,chunk_size:1000,files:[]};
  const size=Number(info.chunk_size||1000);
  if(end<=start)return [];
  const first=Math.floor(start/size),last=Math.floor((end-1)/size);
  const ids=[];for(let i=first;i<=last;i++)ids.push(i);
  const chunks=await Promise.all(ids.map(i=>loadFilterChunk(name,i,signal)));
  const merged=[];for(const rows of chunks)merged.push(...rows);
  const offset=start-first*size;
  const entries=merged.slice(offset,offset+(end-start));
  return loadCardsForEntries(entries,signal);
}

export async function loadModePage(mode,page,sortAsc=true,signal){
  const m=await loadManifest(false,signal);
  let total=Number(m.stats?.games_in_catalog||0);
  if(mode==='discounts')total=Number(m.filters?.discounts?.count||0);
  const pages=Math.max(1,Math.ceil(total/PAGE_SIZE));
  page=Math.min(pages,Math.max(1,Number(page||1)));
  const visibleStart=(page-1)*PAGE_SIZE, visibleEnd=Math.min(total,visibleStart+PAGE_SIZE);
  let start=visibleStart,end=visibleEnd;
  if(!sortAsc){start=Math.max(0,total-visibleEnd);end=Math.max(0,total-visibleStart);}
  let cards=mode==='discounts'
    ? await loadFilterRange('discounts',start,end,signal)
    : await loadCardRange(start,end,signal);
  if(!sortAsc)cards=[...cards].reverse();
  return {cards,total,page,pages};
}
