import {PAGE_SIZE,RENDER_BATCH_SIZE} from './config.js?v=47f92604be938b7c';

let activeObserver=null;
let renderToken=0;

export function escapeHtml(value=''){
  return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'})[c]);
}

export function formattedPrice(p){
  if(!p||p.available===false) return '';
  if(p.is_free) return 'Бесплатно';
  const rub=Number(p.rub_final);
  if(Number.isFinite(rub)) return `${rub.toLocaleString('ru-RU')} ₽`;
  if(p.rub_final_formatted) return p.rub_final_formatted;
  if(p.final_formatted) return p.final_formatted;
  return `${(Number(p.final||0)/100).toFixed(2)} ${escapeHtml(p.currency||'')}`;
}

export function formattedInitial(p){
  if(!p||p.available===false) return '';
  const rub=Number(p.rub_initial);
  if(Number.isFinite(rub)) return `${rub.toLocaleString('ru-RU')} ₽`;
  if(p.rub_initial_formatted) return p.rub_initial_formatted;
  if(p.initial_formatted) return p.initial_formatted;
  return `${(Number(p.initial||0)/100).toFixed(2)} ${escapeHtml(p.currency||'')}`;
}

function formatDiscountEndDate(timestamp){
  const ts=Number(timestamp||0); if(!Number.isFinite(ts)||ts<=0) return '';
  const d=new Date(ts*1000); if(Number.isNaN(d.getTime())) return '';
  try{return new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(d).replace(/\s*г\.$/,'');}
  catch(_){return d.toISOString().slice(0,10);}
}

function discountEndHtml(p,discounted){
  if(!discounted) return '';
  const text=formatDiscountEndDate(p?.discount_end_date);
  return text?`<div class="discount-end">Скидка до ${escapeHtml(text)}</div>`:'';
}

export function priceBlock(p,regionLabel,item){
  if(!p||p.available===false){
    return `<div class="region"><div class="region-name">${regionLabel}</div><div class="unavailable">Недоступно в регионе</div></div>`;
  }
  if(p.is_free){
    return `<div class="region"><div class="region-head"><span class="region-name">${regionLabel}</span></div><div class="price"><span class="free-label">Бесплатно</span></div></div>`;
  }
  const discounted=Number(p.discount_percent||0)>0 && Number(p.rub_initial||p.initial||0)>Number(p.rub_final||p.final||0);
  const priceHtml=discounted
    ? `<span class="old">${formattedInitial(p)}</span><span class="new">${formattedPrice(p)}</span><span class="discount">-${p.discount_percent}%</span>`
    : `<span class="regular">${formattedPrice(p)}</span>`;
  const isUA=/(?:Украина|\bUA\b)/i.test(String(regionLabel||''));
  const packageid=isUA?(item.ua_purchase_id??item.packageid??null):(item.tr_purchase_id??item.packageid??null);
  const payload=encodeURIComponent(JSON.stringify({
    appid:item.appid,packageid,name:item.name,region:regionLabel,price:formattedPrice(p),
    price_rub:p.price_rub??p.rub_final??null,type:item.itemType||'game'
  }));
  return `<div class="region"><div class="region-head"><span class="region-name">${regionLabel}</span></div><div class="price">${priceHtml}</div>${discountEndHtml(p,discounted)}<button class="buy" data-cart="${payload}">Добавить в корзину</button></div>`;
}

function gameInfoHtml(g){
  const lang=g.russian_label||(g.russian?.full_audio?'Рус (Озвучка)':g.russian?.subtitles?'Рус (Субтитры)':g.russian?.supported?'Русский язык':'Русского языка нет');
  const langClass=g.russian_status_class||(g.russian?.supported?'ru':'no-ru');
  const cat=Number(g.steam_deck_compat_category);
  let deck='';
  if(cat===3) deck='<span class="info-chip deck-yes">Steam Deck: Да (Verified)</span>';
  else if(cat===2) deck='<span class="info-chip deck-yes">Steam Deck: Да (Playable)</span>';
  else if(cat===1) deck='<span class="info-chip deck-no">Steam Deck: Нет</span>';
  else if(cat===0) deck='<span class="info-chip deck-unknown">Steam Deck: Не проверено</span>';
  return `<div class="info-line"><span class="info-chip ${langClass}">${escapeHtml(lang)}</span>${deck}</div>`;
}

