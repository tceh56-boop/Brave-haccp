/**
 * MON CHEF V102 — полнота санитарных журналов и доказательств (MC-026).
 *
 * Собственность Слепцова Дениса Владимировича.
 * Разработчик кода — Слепцов Денис Владимирович.
 *
 *  1. Исправление в печатной форме: рядом с действующим значением — исходное, кто запросил, кто утвердил, когда и почему
 *     (раньше форма показывала только исправленное; исходное было видно лишь в таблице корректировок и аудите).
 *  2. «Не применяется» — только с основанием из списка и пояснением; журнал с записями за последние 60 дней отметить
 *     нельзя без подтверждения, что процесс прекращён. Сводка применимости: основание, пересмотр, противоречия с записями.
 *  3. Раз в час: пропущенные проверки по графику (прошедшие дни, 7 дней) и отклонения без задачи становятся задачами
 *     центра задач; просроченный пересмотр «не применяется» — задача ответственному за ХАССП.
 *  Автозаполнение V81 (_v81Patch_) больше не перезаписывает внесённое значение — см. MonChef_V81_AutoJournals.gs.
 */
// формы без табличной карты строятся из базового журнала: J42 ← J01, J44 ← J07, J48 ← J10, J51 ← J37
var MC_V102_FORM_BASE_ = { J42: 'J01', J44: 'J07', J48: 'J10', J51: 'J37' };
function _v102FormBase_(id) { var m = MC_JF_MAP_[id]; return m ? m.b : (MC_V102_FORM_BASE_[id] || ''); }
var MC_V102_NA_BASIS_ = ['процесса нет на предприятии', 'процесс выполняет подрядчик по договору', 'нет оборудования', 'продукция не выпускается', 'иное основание'];

/* ---------------- 1. исправления в печатной форме ---------------- */
function _v102CorrList_(jids) {
  var out = {}, want = {}; jids.forEach(function (j) { want[j] = 1; });
  try {
    var cv = _mcCorrectionsSheet_().getDataRange().getValues();
    for (var c = 1; c < cv.length; c++) {
      var jid = String(cv[c][1]); if (!want[jid] || ['APPROVED', 'OPEN'].indexOf(String(cv[c][13])) < 0) continue;
      var j = _mcJById_(jid), orig = [], neu = {}; try { orig = JSON.parse(cv[c][6] || '[]'); } catch (e) {} try { neu = JSON.parse(cv[c][7] || '{}'); } catch (e) {}
      var fields = Object.keys(neu).map(function (k) { var i = j ? j.columns.indexOf(k) : -1; return { field: k, was: i >= 0 ? _jfFmt_(orig[i]) : '', now: _jfFmt_(neu[k]) }; });
      (out[jid + ' стр. ' + Number(cv[c][5])] = out[jid + ' стр. ' + Number(cv[c][5])] || []).push({ id: String(cv[c][0]), status: String(cv[c][13]), fields: fields, reason: String(cv[c][8] || ''),
        by: String(cv[c][10] || ''), at: _jfFmt_(cv[c][12]), decidedBy: String(cv[c][14] || ''), decidedAt: _jfFmt_(cv[c][16]) });
    }
  } catch (e) {}
  return out;
}
(function (g) {
  var o = g._jfBuild_; if (typeof o !== 'function') return;
  g._jfBuild_ = function (id, from, to, s, q) {
    var res = o.apply(this, arguments);
    try {
      var map = MC_JF_MAP_[id]; if (!map) return res;
      var C = _v102CorrList_([map.b].concat(map.b2 ? [map.b2] : [])), list = [];
      (res.rows || []).forEach(function (r) {
        var cs = C[r.ref]; if (!cs) return;
        cs.forEach(function (c) {
          var txt = c.fields.map(function (f) { return '«' + f.field + '»: было «' + (f.was || 'пусто') + '» → ' + (c.status === 'APPROVED' ? 'стало' : 'предложено') + ' «' + f.now + '»'; }).join('; ');
          var who = 'исправил ' + c.by + ' ' + c.at + (c.status === 'APPROVED' ? ', утвердил ' + c.decidedBy + ' ' + c.decidedAt : ', на согласовании') + '; причина: ' + c.reason;
          list.push({ ref: r.ref, date: r.d ? _jfRu_(r.d) : '', status: c.status, text: txt, who: who });
          r.corrNote = (r.corrNote ? r.corrNote + ' | ' : '') + txt + ' (' + who + ')';
          if (c.status === 'APPROVED') r.corrected = true;
        });
      });
      res.corrections = list;
      if (list.length) { res.notes = (res.notes || []).concat(['Исправления (исходная запись сохранена, действует утверждённое значение):'])
        .concat(list.map(function (x) { return x.ref + (x.date ? ' от ' + x.date : '') + ' — ' + x.text + '; ' + x.who; })); }
    } catch (e) {}
    return res;
  };
})(this);

