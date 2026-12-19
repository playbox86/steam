import {loadManifest,loadSearchBucket,loadNameBucket,loadCardsForEntries,loadNameMap} from './data-loader.js?v=47f92604be938b7c';

const RU_TO_EN_KEYS = {
  'й':'q','ц':'w','у':'e','к':'r','е':'t','н':'y','г':'u','ш':'i','щ':'o','з':'p','х':'[','ъ':']',
  'ф':'a','ы':'s','в':'d','а':'f','п':'g','р':'h','о':'j','л':'k','д':'l','ж':';','э':"'",
  'я':'z','ч':'x','с':'c','м':'v','и':'b','т':'n','ь':'m','б':',','ю':'.'
};
const EN_TO_RU_KEYS = Object.fromEntries(Object.entries(RU_TO_EN_KEYS).map(([k,v])=>[v,k]));

// Поисковые псевдонимы. Они применяются ко всему каталогу, поэтому не нужно
// вручную прописывать data-search для десятков тысяч карточек.
const STRONG_QUERY_ALIASES = {
  'fc':['ea sports fc'],
  'фк':['ea sports fc'],
  'фс':['ea sports fc'],
  'fifa':['ea sports fc'],
  'фифа':['ea sports fc'],
  'gta':['grand theft auto'],
  'гта':['grand theft auto'],
  'rdr':['red dead redemption'],
  'рдр':['red dead redemption'],
  'nfs':['need for speed'],
  'нфс':['need for speed'],
  'cod':['call of duty'],
  'код':['call of duty'],
  'cs':['counter strike'],
  'кс':['counter strike']
};

const PHRASE_QUERY_ALIASES = {
  'fifa':'ea sports fc',
  'фифа':'ea sports fc',
  'фар край':'far cry',
  'фаркрай':'far cry',
  'farcry':'far cry',
  'ведьмак':'the witcher witcher',
  'зэ витчер':'the witcher witcher',
  'гта':'gta grand theft auto',
  'джитиэй':'gta grand theft auto',
  'grand theft auto':'gta grand theft auto',
  'резидент ивел':'resident evil',
  'резидент эвил':'resident evil',
  'обитель зла':'resident evil',
  'кс':'counter strike',
  'контра':'counter strike',
  'контр страйк':'counter strike',
  'колда':'call of duty',
  'код':'call of duty',
  'callofduty':'call of duty',
  'батла':'battlefield',
  'батлфилд':'battlefield',
  'ассасин':'assassin creed',
  'ассасин крид':'assassin creed',
  'кредо убийцы':'assassin creed',
  'ред дед':'red dead redemption',
  'рдр':'red dead redemption rdr',
  'нфс':'need for speed',
  'нид фор спид':'need for speed',
  'симс':'the sims sims',
  'мортал комбат':'mortal kombat',
  'теккен':'tekken',
  'форза':'forza',
  'хало':'halo',
  'дум':'doom',
  'сталкер':'stalker',
  'элден ринг':'elden ring',
  'дарк соулс':'dark souls',
  'киберпанк':'cyberpunk',
  'майнкрафт':'minecraft',
  'фарминг симулятор':'farming simulator',
  'футбол менеджер':'football manager',
  'гоат симулятор':'goat simulator',
  'симулятор козла':'goat simulator',
  'симулятор козы':'goat simulator',
  'золотое издание':'gold edition',
  'голд издание':'gold edition',
  'полное издание':'complete edition',
  'полная версия':'complete edition',
  'делюкс издание':'deluxe edition',
  'расширенное издание':'deluxe edition',
  'ультимейт издание':'ultimate edition',
  'ультимативное издание':'ultimate edition',
  'максимальное издание':'ultimate edition',
  'премиум издание':'premium edition',
  'специальное издание':'special edition',
  'коллекционное издание':'collector edition',
  'юбилейное издание':'anniversary edition',
  'легендарное издание':'legendary edition',
  'королевское издание':'royal edition',
  'издание игра года':'goty',
  'игра года':'goty',
  'режиссерская версия':'director s cut',
  'режиссёрская версия':'director s cut',
  'стандартное издание':'standard edition',
  'полный набор':'complete pack'
};