export function cardHtml(g){
  const rating=g.rating_percent!=null?`${g.rating_percent}% положительных${g.reviews?` · ${Number(g.reviews).toLocaleString('ru-RU')} отзывов`:''}`:'Рейтинг ещё не сформирован';
  const sale=g.has_discount?'<div class="sale-badge">СКИДКА</div>':(g.has_any_discount?'<div class="sale-badge">DLC СО СКИДКОЙ</div>':'');
  const item={...g,itemType:'game'};
  return `<article class="card" data-id="${g.appid}"><div class="cover">${g.image?`<img loading="lazy" decoding="async" fetchpriority="low" src="${escapeHtml(g.image)}" alt="">`:''}${g.is_preorder?'<div class="preorder-badge">ПРЕДЗАКАЗ</div>':''}${sale}</div><div class="body"><h2 class="title">${escapeHtml(g.name)}</h2><div class="meta">${rating}${g.release_date?` · ${escapeHtml(g.release_date)}`:''}</div>${gameInfoHtml(g)}${priceBlock(g.ua,'🇺🇦 Украина',item)}${priceBlock(g.tr,'🇹🇷 Турция',item)}${(g.dlc_count||g.currency_count||g.included_count)?`<div class="content-btns">${g.included_count?`<button class="content-open-btn included" data-modal-kind="included" data-game-id="${g.appid}">Что входит</button>`:''}${g.dlc_count?`<button class="content-open-btn" data-modal-kind="dlc" data-game-id="${g.appid}">DLC / Дополнения · ${g.dlc_count}</button>`:''}${g.currency_count?`<button class="content-open-btn currency" data-modal-kind="currency" data-game-id="${g.appid}">Игровая валюта · ${g.currency_count}</button>`:''}</div>`:''}</div></article>`;
}

export function dlcHtml(d){
  const item={...d,itemType:'dlc'};
  return `<article class="modal-item">${d.image?`<img class="modal-item-cover" loading="lazy" src="${escapeHtml(d.image)}" alt="${escapeHtml(d.name)}" onerror="this.style.display='none'">`:''}<div class="modal-item-body"><div class="modal-item-title">${escapeHtml(d.name)}</div>${priceBlock(d.ua,'🇺🇦 Украина',item)}${priceBlock(d.tr,'🇹🇷 Турция',item)}</div></article>`;
}

export function includedItemsHtml(items){
  const labels={game:'Игра',dlc:'DLC',package:'Пакет',app:'Контент'};
  return `<div class="included-list">${(items||[]).map(item=>{
    const kind=String(item?.kind||'app');
    const id=item?.appid?`AppID ${item.appid}`:(item?.packageid?`Package ${item.packageid}`:'');
    return `<div class="included-row"><div><div class="included-name">${escapeHtml(item?.name||'Без названия')}</div>${id?`<div class="meta">${escapeHtml(id)}</div>`:''}</div><span class="included-kind">${escapeHtml(labels[kind]||labels.app)}</span></div>`;
  }).join('')}</div>`;
}

function coinIcon(){return `<svg class="currency-coins" viewBox="0 0 48 48" aria-hidden="true"><ellipse cx="19" cy="31" rx="12" ry="5" fill="none" stroke="currentColor" stroke-width="3"/><path d="M7 31v6c0 3 5 6 12 6s12-3 12-6v-6" fill="none" stroke="currentColor" stroke-width="3"/><ellipse cx="29" cy="18" rx="12" ry="5" fill="none" stroke="currentColor" stroke-width="3"/><path d="M17 18v6c0 3 5 6 12 6s12-3 12-6v-6" fill="none" stroke="currentColor" stroke-width="3"/></svg>`;}

function fallbackDenomination(name=''){
  let text=String(name||'').replace(/\s*[-–—]\s*(?:[$€£₴₺¥₽]\s*)?\d[\d\s.,]*(?:\s*(?:[$€£₴₺¥₽]|USD|UAH|TRY|TL|EUR|GBP))?\s*$/i,'').trim();
  const amount='(\\d{1,3}(?:[\\s\\u00A0]\\d{3})+|\\d+)';
  const unit='(?:FC\\s*Points?|FIFA\\s*Points?|COD\\s*Points?|Call\\s+of\\s+Duty\\s+Points?|V[\\s-]*Bucks?|Minecoins?|Robux|Apex\\s+Coins?|Helix\\s+Credits?|R6\\s+Credits?|Points?|Coins?|Credits?|Tokens?|Gems?|Crystals?|Shards?|Diamonds?|Platinum|VC)';
  let m=text.match(new RegExp(unit+'\\s*(?:x|×|:|-)?\\s*'+amount+'\\b','i'));
  if(m){const n=Number(m[1].replace(/\D/g,''));if(Number.isFinite(n))return n;}
  m=text.match(new RegExp('\\b'+amount+'\\s*(?:x|×|:|-)?\\s*'+unit+'\\b','i'));
  if(m){const n=Number(m[1].replace(/\D/g,''));if(Number.isFinite(n))return n;}
  const all=text.match(/\d{1,3}(?:[\s\u00A0]\d{3})+|\d+/g); if(!all?.length)return null;
  const n=Number(all[all.length-1].replace(/\D/g,'')); return Number.isFinite(n)?n:null;
}