/* ---------------- 2. «не применяется»: основание и сверка с записями ---------------- */
function _v102JRows_(jid, days) {
  try {
    var to = Utilities.formatDate(new Date(), _mcTz_(), 'yyyy-MM-dd'), fr = Utilities.formatDate(new Date(Date.now() - days * 86400000), _mcTz_(), 'yyyy-MM-dd');
    var rows = _jfBaseRows_(jid, fr, to, false); return { n: rows.length, last: rows.length ? rows[rows.length - 1].d : '' };
  } catch (e) { return { n: 0, last: '' }; }
}
(function (g) {
  var o = g.mcJournalNotApplicable; if (typeof o !== 'function') return;
  g.mcJournalNotApplicable = function (json, token) {
    var d = {}; try { d = typeof json === 'string' ? JSON.parse(json || '{}') : (json || {}); } catch (e) {}
    if (d.on !== false) {
      var basis = String(d.basis || '').trim(), why = String(d.reason || '').trim();
      if (MC_V102_NA_BASIS_.indexOf(basis) < 0) return _fail_('VALIDATION', 'Выберите основание: ' + MC_V102_NA_BASIS_.join('; '));
      if (why.length < 10) return _fail_('VALIDATION', 'Поясните основание (не короче 10 символов): например, «фритюрницы нет, жарка во фритюре не выполняется»');
      var jb = _v102FormBase_(String(d.id || '')), r = jb ? _v102JRows_(jb, 60) : { n: 0 };
      if (r.n && d.processStopped !== true) return _fail_('VALIDATION', 'В журнале есть записи за последние 60 дней (' + r.n + ', последняя ' + _jfRu_(r.last) + '). Если процесс прекращён — подтвердите галочкой «процесс прекращён»');
      d.reason = 'Основание: ' + basis + '. ' + why + (r.n ? ' (процесс прекращён; последняя запись ' + _jfRu_(r.last) + ')' : '');
      json = JSON.stringify(d);
    }
    return o.apply(this, [json, token]);
  };
})(this);

/** Сводка применимости журналов: применяется / не применяется (основание, пересмотр), записи за 30 дней, пропуски, противоречия. */
function v102JournalApplicability(token) {
  try {
    _requireAuth_(token, 'journals|haccp|haccp_view|audit_view');
    var na = _mcJournalNA_(), today = Utilities.formatDate(new Date(), _mcTz_(), 'yyyy-MM-dd'), miss = _v102Missed_(30), out = [];
    Object.keys(MC_JF_SPEC_).sort().forEach(function (k) {
      var sp = MC_JF_SPEC_[k], b = _v102FormBase_(k), r = b ? _v102JRows_(b, 30) : { n: 0, last: '' }, x = na[k] || null, flags = [];
      var reviewIso = x && x.review ? _jfIso_(x.review) : '';
      if (x && r.n) flags.push('отмечен «не применяется», но за 30 дней ' + r.n + ' записей — проверьте процесс');
      if (x && !/^Основание:/.test(x.reason)) flags.push('основание не выбрано из списка — отметьте заново с основанием');
      if (x && reviewIso && reviewIso < today) flags.push('пересмотр просрочен (до ' + x.review + ')');
      var mc = b ? (miss[b] || 0) : 0; if (mc) flags.push('пропущено проверок по графику за 30 дней: ' + mc);
      out.push({ id: k, name: sp.n, base: b, applicable: !x, basis: x ? x.reason : '', markedBy: x ? x.who : '', markedAt: x ? x.date : '', review: x ? x.review : '',
        rows30: r.n, last: r.last ? _jfRu_(r.last) : '', missed30: mc, flags: flags });
    });
    return _ok_({ journals: out, basisList: MC_V102_NA_BASIS_, problems: out.filter(function (x) { return x.flags.length; }).length });
  } catch (e) { return _failFrom_(e); }
}

