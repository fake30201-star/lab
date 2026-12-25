/* Admin dashboard behaviour (demo: data lives in localStorage) */
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = UI.esc;
  var money = UI.money;

  /* ---------- login ---------- */
  var loginForm = $('#loginForm');
  if (loginForm) {
    if (Store.isAdmin()) { location.replace('index.html'); return; }
    loginForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var u = $('#lUser').value, p = $('#lPass').value;
      if (Store.login(u, p)) {
        location.href = 'index.html';
      } else {
        $('#loginErr').textContent = 'البيانات غلط. في نسخة العرض: admin / demo1234';
        $('#loginErr').hidden = false;
      }
    });
    return;
  }

  /* ---------- guard ---------- */
  if (!Store.isAdmin()) { location.replace('login.html'); return; }
  Store.seed();

  var page = document.body.getAttribute('data-page');
  $$('.admin-side nav a').forEach(function (a) {
    if (a.getAttribute('data-nav') === page) a.classList.add('active');
  });
  $$('[data-logout]').forEach(function (b) {
    b.addEventListener('click', function () { Store.logout(); location.href = 'login.html'; });
  });
  var who = $('#whoName');
  if (who) who.textContent = 'مدير المعمل · ' + Store.settings().short;

  var STATUS = {
    new: { label: 'جديد', cls: 'new' },
    confirmed: { label: 'مؤكد', cls: 'confirmed' },
    done: { label: 'تم إرسال النتيجة', cls: 'done' },
    canceled: { label: 'ملغي', cls: 'canceled' }
  };
  function statusChip(s) {
    var m = STATUS[s] || STATUS.new;
    return '<span class="status ' + m.cls + '">' + m.label + '</span>';
  }

  /* ---------- shared order rendering ---------- */
  function orderRow(o, compact) {
    var tests = o.tests.map(function (t) { return t.name; }).join('، ');
    return '<div class="row-card orders" data-no="' + esc(o.no) + '">' +
      '<div class="cell"><span class="lbl">رقم الطلب</span><b class="mono">' + esc(o.no) + '</b>' +
        (o.demo ? ' <span class="chip ghost">مثال</span>' : '') + '</div>' +
      '<div class="cell"><span class="lbl">العميل</span><b>' + esc(o.name) + '</b>' +
        '<div class="sub" dir="ltr">' + esc(o.phone) + '</div></div>' +
      '<div class="cell"><span class="lbl">التحاليل</span><b class="sub" style="font-weight:500">' +
        esc(tests.length > 52 ? tests.slice(0, 52) + '…' : tests) + '</b></div>' +
      '<div class="cell"><span class="lbl">الميعاد</span><b>' + esc(Store.fmtDate(o.date)) + '</b>' +
        '<div class="sub">' + esc(o.slot) + '</div></div>' +
      '<div class="cell"><span class="lbl">الإجمالي</span><b class="mono">' + money(o.total) + ' ج.م</b>' +
        '<div class="sub">' + statusChip(o.status) + '</div></div>' +
      '<div class="cell"><span class="lbl">إجراءات</span><div class="row-actions">' +
        (compact ? '' : '<button class="btn btn-ghost btn-sm" data-act="view">تفاصيل</button>') +
        (o.status === 'new' ? '<button class="btn btn-primary btn-sm" data-act="confirm">تأكيد</button>' : '') +
        (o.status === 'confirmed' || o.status === 'new' ? '<button class="btn btn-sm" data-act="send">إرسال النتيجة على واتساب</button>' : '') +
        (o.status === 'done' ? '<button class="btn btn-ghost btn-sm" data-act="resend">واتساب تاني</button>' : '') +
        (o.status !== 'canceled' && o.status !== 'done' ? '<button class="btn btn-ghost btn-sm" data-act="cancel">إلغاء</button>' : '') +
        (o.status === 'canceled' ? '<button class="btn btn-ghost btn-sm" data-act="reopen">إرجاع كجديد</button>' : '') +
      '</div></div></div>';
  }

  function bindRowActions(host) {
    $$('[data-act]', host).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var card = btn.closest('.row-card');
        var no = card.getAttribute('data-no');
        var o = Store.order(no);
        if (!o) return;
        var act = btn.getAttribute('data-act');
        if (act === 'view') { openDetails(o); return; }
        if (act === 'confirm') {
          Store.updateOrder(no, { status: 'confirmed', confirmedAt: new Date().toISOString() });
          UI.toast('الطلب ' + no + ' اتأكد', 'ok');
          renderCurrent();
        }
        if (act === 'cancel') {
          if (!confirm('تلغي الطلب ' + no + '؟')) return;
          Store.updateOrder(no, { status: 'canceled', canceledAt: new Date().toISOString() });
          UI.toast('الطلب اتلغى', 'ok');
          renderCurrent();
        }
        if (act === 'reopen') {
          Store.updateOrder(no, { status: 'new' });
          renderCurrent();
        }
        if (act === 'send' || act === 'resend') {
          var link = Store.waLink(o.wa || o.phone, Store.resultMessage(o));
          window.open(link, '_blank', 'noopener');
          if (o.status !== 'done') Store.updateOrder(no, { status: 'done', resultSentAt: new Date().toISOString() });
          UI.toast('فتحنا واتساب برسالة النتيجة — في نسخة العرض مفيش رسالة بتتبعت من الموقع', 'ok');
          renderCurrent();
        }
      });
    });
  }

  function openDetails(o) {
    var host = $('#modalHost');
    if (!host) return;
    $('#modalBody').innerHTML =
      '<h3>طلب ' + esc(o.no) + ' ' + (o.demo ? '<span class="chip ghost">مثال</span>' : '') + '</h3>' +
      '<p>' + statusChip(o.status) + '</p>' +
      '<div class="detail-list">' +
      '<div><span>العميل</span><b>' + esc(o.name) + '</b></div>' +
      '<div><span>الموبايل</span><b dir="ltr">' + esc(o.phone) + '</b></div>' +
      '<div><span>واتساب</span><b dir="ltr">' + esc(o.wa || o.phone) + '</b></div>' +
      '<div><span>المنطقة</span><b>' + esc(o.area) + '</b></div>' +
      '<div><span>العنوان</span><b>' + esc(o.address) + '</b></div>' +
      '<div><span>الميعاد</span><b>' + esc(Store.fmtDate(o.date)) + ' · ' + esc(o.slot) + '</b></div>' +
      (o.notes ? '<div><span>ملاحظات</span><b>' + esc(o.notes) + '</b></div>' : '') +
      '</div>' +
      '<h3 style="font-size:.95rem;margin:12px 0 6px">التحاليل</h3>' +
      o.tests.map(function (t) {
        return '<div class="detail-list" style="margin:0"><div><span>' + esc(t.name) + '</span><b>' + money(t.price) + ' ج.م</b></div></div>';
      }).join('') +
      '<div class="detail-list"><div><span>رسم السحب</span><b>' + (o.fee ? money(o.fee) + ' ج.م' : 'مجاني') + '</b></div>' +
      '<div><span>الإجمالي</span><b>' + money(o.total) + ' ج.م</b></div></div>' +
      '<p class="small muted">رسالة النتيجة اللي بتفتح في واتساب:</p>' +
      '<p class="small" style="background:#f5f8f7;border-radius:10px;padding:10px">' + esc(Store.resultMessage(o)) + '</p>';
    host.classList.add('open');
  }
  $$('[data-close-modal]').forEach(function (b) {
    b.addEventListener('click', function () { $('#modalHost').classList.remove('open'); });
  });
  var mh = $('#modalHost');
  if (mh) mh.addEventListener('click', function (e) { if (e.target === mh) mh.classList.remove('open'); });

  /* ---------- overview ---------- */
  if (page === 'overview') {
    var renderOverview = function () {
    var orders = Store.orders();
    var today = Store.todayISO();
    var todays = orders.filter(function (o) { return o.date === today; });
    var revenue = todays.filter(function (o) { return o.status !== 'canceled'; })
      .reduce(function (a, o) { return a + Number(o.total || 0); }, 0);
    var newCount = orders.filter(function (o) { return o.status === 'new'; }).length;
    $('#kpis').innerHTML =
      '<div class="kpi"><span>طلبات النهارده</span><b>' + todays.length + '</b><div class="trend">كل الطلبات: ' + orders.length + '</div></div>' +
      '<div class="kpi accent"><span>طلبات محتاجة تأكيد</span><b>' + newCount + '</b><div class="trend">لسه ما اتأكدتش</div></div>' +
      '<div class="kpi"><span>قيمة طلبات النهارده</span><b>' + money(revenue) + '</b><div class="trend">ج.م · مثال</div></div>' +
      '<div class="kpi"><span>تحاليل متاحة</span><b>' + Store.tests().length + '</b><div class="trend">' + Store.team().filter(function (m) { return m.active !== false; }).length + ' عضو في الفريق</div></div>';

    var list = todays.slice(0, 5);
    var host = $('#todayOrders');
    host.innerHTML = list.length
      ? list.map(function (o) { return orderRow(o, false); }).join('')
      : '<div class="empty"><b>مفيش طلبات النهارده لسه</b>أي طلب جديد من الموقع هيظهر هنا على طول.</div>';
    bindRowActions(host);

    var newest = $('#latestOrders');
    if (newest) {
      var last = orders.slice(0, 4);
      newest.innerHTML = last.length ? last.map(function (o) {
        return '<div class="sum-line"><span>' + esc(o.name) + ' · <span class="mono">' + esc(o.no) + '</span></span><span>' + statusChip(o.status) + '</span></div>';
      }).join('') : '<div class="sum-empty">مفيش طلبات.</div>';
    }
    };
    renderOverview();
    rerender = renderOverview;
  }

  /* ---------- orders ---------- */
  if (page === 'orders') {
    var filter = 'all';
    var query = '';
    function renderOrders() {
      var all = Store.orders();
      var list = all.filter(function (o) {
        if (filter !== 'all' && o.status !== filter) return false;
        if (!query) return true;
        var hay = (o.no + ' ' + o.name + ' ' + o.phone + ' ' + o.area + ' ' + o.tests.map(function (t) { return t.name; }).join(' ')).toLowerCase();
        return hay.indexOf(query.toLowerCase()) > -1;
      });
      var host = $('#ordersRows');
      host.innerHTML = list.length
        ? list.map(function (o) { return orderRow(o, false); }).join('')
        : '<div class="empty"><b>مفيش طلبات في القسم ده</b>جرّب تبويب تاني أو امسح البحث.</div>';
      bindRowActions(host);
      var c = $('#ordersCount');
      if (c) c.textContent = list.length + ' طلب';
    }
    $$('#orderTabs .tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        $$('#orderTabs .tab').forEach(function (t) { t.classList.remove('active'); });
        tab.classList.add('active');
        filter = tab.getAttribute('data-status');
        renderOrders();
      });
    });
    var s = $('#orderSearch');
    if (s) s.addEventListener('input', function () { query = this.value.trim(); renderOrders(); });
    renderOrders();
    rerender = renderOrders;
  }

  /* ---------- tests ---------- */
  if (page === 'tests') {
    function renderTests() {
      var list = Store.tests();
      var host = $('#testsRows');
      host.innerHTML = list.map(function (t) {
        return '<div class="row-card tests" data-slug="' + esc(t.slug) + '">' +
          '<div class="cell"><span class="lbl">التحليل</span>' +
            '<input class="inline-input" data-field="name" value="' + esc(t.name) + '">' +
            '<div class="sub">' + esc(t.code) + ' · ' + esc((CATEGORIES.filter(function (c) { return c.id === t.cat; })[0] || {}).name || '') + '</div></div>' +
          '<div class="cell"><span class="lbl">السعر (ج.م)</span>' +
            '<input class="inline-input num mono" type="number" min="0" step="5" data-field="price" value="' + Number(t.price) + '"></div>' +
          '<div class="cell"><span class="lbl">مدة النتيجة</span>' +
            '<input class="inline-input" data-field="turnaround" value="' + esc(t.turnaround) + '"></div>' +
          '<div class="cell"><span class="lbl">صيام (ساعات)</span>' +
            '<input class="inline-input num mono" type="number" min="0" max="14" data-field="fasting" value="' + (t.fasting || 0) + '"></div>' +
          '<div class="cell"><span class="lbl">حالة</span><div class="row-actions">' +
            '<span class="saved-dot"></span><span class="small muted">التعديل بيتحفظ لوحده</span></div></div>' +
        '</div>';
      }).join('');

      $$('input', host).forEach(function (input) {
        input.addEventListener('change', function () {
          var card = input.closest('.row-card');
          var slug = card.getAttribute('data-slug');
          var field = input.getAttribute('data-field');
          var val = input.value;
          if (field === 'price' || field === 'fasting') {
            val = Math.max(0, Number(val) || 0);
            input.value = val;
          }
          if (field === 'fasting' && val === 0) val = null;
          if (field === 'name' && !String(val).trim()) {
            UI.toast('اسم التحليل مينفعش يبقى فاضي', 'bad');
            renderTests();
            return;
          }
          var patch = {};
          patch[field] = val;
          Store.updateTest(slug, patch);
          var dot = card.querySelector('.saved-dot');
          if (dot) { dot.classList.add('on'); setTimeout(function () { dot.classList.remove('on'); }, 1600); }
          UI.toast('اتحفظ — التعديل ظاهر على الموقع', 'ok');
        });
      });
    }
    renderTests();
    var reset = $('#resetTests');
    if (reset) reset.addEventListener('click', function () {
      if (!confirm('ترجّع أسماء وأسعار التحاليل للأصل؟')) return;
      Store.resetTests();
      renderTests();
      UI.toast('رجعنا الأسعار الافتراضية', 'ok');
    });
  }

  /* ---------- team ---------- */
  if (page === 'team') {
    function renderTeam() {
      var list = Store.team();
      var host = $('#teamRows');
      host.innerHTML = list.map(function (m, i) {
        return '<div class="row-card team" data-idx="' + i + '">' +
          '<div class="cell"><span class="lbl">الاسم</span><b>' + esc(m.name) + '</b>' +
            '<div class="sub">' + (m.active === false ? '<span class="status off">موقوف</span>' : '<span class="status done">شغال</span>') + '</div></div>' +
          '<div class="cell"><span class="lbl">التخصص / الدور</span><div class="sub">' + esc(m.role) + '</div></div>' +
          '<div class="cell"><span class="lbl">الأيام</span><div class="sub">' + esc(m.days) + '</div></div>' +
          '<div class="cell"><span class="lbl">إجراءات</span><div class="row-actions">' +
            '<button class="btn btn-ghost btn-sm" data-tact="toggle">' + (m.active === false ? 'تفعيل' : 'إيقاف') + '</button>' +
            '<button class="btn btn-ghost btn-sm" data-tact="remove">حذف</button>' +
          '</div></div></div>';
      }).join('') || '<div class="empty"><b>مفيش أعضاء</b>ضيف عضو جديد من فوق.</div>';

      $$('[data-tact]', host).forEach(function (btn) {
        btn.addEventListener('click', function () {
          var card = btn.closest('.row-card');
          var idx = Number(card.getAttribute('data-idx'));
          var m = Store.team()[idx];
          if (btn.getAttribute('data-tact') === 'toggle') {
            Store.updateMember(m.name, { active: m.active === false });
            UI.toast(m.active === false ? 'تم تفعيل العضو' : 'تم إيقاف العضو', 'ok');
            renderTeam();
          } else {
            if (!confirm('تحذف ' + m.name + ' من الفريق؟')) return;
            Store.removeMember(m.name);
            UI.toast('اتحذف من الفريق', 'ok');
            renderTeam();
          }
        });
      });
    }
    renderTeam();

    var addForm = $('#addMemberForm');
    if (addForm) addForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = $('#mName').value.trim();
      var role = $('#mRole').value.trim();
      if (!name || !role) { UI.toast('اكتب الاسم والتخصص', 'bad'); return; }
      Store.addMember({
        name: name, role: role,
        bio: $('#mBio').value.trim() || 'عضو جديد في فريق المعمل.',
        tags: [], days: $('#mDays').value.trim() || 'السبت – الخميس', active: true
      });
      addForm.reset();
      renderTeam();
      UI.toast('اتضاف للفريق', 'ok');
    });
  }

  /* ---------- settings ---------- */
  if (page === 'settings') {
    var st = Store.settings();
    ['name', 'short', 'address', 'hours', 'hours2', 'collect_fee', 'free_over', 'min_order', 'wa_template'].forEach(function (k) {
      var el = $('#s_' + k);
      if (el) el.value = st[k];
    });
    var form = $('#settingsForm');
    if (form) form.addEventListener('submit', function (e) {
      e.preventDefault();
      Store.saveSettings({
        name: $('#s_name').value.trim(),
        short: $('#s_short').value.trim(),
        address: $('#s_address').value.trim(),
        hours: $('#s_hours').value.trim(),
        hours2: $('#s_hours2').value.trim(),
        collect_fee: Number($('#s_collect_fee').value) || 0,
        free_over: Number($('#s_free_over').value) || 0,
        min_order: Number($('#s_min_order').value) || 0,
        wa_template: $('#s_wa_template').value
      });
      UI.toast('الإعدادات اتحفظت', 'ok');
    });
    var prev = $('#waPreview');
    function preview() {
      if (!prev) return;
      var o = { name: 'منى عبد الحكيم', no: 'AY-2612-0001' };
      var tpl = $('#s_wa_template').value || LAB.wa_template;
      prev.textContent = tpl.replace(/\{patient\}/g, 'منى').replace(/\{order\}/g, o.no).replace(/\{lab\}/g, $('#s_name').value);
    }
    if (prev) { $('#s_wa_template').addEventListener('input', preview); preview(); }
  }

  var rerender = null;
  function renderCurrent() {
    if (typeof rerender === 'function') rerender();
    else location.reload();
  }
})();
