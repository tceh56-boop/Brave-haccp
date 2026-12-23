/**
 * MON CHEF — пилот: предприятия (tenant), реестр «MonChef Admin», вход по коду предприятия.
 *
 * Собственность Слепцова Дениса Владимировича.
 * Разработчик кода — Слепцов Денис Владимирович.
 *
 * Включается свойством скрипта MC_ADMIN_SHEET_ID (ID таблицы «MonChef Admin»). Без него система работает как одна установка.
 *
 * Реестр (только владелец; клиенту доступ к таблице не даётся):
 *   Tenants — предприятие: код входа, таблица данных, папки, статус, тариф, подписка, часовой пояс, версия схемы;
 *   Users   — сотрудники предприятий: статус в реестре (блокировка владельцем), последний вход;
 *   Ops     — журнал входов, отказов, смены статусов, попыток чужого предприятия.
 * Поток: «код предприятия + ПИН» → предприятие по коду → проверка статуса и подписки → ПИН в таблице этого предприятия →
 *   сессия хранит TenantID → каждый вызов открывает только таблицу предприятия из сессии (Code.gs: _mcSheetIdInfo_).
 * TenantID с клиента не принимается: в запросах его нет, сервер берёт его из сессии.
 * Служебные функции реестра (mcAdmin…) выполняются только владельцем из редактора Apps Script — не со страниц и не техническим входом.
 */
var MC_ADM_ = {
  TENANTS: 'Tenants', USERS: 'Users', OPS: 'Ops',
  HEAD: {
    Tenants: ['TenantID', 'Название', 'Код входа', 'SpreadsheetID', 'RootFolderID', 'DocumentsFolderID', 'BackupFolderID', 'Статус', 'Тариф', 'Начало', 'Подписка до',
      'Часовой пояс', 'Создано', 'Версия схемы', 'Примечание'],
    Users: ['UserID', 'TenantID', 'EmployeeID', 'Сотрудник', 'Роль', 'Статус', 'Добавлен', 'Последний вход', 'Заблокирован', 'Примечание'],
    Ops: ['Время', 'TenantID', 'UserID', 'Событие', 'Результат', 'Подробности']
  }
};
var MC_TENANT_STATUS_RU_ = { ACTIVE: 'действует', SUSPENDED: 'приостановлено', ARCHIVED: 'в архиве' };
var _MC_ADM_BOOK_ = null, _MC_TENANTS_ = null;