/* ---------------- 3. пропуски и отклонения → задачи ---------------- */
/** Пропущенные проверки по графику за прошедшие дни: {журнал: число} или, с list, список. */
function _v102Missed_(days, list) {
  var out = list ? [] : {}, today = Utilities.formatDate(new Date(), _mcTz_(), 'yyyy-MM-dd'), fr = Utilities.formatDate(new Date(Date.now() - days * 86400000), _mcTz_(), 'yyyy-MM-dd');
  try {
    var na = _mcJournalNA_(), pv = _pendSheet_().getDataRange().getValues();
    for (var i = 1; i < pv.length; i++) {
      if (!pv[i][0] || ['выполнено', 'отменено'].indexOf(String(pv[i][8])) >= 0) continue;
      var d = pv[i][5] instanceof Date ? Utilities.formatDate(pv[i][5], _mcTz_(), 'yyyy-MM-dd') : String(pv[i][5]).slice(0, 10);
      if (!(d < today) || d < fr) continue;
      var jid = String(pv[i][2]); if (na[jid]) continue;
      if (list) out.push({ id: String(pv[i][0]), j: jid, d: d, hm: String(pv[i][6] || ''), obj: String(pv[i][3] || ''), q: String(pv[i][4] || '') });
      else out[jid] = (out[jid] || 0) + 1;
    }
  } catch (e) {}
  return out;
}
function _v102JournalTasksTick_() {
  var n = { missed: 0, deviations: 0, review: 0 };
  if (typeof _v44UpsertTask_ !== 'function') return n;
  try {   // пропуски: одна задача на журнал и день
    var g = {}; _v102Missed_(7, true).forEach(function (x) { var k = x.j + '|' + x.d; (g[k] = g[k] || []).push(x); });
    Object.keys(g).forEach(function (k) {
      var L = g[k], jid = L[0].j, d = L[0].d;
      _v44UpsertTask_({ sourceType: 'JOURNAL_MISSED', sourceId: k, title: 'Пропущены проверки: ' + _journalName_(jid) + ' за ' + _jfRu_(d) + ' (' + L.length + ')',
        description: 'Не выполнено по графику: ' + L.map(function (x) { return x.hm + ' ' + x.obj; }).slice(0, 8).join('; ') + '. В журнале они показаны «НЕ ВЫПОЛНЕНО». Выясните причину; поздняя запись — с отметкой «внесено позже», отклонение — через «нет».',
        taskType: 'JOURNAL', dueAt: new Date(), role: 'Ответственный за ХАССП', priority: 'HIGH', status: 'PLANNED' });
      n.missed++;
    });
  } catch (e) {}
  try {   // отклонения без задачи (FullControl, прослеживаемость и т. п.)
    var sh = _devSheet_(), dv = sh.getDataRange().getValues();
    for (var i = 1; i < dv.length; i++) {
      if (!dv[i][0] || dv[i][12] || String(dv[i][8] || '')) continue;
      var tid = _v44UpsertTask_({ sourceType: 'DEVIATION', sourceId: String(dv[i][0]), title: 'Отклонение: ' + String(dv[i][3] || dv[i][2] || ''),
        description: String(dv[i][4] || '') + '. Внесите корректирующее действие и доказательство; без них отклонение не закрывается.', taskType: 'DEVIATION',
        dueAt: new Date(), role: 'Ответственный за ХАССП', priority: dv[i][6] === true ? 'CRITICAL' : 'HIGH', status: 'PLANNED' });
      if (tid) sh.getRange(i + 1, 9).setValue(tid);
      n.deviations++;
    }
  } catch (e) {}
  try {   // просроченный пересмотр «не применяется»
    var today = Utilities.formatDate(new Date(), _mcTz_(), 'yyyy-MM-dd'), na = _mcJournalNA_();
    Object.keys(na).forEach(function (k) { var r = _jfIso_(na[k].review); if (!r || r >= today) return;
      _v44UpsertTask_({ sourceType: 'JOURNAL_NA_REVIEW', sourceId: k + '|' + r, title: 'Пересмотреть «не применяется»: ' + ((MC_JF_SPEC_[k] || {}).n || k),
        description: 'Отмечено ' + na[k].date + ' (' + na[k].who + '): ' + na[k].reason + '. Подтвердите основание заново или включите журнал.', taskType: 'JOURNAL', dueAt: new Date(), role: 'Ответственный за ХАССП', priority: 'NORMAL', status: 'PLANNED' });
      n.review++; });
  } catch (e) {}
  return n;
}
(function () { try { if (!MC_SCHEDULE.some(function (j) { return j.fn === '_v102JournalTasksTick_'; })) MC_SCHEDULE.push({ fn: '_v102JournalTasksTick_', everyMin: 60 }); } catch (e) {} })();

MC_GATE_EXT_.v102JournalApplicability = { need: 'journals|haccp|haccp_view|audit_view' };
