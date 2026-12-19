import {getCachedCard,loadDetailShard} from './data-loader.js?v=47f92604be938b7c';
import {dlcHtml,includedItemsHtml,mergeCurrencyGroupsForDisplay,currencyGroupHtml} from './render.js?v=47f92604be938b7c';
import {syncCartButtons} from './cart.js?v=47f92604be938b7c';

function close(){const modal=document.getElementById('contentModal');if(!modal)return;modal.classList.remove('open');modal.setAttribute('aria-hidden','true');document.body.classList.remove('modal-open');}

async function getFullCard(game,signal){
  if(!game)return game;
  if(!(game.dlc_count||game.currency_count||game.included_count))return game;
  const shard=Number(game._detail_shard);
  if(!Number.isFinite(shard))return game;
  const rows=await loadDetailShard(shard,signal);
  const extra=rows[String(game.appid)]||{};
  let parentExtra={};
  if(extra.parent_appid){
    const parentShard=Number(game._parent_detail_shard);
    const prow=await loadDetailShard(Number.isFinite(parentShard)?parentShard:shard,signal);
    parentExtra=prow[String(extra.parent_appid)]||{};
  }
  return {...game,...parentExtra,...extra};
}

async function open(game,kind){
  if(!game)return;
  const modal=document.getElementById('contentModal'),title=document.getElementById('contentModalTitle'),body=document.getElementById('contentModalBody');if(!modal||!title||!body)return;
  title.textContent=kind==='currency'?`${game.name} — игровая валюта`:kind==='included'?`${game.name} — что входит`:`${game.name} — DLC / Дополнения`;
  body.innerHTML='<div class="catalog-loading">Загрузка…</div>';modal.classList.add('open');modal.setAttribute('aria-hidden','false');document.body.classList.add('modal-open');
  const controller=new AbortController();modal._detailAbort?.abort?.();modal._detailAbort=controller;
  const paint=async()=>{
    try{
      const full=await getFullCard(game,controller.signal);if(controller.signal.aborted)return;
      if(kind==='currency'){
        const groups=mergeCurrencyGroupsForDisplay(full.currency_groups||[]);body.innerHTML=groups.length?groups.map(currencyGroupHtml).join(''):'<div class="empty">Игровая валюта не найдена</div>';
      }else if(kind==='included'){
        body.innerHTML=(full.included_items||[]).length?includedItemsHtml(full.included_items):'<div class="empty">Steam не вернул состав этого издания</div>';
      }else{
        body.innerHTML=(full.dlc||[]).length?`<div class="modal-grid">${full.dlc.map(dlcHtml).join('')}</div>`:'<div class="empty">Дополнения не найдены</div>';
      }
      syncCartButtons(body);
    }catch(err){
      if(controller.signal.aborted)return;
      console.error(err);body.innerHTML='<div class="load-error">Не удалось загрузить подробные данные.<br><button class="retry-btn" type="button">Повторить</button></div>';body.querySelector('.retry-btn')?.addEventListener('click',()=>{body.innerHTML='<div class="catalog-loading">Загрузка…</div>';paint();},{once:true});
    }
  };
  await paint();
}

export function initModal(){
  document.addEventListener('click',e=>{const btn=e.target.closest?.('[data-modal-kind]');if(!btn)return;const game=getCachedCard(btn.dataset.gameId);open(game,btn.dataset.modalKind);});
  document.getElementById('contentModalClose')?.addEventListener('click',close);
  document.getElementById('contentModal')?.addEventListener('click',e=>{if(e.target.id==='contentModal')close();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')close();});
  return {close};
}
