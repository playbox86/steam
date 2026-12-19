const ROOT = new URL('../', import.meta.url);
let manifest = null;
let manifestPromise = null;
const cardCache = new Map();
const detailCache = new Map();
const searchCache = new Map();
const nameCache = new Map();
const filterCache = new Map();
let nameMapPromise = null;
const cardById = new Map();

function urlFor(path, version=''){
  const url = new URL(path, ROOT);
  if(version) url.searchParams.set('v', version);
  return url;
}

async function fetchJsonRaw(url,{signal,cache='default'}={}){
  const response = await fetch(url,{signal,cache});
  if(!response.ok) throw new Error(`${response.status} ${response.statusText}: ${url.pathname}`);
  return response.json();
}

export async function loadManifest(force=false, signal){
  if(!force && manifest) return manifest;
  if(!force && manifestPromise) return manifestPromise;
  const promise = fetchJsonRaw(urlFor('data/manifest.json'),{signal,cache:force?'reload':'no-cache'})
    .then(data=>{
      if(!data || !data.build_id) throw new Error('Пустой или повреждённый manifest.json');
      manifest=data;
      return data;
    });
  manifestPromise=promise;
  try{return await promise;}
  finally{if(manifestPromise===promise) manifestPromise=null;}
}

async function fetchBuildPayload(path,{signal,retry=true}={}){
  const m=await loadManifest(false,signal);
  const data=await fetchJsonRaw(urlFor(path,m.build_id),{signal});
  if(data?.v===m.build_id) return data;
  if(!retry) throw new Error(`Версия ${path} не совпадает с manifest`);
  const fresh=await loadManifest(true,signal);
  const retried=await fetchJsonRaw(urlFor(path,fresh.build_id),{signal,cache:'reload'});
  if(retried?.v!==fresh.build_id) throw new Error(`Не удалось синхронизировать ${path} с manifest`);
  return retried;
}

export async function loadBootstrap(signal){
  const m=await loadManifest(false,signal);
  const payload=await fetchBuildPayload(m.bootstrap,{signal});
  for(const card of payload.games||[]) cardById.set(Number(card.appid),card);
  return payload;
}

export function seedCards(cards){
  for(const card of cards||[]) cardById.set(Number(card.appid),card);
}

export function getCachedCard(appid){return cardById.get(Number(appid));}

export async function loadCardChunk(chunkId,signal){
  chunkId=Number(chunkId);
  if(cardCache.has(chunkId)) return cardCache.get(chunkId);
  const m=await loadManifest(false,signal);
  const path=m.cards.files[chunkId];
  if(!path) throw new Error(`Неизвестный блок карточек ${chunkId}`);
  const promise=fetchBuildPayload(path,{signal}).then(payload=>{
    const rows=payload.rows||[];
    for(const card of rows) cardById.set(Number(card.appid),card);
    return rows;
  }).catch(err=>{cardCache.delete(chunkId);throw err;});
  cardCache.set(chunkId,promise);
  return promise;
}

export async function loadCardRange(start,end,signal){
  const m=await loadManifest(false,signal);
  const size=Number(m.cards.chunk_size||1);
  if(end<=start) return [];
  const first=Math.floor(start/size), last=Math.floor((end-1)/size);
  const ids=[]; for(let id=first;id<=last;id++) ids.push(id);
  const chunks=await Promise.all(ids.map(id=>loadCardChunk(id,signal)));
  const merged=[]; for(const rows of chunks) merged.push(...rows);
  const offset=start-first*size;
  return merged.slice(offset,offset+(end-start));
}

export async function loadCardsForEntries(entries,signal){
  const ids=[...new Set((entries||[]).map(e=>Number(e?.[1])).filter(Number.isFinite))];
  await Promise.all(ids.map(id=>loadCardChunk(id,signal)));
  return (entries||[]).map(e=>getCachedCard(e?.[0])).filter(Boolean);
}

export async function loadDetailShard(shardId,signal){
  shardId=Number(shardId);
  if(detailCache.has(shardId)) return detailCache.get(shardId);
  const m=await loadManifest(false,signal);
  const path=m.details.files[shardId];
  if(!path) return {};
  const promise=fetchBuildPayload(path,{signal}).then(p=>p.rows||{})
    .catch(err=>{detailCache.delete(shardId);throw err;});
  detailCache.set(shardId,promise); return promise;
}

export async function loadSearchBucket(bucketId,signal){
  bucketId=Number(bucketId);
  if(searchCache.has(bucketId)) return searchCache.get(bucketId);
  const m=await loadManifest(false,signal);
  const path=m.search.files[bucketId];
  const promise=fetchBuildPayload(path,{signal}).then(payload=>{
    const grouped={};
    for(const row of payload.rows||[]){
      const key=row?.[0], entry=row?.[1];
      if(!key||!entry) continue;
      (grouped[key] ||= []).push(entry);
    }
    return grouped;
  }).catch(err=>{searchCache.delete(bucketId);throw err;});
  searchCache.set(bucketId,promise); return promise;
}

export async function loadNameBucket(bucketId,signal){
  bucketId=Number(bucketId);
  if(nameCache.has(bucketId)) return nameCache.get(bucketId);
  const m=await loadManifest(false,signal);
  const path=m.names.files[bucketId];
  const promise=fetchBuildPayload(path,{signal}).then(p=>p.rows||[])
    .catch(err=>{nameCache.delete(bucketId);throw err;});
  nameCache.set(bucketId,promise); return promise;
}


export async function loadNameMap(signal){
  if(nameMapPromise) return nameMapPromise;
  const m=await loadManifest(false,signal);
  const path=m.search?.name_map;
  if(!path) return {};
  nameMapPromise=fetchBuildPayload(path,{signal}).then(p=>p.rows||{}).catch(err=>{nameMapPromise=null;throw err;});
  return nameMapPromise;
}

export async function loadFilterChunk(name,chunkId,signal){
  const key=`${name}:${Number(chunkId)}`;
  if(filterCache.has(key)) return filterCache.get(key);
  const m=await loadManifest(false,signal);
  const info=m.filters?.[name];
  const path=info?.files?.[Number(chunkId)];
  if(!path) return [];
  const promise=fetchBuildPayload(path,{signal}).then(p=>{
    const rows=p.rows||[];
    // New format: compact [appid, card_shard] references.
    if(p?.format==='card_refs_v1'||info?.format==='card_refs_v1') return rows;
    // Backward compatibility with older builds that stored full cards here.
    seedCards(rows);
    return rows.map(card=>[Number(card?.appid),Number(card?._card_shard||0)])
      .filter(row=>Number.isFinite(row[0])&&row[0]>0);
  }).catch(err=>{filterCache.delete(key);throw err;});
  filterCache.set(key,promise); return promise;
}

export async function prefetchFilterFirst(name){
  try{await loadFilterChunk(name,0);}catch(_){ }
}
