/**
 * MON CHEF V102 — межплощадочные перемещения партий (MC-015).
 *
 * Собственность Слепцова Дениса Владимировича.
 * Разработчик кода — Слепцов Денис Владимирович.
 *
 * Дополняет перемещения V97 (статусы и столбцы — в MonChef_V97_SitesChannels.gs, пометка «V102 MC-015»):
 *   • сотрудник закреплён за площадкой (лист «Площадки_Сотрудники_V102»). Если площадок больше одной, сотрудник списывает, продаёт,
 *     отправляет и принимает только со складов своей площадки. Не закреплён: директор и роли с правом «org_edit» — все площадки,
 *     остальные — основная площадка (SITE-MAIN). Одна площадка — ограничений нет, как раньше;
 *   • списание по FEFO (производство, акты списания, банкеты), продажа без явной площадки и списание партии по номеру
 *     берут склады площадки сотрудника — чужая площадка не списывает;
 *   • «в пути» (передано перевозчику), расхождение при приёмке (фиксируется, решает закрытие с недостачей или находка),
 *     отказ получателя — партии остаются «в пути» и возвращаются отправителю отдельным движением «Принять возврат».
 *   Каждая частичная приёмка, отказ и возврат — отдельная дочерняя партия и отдельное событие истории партии.
 */
var MC_V102_EMPSITE_ = 'Площадки_Сотрудники_V102', MC_V102_EMPSITE_HEAD_ = ['EmployeeID', 'Сотрудник', 'SiteID', 'Назначил', 'Назначено', 'Причина'];
var _V102_SESS_ = null;   // сессия текущего вызова (одно выполнение Apps Script — один пользователь)

(function (g) {
  var o = g._requireAuth_; if (typeof o !== 'function') return;
  g._requireAuth_ = function (token, permission) { var s = o.apply(this, arguments); _V102_SESS_ = s; return s; };
})(this);

function _v102EmpSites_() { var m = {}; try { _v92Rows_(MC_V102_EMPSITE_).forEach(function (r) { m[String(r.EmployeeID)] = String(r.SiteID || ''); }); } catch (e) {} return m; }
function _v102MultiSite_() { try { return _v97Sites_().filter(function (x) { return x.active; }).length > 1; } catch (e) { return false; } }
/** Площадка сотрудника: SiteID, '*' (все) или 'SITE-MAIN' по умолчанию. */
function _v102SiteOfSess_(s) {
  if (!s) return '*';
  var b = _v102EmpSites_()[String(s.user_id || '')]; if (b) return b;
  var boss = false; try { boss = _mcRbNormRole_(s.role) === 'Директор' || _mcRbHasExact_(s, 'org_edit'); } catch (e) {}
  return boss ? '*' : 'SITE-MAIN';
}
/** Может ли сотрудник действовать за площадку (списывать, отправлять, принимать). */
function _v102SiteGuard_(s, siteId) {
  if (!s || !siteId || !_v102MultiSite_()) return true;
  var my = _v102SiteOfSess_(s); return my === '*' || my === String(siteId);
}
/** Площадка для списания текущего вызова (null — без ограничения). */
function _v102CurSite_() {
  var s = _V102_SESS_; if (!s || !_v102MultiSite_()) return null;
  var my = _v102SiteOfSess_(s); return my === '*' ? null : my;
}
function _v102SiteName_(id) { if (id === '*') return 'все площадки'; var x = _v97Sites_().filter(function (s) { return s.id === id; })[0]; return x ? x.name : id; }