function currencyRegionBlock(p,regionLabel,item){
  if(!p||p.available===false)return `<div class="currency-region-card"><div class="currency-region-name">${regionLabel}</div><div class="currency-unavailable">Недоступно в регионе</div></div>`;
  const discounted=Number(p.discount_percent||0)>0&&Number(p.rub_initial||p.initial||0)>Number(p.rub_final||p.final||0);
  const priceHtml=discounted?`<span class="old">${formattedInitial(p)}</span><span class="new">${formattedPrice(p)}</span><span class="discount">-${p.discount_percent}%</span>`:`<span class="regular">${formattedPrice(p)}</span>`;
  const payload=encodeURIComponent(JSON.stringify({appid:item.appid,packageid:item.packageid??null,name:item.name,region:regionLabel,price:formattedPrice(p),price_rub:p.price_rub??p.rub_final??null,type:'currency'}));
  return `<div class="currency-region-card"><div class="currency-region-name">${regionLabel}</div><div class="currency-region-price">${priceHtml}</div>${discountEndHtml(p,discounted)}<button class="currency-buy" data-cart="${payload}">🛒 Добавить в корзину</button></div>`;
}

function isFcGroup(group){
  const text=[group?.game_name,group?.name,group?.currency_label].filter(Boolean).join(' ').toLowerCase().replace(/[™®©]/g,' ').replace(/[^a-z0-9а-яё]+/gi,' ').replace(/\s+/g,' ').trim();
  return /(?:^| )ea sports fc(?: |$)/i.test(text)||/(?:^| )fifa(?: |$)/i.test(text)||/(?:^| )fc points?(?: |$)/i.test(text);
}

export function mergeCurrencyGroupsForDisplay(groups){
  const map=new Map(), order=[];
  for(const group of groups||[]){
    const key=String(group.currency_label||group.name||'currency').trim().toLowerCase().replace(/[^a-z0-9а-яё]+/gi,' ').trim();
    if(!map.has(key)){map.set(key,{...group,options:[]});order.push(key);}
    const target=map.get(key), existing=new Map(target.options.map(o=>[Number(o.packageid)||String(o.name||''),o]));
    for(const opt of group.options||[]){
      const k=Number(opt.packageid)||String(opt.name||'');
      if(!existing.has(k)){const copy={...opt};copy.denomination=copy.denomination??fallbackDenomination(copy.name);target.options.push(copy);existing.set(k,copy);}
      else{const cur=existing.get(k);if(!cur.ua?.available&&opt.ua?.available)cur.ua=opt.ua;if(!cur.tr?.available&&opt.tr?.available)cur.tr=opt.tr;}
    }
  }
  return order.map(key=>{const g=map.get(key);g.options=[...g.options].sort((a,b)=>{const da=Number(a.denomination??fallbackDenomination(a.name)),db=Number(b.denomination??fallbackDenomination(b.name));const av=Number.isFinite(da),bv=Number.isFinite(db);if(av&&bv&&da!==db)return da-db;if(av&&!bv)return-1;if(!av&&bv)return 1;return String(a.name||'').localeCompare(String(b.name||''),'ru',{numeric:true,sensitivity:'base'});});g.option_count=g.options.length;return g;});
}

export function currencyGroupHtml(group){
  const count=Number(group.option_count||0),label=group.currency_label||'Игровая валюта',gameName=group.game_name||'',fc=isFcGroup(group);
  const opts=[...(group.options||[])].sort((a,b)=>fc?(Number(a.denomination??fallbackDenomination(a.name))-Number(b.denomination??fallbackDenomination(b.name))):String(a.name||'').localeCompare(String(b.name||''),'ru',{numeric:true,sensitivity:'base'}));
  const rows=opts.map((opt,index)=>{
    const item={appid:group.appid,packageid:opt.packageid,name:opt.name,itemType:'currency'};
    if(!fc)return `<div class="currency-option tone-${index%6}"><div class="currency-generic-card"><div class="currency-generic-kicker">Вариант покупки</div><div class="currency-generic-name">${escapeHtml(String(opt.name||'Вариант игровой валюты').trim())}</div></div>${currencyRegionBlock(opt.ua,'🇺🇦 UA Украина',item)}${currencyRegionBlock(opt.tr,'🇹🇷 TR Турция',item)}</div>`;
    const denom=opt.denomination??fallbackDenomination(opt.name);const txt=denom!=null?Number(denom).toLocaleString('ru-RU'):'—';
    return `<div class="currency-option tone-${index%6}"><div class="currency-denom-card">${coinIcon()}<div class="currency-denom-text"><div class="currency-denom-number">${escapeHtml(txt)}</div><div class="currency-denom-label">${escapeHtml(label)}</div></div></div>${currencyRegionBlock(opt.ua,'🇺🇦 UA Украина',item)}${currencyRegionBlock(opt.tr,'🇹🇷 TR Турция',item)}</div>`;
  }).join('');
  return `<section class="currency-group"><div class="currency-hero"><div class="currency-hero-info"><div class="currency-kicker">Игровая валюта</div><div class="currency-group-title">${escapeHtml(group.name)}</div><div class="currency-group-count">Вариантов покупки: ${count.toLocaleString('ru-RU')}</div><div class="currency-badges"><span class="currency-badge primary">◈ ${escapeHtml(label)}</span>${gameName?`<span class="currency-badge">🎮 ${escapeHtml(gameName)}</span>`:''}<span class="currency-badge">${count.toLocaleString('ru-RU')} ${fc?(count===1?'номинал':'номиналов'):(count===1?'вариант':'вариантов')}</span></div></div></div><div class="currency-table-head"><div>${fc?'Номинал':'Вариант покупки'}</div><div>UA Украина</div><div>TR Турция</div></div><div class="currency-options">${rows}</div></section>`;
}

