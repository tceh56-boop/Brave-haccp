// Собственность Слепцова Дениса Владимировича. Разработчик кода — Слепцов Денис Владимирович.
// Пилот, неделя 2: изоляция предприятий (раздел 10.2 плана). Два предприятия, одинаковые ПИН-коды; вход по коду предприятия;
// данные, кэш и настройки не пересекаются; подмена предприятия в запросе не работает; отключение и подписка; служебные функции
// реестра — только владельцу; расписание обходит предприятия. Запуск: node monchef/tools/pilot_tenancy.test.js
const assert = require('assert');
const { boot } = require('./gasemu');
let pass = 0, fail = 0;
function t(name, fn) { try { fn(); pass++; console.log('  ✓ ' + name); } catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join('\n      ') : e)); } }
const J = s => (typeof s === 'string' ? JSON.parse(s) : s);
const E = boot({ now: '2026-11-30T08:00:00Z', strictBooks: true }), C = E.ctx;
E.props[C.MC_MED_GATE_PROP_] = 'off';
const ADM = E.addBook('ADM-1', 'MonChef Admin'), A = E.addBook('SS-ALFA', 'Кафе Альфа'), B = E.addBook('SS-BETA', 'Бистро Бета');
const seedStaff = (book, rows) => { const s = book.insertSheet('Сотрудники'); s.appendRow(['Фамилия', 'Имя', 'Отчество', 'Должность', 'Роль', 'ДР', 'Телефон', 'Адрес', 'ПИН-код', '', '', '', 'Активен']);
  rows.forEach(r => s.appendRow([r[0], r[1], '', r[2], r[2], '', '', '', r[3], '', '', '', true])); };
seedStaff(A, [['Альфова', 'Анна', 'Директор', '1111'], ['Поваров', 'Пётр', 'Шеф-повар', '2222']]);
seedStaff(B, [['Бетова', 'Белла', 'Директор', '1111'], ['Кухнев', 'Карл', 'Шеф-повар', '2222']]);
const drop = () => { try { C._mcRcDrop_(); } catch (e) {} C._BOOK_CACHE_ = null; C._MC_SHEET_ID_ = null; C._MC_TENANTS_ = null; C._MC_ADM_BOOK_ = null; C._mcTenantSet_(null); };
const ok = r => { r = J(r); assert.ok(r && (r.success === true || r.ok === true || Array.isArray(r)), JSON.stringify(r).slice(0, 300)); return r.data !== undefined ? r.data : r; };
const bad = (r, re) => { r = J(r); const s = JSON.stringify(r); assert.ok(r && (r.success === false || r.ok === false || r.error) && re.test(s), 'ожидался отказ ' + re + ': ' + s.slice(0, 300)); };
const login = (pin, code) => { drop(); return J(C.loginWithPin(pin, 'dev-' + pin + '-' + code, code)); };
let tick = 0; const step = () => E.setNow(new Date(Date.UTC(2026, 10, 30, 8, ++tick)).toISOString());