/* ---------------- закрепление сотрудников за площадками ---------------- */
/** {employeeId, siteId ('*' — все площадки, '' — снять), reason}. */
function v102EmpSiteSave(json, token) {
  var op = null; try { op = _beginOp_(token, 'org_edit', 'V102_EMP_SITE', 'Площадки', null, null); } catch (e) { return _failFrom_(e); }
  try {
    var d = _mcBlJson_(json) || {}, emp = String(d.employeeId || ''), site = String(d.siteId || ''), why = _v97S_(d.reason);
    if (op.session.dev) return _v97Fail_(op, 'FORBIDDEN', 'Технический доступ сотрудников не закрепляет');
    var E = _mcRbEmpState_()[emp]; if (!E || E.hidden) return _v97Fail_(op, 'NOT_FOUND', 'Сотрудник не найден');
    if (site && site !== '*' && !_v97Sites_().some(function (x) { return x.id === site && x.active; })) return _v97Fail_(op, 'VALIDATION', 'Площадка не найдена или закрыта');
    if (why.length < 3) return _v97Fail_(op, 'VALIDATION', 'Укажите причину (перевод, совмещение и т. п.)');
    return _withLock_(function () {
      var cur = _v92Rows_(MC_V102_EMPSITE_).filter(function (r) { return String(r.EmployeeID) === emp; })[0], before = cur ? String(cur.SiteID) : '';
      var row = cur || { EmployeeID: emp }; row['Сотрудник'] = E.name; row.SiteID = site; row['Назначил'] = _author_(op).фио; row['Назначено'] = new Date(); row['Причина'] = why;
      _v93Write_(MC_V102_EMPSITE_, MC_V102_EMPSITE_HEAD_, row);
      _audit_(op, 'V102_EMP_SITE', MC_V102_EMPSITE_, emp, { площадка: before ? _v102SiteName_(before) : 'не закреплён' }, { площадка: site ? _v102SiteName_(site) : 'не закреплён', причина: why });
      _endOp_(op); return _ok_({ employeeId: emp, name: E.name, siteId: site, site: site ? _v102SiteName_(site) : '' }, op.id);
    });
  } catch (e) { if (op) _endOp_(op, 'FAILED'); return _failFrom_(e, op && op.id); }
}

/* ---------------- перемещения: в пути, расхождение, отказ, возврат ---------------- */
function _v102TrLoad_(op, id, side) {
  var T = _v97Tr_(id); if (!T) return { err: _v97Fail_(op, 'NOT_FOUND', 'Перемещение не найдено') };
  var wh = String(T[side === 'from' ? 'Со склада' : 'На склад']), W = _v97Whs_(), w = W.filter(function (x) { return x.id === wh; })[0] || { id: wh, name: wh };
  if (!_v97SiteOk_(op, wh)) return { err: _v97Fail_(op, 'FORBIDDEN', (side === 'from' ? 'Это делает площадка отправителя' : 'Это делает площадка получателя') + ' (склад «' + w.name + '») — вы закреплены за другой площадкой') };
  return { T: T, TL: JSON.parse(String(T['Позиции (JSON)'] || '[]')), wh: w, W: W };
}
function _v102TrSave_(op, T, TL, type, payload) {
  var was = String(T['Статус']); T['Позиции (JSON)'] = JSON.stringify(TL); T['Статус'] = _v97TrStatus_(TL, was);
  T['Расхождения (JSON)'] = JSON.stringify(TL.filter(function (x) { return _v97Left_(x) > 0.0005 || _v97RetPending_(x) > 0.0005; }).map(function (x) {
    return { batchId: x.batchId, product: x.product, left: _v97Left_(x), unit: x.unit, gap: x.gap || null, refused: x.refused || 0, returnPending: _v97RetPending_(x) }; }));
  if (!MC_V97_TR_OPEN_.test(T['Статус']) && !T['Закрыто']) { T['Закрыл'] = _author_(op).фио; T['Закрыто'] = new Date(); }
  _v93Write_(MC_V97_TR_, MC_V97_TR_HEAD_, T);
  _audit_(op, type, MC_V97_TR_, T.TransferID, { статус: MC_V97_TR_RU_[was] || was }, Object.assign({ статус: MC_V97_TR_RU_[T['Статус']] }, payload || {}));
}
function _v102TrNotify_(T, kind, title, text) {
  ['Директор'].forEach(function (role) { try { _notify_('TRANSFER_' + kind, 'warning', title, text, role, 'TR_' + kind + '_' + T.TransferID + '_' + role + '_' + Date.now(), null); } catch (e) {} });
}