function _mcAdmBook_() { if (!_MC_ADM_BOOK_) _MC_ADM_BOOK_ = SpreadsheetApp.openById(_mcAdminId_()); return _MC_ADM_BOOK_; }
function _mcAdmSheet_(name) {
  var b = _mcAdmBook_(), sh = b.getSheetByName(name), head = MC_ADM_.HEAD[name];
  if (!sh) { sh = b.insertSheet(name); sh.getRange(1, 1, 1, head.length).setValues([head]); try { sh.setFrozenRows(1); } catch (e) {} }
  return sh;
}
function _mcAdmRows_(name) {
  var sh = _mcAdmSheet_(name); if (sh.getLastRow() < 2) return [];
  var v = sh.getDataRange().getValues(), h = v[0].map(String);
  return v.slice(1).map(function (r, i) { var o = { _row: i + 2 }; h.forEach(function (k, j) { o[k] = r[j]; }); return o; }).filter(function (o) { return String(o[h[0]] || '') !== ''; });
}
function _mcAdmWrite_(name, o) {
  var sh = _mcAdmSheet_(name), head = MC_ADM_.HEAD[name], vals = head.map(function (k) { return o[k] === undefined || o[k] === null ? '' : o[k]; });
  if (o._row) sh.getRange(o._row, 1, 1, head.length).setValues([vals]); else sh.appendRow(vals);
}
/** Журнал реестра: входы, отказы, статусы. Пишется вне блокировок предприятия. */
function _mcAdmLog_(tenantId, userId, event, result, details) {
  try { _mcAdmSheet_(MC_ADM_.OPS).appendRow([new Date(), String(tenantId || ''), String(userId || ''), String(event), String(result || ''), typeof details === 'string' ? details : JSON.stringify(details || {})]); } catch (e) {}
}
function _mcTenants_() {
  if (!_MC_TENANTS_) _MC_TENANTS_ = _mcAdmRows_(MC_ADM_.TENANTS).map(function (r) {
    return { id: String(r.TenantID), name: String(r['Название'] || ''), code: String(r['Код входа'] || '').trim().toUpperCase(), sheetId: String(r.SpreadsheetID || ''),
      rootFolderId: String(r.RootFolderID || ''), docsFolderId: String(r.DocumentsFolderID || ''), backupFolderId: String(r.BackupFolderID || ''),
      status: String(r['Статус'] || 'ACTIVE').toUpperCase(), plan: String(r['Тариф'] || ''), until: r['Подписка до'], tz: String(r['Часовой пояс'] || ''), schema: String(r['Версия схемы'] || ''), _row: r._row };
  });
  return _MC_TENANTS_;
}
/** Можно ли работать: статус «действует» и подписка не закончилась. */
function _mcTenantState_(t) {
  if (!t) return { ok: false, why: 'предприятие не найдено' };
  if (t.status !== 'ACTIVE') return { ok: false, why: 'доступ предприятия ' + (MC_TENANT_STATUS_RU_[t.status] || t.status) };
  if (t.until) { var d = t.until instanceof Date ? t.until : new Date(String(t.until)); if (!isNaN(d.getTime()) && d.getTime() + 86400000 < Date.now()) return { ok: false, why: 'подписка закончилась ' + Utilities.formatDate(d, 'Etc/GMT-5', 'dd.MM.yyyy') }; }
  if (!t.sheetId) return { ok: false, why: 'у предприятия не задана таблица данных' };
  return { ok: true };
}
/** Войти в предприятие (из сессии). Отключённое предприятие — false: сессии нет, запросы отклоняются. */
function _mcTenantEnter_(id) {
  if (_MC_TENANT_ && String(_MC_TENANT_.id) === String(id)) return true;
  var t = _mcTenants_().filter(function (x) { return x.id === String(id); })[0];
  if (!_mcTenantState_(t).ok) return false;
  _mcTenantSet_(t);
  return true;
}
function _mcTenantByCode_(code) { var c = String(code || '').trim().toUpperCase(); return c ? _mcTenants_().filter(function (x) { return x.code === c; })[0] || null : null; }
/** Публичные сведения о предприятии для страницы (без ID таблиц и папок). */
function _mcTenantPublic_(t) { return t ? { id: t.id, name: t.name, code: t.code, status: t.status, plan: t.plan } : null; }

/* ---------------- вход: код предприятия + ПИН ---------------- */
(function (g) {
  var o = g.loginWithPin; if (typeof o !== 'function') return;
  g.loginWithPin = function (pin, deviceId, tenantCode) {
    if (!_mcMulti_()) return o.apply(this, [pin, deviceId]);
    var t = _mcTenantByCode_(tenantCode), st = _mcTenantState_(t);
    if (!t) { _mcAdmLog_('', '', 'LOGIN', 'НЕТ ПРЕДПРИЯТИЯ', { code: String(tenantCode || '').slice(0, 20), device: String(deviceId || '').slice(0, 40) }); return JSON.stringify({ error: 'Неверный код предприятия или ПИН-код' }); }
    if (!st.ok) { _mcAdmLog_(t.id, '', 'LOGIN', 'ОТКАЗ', st.why); return JSON.stringify({ error: 'Вход невозможен: ' + st.why + '. Обратитесь к владельцу MonChef.' }); }
    _mcTenantSet_(t);
    var res = o.apply(this, [pin, deviceId]), r = null; try { r = JSON.parse(res); } catch (e) { return res; }
    if (!r || r.error || !r.token) { _mcAdmLog_(t.id, '', 'LOGIN', 'ОШИБКА', (r && r.error) || ''); return res; }
    var emp = r.employee || {}, uid = t.id + ':' + String(emp.id || 'TECH');
    try {
      var u = _mcAdmRows_(MC_ADM_.USERS).filter(function (x) { return String(x.UserID) === uid; })[0];
      if (u && String(u['Статус']).toUpperCase() === 'BLOCKED') {
        try { destroySession(r.token); } catch (e) {}
        _mcAdmLog_(t.id, uid, 'LOGIN', 'ЗАБЛОКИРОВАН', '');
        return JSON.stringify({ error: 'Учётная запись заблокирована владельцем MonChef' });
      }
      var row = u || { UserID: uid, TenantID: t.id, EmployeeID: String(emp.id || 'TECH'), 'Статус': 'ACTIVE', 'Добавлен': new Date() };
      row['Сотрудник'] = String(emp.fullName || (r.tech ? 'Технический доступ' : '')); row['Роль'] = String(emp.role || (r.tech ? 'Технический доступ' : '')); row['Последний вход'] = new Date();
      _mcAdmWrite_(MC_ADM_.USERS, row);
    } catch (e) {}
    _mcAdmLog_(t.id, uid, 'LOGIN', 'УСПЕХ', { device: String(deviceId || '').slice(0, 40) });
    r.tenant = { name: t.name, code: t.code };
    return JSON.stringify(r);
  };
})(this);

