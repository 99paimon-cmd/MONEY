'use strict';
const $=s=>document.querySelector(s), KEY='ritm-finance-v1', today=()=>{let d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')},uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const OTHER_CATEGORY='Прочие расходы';
const defaults=['Квартира','Магазины','Маркетплейсы','Проезд','Животные','Медицина',OTHER_CATEGORY];
function pinOther(d){if(!Number.isSafeInteger(d.savingOpening))d.savingOpening=0;d.categories=[...(Array.isArray(d.categories)?d.categories:defaults).filter(c=>c!==OTHER_CATEGORY),OTHER_CATEGORY];return d}
const colors=['#b5c29e','#c5a18e','#9baab0','#c9bc8b','#b0a2be','#a6b99f','#ccaba5','#92a69a','#a7a493'];
const icons=['⌂','▧','▣','⇄','♥','✚','•••'];
function migrate(d){
 if((d.version||1)>=2)return pinOther(d);
 const aliases={'WB':'Маркетплейсы','Бусинка':'Животные'},rename=c=>Object.hasOwn(aliases,c)?aliases[c]:c;
 d.records=d.records.map(r=>r.type==='expense'?{...r,category:rename(r.category)}:r);
 d.budgets=Object.fromEntries(Object.entries(d.budgets||{}).map(([m,b])=>{let next={};for(const [c,v] of Object.entries(b))next[rename(c)]=(next[rename(c)]||0)+v;return [m,next]}));
 const used=new Set([...d.records.filter(r=>r.type==='expense').map(r=>r.category),...Object.values(d.budgets).flatMap(b=>Object.keys(b))]);
 d.categories=[...new Set([...defaults,...(d.categories||[]).map(rename).filter(c=>!['Доставка','English'].includes(c)||used.has(c)),...used])];
 d.version=2;return pinOther(d);
}
let state={records:[],categories:defaults.slice(),budgets:{},currency:'RUB',opening:0,savingOpening:0,version:2};try{let stored=JSON.parse(localStorage.getItem(KEY));if(stored&&Array.isArray(stored.records))state=migrate({...state,...stored,version:stored.version||1})}catch{}
let month=today().slice(0,7),day=today(),page='income',incomeTab='income',weekStart='',expenseMode=null,expenseDay='',year=Number(month.slice(0,4)),savingsYear=Number(month.slice(0,4)),dialogAction=null;
const navs=[['income','Доходы','M3 16l7-7 4 4 7-8 M15 5h6v6'],['expenses','Расходы','M3 8l7 7 4-4 7 8 M15 19h6v-6'],['calendar','Календарь','M4 5h16v16H4z M4 10h16M8 3v4M16 3v4'],['report','Сводная','M4 20V10M10 20V4M16 20v-7M22 20H2']];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=(c,compact=false)=>new Intl.NumberFormat('ru-RU',{style:'currency',currency:state.currency,maximumFractionDigits:compact?0:2,minimumFractionDigits:0}).format((c||0)/100);
const moneyTenths=c=>new Intl.NumberFormat('ru-RU',{style:'currency',currency:state.currency,minimumFractionDigits:1,maximumFractionDigits:1}).format((c||0)/100);
const num=c=>new Intl.NumberFormat('ru-RU',{maximumFractionDigits:0}).format(c/100);
const dateLabel=d=>new Date(d+'T12:00:00').toLocaleDateString('ru-RU',{day:'numeric',month:'long'});
const monthLabel=m=>new Date(m+'-01T12:00:00').toLocaleDateString('ru-RU',{month:'long',year:'numeric'}).replace(' г.','');
const monthFull=m=>{let name=new Date(m+'-01T12:00:00').toLocaleDateString('ru-RU',{month:'long'});return name.charAt(0).toUpperCase()+name.slice(1)};
const monthShort=m=>new Date(m+'-01T12:00:00').toLocaleDateString('ru-RU',{month:'short'}).replace('.','');
const shift=(m,n)=>{let [y,mo]=m.split('-').map(Number),d=new Date(y,mo-1+n,1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')};
const save=()=>{try{pinOther(state);localStorage.setItem(KEY,JSON.stringify(state));return true}catch{alert('Не удалось сохранить данные. Проверьте свободное место в браузере.');return false}};
let toastTimer;const toast=t=>{$('#toast').textContent=t;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),2500)};
function records(m=month){return state.records.filter(r=>r.date.startsWith(m))}
function totals(rs){return rs.reduce((a,r)=>{if(r.type==='income'){a.income+=r.amount;if(r.incomeKind==='transfer')a.transfers+=r.amount;else a.receipts+=r.amount;}if(r.type==='expense')a.expense+=r.amount;if(r.type==='saving')a.saving+=r.amount;if(r.type==='withdraw')a.saving-=r.amount;return a},{income:0,receipts:0,transfers:0,expense:0,saving:0})}
const net=t=>t.income-t.expense-t.saving;
const totalSavings=()=>totals(state.records).saving+(state.savingOpening||0);
const isSavingAdjustment=r=>r.savingKind==='monthly-adjustment'&&['saving','withdraw'].includes(r.type);
const catTotal=(rs,c)=>rs.filter(r=>r.type==='expense'&&r.category===c).reduce((a,r)=>a+r.amount,0);
const color=c=>colors[Math.max(0,state.categories.indexOf(c))%colors.length];const catIcon=c=>c===OTHER_CATEGORY?'•••':icons[Math.max(0,state.categories.indexOf(c))%icons.length];
function navHTML(){return navs.map(([id,label,path])=>'<button class="navitem '+(id===page?'active':'')+'" data-nav="'+id+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>'+label+'</button>').join('')}
function head(title,subtitle,btn=true){return '<div class="pagehead"><div><h1>'+title+'</h1><p class="muted">'+subtitle+'</p></div>'+(btn?'<button class="primary" data-action="add">＋ Запись</button>':'')+'</div>'}
function period(y=false){return '<div class="period"><button class="ghost" data-action="prev" aria-label="Предыдущий период">‹</button><strong>'+(y?year:monthLabel(month))+'</strong><button class="now" data-action="now">Сегодня</button><button class="ghost" data-action="next" aria-label="Следующий период">›</button></div>'}
function metric(label,v,cls,details){return '<div class="metric '+cls+'"><span class="label">'+label+'</span><strong>'+money(v)+'</strong><small>'+details+'</small></div>'}
function fitMoney(v){let label=money(v);return '<span class="fit-money" style="--fit-money:'+Math.min(18,150/label.length).toFixed(2)+'cqi">'+esc(label)+'</span>'}
function reportMetric(label,v,cls,details){return '<div class="metric report-metric '+cls+'"><span class="label">'+label+'</span><strong>'+fitMoney(v)+'</strong><small>'+details+'</small></div>'}
function groupMetric(title,items,cls=''){
 return '<div class="metric grouped-metric '+cls+'"><span class="label">'+title+'</span><div class="grouped-values">'+items.map(([label,style,val])=>'<div class="grouped-value"><span>'+label+'</span><strong class="'+style+'">'+fitMoney(val)+'</strong></div>').join('')+'</div></div>';
}
function metrics(rs){const t=totals(rs);return '<div class="metrics report-metrics">'+reportMetric('Остаток за период',net(t),'hero','Доходы − расходы − отложено')+groupMetric('Доходы и расходы',[['Поступления','income',t.receipts],['Переводы','income',t.transfers],['Расходы','expense',t.expense]])+reportMetric('Отложено',t.saving,'saving','За выбранный период')+'</div>'}
function empty(text='Добавьте первую операцию, чтобы начать учёт.'){return '<div class="empty"><strong>Пока нет записей</strong>'+text+'<br><button class="secondary" data-action="add">＋ Добавить запись</button></div>'}
function record(r){let cls=r.type==='income'||r.type==='withdraw'?'income':r.type==='saving'?'saving':'expense',sign=r.type==='income'||r.type==='withdraw'?'+':'−',name=r.type==='income'?'Доход':r.type==='saving'?'Отложено':r.type==='withdraw'?'Из накоплений':r.category;return '<button class="record" data-edit="'+esc(r.id)+'"><span class="tile">'+(r.type==='expense'?catIcon(r.category):r.type==='income'?'↗':r.type==='withdraw'?'↖':'◇')+'</span><span class="info"><strong>'+esc(name)+'</strong><small>'+dateLabel(r.date)+(r.account?' · '+esc(r.account):'')+(r.note?' · '+esc(r.note):'')+'</small></span><span class="amount '+cls+'">'+sign+money(r.amount)+'</span></button>'}
const sorted=rs=>rs.slice().sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
const fmtAmount=c=>new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(c/100);
const dateKey=(m,i)=>m+'-'+String(i).padStart(2,'0');
function monthDays(m){let [y,mo]=m.split('-').map(Number);return new Date(y,mo,0).getDate()}
function addDays(d,n){let t=new Date(d+'T12:00:00');t.setDate(t.getDate()+n);return t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0')}
function monday(d){return addDays(d,-((new Date(d+'T12:00:00').getDay()+6)%7))}
function fullWeek(d){let start=monday(d);return Array.from({length:7},(_,i)=>addDays(start,i))}
function weeks(m){let last=dateKey(m,monthDays(m)),out=[];for(let start=monday(dateKey(m,1));start<=last;start=addDays(start,7))out.push(fullWeek(start));return out}
const weekLabel=w=>{let first=w[0],last=w[6];return dateLabel(first)+(first.slice(0,4)!==last.slice(0,4)?' '+first.slice(0,4):'')+' — '+dateLabel(last)+' '+last.slice(0,4)};
function selectedWeek(){return fullWeek(weekStart||today())}
function selectMonth(m,d){month=m;day=d&&d.startsWith(m)?d:dateKey(m,1)}
function weekPeriod(w){return '<div class="period week-period"><button class="ghost" data-action="week-prev" aria-label="Предыдущая неделя">‹</button><strong>'+weekLabel(w)+'</strong><button class="now" data-action="week-now">Сегодня</button><button class="ghost" data-action="week-next" aria-label="Следующая неделя">›</button></div>'}
const isTransfer=r=>r.type==='income'&&r.incomeKind==='transfer';
function income(){
 let rs=records(),ins=rs.filter(r=>r.type==='income'&&!isTransfer(r)).sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id)),t=totals(rs);
 let tabs='<div class="income-tabs" role="group" aria-label="Доходы и накопления"><button data-income-tab="income" class="'+(incomeTab==='income'?'active':'')+'" aria-pressed="'+(incomeTab==='income')+'">Доходы</button><button data-income-tab="savings" class="'+(incomeTab==='savings'?'active':'')+'" aria-pressed="'+(incomeTab==='savings')+'">Накопления</button></div>';
 if(incomeTab==='savings')return tabs+savingsView();
 let top=tabs+'<p class="muted income-tab-caption">Поступления за месяц</p>'+period();
 let slots=ins.map((r,i)=>'<button class="record income-record" data-income-edit="'+esc(r.id)+'"><span class="info"><strong>Поступление '+(i+1)+'</strong><small>'+dateLabel(r.date)+'</small></span><span class="amount income">+'+money(r.amount)+'</span><span class="income-edit-icon" aria-hidden="true">✎</span></button>').join('');
 let transfers=rs.filter(isTransfer).sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
 let transferTotal=transfers.reduce((n,r)=>n+r.amount,0);
 let transferRows=transfers.map(r=>'<button class="record income-record" data-transfer-edit="'+esc(r.id)+'"><span class="info"><strong>'+esc(r.note||'Перевод')+'</strong><small>'+dateLabel(r.date)+'</small></span><span class="amount income">+'+money(r.amount)+'</span><span class="income-edit-icon" aria-hidden="true">✎</span></button>').join('');
 let transferCard='<div class="card"><div class="cardhead"><h2>Переводы</h2><button class="secondary" data-action="add-transfer">＋ Перевод</button></div><div class="transfer-total"><span>Получено за месяц</span><strong class="income">'+money(transferTotal)+'</strong></div><div class="income-list">'+(transferRows||'<p class="muted">Нет переводов за этот месяц.</p>')+'</div></div>';

 return top+'<div class="metrics income-metrics">'+groupMetric('Доходы за месяц',[['Поступления','income',t.receipts],['Переводы','income',t.transfers]],'combined-income')+metric('Отложено',t.saving,'saving','За месяц')+metric('Остаток за период',net(t),'income-balance','Доходы − расходы − отложено')+'</div><div class="card"><div class="cardhead"><h2>Поступления</h2><button class="secondary" data-action="add-income">＋ Поступление</button></div><div class="income-list">'+(slots||'<p class="muted">Нет поступлений за этот месяц.</p>')+'</div></div>'+transferCard;
}
const dailyCost=(d,c)=>state.records.reduce((sum,r)=>sum+(r.type==='expense'&&r.date===d&&(c===undefined||r.category===c)?r.amount:0),0);
function expenseInputGroup(d,c){
 let amount=dailyCost(d,c),label=esc(c+', '+dateLabel(d));
 return '<div class="expense-cell"><input class="expense-input" type="number" inputmode="decimal" enterkeyhint="done" min="0" step="0.01" placeholder="—" data-expense-date="'+d+'" data-expense-cat="'+esc(c)+'" aria-label="'+label+'" value="'+(amount?amount/100:'')+'"><button type="button" class="expense-plus" data-add-expense-date="'+d+'" data-add-expense-cat="'+esc(c)+'" aria-label="Посмотреть и добавить расходы: '+label+'" title="Посмотреть и добавить расходы">+</button></div>';
}
function readonlyNumber(v){let label=num(v);return '<span class="readonly-num-wrap"><span class="readonly-num" style="--number-fit:'+ (155/Math.max(1,label.length)).toFixed(2)+'cqi">'+esc(label)+'</span></span>'}
function expenseCell(d,c){let v=dailyCost(d,c);return '<td class="expense-number" title="'+esc(money(v))+'">'+readonlyNumber(v)+'</td>'}
function expenses(){
 let w=selectedWeek(),weekTotal=w.reduce((a,d)=>a+dailyCost(d),0);
 let mode=expenseMode||(window.matchMedia?.('(max-width:700px)')?.matches?'day':'table');
 if(!w.includes(expenseDay))expenseDay=w.includes(today())?today():w[0];
 let top=head('Расходы','Ежедневные траты по категориям',false)+weekPeriod(w)+'<div class="metric hero week-expense-hero"><span class="label">Расходы за неделю</span><strong id="expense-week">'+money(weekTotal)+'</strong></div><div class="switch expense-mode" role="group" aria-label="Вид расходов"><button data-expense-mode="day" class="'+(mode==='day'?'active':'')+'" aria-pressed="'+(mode==='day')+'">По дням</button><button data-expense-mode="table" class="'+(mode==='table'?'active':'')+'" aria-pressed="'+(mode==='table')+'">Таблица</button></div>';
 if(mode==='day'){
  let dayButtons=w.map((d,i)=>'<button data-expense-day="'+d+'" class="expense-day-button '+(d===expenseDay?'active':'')+'" aria-pressed="'+(d===expenseDay)+'"><small>'+['Пн','Вт','Ср','Чт','Пт','Сб','Вс'][i]+'</small><strong>'+d.slice(8)+'.'+d.slice(5,7)+'</strong></button>').join('');
  return top+'<div class="card weekly-card"><div class="expense-day-scroll"><div class="expense-day-sticky"><div class="expense-day-picker">'+dayButtons+'</div><div class="expense-day-total"><span>Итого за '+dateLabel(expenseDay)+'</span><strong id="expense-day-total">'+money(dailyCost(expenseDay))+'</strong></div></div><div class="expense-day-rows">'+state.categories.map(c=>'<div class="expense-day-row"><strong>'+esc(c)+'</strong>'+expenseInputGroup(expenseDay,c)+'</div>').join('')+'</div></div><p class="muted grid-hint">Введите сумму или нажмите + для добавления и редактирования отдельных трат.</p></div>';
 }
 return top+'<div class="card weekly-card readonly-week-card"><div class="cardhead"><h2>Расходы по категориям</h2></div><div class="readonly-week-wrap"><table class="expense-table readonly-expense-table"><colgroup><col class="readonly-category-col"><col span="7"><col class="readonly-total-col"></colgroup><thead><tr><th>Категория</th>'+w.map((d,i)=>'<th>'+['Пн','Вт','Ср','Чт','Пт','Сб','Вс'][i]+(d?'<small>'+d.slice(8)+'.'+d.slice(5,7)+'</small>':'')+'</th>').join('')+'<th>Итого</th></tr></thead><tbody>'+state.categories.map((c,i)=>'<tr><th scope="row">'+esc(c)+'</th>'+w.map(d=>expenseCell(d,c)).join('')+'<td class="row-total" data-cat-total="'+i+'">'+readonlyNumber(w.reduce((n,d)=>n+dailyCost(d,c),0))+'</td></tr>').join('')+'<tr class="weekly-total"><th scope="row">Итого</th>'+w.map(d=>'<td '+(d?'data-day-total="'+d+'"':'')+'>'+(d?readonlyNumber(dailyCost(d)):'—')+'</td>').join('')+'<td id="expense-total">'+readonlyNumber(weekTotal)+'</td></tr></tbody></table></div></div>';
}
function setDailyExpense(d,c,newAmount){
 let old=dailyCost(d,c);if(newAmount===old)return false;
 let matching=state.records.filter(r=>r.type==='expense'&&r.date===d&&r.category===c);
 if(newAmount>old){if(matching.length===1){matching[0].amount=newAmount}else state.records.push({id:uid(),date:d,type:'expense',category:c,amount:newAmount-old,account:'Другое',note:''})}
 else{let decrease=old-newAmount;for(let r of matching.slice().reverse()){let cut=Math.min(decrease,r.amount);r.amount-=cut;decrease-=cut;if(!decrease)break}state.records=state.records.filter(r=>r.amount>0)}
 save();return true;
}
function refreshExpenseCell(d,c){
 let total=dailyCost(d,c);
 document.querySelectorAll('.expense-input').forEach(el=>{if(el.dataset.expenseDate===d&&el.dataset.expenseCat===c)el.value=total?total/100:''});
 updateExpenseTotals();
}
function expenseContext(d,c){
 return '<div class="expense-add-context"><strong>'+esc(c)+'</strong><small>'+dateLabel(d)+'</small></div>';
}
function addDailyExpense(d,c){
 if(!selectedWeek().includes(d)||!state.categories.includes(c))return;
 let entries=state.records.filter(r=>r.type==='expense'&&r.date===d&&r.category===c);
 let list=entries.map((r,i)=>'<button type="button" class="expense-detail-row" data-edit-expense-entry="'+esc(r.id)+'"><span>Трата '+(i+1)+(r.note?'<small>'+esc(r.note)+'</small>':'')+'</span><strong>'+money(r.amount)+'</strong><span class="income-edit-icon" aria-hidden="true">✎</span></button>').join('');
 show('Расходы за день',expenseContext(d,c)+'<div class="expense-detail-total"><span>Итого</span><strong>'+money(dailyCost(d,c))+'</strong></div><div class="expense-detail-list">'+(list||'<p class="muted">Пока нет трат.</p>')+'</div><label class="money-entry-field">Сумма новой траты<input id="expense-add-amount" type="number" inputmode="decimal" min="0.01" step="0.01" required placeholder="0,00"></label>',()=>{
  let v=Math.round(Number($('#expense-add-amount').value)*100),old=dailyCost(d,c);
  if(!Number.isSafeInteger(v)||v<=0||!Number.isSafeInteger(old+v)){toast('Укажите корректную сумму');return}
  let r={id:uid(),date:d,type:'expense',category:c,amount:v,account:'Другое',note:''};
  state.records.push(r);
  if(!save()){state.records=state.records.filter(x=>x.id!==r.id);return}
  refreshExpenseCell(d,c);addDailyExpense(d,c);toast('Расход добавлен');
 },'<button type="button" class="secondary" data-action="close">Готово</button><button class="primary" type="submit">Прибавить</button>');
}
function editDailyExpense(id){
 let r=state.records.find(x=>x.id===id&&x.type==='expense');
 if(!r)return;
 let d=r.date,c=r.category;
 show('Изменить трату',expenseContext(d,c)+'<label class="money-entry-field">Сумма<input id="expense-edit-amount" type="number" inputmode="decimal" min="0.01" step="0.01" required value="'+r.amount/100+'"></label>',()=>{
  let v=Math.round(Number($('#expense-edit-amount').value)*100),old=r.amount;
  if(!Number.isSafeInteger(v)||v<=0||!Number.isSafeInteger(dailyCost(d,c)-old+v)){toast('Укажите корректную сумму');return}
  r.amount=v;if(!save()){r.amount=old;return}
  refreshExpenseCell(d,c);addDailyExpense(d,c);toast('Трата изменена');
 },'<button type="button" class="danger" data-delete-expense-entry="'+esc(id)+'">Удалить</button><button type="button" class="secondary" data-add-expense-date="'+d+'" data-add-expense-cat="'+esc(c)+'">Назад</button><button class="primary" type="submit">Сохранить</button>');
}
function deleteDailyExpense(id){
 let r=state.records.find(x=>x.id===id&&x.type==='expense');
 if(!r||!confirm('Удалить эту трату?'))return;
 let before=state.records;state.records=before.filter(x=>x.id!==id);
 if(!save()){state.records=before;return}
 refreshExpenseCell(r.date,r.category);addDailyExpense(r.date,r.category);toast('Трата удалена');
}
function updateExpenseTotals(){
 let w=selectedWeek(),total=w.reduce((n,d)=>n+dailyCost(d),0);$('#expense-week').textContent=money(total);if($('#expense-total'))$('#expense-total').innerHTML=readonlyNumber(total);if($('#expense-day-total'))$('#expense-day-total').textContent=money(dailyCost(expenseDay));
 document.querySelectorAll('[data-cat-total]').forEach(el=>{let c=state.categories[Number(el.dataset.catTotal)];el.innerHTML=readonlyNumber(w.reduce((n,d)=>n+dailyCost(d,c),0))});
 document.querySelectorAll('[data-day-total]').forEach(el=>el.innerHTML=readonlyNumber(dailyCost(el.dataset.dayTotal)));
}
function calendar(){
 let ws=weeks(month);if(!day.startsWith(month))day=dateKey(month,1);
 return head('Календарь','Расходы за каждый день и неделю',false)+period()+'<div class="card calendar-card"><div class="calendar">'+['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(x=>'<div class="weekday">'+x+'</div>').join('')+ws.flat().map(d=>'<button class="day '+(day===d?'selected ':'')+(d===today()?'today ':'')+(!d.startsWith(month)?'adjacent-day':'')+'" data-day="'+d+'" title="'+esc(dateLabel(d)+': '+money(dailyCost(d)))+'"><strong>'+Number(d.slice(8))+'</strong><span class="dayamt '+(dailyCost(d)?'expense':'muted')+'">'+num(dailyCost(d))+'</span></button>').join('')+'</div></div><div class="card weekly-summary"><div class="cardhead"><h2>Расходы по неделям</h2></div>'+ws.map(w=>'<div class="settingrow"><div class="info"><strong>'+weekLabel(w)+'</strong></div><strong class="expense">'+moneyTenths(w.reduce((n,d)=>n+dailyCost(d),0))+'</strong></div>').join('')+'</div><div class="card"><div class="cardhead"><h2>'+dateLabel(day)+'</h2><button data-action="edit-day-expenses">Внести расходы</button></div>'+(dailyCost(day)?state.categories.filter(c=>dailyCost(day,c)>0).map(c=>'<div class="settingrow"><span>'+esc(c)+'</span><strong>'+money(dailyCost(day,c))+'</strong></div>').join(''):'<p class="muted">Расходов за этот день нет.</p>')+'</div><div class="card calendar-month-total"><h2>Расходы за месяц</h2><strong class="expense">'+money(totals(records()).expense)+'</strong></div>';
}
function report(){let ms=Array.from({length:12},(_,i)=>year+'-'+String(i+1).padStart(2,'0')),rs=state.records.filter(r=>r.date.startsWith(String(year))),annual=totals(rs),wideSummary=ms.some(m=>{let t=totals(records(m));return [t.receipts,t.transfers,t.expense,t.saving].some(v=>money(v).length>11)});return head('Сводная','Годовой отчёт по структуре вашей таблицы',false)+period(true)+metrics(rs)+'<div class="card"><div class="cardhead"><h2>Помесячная сводка</h2><button data-action="csv-year">Экспорт CSV</button></div><div class="yeargrid ' + (wideSummary?'wide-amounts':'') + '">'+ms.map(m=>{let t=totals(records(m));return '<button class="monthlink" data-month="'+m+'"><strong>'+monthFull(m)+'</strong>'+[['Поступления','income',t.receipts],['Переводы','income',t.transfers],['Расходы','expense',t.expense],['Отложено','saving',t.saving]].map(([label,cls,value])=>'<span class="month-stat '+(label==='Поступления'?'month-stat-primary':'')+'"><small>'+label+'</small><span class="month-stat-value '+cls+'">'+fitMoney(value)+'</span></span>').join('')+'</button>'}).join('')+'</div></div><div class="card annual-summary"><div class="cardhead"><h2>Годовая сводка</h2><span class="muted">'+year+'</span></div>'+[['Поступления','income',annual.receipts],['Переводы','income',annual.transfers],['Расходы','expense',annual.expense],['Отложено','saving',annual.saving]].map(([label,cls,value])=>'<div class="settingrow"><strong>'+label+'</strong><strong class="'+cls+'">'+fitMoney(value)+'</strong></div>').join('')+'</div><div class="card"><h2>Расходы за год</h2><div class="tablewrap"><table class="annual-expenses-table"><thead><tr><th>Категория</th>'+ms.map(m=>'<th>'+monthShort(m)+'</th>').join('')+'<th class="annual-total">Итого</th><th class="annual-category-right">Категория</th></tr></thead><tbody>'+state.categories.map(c=>'<tr><td>'+esc(c)+'</td>'+ms.map(m=>'<td>'+num(catTotal(records(m),c))+'</td>').join('')+'<td class="annual-total"><b>'+num(catTotal(rs,c))+'</b></td><td class="annual-category-right">'+esc(c)+'</td></tr>').join('')+'<tr class="annual-total-row"><th>Итого</th>'+ms.map(m=>'<th>'+num(totals(records(m)).expense)+'</th>').join('')+'<th>'+num(totals(rs).expense)+'</th><th class="annual-category-right">Итого</th></tr></tbody></table></div></div>'}
function settings(){return head('Настройки','Персональные параметры и резервное копирование',false)+'<div class="card"><h2>Учёт</h2><div class="settingrow"><div class="info"><strong>Валюта</strong><small>Формат отображения, без конвертации</small></div><select id="currency" style="width:auto">'+['RUB','EUR','USD'].map(c=>'<option '+(state.currency===c?'selected':'')+'>'+c+'</option>').join('')+'</select></div><div class="settingrow"><div class="info"><strong>Начальный остаток</strong><small>'+money(state.opening)+'</small></div><button class="secondary" data-action="opening">Изменить</button></div></div><div class="card"><div class="cardhead"><h2>Категории расходов</h2><button data-action="category">＋ Категория</button></div>'+state.categories.map(c=>'<div class="settingrow"><span class="tile">'+catIcon(c)+'</span><div class="info"><strong>'+esc(c)+'</strong></div>'+(c===OTHER_CATEGORY?'':'<button class="secondary" data-rename="'+esc(c)+'">Изменить</button>')+'</div>').join('')+'</div><div class="card"><h2>Данные</h2><div class="settingrow"><div class="info"><strong>Выгрузить резервную копию</strong><small>Все записи, категории и бюджеты в JSON</small></div><button class="secondary" data-action="export">Скачать</button></div><div class="settingrow"><div class="info"><strong>Загрузить резервную копию</strong><small>Восстановить данные из файла JSON</small></div><button class="secondary" data-action="import">Загрузить</button></div></div><div class="card"><h2>Хранение</h2><p class="muted">Записи сохраняются локально в браузере. Они не синхронизируются между устройствами. Для переноса используйте резервную копию JSON. При очистке данных сайта записи могут исчезнуть.</p></div>'}
function render(){page=({overview:'income',operations:'expenses',budget:'expenses'})[page]||page;if(!['income','expenses','calendar','report','settings'].includes(page))page='income';$('#nav').innerHTML=navHTML();$('#bottom').innerHTML=navHTML();$('#today').textContent=new Date().toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'});$('#money-settings')?.setAttribute?.('aria-pressed',String(page==='settings'));$('#view').innerHTML=({income,expenses,calendar,report,settings})[page]()}
function navigate(p){page=p;location.hash=p;render();window.scrollTo(0,0)}
function show(title,body,action,actions='<button type="button" class="secondary" data-action="close">Отмена</button><button class="primary" type="submit">Сохранить</button>'){$('#modalTitle').textContent=title;$('#modalBody').innerHTML=body;$('#modalActions').innerHTML=actions;dialogAction=action;if(!$('#modal').open)$('#modal').showModal()}
function hide(){$('#modal').close();dialogAction=null}
const types=[['expense','Расход'],['income','Доход'],['saving','Отложить'],['withdraw','Снять']];
function editRecord(r=null,type='expense',d=page==='calendar'?day:(month===today().slice(0,7)?today():month+'-01')){let draft=r?{...r}:{id:uid(),date:d,type,category:state.categories[0],amount:0,account:'Карта',note:''};const draw=()=>{show(r?'Редактировать запись':'Новая запись','<div class="switch">'+types.map(([v,l])=>'<button type="button" data-type="'+v+'" class="'+(draft.type===v?'active':'')+'">'+l+'</button>').join('')+'</div><label>Сумма<input id="amount" type="number" step="0.01" min="0.01" required inputmode="decimal" value="'+(draft.amount?draft.amount/100:'')+'" placeholder="0,00"></label><label>Дата<input id="date" type="date" required value="'+esc(draft.date)+'"></label>'+(draft.type==='expense'?'<label>Категория<select id="category">'+state.categories.map(c=>'<option '+(draft.category===c?'selected':'')+'>'+esc(c)+'</option>').join('')+'</select></label>':'')+'<label>Счёт<select id="account">'+['Карта','Наличные','Другое'].map(c=>'<option '+(draft.account===c?'selected':'')+'>'+c+'</option>').join('')+'</select></label><label>Комментарий<input id="note" maxlength="150" value="'+esc(draft.note)+'" placeholder="'+(draft.type==='income'?'Например, зарплата':'Необязательно')+'"></label>',()=>{read();if(!draft.amount||draft.amount<=0||!draft.date)return;state.records=state.records.filter(x=>x.id!==draft.id).concat(draft);if(save()){selectMonth(draft.date.slice(0,7),draft.date);hide();render();toast('Запись сохранена')}},(r?'<button class="danger" type="button" data-delete="'+esc(r.id)+'">Удалить</button>':'')+'<button type="button" class="secondary" data-action="close">Отмена</button><button class="primary" type="submit">Сохранить</button>');$('#modalBody').querySelectorAll('[data-type]').forEach(btn=>btn.onclick=()=>{read();draft.type=btn.dataset.type;draw()})};function read(){draft.amount=Math.round(Number($('#amount').value)*100);draft.date=$('#date').value;draft.category=draft.type==='expense'?$('#category').value:'';draft.account=$('#account').value;draft.note=$('#note').value.trim()}draw()}
function editIncome(r=null){
 let initial=r?.date||(today().startsWith(month)?today():'');
 show(r?'Изменить поступление':'Новое поступление','<label class="money-entry-field">Дата<input id="income-date" type="date" min="'+dateKey(month,1)+'" max="'+dateKey(month,monthDays(month))+'" required value="'+esc(initial)+'"></label><label class="money-entry-field">Сумма<input id="income-amount" type="number" inputmode="decimal" min="0.01" step="0.01" required placeholder="0,00" value="'+(r?r.amount/100:'')+'"></label>',()=>{
  let d=$('#income-date').value,v=Math.round(Number($('#income-amount').value)*100);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||!d.startsWith(month)||Number(d.slice(8))<1||Number(d.slice(8))>monthDays(month)||!Number.isSafeInteger(v)||v<=0)return;
  if(r){r.date=d;r.amount=v}else state.records.push({id:uid(),date:d,type:'income',category:'',amount:v,account:'Другое',note:''});
  if(save()){hide();render();toast('Поступление сохранено')}
 },(r?'<button class="danger" type="button" data-delete="'+esc(r.id)+'">Удалить</button>':'')+'<button type="button" class="secondary" data-action="close">Отмена</button><button class="primary" type="submit">Сохранить</button>');
}
function editTransfer(r=null){
 let initial=r?.date||(today().startsWith(month)?today():'');
 let names=[...new Set(state.records.filter(isTransfer).map(x=>x.note).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ru'));
 show(r?'Изменить перевод':'Новый перевод','<label class="money-entry-field">Дата<input id="transfer-date" type="date" min="'+dateKey(month,1)+'" max="'+dateKey(month,monthDays(month))+'" required value="'+esc(initial)+'"></label><label class="money-entry-field">Имя отправителя<input id="transfer-name" type="text" list="transfer-names" maxlength="80" autocomplete="off" required placeholder="Выберите или введите имя" value="'+esc(r?.note||'')+'"><datalist id="transfer-names">'+names.map(n=>'<option value="'+esc(n)+'"></option>').join('')+'</datalist></label><label class="money-entry-field">Сумма<input id="transfer-amount" type="number" inputmode="decimal" min="0.01" step="0.01" required placeholder="0,00" value="'+(r?r.amount/100:'')+'"></label>',()=>{
  let d=$('#transfer-date').value,name=$('#transfer-name').value.trim(),v=Math.round(Number($('#transfer-amount').value)*100);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||!d.startsWith(month)||Number(d.slice(8))<1||Number(d.slice(8))>monthDays(month)||!name||name.length>80||!Number.isSafeInteger(v)||v<=0){toast('Укажите дату, имя и сумму');return}
  let before=state.records;let next=r?{...r,date:d,amount:v,note:name}:{id:uid(),date:d,type:'income',incomeKind:'transfer',category:'',amount:v,account:'Другое',note:name};
  state.records=r?before.map(x=>x.id===r.id?next:x):before.concat(next);
  if(!save()){state.records=before;return}
  hide();render();toast('Перевод сохранён');
 },(r?'<button class="danger" type="button" data-delete="'+esc(r.id)+'">Удалить</button>':'')+'<button type="button" class="secondary" data-action="close">Отмена</button><button class="primary" type="submit">Сохранить</button>');
}
function editableSavingMetric(label,value,cls,action,detail){
 return '<button type="button" class="metric saving-edit-metric '+cls+'" data-action="'+action+'"><span class="label">'+label+' <span aria-hidden="true">✎</span></span><strong>'+money(value)+'</strong><small>'+detail+' · Изменить</small></button>';
}
function savingsView(){
 let months=Array.from({length:12},(_,i)=>String(savingsYear).padStart(4,'0')+'-'+String(i+1).padStart(2,'0'));
 let selector='<div class="period savings-period"><button class="ghost" data-action="savings-prev" aria-label="Предыдущий год">‹</button><strong>'+savingsYear+'</strong><button class="now" data-action="savings-now">Текущий год</button><button class="ghost" data-action="savings-next" aria-label="Следующий год">›</button></div>';
 return selector+'<div class="savings-overall">'+editableSavingMetric('Всего накоплено',totalSavings(),'hero','edit-total-saving','Общий остаток за все годы')+'</div><div class="savings-year-grid" aria-label="Накопления по месяцам">'+months.map(m=>'<div class="savings-month-card"><button type="button" class="savings-month-amount" data-edit-saving-month="'+m+'" aria-label="Изменить сумму: '+monthFull(m)+' '+savingsYear+'"><span class="savings-month-label">'+monthFull(m)+' <span aria-hidden="true">✎</span></span><strong class="saving">'+fitMoney(totals(records(m)).saving)+'</strong></button><button type="button" class="savings-month-records" data-saving-month="'+m+'">Записи</button></div>').join('')+'</div>';
}
function showSavingMonth(m){
 let rows=sorted(records(m).filter(r=>r.type==='saving'||r.type==='withdraw')).map(r=>'<button type="button" class="record income-record" '+(isSavingAdjustment(r)?'data-edit-saving-month="'+m+'"':'data-saving-edit="'+esc(r.id)+'"')+'><span class="info"><strong>'+(isSavingAdjustment(r)?'Корректировка за месяц':r.type==='withdraw'?'Снятие из накоплений':'Отложено')+'</strong><small>'+dateLabel(r.date)+(r.note?' · '+esc(r.note):'')+'</small></span><span class="amount '+(r.type==='withdraw'?'expense':'saving')+'">'+(r.type==='withdraw'?'−':'+')+money(r.amount)+'</span><span class="income-edit-icon" aria-hidden="true">✎</span></button>').join('');
 show('Накопления · '+monthLabel(m),'<div class="income-list">'+(rows||'<p class="muted">Нет записей за этот месяц.</p>')+'</div><div class="savings-actions"><button type="button" class="secondary" data-saving-add-month="'+m+'" data-saving-add-type="saving">＋ Отложить</button><button type="button" class="secondary" data-saving-add-month="'+m+'" data-saving-add-type="withdraw">Снять</button></div>',null,'<button type="button" class="secondary" data-action="close">Закрыть</button>');
}
function editSavingTotal(mode,m=month){
 let monthly=mode==='monthly',current=monthly?totals(records(m)).saving:totalSavings();
 show(monthly?'Отложено · '+monthLabel(m):'Всего накоплено','<label class="money-entry-field">Сумма<input id="saving-total-value" type="number" step="0.01" '+(monthly?'':'min="0"')+' required inputmode="decimal" value="'+current/100+'"></label><p class="muted">'+(monthly?'Итог месяца будет скорректирован без удаления отдельных записей.':'Введите текущую общую сумму. Будущие накопления и снятия будут менять этот остаток.')+'</p>',()=>{
  let v=Math.round(Number($('#saving-total-value').value)*100);
  if(!Number.isSafeInteger(v)||(!monthly&&v<0))return;
  let before=state.records,previousOpening=state.savingOpening||0;
  if(monthly){
   let kept=before.filter(r=>!(isSavingAdjustment(r)&&r.date.startsWith(m)));
   let base=totals(kept.filter(r=>r.date.startsWith(m))).saving,delta=v-base;
   if(!Number.isSafeInteger(delta))return;
   state.records=delta?kept.concat({id:uid(),date:dateKey(m,monthDays(m)),type:delta>0?'saving':'withdraw',savingKind:'monthly-adjustment',category:'',amount:Math.abs(delta),account:'Другое',note:'Корректировка итога'}):kept;
  }else{
   let delta=v-totals(state.records).saving;if(!Number.isSafeInteger(delta))return;
   state.savingOpening=delta;
  }
  if(!save()){state.records=before;state.savingOpening=previousOpening;return}
  hide();render();toast('Сумма сохранена');
 });
}
function editSaving(r=null,type='saving',m=r?.date.slice(0,7)||month){
 type=r?.type||type;let initial=r?.date||(today().startsWith(m)?today():dateKey(m,1));
 let title=type==='withdraw'?(r?'Изменить снятие':'Снять из накоплений'):(r?'Изменить отложенную сумму':'Отложить сумму');
 show(title,'<label class="money-entry-field">Дата<input id="saving-date" type="date" min="'+dateKey(m,1)+'" max="'+dateKey(m,monthDays(m))+'" required value="'+esc(initial)+'"></label><label class="money-entry-field">Сумма<input id="saving-amount" type="number" inputmode="decimal" min="0.01" step="0.01" required placeholder="0,00" value="'+(r?r.amount/100:'')+'"></label>',()=>{
  let d=$('#saving-date').value,v=Math.round(Number($('#saving-amount').value)*100);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||!d.startsWith(m)||Number(d.slice(8))<1||Number(d.slice(8))>monthDays(m)||!Number.isSafeInteger(v)||v<=0)return;
  if(r){r.date=d;r.amount=v}else state.records.push({id:uid(),date:d,type,category:'',amount:v,account:'Другое',note:''});
  if(save()){hide();render();toast('Запись сохранена')}
 },(r?'<button class="danger" type="button" data-delete="'+esc(r.id)+'">Удалить</button>':'')+'<button type="button" class="secondary" data-action="close">Отмена</button><button class="primary" type="submit">Сохранить</button>');
}
function amountDialog(title,val,callback,zero=true){show(title,'<label>Сумма<input id="value" type="number" step=".01" '+(zero?'min="0"':'')+' required value="'+val/100+'"></label>',()=>{callback(Math.round(Number($('#value').value)*100));save();hide();render();toast('Сохранено')})}
function categoryDialog(old){if(old===OTHER_CATEGORY)return;show(old?'Изменить категорию':'Новая категория','<label>Название<input id="catname" maxlength="40" required value="'+esc(old||'')+'"></label>',()=>{let c=$('#catname').value.trim();if(!c||state.categories.includes(c)&&c!==old||c.toLocaleLowerCase('ru')===OTHER_CATEGORY.toLocaleLowerCase('ru')){toast('Укажите уникальное название');return}if(old){state.categories=state.categories.map(x=>x===old?c:x);state.records.forEach(r=>{if(r.category===old)r.category=c});Object.values(state.budgets).forEach(b=>{if(old in b){b[c]=b[old];if(c!==old)delete b[old]}})}else state.categories.push(c);save();hide();render();toast('Категория сохранена')})}
function download(name,data,type){let url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
const csvCell=v=>'"'+String(v??'').replaceAll('"','""')+'"';function toCSV(rows){return '\ufeff'+rows.map(row=>row.map(csvCell).join(';')).join('\r\n')}
function validRecord(r){return r&&typeof r.id==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(r.date)&&!isNaN(Date.parse(r.date))&&['expense','income','saving','withdraw'].includes(r.type)&&Number.isSafeInteger(r.amount)&&r.amount>0&&typeof r.category==='string'&&typeof r.note==='string'&&typeof r.account==='string'}
$('#form').onsubmit=e=>{e.preventDefault();dialogAction?.()};
$('#importfile').onchange=async e=>{let file=e.target.files[0];e.target.value='';if(!file)return;try{let raw=await file.text();if(!file.name.toLowerCase().endsWith('.json'))throw Error('Выберите резервную копию в формате JSON');let d=JSON.parse(raw);if(!Array.isArray(d.records)||!d.records.every(validRecord)||!Array.isArray(d.categories)||!d.categories.every(c=>typeof c==='string'&&c.trim())||!d.budgets||typeof d.budgets!=='object'||!['RUB','EUR','USD'].includes(d.currency)||!Number.isSafeInteger(d.opening)||(d.savingOpening!==undefined&&!Number.isSafeInteger(d.savingOpening))||!Object.values(d.budgets).every(b=>b&&typeof b==='object'&&Object.values(b).every(v=>Number.isSafeInteger(v)&&v>=0)))throw Error('Неверный формат резервной копии');if(!confirm('Заменить текущие данные резервной копией?'))return;state=migrate(d);save();render();toast('Данные восстановлены')}catch(err){alert(err.message||'Не удалось импортировать файл')}};
document.addEventListener('click',e=>{let b=e.target.closest('button');if(!b)return;let d=b.dataset;if(d.expenseMode){expenseMode=d.expenseMode==='day'?'day':'table';render();return}if(d.expenseDay){if(selectedWeek().includes(d.expenseDay)){expenseDay=d.expenseDay;render()}return}if(d.editExpenseEntry){editDailyExpense(d.editExpenseEntry);return}if(d.deleteExpenseEntry){deleteDailyExpense(d.deleteExpenseEntry);return}if(d.addExpenseDate){addDailyExpense(d.addExpenseDate,d.addExpenseCat);return}if(d.nav){navigate(d.nav);return}if(d.incomeTab){incomeTab=d.incomeTab==='savings'?'savings':'income';render();return}if(d.editSavingMonth){editSavingTotal('monthly',d.editSavingMonth);return}if(d.savingMonth){showSavingMonth(d.savingMonth);return}if(d.savingAddMonth){editSaving(null,d.savingAddType==='withdraw'?'withdraw':'saving',d.savingAddMonth);return}if(d.savingEdit){let r=state.records.find(r=>r.id===d.savingEdit&&['saving','withdraw'].includes(r.type)&&!isSavingAdjustment(r));if(r)editSaving(r);return}if(d.transferEdit){let r=state.records.find(r=>r.id===d.transferEdit&&isTransfer(r));if(r)editTransfer(r);return}if(d.incomeEdit){let r=state.records.find(r=>r.id===d.incomeEdit&&r.type==='income'&&!isTransfer(r));if(r)editIncome(r);return}if(d.edit){editRecord(state.records.find(r=>r.id===d.edit));return}if(d.day){selectMonth(d.day.slice(0,7),d.day);weekStart=monday(d.day);render();return}if(d.month){selectMonth(d.month);navigate('income');return}if(d.budget){amountDialog('Лимит: '+d.budget,state.budgets[month]?.[d.budget]||0,v=>{state.budgets[month]??={};state.budgets[month][d.budget]=v});return}if(d.rename){categoryDialog(d.rename);return}if(d.delete){if(confirm('Удалить эту запись?')){state.records=state.records.filter(r=>r.id!==d.delete);save();hide();render();toast('Запись удалена')}return}switch(d.action){case'savings-prev':savingsYear=Math.max(1000,savingsYear-1);render();break;case'savings-next':savingsYear=Math.min(9999,savingsYear+1);render();break;case'savings-now':savingsYear=Number(today().slice(0,4));render();break;case'add-income':editIncome();break;case'add-transfer':editTransfer();break;case'edit-month-saving':editSavingTotal('monthly');break;case'edit-total-saving':editSavingTotal('total');break;case'add-saving':editSaving();break;case'add-withdraw':editSaving(null,'withdraw');break;case'edit-day-expenses':weekStart=monday(day);expenseDay=day;expenseMode='day';navigate('expenses');break;case'week-prev':weekStart=addDays(selectedWeek()[0],-7);if(expenseDay)expenseDay=addDays(expenseDay,-7);render();break;case'week-next':weekStart=addDays(selectedWeek()[0],7);if(expenseDay)expenseDay=addDays(expenseDay,7);render();break;case'week-now':weekStart=monday(today());expenseDay=today();render();break;case'close':hide();break;case'prev':case'next':{let n=d.action==='prev'?-1:1;if(page==='report')year+=n;else{selectMonth(shift(month,n))}render();break}case'now':selectMonth(today().slice(0,7),today());year=Number(month.slice(0,4));render();break;case'opening':amountDialog('Начальный остаток',state.opening,v=>state.opening=v,false);break;case'copy-budget':if(state.budgets[shift(month,-1)]&&confirm('Заменить лимиты текущего месяца лимитами предыдущего?')){state.budgets[month]={...state.budgets[shift(month,-1)]};save();render();toast('Лимиты скопированы')}else if(!state.budgets[shift(month,-1)])toast('В прошлом месяце нет лимитов');break;case'category':categoryDialog();break;case'export':download('MONEY-finance-backup.json',JSON.stringify(state,null,2),'application/json');break;case'csv-year':{let ms=Array.from({length:12},(_,i)=>year+'-'+String(i+1).padStart(2,'0'));download('MONEY-сводная-'+year+'.csv',toCSV([['Месяц','Доходы','Поступления','Переводы','Расходы','Отложено','Остаток',...state.categories],...ms.map(m=>{let r=records(m),t=totals(r);return [monthLabel(m),t.income/100,t.receipts/100,t.transfers/100,t.expense/100,t.saving/100,net(t)/100,...state.categories.map(c=>catTotal(r,c)/100)]})]),'text/csv;charset=utf-8');break}case'import':$('#importfile').click();break;}});
document.addEventListener('change',e=>{
 let el=e.target;
 if(el.id==='currency'){state.currency=el.value;save();render();return}
 if(el.matches('.expense-input')){
  let d=el.dataset.expenseDate,c=el.dataset.expenseCat,v=el.value.trim()===''?0:Math.round(Number(el.value)*100);
  if(!Number.isSafeInteger(v)||v<0||!el.validity.valid){el.value=dailyCost(d,c)?dailyCost(d,c)/100:'';toast('Укажите корректную сумму');return}
  if(setDailyExpense(d,c,v)){updateExpenseTotals();toast('Сохранено')}
 }
});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches?.('.expense-input')){e.preventDefault();e.target.blur()}});
window.addEventListener('hashchange',()=>{let p=location.hash.slice(1);if(p&&p!==page){page=p;render()}});weekStart=monday(today());page=location.hash.slice(1)||'income';render();if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