export function cancelIncremental(){if(activeObserver){activeObserver.disconnect();activeObserver=null;}renderToken++;}

export function renderCardsIncremental(container,cards,{onBatch}={}){
  cancelIncremental();
  const token=renderToken;
  container.innerHTML='';
  if(!cards?.length){container.innerHTML='<div class="empty">Ничего не найдено</div>';return;}
  let pos=0, sentinel=null;
  const append=()=>{
    if(token!==renderToken)return;
    const batch=cards.slice(pos,pos+RENDER_BATCH_SIZE); pos+=batch.length;
    container.insertAdjacentHTML('beforeend',batch.map(cardHtml).join(''));
    onBatch?.(container);
    if(pos>=cards.length){activeObserver?.disconnect();activeObserver=null;sentinel?.remove();}
  };
  append();
  if(pos>=cards.length)return;
  sentinel=document.createElement('div');sentinel.className='catalog-sentinel';container.appendChild(sentinel);
  if('IntersectionObserver'in window){
    activeObserver=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){sentinel.remove();append();if(pos<cards.length)container.appendChild(sentinel);}}, {rootMargin:'800px 0px'});
    activeObserver.observe(sentinel);
  }else{
    const timer=setInterval(()=>{if(token!==renderToken||pos>=cards.length){clearInterval(timer);return;}append();},20);
  }
}

export function renderError(container,message,retry){
  cancelIncremental();
  container.innerHTML=`<div class="load-error">${escapeHtml(message)}${retry?'<br><button class="retry-btn" type="button">Повторить</button>':''}</div>`;
  if(retry)container.querySelector('.retry-btn')?.addEventListener('click',retry,{once:true});
}

export function updatePager(currentPage,totalItems){
  const pages=Math.max(1,Math.ceil(Number(totalItems||0)/PAGE_SIZE));
  const page=Math.min(pages,Math.max(1,currentPage));
  const info=document.getElementById('pagerInfo'),prev=document.getElementById('prevPageBtn'),next=document.getElementById('nextPageBtn'),wrap=document.getElementById('catalogPager');
  if(info)info.textContent=`Страница ${page.toLocaleString('ru-RU')} из ${pages.toLocaleString('ru-RU')}`;
  if(prev)prev.disabled=page<=1;if(next)next.disabled=page>=pages;if(wrap)wrap.style.display=totalItems?'flex':'none';
  return {page,pages};
}

export function updateResultCount(mode,totalAll,filteredCount,shownCount,hasQuery){
  const el=document.getElementById('resultCount');if(!el)return;
  const label=mode==='discounts'?`Найдено <span>${Number(filteredCount).toLocaleString('ru-RU')}</span> из ${Number(totalAll).toLocaleString('ru-RU')} игр · фильтр: скидки`:`Найдено <span>${Number(filteredCount).toLocaleString('ru-RU')}</span> из ${Number(totalAll).toLocaleString('ru-RU')} игр`;
  el.innerHTML=label+` · на странице: ${Number(shownCount).toLocaleString('ru-RU')}`+(hasQuery?' · поиск активен':'');
}

export function refreshStatsText(data){
  const st=data?.stats||{},el=document.getElementById('stats');if(!el)return;
  const dlc=Number(st.visible_paid_dlc??st.dlc_in_catalog??0);
  el.textContent=`Каталог: ${Number(st.games_in_catalog||0).toLocaleString('ru-RU')} игр · ${dlc.toLocaleString('ru-RU')} DLC · ${Number(st.currency_options_in_catalog||0).toLocaleString('ru-RU')} вариантов игровой валюты · ${Number(st.preorder_games||0).toLocaleString('ru-RU')} предзаказов · обновлено ${data.generated_at?new Date(data.generated_at).toLocaleString('ru-RU'):'—'}`;
}
