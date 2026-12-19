import {CART_KEY} from './config.js?v=47f92604be938b7c';
import {escapeHtml} from './render.js?v=47f92604be938b7c';
import {cartDiscountRub,rubPriceOf,openWhatsApp,openTelegram,copyOrder} from './checkout.js?v=47f92604be938b7c';

let cart=[];
function cartItemKey(item){return `${item.type}:${item.packageid||item.appid}:${item.region}`;}
function isInCart(item){const key=cartItemKey(item);return cart.some(x=>x.key===key);}
function status(text){const el=document.getElementById('checkoutStatus');if(!el)return;el.textContent=text;if(text)setTimeout(()=>{if(el.textContent===text)el.textContent='';},2600);}
function animate(){const btn=document.getElementById('cartBtn');if(!btn)return;btn.classList.remove('bump');void btn.offsetWidth;btn.classList.add('bump');setTimeout(()=>btn.classList.remove('bump'),500);}

export function syncCartButtons(root=document){
  root.querySelectorAll?.('[data-cart]').forEach(btn=>{
    try{const item=JSON.parse(decodeURIComponent(btn.dataset.cart));const active=isInCart(item);btn.classList.toggle('in-cart',active);btn.setAttribute('aria-pressed',active?'true':'false');btn.textContent=btn.classList.contains('currency-buy')?(active?'✓ В корзине':'🛒 Добавить в корзину'):(active?'✓ В корзине':'Добавить в корзину');}catch(_){ }
  });
}

function renderCart(){
  const body=document.getElementById('cartBody');if(!body)return;
  const discount=cartDiscountRub(cart),prices=cart.map(rubPriceOf),canTotal=cart.length>0&&prices.every(v=>v!==null),subtotal=canTotal?prices.reduce((a,b)=>a+b,0):null,finalTotal=canTotal?Math.max(0,subtotal-discount):null;
  const items=cart.length?cart.map((x,i)=>`<div class="cart-item"><button class="remove" data-remove="${i}">Удалить</button><strong>${escapeHtml(x.name)}</strong><br><small>${escapeHtml(x.type==='currency'?'Игровая валюта':(x.type==='dlc'?'DLC':'Игра'))} · ${escapeHtml(x.region)} · ${escapeHtml(x.price)}</small></div>`).join(''):'<div class="empty">Корзина пуста</div>';
  const summary=cart.length?`<div class="cart-summary"><div class="cart-row"><span>Позиций</span><strong>${cart.length}</strong></div>${canTotal?`<div class="cart-row"><span>Сумма</span><strong>${subtotal.toLocaleString('ru-RU')} ₽</strong></div>`:''}<div class="cart-row cart-discount"><span>Скидка за количество</span><span>−${discount.toLocaleString('ru-RU')} ₽</span></div>${canTotal?`<div class="cart-row cart-total"><span>Итого</span><span>${finalTotal.toLocaleString('ru-RU')} ₽</span></div>`:''}<div class="cart-note">1 позиция — без скидки; 2 — −500 ₽; 3 — −1 000 ₽; 4 — −1 500 ₽. Каждая следующая игра или DLC увеличивает скидку ещё на 500 ₽.</div><div class="checkout-actions"><button class="checkout-btn telegram" id="telegramOrderBtn">Оформить через Telegram</button><button class="checkout-btn whatsapp" id="whatsappOrderBtn">Оформить через WhatsApp</button><button class="checkout-btn copy" id="copyOrderBtn">Скопировать заказ</button><button class="checkout-btn clear" id="clearCartBtn">Очистить корзину</button></div><div class="checkout-status" id="checkoutStatus"></div></div>`:'';
  body.innerHTML=items+summary;
  body.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{cart.splice(Number(b.dataset.remove),1);save();});
  document.getElementById('telegramOrderBtn')?.addEventListener('click',()=>{if(!openTelegram(cart))status('Корзина пуста');});
  document.getElementById('whatsappOrderBtn')?.addEventListener('click',()=>{if(!openWhatsApp(cart))status('Корзина пуста');});
  document.getElementById('copyOrderBtn')?.addEventListener('click',async()=>status(await copyOrder(cart)?'Заказ скопирован':'Корзина пуста'));
  document.getElementById('clearCartBtn')?.addEventListener('click',()=>{if(!cart.length){status('Корзина уже пуста');return;}if(!confirm('Очистить всю корзину?'))return;cart=[];save();status('Корзина очищена');});
}

function save(){localStorage.setItem(CART_KEY,JSON.stringify(cart));const count=document.getElementById('cartCount'),btn=document.getElementById('cartBtn');if(count)count.textContent=cart.length;if(btn)btn.classList.toggle('has-items',cart.length>0);renderCart();syncCartButtons(document);}
function toggle(item){const key=cartItemKey(item),i=cart.findIndex(x=>x.key===key);if(i>=0)cart.splice(i,1);else{cart.push({...item,key});animate();}save();}
function openCart(){document.getElementById('drawer')?.classList.add('open');document.getElementById('drawer')?.setAttribute('aria-hidden','false');document.getElementById('cartBackdrop')?.classList.add('open');document.body.classList.add('cart-open');}
function closeCart(){document.getElementById('drawer')?.classList.remove('open');document.getElementById('drawer')?.setAttribute('aria-hidden','true');document.getElementById('cartBackdrop')?.classList.remove('open');document.body.classList.remove('cart-open');}

export function initCart(){
  try{const v=JSON.parse(localStorage.getItem(CART_KEY)||'[]');cart=Array.isArray(v)?v:[];}catch(_){cart=[];}
  document.addEventListener('click',e=>{const btn=e.target.closest?.('[data-cart]');if(!btn)return;try{toggle(JSON.parse(decodeURIComponent(btn.dataset.cart)));}catch(_){ }});
  document.getElementById('cartBtn')?.addEventListener('click',openCart);document.getElementById('closeCart')?.addEventListener('click',closeCart);document.getElementById('cartBackdrop')?.addEventListener('click',closeCart);
  save();
  return {closeCart};
}