/* ---------------- расписание: обход предприятий ---------------- */
var MC_TICK_BUDGET_MS_ = 270000;   // 4,5 мин на один тик (предел Apps Script — 6 мин); не успели — следующий тик продолжит с этого предприятия
function _mcTenantsTick_(orig, self, args, label) {
  var T = _mcTenants_().filter(function (t) { return _mcTenantState_(t).ok; }); if (!T.length) return null;
  var P = PropertiesService.getScriptProperties(), rr = parseInt(P.getProperty('MC_TICK_RR') || '0', 10) || 0, start = Date.now(), done = 0, out = {};
  for (var k = 0; k < T.length; k++) {
    if (Date.now() - start > MC_TICK_BUDGET_MS_) break;
    var t = T[(rr + k) % T.length];
    try { _mcTenantSet_(t); out[t.id] = orig.apply(self, args); } catch (e) { out[t.id] = 'ошибка: ' + e; _mcAdmLog_(t.id, '', label, 'ОШИБКА', String(e).slice(0, 300)); }
    done++;
  }
  _mcTenantSet_(null);
  P.setProperty('MC_TICK_RR', String((rr + done) % T.length));
  return { tenants: done, of: T.length, results: out };
}
(function (g) {
  ['monChefFrequentTick', 'monChefHourlyTick'].forEach(function (fn) {
    var o = g[fn]; if (typeof o !== 'function') return;
    g[fn] = function () { if (!_mcMulti_()) return o.apply(this, arguments); return _mcTenantsTick_(o, this, [].slice.call(arguments), fn); };
  });
})(this);