// Русские смысловые слова -> английские слова, которые реально встречаются
// в названиях Steam. Благодаря этому, например, "симулятор козла" находит
// Goat Simulator, а "теннис" — игры с Tennis в названии.
const RU_WORD_ALIASES = {
  'симулятор':'simulator','симуляторы':'simulator','симулятора':'simulator',
  'козел':'goat','козёл':'goat','козла':'goat','коза':'goat','козы':'goat',
  'теннис':'tennis','тенис':'tennis',
  'футбол':'football soccer','футбольный':'football soccer',
  'баскетбол':'basketball','хоккей':'hockey',
  'гонки':'racing race','гонка':'racing race','гоночный':'racing race',
  'машина':'car cars driving','машины':'car cars driving','авто':'car cars driving','автомобиль':'car cars driving',
  'мотоцикл':'motorcycle bike','мотоциклы':'motorcycle bike',
  'ферма':'farm farming','фермер':'farm farming','фермерский':'farm farming',
  'рыбалка':'fishing','рыба':'fishing fish',
  'охота':'hunting hunter','охотник':'hunting hunter',
  'поезд':'train railway','поезда':'train railway',
  'самолет':'plane aircraft flight','самолёт':'plane aircraft flight','самолеты':'plane aircraft flight','самолёты':'plane aircraft flight',
  'корабль':'ship naval','корабли':'ship naval',
  'танк':'tank','танки':'tank tanks',
  'зомби':'zombie zombies',
  'война':'war','войны':'war',
  'космос':'space','космический':'space',
  'город':'city','города':'city',
  'строительство':'builder building construction','строитель':'builder building construction',
  'выживание':'survival','выживалка':'survival',
  'ужасы':'horror','хоррор':'horror',
  'приключение':'adventure','приключения':'adventure',
  'стратегия':'strategy','стратегии':'strategy',
  'головоломка':'puzzle','головоломки':'puzzle',
  'рпг':'rpg role playing','ролевая':'rpg role playing',
  'шутер':'shooter','стрелялка':'shooter',
  'драки':'fighting fighter','драка':'fighting fighter',
  'спорт':'sports sport',
  'менеджер':'manager management',
  'издание':'edition','версия':'edition',
  'золотое':'gold','золотой':'gold','голд':'gold',
  'делюкс':'deluxe',
  'ультимейт':'ultimate','ультимативное':'ultimate','ультимативный':'ultimate',
  'премиум':'premium',
  'полное':'complete','полная':'complete','комплит':'complete',
  'дефинитив':'definitive','окончательное':'definitive',
  'специальное':'special','спешл':'special',
  'коллекционное':'collector',
  'юбилейное':'anniversary',
  'легендарное':'legendary',
  'королевское':'royal',
  'набор':'bundle','бандл':'bundle','комплект':'bundle',
  'коллекция':'collection','сборник':'collection',
  'ремастер':'remastered','ремейк':'remake',
  'стандарт':'standard','стандартное':'standard'
};

