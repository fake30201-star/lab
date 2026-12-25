/* Shared data store: everything lives in the browser (demo, no server). */
(function () {
  var K = {
    tests: 'ayyar.tests.v1',
    orders: 'ayyar.orders.v1',
    team: 'ayyar.team.v1',
    settings: 'ayyar.settings.v1',
    session: 'ayyar.admin.v1',
    seeded: 'ayyar.seeded.v1'
  };

  function read(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      var v = JSON.parse(raw);
      return v === null || v === undefined ? fallback : v;
    } catch (e) { return fallback; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (e) { return false; }
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function money(n) {
    var v = Number(n) || 0;
    return v.toLocaleString('en-US');
  }
  function normPhone(p) {
    var d = String(p || '').replace(/[^\d]/g, '');
    if (d.indexOf('00') === 0) d = d.slice(2);
    if (d.charAt(0) === '0') d = '20' + d.slice(1);
    return d;
  }
  function waLink(phone, text) {
    var p = normPhone(phone);
    return 'https://wa.me/' + p + '?text=' + encodeURIComponent(text || '');
  }
  function todayISO() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }
  function fmtDate(iso) {
    if (!iso) return '';
    var parts = String(iso).split('-');
    if (parts.length !== 3) return iso;
    return parts[2] + '/' + parts[1];
  }

  var Store = {
    K: K,
    read: read,
    write: write,
    money: money,
    normPhone: normPhone,
    waLink: waLink,
    todayISO: todayISO,
    fmtDate: fmtDate,

    settings: function () {
      return Object.assign({}, LAB, read(K.settings, {}));
    },
    saveSettings: function (patch) {
      var next = Object.assign(Store.settings(), patch || {});
      write(K.settings, next);
      return next;
    },

    tests: function () {
      var list = read(K.tests, null);
      if (!Array.isArray(list) || !list.length) return clone(TESTS);
      return list;
    },
    saveTests: function (list) { return write(K.tests, list); },
    test: function (slug) {
      var list = Store.tests();
      for (var i = 0; i < list.length; i++) if (list[i].slug === slug) return list[i];
      return null;
    },
    updateTest: function (slug, patch) {
      var list = Store.tests();
      for (var i = 0; i < list.length; i++) {
        if (list[i].slug === slug) { list[i] = Object.assign({}, list[i], patch); break; }
      }
      Store.saveTests(list);
      return list;
    },
    addTest: function (t) {
      var list = Store.tests();
      list.push(t);
      Store.saveTests(list);
      return list;
    },
    removeTest: function (slug) {
      Store.saveTests(Store.tests().filter(function (t) { return t.slug !== slug; }));
    },
    resetTests: function () {
      try { localStorage.removeItem(K.tests); } catch (e) {}
    },

    team: function () {
      var list = read(K.team, null);
      if (!Array.isArray(list) || !list.length) return clone(TEAM);
      return list;
    },
    saveTeam: function (list) { return write(K.team, list); },
    updateMember: function (name, patch) {
      var list = Store.team();
      for (var i = 0; i < list.length; i++) if (list[i].name === name) list[i] = Object.assign({}, list[i], patch);
      Store.saveTeam(list);
      return list;
    },
    addMember: function (m) { var l = Store.team(); l.push(m); Store.saveTeam(l); return l; },
    removeMember: function (name) { Store.saveTeam(Store.team().filter(function (m) { return m.name !== name; })); },

    orders: function () {
      var list = read(K.orders, null);
      return Array.isArray(list) ? list : [];
    },
    saveOrders: function (list) { return write(K.orders, list); },
    nextOrderNo: function () {
      var list = Store.orders();
      var d = new Date();
      var ym = String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, '0');
      var seq = 0;
      list.forEach(function (o) {
        var m = String(o.no || '').match(/AY-(\d{4})-(\d+)/);
        if (m && m[1] === ym) seq = Math.max(seq, Number(m[2]));
      });
      return 'AY-' + ym + '-' + String(seq + 1).padStart(4, '0');
    },
    addOrder: function (order) {
      var list = Store.orders();
      list.unshift(order);
      Store.saveOrders(list);
      return order;
    },
    order: function (no) {
      var list = Store.orders();
      for (var i = 0; i < list.length; i++) if (list[i].no === no) return list[i];
      return null;
    },
    updateOrder: function (no, patch) {
      var list = Store.orders();
      for (var i = 0; i < list.length; i++) if (list[i].no === no) list[i] = Object.assign({}, list[i], patch);
      Store.saveOrders(list);
      return list;
    },
    resultMessage: function (order) {
      var s = Store.settings();
      var tpl = s.wa_template || LAB.wa_template;
      return tpl.replace(/\{patient\}/g, String(order.name || '').split(' ')[0])
                .replace(/\{order\}/g, order.no)
                .replace(/\{lab\}/g, s.name);
    },

    seed: function () {
      if (read(K.seeded, false)) return;
      write(K.seeded, true);
      if (Store.orders().length) return;
      var t = todayISO();
      var seeds = [
        { no: Store.nextOrderNo(), name: 'منى عبد الحكيم', phone: '01000000001', wa: '01000000001',
          area: 'الحصري', address: 'عمارة 14، شارع الحصري، الدور التالت', date: t, slot: '9:00 – 11:00 ص',
          tests: [{ slug: 'cbc', name: 'صورة دم كاملة (CBC)', price: 90 }, { slug: 'vitd', name: 'فيتامين د (25-OH)', price: 450 }],
          subtotal: 540, fee: 40, total: 580, status: 'confirmed', createdAt: new Date().toISOString(), demo: true }
      ];
      Store.addOrder(seeds[0]);
      var t2 = todayISO();
      Store.addOrder({ no: Store.nextOrderNo(), name: 'سامح محمود', phone: '01000000002', wa: '01000000002',
        area: 'الحي الأول', address: 'شارع النخيل، برج 7، الدور الأول', date: t2, slot: '11:00 ص – 1:00 م',
        tests: [{ slug: 'tsh', name: 'هرمون الغدة الدرقية (TSH)', price: 150 }, { slug: 'lft', name: 'وظائف الكبد', price: 180 }],
        subtotal: 330, fee: 40, total: 370, status: 'new', createdAt: new Date().toISOString(), demo: true });
      Store.addOrder({ no: Store.nextOrderNo(), name: 'أمينة رشاد', phone: '01000000003', wa: '01000000003',
        area: 'حدائق أكتوبر', address: 'الحي السابع، عمارة 22', date: todayISO(), slot: '5:00 – 7:00 م',
        tests: [{ slug: 'hba1c', name: 'السكر التراكمي (HbA1c)', price: 200 }, { slug: 'urine', name: 'تحليل بول كامل', price: 80 }],
        subtotal: 280, fee: 40, total: 320, status: 'done', createdAt: new Date().toISOString(), demo: true });
    },

    isAdmin: function () { return read(K.session, false) === true; },
    login: function (user, pass) {
      if (String(user).trim() === 'admin' && String(pass) === 'demo1234') {
        write(K.session, true);
        return true;
      }
      return false;
    },
    logout: function () { try { localStorage.removeItem(K.session); } catch (e) {} }
  };

  window.Store = Store;

  /* small UI helpers shared by public + admin */
  window.UI = {
    money: money,
    esc: function (s) {
      return String(s === undefined || s === null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    },
    toast: function (msg, kind) {
      var host = document.querySelector('.toast-host');
      if (!host) { host = document.createElement('div'); host.className = 'toast-host'; document.body.appendChild(host); }
      var el = document.createElement('div');
      el.className = 'toast ' + (kind || '');
      el.textContent = msg;
      host.appendChild(el);
      setTimeout(function () { el.remove(); }, 3200);
    },
    priceChip: function (n) { return '<span class="price">' + money(n) + ' ج.م</span>'; }
  };
})();
