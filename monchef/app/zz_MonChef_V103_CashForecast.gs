/**
 * MON CHEF V103 — денежные счета и прогноз ликвидности.
 * Источники: начальные остатки + подтверждённые движения + фактические оплаты поставщикам V102.
 * Прогноз: ожидаемые движения + непогашенные обязательства V102 по срокам.
 * Z-отчёт ККТ — оборот продаж, не остаток денег; автоматически в баланс не включается.
 */
var MC_V103_ACCOUNTS_='Финансы_ДенежныеСчета_V103';
var MC_V103_ENTRIES_='Финансы_ДвижениеДенег_V103';
var MC_V103_ACCOUNT_HEAD_=['AccountID','Название','Тип','Валюта','НачальныйОстаток','ДатаНачальногоОстатка','LocationID','Активен','Создано','КемСоздано','OperationID'];
var MC_V103_ENTRY_HEAD_=['EntryID','RequestID','AccountID','Дата','Направление','Вид','Категория','Сумма','Контрагент','Документ','Комментарий','Статус','Создано','КемСоздано','OperationID'];
function _v103Sheet_(name,head){return _spSheet_(name,head);}
function _v103Rows_(name,head){return _spRows_(name,head);}
function _v103Id_(p){return p+'-'+Utilities.formatDate(new Date(),_mcTz_(),'yyyyMMdd')+'-'+Utilities.getUuid().replace(/-/g,'').slice(0,8).toUpperCase();}
function _v103Accounts_(){return _v103Rows_(MC_V103_ACCOUNTS_,MC_V103_ACCOUNT_HEAD_).map(function(x){return {id:String(x.AccountID),name:String(x['Название']||''),type:String(x['Тип']||'CASH'),currency:String(x['Валюта']||'RUB'),opening:Number(x['НачальныйОстаток'])||0,openingDate:_spIso_(_spDate_(x['ДатаНачальногоОстатка'])),locationId:String(x.LocationID||''),active:String(x['Активен'])!=='FALSE'&&x['Активен']!==false};});}
function _v103Account_(id){return _v103Accounts_().filter(function(x){return x.id===String(id)&&x.active;})[0]||null;}
function _v103Payments_(){return _spRows_(MC_SP_PAYMENTS_,MC_SP_PAYMENT_HEAD_);}
function _v103Payables_(){return _spRows_(MC_SP_PAYABLES_,MC_SP_PAYABLE_HEAD_);}
function _v103Date_(x){return _spIso_(_spDate_(x));}
function v103GetCashForecast(json,token){
 try{
  _requireAuth_(token,'finance_view');
  var d=typeof json==='string'?JSON.parse(json||'{}'):(json||{}),today=_spDate_(new Date()),todayIso=_spIso_(today),horizon=Math.max(7,Math.min(180,Number(d.days)||30));
  var accounts=_v103Accounts_(),entries=_v103Rows_(MC_V103_ENTRIES_,MC_V103_ENTRY_HEAD_).filter(function(x){return String(x['Статус'])==='POSTED';});
  var payments=_v103Payments_(),payables=_v103Payables_(),balanceBy={},unallocatedPaid=0,issues=[];
  accounts.forEach(function(a){var b=a.opening,od=a.openingDate||todayIso;
   entries.forEach(function(e){if(String(e.AccountID)!==a.id||String(e['Вид'])!=='ACTUAL'||_v103Date_(e['Дата'])<od||_v103Date_(e['Дата'])>todayIso)return;var n=_spMoney_(e['Сумма']);b+=String(e['Направление'])==='IN'?n:-n;});
   payments.forEach(function(p){if(String(p.AccountID||'')!==a.id||_v103Date_(p['Дата'])<od||_v103Date_(p['Дата'])>todayIso)return;b-=_spMoney_(p['Сумма']);});
   balanceBy[a.id]=_spMoney_(b);
  });
  payments.forEach(function(p){if(!p.AccountID)unallocatedPaid+=_spMoney_(p['Сумма']);});
  var cashNow=Object.keys(balanceBy).reduce(function(s,k){return s+balanceBy[k];},0),flow={};
  if(!accounts.length)issues.push('Не заведены кассы и банковские счета — прогноз ликвидности пока не рассчитан.');
  function add(day,amount,kind,label,source){if(!day||day<todayIso||day>_spIso_(_spAddDays_(today,horizon)))return;(flow[day]=flow[day]||[]).push({amount:_spMoney_(amount),kind:kind,label:label,source:source});}
  entries.forEach(function(e){if(String(e['Вид'])!=='PLANNED')return;var amt=_spMoney_(e['Сумма']);add(_v103Date_(e['Дата']),String(e['Направление'])==='IN'?amt:-amt,String(e['Направление'])==='IN'?'INFLOW':'OUTFLOW',String(e['Категория']||'Плановое движение')+(e['Контрагент']?' · '+e['Контрагент']:''),String(e.EntryID));});
  var debtTotal=0,overdue=0,termsRequired=0;
  payables.forEach(function(p){if(String(p['Статус'])==='CANCELLED')return;var bal=_spMoney_(Math.max(0,Number(p['Сумма'])-payments.filter(function(x){return String(x.PayableID)===String(p.PayableID);}).reduce(function(s,x){return s+_spMoney_(x['Сумма']);},0)));if(bal<=0.009)return;debtTotal+=bal;
   var due=_spDate_(p['СрокОплаты']);if(!due){termsRequired+=bal;return;}var ds=_spIso_(due);if(ds<todayIso){overdue+=bal;ds=todayIso;}add(ds,-bal,'SUPPLIER',String(p['Поставщик']||'Поставщик')+' · '+String(p['Накладная']||p.PayableID),String(p.PayableID));
  });
  var daily=[],running=cashNow,minBalance=cashNow,firstGap=null;
  for(var i=0;i<=horizon;i++){var day=_spIso_(_spAddDays_(today,i)),items=flow[day]||[],inflow=0,outflow=0;
   items.forEach(function(x){if(x.kind==='INFLOW')inflow+=x.amount;else outflow+=Math.abs(x.amount);});
   running=_spMoney_(running+inflow-outflow);minBalance=Math.min(minBalance,running);
   if(running< -0.009&&!firstGap)firstGap={date:day,deficit:_spMoney_(-running)};
   daily.push({date:day,opening:_spMoney_(running-inflow+outflow),inflow:_spMoney_(inflow),outflow:_spMoney_(outflow),closing:running,items:items});
  }
  var plannedIn=0,plannedOut=0;entries.forEach(function(e){if(String(e['Вид'])!=='PLANNED')return;var ds=_v103Date_(e['Дата']);if(ds<todayIso||ds>_spIso_(_spAddDays_(today,horizon)))return;if(String(e['Направление'])==='IN')plannedIn+=_spMoney_(e['Сумма']);else plannedOut+=_spMoney_(e['Сумма']);});
  return _ok_({today:todayIso,days:horizon,accounts:accounts.map(function(a){return Object.assign({},a,{balance:balanceBy[a.id]||0});}),entries:entries.map(function(e){return {entryId:String(e.EntryID),accountId:String(e.AccountID),date:_v103Date_(e['Дата']),direction:String(e['Направление']),kind:String(e['Вид']),category:String(e['Категория']||''),amount:_spMoney_(e['Сумма']),counterparty:String(e['Контрагент']||''),document:String(e['Документ']||''),comment:String(e['Комментарий']||'')};}),daily:daily,summary:{cashNow:_spMoney_(cashNow),debt:_spMoney_(debtTotal),overdue:_spMoney_(overdue),termsRequired:_spMoney_(termsRequired),plannedIn:_spMoney_(plannedIn),plannedOut:_spMoney_(plannedOut),minProjected:_spMoney_(minBalance),firstGap:firstGap,unallocatedPaid:_spMoney_(unallocatedPaid)},issues:issues.concat(unallocatedPaid?['Есть оплаты поставщикам без привязки к денежному счёту: '+_spMoney_(unallocatedPaid)+' ₽ — назначьте счёт для корректного остатка по кассе/банкам']:[]),note:'Z-отчёты и выручка не добавляются в денежный остаток автоматически: это оборот, а не подтверждённое поступление на конкретный счёт. Оплаты поставщикам V102 вычитаются из остатка по указанному счёту и не дублируются в прогнозе.'});
 }catch(e){return _failFrom_(e);}
}
function v103SaveCashAccount(json,token){
 var op=null;try{op=_beginOp_(token,'finance_edit','CASH_ACCOUNT_SAVE','Денежный счёт',null,null);}catch(e){return _failFrom_(e);}
 try{var d=typeof json==='string'?JSON.parse(json||'{}'):(json||{}),name=String(d.name||'').trim(),type=String(d.type||'CASH'),currency=String(d.currency||'RUB'),opening=_spMoney_(d.opening),date=_spDate_(d.openingDate)||_spDate_(new Date());
  if(currency!=='RUB')return _v64Fail_(op,'VALIDATION','На первом этапе поддерживаются только счета в RUB — валюты нельзя складывать без курса пересчёта');
  if(name.length<2||['CASH','BANK','ACQUIRING','OTHER'].indexOf(type)<0||!isFinite(opening))return _v64Fail_(op,'VALIDATION','Укажите название, тип счёта и начальный остаток');
  var all=_v103Accounts_();if(all.some(function(a){return a.name.toLowerCase()===name.toLowerCase()&&a.active;}))return _v64Fail_(op,'DUPLICATE','Активный счёт с таким названием уже есть');
  var id=_v103Id_('ACC'),sh=_v103Sheet_(MC_V103_ACCOUNTS_,MC_V103_ACCOUNT_HEAD_),obj={AccountID:id,'Название':name,'Тип':type,'Валюта':currency,'НачальныйОстаток':opening,'ДатаНачальногоОстатка':date,LocationID:String(d.locationId||''),'Активен':true,'Создано':new Date(),'КемСоздано':_v64Who_(op),OperationID:op.id};
  sh.appendRow(MC_V103_ACCOUNT_HEAD_.map(function(k){return obj[k]===undefined?'':obj[k];}));
  _audit_(op,'CASH_ACCOUNT_SAVE',MC_V103_ACCOUNTS_,id,null,{name:name,type:type,opening:opening,openingDate:_spIso_(date)});_endOp_(op,'COMPLETED');return _ok_({accountId:id},op.id);
 }catch(e){_endOp_(op,'FAILED');return _failFrom_(e,op&&op.id);}
}
function v103SaveCashEntry(json,token){
 var op=null;try{op=_beginOp_(token,'finance_edit','CASH_ENTRY_SAVE','Движение денежных средств',null,null);}catch(e){return _failFrom_(e);}
 try{var d=typeof json==='string'?JSON.parse(json||'{}'):(json||{}),accountId=String(d.accountId||''),direction=String(d.direction||''),kind=String(d.kind||'ACTUAL'),amount=_spMoney_(d.amount),date=_spDate_(d.date),requestId=String(d.requestId||'');
  if(!accountId||!_v103Account_(accountId))return _v64Fail_(op,'VALIDATION','Выберите действующий денежный счёт');
  if(['IN','OUT'].indexOf(direction)<0||['ACTUAL','PLANNED'].indexOf(kind)<0||!(amount>0)||!date||!requestId)return _v64Fail_(op,'VALIDATION','Проверьте направление, вид, сумму, дату и ключ операции');
  var today=_spDate_(new Date()),iso=_spIso_(date),acc=_v103Account_(accountId);
  if(iso<(acc.openingDate||iso))return _v64Fail_(op,'VALIDATION','Дата движения раньше даты начального остатка');
  if(kind==='ACTUAL'&&iso>_spIso_(today))return _v64Fail_(op,'VALIDATION','Фактическое движение не может быть датировано будущим — используйте «План»');
  if(kind==='PLANNED'&&iso<_spIso_(today))return _v64Fail_(op,'VALIDATION','Плановое движение должно быть сегодня или позже');
  _v64AssertOpen_(date,'движение денежных средств');
  return _withLock_(function(){var rows=_v103Rows_(MC_V103_ENTRIES_,MC_V103_ENTRY_HEAD_),old=rows.filter(function(x){return String(x.RequestID)===requestId;})[0];
   if(old){if(String(old['Статус'])!=='POSTED'||String(old.AccountID)!==accountId||String(old['Направление'])!==direction||String(old['Вид'])!==kind||_spMoney_(old['Сумма'])!==amount||_v103Date_(old['Дата'])!==iso||String(old['Категория']||'')!==String(d.category||'Прочее')||String(old['Контрагент']||'')!==String(d.counterparty||'')||String(old['Документ']||'')!==String(d.document||''))return _v64Fail_(op,'VALIDATION','Ключ операции уже использован с другими параметрами или запись отменена');_endOp_(op,'COMPLETED');return _ok_({entryId:old.EntryID,replay:true},op.id);}
   var id=_v103Id_('CASH'),o={EntryID:id,RequestID:requestId,AccountID:accountId,Дата:date,Направление:direction,Вид:kind,Категория:String(d.category||'Прочее'),Сумма:amount,Контрагент:String(d.counterparty||''),Документ:String(d.document||''),Комментарий:String(d.comment||''),Статус:'POSTED',Создано:new Date(),КемСоздано:_v64Who_(op),OperationID:op.id};
   var sh=_v103Sheet_(MC_V103_ENTRIES_,MC_V103_ENTRY_HEAD_);sh.appendRow(MC_V103_ENTRY_HEAD_.map(function(k){return o[k]===undefined?'':o[k];}));
   _audit_(op,'CASH_ENTRY_SAVE',MC_V103_ENTRIES_,id,null,{accountId:accountId,direction:direction,kind:kind,amount:amount,date:iso});_endOp_(op,'COMPLETED');return _ok_({entryId:id},op.id);
  });
 }catch(e){_endOp_(op,'FAILED');return _failFrom_(e,op&&op.id);}
}
function v103CancelCashEntry(json,token){
 var op=null;try{op=_beginOp_(token,'finance_edit','CASH_ENTRY_CANCEL','Отмена движения денег',null,null);}catch(e){return _failFrom_(e);}
 try{var d=typeof json==='string'?JSON.parse(json||'{}'):(json||{}),id=String(d.entryId||''),reason=String(d.reason||'').trim();
  if(!id||reason.length<5)return _v64Fail_(op,'VALIDATION','Укажите запись и причину отмены (не менее 5 символов)');
  return _withLock_(function(){var sh=_v103Sheet_(MC_V103_ENTRIES_,MC_V103_ENTRY_HEAD_),x=_v103Rows_(MC_V103_ENTRIES_,MC_V103_ENTRY_HEAD_).filter(function(r){return String(r.EntryID)===id;})[0];
   if(!x)return _v64Fail_(op,'NOT_FOUND','Движение не найдено');if(String(x['Статус'])!=='POSTED')return _v64Fail_(op,'VALIDATION','Запись уже отменена');
   _v64AssertOpen_(_spDate_(x['Дата']),'отмена движения денежных средств');
   _spWrite_(sh,x._row,{'Статус':'CANCELLED','Комментарий':String(x['Комментарий']||'')+' | Отмена: '+reason,'OperationID':op.id});
   _audit_(op,'CASH_ENTRY_CANCEL',MC_V103_ENTRIES_,id,'POSTED',{status:'CANCELLED',reason:reason});_endOp_(op,'COMPLETED');return _ok_({entryId:id,status:'CANCELLED'},op.id);
  });
 }catch(e){_endOp_(op,'FAILED');return _failFrom_(e,op&&op.id);}
}
var MC_GATE_EXT_=(typeof MC_GATE_EXT_!=='undefined'&&MC_GATE_EXT_)||{};
MC_GATE_EXT_.v103GetCashForecast={need:'finance_view'};
MC_GATE_EXT_.v103SaveCashAccount={need:'finance_edit',mut:true};
MC_GATE_EXT_.v103SaveCashEntry={need:'finance_edit',mut:true};
MC_GATE_EXT_.v103CancelCashEntry={need:'finance_edit',mut:true};