/** Передано перевозчику: «отправлено» → «в пути». {id, carrier, confirm}. */
function v102TransferPickup(json, token) {
  var op = null; try { op = _beginOp_(token, 'stock', 'V102_TRANSFER_PICKUP', 'Склад', null, null); } catch (e) { return _failFrom_(e); }
  try {
    var d = _mcBlJson_(json) || {};
    if (op.session.dev) return _v97Fail_(op, 'FORBIDDEN', 'Технический доступ склад не двигает');
    if (d.confirm !== true) return _v97Fail_(op, 'VALIDATION', 'Подтвердите передачу перевозчику галочкой');
    return _withLock_(function () {
      var x = _v102TrLoad_(op, d.id, 'from'); if (x.err) return x.err;
      if (String(x.T['Статус']) !== 'SENT') return _v97Fail_(op, 'VALIDATION', 'Перемещение ' + x.T.TransferID + ': ' + (MC_V97_TR_RU_[x.T['Статус']] || x.T['Статус']) + ' — передать перевозчику можно только отправленное');
      x.T['Статус'] = 'IN_TRANSIT'; x.T['Передано в доставку'] = new Date(); x.T['Перевозчик'] = _v97S_(d.carrier).slice(0, 120) || _author_(op).фио;
      _v102TrSave_(op, x.T, x.TL, 'V102_TRANSFER_PICKUP', { перевозчик: x.T['Перевозчик'] });
      _endOp_(op); return _ok_({ id: x.T.TransferID, status: x.T['Статус'], statusRu: MC_V97_TR_RU_[x.T['Статус']] }, op.id);
    });
  } catch (e) { if (op) _endOp_(op, 'FAILED'); return _failFrom_(e, op && op.id); }
}

/** Расхождение при приёмке: {id, lines: [{batchId, qty, reason}], confirm}. Не списывает — фиксирует; дальше «найдено» (принять) или закрыть с недостачей. */
function v102TransferGap(json, token) {
  var op = null; try { op = _beginOp_(token, 'stock', 'V102_TRANSFER_GAP', 'Склад', null, null); } catch (e) { return _failFrom_(e); }
  try {
    var d = _mcBlJson_(json) || {}, lines = d.lines || [];
    if (op.session.dev) return _v97Fail_(op, 'FORBIDDEN', 'Технический доступ склад не двигает');
    if (d.confirm !== true) return _v97Fail_(op, 'VALIDATION', 'Подтвердите расхождение галочкой');
    if (!lines.length) return _v97Fail_(op, 'VALIDATION', 'Укажите, чего не хватает');
    return _withLock_(function () {
      var x = _v102TrLoad_(op, d.id, 'to'); if (x.err) return x.err;
      if (!MC_V97_TR_OPEN_.test(String(x.T['Статус']))) return _v97Fail_(op, 'VALIDATION', 'Перемещение ' + x.T.TransferID + ': ' + (MC_V97_TR_RU_[x.T['Статус']] || x.T['Статус']));
      var who = _author_(op).фио, out = [];
      for (var k = 0; k < lines.length; k++) {
        var ln = lines[k], tl = x.TL.filter(function (l) { return l.batchId === String(ln.batchId || ''); })[0], q = _v97R3_(String(ln.qty).replace(',', '.')), why = _v97S_(ln.reason || d.reason);
        if (!tl) return _v97Fail_(op, 'VALIDATION', 'Партии ' + ln.batchId + ' нет в перемещении');
        if (!(q > 0) || q > _v97Left_(tl) + 0.0005) return _v97Fail_(op, 'VALIDATION', tl.product + ': расхождение больше нуля и не больше ' + _v97Left_(tl) + ' ' + tl.unit);
        if (why.length < 5) return _v97Fail_(op, 'VALIDATION', tl.product + ': опишите расхождение (не короче 5 символов)');
        tl.gap = { qty: q, reason: why, by: who, at: new Date().toISOString() }; out.push(tl.product + ' ' + q + ' ' + tl.unit + ': ' + why);
      }
      _v102TrSave_(op, x.T, x.TL, 'V102_TRANSFER_GAP', { расхождение: out });
      _v102TrNotify_(x.T, 'GAP', 'Расхождение по перемещению ' + x.T.TransferID, 'Склад «' + x.wh.name + '»: ' + out.join('; ') + '. Найдите и примите или закройте с недостачей.');
      _endOp_(op); return _ok_({ id: x.T.TransferID, status: x.T['Статус'], statusRu: MC_V97_TR_RU_[x.T['Статус']], gaps: out }, op.id);
    });
  } catch (e) { if (op) _endOp_(op, 'FAILED'); return _failFrom_(e, op && op.id); }
}

