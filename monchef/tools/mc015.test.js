// Собственность Слепцова Дениса Владимировича. Разработчик кода — Слепцов Денис Владимирович.
// MC-015: межплощадочные перемещения партий — создано → отправлено → в пути → частичная приёмка (отдельные движения) → расхождение →
// отказ и возврат отправителю → закрытие с недостачей; партия в пути недоступна; чужая площадка не списывает.
// Запуск: node monchef/tools/mc015.test.js
const assert = require('assert');
const { boot } = require('./gasemu');
let pass = 0, fail = 0;
function t(name, fn) { try { fn(); pass++; console.log('  ✓ ' + name); } catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join('\n      ') : e)); } }
const J = s => (typeof s === 'string' ? JSON.parse(s) : s);
const E = boot({ now: '2026-11-25T08:00:00Z' }), C = E.ctx, ss = E.ss;
E.props[C.MC_MED_GATE_PROP_] = 'off';
const emp = ss.insertSheet('Сотрудники');
emp.appendRow(['Фамилия', 'Имя', 'Отчество', 'Должность', 'Роль', 'ДР', 'Телефон', 'Адрес', 'ПИН-код', '', '', '', 'Активен']);
[['Директорова', 'Анна', 'Директор', '1111'], ['Шефов', 'Марк', 'Шеф-повар', '7777'], ['Сушефов', 'Олег', 'Су-шеф', '8888']]
  .forEach(r => emp.appendRow([r[0], r[1], '', r[2], r[2], '', '', '', r[3], '', '', '', true]));
C._withLock_(() => C._incomeWithBatches_([{ name: 'Мука', qty: 5000, unit: 'г', price: 0.05, expiry: '2027-03-01' }, { name: 'Сахар', qty: 2000, unit: 'г', price: 0.08, expiry: '2027-05-01' }], 'Поставщик', '', null));
(() => { const sh = ss.getSheetByName('Склад_Партии'), n = sh.getLastRow(); for (let i = 2; i <= n; i++) sh.getRange(i, 11).setValue('active'); })();
const login = pin => J(C.loginWithPin(pin, 'dev-' + pin)).token;
const DIR = login('1111'), CHEF = login('7777'), SOUS = login('8888');
const drop = () => { C._mcRcDrop_(); C._BOOK_CACHE_ = null; try { C._mcRbDrop_(); } catch (e) {} };
let tick = 0; const step = () => E.setNow(new Date(Date.UTC(2026, 10, 25, 8, ++tick)).toISOString());
const ok = r => { r = J(r); assert.ok(r && (r.success === true || r.ok === true), JSON.stringify(r).slice(0, 300)); return r.data !== undefined ? r.data : r; };
const bad = (r, re) => { r = J(r); assert.ok(r && r.success === false && re.test(JSON.stringify(r)), 'ожидался отказ ' + re + ': ' + JSON.stringify(r).slice(0, 300)); };
const call = (fn, tk, d) => { step(); drop(); return C[fn](JSON.stringify(d), tk); };
const rows = name => { drop(); return ss.getSheetByName('Склад_Партии').getDataRange().getValues().slice(1).filter(r => r[1] === name); };
const row = id => { drop(); return ss.getSheetByName('Склад_Партии').getDataRange().getValues().slice(1).find(r => String(r[0]) === String(id)); };
const tr = id => { drop(); return ok(C.v97Data(DIR)).transfers.find(x => x.id === id); };

// места хранения: L-A (основной склад), L-B (склад площадки B)
const loc = C._mcV22Locations_(); loc.appendRow(['L-A', 'Стеллаж А', '', '', '', '', 'ACTIVE']); loc.appendRow(['L-B', 'Стеллаж Б', '', '', '', '', 'ACTIVE']);
const flour0 = String(rows('Мука')[0][0]), sugar0 = String(rows('Сахар')[0][0]);
C._withLock_(() => { [flour0, sugar0].forEach(id => C._mcBlSetLocation_(C._bcFind_(id), 'L-A')); });