/* ---------------- служебные функции владельца (только редактор Apps Script) ---------------- */
function _mcAdminOnly_() {
  var gs = null; try { gs = typeof mcGateSession_ === 'function' ? mcGateSession_() : null; } catch (e) {}
  if (gs) throw new Error('FORBIDDEN: функция реестра выполняется только владельцем из редактора Apps Script');
  if (typeof _mcGateOwnerContext_ === 'function' && !_mcGateOwnerContext_()) throw new Error('FORBIDDEN: только владелец MonChef');
}
/** Создать листы реестра в таблице MC_ADMIN_SHEET_ID. */
function mcAdminSetup() {
  _mcAdminOnly_(); if (!_mcMulti_()) throw new Error('Сначала задайте свойство скрипта MC_ADMIN_SHEET_ID');
  [MC_ADM_.TENANTS, MC_ADM_.USERS, MC_ADM_.OPS].forEach(_mcAdmSheet_);
  return 'Реестр готов: ' + _mcAdmBook_().getName();
}
/** Зарегистрировать предприятие с готовой таблицей данных: {name, code?, sheetId, rootFolderId?, docsFolderId?, backupFolderId?, plan?, until?, tz?}. */
function mcAdminAddTenant(o) {
  _mcAdminOnly_(); o = typeof o === 'string' ? JSON.parse(o) : (o || {});
  if (!o.name || !o.sheetId) throw new Error('Нужны название и ID таблицы данных');
  var T = _mcTenants_(), code = String(o.code || '').trim().toUpperCase() || _mcTenantNewCode_();
  if (T.some(function (x) { return x.code === code; })) throw new Error('Код входа ' + code + ' уже занят');
  if (T.some(function (x) { return x.sheetId === String(o.sheetId); })) throw new Error('Эта таблица уже зарегистрирована за другим предприятием');
  var id = 'T' + ('00' + (T.reduce(function (m, x) { var n = parseInt(String(x.id).replace(/\D/g, ''), 10) || 0; return Math.max(m, n); }, 0) + 1)).slice(-3);
  _mcAdmWrite_(MC_ADM_.TENANTS, { TenantID: id, 'Название': o.name, 'Код входа': code, SpreadsheetID: o.sheetId, RootFolderID: o.rootFolderId || '', DocumentsFolderID: o.docsFolderId || '',
    BackupFolderID: o.backupFolderId || '', 'Статус': 'ACTIVE', 'Тариф': o.plan || 'Pilot', 'Начало': new Date(), 'Подписка до': o.until || '', 'Часовой пояс': o.tz || 'Asia/Yekaterinburg',
    'Создано': new Date(), 'Версия схемы': o.schema || '1', 'Примечание': o.note || '' });
  _MC_TENANTS_ = null; _mcAdmLog_(id, 'owner', 'TENANT_ADD', 'УСПЕХ', { name: o.name, code: code });
  return { tenantId: id, code: code };
}
function _mcTenantNewCode_() { var a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = ''; for (var i = 0; i < 6; i++) s += a.charAt(Math.floor(Math.random() * a.length)); return s; }
/** Статус предприятия: ACTIVE | SUSPENDED | ARCHIVED. Данные не удаляются; при SUSPENDED сессии перестают действовать сразу. */
function mcAdminSetTenantStatus(tenantId, status, note) {
  _mcAdminOnly_(); status = String(status || '').toUpperCase();
  if (!MC_TENANT_STATUS_RU_[status]) throw new Error('Статус: ACTIVE, SUSPENDED или ARCHIVED');
  var r = _mcAdmRows_(MC_ADM_.TENANTS).filter(function (x) { return String(x.TenantID) === String(tenantId); })[0]; if (!r) throw new Error('Предприятие не найдено');
  var was = String(r['Статус']); r['Статус'] = status; r['Примечание'] = String(note || r['Примечание'] || ''); _mcAdmWrite_(MC_ADM_.TENANTS, r);
  _MC_TENANTS_ = null; if (_MC_TENANT_ && String(_MC_TENANT_.id) === String(tenantId)) _mcTenantSet_(null);
  _mcAdmLog_(tenantId, 'owner', 'TENANT_STATUS', was + ' → ' + status, String(note || ''));
  return { tenantId: tenantId, status: status };
}
/** Блокировка сотрудника владельцем (поверх прав предприятия): {tenantId, employeeId, status: ACTIVE|BLOCKED, note}. */
function mcAdminSetUserStatus(tenantId, employeeId, status, note) {
  _mcAdminOnly_(); status = String(status || '').toUpperCase(); if (['ACTIVE', 'BLOCKED'].indexOf(status) < 0) throw new Error('Статус: ACTIVE или BLOCKED');
  var uid = String(tenantId) + ':' + String(employeeId), r = _mcAdmRows_(MC_ADM_.USERS).filter(function (x) { return String(x.UserID) === uid; })[0] ||
    { UserID: uid, TenantID: String(tenantId), EmployeeID: String(employeeId), 'Добавлен': new Date() };
  r['Статус'] = status; r['Заблокирован'] = status === 'BLOCKED' ? new Date() : ''; r['Примечание'] = String(note || ''); _mcAdmWrite_(MC_ADM_.USERS, r);
  _mcAdmLog_(tenantId, uid, 'USER_STATUS', status, String(note || ''));
  return { userId: uid, status: status };
}
/** Сведения о текущем предприятии для страницы (без ID таблиц и папок). */
function mcTenantInfo(token) {
  try { _requireAuth_(token); return _ok_({ multi: _mcMulti_(), tenant: _mcTenantPublic_(_MC_TENANT_) }); } catch (e) { return _failFrom_(e); }
}
MC_GATE_EXT_.mcTenantInfo = { need: '*' };
/** Страница входа: нужен ли код предприятия (без сведений о предприятиях). */
function mcTenantMode() { return JSON.stringify({ multi: _mcMulti_() }); }
MC_GATE_EXT_.mcTenantMode = { pub: true };

/* ---------------- Диск: ID папки или файла от клиента ---------------- */
/** Пилот: проект работает от имени владельца и видит Диски всех предприятий. ID с клиента принимается, только если файл или папка
 *  лежит внутри корневой папки предприятия (RootFolderID). Одна установка — без проверки, как раньше. */
function _mcTenantOwnsDrive_(id) {
  if (!_mcMulti_()) return true;
  var root = _MC_TENANT_ ? String(_MC_TENANT_.rootFolderId || '') : ''; if (!root || !id) return false;
  if (String(id) === root) return true;
  try {
    var it = null; try { it = DriveApp.getFolderById(String(id)).getParents(); } catch (e) { it = DriveApp.getFileById(String(id)).getParents(); }
    var seen = 0, stack = [];
    while (it && it.hasNext()) stack.push(it.next());
    while (stack.length && seen < 50) { var f = stack.pop(); seen++; if (String(f.getId()) === root) return true; var p = f.getParents(); while (p.hasNext()) stack.push(p.next()); }
  } catch (e) {}
  return false;
}
