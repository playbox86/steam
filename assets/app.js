import {PAGE_SIZE} from './config.js?v=47f92604be938b7c';
import {loadManifest,loadBootstrap,loadCardsForEntries,prefetchFilterFirst,seedCards} from './data-loader.js?v=47f92604be938b7c';
import {loadModePage} from './filters.js?v=47f92604be938b7c';
import {searchCatalog} from './search.js?v=47f92604be938b7c';
import {renderCardsIncremental,renderError,updatePager,updateResultCount,refreshStatsText} from './render.js?v=47f92604be938b7c';
import {initCart,syncCartButtons} from './cart.js?v=47f92604be938b7c';
import {initModal} from './modal.js?v=47f92604be938b7c';

const catalog=document.getElementById('catalog');
const search=document.getElementById('search');
let manifest=null,bootstrap=null,mode='all',sortAsc=true,currentPage=1;
let searchEntries=null,searchController=null,renderGeneration=0,searchTimer=null;

function totalAll(){return Number(manifest?.stats?.games_in_catalog||bootstrap?.stats?.games_in_catalog||0);}
function setBusy(busy){catalog.classList.toggle('is-updating',busy);if(busy)catalog.setAttribute('aria-busy','true');else catalog.removeAttribute('aria-busy');}
function afterBatch(root){syncCartButtons(root);}

function paint(cards,total,{hasQuery=false}={}){
  seedCards(cards);renderCardsIncremental(catalog,cards,{onBatch:afterBatch});
  updateResultCount(mode,totalAll(),total,cards.length,hasQuery);const p=updatePager(currentPage,total);currentPage=p.page;setBusy(false);
}

async function paintSearchPage(generation){
  if(generation!==renderGeneration||!searchEntries)return;
  const total=searchEntries.length,pages=Math.max(1,Math.ceil(total/PAGE_SIZE));currentPage=Math.min(pages,Math.max(1,currentPage));
  const start=(currentPage-1)*PAGE_SIZE,entries=searchEntries.slice(start,start+PAGE_SIZE);
  try{setBusy(true);const cards=await loadCardsForEntries(entries,searchController?.signal);if(generation!==renderGeneration)return;paint(cards,total,{hasQuery:true});}
  catch(err){if(err?.name==='AbortError')return;console.error(err);renderError(catalog,'Не удалось загрузить найденные карточки.',()=>paintSearchPage(generation));setBusy(false);}
}

async function runSearch(raw,generation){
  searchController?.abort();searchController=new AbortController();const signal=searchController.signal;
  searchEntries=null;currentPage=1;setBusy(true);const counter=document.getElementById('resultCount');if(counter)counter.textContent='Быстрый поиск…';
  try{
    const entries=await searchCatalog(raw,{mode,sortAsc,signal,onInstant:async cards=>{
      if(signal.aborted||generation!==renderGeneration)return;
      currentPage=1;paint(cards,cards.length,{hasQuery:true});setBusy(true);
    }});
    if(signal.aborted||generation!==renderGeneration)return;
    searchEntries=entries;await paintSearchPage(generation);
  }catch(err){
    if(err?.name==='AbortError')return;console.error(err);setBusy(false);renderError(catalog,'Не удалось загрузить быстрый поисковый индекс.',()=>runSearch(raw,generation));if(counter)counter.textContent='Ошибка быстрого поиска';
  }
}

async function paintModePage(generation){
  searchController?.abort();searchEntries=null;
  try{
    setBusy(true);
    if(mode==='all'&&currentPage===1&&sortAsc&&bootstrap?.games?.length){paint(bootstrap.games,totalAll());return;}
    const result=await loadModePage(mode,currentPage,sortAsc);
    if(generation!==renderGeneration)return;
    currentPage=result.page;paint(result.cards,result.total);
  }catch(err){console.error(err);setBusy(false);renderError(catalog,'Не удалось загрузить эту страницу каталога.',()=>paintModePage(generation));}
}

async function render(resetPage=false){
  if(resetPage)currentPage=1;
  const generation=++renderGeneration,raw=search.value.trim();
  if(raw){await runSearch(raw,generation);return;}
  await paintModePage(generation);
}

function scheduleRender(delay=30){clearTimeout(searchTimer);const expected=++renderGeneration;searchTimer=setTimeout(()=>{searchTimer=null;renderGeneration=expected-1;render(true);},delay);}

async function goPage(delta){
  const total=searchEntries?searchEntries.length:(mode==='discounts'?Number(manifest?.filters?.discounts?.count||0):totalAll());
  const pages=Math.max(1,Math.ceil(total/PAGE_SIZE)),target=Math.min(pages,Math.max(1,currentPage+delta));if(target===currentPage)return;
  currentPage=target;const generation=++renderGeneration;
  if(searchEntries)await paintSearchPage(generation);else await paintModePage(generation);
  catalog.scrollIntoView({behavior:'smooth',block:'start'});
}

function initEvents(){
  document.querySelectorAll('.tab').forEach(btn=>btn.addEventListener('click',()=>{
    document.querySelectorAll('.tab').forEach(x=>x.classList.remove('active'));btn.classList.add('active');mode=btn.dataset.mode||'all';render(true);
  }));
  search.addEventListener('input',()=>scheduleRender(30));
  document.getElementById('sortBtn')?.addEventListener('click',e=>{sortAsc=!sortAsc;e.currentTarget.textContent=sortAsc?'По названию ↑':'По названию ↓';render(true);});
  document.getElementById('prevPageBtn')?.addEventListener('click',()=>goPage(-1));
  document.getElementById('nextPageBtn')?.addEventListener('click',()=>goPage(1));
}

function initMobileHeader(){
  const topbar=document.querySelector('.topbar');if(!topbar)return;let raf=0;
  const update=()=>{raf=0;if(window.innerWidth>650){topbar.classList.remove('mobile-collapsed');return;}const y=Math.max(0,window.scrollY||document.documentElement.scrollTop||0);const overlay=document.body.classList.contains('cart-open')||document.body.classList.contains('modal-open');if(overlay)return;if(y>48)topbar.classList.add('mobile-collapsed');else if(y<8)topbar.classList.remove('mobile-collapsed');};
  addEventListener('scroll',()=>{if(!raf)raf=requestAnimationFrame(update);},{passive:true});addEventListener('resize',update,{passive:true});update();
}

async function start(){
  initCart();initModal();initEvents();initMobileHeader();
  try{
    manifest=await loadManifest();bootstrap=await loadBootstrap();refreshStatsText(bootstrap);currentPage=1;paint(bootstrap.games||[],totalAll());
    const prefetch=()=>prefetchFilterFirst('discounts');
    if('requestIdleCallback'in window)requestIdleCallback(prefetch,{timeout:2500});else setTimeout(prefetch,1200);
  }catch(err){console.error(err);setBusy(false);renderError(catalog,'Не удалось загрузить стартовые данные каталога.',()=>location.reload());}
}
start();