console.log('MC-015 · межплощадочные перемещения партий');
let SB, WB, TID;
t('площадка B, её склад и место; сотрудники закреплены за площадками', () => {
  SB = ok(call('v97SaveSite', DIR, { name: 'Кафе на Набережной', address: 'Набережная, 1', status: 'ACTIVE', confirm: true })).id;
  WB = ok(call('v97SaveWarehouse', DIR, { name: 'Склад Набережной', siteId: SB, status: 'ACTIVE', confirm: true })).id;
  ok(call('v97AssignLocation', DIR, { locationId: 'L-B', warehouseId: WB, confirm: true }));
  ok(call('v102EmpSiteSave', DIR, { employeeId: 'EMP002', siteId: 'SITE-MAIN', reason: 'шеф основной кухни' }));
  ok(call('v102EmpSiteSave', DIR, { employeeId: 'EMP003', siteId: SB, reason: 'су-шеф Набережной' }));
  bad(call('v102EmpSiteSave', CHEF, { employeeId: 'EMP003', siteId: 'SITE-MAIN', reason: 'сам себе' }), /FORBIDDEN|прав/);
  const d = ok(C.v97Data(DIR)); assert.ok(d.staff.some(s => s.id === 'EMP003' && s.siteId === SB), JSON.stringify(d.staff));
});
t('«создано»: партии проверены, склад не двигается; отправка созданного — тот же номер, партия «в пути»', () => {
  bad(call('v97TransferSend', SOUS, { draft: true, from: 'WH-MAIN', to: WB, lines: [{ batchId: flour0, qty: 3000 }], confirm: true }), /другой площадкой/);
  const dr = ok(call('v97TransferSend', CHEF, { draft: true, from: 'WH-MAIN', to: WB, lines: [{ batchId: flour0, qty: 3000 }], comment: 'на выходные', confirm: true }));
  TID = dr.id; assert.strictEqual(dr.status, 'CREATED'); assert.strictEqual(row(flour0)[9], 5000); assert.strictEqual(row(flour0)[10], 'active');
  assert.strictEqual(tr(TID).statusRu, 'создано (не отправлено)');
  const s = ok(call('v97TransferSend', CHEF, { fromDraft: TID, confirm: true })); assert.strictEqual(s.id, TID);
  assert.strictEqual(row(flour0)[9], 2000, 'на складе отправителя осталось 2000');
  const child = s.lines[0].batchId; assert.notStrictEqual(child, flour0); assert.strictEqual(row(child)[10], 'transit'); assert.strictEqual(row(child)[9], 3000);
  assert.strictEqual(tr(TID).status, 'SENT');
});
t('«в пути»: передаёт перевозчику площадка отправителя; партия в пути не списывается и не перемещается', () => {
  bad(call('v102TransferPickup', SOUS, { id: TID, carrier: 'Курьер', confirm: true }), /площадка отправителя/);
  const p = ok(call('v102TransferPickup', CHEF, { id: TID, carrier: 'Курьер Петров', confirm: true })); assert.strictEqual(p.status, 'IN_TRANSIT');
  assert.strictEqual(tr(TID).carrier, 'Курьер Петров');
  step(); drop(); const r = C.stockWriteOff('Мука', 2500, 'г', 'проверка', CHEF); assert.ok(/STOCK_SHORTAGE/.test(String(r)), 'в пути не считается доступным: ' + r);
  const ch = tr(TID).lines[0].batchId; assert.strictEqual(row(ch)[9], 3000);
  bad(call('v97TransferSend', CHEF, { from: 'WH-MAIN', to: WB, lines: [{ batchId: ch, qty: 100 }], confirm: true }), /в пути|допущенную/);
});
let CH;
t('частичная приёмка — отдельная партия и отдельное движение; принимает только площадка получателя', () => {
  CH = tr(TID).lines[0].batchId;
  bad(call('v97TransferReceive', CHEF, { id: TID, lines: [{ batchId: CH, qty: 1000, locationId: 'L-B' }], confirm: true }), /другой площадкой/);
  const r = ok(call('v97TransferReceive', SOUS, { id: TID, lines: [{ batchId: CH, qty: 1000, locationId: 'L-B' }], confirm: true }));
  assert.strictEqual(r.status, 'PARTIAL'); assert.strictEqual(r.statusRu, 'принято частично');
  const t1 = tr(TID), got = t1.lines[0].got[0]; assert.strictEqual(got.qty, 1000); assert.notStrictEqual(got.batchId, CH);
  assert.strictEqual(row(got.batchId)[10], 'active'); assert.strictEqual(String(row(got.batchId)[14]), 'L-B'); assert.strictEqual(row(CH)[9], 2000); assert.strictEqual(row(CH)[10], 'transit');
  drop(); const ev = ss.getSheetByName(C.MC_BL_EV_).getDataRange().getValues().filter(e => String(e[2]) === got.batchId).map(e => String(e[3]));
  assert.ok(ev.indexOf('BATCH_CREATED') >= 0 && ev.indexOf('MOVE') >= 0, 'у принятой части своя история: создана + перемещение ' + ev);
});
t('расхождение: фиксируется с причиной, ничего не списывает, директор получает уведомление', () => {
  bad(call('v102TransferGap', SOUS, { id: TID, lines: [{ batchId: CH, qty: 500, reason: 'нет' }], confirm: true }), /опишите/);
  const g = ok(call('v102TransferGap', SOUS, { id: TID, lines: [{ batchId: CH, qty: 500, reason: 'не хватает одного мешка' }], confirm: true }));
  assert.strictEqual(g.status, 'DISCREPANCY'); assert.strictEqual(row(CH)[9], 2000, 'остаток не списан');
  assert.strictEqual(tr(TID).statusRu, 'расхождение');
  drop(); assert.ok(ss.getSheets().some(sh => sh.getDataRange().getValues().some(r => r.some(x => /Расхождение по перемещению/.test(String(x))) && r.some(x => String(x) === 'Директор'))), 'уведомление директору');
});
let RET;
t('отказ получателя: отдельная партия «в пути» обратно; закрыть нельзя, пока возврат не принят; возврат — площадка отправителя', () => {
  const r = ok(call('v102TransferRefuse', SOUS, { id: TID, lines: [{ batchId: CH, qty: 1000 }], reason: 'повреждена упаковка, мука влажная', confirm: true }));
  const l = tr(TID).lines[0]; RET = l.ret[0].batchId; assert.notStrictEqual(RET, CH); assert.strictEqual(row(RET)[10], 'transit'); assert.strictEqual(row(RET)[9], 1000); assert.strictEqual(l.left, 1000); assert.strictEqual(l.retPending, 1000);
  assert.strictEqual(r.status, 'DISCREPANCY', 'расхождение ещё открыто');
  bad(call('v97TransferClose', SOUS, { id: TID, reason: 'недостача мешка', confirm: true }), /возврат/);
  bad(call('v102TransferReturn', SOUS, { id: TID, confirm: true }), /площадка отправителя/);
  const b = ok(call('v102TransferReturn', CHEF, { id: TID, confirm: true }));
  assert.strictEqual(row(RET)[10], 'active'); assert.strictEqual(String(row(RET)[14]), 'L-A', 'возвращено туда, откуда отправили'); assert.ok(/Стеллаж А/.test(b.returned[0]));
});
t('найдено и принято 500; остаток расхождения закрыт с недостачей — списан с причиной; итог «закрыто с недостачей»', () => {
  ok(call('v97TransferReceive', SOUS, { id: TID, lines: [{ batchId: CH, qty: 500, locationId: 'L-B' }], confirm: true }));
  const c = ok(call('v97TransferClose', SOUS, { id: TID, reason: 'мешок не найден, акт с перевозчиком', confirm: true }));
  assert.strictEqual(c.status, 'CLOSED'); assert.strictEqual(c.lost[0].qty, 500);
  const l = tr(TID).lines[0]; assert.strictEqual(l.received, 1500); assert.strictEqual(l.lost, 500); assert.strictEqual(l.refused, 1000); assert.strictEqual(l.returned, 1000); assert.strictEqual(l.left, 0);
  assert.strictEqual(tr(TID).statusRu, 'закрыто с недостачей');
  // баланс: 5000 = 2000 (осталось) + 1000 (возврат) + 1500 (принято на B) + 500 (недостача)
  const tot = rows('Мука').filter(r => r[10] === 'active').reduce((a, r) => a + (Number(r[9]) || 0), 0); assert.strictEqual(tot, 4500);
});
t('полный отказ: итог «отказ получателя: возвращено отправителю»; отмена созданного не двигает склад', () => {
  const s = ok(call('v97TransferSend', CHEF, { from: 'WH-MAIN', to: WB, lines: [{ batchId: sugar0, qty: 2000 }], confirm: true }));
  ok(call('v102TransferRefuse', SOUS, { id: s.id, lines: [{ batchId: sugar0, qty: 2000 }], reason: 'не заказывали сахар', confirm: true }));
  assert.ok(/^отказ получателя/.test(tr(s.id).statusRu)); assert.ok(tr(s.id).open);
  ok(call('v102TransferReturn', CHEF, { id: s.id, confirm: true }));
  assert.strictEqual(tr(s.id).status, 'RETURNED'); assert.ok(!tr(s.id).open); assert.strictEqual(row(sugar0)[10], 'active'); assert.strictEqual(row(sugar0)[9], 2000);
  const d = ok(call('v97TransferSend', CHEF, { draft: true, from: 'WH-MAIN', to: WB, lines: [{ batchId: sugar0, qty: 100 }], confirm: true }));
  ok(call('v97TransferCancel', CHEF, { id: d.id, reason: 'передумали везти', confirm: true })); assert.strictEqual(row(sugar0)[9], 2000); assert.strictEqual(tr(d.id).status, 'CANCELLED');
});
t('чужая площадка не списывает: списание по FEFO и партия по номеру — только своя площадка', () => {
  // су-шеф Набережной: сахара на его площадке нет
  step(); drop(); const r = C.stockWriteOff('Сахар', 100, 'г', 'проба', SOUS); assert.ok(/STOCK_SHORTAGE/.test(String(r)), String(r)); assert.strictEqual(row(sugar0)[9], 2000);
  step(); drop(); bad(C.wasteBatch(sugar0, 100, 'г', 'порча', '', 'проба', SOUS), /другой площадки/);
  // шеф основной площадки: мука на Набережной (1500) не берётся — списывается только своя
  step(); drop(); assert.strictEqual(String(C.stockWriteOff('Мука', 3000, 'г', 'выпечка', CHEF)), 'ok');
  const onB = rows('Мука').filter(r => String(r[14]) === 'L-B' && r[10] === 'active').reduce((a, r) => a + Number(r[9]), 0); assert.strictEqual(onB, 1500);
  step(); drop(); assert.strictEqual(String(C.stockWriteOff('Мука', 200, 'г', 'выпечка', SOUS)), 'ok');
  const onB2 = rows('Мука').filter(r => String(r[14]) === 'L-B' && r[10] === 'active').reduce((a, r) => a + Number(r[9]), 0); assert.strictEqual(onB2, 1300);
  // директор (не закреплён) — все площадки
  const d = ok(C.v97Data(DIR)); assert.strictEqual(d.mySite.id, '*');
});
t('«Моя смена»: получателю — принять, отправителю — принять возврат', () => {
  const s = ok(call('v97TransferSend', CHEF, { from: 'WH-MAIN', to: WB, lines: [{ batchId: sugar0, qty: 500 }], confirm: true }));
  drop(); const src = C.MC_V87_SOURCES_[C.MC_V87_SOURCES_.length - 1] ? C.MC_V87_SOURCES_ : null; assert.ok(src);
  const items = tk => { drop(); const s0 = C._getSession_(tk); let out = []; C.MC_V87_SOURCES_.forEach(f => { try { out = out.concat(f({ s: s0 }) || []); } catch (e) {} }); return out.filter(x => /^V97\|/.test(x.key)); };
  assert.ok(items(SOUS).some(x => x.key === 'V97|in|' + s.id)); assert.ok(!items(CHEF).some(x => x.key === 'V97|in|' + s.id));
  ok(call('v102TransferRefuse', SOUS, { id: s.id, lines: [{ batchId: tr(s.id).lines[0].batchId, qty: 500 }], reason: 'нет места на складе', confirm: true }));
  assert.ok(items(CHEF).some(x => x.key === 'V97|ret|' + s.id)); assert.ok(!items(SOUS).some(x => x.key === 'V97|ret|' + s.id));
});

console.log('\nИтого: ' + pass + ' пройдено, ' + fail + ' не пройдено');
process.exit(fail ? 1 : 0);