/** Отказ получателя: {id, lines: [{batchId, qty}], reason, confirm}. Отказанное — отдельная партия «в пути» обратно отправителю. */
function v102TransferRefuse(json, token) {
  var op = null; try { op = _beginOp_(token, 'stock', 'V102_TRANSFER_REFUSE', 'Склад', null, null); } catch (e) { return _failFrom_(e); }
  try {
    var d = _mcBlJson_(json) || {}, lines = d.lines || [], why = _v97S_(d.reason);
    if (op.session.dev) return _v97Fail_(op, 'FORBIDDEN', 'Технический доступ склад не двигает');
    if (d.confirm !== true) return _v97Fail_(op, 'VALIDATION', 'Подтвердите отказ галочкой');
    if (why.length < 5) return _v97Fail_(op, 'VALIDATION', 'Укажите причину отказа (температура, повреждение, не тот товар…)');
    if (!lines.length) return _v97Fail_(op, 'VALIDATION', 'Укажите, от чего отказываетесь');
    return _withLock_(function () {
      var x = _v102TrLoad_(op, d.id, 'to'); if (x.err) return x.err;
      if (!MC_V97_TR_OPEN_.test(String(x.T['Статус']))) return _v97Fail_(op, 'VALIDATION', 'Перемещение ' + x.T.TransferID + ': ' + (MC_V97_TR_RU_[x.T['Статус']] || x.T['Статус']));
      var plan = [];
      for (var k = 0; k < lines.length; k++) {
        var ln = lines[k], tl = x.TL.filter(function (l) { return l.batchId === String(ln.batchId || ''); })[0], q = _v97R3_(String(ln.qty).replace(',', '.'));
        if (!tl) return _v97Fail_(op, 'VALIDATION', 'Партии ' + ln.batchId + ' нет в перемещении');
        if (!(q > 0) || q > _v97Left_(tl) + 0.0005) return _v97Fail_(op, 'VALIDATION', tl.product + ': отказ больше нуля и не больше ' + _v97Left_(tl) + ' ' + tl.unit);
        var b = _bcFind_(tl.batchId); if (!b || String(b.v[10]) !== 'transit') return _v97Fail_(op, 'BATCH_STATE', 'Партия ' + tl.batchId + ' не в пути');
        plan.push({ tl: tl, q: q, b: b });
      }
      var who = _author_(op).фио, out = [];
      plan.forEach(function (p) {
        var rem = Number(p.b.v[9]) || 0, target = p.q < rem - 0.0005 ? _mcBlSplitCore_(op, p.b, p.q, 'отказ получателя по перемещению ' + x.T.TransferID) : p.b;
        _bcSetStatus_(target, 'transit');
        _mcBlEvent_(op, target.v[0], 'MOVE', { qty: p.q, unit: target.v[2], from: 'в пути → ' + x.wh.name, to: 'в пути → обратно отправителю', reason: 'отказ получателя по перемещению ' + x.T.TransferID + ': ' + why, doc: x.T.TransferID,
          before: { status: 'transit' }, after: { status: 'transit', return: true } });
        p.tl.refused = _v97R3_((p.tl.refused || 0) + p.q); p.tl.refuseReason = why; (p.tl.ret = p.tl.ret || []).push({ batchId: String(target.v[0]), qty: p.q, by: who, at: new Date().toISOString() });
        if (p.tl.gap && p.tl.gap.qty > _v97Left_(p.tl)) { p.tl.gap.qty = _v97Left_(p.tl); if (!(p.tl.gap.qty > 0.0005)) delete p.tl.gap; }
        out.push(p.tl.product + ' ' + p.q + ' ' + p.tl.unit + ' (' + target.v[0] + ')');
      });
      _v102TrSave_(op, x.T, x.TL, 'V102_TRANSFER_REFUSE', { отказ: out, причина: why });
      _v102TrNotify_(x.T, 'REFUSE', 'Отказ по перемещению ' + x.T.TransferID, 'Склад «' + x.wh.name + '» отказался: ' + out.join('; ') + '. Причина: ' + why + '. Отправитель принимает возврат.');
      _endOp_(op); return _ok_({ id: x.T.TransferID, status: x.T['Статус'], statusRu: MC_V97_TR_RU_[x.T['Статус']], refused: out }, op.id);
    });
  } catch (e) { if (op) _endOp_(op, 'FAILED'); return _failFrom_(e, op && op.id); }
}

