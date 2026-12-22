/**
 * MON CHEF V102 — кредиторская задолженность поставщикам и календарь платежей.
 * Приёмка товара создаёт обязательство, а не денежный расход. Оплата отражается отдельной записью.
 * Все суммы в этом реестре — управленческий контур денежных обязательств; себестоимость закупки V64 не дублируется.
 */
var MC_SP_PAYABLES_ = 'Финансы_ДолгиПоставщикам';
var MC_SP_PAYMENTS_ = 'Финансы_ОплатыПоставщикам';
var MC_SP_PAYABLE_HEAD_ = ['PayableID','SupplierID','Поставщик','Накладная','DocumentID','ReceiptOperationID','ДатаПриёмки','СрокОплаты','ОтсрочкаДней','Сумма','Оплачено','Остаток','Статус','Комментарий','Создано','КемСоздано','Обновлено','КемОбновлено','OperationID'];
var MC_SP_PAYMENT_HEAD_ = ['PaymentID','PayableID','RequestID','AccountID','Дата','Сумма','Способ','Документ','Комментарий','Создано','КемСоздано','OperationID'];

function _spSheet_(name, head) {
  var ss = _book_(), sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.getRange(1,1,1,head.length).setValues([head]); sh.setFrozenRows(1); }
  var last = Math.max(1, sh.getLastColumn()), h = sh.getRange(1,1,1,last).getValues()[0].map(String);
  head.forEach(function (key) { if (h.indexOf(key) < 0) { h.push(key); sh.getRange(1,h.length).setValue(key); } });
  return sh;
}
function _spIndex_(sh) {
  var h = sh.getRange(1,1,1,sh.getLastColumn()).getValues()[0].map(String), m = {};
  h.forEach(function (x,i) { m[x] = i+1; }); return m;
}
function _spRows_(name, head) {
  var sh = _spSheet_(name, head), v = sh.getDataRange().getValues(), h = v[0].map(String), out = [];
  for (var i=1;i<v.length;i++) {
    if (!v[i].some(function(x){return x!=='' && x!==null;})) continue;
    var o = { _row:i+1 }; h.forEach(function(k,j){ o[k]=v[i][j]; }); out.push(o);
  }
  return out;
}
function _spWrite_(sh, row, obj) {
  var idx = _spIndex_(sh);
  Object.keys(obj).forEach(function(k){ if(idx[k]) sh.getRange(row,idx[k]).setValue(obj[k]); });
}
function _spId_(prefix) { return prefix+'-'+Utilities.formatDate(new Date(),_mcTz_(),'yyyyMMdd')+'-'+Utilities.getUuid().replace(/-/g,'').slice(0,8).toUpperCase(); }
function _spDate_(x) {
  if (x instanceof Date && !isNaN(x.getTime())) return new Date(x.getFullYear(),x.getMonth(),x.getDate());
  var s=String(x||'').trim(), m=/^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/.exec(s);
  if(m) return new Date(Number(m[1]),Number(m[2])-1,Number(m[3]));
  var d=_parseDate_(s); return d && !isNaN(d.getTime()) ? new Date(d.getFullYear(),d.getMonth(),d.getDate()) : null;
}
function _spIso_(d) { return d ? Utilities.formatDate(d,_mcTz_(),'yyyy-MM-dd') : ''; }
function _spAddDays_(d,n) { var x=new Date(d.getFullYear(),d.getMonth(),d.getDate()); x.setDate(x.getDate()+n); return x; }
function _spMoney_(x) { var n=Number(x)||0; return Math.round(n*100)/100; }
function _spRecalc_(payableId) {
  var ps=_spSheet_(MC_SP_PAYMENTS_,MC_SP_PAYMENT_HEAD_), rows=_spRows_(MC_SP_PAYMENTS_,MC_SP_PAYMENT_HEAD_);
  var total=0; rows.forEach(function(p){if(String(p.PayableID)===String(payableId)) total+=Number(p['Сумма'])||0;});
  var sh=_spSheet_(MC_SP_PAYABLES_,MC_SP_PAYABLE_HEAD_), rs=_spRows_(MC_SP_PAYABLES_,MC_SP_PAYABLE_HEAD_), x=rs.filter(function(p){return String(p.PayableID)===String(payableId);})[0];
  if(!x) throw new Error('NOT_FOUND: обязательство не найдено');
  var paid=_spMoney_(total), amount=_spMoney_(x['Сумма']), balance=_spMoney_(Math.max(0,amount-paid));
  var status=balance<=0.009?'PAID':paid>0?'PARTIAL':(!x['СрокОплаты']?'TERMS_REQUIRED':'OPEN');
  _spWrite_(sh,x._row,{'Оплачено':paid,'Остаток':balance,'Статус':status,'Обновлено':new Date()});
  return {paid:paid,balance:balance,status:status};
}
/** Создаётся из stockReceiveSave внутри блокировки приёмки. Повторный вызов по OperationID безопасен. */
function _spCreateFromReceipt_(data) {
  data=data||{};
  var rows=_spRows_(MC_SP_PAYABLES_,MC_SP_PAYABLE_HEAD_);
  var old=rows.filter(function(x){return String(x.ReceiptOperationID)===String(data.operationId);})[0];
  if(old) return {payableId:old.PayableID,amount:Number(old['Сумма'])||0,dueDate:_spIso_(_spDate_(old['СрокОплаты'])),status:old['Статус'],replay:true};
  var supplier=_mdResolveSupplier_(data.supplier,true,data.createdBy||'SYSTEM');
  // One supplier invoice is one liability even if receiving is retried or split into several accepted batches.
  var sameInvoice=rows.filter(function(x){return supplier && String(x.SupplierID)===String(supplier.id) && String(x['Накладная']).trim()===String(data.invoice||'').trim() && String(data.invoice||'').trim();})[0];
  if(sameInvoice) return {payableId:sameInvoice.PayableID,amount:Number(sameInvoice['Сумма'])||0,dueDate:_spIso_(_spDate_(sameInvoice['СрокОплаты'])),status:sameInvoice['Статус'],replay:true,duplicateInvoice:true};
  var terms=supplier && supplier.paymentTermsDays!=='' && supplier.paymentTermsDays!==null && supplier.paymentTermsDays!==undefined ? Number(supplier.paymentTermsDays) : null;
  if(terms!==null && (!isFinite(terms)||terms<0||terms>365)) throw new Error('VALIDATION: отсрочка поставщика должна быть от 0 до 365 дней');
  var receipt=_spDate_(data.receiptDate)||new Date(), amount=_spMoney_(data.amount);
  if(!(amount>0)) return {payableId:'',amount:0,status:'AMOUNT_REQUIRED',note:'Не удалось определить сумму накладной — обязательство не создано'};
  var due=terms===null?null:_spAddDays_(receipt,terms), id=_spId_('AP');
  var obj={PayableID:id,SupplierID:supplier?supplier.id:'',Поставщик:data.supplier||'',Накладная:data.invoice||'',DocumentID:data.documentId||'',
    ReceiptOperationID:data.operationId||'',ДатаПриёмки:receipt,СрокОплаты:due||'',ОтсрочкаДней:terms===null?'':terms,Сумма:amount,Оплачено:0,Остаток:amount,
    Статус:terms===null?'TERMS_REQUIRED':'OPEN',Комментарий:terms===null?'Укажите срок оплаты поставщику в справочнике или в карточке долга':'',
    Создано:new Date(),КемСоздано:data.createdBy||'',Обновлено:new Date(),КемОбновлено:data.createdBy||'',OperationID:data.operationId||''};
  var sh=_spSheet_(MC_SP_PAYABLES_,MC_SP_PAYABLE_HEAD_); sh.appendRow(MC_SP_PAYABLE_HEAD_.map(function(k){return obj[k]===undefined?'':obj[k];}));
  return {payableId:id,amount:amount,dueDate:_spIso_(due),termsDays:terms,status:obj.Статус};
}
/** Долги и календарь ожидаемых платежей. */
function v102GetSupplierPayables(json,token) {
  try {
    _requireAuth_(token,'finance_view');
    var d=typeof json==='string'?JSON.parse(json||'{}'):(json||{}), today=_spDate_(new Date()), rows=_spRows_(MC_SP_PAYABLES_,MC_SP_PAYABLE_HEAD_);
    var payments=_spRows_(MC_SP_PAYMENTS_,MC_SP_PAYMENT_HEAD_), total=0, overdue=0, due7=0, due14=0, termsRequired=0;
    rows=rows.filter(function(x){return String(x['Статус'])!=='CANCELLED';}).map(function(x){
      var due=_spDate_(x['СрокОплаты']), bal=_spMoney_(x['Остаток']), status=String(x['Статус']||'OPEN');
      if(bal>0){total+=bal;if(!due)termsRequired+=bal;else {var delta=Math.round((due.getTime()-today.getTime())/86400000);if(delta<0){overdue+=bal;status='OVERDUE';}if(delta>=0&&delta<=7)due7+=bal;if(delta>=0&&delta<=14)due14+=bal;}}
      return {payableId:String(x.PayableID),supplierId:String(x.SupplierID||''),supplier:String(x['Поставщик']||''),invoice:String(x['Накладная']||''),receiptDate:_spIso_(_spDate_(x['ДатаПриёмки'])),
        dueDate:_spIso_(due),termsDays:x['ОтсрочкаДней']===''?'':Number(x['ОтсрочкаДней']),amount:_spMoney_(x['Сумма']),paid:_spMoney_(x['Оплачено']),balance:bal,status:status,
        documentId:String(x.DocumentID||''),comment:String(x['Комментарий']||''),daysLeft:due?Math.round((due.getTime()-today.getTime())/86400000):null};
    }).sort(function(a,b){if(!a.dueDate)return 1;if(!b.dueDate)return -1;return a.dueDate.localeCompare(b.dueDate);});
    var payOut=payments.map(function(p){return {paymentId:String(p.PaymentID),payableId:String(p.PayableID),accountId:String(p.AccountID||''),date:_spIso_(_spDate_(p['Дата'])),amount:_spMoney_(p['Сумма']),method:String(p['Способ']||''),document:String(p['Документ']||''),comment:String(p['Комментарий']||'')};});
    return _ok_({payables:rows,payments:payOut,summary:{debt:_spMoney_(total),overdue:_spMoney_(overdue),due7:_spMoney_(due7),due14:_spMoney_(due14),termsRequired:_spMoney_(termsRequired)}});
  } catch(e){return _failFrom_(e);}
}
function v102SetPayableTerms(json,token) {
  var op=null; try{op=_beginOp_(token,'finance_edit','SUPPLIER_PAYABLE_TERMS','Срок оплаты поставщику',null,null);}catch(e){return _failFrom_(e);}
  try{
    var d=typeof json==='string'?JSON.parse(json||'{}'):(json||{}), id=String(d.payableId||''), due=_spDate_(d.dueDate);
    if(!id||!due)return _v64Fail_(op,'VALIDATION','Выберите долг и укажите дату оплаты');
    return _withLock_(function(){
      var sh=_spSheet_(MC_SP_PAYABLES_,MC_SP_PAYABLE_HEAD_), x=_spRows_(MC_SP_PAYABLES_,MC_SP_PAYABLE_HEAD_).filter(function(p){return String(p.PayableID)===id;})[0];
      if(!x)return _v64Fail_(op,'NOT_FOUND','Долг не найден');
      if(String(x['Статус'])==='PAID'||String(x['Статус'])==='CANCELLED')return _v64Fail_(op,'VALIDATION','У оплаченного или отменённого долга срок не меняется');
      var receipt=_spDate_(x['ДатаПриёмки']);if(receipt&&due<receipt)return _v64Fail_(op,'VALIDATION','Срок оплаты не может быть раньше даты приёмки');
      var days=receipt?Math.round((due.getTime()-receipt.getTime())/86400000):'';
      _spWrite_(sh,x._row,{'СрокОплаты':due,'ОтсрочкаДней':days,'Статус':Number(x['Оплачено'])>0?'PARTIAL':'OPEN','Комментарий':String(d.comment||x['Комментарий']||''),'Обновлено':new Date(),'КемОбновлено':_v64Who_(op)});
      _audit_(op,'SUPPLIER_PAYABLE_TERMS',MC_SP_PAYABLES_,id,{dueDate:_spIso_(_spDate_(x['СрокОплаты']))},{dueDate:_spIso_(due),termsDays:days});
      _endOp_(op,'COMPLETED');return _ok_({payableId:id,dueDate:_spIso_(due),termsDays:days},op.id);
    });
  }catch(e){_endOp_(op,'FAILED');return _failFrom_(e,op&&op.id);}
}
function v102PaySupplier(json,token) {
  var op=null;try{op=_beginOp_(token,'finance_edit','SUPPLIER_PAYMENT','Оплата поставщику',null,null);}catch(e){return _failFrom_(e);}
  try{
    var d=typeof json==='string'?JSON.parse(json||'{}'):(json||{}), id=String(d.payableId||''), amount=_spMoney_(d.amount), date=_spDate_(d.date)||new Date(), requestId=String(d.requestId||''), accountId=String(d.accountId||'');
    if(!id||!(amount>0)||!requestId||!accountId||!_v103Account_(accountId))return _v64Fail_(op,'VALIDATION','Укажите долг, сумму, денежный счёт списания и идентификатор операции');
    if(_spDate_(date)>_spDate_(new Date()))return _v64Fail_(op,'VALIDATION','Фактическую оплату нельзя датировать будущим числом');
    _v64AssertOpen_(date,'оплата поставщику');
    return _withLock_(function(){
      var sh=_spSheet_(MC_SP_PAYABLES_,MC_SP_PAYABLE_HEAD_), x=_spRows_(MC_SP_PAYABLES_,MC_SP_PAYABLE_HEAD_).filter(function(p){return String(p.PayableID)===id;})[0];
      if(!x)return _v64Fail_(op,'NOT_FOUND','Долг не найден');
      var payRows=_spRows_(MC_SP_PAYMENTS_,MC_SP_PAYMENT_HEAD_), old=payRows.filter(function(p){return String(p.RequestID)===requestId;})[0];
      if(!old){
        if(String(x['Статус'])==='CANCELLED'||String(x['Статус'])==='PAID')return _v64Fail_(op,'VALIDATION','Долг уже закрыт или отменён');
        var current=_spRecalc_(id);
        if(amount>current.balance+0.009)return _v64Fail_(op,'VALIDATION','Оплата превышает остаток долга '+current.balance+' ₽');
        var payment={PaymentID:_spId_('PAY'),PayableID:id,RequestID:requestId,AccountID:accountId,Дата:date,Сумма:amount,Способ:String(d.method||'BANK'),Документ:String(d.document||''),Комментарий:String(d.comment||''),Создано:new Date(),КемСоздано:_v64Who_(op),OperationID:op.id};
        var psh=_spSheet_(MC_SP_PAYMENTS_,MC_SP_PAYMENT_HEAD_);psh.appendRow(MC_SP_PAYMENT_HEAD_.map(function(k){return payment[k]===undefined?'':payment[k];}));
      } else if(String(old.PayableID)!==id||String(old.AccountID||'')!==accountId||_spMoney_(old['Сумма'])!==amount||_spIso_(_spDate_(old['Дата']))!==_spIso_(date)||String(old['Способ']||'')!==String(d.method||'BANK')||String(old['Документ']||'')!==String(d.document||''))return _v64Fail_(op,'VALIDATION','Ключ платежа уже использован с другими параметрами');
      var updated=_spRecalc_(id);
      _audit_(op,'SUPPLIER_PAYMENT',MC_SP_PAYMENTS_,old?old.PaymentID:'PAYMENT',null,{payableId:id,amount:amount,balance:updated.balance});
      _endOp_(op,'COMPLETED');return _ok_({payableId:id,paid:updated.paid,balance:updated.balance,status:updated.status},op.id);
    });
  }catch(e){_endOp_(op,'FAILED');return _failFrom_(e,op&&op.id);}
}
var MC_GATE_EXT_=(typeof MC_GATE_EXT_!=='undefined'&&MC_GATE_EXT_)||{};
MC_GATE_EXT_.v102GetSupplierPayables={need:'finance_view'};
MC_GATE_EXT_.v102SetPayableTerms={need:'finance_edit',mut:true};
MC_GATE_EXT_.v102PaySupplier={need:'finance_edit',mut:true};