console.log('Пилот · изоляция предприятий');
t('режим одной установки не изменился, пока не задан MC_ADMIN_SHEET_ID', () => {
  assert.strictEqual(C._mcMulti_(), false); assert.strictEqual(J(C.mcTenantMode()).multi, false);
});
let TA, TB;
t('реестр: листы, два предприятия, коды входа; таблица не регистрируется дважды', () => {
  E.props.MC_ADMIN_SHEET_ID = 'ADM-1'; C._MC_ADMIN_ID_ = null; drop();
  C.mcAdminSetup();
  TA = C.mcAdminAddTenant({ name: 'Кафе Альфа', code: 'ALFA01', sheetId: 'SS-ALFA' }); TB = C.mcAdminAddTenant({ name: 'Бистро Бета', code: 'BETA02', sheetId: 'SS-BETA' });
  assert.deepStrictEqual([TA.tenantId, TB.tenantId], ['T001', 'T002']);
  assert.throws(() => C.mcAdminAddTenant({ name: 'Копия', sheetId: 'SS-ALFA' }), /уже зарегистрирована/);
  assert.ok(J(C.mcTenantMode()).multi);
});
let a1, b1;
t('вход: без кода и с чужим кодом — общий ответ; одинаковый ПИН в двух предприятиях — разные сотрудники', () => {
  assert.ok(/Неверный код предприятия или ПИН/.test(login('1111', '').error));
  assert.ok(/Неверный код предприятия или ПИН/.test(login('1111', 'NOPE99').error));
  a1 = login('1111', 'alfa01'); b1 = login('1111', 'BETA02');
  assert.ok(a1.token && b1.token, JSON.stringify([a1, b1]).slice(0, 300));
  assert.strictEqual(a1.employee.fullName, 'Альфова Анна'); assert.strictEqual(b1.employee.fullName, 'Бетова Белла');
  assert.strictEqual(a1.tenant.name, 'Кафе Альфа'); assert.ok(!JSON.stringify(a1).includes('SS-ALFA'), 'ID таблицы наружу не отдаётся');
});
t('данные: сотрудники и склад — только своего предприятия, вызовы чередуются', () => {
  drop(); C._mcTenantSet_(C._mcTenants_()[0]); C._withLock_(() => C._incomeWithBatches_([{ name: 'Мука', qty: 5000, unit: 'г', price: 0.05 }], 'Поставщик А', '', null));
  drop(); C._mcTenantSet_(C._mcTenants_()[1]); C._withLock_(() => C._incomeWithBatches_([{ name: 'Рис', qty: 3000, unit: 'г', price: 0.1 }], 'Поставщик Б', '', null));
  [A, B].forEach(bk => { const sh = bk.getSheetByName('Склад_Партии'), n = sh.getLastRow(); for (let i = 2; i <= n; i++) sh.getRange(i, 11).setValue('active'); });
  for (let k = 0; k < 3; k++) {
    drop(); const ea = J(C.getEmployees(a1.token)); drop(); const eb = J(C.getEmployees(b1.token));
    const na = JSON.stringify(ea), nb = JSON.stringify(eb);
    assert.ok(/Альфова/.test(na) && !/Бетова|Кухнев/.test(na), na.slice(0, 200)); assert.ok(/Бетова/.test(nb) && !/Альфова|Поваров/.test(nb), nb.slice(0, 200));
    drop(); const sa = JSON.stringify(J(C.getStockBatches(true, a1.token))); drop(); const sb = JSON.stringify(J(C.getStockBatches(true, b1.token)));
    assert.ok(/Мука/.test(sa) && !/Рис/.test(sa), sa.slice(0, 200)); assert.ok(/Рис/.test(sb) && !/Мука/.test(sb), sb.slice(0, 200));
  }
  assert.ok(!A.getSheetByName('Склад_Партии').getDataRange().getValues().some(r => r[1] === 'Рис')); assert.ok(!B.getSheetByName('Склад_Партии').getDataRange().getValues().some(r => r[1] === 'Мука'));
});
t('кэш общий на проект, но ключи — по предприятиям: кэш сотрудников A не отдаётся B', () => {
  drop(); C._mcTenantSet_(C._mcTenants_()[0]); const ea = C._mcRbEmpState_();
  C._MC_RB_EMP_ = null; C._mcTenantSet_(C._mcTenants_()[1]); const eb = C._mcRbEmpState_();
  assert.ok(Object.values(ea).some(x => /Альфова/.test(x.name)) && !Object.values(eb).some(x => /Альфова/.test(x.name)), JSON.stringify(eb));
});
t('настройки (свойства скрипта) — по предприятиям; системные ключи общие', () => {
  drop(); C._mcTenantSet_(C._mcTenants_()[0]); C._mcProps_().setProperty('ORG_NAME', 'Альфа ООО');
  drop(); C._mcTenantSet_(C._mcTenants_()[1]); assert.strictEqual(C._mcProps_().getProperty('ORG_NAME'), null);
  assert.strictEqual(C._mcProps_().getProperty('MC_ADMIN_SHEET_ID'), 'ADM-1', 'системный ключ общий');
  assert.strictEqual(E.props['T.T001.ORG_NAME'], 'Альфа ООО');
  C._mcProps_().deleteAllProperties(); assert.strictEqual(E.props['T.T001.ORG_NAME'], 'Альфа ООО', 'удаление настроек B не трогает A'); assert.strictEqual(E.props.MC_ADMIN_SHEET_ID, 'ADM-1');
});
t('без предприятия таблица не открывается: запасной таблицы нет', () => {
  drop(); assert.throws(() => C._book_(), /предприятие не определено/);
  drop(); bad(C.getEmployees('ПОДДЕЛЬНЫЙ-КЛЮЧ'), /AUTH_REQUIRED|сесси/i);
});
t('подмена предприятия в запросе не работает: предприятие берётся только из сессии', () => {
  drop(); const r = JSON.stringify(J(C.getStockBatches(true, a1.token)));   // ключ A
  drop(); const r2 = J(C.mcTenantInfo(a1.token)); assert.strictEqual(r2.data.tenant.id, 'T001'); assert.ok(!JSON.stringify(r2).includes('SS-'), 'ID таблиц не отдаются');
  drop(); const r3 = J(C.v97Data(JSON.stringify({ tenantId: 'T002' }) /* мусорный аргумент */)); assert.ok(r3.success === false, 'без ключа — отказ');
  assert.ok(/Мука/.test(r) && !/Рис/.test(r));
});
t('ID папки Диска от клиента: без папки предприятия — отказ; запасной папки из кода нет', () => {
  drop(); bad(C.v36ImportDriveFolder('', a1.token, 10), /Укажите ID папки/);
  drop(); bad(C.v36ImportDriveFolder('1j0_1g9T78Hns_lBLxvQKdvwadJtVeD7d', a1.token, 10), /не принадлежит вашему предприятию/);
});
t('служебные функции реестра — не со страниц и не техническим входом', () => {
  drop(); bad(C.mcAdminSetTenantStatus('T002', 'SUSPENDED', 'взлом', a1.token), /только техническому|system|FORBIDDEN|недоступна/);
  drop(); assert.strictEqual(C._mcTenants_()[1].status, 'ACTIVE');
});
t('отключение предприятия: его сессии сразу недействительны, вход закрыт; другое работает; данные целы', () => {
  drop(); C.mcAdminSetTenantStatus('T002', 'SUSPENDED', 'не оплачено');
  drop(); bad(C.getEmployees(b1.token), /AUTH_REQUIRED/); assert.ok(/приостановлено/.test(login('1111', 'BETA02').error));
  drop(); assert.ok(/Альфова/.test(JSON.stringify(J(C.getEmployees(a1.token)))));
  assert.ok(B.getSheetByName('Склад_Партии').getDataRange().getValues().some(r => r[1] === 'Рис'), 'данные не удалены');
  drop(); C.mcAdminSetTenantStatus('T002', 'ACTIVE', 'оплачено'); assert.ok(login('1111', 'BETA02').token);
});
t('подписка закончилась — вход закрыт с понятной причиной', () => {
  const sh = ADM.getSheetByName('Tenants'), h = sh.getDataRange().getValues()[0]; sh.getRange(3, h.indexOf('Подписка до') + 1).setValue(new Date('2026-11-01'));
  assert.ok(/подписка закончилась/.test(login('2222', 'BETA02').error));
  sh.getRange(3, h.indexOf('Подписка до') + 1).setValue('');
});
t('блокировка сотрудника владельцем; реестр пользователей и журнал входов ведутся', () => {
  drop(); C.mcAdminSetUserStatus('T001', 'EMP002', 'BLOCKED', 'уволен');
  assert.ok(/заблокирована/.test(login('2222', 'ALFA01').error)); assert.ok(login('2222', 'BETA02').token, 'тот же номер сотрудника в другом предприятии не затронут');
  const U = ADM.getSheetByName('Users').getDataRange().getValues(); assert.ok(U.some(r => r[0] === 'T001:EMP001' && r[1] === 'T001') && U.some(r => r[0] === 'T002:EMP001'));
  const O = ADM.getSheetByName('Ops').getDataRange().getValues().map(r => r[3] + '|' + r[4]); assert.ok(O.includes('LOGIN|УСПЕХ') && O.includes('LOGIN|НЕТ ПРЕДПРИЯТИЯ') && O.includes('LOGIN|ЗАБЛОКИРОВАН') && O.some(x => /TENANT_STATUS/.test(x)));
});
t('расписание обходит действующие предприятия; каждое пишет в свою таблицу', () => {
  drop(); step(); const r = C.monChefHourlyTick(); assert.ok(r && r.tenants === 2 && r.of === 2, JSON.stringify(r).slice(0, 300));
  drop(); C.mcAdminSetTenantStatus('T002', 'SUSPENDED', 'тест'); drop(); step(); const r2 = C.monChefHourlyTick(); assert.strictEqual(r2.tenants, 1); C.mcAdminSetTenantStatus('T002', 'ACTIVE', '');
  assert.strictEqual(C._mcTenantId_(), '', 'после обхода предприятие сброшено');
});

console.log('\nИтого: ' + pass + ' пройдено, ' + fail + ' не пройдено');
process.exit(fail ? 1 : 0);