/** Принять возврат на склад отправителя: {id, lines: [{batchId (строки перемещения), locationId?}], confirm}. Место по умолчанию — откуда отправили. */
function v102TransferReturn(json, token) {
  var op = null; try { op = _beginOp_(token, 'stock', 'V102_TRANSFER_RETURN', 'Склад', null, null); } catch (e) { return _failFrom_(e); }
  try {
    var d = _mcBlJson_(json) || {}, lines = d.lines || [];
    if (op.session.dev) return _v97Fail_(op, 'FORBIDDEN', 'Технический доступ склад не двигает');
    if (d.confirm !== true) return _v97Fail_(op, 'VALIDATION', 'Подтвердите приёмку возврата галочкой');
    return _withLock_(function () {
      var x = _v102TrLoad_(op, d.id, 'from'); if (x.err) return x.err;
      var L = _v97LocWh_(), plan = [];
      if (!lines.length) lines = x.TL.filter(function (l) { return _v97RetPending_(l) > 0.0005; }).map(function (l) { return { batchId: l.batchId }; });
      if (!lines.length) return _v97Fail_(op, 'VALIDATION', 'Возвращать нечего');
      for (var k = 0; k < lines.length; k++) {
        var ln = lines[k], tl = x.TL.filter(function (l) { return l.batchId === String(ln.batchId || ''); })[0];
        if (!tl || !(_v97RetPending_(tl) > 0.0005)) return _v97Fail_(op, 'VALIDATION', 'По партии ' + ln.batchId + ' нет отказа к возврату');
        var loc = _mcBlLoc_(ln.locationId || tl.fromLocation);
        if (!loc || !loc.active || (L[loc.id] || 'WH-MAIN') !== x.wh.id) return _v97Fail_(op, 'VALIDATION', tl.product + ': выберите место хранения склада «' + x.wh.name + '»');
        (tl.ret || []).filter(function (r) { return !r.done; }).forEach(function (r) {
          var b = _bcFind_(r.batchId); if (!b || String(b.v[10]) !== 'transit') return;
          var pass = _mcBlPass_(r.batchId), st2 = pass ? String(pass.v[MC_RCV_C_['Тип хранения']] || '') : '';
          plan.push({ tl: tl, r: r, b: b, loc: loc, bad: st2 && !_mcBlTypeFits_(st2, loc.type) ? (MC_BL_TYPE_RU_[st2] || st2) : '' });
        });
      }
      var bad = plan.filter(function (p) { return p.bad; })[0];
      if (bad) return _v97Fail_(op, 'STORAGE_CONFLICT', bad.tl.product + ' хранится: ' + bad.bad + ', а «' + bad.loc.name + '» — ' + (MC_BL_TYPE_RU_[bad.loc.type] || bad.loc.type));
      var who = _author_(op).фио, out = [];
      plan.forEach(function (p) {
        _mcBlSetLocation_(p.b, p.loc.id); _bcSetStatus_(p.b, 'active');
        _mcBlEvent_(op, p.b.v[0], 'MOVE', { qty: p.r.qty, unit: p.b.v[2], from: 'в пути (возврат)', to: p.loc.id, reason: 'возврат по перемещению ' + x.T.TransferID + ' на склад «' + x.wh.name + '» после отказа получателя', doc: x.T.TransferID,
          before: { status: 'transit' }, after: { location: p.loc.id, status: 'active' } });
        try { _mcCreateTraceLink_('BATCH', String(p.b.v[0]), 'MOVE', 'LOCATION', p.loc.id, { actor: who, source: x.T.TransferID, weight: p.r.qty, unit: p.b.v[2] }); } catch (e) {}
        p.r.done = true; p.r.returnedBy = who; p.r.returnedAt = new Date().toISOString(); p.tl.returned = _v97R3_((p.tl.returned || 0) + p.r.qty);
        out.push(p.tl.product + ' ' + p.r.qty + ' ' + p.tl.unit + ' → ' + p.loc.name);
      });
      if (!out.length) return _v97Fail_(op, 'BATCH_STATE', 'Партии возврата не найдены «в пути»');
      _v102TrSave_(op, x.T, x.TL, 'V102_TRANSFER_RETURN', { возвращено: out });
      _endOp_(op); return _ok_({ id: x.T.TransferID, status: x.T['Статус'], statusRu: MC_V97_TR_RU_[x.T['Статус']], returned: out }, op.id);
    });
  } catch (e) { if (op) _endOp_(op, 'FAILED'); return _failFrom_(e, op && op.id); }
}