const TITLE_EXTRA_ALIASES = [
  [/^ea sports fc\b/i,'fifa фифа фк фс fc футбол'],
  [/\bfar cry\b/i,'фар край фаркрай'],
  [/\bgoat simulator\b/i,'симулятор козла симулятор козы гоат симулятор'],
  [/\bthe witcher\b|\bwitcher\b/i,'ведьмак зэ витчер'],
  [/\bgrand theft auto\b|\bgta\b/i,'гта джитиэй'],
  [/\bresident evil\b/i,'резидент ивел резидент эвил обитель зла'],
  [/\bcounter[\s-]*strike\b/i,'кс контра контр страйк'],
  [/\bcall of duty\b/i,'колда код'],
  [/\bbattlefield\b/i,'батла батлфилд'],
  [/\bassassin'?s? creed\b/i,'ассасин ассасин крид кредо убийцы'],
  [/\bred dead redemption\b/i,'ред дед рдр'],
  [/\bneed for speed\b/i,'нфс нид фор спид'],
  [/\bcyberpunk\b/i,'киберпанк'],
  [/\bminecraft\b/i,'майнкрафт'],
  [/\bmortal kombat\b/i,'мортал комбат'],
  [/\belden ring\b/i,'элден ринг'],
  [/\bdark souls\b/i,'дарк соулс']
];

const GENRE_SEARCH_ALIASES = {
  'action':'экшен действие боевик',
  'adventure':'приключение приключения',
  'casual':'казуальная казуальные',
  'indie':'инди',
  'rpg':'рпг ролевая',
  'simulation':'симулятор симуляция',
  'sports':'спорт спортивная',
  'racing':'гонки гонка гоночная',
  'strategy':'стратегия стратегии',
  'free to play':'бесплатная free',
  'early access':'ранний доступ'
};

function switchKeyboardLayout(value, map){
  return [...String(value||'').toLowerCase()].map(ch => map[ch] ?? ch).join('');
}

export function normalizeSearchText(value=''){
  return String(value)
    .normalize('NFC')
    .toLowerCase()
    // Убираем латинские диакритики, но НЕ раскладываем русские Й/Ё.
    .replace(/[àáâãäå]/g,'a').replace(/[èéêë]/g,'e')
    .replace(/[ìíîï]/g,'i').replace(/[òóôõö]/g,'o')
    .replace(/[ùúûü]/g,'u').replace(/[ç]/g,'c').replace(/[ñ]/g,'n')
    .replace(/[™®©]/g,' ')
    .replace(/&/g,' and ')
    .replace(/\+/g,' plus ')
    .replace(/[^a-z0-9а-яё]+/gi,' ')
    .replace(/\s+/g,' ')
    .trim();
}

function ruToLatin(value=''){
  const map={
    'а':'a','б':'b','в':'v','г':'g','д':'d','е':'e','ё':'yo','ж':'zh','з':'z','и':'i','й':'y',
    'к':'k','л':'l','м':'m','н':'n','о':'o','п':'p','р':'r','с':'s','т':'t','у':'u','ф':'f',
    'х':'kh','ц':'ts','ч':'ch','ш':'sh','щ':'shch','ъ':'','ы':'y','ь':'','э':'e','ю':'yu','я':'ya'
  };
  return normalizeSearchText([...String(value||'').toLowerCase()].map(ch=>map[ch] ?? ch).join(''));
}

function addRomanVariants(value,out){
  if(!value) return;
  const romanToArabic={i:'1',ii:'2',iii:'3',iv:'4',v:'5',vi:'6',vii:'7',viii:'8',ix:'9',x:'10'};
  const arabicToRoman=Object.fromEntries(Object.entries(romanToArabic).map(([k,n])=>[n,k]));
  const words=value.split(' ');
  out.add(words.map(w=>romanToArabic[w]||w).join(' '));
  out.add(words.map(w=>arabicToRoman[w]||w).join(' '));
}

function addVariant(out,value){
  const v=normalizeSearchText(value);
  if(!v) return;
  out.add(v);
  out.add(v.replace(/\s+/g,''));
  addRomanVariants(v,out);
}

function expandPhraseAliases(value,out){
  const v=normalizeSearchText(value);
  if(!v) return;
  for(const [from,to] of Object.entries(PHRASE_QUERY_ALIASES)){
    if(v === from){
      addVariant(out,to);
    }else if(v.includes(from)){
      // Сохраняем остальные слова/номер. Например "фар край 6" -> "far cry 6",
      // а не просто "far cry", иначе показывались бы все части серии.
      addVariant(out,v.split(from).join(to));
    }
  }
}

function expandWordAliases(value,out){
  const v=normalizeSearchText(value);
  if(!v) return;
  const words=v.split(' ');
  let changed=false;
  const translated=[];
  for(const word of words){
    const alias=RU_WORD_ALIASES[word];
    if(alias){
      translated.push(alias.split(' ')[0]);
      changed=true;
    }else{
      translated.push(word);
    }
  }
  if(changed) addVariant(out,translated.join(' '));

}

export function queryVariants(value=''){
  const direct=normalizeSearchText(value);
  if(!direct) return [];

  // FC / FIFA, в том числе вместе с номером: "FC 27", "ФИФА 27".
  // Превращаем запрос в точное название современной серии.
  const fcMatch=direct.match(/^(fc|фк|фс|fifa|фифа)(?:\s+(.+))?$/);
  if(fcMatch){
    const strong=new Set();
    const suffix=fcMatch[2] ? ` ${fcMatch[2]}` : '';
    addVariant(strong,`ea sports fc${suffix}`);
    return [...strong].filter(Boolean);
  }

  // Другие короткие сильные псевдонимы.
  if(STRONG_QUERY_ALIASES[direct]){
    const strong=new Set();
    STRONG_QUERY_ALIASES[direct].forEach(v=>addVariant(strong,v));
    return [...strong].filter(Boolean);
  }

  const out=new Set();
  const ruToEnKeys=normalizeSearchText(switchKeyboardLayout(value,RU_TO_EN_KEYS));
  const enToRuKeys=normalizeSearchText(switchKeyboardLayout(value,EN_TO_RU_KEYS));
  const translit=ruToLatin(value);

  [direct,ruToEnKeys,enToRuKeys,translit].forEach(v=>{
    addVariant(out,v);
    expandPhraseAliases(v,out);
    expandWordAliases(v,out);
  });

  // FIFA + номер (например "фифа 27") автоматически ищет EA SPORTS FC 27.
  for(const fifa of ['fifa','фифа']){
    if(direct.includes(fifa)){
      addVariant(out,direct.replace(fifa,'ea sports fc'));
    }
  }

  // Позволяет совмещать несколько преобразований в одном запросе:
  // «фар край 4 золотое издание» -> «far cry 4 gold edition».
  for(let round=0; round<2; round++){
    const snapshot=[...out];
    for(const v of snapshot){
      expandPhraseAliases(v,out);
      expandWordAliases(v,out);
    }
  }

  return [...out].filter(Boolean);
}

function extraAliasesForItem(item){
  const name=normalizeSearchText(item?.name||'');
  const extra=[];
  for(const [rx,aliases] of TITLE_EXTRA_ALIASES){
    if(rx.test(name)) extra.push(aliases);
  }
  for(const genre of (item?.genres||[])){
    const key=normalizeSearchText(genre);
    if(GENRE_SEARCH_ALIASES[key]) extra.push(GENRE_SEARCH_ALIASES[key]);
  }
  return extra.join(' ');
}

function strongAliasSet(item){
  if(item && item.__strongAliasSet instanceof Set) return item.__strongAliasSet;
  const out=new Set();
  const add=(value)=>{
    const v=normalizeSearchText(value);
    if(!v) return;
    out.add(v);
    out.add(v.replace(/\s+/g,''));
  };

  const raw=item?.search_strong_aliases;
  if(Array.isArray(raw)) raw.forEach(add);
  else if(typeof raw==='string') raw.split('|').forEach(add);

  // Fallback для будущего data.js без заранее созданного поля.
  const name=normalizeSearchText(item?.name||'');
  if(out.size===0){
    for(const [rx,aliases] of TITLE_EXTRA_ALIASES){
      if(!rx.test(name)) continue;
      // Однословные известные обозначения серии считаются сильными.
      String(aliases||'').split(/\s+/).forEach(x=>{ if(x.length>=2) add(x); });
    }
  }

  if(item && typeof item==='object'){
    try{Object.defineProperty(item,'__strongAliasSet',{value:out,enumerable:false,configurable:true});}catch(_){ }
  }
  return out;
}

function titleAliasSet(item){
  if(item && item.__titleAliasSet instanceof Set) return item.__titleAliasSet;

  const out=new Set();
  const add=(value)=>{
    const v=normalizeSearchText(value);
    if(!v) return;
    out.add(v);
    out.add(v.replace(/\s+/g,''));
  };

  // Заранее подготовленные варианты для КАЖДОЙ игры.
  const raw=item?.search_aliases;
  if(Array.isArray(raw)) raw.forEach(add);
  else if(typeof raw==='string') raw.split('|').forEach(add);

  // Fallback: даже если следующий скрипт создаст data.js без search_aliases,
  // базовые варианты всё равно строятся из названия самой игры.
  const name=normalizeSearchText(item?.name||'');
  add(name);
  const words=name.split(' ').filter(Boolean);
  if(words.length>=2){
    add(words.map(w=>w[0]).join(''));
    const stop=new Set(['the','of','and','a','an','to','for','in','on','with','from','at','by']);
    const edition=new Set(['edition','deluxe','ultimate','complete','remastered','remake','definitive','collection','bundle','pack','game','digital','standard']);
    const core=words.filter(w=>!stop.has(w) && !edition.has(w));
    if(core.length>=2) add(core.map(w=>w[0]).join(''));
    if(core.length && core.length!==words.length) add(core.join(' '));
  }
  for(const a of strongAliasSet(item)) add(a);

  if(item && typeof item==='object'){
    try{Object.defineProperty(item,'__titleAliasSet',{value:out,enumerable:false,configurable:true});}catch(_){ }
  }
  return out;
}

function coreAcronym(item){
  const pre=normalizeSearchText(item?.search_core_acronym||'');
  if(pre) return pre.replace(/\s+/g,'');

  const name=normalizeSearchText(item?.name||'');
  const stop=new Set(['the','of','and','a','an','to','for','in','on','with','from','at','by']);
  const edition=new Set(['edition','deluxe','ultimate','complete','remastered','remake','definitive','collection','bundle','pack','game','digital','standard']);
  const words=name.split(' ').filter(w=>w && !stop.has(w) && !edition.has(w));
  if(words.length<2) return '';
  return words.map(w=>/^\d+$/.test(w)?w:w[0]).join('');
}

function itemSearchText(item){
  if(item && typeof item.__searchIndex==='string') return item.__searchIndex;
  const terms=Array.isArray(item?.search_terms) ? item.search_terms : [];
  const base=typeof item?.search_text==='string'
    ? item.search_text
    : [item?.name||'',item?.appid||'',item?.packageid||'',...terms].join(' ');
  const aliases=[...titleAliasSet(item)].join(' ');
  const index=normalizeSearchText([base,item?.name||'',item?.appid||'',item?.packageid||'',aliases].join(' '));
  if(item && typeof item==='object'){
    try{Object.defineProperty(item,'__searchIndex',{value:index,writable:false,enumerable:false,configurable:true});}catch(_){ }
  }
  return index;
}

function tokenSet(value){
  return new Set(normalizeSearchText(value).split(' ').filter(Boolean));
}

// Быстрый поиск использует уже подготовленные search_name/search_text из data.js.
// Никаких Set/alias-объектов для 63 000 игр на каждый символ больше не создаётся.
function hasWholeToken(hay,q){
  if(!hay || !q) return false;
  if(hay===q) return true;
  return hay.startsWith(q+' ') || hay.endsWith(' '+q) || hay.includes(' '+q+' ');
}

function hasWholePhrase(hay,q){
  if(!hay || !q) return false;
  if(hay===q) return true;
  return hay.startsWith(q+' ') || hay.endsWith(' '+q) || hay.includes(' '+q+' ');
}

export function searchScore(item,variants){
  if(!variants.length) return 1;

  // Эти поля уже нормализованы Python-скриптом.
  const name = typeof item.search_name==='string'
    ? item.search_name
    : normalizeSearchText(item.name || '');
  const compactName = name.replace(/\s+/g,'');
  // Python уже собрал name + aliases + DLC/search terms в один search_text.
  // Никакой тяжёлой генерации Set/alias на 80+ тыс. карточек при вводе.
  const hay = typeof item.search_text==='string' ? item.search_text : itemSearchText(item);

  let best=0;

  for(const q0 of variants){
    // queryVariants уже нормализует запрос; повторная тяжёлая обработка не нужна.
    const q=String(q0||'').trim();
    if(!q) continue;
    const qc=q.replace(/\s+/g,'');

    if(name===q || compactName===qc){
      best=2000;
      break;
    }

    // Короткие запросы тоже должны нормально работать во время набора.
    // Сначала даём высокий приоритет отдельному токену/alias,
    // но также разрешаем начало НАЗВАНИЯ: "Ac" и "Ace" находят ACE COMBAT.
    if(qc.length<=3){
      if(hasWholeToken(hay,q) || hasWholeToken(hay,qc)){
        best=Math.max(best,1850);
      }else if(name.startsWith(q) || compactName.startsWith(qc)){
        best=Math.max(best,1750);
      }
      continue;
    }

    if(name.startsWith(q) || compactName.startsWith(qc)){
      best=Math.max(best,1750);
      continue;
    }

    // Готовые индивидуальные alias'ы каждой игры уже лежат в search_text.
    if(hasWholePhrase(hay,q)){
      best=Math.max(best,1700);
      continue;
    }

    if(name.includes(q) || compactName.includes(qc)){
      best=Math.max(best,1550);
      continue;
    }

    if(hay.includes(q)){
      best=Math.max(best,1250);
      continue;
    }

    // Многословный запрос: все слова должны реально присутствовать.
    const words=q.split(' ').filter(Boolean);
    if(words.length>=2){
      let ok=true;
      for(const w of words){
        if(!hasWholeToken(hay,w) && !hay.includes(w)){
          ok=false;
          break;
        }
      }
      if(ok) best=Math.max(best,1100);
    }
  }
  return best;
}

export function scoreCutoff(maxScore){
  // Если найдено точное название, не прячем продолжения и Editions этой же серии.
  // Пример:
  //   Far Cry   -> Far Cry первым + все Far Cry...
  //   Far Cry 4 -> Standard первым + Gold/Deluxe/Ultimate/... после него.
  // Точное совпадение всё равно имеет score 2000, а начало названия — 1750,
  // поэтому правильная основная карточка остаётся первой.
  if(maxScore>=2000) return 1750;
  if(maxScore>=1850) return 1850;
  if(maxScore>=1700) return 1700;
  if(maxScore>=1550) return 1500;
  if(maxScore>=1250) return 1250;
  if(maxScore>=1100) return 1100;
  return Infinity;
}



const FAST_SEARCH_STOP_WORDS=new Set([
  'the','and','for','with','from','of','in','on','to','a','an','by','at',
  'edition','game','bundle','pack','collection','digital','standard'
]);

function fnvBucket(key,count){
  let h=2166136261>>>0;
  for(const ch of String(key||'')){h=(h ^ ch.codePointAt(0))>>>0;h=Math.imul(h,16777619)>>>0;}
  return h % Math.max(1,Number(count||1));
}

function fastQueryKeys(variant,manifest){
  const counts=manifest?.search?.counts || {},words=String(variant||'').split(' ').filter(Boolean),all=[],useful=[];
  for(const word of words){let key='';if(word.length>=3)key=word.slice(0,3);else if(word.length===2)key='~'+word;if(!key||!Object.prototype.hasOwnProperty.call(counts,key))continue;const row={key,count:Number(counts[key]||0),word};all.push(row);if(!FAST_SEARCH_STOP_WORDS.has(word))useful.push(row);}
  const source=useful.length?useful:all;source.sort((a,b)=>a.count-b.count||b.word.length-a.word.length);const out=[],seen=new Set();
  for(const row of source){if(seen.has(row.key))continue;seen.add(row.key);out.push(row);if(out.length>=2)break;}return out;
}

function scoreNamed(id,parent,name,variants,strength=1){
  name=normalizeSearchText(name||'');const compact=name.replace(/\s+/g,''),appid=String(Math.abs(Number(id||0))),parentId=String(Math.abs(Number(parent||0)));let best=350+Math.max(1,strength)*80;
  for(const raw of variants){const q=String(raw||'').trim();if(!q)continue;const qc=q.replace(/\s+/g,'');if(q===appid||(parentId!=='0'&&q===parentId))best=Math.max(best,3100);if(name===q||compact===qc){best=Math.max(best,3000);continue;}if(name.startsWith(q+' ')||compact.startsWith(qc))best=Math.max(best,2500);if(hasWholePhrase(name,q))best=Math.max(best,2250);const words=q.split(' ').filter(w=>w&&!FAST_SEARCH_STOP_WORDS.has(w));if(words.length){let hits=0;for(const w of words){if(name.includes(w)||compact.includes(w.replace(/\s+/g,'')))hits++;}if(hits===words.length)best=Math.max(best,1750+hits*25);else if(hits>0)best=Math.max(best,800+hits*30);}}
  return best;
}

function directAllowed(entry,mode){const flags=Number(entry?.[4]||0);return mode!=='discounts'||!!(flags&1);}
function finalAllowed(entry,mode){const flags=Number(entry?.[3]||0);return mode!=='discounts'||!!(flags&1);}

async function instantNameEntries(rawSearch,{mode,sortAsc,signal,limit=120}={}){
  const manifest=await loadManifest(false,signal),variants=queryVariants(rawSearch),prefixCounts=manifest?.names?.prefix_counts||{},candidates=[],seen=new Set();
  for(const variant of variants){const compact=normalizeSearchText(variant).replace(/\s+/g,'');if(compact.length<3)continue;const prefix=compact.slice(0,3);if(seen.has(prefix))continue;seen.add(prefix);const count=Number(prefixCounts[prefix]||0);if(count>0&&count<=2500)candidates.push({prefix,count});}
  if(!candidates.length)return [];candidates.sort((a,b)=>a.count-b.count);const chosen=candidates.slice(0,3),buckets=[...new Set(chosen.map(x=>fnvBucket(x.prefix,manifest.names.bucket_count)))],loaded=new Map();
  await Promise.all(buckets.map(async id=>loaded.set(id,await loadNameBucket(id,signal))));const byId=new Map();
  for(const item of chosen){const bucket=fnvBucket(item.prefix,manifest.names.bucket_count);for(const row of loaded.get(bucket)||[]){if(row?.[0]!==item.prefix)continue;const e=row?.[1];if(!e||!directAllowed(e,mode))continue;const score=scoreNamed(e[0],e[3],e[2],variants,1),id=Number(e[0]),old=byId.get(id);if(!old||score>old.score)byId.set(id,{entry:e,score});}}
  const rows=[...byId.values()];rows.sort((a,b)=>b.score-a.score||(sortAsc?1:-1)*String(a.entry?.[2]||'').localeCompare(String(b.entry?.[2]||''),'ru',{numeric:true,sensitivity:'base'}));return rows.slice(0,limit).map(x=>x.entry);
}

async function completeEntries(rawSearch,{mode,sortAsc,signal}={}){
  const manifest=await loadManifest(false,signal),variants=queryVariants(rawSearch);if(!variants.length)return [];
  const plans=[],needed=new Set();for(const variant of variants){const keys=fastQueryKeys(variant,manifest);if(!keys.length)continue;plans.push({keys});for(const row of keys)needed.add(fnvBucket(row.key,manifest.search.bucket_count));}if(!plans.length)return [];
  const buckets=new Map();const [nameMap]=await Promise.all([loadNameMap(signal),...([...needed].map(async id=>buckets.set(id,await loadSearchBucket(id,signal))))]);
  const union=new Map();for(const plan of plans){const lists=[];for(const row of plan.keys){const id=fnvBucket(row.key,manifest.search.bucket_count);lists.push(buckets.get(id)?.[row.key]||[]);}if(!lists.length)continue;lists.sort((a,b)=>a.length-b.length);let current=new Map(lists[0].map(e=>[Number(e[0]),e]));for(let i=1;i<lists.length&&current.size;i++){const allowed=new Set(lists[i].map(e=>Number(e[0])));for(const id of [...current.keys()])if(!allowed.has(id))current.delete(id);}for(const [id,e] of current){const old=union.get(id);if(old)old.strength=Math.max(old.strength,plan.keys.length);else union.set(id,{entry:e,strength:plan.keys.length});}}
  const rows=[];for(const {entry,strength} of union.values()){if(!finalAllowed(entry,mode))continue;const name=nameMap[String(entry[0])]||'';rows.push({entry,score:scoreNamed(entry[0],entry[2],name,variants,strength),name});}
  rows.sort((a,b)=>b.score-a.score||(sortAsc?1:-1)*a.name.localeCompare(b.name,'ru',{numeric:true,sensitivity:'base'}));return rows.map(x=>x.entry);
}

export async function searchCatalog(rawSearch,{mode='all',sortAsc=true,signal,onInstant}={}){
  const instant=await instantNameEntries(rawSearch,{mode,sortAsc,signal});
  if(instant.length&&onInstant){const cards=await loadCardsForEntries(instant,signal);if(!signal?.aborted)await onInstant(cards,instant.length);}
  if(signal?.aborted)throw new DOMException('Aborted','AbortError');
  return completeEntries(rawSearch,{mode,sortAsc,signal});
}
