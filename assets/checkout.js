import {TELEGRAM_USERNAME,WHATSAPP_PHONE,DISCOUNT_PER_EXTRA_ITEM_RUB} from './config.js?v=47f92604be938b7c';

export function rubPriceOf(item){
  const n=Number(item?.price_rub);return Number.isFinite(n)&&n>0?n:null;
}
export function cartDiscountRub(cart){return Math.max(0,(cart?.length||0)-1)*DISCOUNT_PER_EXTRA_ITEM_RUB;}

export function buildOrderText(cart){
  if(!cart?.length)return '';
  const prices=cart.map(rubPriceOf),canTotal=prices.every(v=>v!==null);
  const subtotal=canTotal?prices.reduce((a,b)=>a+b,0):null,discount=cartDiscountRub(cart),finalTotal=canTotal?Math.max(0,subtotal-discount):null;
  const lines=['🎮 НОВЫЙ ЗАКАЗ STEAM','','Позиции заказа:'];
  cart.forEach((item,index)=>lines.push(`${index+1}. ${item.type==='currency'?'Игровая валюта':(item.type==='dlc'?'DLC':'Игра')}: ${item.name}`,`   Регион: ${item.region}`,`   Цена: ${item.price}`,''));
  lines.push(`Количество позиций: ${cart.length}`);
  if(canTotal)lines.push(`Сумма: ${subtotal.toLocaleString('ru-RU')} ₽`);
  lines.push(discount>0?`Скидка за количество: −${discount.toLocaleString('ru-RU')} ₽`:'Скидка за количество: 0 ₽');
  if(canTotal)lines.push(`ИТОГО: ${finalTotal.toLocaleString('ru-RU')} ₽`);
  lines.push('','Пожалуйста, подтвердите заказ.');return lines.join('\n');
}

export function openWhatsApp(cart){if(!cart?.length)return false;window.open(`https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent(buildOrderText(cart))}`,'_blank','noopener');return true;}
export function openTelegram(cart){if(!cart?.length)return false;window.open(`https://t.me/${TELEGRAM_USERNAME}?text=${encodeURIComponent(buildOrderText(cart))}`,'_blank','noopener');return true;}
export async function copyOrder(cart){
  const text=buildOrderText(cart);if(!text)return false;
  try{await navigator.clipboard.writeText(text);}catch(_){const ta=document.createElement('textarea');ta.value=text;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();document.execCommand('copy');ta.remove();}
  return true;
}