/* ---------------- чужая площадка не списывает ---------------- */
(function (g) {
  // продажа без площадки — площадка сотрудника; с чужой площадкой — отказ
  var oS = g.mcSaleAdd;
  if (typeof oS === 'function') g.mcSaleAdd = function (json, token) {
    var d = null; try { d = _mcBlJson_(json) || {}; } catch (e) {}
    if (d) {
      var s = null; try { s = _getSession_(token); } catch (e) {}
      if (s && _v102MultiSite_()) {
        if (d.site && !_v102SiteGuard_(s, String(d.site))) return _fail_('FORBIDDEN', 'Продажа на площадке «' + _v102SiteName_(String(d.site)) + '» — вы закреплены за площадкой «' + _v102SiteName_(_v102SiteOfSess_(s)) + '»');
        var my = _v102SiteOfSess_(s); if (!d.site && my !== '*') { d.site = my; json = JSON.stringify(d); }
      }
    }
    return oS.apply(this, [json, token]);
  };
  // списание партии по номеру — только своей площадки
  var oW = g.wasteBatch;
  if (typeof oW === 'function') g.wasteBatch = function (batchId, qty, unit, reason, photoDataUrl, comment, token) {
    try {
      var s = _getSession_(token), b = s ? _bcFind_(String(batchId || '')) : null;
      if (b && _v102MultiSite_()) { var wh = _v97WhOfRow_(b.v), site = _v97SiteOfWh_(wh);
        if (wh !== 'TRANSIT' && site && !_v102SiteGuard_(s, site)) return _fail_('FORBIDDEN', 'Партия ' + batchId + ' на складе другой площадки («' + _v102SiteName_(site) + '») — списывает её площадка'); }
    } catch (e) {}
    return oW.apply(this, arguments);
  };
  // экран площадок: закрепление сотрудников, моя площадка, что можно по каждому перемещению
  var oD = g.v97Data;
  if (typeof oD === 'function') g.v97Data = function (token) {
    var res = oD.apply(this, arguments), o; try { o = JSON.parse(res); } catch (e) { return res; }
    if (!o || !(o.ok || o.success) || !o.data) return res;
    try {
      var s = _getSession_(token), multi = _v102MultiSite_(), my = _v102SiteOfSess_(s), B = _v102EmpSites_(), E = _mcRbEmpState_(), W = _v97Whs_();
      o.data.mySite = { id: my, name: _v102SiteName_(my), multi: multi };
      if (o.data.can && o.data.can.org) o.data.staff = Object.keys(E).filter(function (k) { return !E[k].hidden && E[k].active; }).map(function (k) {
        var b = B[k] || ''; return { id: k, name: E[k].name, role: E[k].role, siteId: b, site: b ? _v102SiteName_(b) : 'не закреплён — ' + (_mcRbNormRole_(E[k].role) === 'Директор' ? 'все площадки' : 'основная площадка') }; });
      (o.data.transfers || []).forEach(function (t) { t.canFrom = _v102SiteGuard_(s, _v97SiteOfWh_(t.from, W)); t.canTo = _v102SiteGuard_(s, _v97SiteOfWh_(t.to, W)); });
    } catch (e) {}
    return JSON.stringify(o);
  };
})(this);

MC_GATE_EXT_.v102EmpSiteSave = { need: 'org_edit', mut: true };
MC_GATE_EXT_.v102TransferPickup = { need: 'stock', mut: true };
MC_GATE_EXT_.v102TransferGap = { need: 'stock', mut: true };
MC_GATE_EXT_.v102TransferRefuse = { need: 'stock', mut: true };
MC_GATE_EXT_.v102TransferReturn = { need: 'stock', mut: true };
