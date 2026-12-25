/* Public site behaviour */
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = UI.esc;
  var money = UI.money;
  var BASE = document.body.getAttribute('data-base') || '';

  Store.seed();

  /* ---------- mobile nav ---------- */
  var burger = $('.burger');
  var panel = $('.mobile-panel');
  if (burger && panel) {
    burger.addEventListener('click', function () {
      var open = panel.classList.toggle('open');
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  /* ---------- price / meta sync from the store (admin edits show up) ---------- */
  $$('[data-test-slug]').forEach(function (node) {
    var t = Store.test(node.getAttribute('data-test-slug'));
    if (!t) return;
    $$('[data-price]', node).forEach(function (n) { n.textContent = money(t.price) + ' ج.م'; });
    $$('[data-turnaround]', node).forEach(function (n) { n.textContent = t.turnaround; });
  });

  /* ---------- tests catalogue (tests.html) ---------- */
  var catHost = $('#catBlocks');
  if (catHost) {
    var search = $('#testSearch');
    var tabs = $$('#catTabs .tab');
    var activeCat = 'all';

    function rowsFor(list) {
      return list.map(function (t) {
        return '<a class="test-row" href="' + BASE + 'tests/' + t.slug + '.html">' +
          '<div><h3>' + esc(t.name) + '</h3>' +
          '<div class="sub">' + esc(t.code) + ' · ' + esc(t.sample) + ' · ' + esc(t.turnaround) +
          (t.fasting ? ' · <span class="chip warn">صيام ' + t.fasting + ' ساعات</span>' : '') + '</div></div>' +
          '<div class="end">' + UI.priceChip(t.price) +
          '<span class="link-arrow">التفاصيل ' + icon('arrow') + '</span></div></a>';
      }).join('');
    }

    function render() {
      var q = (search && search.value || '').trim().toLowerCase();
      var all = Store.tests();
      var html = '';
      var totalShown = 0;
      CATEGORIES.forEach(function (c) {
        if (activeCat !== 'all' && activeCat !== c.id) return;
        var list = all.filter(function (t) {
          if (t.cat !== c.id) return false;
          if (!q) return true;
          return (t.name + ' ' + t.en + ' ' + t.code + ' ' + t.slug).toLowerCase().indexOf(q) > -1;
        });
        if (!list.length) return;
        totalShown += list.length;
        html += '<section class="cat-block" id="cat-' + c.id + '">' +
          '<div class="cat-block-head"><h2>' + esc(c.name) + '</h2><span>' + list.length + ' تحليل</span></div>' +
          '<div class="test-list">' + rowsFor(list) + '</div></section>';
      });
      catHost.innerHTML = html || '<div class="empty"><b>مفيش تحليل بالاسم ده</b>جرّب اسم تاني أو اختار كل التحاليل.</div>';
      var counter = $('#testCount');
      if (counter) counter.textContent = totalShown + ' تحليل';
    }

    if (search) search.addEventListener('input', render);
    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        tabs.forEach(function (t) { t.classList.remove('active'); });
        tab.classList.add('active');
        activeCat = tab.getAttribute('data-cat');
        render();
      });
    });
    render();
  }

  /* ---------- home: popular tests + category counts ---------- */
  var popHost = $('#popularTests');
  if (popHost) {
    var pop = Store.tests().filter(function (t) { return t.popular; }).slice(0, 6);
    popHost.innerHTML = pop.map(function (t) {
      return '<a class="test-row" href="' + BASE + 'tests/' + t.slug + '.html">' +
        '<div><h3>' + esc(t.name) + '</h3><div class="sub">' + esc(t.turnaround) + ' · ' + esc(t.sample) +
        (t.fasting ? ' · <span class="chip warn">صيام ' + t.fasting + ' ساعات</span>' : '') + '</div></div>' +
        '<div class="end">' + UI.priceChip(t.price) + '<span class="link-arrow">' + icon('arrow') + '</span></div></a>';
    }).join('');
  }
  $$('[data-cat-count]').forEach(function (node) {
    var id = node.getAttribute('data-cat-count');
    var list = Store.tests().filter(function (t) { return t.cat === id; });
    var min = Math.min.apply(null, list.map(function (t) { return t.price; }));
    node.textContent = list.length + ' تحليل · من ' + money(min) + ' ج.م';
  });

  /* ---------- team page (reflects admin edits) ---------- */
  var teamGrid = $('#teamGrid');
  if (teamGrid) {
    var cal = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 11h18"/></svg>';
    teamGrid.innerHTML = Store.team().filter(function (m) { return m.active !== false; }).map(function (m) {
      var tags = (m.tags || []).map(function (t) { return '<span class="chip">' + esc(t) + '</span>'; }).join('');
      var initial = String(m.name || '?').trim().split(/\s+/).pop().charAt(0);
      return '<div class="card team-card"><div class="avatar">' + esc(initial) + '</div>' +
        '<h3>' + esc(m.name) + '</h3><div class="role">' + esc(m.role) + '</div>' +
        '<p>' + esc(m.bio || '') + '</p><div class="tags">' + tags + '</div>' +
        '<div class="days">' + cal + ' ' + esc(m.days || '') + '</div></div>';
    }).join('');
  }

  /* ---------- home collection wizard ---------- */
  var wizard = $('#wizard');
  if (wizard) {
    var S = Store.settings();
    var state = { step: 1, picked: {}, data: {} };
    var SLOTS = ['9:00 – 11:00 ص', '11:00 ص – 1:00 م', '1:00 – 3:00 م', '3:00 – 5:00 م', '5:00 – 7:00 م', '7:00 – 8:00 م'];
    var AREAS = ['الحصري', 'سنتر الحصري', 'الحي الأول', 'الحي السابع', 'حدائق أكتوبر', 'الشيخ زايد', 'منطقة تانية'];

    var pickHost = $('#pickList');
    var sumHost = $('#sumLines');
    var stepPills = $$('.wstep');
    var panels = $$('.wpanel');

    var params = new URLSearchParams(location.search);
    var pre = params.get('test');
    if (pre && Store.test(pre)) state.picked[pre] = true;

    function pickedTests() {
      var all = Store.tests();
      return all.filter(function (t) { return state.picked[t.slug]; });
    }
    function subtotal() {
      return pickedTests().reduce(function (a, t) { return a + Number(t.price || 0); }, 0);
    }
    function fee() {
      var sub = subtotal();
      return sub >= Number(S.free_over) ? 0 : Number(S.collect_fee);
    }
    function renderPicks() {
      var html = '';
      CATEGORIES.forEach(function (c) {
        var list = Store.tests().filter(function (t) { return t.cat === c.id; });
        if (!list.length) return;
        html += '<div class="pick-cat">' + esc(c.name) + '</div><div class="pick">';
        list.forEach(function (t) {
          var on = !!state.picked[t.slug];
          html += '<label class="pick-item' + (on ? ' on' : '') + '">' +
            '<input type="checkbox" data-slug="' + esc(t.slug) + '"' + (on ? ' checked' : '') + '>' +
            '<span><span class="nm">' + esc(t.name) + '</span><span class="mt">' + esc(t.turnaround) +
            (t.fasting ? ' · صيام ' + t.fasting + ' ساعات' : '') + '</span></span>' +
            '<span class="pr">' + money(t.price) + ' ج.م</span></label>';
        });
        html += '</div>';
      });
      pickHost.innerHTML = html;
      $$('input[type=checkbox]', pickHost).forEach(function (box) {
        box.addEventListener('change', function () {
          var slug = box.getAttribute('data-slug');
          if (box.checked) state.picked[slug] = true; else delete state.picked[slug];
          box.closest('.pick-item').classList.toggle('on', box.checked);
          renderSummary();
        });
      });
    }
    function renderSummary() {
      var list = pickedTests();
      var html = '';
      if (!list.length) {
        html = '<div class="sum-empty">لسه مختارتش تحليل. اختار من القائمة وهتلاقي الإجمالي هنا.</div>';
      } else {
        list.forEach(function (t) {
          html += '<div class="sum-line"><span>' + esc(t.name) + '</span><span>' + money(t.price) + ' ج.م</span></div>';
        });
        html += '<div class="sum-line"><span>رسم السحب من المنزل</span><span>' + (fee() === 0 ? 'مجاني' : money(fee()) + ' ج.م') + '</span></div>';
        html += '<div class="sum-total"><span>الإجمالي</span><span>' + money(subtotal() + fee()) + ' ج.م</span></div>';
        if (subtotal() < Number(S.min_order)) {
          html += '<p class="small" style="color:var(--warn);margin-top:10px">أقل قيمة للطلب ' + money(S.min_order) + ' ج.م. اختار تحليل كمان عشان تكمل.</p>';
        }
        if (subtotal() >= Number(S.free_over)) {
          html += '<p class="small muted" style="margin-top:8px">رسم السحب مجاني لأن طلبك فوق ' + money(S.free_over) + ' ج.م.</p>';
        }
      }
      sumHost.innerHTML = html;
      var count = $('#pickCount');
      if (count) count.textContent = list.length ? list.length + ' تحليل مختار' : 'مفيش تحليل مختار';
      var next = $('#toStep2');
      if (next) next.disabled = !list.length || subtotal() < Number(S.min_order);
    }
    function go(step, noScroll) {
      state.step = step;
      panels.forEach(function (p) { p.hidden = Number(p.getAttribute('data-step')) !== step; });
      stepPills.forEach(function (p) {
        var n = Number(p.getAttribute('data-step'));
        p.classList.toggle('active', n === step);
        p.classList.toggle('done', n < step);
      });
      if (step === 3) renderReview();
      if (!noScroll) window.scrollTo({ top: wizard.offsetTop - 90, behavior: 'smooth' });
    }
    function renderReview() {
      var d = state.data;
      var list = pickedTests();
      var rows = list.map(function (t) {
        return '<div class="sum-line"><span>' + esc(t.name) + '</span><span>' + money(t.price) + ' ج.م</span></div>';
      }).join('');
      $('#reviewBody').innerHTML =
        '<div class="detail-list">' +
        '<div><span>الاسم</span><b>' + esc(d.name) + '</b></div>' +
        '<div><span>الموبايل</span><b dir="ltr">' + esc(d.phone) + '</b></div>' +
        '<div><span>واتساب</span><b dir="ltr">' + esc(d.wa) + '</b></div>' +
        '<div><span>المنطقة</span><b>' + esc(d.area) + '</b></div>' +
        '<div><span>العنوان</span><b>' + esc(d.address) + '</b></div>' +
        '<div><span>اليوم</span><b>' + esc(Store.fmtDate(d.date)) + '</b></div>' +
        '<div><span>الميعاد</span><b>' + esc(d.slot) + '</b></div>' +
        (d.notes ? '<div><span>ملاحظات</span><b>' + esc(d.notes) + '</b></div>' : '') +
        '</div>' +
        '<h3 style="font-size:.95rem;margin:14px 0 6px">التحاليل المطلوبة</h3>' + rows +
        '<div class="sum-line"><span>رسم السحب</span><span>' + (fee() === 0 ? 'مجاني' : money(fee()) + ' ج.م') + '</span></div>' +
        '<div class="sum-total"><span>الإجمالي</span><span>' + money(subtotal() + fee()) + ' ج.م</span></div>' +
        '<p class="small muted" style="margin-top:12px">الدفع عند زيارة الفني (كاش أو محفظة إلكترونية). مش محتاج تدفع أونلاين.</p>';
    }
    function validateStep2() {
      var name = $('#fName'), phone = $('#fPhone'), wa = $('#fWa'), area = $('#fArea'),
          address = $('#fAddress'), date = $('#fDate'), slot = $('#fSlot');
      var ok = true;
      function mark(el, bad) { el.classList.toggle('err', bad); if (bad) ok = false; }
      mark(name, name.value.trim().length < 3);
      mark(phone, !/^01[0-9]{9}$/.test(phone.value.trim()));
      mark(wa, !/^01[0-9]{9}$/.test(wa.value.trim()));
      mark(area, !area.value);
      mark(address, address.value.trim().length < 8);
      mark(date, !date.value);
      mark(slot, !slot.value);
      if (!ok) UI.toast('راجع الحقول المعلّمة بالأحمر', 'bad');
      return ok;
    }
    function readForm() {
      state.data = {
        name: $('#fName').value.trim(),
        phone: $('#fPhone').value.trim(),
        wa: $('#fWa').value.trim(),
        area: $('#fArea').value,
        address: $('#fAddress').value.trim(),
        date: $('#fDate').value,
        slot: $('#fSlot').value,
        notes: $('#fNotes').value.trim()
      };
    }

    /* fill selects + date limits */
    $('#fArea').innerHTML = '<option value="">اختار المنطقة</option>' + AREAS.map(function (a) {
      return '<option>' + esc(a) + '</option>';
    }).join('');
    $('#fSlot').innerHTML = '<option value="">اختار الفترة</option>' + SLOTS.map(function (s) {
      return '<option>' + esc(s) + '</option>';
    }).join('');
    var d = new Date();
    var iso = function (dt) {
      return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
    };
    var max = new Date(d.getTime() + 14 * 864e5);
    $('#fDate').min = iso(d);
    $('#fDate').max = iso(max);
    $('#fDate').value = iso(new Date(d.getTime() + 864e5));

    var sameWa = $('#sameWa');
    sameWa.addEventListener('change', function () {
      if (sameWa.checked) { $('#fWa').value = $('#fPhone').value; $('#fWa').setAttribute('readonly', 'readonly'); }
      else { $('#fWa').removeAttribute('readonly'); $('#fWa').focus(); }
    });
    $('#fPhone').addEventListener('input', function () {
      if (sameWa.checked) $('#fWa').value = this.value;
    });

    renderPicks();
    renderSummary();
    go(1, true);

    $('#toStep2').addEventListener('click', function () { go(2); });
    $('#backTo1').addEventListener('click', function () { go(1); });
    $('#toStep3').addEventListener('click', function () {
      readForm();
      if (validateStep2()) go(3);
    });
    $('#backTo2').addEventListener('click', function () { go(2); });

    $('#confirmOrder').addEventListener('click', function () {
      var order = {
        no: Store.nextOrderNo(),
        name: state.data.name,
        phone: state.data.phone,
        wa: state.data.wa,
        area: state.data.area,
        address: state.data.address,
        date: state.data.date,
        slot: state.data.slot,
        notes: state.data.notes || '',
        tests: pickedTests().map(function (t) { return { slug: t.slug, name: t.name, price: t.price }; }),
        subtotal: subtotal(),
        fee: fee(),
        total: subtotal() + fee(),
        status: 'new',
        createdAt: new Date().toISOString(),
        demo: false
      };
      Store.addOrder(order);
      $('#wizardBody').hidden = true;
      $('#wizardDone').hidden = false;
      $('#doneNo').textContent = order.no;
      $('#doneSummary').innerHTML =
        '<div class="sum-line"><span>الاسم</span><span>' + esc(order.name) + '</span></div>' +
        '<div class="sum-line"><span>اليوم</span><span>' + esc(Store.fmtDate(order.date)) + ' · ' + esc(order.slot) + '</span></div>' +
        '<div class="sum-line"><span>عدد التحاليل</span><span>' + order.tests.length + '</span></div>' +
        '<div class="sum-total"><span>الإجمالي (يُدفع للفني)</span><span>' + money(order.total) + ' ج.م</span></div>' +
        '<p class="small muted" style="margin-top:10px">النتيجة هتوصلك على واتساب على الرقم <b dir="ltr">' + esc(order.wa) + '</b> بعد مراجعتها. الطلب ظهر في لوحة التحكم.</p>';
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    $('#restart').addEventListener('click', function () {
      state = { step: 1, picked: {}, data: {} };
      $('#wizardDone').hidden = true;
      $('#wizardBody').hidden = false;
      renderPicks(); renderSummary(); go(1);
    });
  }

  /* tiny icon helper used by client-rendered rows */
  function icon(name) {
    if (name === 'arrow') {
      return '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5"/><path d="m11 18-6-6 6-6"/></svg>';
    }
    return '';
  }
})();
