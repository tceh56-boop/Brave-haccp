// Собственность Слепцова Дениса Владимировича. Разработчик кода — Слепцов Денис Владимирович.
// MC-026: полнота санитарных журналов — неприменимые с основанием; пропуск не выглядит выполненным и становится задачей;
// исправление сохраняет исходное значение и автора (в печатной форме тоже); автозаполнение не перезаписывает внесённое;
// отклонение без задачи получает задачу. Запуск: node monchef/tools/mc026.test.js
const assert = require('assert');
const { boot } = require('./gasemu');
let pass = 0, fail = 0;
function t(name, fn) { try { fn(); pass++; console.log('  ✓ ' + name); } catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join('\n      ') : e)); } }
const J = s => (typeof s === 'string' ? JSON.parse(s) : s);
const E = boot({ now: '2026-11-25T08:00:00Z' }), C = E.ctx, ss = E.ss;
E.props[C.MC_MED_GATE_PROP_] = 'off';
const emp = ss.insertSheet('Сотрудники');
emp.appendRow(['Фамилия', 'Имя', 'Отчество', 'Должность', 'Роль', 'ДР', 'Телефон', 'Адрес', 'ПИН-код', '', '', '', 'Активен']);
[['Директорова', 'Анна', 'Директор', '1111'], ['Шефов', 'Марк', 'Шеф-повар', '7777'], ['Хасапов', 'Ким', 'Ответственный за ХАССП', '5555'], ['Аудиторова', 'Лея', 'Ответственный за ХАССП', '5566']]
  .forEach(r => emp.appendRow([r[0], r[1], '', r[2], r[2], '', '', '', r[3], '', '', '', true]));
const login = pin => J(C.loginWithPin(pin, 'dev-' + pin)).token;
const DIR = login('1111'), CHEF = login('7777'), H1 = login('5555'), H2 = login('5566');
const drop = () => { C._mcRcDrop_(); C._BOOK_CACHE_ = null; };
const ok = r => { r = J(r); assert.ok(r && (r.success === true || r.ok === true), JSON.stringify(r).slice(0, 300)); return r.data !== undefined ? r.data : r; };
const bad = (r, re) => { r = J(r); assert.ok(r && r.success === false && re.test(JSON.stringify(r)), 'ожидался отказ ' + re + ': ' + JSON.stringify(r).slice(0, 300)); };
const tasks = type => { drop(); const sh = ss.getSheetByName('Задачи_V44') || ss.getSheets().find(s => /Задач/.test(s.getName()) && s.getDataRange().getValues()[0].indexOf('SourceType') >= 0);
  if (!sh) return []; const v = sh.getDataRange().getValues(), h = v[0]; return v.slice(1).map(r => { const o = {}; h.forEach((k, i) => o[k] = r[i]); return o; }).filter(o => o.SourceType === type); };

// J01: два замера 24.11, один из них исправят
let ROW;
C._withLock_(() => {
  ROW = C._v81Append_('J01', { 'Дата': '24.11.2026', 'Время (утро/вечер)': 'утро', 'Наименование оборудования': 'Холодильник №1', 'Установленный режим': '+2…+6', 'Фактическая t°': 9, 'Подпись ответственного': 'Шефов Марк' }, CHEF, 'тест');
  C._v81Append_('J01', { 'Дата': '24.11.2026', 'Время (утро/вечер)': 'вечер', 'Наименование оборудования': 'Холодильник №1', 'Установленный режим': '+2…+6', 'Фактическая t°': 4, 'Подпись ответственного': 'Шефов Марк' }, CHEF, 'тест');
});
// по графику 24.11 в 14:00 — проверка холодильника №2 без ответа
drop(); C._pendSheet_().appendRow(['JP-T1', 'TR-1', 'J01', 'Холодильник №2', 'Температура в норме?', '2026-11-24', '14:00', '15:00', 'ожидает', '', '', '', '', '', 0, '']);

console.log('MC-026 · полнота санитарных журналов');
t('исправление: исходная строка не меняется; в печатной форме — было/стало, кто исправил и кто утвердил, причина', () => {
  drop(); const c = J(C.createJournalCorrection('J01', ROW, JSON.stringify({ 'Фактическая t°': 5 }), 'описка: на термометре 5, записано 9', CHEF)); assert.ok(c.success, JSON.stringify(c));
  drop(); bad(C.decideJournalCorrection(c.data.correctionId, 'APPROVED', '', CHEF), /прав|FORBIDDEN/);
  drop(); assert.ok(J(C.decideJournalCorrection(c.data.correctionId, 'APPROVED', 'сверено с термометром', H1)).success);
  drop(); assert.strictEqual(ss.getSheetByName('Ж_Температуры_Холодильники').getRange(ROW, 6).getValue(), 9, 'исходное значение в журнале сохранено');
  const f = ok(C.mcJournalForm(JSON.stringify({ id: 'J01', from: '2026-11-01', to: '2026-11-25' }), H1));
  assert.ok(f.rows.some(r => r.cells.some(x => String(x.v) === '5')), 'действует исправленное значение');
  const note = f.notes.join('\n'); assert.ok(/было «9» → стало «5»/.test(note) && /исправил Шефов Марк/.test(note) && /утвердил Хасапов Ким/.test(note) && /описка/.test(note), note);
  assert.strictEqual(f.corrections.length, 1); assert.strictEqual(f.counts.corrected, 1);
});
t('пропуск по графику: в форме «НЕ ВЫПОЛНЕНО», а не пустая строка; раз в час — задача ответственному за ХАССП', () => {
  const f = ok(C.mcJournalForm(JSON.stringify({ id: 'J01', from: '2026-11-01', to: '2026-11-25' }), H1));
  const nd = f.rows.filter(r => r.nd); assert.ok(nd.length === 1 && nd[0].cells.some(x => /НЕ ВЫПОЛНЕНО/.test(x.v)) && nd[0].cells.some(x => x.v === 'Холодильник №2'), JSON.stringify(nd));
  assert.strictEqual(f.counts.nd, 1);
  drop(); const n = C._v102JournalTasksTick_(); assert.ok(n.missed >= 1, JSON.stringify(n));
  const tk = tasks('JOURNAL_MISSED'); assert.ok(tk.length === 1 && /24\.11\.2026/.test(tk[0].Title) && /Холодильник №2/.test(tk[0].Description), JSON.stringify(tk));
  drop(); C._v102JournalTasksTick_(); assert.strictEqual(tasks('JOURNAL_MISSED').length, 1, 'повторный проход дублей не создаёт');
});
t('«не применяется»: без основания из списка — отказ; журнал с записями — только с подтверждением «процесс прекращён»', () => {
  drop(); bad(C.mcJournalNotApplicable(JSON.stringify({ id: 'J38', on: true, reason: 'не нужен' }), H1), /основание/);
  drop(); bad(C.mcJournalNotApplicable(JSON.stringify({ id: 'J38', on: true, basis: 'нет оборудования', reason: 'нет' }), H1), /не короче 10/);
  drop(); ok(C.mcJournalNotApplicable(JSON.stringify({ id: 'J38', on: true, basis: 'нет оборудования', reason: 'фритюрницы нет, во фритюре не жарим' }), H1));
  drop(); const na = C._mcJournalNA_(); assert.ok(/^Основание: нет оборудования\. фритюрницы нет/.test(na.J38.reason), na.J38.reason);
  drop(); bad(C.mcJournalNotApplicable(JSON.stringify({ id: 'J42', on: true, basis: 'процесса нет на предприятии', reason: 'температуру не меряем вообще' }), H1), /записи за последние 60 дней|обязател/);
  drop(); bad(C.mcJournalNotApplicable(JSON.stringify({ id: 'J38', on: true, basis: 'нет оборудования', reason: 'фритюрницы нет, во фритюре не жарим' }), CHEF), /прав|FORBIDDEN/);
});
t('сводка применимости: основание, кто отметил, пересмотр; пропуски и противоречия видны', () => {
  drop(); const a = ok(C.v102JournalApplicability(H1));
  const j38 = a.journals.find(x => x.id === 'J38'); assert.ok(!j38.applicable && /нет оборудования/.test(j38.basis) && /Хасапов/.test(j38.markedBy) && j38.review, JSON.stringify(j38));
  const j01 = a.journals.find(x => x.id === 'J01'); assert.ok(j01.applicable && j01.rows30 === 2 && j01.missed30 === 1 && j01.flags.some(f => /пропущено проверок/.test(f)), JSON.stringify(j01));
});
t('автозаполнение не перезаписывает внесённое: новое значение уходит запросом на исправление с исходным', () => {
  let r18; C._withLock_(() => { r18 = C._v81Append_('J18', { 'Дата': '25.11.2026', 'Принятые меры': 'вызван мастер' }, CHEF, 'ремонт · EQ-1'); });
  drop(); C._withLock_(() => C._v81Patch_('J18', 'Принятые меры', 'EQ-1', { 'Принятые меры': 'заменён компрессор' }));
  drop(); const j = C._mcJById_('J18'), sh = ss.getSheetByName(j.sheetName); assert.strictEqual(sh.getRange(r18, j.columns.indexOf('Принятые меры') + 1).getValue(), 'вызван мастер');
  drop(); const cr = J(C.getJournalCorrections('J18', H1)).data; assert.ok(cr.length === 1 && cr[0].status === 'OPEN' && /заменён компрессор/.test(cr[0].correctedData) && /вызван мастер/.test(cr[0].originalData), JSON.stringify(cr));
});
t('отклонение без задачи (из другого модуля) получает задачу; закрытое — нет', () => {
  drop(); C._devSheet_().appendRow(['DEV-X1', '', 'J01', 'Холодильник №3', 't° 12 °C при норме +2…+6', 12, true, 'открыто', '', '', 'датчик', new Date(), '', 'OP-1']);
  C._devSheet_().appendRow(['DEV-X2', '', 'J01', 'Холодильник №4', 'закрыто ранее', 8, false, 'закрыто', '', '', 'датчик', new Date(), new Date(), 'OP-2']);
  drop(); C._v102JournalTasksTick_();
  const tk = tasks('DEVIATION'); assert.ok(tk.length === 1 && tk[0].SourceID === 'DEV-X1' && tk[0].Priority === 'CRITICAL', JSON.stringify(tk));
  drop(); assert.ok(String(C._devSheet_().getDataRange().getValues().find(r => r[0] === 'DEV-X1')[8]), 'номер задачи записан в отклонение');
});

console.log('\nИтого: ' + pass + ' пройдено, ' + fail + ' не пройдено');
process.exit(fail ? 1 : 0);
