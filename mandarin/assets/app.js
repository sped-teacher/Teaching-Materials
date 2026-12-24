/*
 * 國語五上學習樂園
 * 設計原則（資源班）：
 *   鷹架  ─ 每一步都顯示「現在要做什麼」與步驟進度；分組呈現；提示逐步加強；所有文字都能點來聽。
 *   差異化 ─ 老師在學生的 iPad 上設定等級 1～3（每組數量、選項數、提示方式、注音、自動朗讀）。
 *   遊戲化 ─ 星星、完成度、慶祝動畫、配對與翻牌遊戲；不計時、不扣分、不搶快。
 * 學習紀錄只存在這台 iPad（localStorage），不上傳、不記姓名。
 */
(function () {
  'use strict';

  // 左上角顯示的教材名稱：格式「版本＋科目＋年級學期」（之後新增其他版本、年級照這個格式）
  var SITE_NAME = '康軒國語五上';
  var LESSONS = window.LESSONS || {};
  var LESSON_LIST = [
    { id: '01', title: '蚊帳大使' },
    { id: '02', title: '從空中看臺灣' },
    { id: '03', title: '攀岩高手' },
    { id: '04', title: '恆久的美' },
    { id: '05', title: '它抓得住你──商標的故事' },
    { id: '06', title: '故事「動」起來' },
    { id: '07', title: '為生命找出口' },
    { id: '08', title: '最勇敢的女孩' },
    { id: '09', title: '在挫折中成長' },
    { id: '10', title: '山中寄情' },
    { id: '11', title: '與達駭黑熊走入山林' },
    { id: '12', title: '荒島上的國王' }
  ];

  // ── 等級（差異化）──────────────────────────────
  // wrongLimit：答錯幾次後直接標出正確答案（等級 1 答錯一次就標出＝近似零錯誤學習）
  var LEVELS = {
    1: { name: '等級 1　大量支持', desc: '每組 4 個、2 個選項、全程注音、自動念題目；答錯一次就標出正確答案。', group: 4, options: 2, pairs: 3, wrongLimit: 1, hint: true, autoRead: true, memory: false, orderCount: 1, prefill: 1 },
    2: { name: '等級 2　部分支持', desc: '每組 6 個、3 個選項；答錯先給提示，再錯才標出答案。', group: 6, options: 3, pairs: 4, wrongLimit: 2, hint: true, autoRead: false, memory: false, orderCount: 2, prefill: 0 },
    3: { name: '等級 3　少量支持', desc: '每組 9 個、4 個選項、翻牌記憶遊戲；沒有提示按鈕。', group: 9, options: 4, pairs: 5, wrongLimit: 2, hint: false, autoRead: false, memory: true, orderCount: 2, prefill: 0 }
  };
  var DEFAULT_SETTINGS = { level: 2, zhuyin: true, autoRead: null, sfx: true, rate: 0.85, sequential: false };
  var PRAISE = ['答對了！', '好厲害！', '太棒了！', '你做到了！', '真細心！'];
  var STORE_KEY = 'tm-g5a-v1';

  // ── 儲存 ───────────────────────────────────────
  var state = load();
  function load() {
    var s = {};
    try { s = JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch (e) { s = {}; }
    s.settings = Object.assign({}, DEFAULT_SETTINGS, s.settings || {});
    s.progress = s.progress || {};
    return s;
  }
  function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* 私密瀏覽等情況：不影響使用 */ } }
  function cfg() {
    var s = state.settings, L = LEVELS[s.level] || LEVELS[2];
    return Object.assign({}, L, {
      level: s.level, zhuyin: s.zhuyin, sfx: s.sfx, rate: s.rate, sequential: s.sequential,
      autoRead: s.autoRead == null ? L.autoRead : s.autoRead
    });
  }

  // ── 小工具 ─────────────────────────────────────
  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'style') el.style.cssText = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) append(el, arguments[i]);
    return el;
  }
  function append(el) {
    for (var i = 1; i < arguments.length; i++) {
      var kid = arguments[i];
      if (kid == null || kid === false) continue;
      if (Array.isArray(kid)) { kid.forEach(function (k) { append(el, k); }); continue; }
      el.appendChild(kid instanceof Node ? kid : document.createTextNode(String(kid)));
    }
  }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function today() { var d = new Date(); return (d.getMonth() + 1) + '/' + d.getDate(); }
  function uniq(a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }); }
  function starsEl(n, max) {
    max = max || 3; var s = h('span', { class: 'stars', 'aria-label': n + ' 顆星' });
    for (var i = 0; i < max; i++) append(s, h('span', { class: i < n ? '' : 'off' }, '★'));
    return s;
  }
  function toast(msg) {
    var t = h('div', { style: 'position:fixed;left:50%;bottom:28px;transform:translateX(-50%);background:#2A2825;color:#fff;padding:10px 20px;border-radius:999px;font-size:17px;z-index:70' }, msg);
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 1800);
  }

  // ── 朗讀（iPad 內建中文語音）───────────────────
  var synth = 'speechSynthesis' in window ? window.speechSynthesis : null;
  var zhVoice = null, speakingBtn = null;
  function pickVoice() {
    if (!synth) return;
    var vs = synth.getVoices();
    zhVoice = vs.find(function (v) { return /zh[-_]TW/i.test(v.lang); }) ||
      vs.find(function (v) { return /zh[-_](Hant|HK)/i.test(v.lang); }) ||
      vs.find(function (v) { return /^zh/i.test(v.lang); }) || null;
  }
  if (synth) { pickVoice(); synth.onvoiceschanged = pickVoice; }
  function speak(text, btn) {
    if (!synth || !text) return;
    synth.cancel();
    var u = new SpeechSynthesisUtterance(String(text).replace(/＿+/g, '，空格，'));
    u.lang = 'zh-TW'; if (zhVoice) u.voice = zhVoice; u.rate = cfg().rate;
    if (speakingBtn) speakingBtn.classList.remove('speaking');
    if (btn) {
      speakingBtn = btn; btn.classList.add('speaking');
      u.onend = u.onerror = function () { btn.classList.remove('speaking'); };
    }
    synth.speak(u);
  }
  function stopSpeak() { if (synth) synth.cancel(); }
  function sayBtn(text, label) {
    var b = h('button', { class: 'say', type: 'button', 'aria-label': '朗讀：' + (label || text), 'data-say': text }, '🔊');
    b.addEventListener('click', function (e) { e.stopPropagation(); speak(text, b); });
    return b;
  }

  // ── 音效（柔和，不刺耳）─────────────────────────
  var actx = null;
  function tone(freqs, dur, type, gap, vol) {
    if (!cfg().sfx) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      var t = actx.currentTime;
      freqs.forEach(function (f) {
        var o = actx.createOscillator(), g = actx.createGain();
        o.type = type || 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol || 0.14, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + dur + 0.02);
        t += gap || 0.09;
      });
    } catch (e) { /* 沒有音效也能用 */ }
  }
  var sfx = {
    right: function () { tone([660, 880], 0.18); },
    wrong: function () { tone([300], 0.2, 'triangle', 0, 0.07); },
    tap: function () { tone([520], 0.07, 'sine', 0, 0.06); },
    win: function () { tone([523, 659, 784, 1047], 0.28, 'sine', 0.13); }
  };

  // ── 注音 ───────────────────────────────────────
  function withZy(text, zy, force) {
    if (!zy || (!cfg().zhuyin && !force)) return document.createTextNode(text);
    var cs = Array.from(text), zs = zy.trim().split(/\s+/);
    if (cs.length !== zs.length) return document.createTextNode(text);
    var f = document.createDocumentFragment();
    cs.forEach(function (c, i) { f.appendChild(h('span', { class: 'zy-c' }, h('span', { class: 'zy-h' }, c), zyColumn(zs[i]))); });
    return f;
  }
  // 注音直排在國字右側：符號由上往下，聲調在右邊（對齊最後一個符號），輕聲「˙」在最上面
  function zyColumn(syl) {
    var col = h('span', { class: 'zy-v', 'aria-hidden': 'true' });
    var light = syl.indexOf('˙') >= 0, tone = '';  // 輕聲點不論寫在前面或後面，都畫在最上面
    if (light) syl = syl.replace('˙', '');
    if (/[ˊˇˋˉ]$/.test(syl)) { tone = syl.slice(-1); syl = syl.slice(0, -1); }
    var sy = Array.from(syl);
    if (light) append(col, h('span', { class: 'zy-light', style: 'grid-row:1;grid-column:1' }, '˙'));
    sy.forEach(function (s, k) { append(col, h('span', { class: 'zy-s', style: 'grid-row:' + (k + 2) + ';grid-column:1' }, s)); });
    if (tone) append(col, h('span', { class: 'zy-t', style: 'grid-row:' + (sy.length + 1) + ';grid-column:2' }, tone));
    return col;
  }
  // 把連接詞上色（句型鷹架）
  function colorConn(text, conn) {
    if (!conn || !conn.length) return document.createTextNode(text);
    var f = document.createDocumentFragment(), rest = text;
    var re = new RegExp('(' + conn.map(function (c) { return c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')');
    while (rest) {
      var m = rest.match(re);
      if (!m) { f.appendChild(document.createTextNode(rest)); break; }
      if (m.index) f.appendChild(document.createTextNode(rest.slice(0, m.index)));
      f.appendChild(h('span', { class: m[1] === conn[0] ? 'conn-a' : 'conn-b' }, m[1]));
      rest = rest.slice(m.index + m[1].length);
    }
    return f;
  }
  function blanked(text) {
    var f = document.createDocumentFragment();
    String(text).split(/(＿+)/).forEach(function (part) {
      if (/^＿+$/.test(part)) f.appendChild(h('span', { class: 'blank' }, ' '));
      else if (part) f.appendChild(document.createTextNode(part));
    });
    return f;
  }

  // ── 圖卡：images/lessonXX/語詞.webp（640×640，每張約 30 KB）──
  function picEl(lid, name, big) {
    var box = h('div', { class: 'pic' + (big ? ' big' : '') });
    var exts = ['webp', 'png', 'jpg', 'svg'], i = 0;
    var ph = function () { box.innerHTML = ''; append(box, h('div', { class: 'ph' }, h('span', {}, '🖼️'), '圖卡準備中')); };
    var tryNext = function () {
      if (i >= exts.length) { ph(); return; }
      var img = new Image();
      img.alt = '「' + name + '」圖卡';
      img.onload = function () { box.innerHTML = ''; box.appendChild(img); box.style.borderStyle = 'solid'; };
      img.onerror = tryNext;
      img.src = 'images/lesson' + lid + '/' + encodeURIComponent(name) + '.' + exts[i++];
    };
    ph(); tryNext();
    return box;
  }

  // ── 進度 ───────────────────────────────────────
  function modProg(lid, mid) {
    var p = state.progress; p[lid] = p[lid] || {}; p[lid][mid] = p[lid][mid] || {};
    return p[lid][mid];
  }
  function itemId(x) { return x.c || x.w || x.idiom || x.id || 'all'; }
  // 分組：先算要分幾組（每組最多 size 個），再平均分配，例如 15 個、每組最多 6 個 → 5-5-5
  function mkUnits(items, size) {
    return balanced(items, size).map(function (g) { return { key: g.map(itemId).join('|'), items: g }; });
  }
  // 平均分組：每組最多 size 個，不會剩下只有一兩個的最後一組
  function balanced(items, size) {
    var n = Math.ceil(items.length / size) || 1, base = Math.floor(items.length / n), extra = items.length % n;
    var out = [], at = 0;
    for (var k = 0; k < n; k++) out.push(items.slice(at, at += base + (k < extra ? 1 : 0)));
    return out;
  }
  function modStatus(lid, mid) {
    var L = LESSONS[lid], units = MODULES[mid].units(L, cfg()), prog = modProg(lid, mid);
    var done = units.filter(function (u) { return prog[u.key]; });
    var stars = done.length ? Math.round(done.reduce(function (s, u) { return s + prog[u.key].stars; }, 0) / done.length) : 0;
    return { total: units.length, done: done.length, stars: stars, complete: done.length === units.length, units: units, prog: prog };
  }

  // ════════════════════════════════════════════════
  //  題型引擎
  // ════════════════════════════════════════════════
  function qbar(i, n, label) {
    var d = h('div', { class: 'dots' });
    for (var k = 0; k < n; k++) append(d, h('i', { class: k < i ? 'done' : k === i ? 'cur' : '' }));
    return h('div', { class: 'qbar' }, (label || '第 ' + (i + 1) + '／' + n + ' 題'), d);
  }
  function nextBtn(text, fn) {
    var b = h('button', { class: 'btn btn-primary btn-block', type: 'button' }, text);
    b.addEventListener('click', fn);
    setTimeout(function () { b.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, 60);
    return b;
  }

  // 收題模式（單課小考用）：CAPTURE 是陣列時，各站的選擇題不畫出來，只把題目收集起來
  var CAPTURE = null, CAPTURE_ASK = '';

  // 選擇題：item = { prompt(), say, options[正解在第 0 個], kai, long, hint, after }
  // api.result(it, indep, promptEl)：答完一題時通知（錯題複習、單課小考用）
  function runQuiz(stage, items, api) {
    if (CAPTURE) { items.forEach(function (it) { if (!it.ask) it.ask = CAPTURE_ASK; CAPTURE.push(it); }); return; }
    var c = api.cfg, i = 0;
    function show() {
      stopSpeak(); stage.innerHTML = '';
      var it = items[i], wrong = 0, hinted = false, solved = false;
      var answer = it.options[0];
      // fixed：選項照給的順序顯示（例如「有／沒有」）
      var opts = it.fixed ? it.fixed.slice() : shuffle([answer].concat(shuffle(it.options.slice(1)).slice(0, c.options - 1)));
      var maxLen = Math.max.apply(null, opts.map(function (o) { return Array.from(o).length; }));
      var optBox = h('div', { class: 'options' + (it.long ? ' long' : '') + (it.kai && maxLen >= 3 ? ' wide' : '') });
      var hintSlot = h('div'), fb = h('div', { class: 'feedback' });
      var btns = opts.map(function (o) {
        // zyOf：選項是注音時，改成「國字＋右側注音」顯示
        var b = h('button', { class: 'opt' + (it.kai || it.zyOf ? ' kai' : ''), type: 'button', 'aria-label': o }, it.zyOf ? withZy(it.zyOf, o, true) : o);
        b.addEventListener('click', function () { choose(b, o); });
        if (it.long) append(optBox, h('div', { class: 'row' }, h('div', { style: 'flex:1' }, b), sayBtn(o)));
        else append(optBox, b);
        return b;
      });
      if (it.long) btns.forEach(function (b) { b.style.width = '100%'; });

      // 提示可以分層（hints：[{ text, on }]，由少到多）：每按一次 💡 或答錯一次，就往下一層
      var tiers = it.hints || (it.hint ? [{ text: it.hint, on: it.onHint }] : []), tier = 0;
      function showHint() {
        if (tier >= tiers.length) return false;
        var t = tiers[tier++];
        if (t.on) t.on();  // 例如：在課文上畫出關鍵句
        hintSlot.innerHTML = '';
        append(hintSlot, h('div', { class: 'hintbox' }, '💡', h('span', { style: 'flex:1' }, t.text), sayBtn(t.text)));
        if (c.autoRead || it.hints) speak(t.text);
        return true;
      }
      function reveal() { btns[opts.indexOf(answer)].classList.add('reveal'); showHint(); }
      function choose(b, o) {
        if (solved || b.disabled) return;
        if (o === answer) {
          solved = true;
          b.classList.remove('reveal'); b.classList.add('right');
          btns.forEach(function (x) { x.disabled = true; });
          var indep = wrong === 0 && !hinted;
          sfx.right(); api.record(indep);
          if (api.result) api.result(it, indep, promptEl);
          if (it.onRight) it.onRight();
          append(fb, h('div', { class: 'praise' }, pick(PRAISE)));
          if (it.after) speak(it.after);
          append(fb, nextBtn(i < items.length - 1 ? '下一題 →' : '完成 →', function () { i++; if (i < items.length) show(); else api.next(); }));
        } else {
          wrong++; b.disabled = true; b.classList.add('wrong', 'shake'); sfx.wrong();
          if (wrong >= c.wrongLimit) reveal(); else showHint();
        }
      }
      var tools = h('div', { class: 'tools' });
      if (it.say) append(tools, (function () {
        var b = h('button', { class: 'btn btn-ghost', type: 'button' }, '🔊 再聽一次');
        b.addEventListener('click', function () { speak(it.say); }); return b;
      })());
      if (c.hint) append(tools, (function () {
        var b = h('button', { class: 'btn btn-ghost', type: 'button' }, '💡 提示');
        b.addEventListener('click', function () {
          if (solved) return;
          hinted = true;
          if (showHint()) return;
          // 沒有文字提示，或已顯示過 → 拿掉一個錯的選項
          var wrongs = btns.filter(function (x, k) { return opts[k] !== answer && !x.disabled; });
          // 拿掉一個錯的選項；長選項連旁邊的喇叭整行一起藏起來
          if (wrongs.length) { var x = pick(wrongs); x.disabled = true; x.classList.add('gone'); if (it.long) x.closest('.row').classList.add('gone'); }
          else reveal();
        });
        return b;
      })());
      var promptEl = h('div', { class: 'prompt' }, it.prompt());
      // 小考、錯題複習：題目是從各站抽出來的，每題上面要說這題要做什麼（例如「找部首：這個字的部首是哪一個？」）
      var askEl = it.ask ? h('div', { class: 'q-ask' }, h('span', { style: 'flex:1' }, it.ask), sayBtn(it.ask)) : null;
      append(stage, qbar(i, items.length), askEl, promptEl, optBox, hintSlot, tools, fb);
      if (c.autoRead) speak((it.ask ? it.ask + '。' : '') + (it.say || ''));
    }
    show();
  }

  // 排順序：item = { chips[正確順序], prefill, vertical, say, conn }
  function runOrder(stage, items, api) {
    if (CAPTURE) return;
    var c = api.cfg, i = 0;
    function show() {
      stopSpeak(); stage.innerHTML = '';
      var it = items[i], pos = 0, totalMiss = 0, localMiss = 0;
      var vertical = !!it.vertical;
      var slots = h('div', { class: 'slots' + (vertical ? ' vertical' : '') });
      var pool = h('div', { class: 'pool' + (vertical ? ' vertical' : '') });
      var fb = h('div', { class: 'feedback' });
      var entries = it.chips.map(function (t, idx) {
        var chip = h('button', { class: 'chip', type: 'button' }, colorConn(t, it.conn));
        var wrap = vertical ? h('div', { class: 'row' }, h('div', { style: 'flex:1' }, chip), sayBtn(t)) : chip;
        if (vertical) chip.style.width = '100%';
        var e = { t: t, idx: idx, chip: chip, wrap: wrap };
        chip.addEventListener('click', function () { tap(e); });
        return e;
      });
      function place(e) {
        e.chip.disabled = true; e.chip.classList.remove('reveal'); e.chip.classList.add('placed');
        if (vertical) e.chip.insertBefore(h('span', { class: 'slot-num' }, String(e.idx + 1)), e.chip.firstChild);
        slots.appendChild(e.wrap);
      }
      function tap(e) {
        if (e.chip.disabled) return;
        if (e.idx === pos) {
          place(e); pos++; localMiss = 0; sfx.tap();
          askBox.innerHTML = '';  // 排好了，上一題的引導問題拿掉
          if (pos === entries.length) done();
        } else {
          totalMiss++; localMiss++;
          e.chip.classList.remove('shake'); void e.chip.offsetWidth; e.chip.classList.add('shake'); sfx.wrong();
          // 排錯時，用課文地圖說明為什麼還不是這張
          if (it.parts) {
            var want = it.parts[pos], got = it.parts[e.idx];
            say2(got.at > want.at ? '這件事在「' + got.tag + '」，前面還有「' + want.tag + '」的事喔。'
              : '這件也在「' + got.tag + '」裡。想一想，哪一件要先發生？');
          }
          if (localMiss >= c.wrongLimit) entries[pos].chip.classList.add('reveal');
        }
      }
      function done() {
        sfx.right(); api.record(totalMiss === 0);
        append(fb, h('div', { class: 'praise' }, pick(PRAISE)));
        if (it.say) { append(fb, h('div', { class: 'row', style: 'justify-content:center' }, h('span', { style: 'font-family:var(--kai);font-size:24px' }, colorConn(it.say, it.conn)), sayBtn(it.say))); speak(it.say); }
        append(fb, nextBtn(i < items.length - 1 ? '下一題 →' : '完成 →', function () { i++; if (i < items.length) show(); else api.next(); }));
      }
      var prefill = Math.min(it.prefill || 0, entries.length - 1);
      entries.slice(0, prefill).forEach(function (e) { place(e); pos++; });
      shuffle(entries.slice(prefill)).forEach(function (e) { pool.appendChild(e.wrap); });
      // 💡 提示（由少到多，每課通用）：有 parts（每張在課文地圖的哪一格）時
      //   第 1 次：下一件在課文地圖的哪一格、第幾段（回課文找）
      //   第 2 次：因果連結（剛排好的那件事，接下來因為這樣發生什麼）
      //   第 3 次：亮出下一張（示範）
      var tools = null, askBox = h('div'), hintAt = -1, hintN = 0;
      function say2(msg) {
        askBox.innerHTML = '';
        append(askBox, h('div', { class: 'hintbox' }, '💡', h('span', { style: 'flex:1' }, msg), sayBtn(msg)));
        speak(msg);
      }
      if (c.hint) {
        var hb = h('button', { class: 'btn btn-ghost', type: 'button' }, '💡 提示');
        hb.addEventListener('click', function () {
          if (pos >= entries.length) return;
          totalMiss++;  // 用了提示就不算「獨立答對」
          if (hintAt !== pos) { hintAt = pos; hintN = 0; }
          hintN++;
          var p = it.parts && it.parts[pos];
          if (p && hintN === 1) {
            if (it.onPart) it.onPart(p.at);  // 課文地圖上那一格亮起來
            say2('看看課文地圖亮起來的那一格：下一件事在「' + p.tag + '」（' + p.range + '）。點它可以看課文。');
            return;
          }
          if (p && hintN === 2) {
            say2(pos > 0 ? '剛剛排好的是：「' + entries[pos - 1].t.replace(/。$/, '') + '」。因為這樣，接下來發生了什麼事？' : '故事是因為什麼事開始的？先找「原因」。');
            return;
          }
          entries[pos].chip.classList.add('reveal');
          if (p) say2('看發亮的那一張，就是下一件事。讀讀看，想想為什麼是它。');
        });
        tools = h('div', { class: 'tools' }, hb);
      }
      append(stage, qbar(i, items.length),
        h('p', { class: 'muted', style: 'margin:0 0 8px' }, vertical ? '依照發生的先後，一張一張點下去。' : '依照正確的順序，一個一個點下去。'),
        slots, pool, askBox, tools, fb);
    }
    show();
  }

  // 配對（翻開版）：pairs = [{ a:語詞, b:意思 }]
  // perRound：每回幾對（不給就依等級，並平均分回）
  function runMatch(stage, pairs, api, noun, perRound) {
    if (CAPTURE) return;
    var c = api.cfg, rounds = balanced(pairs, perRound || c.pairs), r = 0;
    function show() {
      stopSpeak(); stage.innerHTML = '';
      var set = rounds[r], sel = null, matched = 0, miss = set.map(function () { return 0; });
      var fb = h('div', { class: 'feedback' });
      var left = set.map(function (p, k) {
        var t = h('button', { class: 'tile w', type: 'button' }, p.a);
        t.addEventListener('click', function () {
          if (t.disabled) return;
          left.forEach(function (x) { x.classList.remove('sel'); });
          rightTiles.forEach(function (x) { x.el.classList.remove('reveal'); });
          sel = k; t.classList.add('sel'); speak(p.a);
          if (miss[k] >= c.wrongLimit) rightFor(k).el.classList.add('reveal');
        });
        return t;
      });
      var rightTiles = shuffle(set.map(function (p, k) { return { p: p, k: k }; })).map(function (o) {
        o.el = h('button', { class: 'tile', type: 'button', style: 'flex:1' }, o.p.b);
        o.el.addEventListener('click', function () { tapRight(o); });
        o.wrap = h('div', { class: 'row' }, o.el, sayBtn(o.p.b));
        return o;
      });
      function rightFor(k) { return rightTiles.find(function (o) { return o.k === k; }); }
      function tapRight(o) {
        if (o.el.disabled) return;
        if (sel == null) { toast('先點左邊的' + (noun || '語詞')); left.forEach(function (x) { if (!x.disabled) { x.classList.remove('shake'); void x.offsetWidth; x.classList.add('shake'); } }); return; }
        if (o.k === sel) {
          var cls = 'pair-' + (matched % 6);
          [left[sel], o.el].forEach(function (x) { x.disabled = true; x.classList.remove('sel', 'reveal'); x.classList.add('done', cls); });
          sfx.right(); api.record(miss[sel] === 0); matched++; sel = null;
          if (matched === set.length) finish();
        } else {
          miss[sel]++; o.el.classList.remove('shake'); void o.el.offsetWidth; o.el.classList.add('shake'); sfx.wrong();
          if (miss[sel] >= c.wrongLimit) rightFor(sel).el.classList.add('reveal');
        }
      }
      function finish() {
        append(fb, h('div', { class: 'praise' }, pick(PRAISE)));
        append(fb, nextBtn(r < rounds.length - 1 ? '下一回 →' : '完成 →', function () { r++; if (r < rounds.length) show(); else api.next(); }));
      }
      append(stage, qbar(r, rounds.length, '第 ' + (r + 1) + '／' + rounds.length + ' 回'),
        h('p', { class: 'muted', style: 'margin:0 0 10px' }, '先點左邊的' + (noun || '語詞') + '，再點右邊對應的意思。'),
        h('div', { class: 'match' }, h('div', { class: 'col' }, left), h('div', { class: 'col' }, rightTiles.map(function (o) { return o.wrap; }))),
        fb);
    }
    show();
  }

  // 翻牌記憶（等級 3）
  function runMemory(stage, pairs, api, noun) {
    if (CAPTURE) return;
    var c = api.cfg, rounds = balanced(pairs, c.pairs), r = 0;
    function show() {
      stopSpeak(); stage.innerHTML = '';
      var set = rounds[r], open = [], matched = 0, fails = 0, busy = false;
      var fb = h('div', { class: 'feedback' });
      var cards = shuffle([].concat.apply([], set.map(function (p, k) {
        return [{ k: k, t: p.a, w: true }, { k: k, t: p.b, w: false }];
      })));
      var grid = h('div', { class: 'memory' });
      cards.forEach(function (cd) {
        cd.el = h('button', { class: 'mem', type: 'button', 'aria-label': '翻牌' }, '？');
        cd.el.addEventListener('click', function () { flip(cd); });
        grid.appendChild(cd.el);
      });
      function faceUp(cd) { cd.el.textContent = cd.t; cd.el.classList.add('up'); if (cd.w) cd.el.classList.add('w'); cd.el.setAttribute('aria-label', cd.t); }
      function faceDown(cd) { cd.el.textContent = '？'; cd.el.classList.remove('up', 'w'); }
      function flip(cd) {
        if (busy || cd.done || open.indexOf(cd) >= 0) return;
        faceUp(cd); speak(cd.t); sfx.tap(); open.push(cd);
        if (open.length < 2) return;
        var a = open[0], b = open[1];
        if (a.k === b.k) {
          a.done = b.done = true; var cls = 'pair-' + (matched % 6);
          a.el.classList.add(cls); b.el.classList.add(cls); a.el.disabled = b.el.disabled = true;
          open = []; matched++; sfx.right();
          if (matched === set.length) {
            var indep = Math.max(0, set.length - Math.floor(fails / 2));
            for (var n = 0; n < set.length; n++) api.record(n < indep);
            append(fb, h('div', { class: 'praise' }, pick(PRAISE)));
            append(fb, nextBtn(r < rounds.length - 1 ? '下一回 →' : '完成 →', function () { r++; if (r < rounds.length) show(); else api.next(); }));
          }
        } else {
          fails++; busy = true;
          setTimeout(function () { faceDown(a); faceDown(b); open = []; busy = false; }, 1300);
        }
      }
      append(stage, qbar(r, rounds.length, '第 ' + (r + 1) + '／' + rounds.length + ' 回'),
        h('p', { class: 'muted', style: 'margin:0 0 10px' }, '翻開兩張牌，找出「' + (noun || '語詞') + '」和它的「意思」。'), grid, fb);
    }
    show();
  }

  // 字卡／詞卡：每張都點過才能下一步（等級 3 可直接下一步）
  function runCards(stage, items, api, build, wide) {
    if (CAPTURE) return;
    if (wide) build.wide = true;
    var c = api.cfg, seen = 0;
    var grid = h('div', { class: items.length && build.wide ? '' : 'card-grid', style: build.wide ? 'display:grid;gap:14px' : '' });
    var status = h('p', { class: 'muted', style: 'text-align:center;margin:12px 0 0' });
    var go = h('button', { class: 'btn btn-primary btn-block', type: 'button', style: 'margin-top:10px' }, '我都看過了，下一步 →');
    go.addEventListener('click', function () { api.next(); });
    function upd() {
      var left = items.length - seen;
      status.textContent = left > 0 ? '還有 ' + left + ' 張卡沒有點過喔！' : '全部都看過了，好棒！';
      go.disabled = left > 0 && c.level < 3;
    }
    items.forEach(function (it) {
      var card = build(it);
      card.el.classList.add('flash'); append(card.el, h('span', { class: 'check' }, '✔'));
      var mark = function () { if (!card.el.classList.contains('seen')) { card.el.classList.add('seen'); seen++; upd(); } };
      card.el.addEventListener('click', function () { mark(); speak(card.say); });
      card.el.querySelectorAll('.say').forEach(function (b) { b.addEventListener('click', mark); });
      grid.appendChild(card.el);
    });
    upd();
    append(stage, grid, status, go);
  }

  // 步驟包裝
  function step(title, kind, run) { return { title: title, kind: kind, run: run }; }

  // ════════════════════════════════════════════════
  //  各模組
  // ════════════════════════════════════════════════
  // 教育百科（教育部教育雲）
  var PEDIA = 'https://pedia.cloud.edu.tw';
  function pediaLink(title, label) {
    var a = h('a', { class: 'pedia', href: PEDIA + '/Entry/Detail?title=' + encodeURIComponent(title), target: '_blank', rel: 'noopener', 'aria-label': '在教育百科查「' + title + '」（開新視窗）' }, label || '📖 教育百科');
    a.addEventListener('click', function (e) { e.stopPropagation(); });
    return a;
  }
  // 雄筆順（顏國雄老師）：本課生字的筆順、部件上色、部件拼圖
  function strokeLink(L, chars) {
    return 'https://gsyan888.github.io/html5_fun/html5_stroke_parts/html5_stroke_parts.html?by=gsyan&words=' + encodeURIComponent((chars || L.chars).map(function (x) { return x.c; }).join(''));
  }
  function radicalLabel(ch) { return ch.rform ? ch.rform + '（' + ch.radical + '）' : ch.radical; }

  // ── 改錯字（認識生字）：① 點出寫錯的字（等級 1 先標好）② 選出正確的生字 ③ 說明（部首的意思）──
  //    選項：正確的生字＋句子裡的錯字＋本課其他生字（依等級 2／3／4 個）
  function runFix(stage, items, L, api) {
    if (CAPTURE) return;
    var c = api.cfg, i = 0;
    function show() {
      stopSpeak(); stage.innerHTML = '';
      var ch = items[i], F = L.charParts[ch.c].fix, chars = Array.from(F.s), at = chars.indexOf(F.w);
      var found = c.level === 1, miss = 0, hinted = false, solved = false;
      var sent = h('div', { class: 'fx-sent' }), fb = h('div', { class: 'feedback' }), optBox = h('div'), tools = h('div', { class: 'tools' });
      var ask = h('div', { class: 'sub', style: 'text-align:center' });
      function drawSent() {
        sent.innerHTML = '';
        chars.forEach(function (x, k) {
          var punct = /[，。、！？：；「」]/.test(x);
          var b = h(punct ? 'span' : 'button', { type: 'button', class: 'fx-c' + (punct ? ' p' : '') + (k === at && found ? (solved ? ' fixed' : ' wrong') : '') }, k === at && solved ? ch.c : x);
          if (!punct) b.addEventListener('click', function () { tapChar(k, b); });
          // 標點黏在前一個字後面，換行時不會跑到行首
          if (punct && sent.lastChild) { var prev = sent.lastChild; if (!prev.classList.contains('fx-g')) { var g = h('span', { class: 'fx-g' }); sent.replaceChild(g, prev); g.appendChild(prev); prev = g; } prev.appendChild(b); }
          else sent.appendChild(b);
        });
      }
      function say(m, icon) { fb.innerHTML = ''; append(fb, h('div', { class: 'hintbox' }, icon || '💡', h('span', { style: 'flex:1' }, m), sayBtn(m))); speak(m); }
      function tapChar(k, b) {
        if (found || solved) return;
        if (k === at) { found = true; sfx.tap(); drawSent(); fb.innerHTML = ''; showOpts(); return; }
        miss++; sfx.wrong(); b.classList.add('shake'); setTimeout(function () { b.classList.remove('shake'); }, 400);
        if (miss >= 2) { found = true; drawSent(); say('錯的字在這裡，它被圈起來了。'); showOpts(); }
        else say('這個字沒有寫錯，再找找看。');
      }
      function showOpts() {
        ask.textContent = '「' + F.w + '」寫錯了，要改成哪一個字？';
        var n = { 1: 2, 2: 3, 3: 4 }[c.level] || 3;
        var others = shuffle(L.chars.map(function (x) { return x.c; }).filter(function (x) { return x !== ch.c && x !== F.w; }));
        var opts = shuffle([ch.c, F.w].concat(others).slice(0, n));
        if (opts.indexOf(ch.c) < 0) opts[0] = ch.c;
        optBox.innerHTML = '';
        append(optBox, h('div', { class: 'options' }, opts.map(function (o) {
          var b = h('button', { type: 'button', class: 'opt kai' }, o);
          b.addEventListener('click', function () {
            if (solved) return;
            if (o === ch.c) {
              solved = true; sfx.right(); b.classList.add('right'); drawSent();
              api.record(miss === 0 && !hinted);
              var m = '對了！' + F.h;
              fb.innerHTML = '';
              append(fb, h('div', { class: 'hintbox' }, '✅', h('span', { style: 'flex:1' }, m), sayBtn(m)),
                nextBtn(i < items.length - 1 ? '下一題 →' : '完成 →', function () { i++; if (i < items.length) show(); else api.next(); }));
              speak(m);
            } else {
              miss++; sfx.wrong(); b.disabled = true; b.classList.add('wrong');
              say(o === F.w ? '「' + F.w + '」就是寫錯的字，換一個。' : F.h);
            }
          });
          return b;
        })));
      }
      if (c.hint) {
        var hb = h('button', { class: 'btn btn-ghost', type: 'button' }, '💡 提示');
        hb.addEventListener('click', function () {
          hinted = true;
          if (!found) { found = true; drawSent(); showOpts(); say('錯的字被圈起來了。'); }
          else say(F.h);
        });
        tools.appendChild(hb);
      }
      ask.textContent = found ? '' : '哪一個字寫錯了？點它。';
      append(stage, qbar(i, items.length), h('div', { class: 'card fx-card' }, ask, sent, optBox), tools, fb);
      drawSent();
      if (found) showOpts();
      speak(c.level === 1 ? '圈起來的字寫錯了，要改成哪一個字？' : '句子裡有一個字寫錯了，找出來，點它。');
    }
    show();
  }

  // ── 拆字解說（認識生字）：部件 ＋ 部件 → 字；意思部件綠色、念法部件藍色；點卡片時部件合起來，iPad 念解說 ──
  function radPart(L, ch) { var P = (L.charParts || {})[ch.c]; return P && P.parts.find(function (x) { return x.r; }); }
  var PART_TYPE = { xs1: '形聲字', xs2: '形聲字', hy: '會意字', xx: '象形字', kj: '口訣記法' };
  function partsCard(L, ch, P) {
    var row = h('div', { class: 'pc-row' });
    P.parts.forEach(function (x, k) {
      if (k) append(row, h('span', { class: 'pc-plus' }, '＋'));
      append(row, h('div', { class: 'pc-part ' + (x.s ? 'snd' : 'mean') }, h('b', {}, x.p),
        h('small', {}, x.s ? '念法像 ' + x.s : x.m)));
    });
    append(row, h('span', { class: 'pc-plus' }, '→'), h('div', { class: 'pc-char' }, withZy(ch.c, ch.zy, true)));
    // 字源圖：小圖放在卡片右下角，點了才放大（不佔版面）；還沒畫好就不顯示
    var thumb = null;
    if (P.pic) {
      var src = 'images/lesson' + L.id + '/' + encodeURIComponent(P.pic) + '.webp';
      thumb = h('button', { class: 'pc-thumb', type: 'button', hidden: true, 'aria-label': '看「' + ch.c + '」的圖' });
      var img = new Image(); img.alt = '';
      img.onload = function () { thumb.appendChild(img); thumb.hidden = false; };
      img.src = src;
      thumb.addEventListener('click', function (e) {
        e.stopPropagation();
        var big = new Image(); big.src = src; big.alt = '「' + ch.c + '」的圖'; big.className = 'pc-big';
        var close = h('button', { class: 'btn btn-primary btn-block', type: 'button', style: 'margin-top:10px' }, '關掉');
        var ov = modalWrap(h('div', { style: 'text-align:center' }, big, h('p', { style: 'font-size:18px;margin:8px 0 0' }, P.say), close));
        close.addEventListener('click', function () { ov.remove(); });
        speak(P.say);
      });
    }
    // 部件多（3 個以上）時，部件縮小、字換到下一行，避免一行太擠
    if (P.parts.length >= 3) row.classList.add('many');
    var el = h('div', { class: 'pc-card' + (P.pic ? ' has-pic' : ''), role: 'button', tabindex: '0' },
      h('span', { class: 'pc-type' }, PART_TYPE[P.t] || ''),
      row, thumb,
      h('div', { class: 'facts' }, h('span', { class: 'nw' }, '部首 ', h('b', {}, radicalLabel(ch))), '　', h('span', { class: 'nw' }, '筆畫 ', h('b', {}, String(ch.strokes)))),
      h('div', { class: 'wds' }, ch.words.join('、')),
      ch.poly ? h('div', { class: 'poly' }, h('span', { class: 'tag' }, '多音字'), ch.poly.map(function (p) {
        return h('div', {}, h('b', { class: 'poly-char' }, withZy(ch.c, p.zy, true)), h('div', { class: 'nw' }, p.words.join('、')));
      })) : null);
    // 點卡片：部件一個一個亮起來再合成（動畫），同時念解說
    el.addEventListener('click', function () { el.classList.remove('go'); void el.offsetWidth; el.classList.add('go'); });
    return { el: el, say: P.say + '可以造詞：' + ch.words.join('、') };
  }

  // ════════════════════════════════════════════════
  //  自己造句：打字或用說的。用「規則」檢查句型結構（連接詞、順序、每一段有沒有寫），
  //  幫忙補標點後念一遍；意思通不通順電腦判斷不了，句子會存起來給老師看（老師設定頁）。
  // ════════════════════════════════════════════════
  var HALF_PUNCT = { ',': '，', '.': '。', '?': '？', '!': '！', ';': '；', ':': '：' };
  function cleanSentence(s) {
    return String(s || '')
      // iPad 鍵盤、語音輸入常多打的點（·•・．‧）：在句尾或標點前的去掉，句中的保留（例如人名「比爾‧蓋茲」）
      .replace(/[·•・．‧]+(?=[\s,.?!;:，。？！；：、]|$)/g, '')
      .replace(/[,.?!;:]/g, function (m) { return HALF_PUNCT[m]; })
      .replace(/\s+/g, '').replace(/([，。？！；：、])\1+/g, '$1').replace(/^[，。？！；：、]+/, '');
  }
  function hanCount(s) { return (String(s).match(/[㐀-鿿]/g) || []).length; }
  function bareText(s) { return String(s).replace(/[^㐀-鿿]/g, ''); }
  // 依序找連接詞的位置（同一個詞出現兩次也可以，例如「一邊……一邊……」）
  function findConns(s, conns) {
    var pos = [], from = 0;
    for (var i = 0; i < conns.length; i++) {
      var k = s.indexOf(conns[i], from);
      if (k < 0) return { missing: i, pos: pos };
      pos.push(k); from = k + conns[i].length;
    }
    return { pos: pos };
  }
  // 句型「雖然……可是……」→ ['雖然', '可是', '']：每個「……」是學生要寫的地方
  function patParts(p) { return p.pattern.split('……'); }
  // 不能直接用連接詞開頭、前面要先寫「誰」的句型（我先……再……、弟弟一邊……一邊……）
  var SUBJ_FIRST = ['先', '一邊', '時而', '不但', '不但沒', '不僅'];
  function needsSubject(p) { var parts = patParts(p); return parts[0] !== '' && SUBJ_FIRST.indexOf(parts[0]) >= 0; }
  function fixSentence(s, p) {
    s = cleanSentence(s);
    var conns = p.conn, f = findConns(s, conns), lead = patParts(p)[0] === '';
    if (f.missing == null) {
      for (var i = f.pos.length - 1; i >= 0; i--) {
        var k = f.pos[i];
        // 連接詞前面補逗號：第二個以後的連接詞；句型開頭是「……」時第一個也要（今天下雨，所以……）
        if (k > 0 && (i > 0 || lead) && !/[，。？！；：、「]/.test(s[k - 1])) s = s.slice(0, k) + '，' + s.slice(k);
      }
    }
    if (!/[。？！]$/.test(s)) s = s.replace(/[，、；：]+$/, '') + '。';
    return s;
  }
  function checkSentence(raw, p) {
    var s = cleanSentence(raw), conns = p.conn, parts = patParts(p);
    if (/[A-Za-z]/.test(s)) return { msg: '請用中文寫句子。' };
    if (!hanCount(s)) return { msg: '還沒有寫句子喔。' };
    if (/([㐀-鿿])\1\1/.test(s)) return { msg: '好像有字重複打了，檢查一下。' };
    var f = findConns(s, conns);
    if (f.missing != null) {
      var w = conns[f.missing];
      if (f.missing > 0 && w === conns[f.missing - 1]) return { msg: '句子裡要有兩個「' + w + '」。這個句型是「' + p.pattern + '」。' };
      if (f.missing > 0 && s.indexOf(w) >= 0) return { msg: '「' + conns[f.missing - 1] + '」要寫在「' + w + '」前面。' };
      return { msg: '句子裡要有「' + w + '」。這個句型是「' + p.pattern + '」。' };
    }
    // 要先寫主詞的句型：第一個連接詞前面要有「誰」
    if (needsSubject(p) && hanCount(s.slice(0, f.pos[0])) < 1) return { msg: '「' + conns[0] + '」前面要寫是誰（例如：我、妹妹）。' };
    // 每一段要寫的內容（至少 2 個字）
    var segs = [];
    if (parts[0] === '') segs.push({ txt: s.slice(0, f.pos[0]), where: '「' + conns[0] + '」前面' });
    for (var i = 0; i < conns.length; i++) {
      var a = f.pos[i] + conns[i].length, b = i + 1 < conns.length ? f.pos[i + 1] : s.length;
      if (i + 1 < conns.length || parts[parts.length - 1] === '') segs.push({ txt: s.slice(a, b), where: '「' + conns[i] + '」後面' });
    }
    for (var k = 0; k < segs.length; k++) if (hanCount(segs[k].txt) < 2) return { msg: segs[k].where + '要再多寫一點。' };
    if (hanCount(s) < bareText(conns.join('')).length + 5) return { msg: '句子太短了，再多寫一點。' };
    var me = bareText(s), copies = (p.models || []).concat(p.origin || []).some(function (m) { return bareText(m) === me; });
    if (copies) return { msg: '這是例句喔，換成你自己的話試試看。' };
    return { ok: true, fixed: fixSentence(s, p) };
  }
  // 🎤 用說的（瀏覽器語音辨識）；不支援的瀏覽器就不顯示，學生仍可用鍵盤上的麥克風
  var SR_CLASS = window.SpeechRecognition || window.webkitSpeechRecognition;
  function micFor(input) {
    if (!SR_CLASS) return null;
    var b = h('button', { class: 'say mic-btn', type: 'button', 'aria-label': '用說的' }, '🎤'), rec = null;
    b.addEventListener('click', function () {
      if (rec) { rec.stop(); return; }
      stopSpeak();
      var base = input.value;
      rec = new SR_CLASS(); rec.lang = 'zh-TW'; rec.interimResults = true; rec.continuous = false;
      rec.onresult = function (e) { var t = ''; for (var r = 0; r < e.results.length; r++) t += e.results[r][0].transcript; input.value = base + t; };
      rec.onerror = function (e) {
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') toast('請在瀏覽器設定裡允許使用麥克風');
        else if (e.error === 'network') toast('語音輸入要連上網路');
      };
      rec.onend = function () { rec = null; b.classList.remove('speaking'); b.textContent = '🎤'; };
      try { rec.start(); b.classList.add('speaking'); b.textContent = '⏹'; } catch (err) { rec = null; }
    });
    window.addEventListener('hashchange', function () { if (rec) { try { rec.abort(); } catch (e) { } } }, { once: true });
    return b;
  }
  function runMake(stage, p, L, api) {
    if (CAPTURE) return;
    var c = api.cfg, frame = c.level < 3, parts = patParts(p), tries = 0, done = false;
    var model = api.example || (p.models || [])[0] || (p.origin || [])[0] || '';   // api.example：看圖造句的參考句
    var inputs = [];
    function mkInput(ph) {
      var inp = h('input', { type: 'text', class: 'make-in', lang: 'zh-Hant', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'done', placeholder: ph || '' });
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') check(); });
      inputs.push(inp);
      var mic = micFor(inp);
      return h('span', { class: 'make-slot' }, inp, mic);
    }
    var box;
    if (frame) {
      // 句型框：一段一列，連接詞在左邊對齊、格子在中間、標點在右邊
      //   原本 [　　] ，
      //     但 [　　] 。
      box = h('div', { class: 'make-frame' });
      var blanks = parts.length - 1;
      // 要先寫主詞的句型：最前面加一格「誰？」
      var subjIn = null;
      if (needsSubject(p)) {
        append(box, h('span', { class: 'make-conn make-lead make-who' }, '誰？'), mkInput('例如：我、妹妹'), h('span', { class: 'make-conn make-end' }, ''));
        subjIn = inputs.pop();   // 主詞格不算在句型的空格裡
      }
      for (var bi = 0; bi < blanks; bi++) {
        var last = bi === blanks - 1;
        append(box,
          h('span', { class: 'make-conn make-lead' }, parts[bi] ? colorConn(parts[bi], p.conn) : ''),
          mkInput(bi === 0 && parts[0] === '' ? '先寫……' : '寫你的想法'),
          h('span', { class: 'make-conn make-end' }, last ? (parts[blanks] || '') + '。' : '，'));
      }
    } else {
      box = h('div', { class: 'make-free' }, mkInput('用「' + p.pattern + '」寫一個句子'));
    }
    function allIns() { return subjIn ? [subjIn].concat(inputs) : inputs; }
    function assemble() {
      if (!frame) return inputs[0].value;
      var s = subjIn ? cleanSentence(subjIn.value).replace(/[，。？！；：、]+$/, '') : '';
      parts.forEach(function (part, i) {
        if (part) s += (i > 0 ? '，' : '') + part;
        if (i < parts.length - 1) {
          var t = cleanSentence(inputs[i].value).replace(/[，。？！；：、]+$/, '');
          if (part && t.indexOf(part) === 0) t = t.slice(part.length);                       // 用說的時常把連接詞也念進去
          var nx = parts[i + 1]; if (nx && t.slice(-nx.length) === nx) t = t.slice(0, -nx.length);
          s += t;
        }
      });
      return s;
    }
    var exBox = h('div');
    function showExample() {
      if (exBox.firstChild || !model) return;
      append(exBox, h('div', { class: 'model' }, h('span', { class: 'tag' }, '例句'), h('span', {}, colorConn(model, p.conn)), sayBtn(model)));
    }
    if (c.level === 1) showExample();
    var fb = h('div', { class: 'feedback' });
    var checkBtn = h('button', { class: 'btn btn-primary btn-block', type: 'button' }, '✅ 檢查我的句子');
    checkBtn.addEventListener('click', check);
    var tools = h('div', { class: 'tools' });
    if (c.level > 1 && model) append(tools, btnTo('💡 看例句', 'btn-ghost', function () { showExample(); }));
    var recorded = false, revised = 0;
    // self：學生自評「通順」；rev：自己改過幾次；redo：重寫哪一句（老師打 ✗ 的）
    function saveMade(text) {
      var pr = state.progress; pr[L.id] = pr[L.id] || {};
      pr[L.id].made = (pr[L.id].made || []).concat([{ p: p.pattern, s: text, d: today(), lv: c.level, t: tries + 1, self: 'ok', rev: revised, redo: api.redoOf ? api.redoOf.s : undefined }]).slice(-60);
      if (api.redoOf) api.redoOf.mark = 'redone';
      save();
    }
    // 老師打 ✗ 要重寫的句子：上面先顯示原句
    if (api.redoOf) append(stage, h('div', { class: 'hintbox', style: 'margin:0 0 12px' }, '✏️',
      h('span', { style: 'flex:1' }, '老師覺得這句意思還不太通順，請重寫一次：', h('br'), h('b', {}, '「' + api.redoOf.s + '」')), sayBtn('老師覺得這句意思還不太通順，請重寫一次。' + api.redoOf.s)));
    function check() {
      if (done) return;
      var empty = inputs.every(function (x) { return !x.value.trim(); });
      var r = empty ? { msg: '還沒有寫句子喔。' } : checkSentence(assemble(), p);
      fb.innerHTML = '';
      if (!r.ok) {
        tries++; sfx.wrong();
        append(fb, h('div', { class: 'hintbox' }, '💡', h('span', { style: 'flex:1' }, r.msg), sayBtn(r.msg)));
        if (c.autoRead) speak(r.msg);
        if (tries >= 2) {
          showExample();
          append(fb, btnTo('先跳過，下一步 →', 'btn-ghost', function () {
            done = true; api.record(false);
            if (api.redoOf) { api.redoOf.skip = today(); save(); }   // 重寫的句子今天先跳過，明天再出現
            api.next();
          }));
        }
        return;
      }
      // 結構通過 → 念一遍 → 學生自己判斷意思通不通順（後設認知）；要改就回到格子裡改
      done = true; sfx.right();
      if (!recorded) { recorded = true; api.record(tries === 0); }
      allIns().forEach(function (x) { x.disabled = true; });
      checkBtn.disabled = true;
      var raw = cleanSentence(assemble()), changed = !frame && raw !== r.fixed;
      // 電腦只檢查結構，還沒有老師批改，所以不說「正確」
      var okBtn = h('button', { class: 'btn btn-primary self-btn', type: 'button' }, '👍 通順，送給老師');
      var editBtn = h('button', { class: 'btn btn-ghost self-btn', type: 'button' }, '✏️ 我要改改看');
      var selfQ = '念念看，這個句子的意思通順嗎？通順就送給老師批改。';
      append(fb, h('div', { class: 'card made-card' }, h('div', { class: 'muted', style: 'font-size:16px' }, changed ? '我幫你加上了標點符號，念一遍：' : '你的句子：'),
          h('div', { class: 'row', style: 'justify-content:center' }, h('span', { class: 'made-text' }, colorConn(r.fixed, p.conn)), sayBtn(r.fixed))),
        h('div', { class: 'self-check' },
          h('div', { class: 'row', style: 'justify-content:center' }, h('b', {}, selfQ), sayBtn(selfQ)),
          h('div', { class: 'self-btns' }, okBtn, editBtn)));
      speak(r.fixed + '。' + selfQ);
      okBtn.addEventListener('click', function () {
        saveMade(r.fixed); sfx.right();
        fb.querySelector('.self-check').remove();
        var sent = '📮 已經送出，等老師批改。';
        append(fb, h('div', { class: 'row', style: 'justify-content:center;margin:4px 0' }, h('b', {}, sent), sayBtn(sent)), nextBtn('完成 →', api.next));
        speak(sent);
      });
      editBtn.addEventListener('click', function () {
        revised++; done = false; fb.innerHTML = '';
        allIns().forEach(function (x) { x.disabled = false; });
        checkBtn.disabled = false;
        var tip = '改好了再按「檢查我的句子」。想一想：前後兩段的意思有沒有接得上？';
        append(fb, h('div', { class: 'hintbox' }, '✏️', h('span', { style: 'flex:1' }, tip), sayBtn(tip)));
        if (c.autoRead) speak(tip);
        if (allIns()[0]) allIns()[0].focus();
      });
    }
    append(stage,
      h('p', { class: 'muted', style: 'margin:0 0 6px' }, frame ? '在空格裡寫上你的想法，句子就完成了。' : '用「' + p.pattern + '」寫一個完整的句子。'),
      h('p', { class: 'muted', style: 'margin:0 0 12px;font-size:16px' }, '可以打字，也可以按 🎤 用說的（或用鍵盤上的麥克風）。'),
      box, exBox, h('div', { style: 'margin-top:14px' }, checkBtn), tools, fb);
    setTimeout(function () { if (allIns()[0]) allIns()[0].focus(); }, 80);
  }

  var MODULES = {
    chars: {
      name: '認識生字', icon: '✏️', desc: function (L) { return L.charParts ? '拆字看一看、聽音選字、改錯字' : '看字卡、聽音選字、找部首'; }, core: true,
      units: function (L, c) { return mkUnits(L.chars, c.group); },
      steps: function (L, unit, c) {
        var items = unit.items;
        return [
          step(L.charParts ? '拆字看一看：點每一張卡，聽聽這個字是怎麼組成的。' : '看字卡：點每一張卡，聽聽看怎麼念。', 'cards', function (stage, api) {
            runCards(stage, items, api, function (ch) {
              var P = (L.charParts || {})[ch.c];
              if (P) return partsCard(L, ch, P);
              var el = h('div', { role: 'button', tabindex: '0' },
                h('div', { class: 'hanzi' }, withZy(ch.c, ch.zy, true)),   // 生字卡一定顯示注音（學生字要知道怎麼念），不受注音開關影響
                h('div', { class: 'facts' }, h('span', { class: 'nw' }, '部首 ', h('b', {}, radicalLabel(ch))), '　', h('span', { class: 'nw' }, '筆畫 ', h('b', {}, String(ch.strokes)))),
                h('div', { class: 'wds' }, ch.words.join('、')),
                ch.poly ? h('div', { class: 'poly' }, h('span', { class: 'tag' }, '多音字'), ch.poly.map(function (p) {
                  return h('div', {}, h('b', { class: 'poly-char' }, withZy(ch.c, p.zy, true)), h('div', { class: 'nw' }, p.words.join('、')));
                })) : null,
                pediaLink(ch.c));
              var polySay = ch.poly ? '。這是多音字，還有另一個念法：' + ch.poly.map(function (p) { return p.words.join('、'); }).join('；') : '';
              return { el: el, say: ch.c + '，' + ch.cue + '。部首是' + ch.radical + '，一共' + ch.strokes + '畫。可以造詞：' + ch.words.join('、') + polySay };
            }, !!L.charParts);   // 拆字卡比較寬，一張一列
          }),
          step('聽音選字：按喇叭聽聲音，找出正確的字。', 'quiz', function (stage, api) {
            runQuiz(stage, shuffle(items).map(function (ch) {
              var w = ch.cue.split('的')[0];
              var hintW = w.replace(ch.c, '＿');
              return {
                say: ch.cue, kai: true,
                options: [ch.c].concat(shuffle(L.chars.filter(function (x) { return x.c !== ch.c; }).map(function (x) { return x.c; }))),
                hint: '提示：「' + hintW + '」的空格',
                after: ch.cue,
                prompt: function () {
                  var b = h('button', { class: 'listen-btn', type: 'button', 'aria-label': '聽題目', 'data-say': ch.cue }, '🔊');
                  b.addEventListener('click', function () { speak(ch.cue, b); });
                  return h('div', {}, b, c.level === 1 ? h('div', { class: 'sentence', style: 'margin-top:10px' }, blanked(hintW)) : h('div', { class: 'sub' }, '點喇叭可以再聽一次'));
                }
              };
            }), api);
          }),
          // 有改錯字資料：找出句子裡寫錯的字，改成本課生字（提示用部首的意思）
          L.charParts && items.some(function (ch) { return (L.charParts[ch.c] || {}).fix; }) ? step('改錯字：句子裡有一個字寫錯了，找出來，改成正確的字。', 'quiz', function (stage, api) {
            runFix(stage, shuffle(items.filter(function (ch) { return (L.charParts[ch.c] || {}).fix; })), L, api);
          }) :
          // 有拆字資料：部首連同它的意思一起選（部件意義化）
          L.charParts ? step('部首的意思：這個字的部首是哪一個？跟什麼有關？', 'quiz', function (stage, api) {
            var lab = function (ch) { var r = radPart(L, ch); return r ? r.p + '（' + r.m + '）' : radicalLabel(ch); };
            var all = uniq(L.chars.map(lab));
            runQuiz(stage, shuffle(items).map(function (ch) {
              var ans = lab(ch), P = L.charParts[ch.c] || {};
              return {
                say: ch.c + '，' + ch.cue + '。部首是哪一個？跟什麼有關？', kai: true,
                options: [ans].concat(shuffle(all.filter(function (r) { return r !== ans; }))),
                hint: '想一想這個字的意思，再看看字裡哪一個部件跟意思有關。',
                after: P.say || ch.c + '，部首是' + ch.radical,
                prompt: function () { return h('div', {}, h('div', { class: 'big' }, ch.c), h('div', { class: 'sub' }, ch.cue)); }
              };
            }), api);
          }) :
          step('找部首：這個字的部首是哪一個？', 'quiz', function (stage, api) {
            var allRad = uniq(L.chars.map(radicalLabel));
            runQuiz(stage, shuffle(items).map(function (ch) {
              var ans = radicalLabel(ch);
              return {
                say: ch.c + '，' + ch.cue + '，部首是哪一個？', kai: true,
                options: [ans].concat(shuffle(allRad.filter(function (r) { return r !== ans; }))),
                hint: '部首常常在字的左邊、上面、下面或外面。',
                after: ch.c + '，部首是' + ch.radical,
                prompt: function () { return h('div', {}, h('div', { class: 'big' }, ch.c), h('div', { class: 'sub' }, ch.cue)); }
              };
            }), api);
          })
        ];
      }
    },

    words: {
      name: '學會語詞', icon: '🧩', desc: '看詞卡和圖卡、配對、看意思選語詞', core: true,
      units: function (L, c) { return mkUnits(L.words, c.group); },
      steps: function (L, unit, c) {
        var items = unit.items;
        var pairs = items.map(function (w) { return { a: w.w, b: w.meaning }; });
        // 看詞卡 → 配對 → 看意思選語詞 → 翻牌（最難，只有等級 3）
        var list = [
          step('看詞卡：點每一張卡，聽語詞和意思。', 'cards', function (stage, api) {
            var build = function (w) {
              var el = h('div', { class: 'word-card', role: 'button', tabindex: '0' },
                picEl(L.id, w.w),
                h('div', { class: 'lines' },
                  h('div', { class: 'line' }, h('span', { class: 'word' }, withZy(w.w, w.zy)), sayBtn(w.say || w.w, w.w)),
                  h('div', { class: 'line' }, h('span', { class: 'meaning', style: 'flex:1' }, w.meaning), sayBtn(w.meaning)),
                  w.origin ? h('div', { class: 'line' }, h('span', { class: 'ex origin', style: 'flex:1' }, h('b', {}, '課文：'), w.origin), sayBtn(w.originSay || w.origin, w.origin)) : null,
                  h('div', { class: 'line' }, h('span', { class: 'ex', style: 'flex:1' }, '例句：' + w.example), sayBtn(w.exampleSay || w.example, w.example))));
              return { el: el, say: (w.say || w.w) + '。' + w.meaning };
            };
            build.wide = true;
            runCards(stage, items, api, build);
          }),
          step('配對遊戲：把語詞和意思配成一對。', 'game', function (stage, api) { runMatch(stage, pairs, api); }),
          step('看意思選語詞：哪一個語詞是這個意思？', 'quiz', function (stage, api) {
            runQuiz(stage, shuffle(items).map(function (w) {
              return {
                say: w.meaning, kai: true,
                options: [w.w].concat(shuffle(L.words.filter(function (x) { return x.w !== w.w; }).map(function (x) { return x.w; }))),
                after: (w.say || w.w) + '，' + (w.exampleSay || w.example),
                prompt: function () { return h('div', { class: 'sentence' }, '「' + w.meaning + '」'); }
              };
            }), api);
          })
        ];
        if (c.memory) list.push(step('翻牌遊戲：找出語詞和它的意思。', 'game', function (stage, api) { runMemory(stage, pairs, api); }));
        return list;
      }
    },

    // 短語短句：看結構（詞性上色）→ 排短語 → 選出順序正確的短語
    phrases: {
      name: '短語短句', icon: '🔗', core: true,
      // 有積木鷹架的課：示範 → 看圖一起想 → 看圖自己想；其他課還是舊的排一排、選一選
      desc: function (L) { return (L.phrases || []).some(function (p) { return p.blocks; }) ? '看老師示範、看圖組積木、自己造短語' : '認識短語短句、排一排、選一選'; },
      units: function (L) { return (L.phrases || []).map(function (p) { return { key: p.id, items: [p], label: p.model.join('') }; }); },
      steps: function (L, unit, c) {
        var p = unit.items[0];
        if (p.blocks) return blockSteps(L, p, c);  // 有積木資料的：用積木鷹架
        var K = p.kind === '短句練習' ? '短句' : '短語';
        var roleCls = function (i) { return { '動詞': 'ph-v', '名詞': 'ph-n', '形容詞': 'ph-a', '疊字詞': 'ph-a', '量詞': 'ph-q', '疊字量詞': 'ph-q' }[p.roles[i]] || 'ph-x'; };
        var colored = function (parts) { return h('span', { class: 'phrase' }, parts.map(function (t, i) { return h('span', { class: roleCls(i) }, t); })); };
        var structure = h('div', { class: 'ph-structure' }, p.roles.map(function (r, i) {
          return h('span', { class: 'ph-slot ' + roleCls(i) }, r ? '（' + r + '）' : p.model[i]);
        }));
        var structSay = p.roles.map(function (r, i) { return r || p.model[i]; }).join('，');
        // 錯的選項：把相鄰兩個詞塊對調，或頭尾對調（去掉重複、去掉和正解一樣的）
        var scramble = function (parts) {
          var right = parts.join(''), out = [];
          var swap = function (i, j) { var a = parts.slice(), t = a[i]; a[i] = a[j]; a[j] = t; return a.join(''); };
          for (var i = 0; i < parts.length - 1; i++) out.push(swap(i, i + 1));
          out.push(swap(0, parts.length - 1));
          out = uniq(out).filter(function (s) { return s !== right; });
          return [right].concat(shuffle(out).slice(0, 3));
        };
        return [
          step('認識' + K + '：看看這個' + K + '是怎麼組成的。', 'intro', function (stage, api) {
            var card = h('div', { class: 'card pattern-card' },
              h('span', { class: 'kind' }, p.kind || '短語練習'),
              h('div', { class: 'row', style: 'justify-content:center' }, h('div', { class: 'pat' }, colored(p.model)), sayBtn(p.model.join(''))),
              h('div', { class: 'row', style: 'justify-content:center' }, structure, sayBtn(structSay, '短語結構')),
              h('div', { class: 'row', style: 'justify-content:center' }, h('div', { class: 'explain' }, p.explain), sayBtn(p.explain)),
              p.examples.map(function (e) { return h('div', { class: 'model' }, colored(e), sayBtn(e.join(''))); }));
            append(stage, card, h('div', { style: 'margin-top:16px' }, nextBtn('我知道了，開始練習 →', api.next)));
          }),
          step('排' + K + '：照順序點詞塊，排成完整的' + K + '。', 'quiz', function (stage, api) {
            append(stage, h('div', { style: 'text-align:center;margin-bottom:8px' }, structure.cloneNode(true)));
            var box = h('div'); append(stage, box);
            runOrder(box, p.practice.slice(0, c.orderCount + 1).map(function (chips) {
              return { chips: chips, prefill: c.prefill, say: chips.join('') };
            }), api);
          }),
          step('選一選：哪一個' + K + '的順序是對的？', 'quiz', function (stage, api) {
            runQuiz(stage, shuffle(p.practice.concat(p.examples)).slice(0, c.orderCount + 2).map(function (parts) {
              return {
                long: true, options: scramble(parts), after: parts.join(''),
                hint: '照這個順序：' + p.roles.map(function (r, i) { return r ? '（' + r + '）' : p.model[i]; }).join(''),
                prompt: function () { return h('div', {}, structure.cloneNode(true)); }
              };
            }), api);
          })
        ];
      }
    },

    sentences: {
      name: '句型練習', icon: '🧱', desc: '看老師示範、把兩件事接起來（問關係、🎤 念一遍）、看圖造句、自己造句', core: true,
      units: function (L, c) {
        return L.sentences.filter(function (s) { return !s.flex || c.level === 3; })
          .map(function (s) { return { key: s.id, items: [s], label: s.pattern + (s.flex ? '（挑戰）' : '') }; })
          .concat(mixUnits(L, c));  // 最後一組：混合合併（這課學過的關係混在一起）
      },
      steps: function (L, unit, c) {
        if (unit.key === 'mix') return mixSteps(L, unit, c);
        var p = unit.items[0];
        if (p.combine) return combineSteps(L, p, c);  // 有句子合併資料的：用句子合併鷹架
        var list = [
          step('認識句型：聽一聽「' + p.pattern + '」怎麼用。', 'intro', function (stage, api) {
            var card = h('div', { class: 'card pattern-card' },
              h('span', { class: 'kind' }, p.kind),
              h('div', { class: 'pat' }, colorConn(p.pattern, p.conn)),
              h('div', { class: 'row', style: 'justify-content:center' }, h('div', { class: 'explain' }, p.explain), sayBtn(p.explain)),
              (p.origin || []).map(function (m) { return h('div', { class: 'model origin' }, h('span', { class: 'tag' }, '課文'), h('span', {}, colorConn(m, p.conn)), sayBtn(m)); }),
              p.models.map(function (m) { return h('div', { class: 'model' }, h('span', { class: 'tag' }, '例句'), h('span', {}, colorConn(m, p.conn)), sayBtn(m)); }));
            append(stage, card, h('div', { style: 'margin-top:16px' }, nextBtn('我知道了，開始練習 →', api.next)));
          }),
          step('排句子：照順序點詞塊，排成完整的句子。', 'quiz', function (stage, api) {
            runOrder(stage, p.order.slice(0, c.orderCount).map(function (chips) {
              return { chips: chips, prefill: c.prefill, conn: p.conn, say: chips.join('') };
            }), api);
          }),
          step('選一選：哪一個接在後面最通順？', 'quiz', function (stage, api) {
            runQuiz(stage, p.choose.map(function (q) {
              return {
                say: q.stem, long: true, options: q.options,
                hint: '想一想「' + p.pattern + '」：' + p.explain,
                after: q.stem + q.options[0],
                prompt: function () { return h('div', { class: 'sentence' }, colorConn(q.stem, p.conn), h('span', { class: 'blank' }, '    ')); }
              };
            }), api);
          })
        ];
        if (c.level >= 2) list.push(step('選連接詞：空格裡要填哪一組？', 'quiz', function (stage, api) {
          runQuiz(stage, p.connect.map(function (q) {
            var parts = q.options[0].split('／'), k = 0;
            return {
              say: q.stem, long: true, options: q.options,
              hint: '把每一組放進句子裡念念看。',
              after: q.stem.replace(/＿＿/g, function () { return parts[k++] || ''; }),
              prompt: function () { return h('div', { class: 'sentence' }, blanked(q.stem)); }
            };
          }), api);
        }));
        list.push(step(c.level < 3 ? '自己造句：在空格寫上你的想法。' : '自己造句：用「' + p.pattern + '」寫一個句子。', 'quiz', function (stage, api) {
          runMake(stage, p, L, api);
        }));
        return list;
      }
    },

    reading: {
      name: '讀懂課文', icon: '📖', core: true,
      // 說明依各課文體不同（R.task：這一課的主要活動）；還沒有課文地圖的課標「待更新」
      desc: function (L) {
        var R = L.reading || {}, U = R.unit || '段';
        if (!R.map) return '排順序、回答問題';
        return (R.wh ? '人事時地物、' : '') + '看課文地圖、一' + U + '一' + U + '讀、' + (R.task || (R.decode ? '詩句解碼' : R.sort ? '分類' : '排順序')) + '、回答問題';
      },
      pending: function (L) { return !(L.reading && L.reading.map); },
      units: function () { return [{ key: 'reading', items: [] }]; },
      steps: function (L, unit, c) {
        var R = L.reading, idx = R.eventsByLevel[c.level] || R.eventsByLevel[3], U = R.unit || '段';
        var nq = { 1: 3, 2: 4, 3: 5 }[c.level] || 5;
        var guided = [];
        // ── 人事時地物：卡片分到五格（人、事、時、地、物），分完把五格連成一句話說一說 ──
        //   提示由少到多：想一想卡片在回答哪一個問題 → 打開那一段課文、用螢光筆畫出來 → 拿掉錯的選項
        if (R.wh && R.paras) guided.push(step('人事時地物：這張卡片是人、事、時、地，還是物？', 'quiz', function (stage, api) {
          var W = R.wh, cats = [['人', '誰？'], ['事', '發生什麼事？'], ['時', '什麼時候？'], ['地', '在哪裡？'], ['物', '有什麼東西？']];
          var cards = W.cards.filter(function (cd) { return (cd.lv || 1) <= c.level; });
          var cols = {}, placed = 0, inner = h('div'), sumBox = h('div', { hidden: true });
          var board = h('div', { class: 'wh-board' }, cats.map(function (k) {
            cols[k[0]] = h('div', { class: 'sort-col' }, h('h4', {}, k[0], h('small', {}, k[1])));
            return cols[k[0]];
          }));
          append(stage, W.note ? h('div', { class: 'note', style: 'text-align:left;margin-bottom:12px' }, W.note) : null, inner, board, sumBox);
          runQuiz(inner, shuffle(cards).map(function (cd) {
            var pz = R.paras.find(function (x) { return x.no === cd.para; }), ev = null;
            return {
              say: cd.t + '。是人、事、時、地，還是物？', options: [cd.g], fixed: cats.map(function (k) { return k[0]; }), kai: true, after: cd.t,
              hints: [
                { text: '想一想：「' + cd.t + '」是在回答哪一個問題？誰？發生什麼事？什麼時候？在哪裡？有什麼東西？' },
                { text: '回課文第 ' + cd.para + ' ' + U + '找一找，看螢光筆畫起來的地方。', on: function () { if (ev) { ev.hidden = false; ev.firstChild.classList.add('show-key'); } } }
              ],
              onRight: function () {
                cols[cd.g].appendChild(h('div', { class: 'sort-card' }, cd.t));
                if (++placed === cards.length && W.say) {
                  sumBox.hidden = false;
                  append(sumBox, h('div', { class: 'wh-say' }, h('b', {}, '把人事時地物連起來說一說：'), h('div', { class: 'row' }, h('span', { style: 'flex:1' }, W.say), sayBtn(W.say))));
                }
              },
              prompt: function () {
                ev = h('div', { class: 'q-evidence', hidden: true }, readingParaEl(L.id, { no: pz.no, text: pz.text, keys: cd.keys }, false));
                return h('div', {}, h('div', { class: 'sub' }, '這張卡片是人、事、時、地，還是物？'), h('div', { class: 'sentence' }, cd.t), ev);
              }
            };
          }), api);
        }));
        // ── 帶著讀：先看課文地圖（示範），再一段一段讀、選出這段在說什麼（引導），最後才自己排順序、回答問題 ──
        if (R.map) guided.push(step('看課文地圖：這一課分成幾個部分？點每一格聽一聽。', 'cards', function (stage, api) {
          var seen = 0, total = R.map.length;
          var go = nextBtn('我看懂了，開始一' + U + '一' + U + '讀 →', api.next);
          go.disabled = true;
          var boxes = R.map.map(function (m, k) {
            var range = rangeText(R, m.paras);
            var box = h('div', { class: 'rmap-box', role: 'button', tabindex: '0' },
              h('div', { class: 'rmap-head' }, h('span', { class: 'rmap-tag' }, m.tag), h('b', {}, m.title), h('span', { class: 'rmap-range' }, range)),
              h('div', { class: 'rmap-sum' }, m.sum));
            var open = function () {
              speak(m.tag + '。' + m.title + '。' + m.sum);
              if (!box.classList.contains('seen')) { box.classList.add('seen'); seen++; if (seen >= total) go.disabled = false; }
            };
            box.addEventListener('click', open);
            box.addEventListener('keydown', function (e) { if (e.key === 'Enter') open(); });
            return box;
          });
          // 本課的課文詞語（收合）：讀課文時畫底線的詞，先在這裡看一遍
          var tws = L.textWords || [];
          var twList = tws.length ? h('details', { class: 'fold tw-list' }, h('summary', {}, '📒 課文詞語（' + tws.length + ' 個，課文裡畫底線的詞）'),
            h('div', { class: 'fold-body' }, tws.map(function (x) {
              return h('div', { class: 'tw-item' }, h('b', {}, x.w), h('span', { style: 'flex:1' }, x.meaning), sayBtn(x.w + '。' + x.meaning));
            }))) : null;
          append(stage, R.mapNote ? h('div', { class: 'note', style: 'text-align:left;margin-bottom:12px' }, R.mapNote) : null,
            h('div', { class: 'rmap' }, mapRows(R.map, boxes, 'rmap')), twList, h('div', { style: 'margin-top:14px' }, go));
        }));
        if (R.paras) guided.push(step('一' + U + '一' + U + '讀：讀完這一' + U + '，選出它在說什麼。', 'quiz', function (stage, api) {
          var sums = R.paras.map(function (p) { return p.sum; });
          runQuiz(stage, R.paras.map(function (p) {
            var el = null;
            return {
              long: true, options: [p.sum].concat(shuffle(sums.filter(function (s) { return s !== p.sum; }))),
              // 提示：直接在課文上用螢光筆畫出關鍵句（等級 1 一開始就畫好）
              hint: '看課文裡用螢光筆畫起來的句子。', after: p.sum,
              onHint: function () { if (el) el.classList.add('show-key'); },
              prompt: function () { el = readingParaEl(L.id, p, c.level === 1); return el; }
            };
          }), api);
        }));
        var theme = R.theme ? [step('想一想主旨：作者想告訴我們什麼？', 'quiz', function (stage, api) {
          runQuiz(stage, [{
            say: '作者想告訴我們什麼？', long: true, options: R.theme.options, hint: R.theme.hint, after: R.theme.options[0],
            prompt: function () { return h('div', { class: 'sentence' }, '讀完這一課，作者想告訴我們什麼道理？'); }
          }], api);
        })] : [];
        // 分類（取代排順序）：卡片屬於哪一類；下面的分類表會一格一格填滿
        //   提示由少到多：卡片裡的關鍵詞畫線＋想一想（cd.think 或 S.hint1）→ 課文地圖那一格亮起來、課文上畫出證據（S.hint2）→ 拿掉錯的選項
        //   S.hint1、S.hint2 裡的 {kw}、{range} 會換成這張卡片的關鍵詞和段落
        var sortStep = R.sort && R.map ? step('分類：' + R.sort.ask, 'quiz', function (stage, api) {
          var S = R.sort, ids = S.byLevel[c.level] || S.byLevel[3];
          // 只放這個等級的卡片會用到的類別（等級 1 可能只有兩類）
          var used = S.groups.filter(function (g, k) { return ids.some(function (i) { return S.cards[i].g === k; }); });
          var names = used.map(function (g) { return g.name; });
          var isLong = names.some(function (n) { return n.length > 4; });
          var mini = readingMiniMap(L.id, R), inner = h('div');
          var cols = S.groups.map(function (g) {
            return h('div', { class: 'sort-col', hidden: used.indexOf(g) < 0 }, h('h4', {}, g.name, h('small', {}, g.sub || R.map[g.at].title.split('：').pop())));
          });
          append(stage, mini.el, inner, h('div', { class: 'sort-board' }, cols));
          runQuiz(inner, shuffle(ids.map(function (k) { return S.cards[k]; })).map(function (cd) {
            var g = S.groups[cd.g], at = cd.at != null ? cd.at : g.at, ps = R.map[at].paras, kwEl = null;   // cd.at：這張卡片在課文地圖的哪一格（同一類分在好幾格時用）
            var range = rangeText(R, ps);
            var fill = function (t) { return t.replace(/\{kw\}/g, cd.kw).replace(/\{range\}/g, range); };
            return {
              say: cd.t, options: [g.name], fixed: names, long: isLong, after: cd.t,
              hints: [
                { text: fill(cd.think || S.hint1 || '先看卡片裡畫線的詞「{kw}」。課文哪一個部分有說到它？可以點上面的課文地圖找找看。'), on: function () { if (kwEl) kwEl.classList.add('on'); } },
                { text: fill(S.hint2 || '看課文地圖亮起來的那一格（{range}），螢光筆畫的地方說到了「{kw}」。這一格在說什麼？'), on: function () { mini.light(at, cd.keys); } }
              ],
              onRight: function () { cols[cd.g].appendChild(h('div', { class: 'sort-card' }, cd.t)); },
              prompt: function () {
                var at = cd.t.indexOf(cd.kw);
                kwEl = h('span', { class: 'skw' + (c.level === 1 ? ' on' : '') }, cd.kw);
                return h('div', {}, h('div', { class: 'sub' }, S.ask), h('div', { class: 'sentence' }, cd.t.slice(0, at), kwEl, cd.t.slice(at + cd.kw.length)));
              }
            };
          }), api);
        }) : null;
        // 詩句解碼（詩用，取代排順序）：詩裡的說法，真實世界裡是什麼？
        //   提示由少到多：想相同點（它像什麼） → 上下文線索畫底線 → 拿掉錯的選項
        var decodeStep = R.decode ? step('詩句解碼：' + R.decode.ask, 'quiz', function (stage, api) {
          var D = R.decode, ids = D.byLevel[c.level] || D.byLevel[3];
          var means = D.items.map(function (d) { return d.meaning; });
          runQuiz(stage, ids.map(function (k) {
            var d = D.items[k], pz = (R.paras || []).find(function (x) { return x.no === d.para; }), el = null;
            return {
              say: (D.q || '詩裡說「{kw}」，其實是什麼？').replace('{kw}', d.kw), long: true, after: d.meaning,
              options: [d.meaning].concat(means.filter(function (m) { return m !== d.meaning; })),
              hints: [
                { text: d.like },
                { text: '再讀讀畫底線的詩句：「' + d.ctx + '」。它是在什麼時候出現的？', on: function () { if (el) el.classList.add('show-ctx'); } }
              ],
              prompt: function () {
                el = h('div', { class: 'show-key' + (c.level === 1 ? ' show-ctx' : '') },
                  pz ? readingParaEl(L.id, { no: d.para, text: pz.text, keys: d.keys, keys2: d.ctxKeys }, true) : null);
                var qt = (D.q || '詩裡說「{kw}」，其實是什麼？').split('{kw}');
                return h('div', {}, h('div', { class: 'sentence' }, qt[0], h('mark', { class: 'kw-mark' }, d.kw), qt[1] || ''), el);
              }
            };
          }), api);
        }) : null;
        return guided.concat([
          decodeStep || sortStep || step('排順序：課文的事情，哪一件先發生？', 'quiz', function (stage, api) {
            var chips = idx.map(function (k) { return R.events[k]; });
            // 每張卡片屬於課文地圖的哪一格：提示由少到多（地圖哪一格 → 因果 → 示範），排錯時回饋也用它
            var parts = R.eventParts && R.map ? idx.map(function (k) {
              var m = R.map[R.eventParts[k]], ps = m.paras;
              return { at: R.eventParts[k], tag: m.tag, range: rangeText(R, ps) };
            }) : null;
            // 畫面上放一份小課文地圖：提示時那一格會亮起來，點一格可以看那幾段課文（回課文找）
            var mini = R.map ? readingMiniMap(L.id, R) : null, inner = h('div');
            append(stage, mini && mini.el, inner);
            runOrder(inner, [{ chips: chips, parts: parts, prefill: c.prefill, vertical: true, say: '', onPart: mini && mini.light }], api);
          }),
          step('想一想：選出正確的答案。', 'quiz', function (stage, api) {
            var mini = R.map ? readingMiniMap(L.id, R) : null, inner = h('div');
            append(stage, mini && mini.el, inner);
            runQuiz(inner, R.questions.slice(0, nq).map(function (q) {
              var pz = q.para && R.paras ? R.paras.find(function (x) { return x.no === q.para; }) : null;
              var ev = null;
              return {
                say: q.q, long: true, options: q.options, after: q.options[0],
                // 有標答案段落：提示時在題目下面打開那一段，用螢光筆畫出答案句
                hint: pz ? '答案在第 ' + q.para + ' ' + U + '，看螢光筆畫起來的句子。' : q.hint,
                onHint: pz ? function () { if (ev) { ev.hidden = false; ev.firstChild.classList.add('show-key'); } } : null,
                prompt: function () {
                  if (!pz) return h('div', { class: 'sentence' }, q.q);
                  ev = h('div', { class: 'q-evidence', hidden: true }, readingParaEl(L.id, { no: q.para, text: pz.text, keys: q.keys }, false));
                  return h('div', {}, h('div', { class: 'sentence' }, q.q), ev);
                }
              };
            }), api);
          })
        ]).concat(theme);
      }
    },

    // 字族文：先讀韻文認識一家人 → 母體字加部首組字 → 句子選字；最後一組是綜合測驗
    lookalikes: {
      name: '形近字', icon: '🔍', desc: '讀字族文、組字、句子選字', core: false,
      units: function (L) {
        return L.families.map(function (f) { return { key: f.id, items: [f], label: f.title || (f.poly ? '「' + f.base + '」一字兩音' : '「' + f.base + '」字家族') }; })
          .concat([{ key: 'mix', items: L.lookalikes, label: '綜合測驗' }]);
      },
      steps: function (L, unit, c) {
        // 把句子裡的某個字標色（多音字題用）
        var hlText = function (text, ch, zy) {
          var k = text.indexOf(ch);
          return [text.slice(0, k), h('b', { class: 'hl-char' }, zy ? withZy(ch, zy, true) : ch), text.slice(k + 1)];
        };
        var qItem = function (q) {
          if (q.poly) return {
            options: q.options, hint: q.hint, after: q.sentence, zyOf: q.hl,
            prompt: function () { return h('div', {}, h('div', { class: 'sentence' }, hlText(q.sentence, q.hl)), h('div', { class: 'sub' }, '句子裡的「' + q.hl + '」要怎麼念？')); }
          };
          var full = q.sentence.replace('＿', q.options[0]);
          return {
            say: full, kai: true, options: q.options, hint: q.hint, after: full,
            prompt: function () { return h('div', { class: 'sentence' }, blanked(q.sentence)); }
          };
        };
        var fillStep = function (title, qs) {
          return step(title, 'quiz', function (stage, api) { runQuiz(stage, shuffle(qs).map(qItem), api); });
        };
        if (unit.key === 'mix') {
          var n = { 1: 6, 2: 10 }[c.level] || L.lookalikes.length;
          return [fillStep('綜合測驗：選出正確的字或念法。', shuffle(L.lookalikes).slice(0, n))];
        }
        var f = unit.items[0];
        var famQs = L.lookalikes.filter(function (q) { return q.fam === f.id; });
        var kids = f.members.filter(function (m) { return !m.base; });
        var famChars = f.members.map(function (m) { return m.c; });
        var formula = function (m) {
          return h('span', { class: 'formula' }, h('b', {}, f.base), '＋', h('b', { class: 'part' }, m.part));
        };
        // 沒有 base 的是「形似字」（例如 乎／平）：不組字，改成看語詞選字
        var similar = !f.base;
        var readStep = step(f.poly ? '讀一讀：同一個「' + f.base + '」有兩種念法，再點每一張字卡。' : similar ? '比一比：念一念，看看哪裡不一樣，再點每一張字卡。' : '讀字族文：念一念，再點每一張字卡。', 'cards', function (stage, api) {
          var poemSay = f.members.map(function (m) { return m.line; }).join('，') + '。';
          var readAll = h('button', { class: 'btn btn-ghost', type: 'button' }, '🔊 念整首');
          readAll.addEventListener('click', function () { speak(poemSay); });
          append(stage, h('div', { class: 'card fam-poem' },
            similar ? h('div', { class: 'fam-base' }, h('span', { class: 'b' }, famChars.join('　')), h('span', {}, '長得很像'))
              : h('div', { class: 'fam-base' }, h('span', { class: 'b' }, f.poly ? f.base : withZy(f.base, f.baseZy)), h('span', {}, f.poly ? '一字兩音' : '字家族')),
            f.members.map(function (m) {
              return h('div', { class: 'fam-line' }, h('span', { style: 'flex:1' }, hlText(m.line, m.c, f.poly ? m.zy : null)), sayBtn(m.line));
            }),
            h('div', { class: 'tools', style: 'margin-top:8px' }, readAll)));
          runCards(stage, f.members, api, function (m) {
            var el = h('div', { role: 'button', tabindex: '0' },
              m.pic ? h('div', { class: 'fam-pic' }, picEl(L.id, m.pic)) : null,
              h('div', { class: 'hanzi' + (f.poly ? ' zy-strong' : '') }, withZy(m.c, m.zy, f.poly)),
              f.poly || similar ? null : h('div', { class: 'facts' }, m.base ? h('span', { class: 'formula' }, '母體字') : formula(m)),
              h('div', { class: 'wds' }, m.words.join('、')),
              h('div', { class: 'tip' }, m.tip));
            return { el: el, say: f.poly ? m.words.join('，') + '。' + m.tip : m.c + '，' + m.words[0] + '的' + m.c + '。' + m.tip };
          });
        });
        if (f.poly) {
          var zys = f.members.map(function (m) { return m.zy; });
          return [
            readStep,
            step('選念法：語詞裡的「' + f.base + '」怎麼念？', 'quiz', function (stage, api) {
              var qs = [];
              f.members.forEach(function (m) {
                m.words.forEach(function (w) {
                  qs.push({
                    options: [m.zy].concat(zys.filter(function (z) { return z !== m.zy; })), hint: m.tip, after: w, zyOf: f.base,
                    prompt: function () { return h('div', { class: 'big', style: 'font-size:72px' }, hlText(w, f.base)); }
                  });
                });
              });
              runQuiz(stage, shuffle(qs), api);
            }),
            fillStep('句子裡的念法：「' + f.base + '」在句子裡怎麼念？', famQs)
          ];
        }
        // 形似字（沒有母體字，不能組字）：比一比 → 句子選字（老師決定不做「看語詞選字」，步驟少一點）
        if (similar) return [
          readStep,
          fillStep('句子選字：空格裡要填哪一個字？', famQs)
        ];
        return [
          readStep,
          step('組字：「' + f.base + '」加上部首，會變成哪一個字？', 'quiz', function (stage, api) {
            runQuiz(stage, shuffle(kids).map(function (m) {
              return {
                say: f.base + '，加上' + m.partName + '，變成哪一個字？', kai: true,
                options: [m.c].concat(shuffle(famChars.filter(function (x) { return x !== m.c; }))),
                hint: m.tip, after: m.c + '，' + m.words[0] + '的' + m.c,
                prompt: function () { return h('div', { class: 'big', style: 'font-size:64px' }, formula(m), '＝？'); }
              };
            }), api);
          }),
          fillStep('句子選字：空格裡要填哪一個字？', famQs)
        ];
      }
    },

    idioms: {
      name: '生字變成語', icon: '🏮', desc: '看成語卡、補字、看意思選成語、配對', core: false,
      units: function (L, c) { return mkUnits(L.idioms, Math.min(6, Math.max(3, c.group))); },
      steps: function (L, unit, c) {
        var items = unit.items;
        return [
          step('看成語卡：點每一張卡，聽成語和意思。', 'cards', function (stage, api) {
            var build = function (d) {
              var el = h('div', { class: 'word-card', role: 'button', tabindex: '0' },
                picEl(L.id, d.idiom),
                h('div', { class: 'lines' },
                  h('div', { class: 'line' }, h('span', { class: 'word' }, withZy(d.idiom, d.zy)), sayBtn(d.idiom)),
                  h('div', { class: 'line' }, h('span', { class: 'meaning', style: 'flex:1' }, d.meaning), sayBtn(d.meaning)),
                  h('div', { class: 'line' }, h('span', { class: 'ex', style: 'flex:1' }, '例句：' + d.example), sayBtn(d.example))));
              return { el: el, say: d.idiom + '。' + d.meaning };
            };
            build.wide = true;
            runCards(stage, items, api, build);
          }),
          // 補字（本課生字放進成語，定期評量常考）→ 看意思選成語（有圖片提示）→ 配對（沒有圖片）
          step('補字：成語裡少了一個生字，把它找回來。', 'quiz', function (stage, api) {
            runQuiz(stage, shuffle(items).map(function (d) {
              var cs = Array.from(d.idiom); cs[d.blank] = '＿';
              return {
                say: d.meaning, kai: true, options: d.options,
                hint: '這個字是本課的生字，意思是：' + d.meaning,
                after: d.idiom,
                prompt: function () {
                  return h('div', {}, h('div', { style: 'max-width:220px;margin:0 auto 8px' }, picEl(L.id, d.idiom)),
                    h('div', { class: 'big', style: 'font-size:64px' }, blanked(cs.join(''))),
                    h('div', { class: 'sub' }, d.meaning));
                }
              };
            }), api);
          }),
          step('看意思選成語：看圖和意思，選出正確的成語。', 'quiz', function (stage, api) {
            runQuiz(stage, shuffle(items).map(function (d) {
              return {
                say: d.meaning, kai: true,
                options: [d.idiom].concat(shuffle(L.idioms.filter(function (x) { return x.idiom !== d.idiom; }).map(function (x) { return x.idiom; }))),
                after: d.idiom + '，' + d.example,
                prompt: function () {
                  return h('div', {}, h('div', { style: 'max-width:220px;margin:0 auto 8px' }, picEl(L.id, d.idiom)),
                    h('div', { class: 'sentence' }, '「' + d.meaning + '」'));
                }
              };
            }), api);
          }),
          step('配對遊戲：把成語和意思配成一對。', 'game', function (stage, api) {
            // 成語一次全部配對，不分回
            runMatch(stage, items.map(function (d) { return { a: d.idiom, b: d.meaning }; }), api, '成語', items.length);
          })
        ];
      }
    }
  };
  // 聽聽看（加練・綜合測驗）：先聽一句話（等級 2、3 只聽不看），再回答問題；提示＝顯示剛剛聽到的句子
  MODULES.listening = {
    name: '聽聽看', icon: '👂', desc: '聽一句話、回答問題（綜合測驗）', core: false,
    units: function (L) { return L.listening ? [{ key: 'listening', items: L.listening }] : []; },
    steps: function (L, unit, c) {
      var n = { 1: 5, 2: 8 }[c.level] || unit.items.length;
      return [step('聽聽看：先聽一句話，再選出正確的答案。', 'quiz', function (stage, api) {
        runQuiz(stage, shuffle(unit.items).slice(0, n).map(function (it) {
          return {
            say: it.listen + '。' + it.q, long: true, options: it.options,
            // 提示：先說這題的重點（語詞或句型），再給剛剛聽到的句子
            hint: (it.focus ? '這題的重點是「' + it.focus + '」。' : '') + '剛剛說的是：「' + it.listen + '」', after: it.listen,
            prompt: function () {
              var b = h('button', { class: 'listen-btn', type: 'button', 'aria-label': '先聽一聽', 'data-say': it.listen }, '🔊');
              b.addEventListener('click', function () { speak(it.listen, b); });
              return h('div', {}, b, h('div', { class: 'sub' }, '先聽一聽'),
                c.level === 1 ? h('div', { class: 'sentence', style: 'margin-top:8px' }, it.listen) : null,
                h('div', { class: 'row', style: 'justify-content:center;margin-top:12px' }, h('div', { class: 'sentence' }, it.q), sayBtn(it.q)));
            }
          };
        }), api);
      })];
    }
  };
  // 修辭小偵探：認識修辭（例句上色）→ 判斷是不是 → 找出比成什麼
  MODULES.rhetoric = {
    name: '修辭小偵探', icon: '🕵️', desc: '認識修辭、判斷有沒有用、找出比成什麼', core: false,
    units: function (L) { return (L.rhetoric || []).map(function (r) { return { key: r.id, items: [r], label: r.name }; }); },
    steps: function (L, unit, c) {
      var r = unit.items[0], nJ = { 1: 4, 2: 6 }[c.level] || (r.judge || []).length, nA = { 1: 3, 2: 4 }[c.level] || r.ask.length;
      // 把例句裡的詞上色：第一個藍色、第二個紅色；線索字（例如譬喻的「像、如」）加底線
      var clues = r.clueWords || ['好像', '彷彿', '像', '如', '般', '是'];
      var esc = function (s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };
      var colorHl = function (s, hl) {
        var keys = (hl || []).concat(clues);
        if (!keys.length) return s;
        var re = new RegExp('(' + keys.map(esc).join('|') + ')');
        return s.split(re).filter(Boolean).map(function (p) {
          var k = (hl || []).indexOf(p);
          return k >= 0 ? h('span', { class: k ? 'conn-a' : 'conn-b' }, p) : clues.indexOf(p) >= 0 ? h('u', { class: 'rh-clue' }, p) : p;
        });
      };
      var list = [
        step('認識修辭：看看什麼是「' + r.name + '」。', 'intro', function (stage, api) {
          var card = h('div', { class: 'card pattern-card' },
            h('span', { class: 'kind' }, '修辭'),
            h('div', { class: 'pat' }, r.name),
            h('div', { class: 'row', style: 'justify-content:center' }, h('div', { class: 'explain' }, r.explain), sayBtn(r.explain)),
            h('div', { class: 'row', style: 'justify-content:center' }, h('div', { class: 'explain' }, '🔎 ' + r.clue), sayBtn(r.clue)),
            r.examples.map(function (e) {
              return h('div', { class: 'model', style: 'flex-direction:column;gap:4px' },
                h('div', { class: 'row', style: 'justify-content:center' }, h('span', {}, colorHl(e.s, e.hl)), sayBtn(e.s)),
                h('div', { class: 'muted', style: 'font-family:var(--font);font-size:18px' }, (r.id === 'metaphor' && e.hl[1] ? e.hl[0] + ' → ' + e.hl[1] + '：' : '') + e.note));
            }));
          append(stage, card, h('div', { style: 'margin-top:16px' }, nextBtn('我知道了，開始當偵探 →', api.next)));
        })
      ];
      if (r.judge && r.judge.length) list.push(step('偵探任務一：這句話有沒有用「' + r.name + '」？', 'quiz', function (stage, api) {
          runQuiz(stage, shuffle(r.judge).slice(0, nJ).map(function (j) {
            return {
              say: j.s, long: true, options: j.yes ? ['有，是' + r.name, '沒有'] : ['沒有', '有，是' + r.name],
              fixed: ['有，是' + r.name, '沒有'],
              hint: r.judgeHint, after: j.s,
              prompt: function () { return h('div', { class: 'sentence' }, j.s); }
            };
          }), api);
        }));
      list.push(step(r.askTitle || '偵探任務二：找一找，這句話把什麼比成什麼？', 'quiz', function (stage, api) {
        runQuiz(stage, shuffle(r.ask).slice(0, nA).map(function (a) {
          return {
            say: a.s + a.q, options: a.options, hint: r.askHint, after: a.s,
            kai: a.options.every(function (o) { return o.length <= 5; }),
            long: a.options.some(function (o) { return o.length > 5; }),
            prompt: function () { return h('div', {}, h('div', { class: 'sentence' }, colorHl(a.s)), h('div', { class: 'sub' }, a.q)); }
          };
        }), api);
      }));
      return list;
    }
  };
  // 注音聽打：聽語詞，用畫面上的注音鍵盤（標準大千式排列）打出每個字的注音、按聲調，再從同音字裡選出正確的字。
  // 只能用點的（不接實體鍵盤），避免系統輸入法自動選字。題目是各課的 words（和認識語詞一樣），
  // 正確注音在 data/quiz_zy.js，選字用的同音字表在 data/zy_cands.js（都由 tools/make_quiz_zy.py 產生）
  var LINKS = window.LESSON_LINKS || {}, QUIZ_ZY = window.QUIZ_ZY || {}, ZY_CANDS = window.ZY_CANDS || {};
  var ZY_ROWS = ['ㄅㄉˇˋㄓˊ˙ㄚㄞㄢㄦ', 'ㄆㄊㄍㄐㄔㄗㄧㄛㄟㄣ', 'ㄇㄋㄎㄑㄕㄘㄨㄜㄠㄤ', 'ㄈㄌㄏㄒㄖㄙㄩㄝㄡㄥ'];
  var ZY_INI = 'ㄅㄆㄇㄈㄉㄊㄋㄌㄍㄎㄏㄐㄑㄒㄓㄔㄕㄖㄗㄘㄙ', ZY_MED = 'ㄧㄨㄩ', ZY_TONE = 'ˉˊˇˋ˙';
  var ZY_TONE_NAME = { 'ˉ': '一聲', 'ˊ': '二聲', 'ˇ': '三聲', 'ˋ': '四聲', '˙': '輕聲' };
  var CAND_N = { 1: 3, 2: 5, 3: 8 };  // 選字時列出幾個同音字
  function zyNorm(z) { return z.indexOf('˙') >= 0 ? '˙' + z.replace('˙', '') : z; }
  function runZhuyin(stage, items, api, lid) {
    if (CAPTURE) return;
    var c = api.cfg, i = 0;
    function show() {
      stopSpeak(); stage.innerHTML = '';
      var it = items[i], ans = it.zy.split(' ').map(zyNorm), chars = Array.from(it.w);
      var slots = ans.map(function () { return { s: '', tone: null, ch: null }; }), cur = 0, wrong = 0, hinted = false, solved = false;
      var picBox = h('div', { class: 'zg-pic' }), hintSlot = h('div'), fb = h('div', { class: 'feedback' });
      // 圖片：有圖才顯示（沒圖不佔位置）；等級 1、2 一開始就顯示，等級 3 要按提示
      var picShown = false, hasPic = false, img = new Image();
      img.alt = '「' + it.w + '」的圖';
      img.onload = function () { hasPic = true; picBox.appendChild(img); if (picShown || c.level < 3) { picShown = true; picBox.classList.add('on'); } };
      img.src = 'images/lesson' + lid + '/' + encodeURIComponent(it.w) + '.webp';
      function showPic() {
        if (picShown || !hasPic) return false;
        picShown = true; picBox.classList.add('on');
        return true;
      }
      function slotZy(sl) { return (sl.tone === '˙' ? '˙' : '') + sl.s + (sl.tone && sl.tone !== 'ˉ' && sl.tone !== '˙' ? sl.tone : ''); }
      function picking() { var sl = slots[cur]; return !solved && sl.tone && !sl.ch; }
      // 這個讀音的同音字：依常用程度取前幾個；注音打對時，正確的字一定在裡面
      function cands(k) {
        var z = slotZy(slots[k]), all = Array.from(ZY_CANDS[z] || ''), n = CAND_N[c.level] || 5, list = all.slice(0, n);
        if (z === ans[k] && list.indexOf(chars[k]) < 0) list[Math.min(n, all.length) - 1] = chars[k];
        return list;
      }
      var slotBox = h('div', { class: 'zg-slots' }), candBox = h('div', { class: 'zg-cands' });
      function draw() {
        slotBox.innerHTML = '';
        slots.forEach(function (sl, k) {
          var han = sl.ch ? h('span', { class: 'zg-han got' }, sl.ch) : h('span', { class: 'zg-han' }, c.level === 1 ? chars[k] : '？');
          var b = h('button', { type: 'button', class: 'zg-slot' + (k === cur && !solved ? ' cur' : '') + (sl.bad ? ' bad' : '') + (sl.ok ? ' ok' : ''), 'aria-label': '第 ' + (k + 1) + ' 個字' },
            han, h('span', { class: 'zg-zy' }, slotZy(sl) ? zyColumn(slotZy(sl)) : ''));
          b.addEventListener('click', function () { if (!solved) { cur = k; if (slots[k].tone) slots[k].ch = null; draw(); } });
          slotBox.appendChild(b);
        });
        candBox.innerHTML = '';
        if (!picking()) { candBox.classList.remove('on'); return; }
        candBox.classList.add('on');
        var list = cands(cur);
        if (!list.length) {
          append(candBox, h('div', { class: 'zg-none' }, '找不到念「' + slotZy(slots[cur]) + '」的字，檢查一下注音，按 ⌫ 改改看。'));
          return;
        }
        append(candBox, h('div', { class: 'zg-cands-t' }, '選字：'));
        list.forEach(function (ch) {
          var b = h('button', { type: 'button', class: 'zg-cand' + (slots[cur].showAns && ch === chars[cur] ? ' reveal' : '') }, ch);
          b.addEventListener('click', function () { choose(ch); });
          candBox.appendChild(b);
        });
      }
      // 下一個要做的字：注音或選字還沒完成的，或上次對答案錯的
      function nextTodo() {
        for (var k = 0; k < slots.length; k++) { var j = (cur + 1 + k) % slots.length, sl = slots[j]; if (!sl.tone || !sl.ch || sl.bad) return j; }
        return -1;
      }
      function choose(ch) {
        sfx.tap();
        var sl = slots[cur];
        sl.ch = ch; sl.bad = false; sl.showAns = false;
        var nx = nextTodo();
        if (nx < 0) { draw(); check(); return; }  // 全部完成就自動對答案
        cur = nx;
        draw();
      }
      function press(key) {
        if (solved) return;
        var sl = slots[cur];
        if (key === '⌫') {
          sfx.tap(); sl.bad = false;
          if (sl.ch) sl.ch = null;
          else if (sl.tone) sl.tone = null;
          else if (sl.s) sl.s = sl.s.slice(0, -1);
          else if (cur > 0) { cur--; slots[cur].ch = null; slots[cur].bad = false; }
        } else if (ZY_TONE.indexOf(key) >= 0) {
          if (!sl.s) return;
          sfx.tap(); sl.tone = key; sl.ch = null; sl.bad = false;  // 按完聲調就出現同音字讓你選
        } else {
          if (picking()) return;  // 先選字，才能打下一個字
          if (sl.tone) {  // 這個字已經完成：跳到下一個還沒打的字
            var n2 = nextTodo();
            if (n2 < 0 || slots[n2].s) return;
            cur = n2; sl = slots[cur];
          }
          if (sl.s.length >= 3) return;
          sfx.tap(); sl.bad = false; sl.s += key;
        }
        draw();
      }
      function check() {
        var bad = 0;
        slots.forEach(function (sl, k) { sl.bad = slotZy(sl) !== ans[k] || sl.ch !== chars[k]; if (sl.bad) bad++; });
        if (!bad) {
          solved = true; slots.forEach(function (sl) { sl.ok = true; });
          draw(); sfx.right(); api.record(wrong === 0 && !hinted);
          append(fb, h('div', { class: 'praise' }, pick(PRAISE)));
          speak(it.w);
          append(fb, nextBtn(i < items.length - 1 ? '下一題 →' : '完成 →', function () { i++; if (i < items.length) show(); else api.next(); }));
          return;
        }
        wrong++; sfx.wrong();
        // 注音對、只是字選錯：直接重新選字
        slots.forEach(function (sl, k) { if (sl.bad && slotZy(sl) === ans[k]) sl.ch = null; });
        cur = slots.findIndex(function (sl) { return sl.bad; });
        draw();
        hintSlot.innerHTML = '';
        if (wrong >= c.wrongLimit) {
          // 標出正確答案，照著再做一次
          append(hintSlot, h('div', { class: 'hintbox' }, '💡', h('span', { style: 'flex:1' }, '正確答案：', h('span', { class: 'zg-ans' }, withZy(it.w, it.zy, true)), '　紅色的字，照著再做一次。')));
          showPic();
        } else {
          append(hintSlot, h('div', { class: 'hintbox' }, '💡', h('span', { style: 'flex:1' }, '紅色的字不對（注音或選的字），再聽一次、改改看。')));
          speak(it.w);
        }
      }
      // 提示：先顯示圖片（有圖的話）；再來每按一次補上目前這個字的下一個符號、聲調；注音對了就標出要選的字
      function hint() {
        if (solved) return;
        hinted = true;
        speak(it.w);
        if (showPic()) return;
        var sl = slots[cur], a = ans[cur], body = a.replace('˙', '').replace(/[ˊˇˋ]$/, '');
        if (sl.tone && slotZy(sl) === a) { if (sl.ch !== chars[cur]) { sl.ch = null; sl.showAns = true; } draw(); return; }
        if (sl.tone || sl.s !== body.slice(0, sl.s.length)) { sl.s = ''; sl.tone = null; sl.ch = null; }
        if (sl.s.length < body.length) sl.s = body.slice(0, sl.s.length + 1);
        else { sl.tone = a.indexOf('˙') >= 0 ? '˙' : (/[ˊˇˋ]$/.test(a) ? a.slice(-1) : 'ˉ'); sl.showAns = true; }
        draw();
      }
      // 鍵盤：標準注音鍵盤（大千式）的排列，空白鍵是一聲
      function key(k) {
        var kind = ZY_TONE.indexOf(k) >= 0 ? 'tone' : ZY_INI.indexOf(k) >= 0 ? 'ini' : ZY_MED.indexOf(k) >= 0 ? 'med' : 'fin';
        var b = h('button', { type: 'button', class: 'zg-key ' + kind, 'aria-label': ZY_TONE_NAME[k] || k },
          kind === 'tone' ? [h('span', { class: 'zg-tmark' }, k), h('small', {}, ZY_TONE_NAME[k])] : k);
        b.addEventListener('click', function () { press(k); });
        return b;
      }
      var kb = h('div', { class: 'zg-kb' });
      ZY_ROWS.forEach(function (row, r) {
        var line = h('div', { class: 'zg-row r' + r });
        Array.from(row).forEach(function (k) { line.appendChild(key(k)); });
        if (r === 0) {
          var del = h('button', { type: 'button', class: 'zg-key del', 'aria-label': '刪除' }, '⌫');
          del.addEventListener('click', function () { press('⌫'); });
          line.appendChild(del);
        }
        kb.appendChild(line);
      });
      var space = h('button', { type: 'button', class: 'zg-key tone space', 'aria-label': '一聲（空白鍵）' }, h('small', {}, '一聲（空白鍵）'));
      space.addEventListener('click', function () { press('ˉ'); });
      kb.appendChild(h('div', { class: 'zg-row' }, space));

      var play = h('button', { class: 'btn btn-primary zg-play', type: 'button' }, '🔊 聽語詞');
      play.addEventListener('click', function () { speak(it.w, play); });
      var tools = h('div', { class: 'tools' });
      if (c.hint) {
        var hb = h('button', { class: 'btn btn-ghost', type: 'button' }, '💡 提示');
        hb.addEventListener('click', hint);
        tools.appendChild(hb);
      }
      append(stage, qbar(i, items.length), h('div', { class: 'zg-top' }, picBox, h('div', { class: 'zg-main' }, play, slotBox)),
        candBox, hintSlot, kb, tools, fb);
      draw();
      setTimeout(function () { speak(it.w, play); }, 300);
    }
    show();
  }
  // ════════════════════════════════════════════════
  //  識字讀詞：看國字念出語詞（不給注音），用瀏覽器語音辨識比對讀音，電腦自己判斷
  //  （和朗讀挑戰一樣：同音字算對，聲調不對會提醒）。提示只有「🖼️ 看圖」，看了就不算獨立答對。
  // ════════════════════════════════════════════════
  function runSayWord(stage, items, api, lid) {
    if (CAPTURE) return;
    var i = 0;
    function show() {
      stopSpeak(); stage.innerHTML = '';
      var it = items[i], zs = it.zy.split(' '), chars = Array.from(it.w), tries = 0, usedPic = false, solved = false, rec = null;
      var targets = chars.map(function (ch, k) { return { c: ch, zy: zs[k] || '', bare: bareZy(zs[k] || '') }; });
      var word = h('div', { class: 'sw-word' });
      function drawWord(res) {
        word.innerHTML = '';
        chars.forEach(function (ch, k) {
          append(word, h('span', { class: 'sw-c' + (res ? (res[k] === 'ok' ? ' ok' : res[k] === 'tone' ? ' tone' : ' miss') : '') }, ch));
        });
      }
      drawWord();
      var heard = h('div', { class: 'sw-heard muted' }, '　');
      var fb = h('div', { class: 'feedback' }), tools = h('div', { class: 'tools' });
      var mic = h('button', { class: 'btn btn-primary sw-mic', type: 'button' }, '🎤 按我，念出來');
      // 圖片提示：有這個語詞的圖才出現按鈕
      var picBox = h('div', { class: 'zg-pic sw-pic' });
      var picBtn = h('button', { class: 'btn btn-ghost', type: 'button', hidden: true }, '🖼️ 看圖提示');
      var img = new Image();
      img.alt = '「' + it.w + '」的圖';
      img.onload = function () { picBox.appendChild(img); if (!solved) picBtn.hidden = false; };
      img.src = 'images/lesson' + lid + '/' + encodeURIComponent(it.w) + '.webp';
      picBtn.addEventListener('click', function () { usedPic = true; picBox.classList.add('on'); picBtn.hidden = true; });
      function next() { i++; if (i < items.length) show(); else api.next(); }
      function pass(res) {
        solved = true; drawWord(res); mic.hidden = true; picBtn.hidden = true;
        api.record(tries === 0 && !usedPic); sfx.right();
        var toneAt = res.map(function (r, k) { return r === 'tone' ? chars[k] : null; }).filter(Boolean);
        var m = pick(PRAISE) + (toneAt.length ? '「' + toneAt.join('、') + '」的聲調再注意一下。' : '');
        picBox.classList.add('on');
        fb.innerHTML = '';
        append(fb, h('div', { class: 'row', style: 'justify-content:center' }, h('div', { class: 'praise' }, m), sayBtn(it.w)),
          nextBtn(i < items.length - 1 ? '下一個 →' : '完成 →', next));
        speak(it.w);
      }
      function miss(res, t) {
        tries++; sfx.wrong();
        drawWord(res);
        var m = t ? '我聽到「' + t + '」。紅色的字再念一次。' : '沒有聽清楚，靠近一點、大聲一點再念一次。';
        if (!picBtn.hidden) m += '想不起來可以按「🖼️ 看圖提示」。';
        fb.innerHTML = '';
        append(fb, h('div', { class: 'hintbox' }, '💡', h('span', { style: 'flex:1' }, m), sayBtn(m)));
        if (tries >= 3) append(fb, btnTo('先跳過，下一個 →', 'btn-ghost', function () {
          if (rec) { try { rec.abort(); } catch (e) { } }
          if (!solved) { solved = true; api.record(false); }
          next();
        }));
      }
      mic.addEventListener('click', function () {
        if (solved) return;
        if (rec) { rec.stop(); return; }
        if (!SR_CLASS) { toast('這個瀏覽器不能用語音辨識，請改用 Safari 或 Chrome'); return; }
        stopSpeak();
        var got = '';
        rec = new SR_CLASS(); rec.lang = 'zh-TW'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
        rec.onresult = function (e) { got = ''; for (var r = 0; r < e.results.length; r++) got += e.results[r][0].transcript; heard.textContent = '聽到：' + got; };
        rec.onerror = function (e) {
          if (e.error === 'not-allowed' || e.error === 'service-not-allowed') toast('請在瀏覽器設定裡允許使用麥克風');
          else if (e.error === 'network') toast('語音辨識要連上網路');
        };
        rec.onend = function () {
          rec = null; mic.classList.remove('listening'); mic.textContent = '🎤 按我，念出來';
          if (solved) return;
          var hz = Array.from(got.replace(/[^㐀-鿿0-9〇零○]/g, ''));
          if (!hz.length) return miss(null, '');
          var res = alignRead(targets, hz);
          if (res.every(function (r) { return r; })) pass(res); else miss(res, got);
        };
        try { rec.start(); mic.classList.add('listening'); mic.textContent = '👂 請念……（念完會自動停）'; heard.textContent = '　'; } catch (err) { rec = null; }
      });
      window.addEventListener('hashchange', function () { if (rec) { try { rec.abort(); } catch (e) { } } }, { once: true });
      append(tools, picBtn);
      append(stage, qbar(i, items.length),
        h('div', { class: 'card sw-card' }, word, picBox, heard, h('div', { style: 'text-align:center' }, mic)), fb, tools);
    }
    show();
  }

  // 顏國雄老師 HTML5 FUN「PARTDLE 部件拼語詞」：115 學年度上學期（gid）、康軒五年級（col＝K）、第幾課（lesson）
  // 題庫是本課生字詞語，和網站的語詞一樣（2026-10-06 核對過）
  function partdleUrl(L) {
    return 'https://gsyan888.blogspot.com/2024/06/html5-fun-partdle.html?by=gsyan&id=1kBueULlojPOH9E3EZYEUcUAv1HfJm_wULQT1hT2m1nM&gid=510658925&autostart=1&col=K&lesson=' + L.no;
  }

  MODULES.zhuyinGame = {
    name: '語詞挑戰', icon: '🗣️', desc: '注音聽打、識字讀詞、部件拼語詞', core: false,
    // 語詞和「認識語詞」一模一樣（L.words，依生字詞語解釋）；注音以 data/quiz_zy.js 為準
    units: function (L, c) {
      var items = (L.words || []).map(function (x) { return { w: x.w, zy: QUIZ_ZY[x.w] || x.zy }; });
      return items.length ? mkUnits(items, c.group + 2) : [];
    },
    // 先選玩法：注音聽打（聽 → 打注音）或識字讀詞（看國字 → 念出來）；記住上次選的
    steps: function (L, unit) {
      return [step('語詞挑戰：選一種玩法，再開始。', 'quiz', function (stage, api) {
        if (CAPTURE) return;
        var last = state.settings.wordMode === 'type' ? 'type' : state.settings.wordMode ? 'say' : 'type';
        var TIP = {
          type: '注音聽打：聽語詞，用下面的注音鍵盤打出每個字的注音、按聲調，再選出正確的字。',
          say: '識字讀詞：看國字，按 🎤 念出這個語詞。'
        };
        function go(m) {
          state.settings.wordMode = m; save();
          stage.innerHTML = '';
          var now = document.querySelector('.now .txt');   // 上面「現在要做什麼」換成這個玩法的說明
          if (now) now.textContent = TIP[m];
          if (m === 'type') runZhuyin(stage, shuffle(unit.items), api, L.id);
          else runSayWord(stage, shuffle(unit.items), api, L.id);
        }
        function opt(m, icon, title, sub) {
          var b = h('button', { type: 'button', class: 'mode-opt' + (m === last ? ' on' : '') }, h('span', { class: 'mode-ic' }, icon), h('b', {}, title), h('small', {}, sub));
          b.addEventListener('click', function () { go(m); });
          return b;
        }
        append(stage, h('div', { class: 'mode-opts' },
            opt('type', '🎧', '注音聽打', '聽語詞，點注音鍵盤打出來，再選字'),
            opt('say', '🗣️', '識字讀詞', '看國字，念出這個語詞'),
            // 外部網站（顏國雄老師 PARTDLE）：開新視窗，不記錄成績
            h('a', { class: 'mode-opt', href: partdleUrl(L), target: '_blank', rel: 'noopener' },
              h('span', { class: 'mode-ic' }, '🧩'), h('b', {}, '部件拼語詞'), h('small', {}, '用部件拼出語詞（外部網站，開新視窗）'))),
          SR_CLASS ? null : h('p', { class: 'muted', style: 'font-size:15px' }, '這個瀏覽器不能語音辨識，識字讀詞請改用 Safari 或 Chrome。'));
      })];
    }
  };
  var MODULE_ORDER = ['chars', 'words', 'phrases', 'sentences', 'reading', 'lookalikes', 'idioms', 'rhetoric', 'zhuyinGame', 'listening'];

  // ════════════════════════════════════════════════
  //  畫面
  // ════════════════════════════════════════════════
  var app = document.getElementById('app');

  function shell(crumbs, mc) {
    stopSpeak(); app.innerHTML = '';
    var nav = h('nav', { class: 'crumbs', 'aria-label': '目前位置' });
    crumbs.forEach(function (c, i) { if (i) append(nav, h('span', {}, '／')); append(nav, c.href ? h('a', { href: c.href }, c.text) : h('span', {}, c.text)); });
    var main = h('main', {});
    if (mc) main.style.setProperty('--mc', mc);
    append(app, h('header', { class: 'topbar' }, h('a', { class: 'brand', href: '#/' }, '📚 ' + SITE_NAME), nav, h('a', { class: 'exam-btn', href: 'exam.html', title: '老師出卷' }, '📝', h('span', {}, '出卷')), gearBtn()), main,
      h('footer', { class: 'footer' }, h('a', { href: 'guide.html' }, '📘 使用說明'), '　', h('a', { href: '../' }, '🏫 資源班教材總覽'), h('br'), '特殊教育輔助教材，非出版社官方產品。', h('br'), '內容依康軒版國語五上整理改寫，僅供教學使用，不作商業用途。', h('br'), '楷書字型：全字庫正楷體（數位發展部，CNS11643 中文標準交換碼全字庫網站 https://www.cns11643.gov.tw，政府資料開放授權條款－第1版）', h('br'),
        '注音聽打、識字讀詞參考顏國雄老師「HTML5 FUN」的遊戲構想，本站改寫成簡易版；雄筆順、部件拼語詞（PARTDLE）、語文高手為顏國雄老師作品，以連結使用（', h('a', { href: 'https://gsyan888.blogspot.com/', target: '_blank', rel: 'noopener' }, '雄::gsyan'), '）。'));
    window.scrollTo(0, 0);
    return main;
  }

  function renderHome() {
    var main = shell([{ text: '首頁' }]);
    append(main, h('div', { class: 'hero' },
      h('div', { class: 'row' }, h('h1', {}, '國語五上學習樂園'), sayBtn('國語五上學習樂園。選一課開始學習。')),
      h('p', {}, '康軒版・五年級上學期　選一課開始學習。　', h('a', { href: 'guide.html' }, '📘 使用說明'))));
    var dueAll = reviewCount();
    if (dueAll) append(main, h('a', { class: 'review-banner', href: '#/review' }, '🔁 今天有 ' + dueAll + ' 題錯題要複習', h('span', { class: 'spacer' }), '開始複習 →'));
    // 第 1～6 課＝期中考範圍、第 7～12 課＝期末考範圍，各用一個大框框起來
    var groups = [
      { title: '📝 期中考範圍', sub: '第 1～6 課', grid: h('div', { class: 'lesson-grid' }) },
      { title: '📝 期末考範圍', sub: '第 7～12 課', grid: h('div', { class: 'lesson-grid' }) }
    ];
    LESSON_LIST.forEach(function (l, n) {
      var L = LESSONS[l.id], no = '第 ' + (n + 1) + ' 課', grid = groups[n < 6 ? 0 : 1].grid;
      if (!L) {
        var hasRead = hasReading(l.id);
        append(grid, h('div', { class: 'lesson-tile off' }, h('span', { class: 'no' }, no), h('span', { class: 't' }, l.title),
          h('span', { class: 'meta' }, '練習準備中', hasRead ? h('span', { class: 'spacer' }) : null,
            hasRead ? h('a', { class: 'btn btn-read btn-sm', href: '#/read/' + l.id }, '📖 課文點讀') : null,
            hasRead ? h('a', { class: 'btn btn-score btn-sm', href: '#/score/' + l.id }, '🎙️ 朗讀挑戰') : null,
            hasRead ? h('a', { class: 'btn btn-hatch btn-sm', href: '../hatch/#/l/' + l.id }, '🥚 孵寵物') : null)));
        return;
      }
      var done = 0, total = 0, stars = 0;
      MODULE_ORDER.forEach(function (mid) { var s = modStatus(l.id, mid); done += s.done; total += s.total; stars += s.stars; });
      var tile = h('div', { class: 'lesson-tile', role: 'link', tabindex: '0' },
        h('span', { class: 'no' }, no), h('span', { class: 't' }, l.title),
        h('span', { class: 'meta' }, '⭐ ' + stars + '／' + (MODULE_ORDER.length * 3), h('span', {}, '完成 ' + Math.round(done / total * 100) + '%'), h('span', { class: 'spacer' }), sayBtn(no + '，' + l.title)));
      tile.addEventListener('click', function () { location.hash = '#/lesson/' + l.id; });
      tile.addEventListener('keydown', function (e) { if (e.key === 'Enter') location.hash = '#/lesson/' + l.id; });
      append(grid, tile);
    });
    // 綜合複習遊戲（另一個頁面 arcade/；?u=1-6 是第 1～6 課）：句型搭橋、語詞打怪、錯字跑酷、語詞哆寶
    groups[0].more = h('a', { class: 'review-banner arcade-banner', href: 'arcade/?u=1-6' }, '🎮 第 1～6 課綜合複習：句型搭橋・語詞打怪・錯字跑酷・語詞哆寶', h('span', { class: 'spacer' }), '去玩 →');
    groups[1].more = h('a', { class: 'review-banner arcade-banner', href: 'arcade/' }, '🎮 第 7～12 課綜合複習：句型搭橋・語詞打怪・錯字跑酷・語詞哆寶', h('span', { class: 'spacer' }), '去玩 →');
    groups.forEach(function (g) {
      append(main, h('section', { class: 'exam-group' },
        h('div', { class: 'exam-head' }, h('h2', {}, g.title), h('span', {}, g.sub), sayBtn(g.title + '，' + g.sub)), g.grid, g.more || null));
    });
  }

  function ringSvg(pct) {
    var r = 50, C = 2 * Math.PI * r;
    var svg = '<svg width="120" height="120" viewBox="0 0 120 120" aria-hidden="true">' +
      '<circle cx="60" cy="60" r="' + r + '" fill="none" stroke="#E7DFD0" stroke-width="12"/>' +
      (pct > 0 ? '<circle cx="60" cy="60" r="' + r + '" fill="none" stroke="#2E8B57" stroke-width="12" stroke-linecap="round" ' +
      'stroke-dasharray="' + (C * pct).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 60 60)"/>' : '') +
      '<text x="60" y="68" text-anchor="middle" font-size="26" font-weight="700" fill="#2A2825">' + Math.round(pct * 100) + '%</text></svg>';
    var d = h('div', {}); d.innerHTML = svg; return d;
  }

  function renderLesson(lid) {
    var L = LESSONS[lid], c = cfg();
    var main = shell([{ text: '首頁', href: '#/' }, { text: '第 ' + L.no + ' 課 ' + L.title }]);
    var st = {}, done = 0, total = 0, stars = 0;
    MODULE_ORDER.forEach(function (mid) { st[mid] = modStatus(lid, mid); done += st[mid].done; total += st[mid].total; stars += st[mid].stars; });
    append(main, h('div', { class: 'card lesson-head' },
      h('div', {},
        h('div', { class: 'kicker' }, '康軒五上・第 ' + L.no + ' 課'),
        h('div', { class: 'row' }, h('h1', {}, L.title), sayBtn('第' + L.no + '課，' + L.title)),
        h('div', { class: 'focus' }, h('div', { style: 'flex:1' }, h('b', {}, '本課學習重點'), L.focus), sayBtn(L.focus))),
      h('div', { class: 'ring-wrap' }, ringSvg(total ? done / total : 0), h('div', { class: 'num' }, '已完成 ' + done + '／' + total + ' 組'), h('div', { class: 'stars-total' }, '⭐ ' + stars + '／' + (MODULE_ORDER.length * 3)))));

    var core = MODULE_ORDER.filter(function (m) { return MODULES[m].core; });
    var nextCore = core.find(function (m) { return !st[m].complete; });
    var station = function (mid, locked) {
      var M = MODULES[mid], s = st[mid];
      var desc = typeof M.desc === 'function' ? M.desc(L) : M.desc, todo = M.pending && M.pending(L);
      var label = s.complete ? '再玩一次' : s.done ? '繼續' : '開始';
      var go = h('button', { class: 'btn go', type: 'button', disabled: locked }, locked ? '🔒 先完成上一站' : label + ' →');
      go.addEventListener('click', function () { location.hash = '#/lesson/' + lid + '/m/' + mid; });
      return h('div', { class: 'station' + (locked ? ' locked' : ''), style: '--mc:var(--c-' + mid + ')' },
        mid === nextCore && !locked ? h('span', { class: 'badge-next' }, '下一步') : null,
        h('div', { class: 'row' }, h('div', { class: 'icon' }, M.icon), h('h3', { style: 'flex:1' }, M.name, todo ? h('span', { class: 'badge-todo' }, '待更新') : null), sayBtn(M.name + '，' + desc)),
        h('div', { class: 'desc' }, desc),
        h('div', { class: 'status' }, starsEl(s.stars), h('span', {}, s.complete ? '已完成' : '第 ' + s.done + '／' + s.total + ' 組')),
        go);
    };
    append(main, h('div', { class: 'section-label' }, '🎯 本課先完成'));
    var cs = h('div', { class: 'stations' });
    core.forEach(function (mid, i) {
      var locked = c.sequential && i > 0 && !st[core[i - 1]].complete;
      append(cs, station(mid, locked));
    });
    append(main, cs);
    append(main, h('div', { class: 'section-label' }, '🌟 加練挑戰'));
    var ex = h('div', { class: 'stations' });
    MODULE_ORDER.filter(function (m) { return !MODULES[m].core; }).forEach(function (mid) { append(ex, station(mid, false)); });
    append(main, ex);

    // 複習與小考
    var dueN = reviewCount(lid), allN = mistakes().filter(function (m) { return m.lid === lid; }).length + redoList(lid).length;
    var tests = (state.progress[lid] && state.progress[lid].tests) || [], lastT = tests[tests.length - 1];
    var revGo = h('button', { class: 'btn go', type: 'button' }, dueN ? '開始複習 →' : '看看錯題');
    revGo.addEventListener('click', function () { location.hash = '#/review/' + lid; });
    var testGo = h('button', { class: 'btn go', type: 'button' }, lastT ? '再考一次 →' : '開始考試 →');
    testGo.addEventListener('click', function () { location.hash = '#/test/' + lid; });
    append(main, h('div', { class: 'section-label' }, '🔁 複習與小考'),
      h('div', { class: 'stations' },
        h('div', { class: 'station', style: '--mc:var(--c-review)' },
          dueN ? h('span', { class: 'badge-next' }, dueN + ' 題要複習') : null,
          h('div', { class: 'row' }, h('div', { class: 'icon' }, '🔁'), h('h3', { style: 'flex:1' }, '錯題複習'), sayBtn('錯題複習，把答錯的題目再做一次')),
          h('div', { class: 'desc' }, '答錯的題目會自動放到這裡，隔幾天再複習一次'),
          h('div', { class: 'status' }, allN ? '練習中 ' + allN + ' 題' + (dueN ? '・今天要複習 ' + dueN + ' 題' : '・今天都複習完了') : '目前沒有錯題'),
          revGo),
        h('div', { class: 'station', style: '--mc:var(--c-test)' },
          h('div', { class: 'row' }, h('div', { class: 'icon' }, '📝'), h('h3', { style: 'flex:1' }, '單課小考'), sayBtn('單課小考，從各站抽題考一次')),
          h('div', { class: 'desc' }, '從各站抽題混在一起考，像定期評量'),
          h('div', { class: 'status' }, lastT ? '上次 ' + lastT.d + '：' + lastT.score + ' 分' : '還沒考過'),
          testGo)));

    var strokeUrl = strokeLink(L);
    var LK = (window.LESSON_LINKS || {})[lid] || {};
    var hasR = hasReading(lid), lock = READINGS[lid] ? '' : '🔒 ';
    if ((LK.reads && LK.reads.length) || LK.score || hasR) {
      append(main, h('div', { class: 'section-label' }, '📖 課文朗讀'),
        h('div', { class: 'extra-links read-links' },
          hasR ? h('a', { class: 'btn btn-read', href: '#/read/' + lid }, lock + '📖 課文點讀') : null,
          (hasR ? [] : LK.reads || []).map(function (r) { return h('a', { class: 'btn btn-read', href: r.url, target: '_blank', rel: 'noopener' }, r.text); }),
          // 朗讀挑戰改用網站內建的語音辨識評分（原本的 Gemini 版本不穩定）
          hasR ? h('a', { class: 'btn btn-score', href: '#/score/' + lid }, lock + '🎙️ 朗讀挑戰（評分）')
            : LK.score ? h('a', { class: 'btn btn-score', href: LK.score.url, target: '_blank', rel: 'noopener' }, LK.score.text) : null,
          // 念課文孵寵物（另一個頁面 ../hatch/，同一份加密課文、同一把教室金鑰）
          hasR ? h('a', { class: 'btn btn-hatch', href: '../hatch/#/l/' + lid }, lock + '🥚 念課文孵寵物') : null));
    }
    append(main, h('div', { class: 'section-label' }, '🔗 延伸資源（會開新視窗）'),
      h('div', { class: 'extra-links' },
        h('a', { class: 'btn btn-ghost', href: strokeUrl, target: '_blank', rel: 'noopener' }, '🎨 雄筆順・部件上色'),
        L.pediaId ? h('a', { class: 'btn btn-ghost', href: PEDIA + '/Bookmark/TCollection?TextNameId=' + L.pediaId, target: '_blank', rel: 'noopener' }, '📖 教育百科・本課生字詞') : null,
        // 雄::gsyan 語文高手：id＝學期-版本(1＝康軒)-年級-課次-遊戲
        h('a', { class: 'btn btn-ghost', href: 'https://gsyan888.blogspot.com/2026/01/html5-fun-confusable.html?id=1151-1-5-' + L.no + '-basketball', target: '_blank', rel: 'noopener' }, '🏀 字音字形語文高手（形近字遊戲）'),
        h('a', { class: 'btn btn-ghost', href: partdleUrl(L), target: '_blank', rel: 'noopener' }, '🧩 部件拼語詞（PARTDLE）'),
        h('a', { class: 'btn btn-ghost', href: 'https://sites.google.com/view/sentencematch/%E5%BA%B7%E8%BB%92', target: '_blank', rel: 'noopener' }, '🧠 詞語理解練習（康軒）'),
        h('a', { class: 'btn btn-ghost', href: 'https://sites.google.com/view/samesentence/%E5%BA%B7%E8%BB%92', target: '_blank', rel: 'noopener' }, '✍️ 照樣造句線上練習（康軒 5A）')));
  }

  function renderModule(lid, mid, uIdx, stepName) {
    var L = LESSONS[lid], M = MODULES[mid], c = cfg();
    var units = M.units(L, c), prog = modProg(lid, mid);
    var ui = (uIdx != null && uIdx >= 0 && uIdx < units.length) ? uIdx : units.findIndex(function (u) { return !prog[u.key]; });
    if (ui < 0) ui = 0;
    var unit = units[ui], steps = M.steps(L, unit, c);
    var stepKey = function (s) { return s.title.split('：')[0]; };
    // 短語、句型：下拉選單直接換到別的短語／句型（老師 2026-11-19：學生造出來就直接換，不用每次走完全部引導）
    //   換過去會停在同一個步驟（例如都在「自己造句」），那一組沒有這一步就從頭開始
    var unitBox = null;
    if (units.length > 1 && (mid === 'phrases' || mid === 'sentences')) {
      unitBox = h('select', { class: 'unit-pick', 'aria-label': '換一個' + (mid === 'phrases' ? '短語' : '句型') });
      units.forEach(function (u, k) {
        var o = h('option', { value: k }, (prog[u.key] ? '✓ ' : '') + (k + 1) + '. ' + (u.label || '第 ' + (k + 1) + ' 組'));
        if (k === ui) o.selected = true;
        append(unitBox, o);
      });
      unitBox.addEventListener('change', function () { renderModule(lid, mid, parseInt(unitBox.value, 10), stepKey(steps[si])); });
    }
    var main = shell([{ text: '首頁', href: '#/' }, { text: '第 ' + L.no + ' 課', href: '#/lesson/' + lid }, { text: M.name }], 'var(--c-' + mid + ')');

    var nowTxt = h('div', { class: 'txt' }), stepEl = h('span', { class: 'step' }), bar = h('i', { style: 'width:0' });
    var nowSay = h('button', { class: 'say', type: 'button', 'aria-label': '朗讀：現在要做什麼' }, '🔊');
    nowSay.addEventListener('click', function () { speak(nowTxt.textContent, nowSay); });
    var stage = h('div', { class: 'stage' });
    // 步驟選單：老師示範過一次，就可以直接點下一步（或跳回前面）
    var seen = {}, tabs = h('div', { class: 'step-tabs', hidden: steps.length < 2 });
    function drawTabs() {
      tabs.innerHTML = '';
      steps.forEach(function (s, k) {
        var name = s.title.split('：')[0];
        if (name.length > 8) name = name.slice(0, 8) + '…';
        var b = h('button', { type: 'button', class: 'step-tab' + (k === si ? ' on' : '') + (seen[k] && k !== si ? ' done' : '') },
          k === si ? '▶ ' : seen[k] ? '✓ ' : '', name);
        b.addEventListener('click', function () { if (k !== si) { si = k; show(); } });
        append(tabs, b);
      });
    }
    append(main, h('div', { class: 'task-head' },
      h('div', { class: 'task-title' }, h('span', { class: 'icon' }, M.icon), h('h2', { style: 'flex:1' }, M.name),
        // 認識生字：這一組生字直接連到雄筆順（筆順、部件上色、部件拼圖），開新視窗
        mid === 'chars' ? h('a', { class: 'btn btn-ghost stroke-link', href: strokeLink(L, unit.items), target: '_blank', rel: 'noopener' }, '✍️ 筆順・部件') : null,
        unitBox ? unitBox : units.length > 1 ? h('span', { class: 'unit-pill' }, (unit.label || '第 ' + (ui + 1) + '／' + units.length + ' 組')) : (unit.label ? h('span', { class: 'unit-pill' }, unit.label) : null)),
      tabs,
      h('div', { class: 'progress' }, bar),
      h('div', { class: 'now' }, h('div', { style: 'flex:1' }, h('div', { class: 'lbl' }, '☑ 現在要做什麼　', stepEl), nowTxt), nowSay)), stage);

    var stats = { total: 0, indep: 0 }, si = 0;
    if (stepName) {
      si = Math.max(0, steps.findIndex(function (s) { return stepKey(s) === stepName; }));
      for (var k0 = 0; k0 < si; k0++) seen[k0] = true;
    }
    var api = {
      cfg: c,
      record: function (indep) { stats.total++; if (indep) stats.indep++; },
      result: function (it, indep, el) { if (!indep) addMistake(lid, mid, it, el, steps[si] && steps[si].title); },
      next: function () { si++; if (si < steps.length) show(); else finish(); }
    };
    function show() {
      var s = steps[si];
      stopSpeak(); seen[si] = true; drawTabs();
      nowTxt.textContent = s.title;
      stepEl.textContent = '第 ' + (si + 1) + '／' + steps.length + ' 步';
      bar.style.width = (si / steps.length * 100) + '%';
      stage.innerHTML = '';
      window.scrollTo({ top: 0, behavior: 'smooth' });
      s.run(stage, api);
      if (c.autoRead && (s.kind === 'cards' || s.kind === 'intro' || s.kind === 'game')) speak(s.title);
    }
    function finish() {
      bar.style.width = '100%';
      var acc = stats.total ? stats.indep / stats.total : 1;
      var stars = acc >= 0.9 ? 3 : acc >= 0.6 ? 2 : 1;
      var prev = prog[unit.key];
      prog[unit.key] = { stars: Math.max(stars, prev ? prev.stars : 0), last: stars, acc: Math.round(acc * 100), n: stats.total, date: today(), level: c.level, tries: (prev ? prev.tries : 0) + 1 };
      save();
      celebrate(stars, stats, function (overlay) {
        var acts = h('div', { class: 'acts' });
        var more = units.findIndex(function (u, k) { return k !== ui && !prog[u.key]; });
        if (ui + 1 < units.length) append(acts, btnTo('下一組 →', 'btn-primary', function () { overlay.remove(); renderModule(lid, mid, ui + 1); }));
        else if (more >= 0) append(acts, btnTo('還沒完成的組 →', 'btn-primary', function () { overlay.remove(); renderModule(lid, mid, more); }));
        append(acts, btnTo('🔁 再練一次', 'btn-ghost', function () { overlay.remove(); renderModule(lid, mid, ui); }));
        append(acts, btnTo('🏠 回到本課', 'btn-ghost', function () { overlay.remove(); location.hash = '#/lesson/' + lid; }));
        return acts;
      });
    }
    show();
  }
  function btnTo(text, cls, fn) { var b = h('button', { class: 'btn btn-block ' + cls, type: 'button' }, text); b.addEventListener('click', fn); return b; }

  // ════════════════════════════════════════════════
  //  錯題複習（間隔重複）：答錯或用了提示的選擇題存成「快照」，
  //  隔一段時間再出現：答對一次就隔久一點（今天 → 1 天 → 3 天 → 7 天），連續答對 4 次就學會了；答錯回到今天。
  //  只存在這台 iPad。
  // ════════════════════════════════════════════════
  var BOX_DAYS = [0, 1, 3, 7];
  var DAY = 86400000;
  function mistakes() { state.mistakes = state.mistakes || []; return state.mistakes; }
  function snapText(el) { return el ? el.textContent.replace(/[🔊\s]/g, '') : ''; }
  function addMistake(lid, mid, it, el, ask) {
    if (!it || !it.options) return;
    ask = it.ask || ask || '';
    var id = [lid, mid, it.options[0], it.say || '', snapText(el).slice(0, 60)].join('|');
    var list = mistakes(), m = list.find(function (x) { return x.id === id; });
    if (m) { m.box = 0; m.due = Date.now(); m.n++; m.last = today(); if (ask && !m.snap.ask) m.snap.ask = ask; save(); return; }
    list.push({
      id: id, lid: lid, mid: mid, box: 0, due: Date.now(), n: 1, first: today(), last: today(),
      snap: { ask: ask, html: el ? el.innerHTML : '', say: it.say || '', options: it.options.slice(0, 8), fixed: it.fixed || null, zyOf: it.zyOf || null, kai: !!it.kai, long: !!it.long, hint: it.hint || '', after: it.after || '' }
    });
    if (list.length > 300) list.splice(0, list.length - 300);
    save();
  }
  function dueMistakes(lid) {
    var now = Date.now();
    return mistakes().filter(function (m) { return (!lid || m.lid === lid) && m.due <= now; });
  }
  // 老師打 ✗ 要重寫的句子（還沒重寫的）
  function redoList(lid) {
    var out = [];
    Object.keys(state.progress).forEach(function (k) {
      if (lid && k !== lid) return;
      (state.progress[k].made || []).forEach(function (m) { if (m.mark === 'redo' && m.skip !== today()) out.push({ lid: k, m: m }); });
    });
    return out;
  }
  function reviewCount(lid) { return dueMistakes(lid).length + redoList(lid).length; }
  // 快照還原成題目：🔊 按鈕依 data-say 重新接上朗讀
  function itemFromSnap(m) {
    var s = m.snap;
    return {
      _mk: m.id, ask: s.ask || (MODULES[m.mid] ? MODULES[m.mid].name : ''), say: s.say, options: s.options, fixed: s.fixed, zyOf: s.zyOf, kai: s.kai, long: s.long, hint: s.hint, after: s.after,
      prompt: function () {
        var d = h('div'); d.innerHTML = s.html;
        d.querySelectorAll('[data-say]').forEach(function (b) {
          b.classList.remove('speaking');
          b.addEventListener('click', function (e) { e.stopPropagation(); speak(b.getAttribute('data-say'), b); });
        });
        return d;
      }
    };
  }
  function renderReview(lid) {
    var c = cfg(), crumbs = [{ text: '首頁', href: '#/' }];
    if (lid) crumbs.push({ text: '第 ' + parseInt(lid, 10) + ' 課', href: '#/lesson/' + lid });
    crumbs.push({ text: '錯題複習' });
    var main = shell(crumbs, 'var(--c-review)');
    var due = shuffle(dueMistakes(lid)), all = mistakes().filter(function (m) { return !lid || m.lid === lid; });
    append(main, h('div', { class: 'task-head' }, h('div', { class: 'task-title' }, h('span', { class: 'icon' }, '🔁'),
      h('h2', { style: 'flex:1' }, '錯題複習' + (lid ? '・第 ' + parseInt(lid, 10) + ' 課' : '')), sayBtn('錯題複習。把之前答錯的題目再做一次。'))));
    // 先重寫老師打 ✗ 的句子，再做選擇題
    var redo = redoList(lid).filter(function (r) { return LESSONS[r.lid] && (LESSONS[r.lid].sentences || []).some(function (s) { return s.pattern === r.m.p; }); });
    if (redo.length) {
      var r0 = redo[0], L0 = LESSONS[r0.lid], p0 = L0.sentences.find(function (s) { return s.pattern === r0.m.p; });
      var st0 = h('div', { class: 'stage' });
      append(main, h('div', { class: 'now' }, h('div', { style: 'flex:1' }, h('div', { class: 'lbl' }, '☑ 現在要做什麼'),
        h('div', { class: 'txt' }, '重寫句子：用「' + p0.pattern + '」再寫一次（還有 ' + redo.length + ' 句要重寫）。'))), st0);
      runMake(st0, p0, L0, { cfg: cfg(), redoOf: r0.m, record: function () { }, next: function () { renderReview(lid); } });
      return;
    }
    if (!due.length) {
      var next = all.reduce(function (t, m) { return Math.min(t, m.due); }, Infinity);
      append(main, h('div', { class: 'card', style: 'text-align:center' }, h('div', { style: 'font-size:56px' }, '🎉'),
        h('h2', {}, all.length ? '今天的錯題都複習完了！' : '目前沒有錯題'),
        h('p', { class: 'muted' }, all.length ? '還有 ' + all.length + ' 題在練習中，' + (isFinite(next) ? Math.max(1, Math.ceil((next - Date.now()) / DAY)) + ' 天後會再出現。' : '') : '做練習時答錯的題目，會自動放到這裡。'),
        h('div', { class: 'tools' }, btnTo(lid ? '🏠 回到本課' : '🏠 回首頁', 'btn-primary', function () { location.hash = lid ? '#/lesson/' + lid : '#/'; }))));
      return;
    }
    var batch = due.slice(0, Math.max(5, c.group + 2));
    var stage = h('div', { class: 'stage' }), stats = { total: 0, indep: 0 }, learned = 0;
    append(main, h('div', { class: 'now' }, h('div', { style: 'flex:1' }, h('div', { class: 'lbl' }, '☑ 現在要做什麼'),
      h('div', { class: 'txt' }, '把之前答錯的題目再做一次（這次 ' + batch.length + ' 題，還有 ' + (due.length - batch.length) + ' 題）。'))), stage);
    runQuiz(stage, batch.map(itemFromSnap), {
      cfg: c,
      record: function (indep) { stats.total++; if (indep) stats.indep++; },
      result: function (it, indep) {
        var list = mistakes(), k = list.findIndex(function (x) { return x.id === it._mk; });
        if (k < 0) return;
        var m = list[k];
        if (indep) {
          m.box++;
          if (m.box >= BOX_DAYS.length) { list.splice(k, 1); learned++; }
          else m.due = Date.now() + BOX_DAYS[m.box] * DAY - 3600000;   // 提早一小時，隔天上課就會出現
        } else { m.box = 0; m.due = Date.now(); m.n++; }
        m.last = today(); save();
      },
      next: function () {
        var stars = stats.total && stats.indep / stats.total >= 0.9 ? 3 : stats.indep / stats.total >= 0.6 ? 2 : 1;
        celebrate(stars, stats, function (overlay) {
          var acts = h('div', { class: 'acts' });
          if (learned) append(acts, h('p', { class: 'muted', style: 'margin:0' }, '🏅 有 ' + learned + ' 題已經學會了，不會再出現。'));
          if (dueMistakes(lid).length) append(acts, btnTo('🔁 再複習下一批', 'btn-primary', function () { overlay.remove(); renderReview(lid); }));
          append(acts, btnTo(lid ? '🏠 回到本課' : '🏠 回首頁', 'btn-ghost', function () { overlay.remove(); location.hash = lid ? '#/lesson/' + lid : '#/'; }));
          return acts;
        });
      }
    });
  }

  // ════════════════════════════════════════════════
  //  單課小考：從各站的選擇題各抽幾題，混在一起考（像定期評量）。
  //  沒有提示按鈕、答錯一次就標出正確答案；考完看分數和各站答對率，答錯的題目自動放進錯題複習。
  // ════════════════════════════════════════════════
  function collectQuiz(L, c) {
    var bank = {};
    MODULE_ORDER.forEach(function (mid) {
      var M = MODULES[mid], got = [];
      CAPTURE = got;
      try {
        M.units(L, c).forEach(function (u) {
          M.steps(L, u, c).forEach(function (st) {
            if (st.kind !== 'quiz') return;
            CAPTURE_ASK = st.title;   // 這一步的說明，例如「找部首：這個字的部首是哪一個？」
            st.run(h('div'), { cfg: c, record: function () { }, next: function () { } });
          });
        });
      } catch (e) { /* 這一站收題失敗就略過 */ }
      CAPTURE = null; CAPTURE_ASK = '';
      // 同一題（答案＋題目朗讀）只留一個
      var seen = {};
      got = got.filter(function (it) { var k = it.options[0] + '|' + (it.say || ''); if (seen[k]) return false; seen[k] = 1; return true; });
      if (got.length) bank[mid] = got.map(function (it) { it._mid = mid; return it; });
    });
    return bank;
  }
  function renderTest(lid) {
    var L = LESSONS[lid], base = cfg();
    var c = Object.assign({}, base, { hint: false, wrongLimit: 1 });   // 考試：沒有提示，答錯一次就標出答案
    var main = shell([{ text: '首頁', href: '#/' }, { text: '第 ' + L.no + ' 課', href: '#/lesson/' + lid }, { text: '單課小考' }], 'var(--c-test)');
    var bank = collectQuiz(L, c), mids = Object.keys(bank);
    var target = { 1: 8, 2: 12, 3: 15 }[c.level] || 12;
    // 各站輪流抽，盡量每站都有
    var pools = {}; mids.forEach(function (m) { pools[m] = shuffle(bank[m]); });
    var picked = [];
    while (picked.length < target && mids.some(function (m) { return pools[m].length; })) {
      shuffle(mids).forEach(function (m) { if (picked.length < target && pools[m].length) picked.push(pools[m].pop()); });
    }
    var intro = h('div', { class: 'card', style: 'text-align:center' },
      h('div', { style: 'font-size:56px' }, '📝'),
      h('div', { class: 'row', style: 'justify-content:center' }, h('h2', {}, '第 ' + L.no + ' 課 單課小考'), sayBtn('單課小考。一共' + picked.length + '題。這次沒有提示，答錯的話會告訴你正確答案。')),
      h('p', { class: 'muted' }, '一共 ' + picked.length + ' 題，題目從各個練習站抽出來。', h('br'), '這次沒有提示；答錯會標出正確答案，考完會放進錯題複習。'));
    append(main, intro, h('div', { style: 'margin-top:16px' }, nextBtn('開始考試 →', start)));
    function start() {
      main.innerHTML = '';
      var stage = h('div', { class: 'stage' }), stats = { total: 0, indep: 0 }, per = {};
      append(main, h('div', { class: 'task-head' }, h('div', { class: 'task-title' }, h('span', { class: 'icon' }, '📝'), h('h2', { style: 'flex:1' }, '第 ' + L.no + ' 課 單課小考'))), stage);
      runQuiz(stage, picked, {
        cfg: c,
        record: function (indep) { stats.total++; if (indep) stats.indep++; },
        result: function (it, indep, el) {
          var p = per[it._mid] = per[it._mid] || { n: 0, ok: 0 }; p.n++; if (indep) p.ok++;
          if (!indep) addMistake(lid, it._mid, it, el);
        },
        next: function () {
          var score = stats.total ? Math.round(stats.indep / stats.total * 100) : 0;
          var pr = state.progress; pr[lid] = pr[lid] || {};
          pr[lid].tests = (pr[lid].tests || []).concat([{ d: today(), score: score, n: stats.total, lv: c.level, per: per }]).slice(-20);
          save();
          var stars = score >= 90 ? 3 : score >= 60 ? 2 : 1;
          celebrate(stars, stats, function (overlay) {
            var acts = h('div', { class: 'acts' });
            var tb = h('tbody');
            mids.filter(function (m) { return per[m]; }).forEach(function (m) {
              append(tb, h('tr', {}, h('td', {}, MODULES[m].icon + ' ' + MODULES[m].name), h('td', {}, per[m].ok + '／' + per[m].n)));
            });
            append(acts, h('div', { class: 'test-score' }, h('b', {}, score + ' 分')),
              h('table', { class: 'records' }, h('thead', {}, h('tr', {}, h('th', {}, '練習站'), h('th', {}, '答對'))), tb));
            if (stats.indep < stats.total) append(acts, btnTo('🔁 馬上複習答錯的題目', 'btn-primary', function () { overlay.remove(); location.hash = '#/review/' + lid; }));
            append(acts, btnTo('🏠 回到本課', 'btn-ghost', function () { overlay.remove(); location.hash = '#/lesson/' + lid; }));
            return acts;
          });
        }
      });
    }
  }

  function celebrate(stars, stats, actsFn) {
    sfx.win();
    var msg = stars === 3 ? '太厲害了！' : stars === 2 ? '做得很好！' : '完成了！繼續加油！';
    var conf = h('div', { class: 'confetti', 'aria-hidden': 'true' });
    var colors = ['#E8A92A', '#2F6DB0', '#2E8B6E', '#C77A2B', '#B04A6A', '#6A5AB0'];
    for (var i = 0; i < 40; i++) append(conf, h('i', { style: 'left:' + Math.random() * 100 + '%;background:' + pick(colors) + ';animation-delay:' + (Math.random() * 0.8).toFixed(2) + 's' }));
    var big = h('div', { class: 'big-stars' });
    for (var k = 0; k < 3; k++) append(big, h('span', { class: k < stars ? '' : 'off' }, '★'));
    var overlay = h('div', { class: 'overlay', role: 'dialog', 'aria-modal': 'true' });
    var modal = h('div', { class: 'modal celebrate' }, big, h('h2', {}, msg),
      stats.total ? h('p', { class: 'muted' }, '自己答對 ' + stats.indep + '／' + stats.total + ' 題') : null);
    append(modal, actsFn(overlay));
    append(overlay, modal); document.body.appendChild(overlay); document.body.appendChild(conf);
    setTimeout(function () { conf.remove(); }, 3500);
    speak(msg);
  }

  // ════════════════════════════════════════════════
  //  老師設定（長按齒輪 1.5 秒＋算術題，避免學生誤開）
  // ════════════════════════════════════════════════
  function gearBtn() {
    var b = h('button', { class: 'gear', type: 'button', 'aria-label': '老師設定（長按）' }, h('span', { class: 'ring' }), '⚙️');
    var t = null, opened = false;
    var start = function (e) { e.preventDefault(); opened = false; b.classList.add('holding'); t = setTimeout(function () { b.classList.remove('holding'); opened = true; openGate(); }, 1500); };
    var end = function () { clearTimeout(t); b.classList.remove('holding'); };
    b.addEventListener('pointerdown', start);
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { b.addEventListener(ev, end); });
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    b.addEventListener('click', function () { if (!opened) toast('老師設定：請按住 2 秒'); opened = false; });
    return b;
  }
  function modalWrap(content) {
    var overlay = h('div', { class: 'overlay', role: 'dialog', 'aria-modal': 'true' }, h('div', { class: 'modal' }, content));
    document.body.appendChild(overlay);
    return overlay;
  }
  function openGate() {
    var a = 12 + Math.floor(Math.random() * 8), b = 6 + Math.floor(Math.random() * 4);
    var input = h('input', { type: 'text', inputmode: 'numeric', autocomplete: 'off', 'aria-label': '答案' });
    var ok = h('button', { class: 'btn btn-primary', type: 'button', style: 'flex:1' }, '確定');
    var cancel = h('button', { class: 'btn btn-ghost', type: 'button', style: 'flex:1' }, '取消');
    var ov = modalWrap(h('div', { class: 'gate' }, h('h2', {}, '老師設定'), h('p', { class: 'muted' }, '請回答：' + a + ' × ' + b + ' ＝ ？'), input, h('div', { class: 'row' }, cancel, ok)));
    var check = function () { if (parseInt(input.value, 10) === a * b) { ov.remove(); openTeacher(); } else { input.value = ''; input.classList.add('shake'); setTimeout(function () { input.classList.remove('shake'); }, 400); } };
    ok.addEventListener('click', check);
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') check(); });
    cancel.addEventListener('click', function () { ov.remove(); });
    setTimeout(function () { input.focus(); }, 50);
  }
  function openTeacher() {
    var ov = modalWrap(h('div'));
    var body = ov.querySelector('.modal');
    body.classList.add('teacher');
    function sw(on, fn) { var b = h('button', { class: 'switch' + (on ? ' on' : ''), type: 'button', role: 'switch', 'aria-checked': on ? 'true' : 'false' }); b.addEventListener('click', fn); return b; }
    // 可收合的區塊；opened 記住使用者打開／關起來的狀態，重畫後維持
    var opened = {};
    function fold(key, title, def, content) {
      var d = h('details', { class: 'fold' }, h('summary', {}, title), h('div', { class: 'fold-body' }, content));
      d.open = key in opened ? opened[key] : def;
      d.addEventListener('toggle', function () { opened[key] = d.open; });
      return d;
    }
    function set(k, v) { state.settings[k] = v; save(); draw(); }
    function draw() {
      var s = state.settings, c = cfg();
      body.innerHTML = '';
      var close = h('button', { class: 'btn btn-primary', type: 'button' }, '完成');
      close.addEventListener('click', function () { ov.remove(); route(); });
      append(body, h('div', { class: 'row' }, h('h2', { style: 'flex:1' }, '⚙️ 老師設定'), close));
      append(body, h('p', { class: 'muted', style: 'margin:4px 0 0' }, '設定只存在這台 iPad，適合依每位學生調整。'));
      var lv = h('div', { class: 'levels' });
      [1, 2, 3].forEach(function (n) {
        var b = h('button', { class: 'level-opt' + (s.level === n ? ' on' : ''), type: 'button' }, h('b', {}, LEVELS[n].name), h('div', {}, LEVELS[n].desc));
        b.addEventListener('click', function () { state.settings.autoRead = null; set('level', n); });
        append(lv, b);
      });
      append(body, h('section', {}, h('h3', {}, '學習等級'), lv));
      append(body, h('section', {}, h('h3', {}, '個別調整'),
        h('div', { class: 'toggle-row' }, h('span', {}, '顯示注音'), sw(s.zhuyin, function () { set('zhuyin', !s.zhuyin); })),
        h('div', { class: 'toggle-row' }, h('span', {}, '自動念題目', h('br'), h('small', { class: 'muted' }, s.autoRead == null ? '（依等級預設）' : '（已個別設定）')), sw(c.autoRead, function () { set('autoRead', !c.autoRead); })),
        h('div', { class: 'toggle-row' }, h('span', {}, '音效'), sw(s.sfx, function () { set('sfx', !s.sfx); })),
        h('div', { class: 'toggle-row' }, h('span', {}, '核心活動依序解鎖'), sw(s.sequential, function () { set('sequential', !s.sequential); })),
        h('div', { class: 'toggle-row' }, h('span', {}, '朗讀速度'), (function () {
          var seg = h('div', { class: 'seg' });
          [[0.7, '慢'], [0.85, '標準'], [1, '快']].forEach(function (o) {
            var b = h('button', { class: s.rate === o[0] ? 'on' : '', type: 'button' }, o[1]);
            b.addEventListener('click', function () { set('rate', o[0]); speak('朗讀速度測試'); });
            append(seg, b);
          });
          return seg;
        })())));
      if (ENC) {
        var unlocked = Object.keys(READINGS).length > 0;
        var lockBtn = h('button', { class: 'btn btn-ghost', type: 'button', disabled: !unlocked }, unlocked ? '🔒 鎖上課文（要重新輸入教室密碼）' : '課文目前是鎖上的');
        lockBtn.addEventListener('click', function () { lockReadings(); draw(); toast('已鎖上，下次要輸入教室密碼'); });
        append(body, h('section', {}, h('h3', {}, '教室密碼'),
          h('p', { class: 'muted', style: 'margin:0 0 8px' }, '課文點讀、朗讀挑戰需要教室密碼。這台 iPad 目前' + (unlocked ? '已解鎖。' : '尚未解鎖。')), lockBtn));
      }
      // 紀錄區都可以收合（重畫時記得哪些是打開的）；常用的「造句批改」「小考成績」放前面、預設打開
      var pending = 0;
      Object.keys(state.progress).forEach(function (k) { (state.progress[k].made || []).forEach(function (m) { if (!m.mark) pending++; }); });
      append(body,
        fold('made', '✍️ 學生造的句子' + (pending ? '（' + pending + ' 句待批改）' : ''), true, madeList(draw)),
        fold('tests', '📝 單課小考成績', true, testList()),
        fold('records', '📊 學習紀錄（每課可展開，含朗讀挑戰）', false, recordsTable(fold)));
      var reset = h('button', { class: 'btn btn-ghost danger', type: 'button', style: 'margin-top:16px' }, '清除這台 iPad 的學習紀錄');
      reset.addEventListener('click', function () {
        if (!window.confirm('確定要清除全部學習紀錄嗎？（含錯題、小考成績、造的句子、念課文孵寵物的蛋和圖鑑）這個動作無法復原。')) return;
        state.progress = {}; state.mistakes = []; save();
        // 念課文孵寵物（hatch/）的紀錄也一起清掉，只留它的等級、注音設定
        try {
          var hk = 'tm-hatch-v1', hs = JSON.parse(localStorage.getItem(hk) || 'null');
          if (hs) localStorage.setItem(hk, JSON.stringify({ level: hs.level, zy: hs.zy, best: {}, hatched: {} }));
        } catch (e) { }
        draw();
      });
      append(body, reset);
    }
    draw();
  }
  // 老師設定：單課小考的成績（每課最近幾次）與錯題數
  function testList() {
    var tb = h('tbody'), any = false;
    Object.keys(LESSONS).sort().forEach(function (lid) {
      var t = (state.progress[lid] && state.progress[lid].tests) || [];
      var mk = mistakes().filter(function (m) { return m.lid === lid; }).length;
      if (!t.length && !mk) return;
      any = true;
      var weak = '';
      var lastT = t[t.length - 1];
      if (lastT && lastT.per) {
        weak = Object.keys(lastT.per).filter(function (m) { var p = lastT.per[m]; return p.n && p.ok / p.n < 0.6; })
          .map(function (m) { return MODULES[m] ? MODULES[m].name : m; }).join('、');
      }
      append(tb, h('tr', {}, h('td', {}, '第' + parseInt(lid, 10) + '課'),
        h('td', {}, t.slice(-3).map(function (x) { return x.d + ' ' + x.score + '分（等級' + x.lv + '）'; }).join('、') || '—'),
        h('td', {}, weak || '—'), h('td', {}, mk ? mk + ' 題' : '—')));
    });
    if (!any) return h('p', { class: 'muted', style: 'margin:0' }, '還沒有小考或錯題紀錄。');
    return h('div', { style: 'overflow-x:auto' }, h('table', { class: 'records' },
      h('thead', {}, h('tr', {}, h('th', {}, '課次'), h('th', {}, '最近小考'), h('th', {}, '要加強（答對不到 6 成）'), h('th', {}, '錯題練習中'))), tb));
  }
  // 老師設定：學生在「句型練習 → 自己造句」寫的句子（新的在上面）
  function madeList(refresh) {
    var rows = [];
    Object.keys(state.progress).sort().forEach(function (lid) {
      (state.progress[lid].made || []).forEach(function (m) { rows.push({ lid: lid, m: m }); });
    });
    if (!rows.length) return h('p', { class: 'muted', style: 'margin:0' }, '還沒有造句紀錄。');
    var tb = h('tbody');
    rows.slice(-40).reverse().forEach(function (r) {
      var m = r.m;
      // 老師批改：✓ 通順；✗ 要重寫（學生下次進錯題複習會先重寫這句）
      var mk = function (val, label, title) {
        var b = h('button', { class: 'mark-btn' + (m.mark === val ? ' on ' + val : ''), type: 'button', title: title }, label);
        b.addEventListener('click', function () { m.mark = m.mark === val ? undefined : val; save(); if (refresh) refresh(); });
        return b;
      };
      var info = [m.p + '・等級' + m.lv];
      if (m.orig) info.push('老師修改；原句「' + m.orig + '」');
      if (m.redo) info.push('重寫自「' + m.redo + '」');
      if (m.rev) info.push('自己改了 ' + m.rev + ' 次');
      if (m.t > 1) info.push('結構試了 ' + m.t + ' 次');
      var state2 = m.mark === 'redone' ? h('span', { class: 'muted' }, '已重寫') : h('span', { class: 'mark-btns' }, mk('ok', '✓', '意思通順'), mk('redo', '✗', '要重寫'));
      // ✏️ 老師直接修改（在旁邊陪學生時，改好按 🔊 念給學生聽）
      var cell = h('td', { style: 'font-size:18px' });
      function showText() {
        cell.innerHTML = '';
        var edit = h('button', { class: 'mark-btn', type: 'button', title: '老師修改這一句' }, '✏️');
        edit.addEventListener('click', showEdit);
        append(cell, h('div', { class: 'row', style: 'gap:6px;align-items:flex-start' }, h('span', { style: 'flex:1' }, m.s), sayBtn(m.s), edit),
          info.length ? h('div', { class: 'muted', style: 'font-size:14px' }, info.join('・')) : null);
      }
      function showEdit() {
        cell.innerHTML = '';
        var inp = h('input', { type: 'text', class: 'make-in', value: m.s, lang: 'zh-Hant', autocomplete: 'off', style: 'font-size:18px;min-height:48px;width:100%' });
        var ok = h('button', { class: 'btn btn-primary', type: 'button', style: 'min-height:44px' }, '儲存');
        var no = h('button', { class: 'btn btn-ghost', type: 'button', style: 'min-height:44px' }, '取消');
        ok.addEventListener('click', function () {
          var t = cleanSentence(inp.value);
          if (!hanCount(t)) return;
          if (!/[。？！]$/.test(t)) t = t.replace(/[，、；：]+$/, '') + '。';
          if (t !== m.s) { if (!m.orig) m.orig = m.s; m.s = t; m.mark = 'ok'; }   // 老師改過就算通過
          save(); if (refresh) refresh();
        });
        no.addEventListener('click', showText);
        inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') ok.click(); });
        append(cell, inp, h('div', { class: 'row', style: 'gap:8px;margin-top:6px' }, ok, no));
        setTimeout(function () { inp.focus(); }, 30);
      }
      showText();
      append(tb, h('tr', {}, h('td', { class: 'nw' }, m.d, h('br'), '第' + parseInt(r.lid, 10) + '課'),
        cell, h('td', { class: 'nw' }, state2)));
    });
    return h('div', { style: 'overflow-x:auto' }, h('table', { class: 'records made-tbl' },
      h('thead', {}, h('tr', {}, h('th', {}, '日期'), h('th', {}, '句子'), h('th', {}, '批改'))), tb),
      h('p', { class: 'muted', style: 'font-size:15px' }, '電腦只檢查句型結構（連接詞、順序、每段有沒有寫）。意思請老師批改：✓ 通順；✗ 要重寫（學生下次打開「錯題複習」會先重寫）；✏️ 老師直接修改，改好可按 🔊 念給學生聽。'));
  }
  // 學習紀錄：每課一個可收合的區塊；標題列出這課的完成組數和朗讀挑戰平均分數
  function recordsTable(fold) {
    var box = h('div');
    Object.keys(LESSONS).sort().forEach(function (lid) {
      var tb = h('tbody'), done = 0, total = 0;
      MODULE_ORDER.forEach(function (mid) {
        var s = modStatus(lid, mid), recs = Object.keys(s.prog).map(function (k) { return s.prog[k]; });
        done += s.done; total += s.total;
        var acc = recs.length ? Math.round(recs.reduce(function (a, r) { return a + r.acc; }, 0) / recs.length) + '%' : '—';
        var last = recs.length ? recs.map(function (r) { return r.date; }).sort().pop() : '—';
        append(tb, h('tr', {}, h('td', {}, MODULES[mid].icon + ' ' + MODULES[mid].name), h('td', {}, s.done + '／' + s.total), h('td', {}, starsEl(s.stars)), h('td', {}, acc), h('td', {}, last)));
      });
      // 朗讀挑戰：每段最高分（key＝等級:段落）
      var sp = (state.progress[lid] && state.progress[lid].score) || {}, segs = Object.keys(sp).map(function (k) { return sp[k]; }).filter(function (v) { return typeof v === 'number'; });
      var sAvg = segs.length ? Math.round(segs.reduce(function (a, b) { return a + b; }, 0) / segs.length) : null;
      if (hasReading(lid)) append(tb, h('tr', {}, h('td', {}, '🎙️ 朗讀挑戰'), h('td', {}, segs.length ? '念了 ' + segs.length + ' 段' : '—'), h('td', {}, sAvg != null ? starsEl(scoreStars(sAvg)) : starsEl(0)), h('td', {}, sAvg != null ? '平均 ' + sAvg + ' 分' : '—'), h('td', {}, '')));
      var title = '第 ' + LESSONS[lid].no + ' 課 ' + LESSONS[lid].title + '　完成 ' + done + '／' + total + ' 組' + (sAvg != null ? '・朗讀 ' + sAvg + ' 分' : '');
      append(box, fold('rec' + lid, title, false, h('div', { style: 'overflow-x:auto' }, h('table', { class: 'records' },
        h('thead', {}, h('tr', {}, h('th', {}, '活動'), h('th', {}, '組數'), h('th', {}, '星星'), h('th', {}, '獨立答對'), h('th', {}, '日期'))), tb))));
    });
    append(box, h('p', { class: 'muted', style: 'font-size:15px' }, '「獨立答對」＝沒有用提示、第一次就答對的比例，可作為 IEP 觀察參考。朗讀挑戰是每段最高分的平均。改變等級後分組方式會不同，組數會重新計算。'));
    return box;
  }

  // ── 路由 ───────────────────────────────────────
  // ════════════════════════════════════════════════
  //  課文點讀：讀字／讀詞／讀句，點了就念；也可以念全文
  //  資料由 tools/make_reader.py 產生（注音查教育部辭典，老師校正寫在 tools/texts/fixes.json）
  // ════════════════════════════════════════════════
  var READINGS = window.READINGS || {};

  // ════════════════════════════════════════════════
  //  句型練習「句子合併」鷹架（p.combine）：每一題都照三步驟想
  //    1 找兩件事 → 2 問關係（自己問自己）→ 3 接起來，念一遍（按 🎤，電腦聽）
  //  ① 老師示範（放聲思考，由資料自動產生）＋換你試試（點連接詞就放到對的位置，怎麼點都對）
  //  ② 句子合併：先回答關係問題，再照順序放連接詞、念一遍；等級 2、3 有一題反例（不能用這個句型）
  //  ③ 自己造句：想自己的生活，先說再寫（沿用句型框和老師批改）
  //  每課最後一組「混合合併」：這課學過的關係混在一起，照判斷卡一個一個問，選出句型
  //  資料：combine = { demo, tryPair, pairs[], q?, yes?, no?, idea?, ideas? }
  //    每組句子 { e 圖示, a 第一件事, b 第二件事, c 第三件事（三段的句型才有）, j 合起來的句子, fit, why, alt（反例的說法）}
  // ════════════════════════════════════════════════
  // 句型的關係 → 自己問自己的問題（yes＝可以用這個句型）
  var RELS = {
    turn: { icon: '↩️', name: '轉彎', q: '後面發生的事，和你本來想的一樣嗎？', yes: '不一樣', no: '一樣', check: '我的後半句，跟本來想的不一樣嗎？有轉彎嗎？', idea: '有沒有一件「本來以為……結果卻不一樣」的事？', ideas: ['🌧️ 下雨的時候', '😓 很累的時候', '📝 很難的功課', '🥶 天氣很冷', '😨 很害怕的事'] },
    cond: { icon: '🔑', name: '條件', q: '前面做到了，後面就一定會發生嗎？', yes: '會', no: '不一定', check: '前面做到了，後面就一定會發生嗎？', idea: '做到什麼事，就會有一個結果？', ideas: ['📚 讀書', '🏃 運動', '🎹 練習', '💤 早點睡', '🥦 多吃蔬菜'] },
    more: { icon: '➕', name: '再多一件', q: '後面是不是再多一件、更厲害的事？', yes: '是', no: '不是', check: '我的後半句，是再多一件、更厲害的事嗎？', idea: '你或家人會做的兩件事，後面那件更厲害？', ideas: ['👦 家人會做的事', '🧒 好朋友的優點', '🍜 喜歡的食物', '🐶 寵物'] },
    cause: { icon: '➡️', name: '原因和結果', q: '前面是不是後面的「原因」？', yes: '是原因', no: '不是', check: '我的前半句，是後半句的原因嗎？', idea: '有沒有一件事，是因為什麼原因才發生的？', ideas: ['🌧️ 天氣', '🤒 生病', '🎉 開心的事', '😴 沒睡飽'] },
    aim: { icon: '🎯', name: '目標', q: '前面是不是「想要做到的目標」？', yes: '是目標', no: '不是', check: '我的前半句是目標，後半句是為了它做的事嗎？', idea: '你想做到什麼目標？為了它，你會做什麼？', ideas: ['💪 身體健康', '📖 考好成績', '🌏 保護環境', '🎂 給家人驚喜'] },
    seq: { icon: '🔢', name: '一件接一件', q: '兩件事是不是一件做完，接著做另一件？', yes: '是', no: '不是', check: '我的兩件事，是一件接著一件嗎？', idea: '你每天會先做什麼，再做什麼？', ideas: ['🏫 放學後', '🌅 早上起床', '🍳 做早餐', '🛁 睡覺前'] },
    par: { icon: '🤝', name: '同時', q: '兩件事是不是同時在做？', yes: '同時', no: '不是', check: '我的兩件事，是同時在做嗎？', idea: '你會一邊做什麼，一邊做什麼？', ideas: ['🎵 聽音樂', '🍿 看電影', '🚶 走路', '🍜 吃飯'] },
    ifr: { icon: '❓', name: '假如', q: '前面是「假如、還沒發生」的事嗎？', yes: '是假如', no: '已經發生', check: '我的前半句，是假如、還沒發生的事嗎？', idea: '假如有一天……，你會怎麼樣？', ideas: ['☀️ 明天放晴', '🎁 放一天假', '🏆 比賽贏了', '💰 有零用錢'] }
  };
  var KIND_REL = { '轉折複句': 'turn', '條件複句': 'cond', '遞進複句': 'more', '因果複句': 'cause', '目的複句': 'aim', '承接複句': 'seq', '並列複句': 'par', '假設複句': 'ifr' };
  // 這個句型的關係問題（資料可以改寫問題，例如「只有……才」問「一定要嗎？」）
  function relOf(p) {
    var base = RELS[(p.combine && p.combine.rel) || KIND_REL[p.kind]] || RELS.turn, C = p.combine || {};
    return Object.assign({}, base, C.q ? { q: C.q, check: C.check || C.q } : {}, C.yes ? { yes: C.yes } : {}, C.no ? { no: C.no } : {}, C.idea ? { idea: C.idea } : {}, C.ideas ? { ideas: C.ideas } : {});
  }
  // 合起來的句子切成：文字、連接詞、文字……（照順序找，重複的詞也可以，例如「一邊……一邊」）
  function splitJoin(j, conn) {
    var out = [], at = 0;
    conn.forEach(function (w) { var k = j.indexOf(w, at); out.push(j.slice(at, k)); at = k + w.length; });
    out.push(j.slice(at));
    return out;  // 長度＝連接詞數＋1
  }
  var ALL_CONN = ['雖然', '可是', '只要', '就', '不但', '還', '因為', '所以', '如果', '為了', '只有', '才', '先', '再', '卻', '但', '而且', '因此'];
  function combineSteps(L, p, c) {
    var C = p.combine, R = relOf(p), lv = c.level, conn = p.conn, n3 = conn.length > 2 || !!(C.demo && C.demo.c);
    var CONN_CLS = function (i) { return i === conn.length - 1 && i > 0 ? 'b' : 'a'; };
    // 三步驟卡（on：現在在第幾步）
    var stepsCard = function (on) {
      var items = [['1', n3 ? '找三件事' : '找兩件事'], ['2', '問關係：' + R.q], ['3', '接起來，按 🎤 念一遍']];
      return h('div', { class: 'ask3' }, h('div', { class: 'ask3-title' }, '🤔 照三個步驟想：'),
        items.map(function (it, k) {
          return h('div', { class: 'ask3-q blk-' + ['n', 'r', 'v'][k] + (on === k ? ' on' : '') }, h('span', { class: 'ask3-n' }, it[0]), h('span', { style: 'flex:1' }, it[1]), sayBtn(it[1]));
        }));
    };
    // 句子卡（a、b，三段的句型還有 c）
    var cardsEl = function (pr) {
      var cards = [['第一件事', pr.a, 'a'], ['第二件事', pr.b, 'b']].concat(pr.c ? [['第三件事', pr.c, 'c']] : []);
      // 有圖（老師示範）就換成圖；圖還沒畫好時先顯示表情符號
      var vis = h('div', { class: 'sc-emoji' }, pr.e || '');
      if (pr.pic) {
        var im = new Image(); im.alt = '';
        im.onload = function () { vis.className = 'sc-pic'; vis.innerHTML = ''; vis.appendChild(im); };
        im.src = 'images/lesson' + L.id + '/' + encodeURIComponent(pr.pic) + '.webp';
      }
      return h('div', { class: 'sc-pair' + (pr.c ? ' three' : '') }, vis,
        cards.map(function (x) { return h('div', { class: 'sc-card sc-' + x[2] }, h('small', {}, x[0]), h('b', {}, x[1] + '。'), sayBtn(x[1])); }));
    };
    // 合起來的句子：連接詞的位置（空的顯示 ＿＿）
    var joinEl = function (pr, got) {
      var seg = splitJoin(pr.j, conn), out = [seg[0]];
      conn.forEach(function (w, i) {
        out.push(h('span', { class: 'sc-conn' + (got[i] ? ' filled conn-' + CONN_CLS(i) : '') }, got[i] || '＿＿'), seg[i + 1]);
      });
      return h('div', { class: 'sentence sc-join' }, out);
    };
    var cardsSay = function (pr) { return pr.a + '。' + pr.b + '。' + (pr.c ? pr.c + '。' : ''); };
    // 念一遍：按 🎤 自己念，電腦逐字比讀音（同音字算對）；念對 85% 以上、連接詞都念到才算過
    //   沒過：紅色標出沒念到的字，再念一次；念兩次還沒過可以先跳過（辨識有誤差，不要卡住學生）
    //   不能用語音辨識的瀏覽器：改成「我念好了」
    //   等級 1 先自動念一次給學生聽
    var readAloud = function (sentence, onDone) {
      var chars = Array.from(sentence).filter(function (ch) { return /[㐀-鿿]/.test(ch); });
      var targets = chars.map(function (ch) { var z = charReads(ch)[0] || ''; return { c: ch, zy: z, bare: bareZy(z) }; });
      var connAt = {}, at = 0;
      conn.forEach(function (w) { var k = sentence.replace(/[^㐀-鿿]/g, '').indexOf(w, at); for (var x = 0; x < w.length; x++) connAt[k + x] = true; at = k + w.length; });
      var line = h('div', { class: 'sentence read-line' }), heard = h('div', { class: 'muted read-heard' }, '　'), fb = h('div');
      var drawLine = function (res) {
        line.innerHTML = ''; var n = 0;
        Array.from(sentence).forEach(function (ch) {
          if (!/[㐀-鿿]/.test(ch)) { line.appendChild(document.createTextNode(ch)); return; }
          var k = n++;
          line.appendChild(h('span', { class: (res ? (res[k] ? 'rd-ok' : 'rd-miss') : '') }, ch));
        });
      };
      drawLine(null);
      var box = h('div', { class: 'read-box' }, h('div', { class: 'sub' }, '按 🎤，自己大聲念一遍，電腦會聽你念。'),
        h('div', { class: 'row', style: 'justify-content:center' }, line, sayBtn(sentence, '聽老師念')), heard, fb);
      var finished = false, tries = 0;
      var finish = function (msg) { if (finished) return; finished = true; mic.hidden = true; fb.innerHTML = ''; append(fb, h('div', { class: 'praise' }, msg)); onDone(); };
      var mic = h('button', { type: 'button', class: 'btn btn-primary mic-read' }, '🎤 按我，念出來');
      if (!SR_CLASS) {
        mic.textContent = '🗣️ 我念好了';
        mic.addEventListener('click', function () { finish('念完了！'); });
      } else {
        var rec = null;
        mic.addEventListener('click', function () {
          if (finished) return;
          if (rec) { rec.stop(); return; }
          stopSpeak();
          var got = '';
          rec = new SR_CLASS(); rec.lang = 'zh-TW'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
          rec.onresult = function (e) { got = ''; for (var r = 0; r < e.results.length; r++) got += e.results[r][0].transcript; heard.textContent = '聽到：' + got; };
          rec.onerror = function (e) {
            if (e.error === 'not-allowed' || e.error === 'service-not-allowed') toast('請在瀏覽器設定裡允許使用麥克風');
            else if (e.error === 'network') toast('語音辨識要連上網路');
          };
          rec.onend = function () {
            rec = null; mic.classList.remove('listening'); mic.textContent = '🎤 再念一次';
            if (finished) return;
            var hz = Array.from(got.replace(/[^㐀-鿿0-9〇零○]/g, ''));
            var res = hz.length ? alignRead(targets, hz) : targets.map(function () { return null; });
            var ok = res.filter(function (r) { return r; }).length;
            var connOk = Object.keys(connAt).every(function (k) { return res[k]; });
            drawLine(res);
            if (ok / targets.length >= 0.85 && connOk) { sfx.right(); return finish('念得很清楚！'); }
            tries++; sfx.wrong(); fb.innerHTML = '';
            var m = !hz.length ? '沒有聽清楚，靠近一點、大聲一點再念一次。'
              : ok / targets.length < 0.5 ? '好像不是這一句喔。先按 🔊 聽老師念，再跟著念一次。'
              : !connOk ? '連接詞「' + conn.join('」「') + '」要念出來喔！再念一次。' : '紅色的字再念一次，念慢一點。';
            append(fb, h('div', { class: 'hintbox' }, '💡', h('span', { style: 'flex:1' }, m), sayBtn(m)));
            if (tries >= 2) append(fb, btnTo('先跳過 →', 'btn-ghost', function () { if (rec) { try { rec.abort(); } catch (e) { } } finish('下次再念念看！'); }));
          };
          try { rec.start(); mic.classList.add('listening'); mic.textContent = '👂 請念……（念完會自動停）'; heard.textContent = '　'; } catch (err) { rec = null; }
        });
        window.addEventListener('hashchange', function () { if (rec) { try { rec.abort(); } catch (e) { } } }, { once: true });
      }
      append(box, mic);
      if (lv === 1) speak(sentence);
      return box;
    };
    var list = [];

    // ① 老師示範：放聲思考（由資料自動產生）；最後換你試試
    list.push(step('認識句型：看看老師怎麼想，把' + (n3 ? '三' : '兩') + '件事接起來。', 'intro', function (stage, api) {
      var D = C.demo, k = -1, txt = h('div', { class: 'think-txt' });
      var think = [
        { at: 'ab', say: '先找' + (D.c ? '三' : '兩') + '件事：第一件是「' + D.a + '」，第二件是「' + D.b + '」' + (D.c ? '，第三件是「' + D.c + '」' : '') + '。' },
        { at: 'q', say: '再問關係：' + R.q + D.why },
        { at: 'c', say: '所以用「' + p.pattern + '」，把「' + conn.join('」「') + '」放進去。' },
        { at: 'all', say: '最後念一遍：' + D.j + '念起來很順，完成了！' }
      ];
      var pairEl = cardsEl(D), card = h('div'), joinBox = h('div');
      var go = nextBtn('我知道了，開始練習 →', api.next);
      go.disabled = lv !== 3;
      var btn = h('button', { class: 'btn btn-primary', type: 'button' }, '▶ 聽老師怎麼想');
      append(card, stepsCard(-1));
      btn.addEventListener('click', function () {
        if (k >= think.length - 1) return;
        k++;
        var t = think[k], at = t.at;
        pairEl.classList.toggle('lit', at === 'ab');
        card.innerHTML = ''; append(card, stepsCard({ ab: 0, q: 1, c: 2, all: 2 }[at]));
        if (at === 'c' || at === 'all') { joinBox.innerHTML = ''; append(joinBox, joinEl(D, conn)); }
        txt.innerHTML = ''; append(txt, h('span', { style: 'flex:1' }, '🧑‍🏫 ' + t.say), sayBtn(t.say));
        speak(t.say);
        if (k >= think.length - 1) { btn.hidden = true; tryBox.hidden = false; }
        else btn.textContent = '▶ 下一步（' + (k + 2) + '／' + think.length + '）';
      });
      // 換你試試：點連接詞，就會放到下一個空格（照順序，怎麼點都對）
      var T = C.tryPair, got = conn.map(function () { return ''; }), tryJoin = h('div'), tryFb = h('div');
      var drawTry = function () { tryJoin.innerHTML = ''; append(tryJoin, joinEl(T, got)); };
      var chips = conn.map(function (w, i) {
        var b = h('button', { type: 'button', class: 'bchip conn-chip conn-' + CONN_CLS(i) }, w);
        b.addEventListener('click', function () {
          var at = got.indexOf('');
          got[at] = conn[at]; b.disabled = true; b.classList.add('picked'); drawTry(); sfx.right();
          if (got.indexOf('') < 0) append(tryFb, readAloud(T.j, function () { go.disabled = false; }));
        });
        return b;
      });
      drawTry();
      var tryAsk = '換你試試：點連接詞，把' + (T.c ? '三' : '兩') + '件事接起來。';
      var tryBox = h('div', { class: 'try-box', hidden: true },
        h('div', { class: 'row' }, h('div', { class: 'sub', style: 'flex:1' }, tryAsk), sayBtn(tryAsk)),
        cardsEl(T), tryJoin, h('div', { class: 'bchips' }, chips), tryFb);
      append(stage, h('div', { class: 'card pattern-card' },
        h('span', { class: 'kind' }, p.kind),
        h('div', { class: 'pat' }, R.icon + ' ', colorConn(p.pattern, conn)),
        h('div', { class: 'row', style: 'justify-content:center' }, h('div', { class: 'explain' }, p.explain), sayBtn(p.explain)),
        pairEl, card, joinBox, txt, h('div', { style: 'text-align:center;margin:10px 0' }, btn), tryBox),
        h('div', { style: 'margin-top:16px' }, go));
    }));

    // ② 句子合併：先問關係（可以／不可以用這個句型）→ 照順序放連接詞 → 念一遍
    //   等級 1 只有正例；等級 2、3 加上反例（放第二題）
    list.push(step('句子合併：問問關係，再用「' + p.pattern + '」接起來。', 'quiz', function (stage, api) {
      // 單課小考收題：這兩件事要用哪一組連接詞？
      if (CAPTURE) {
        var mine = conn.join('／'), pool = uniq(L.sentences.map(function (x) { return x.conn.join('／'); }).concat(['雖然／可是', '只要／就', '不但／還', '因為／所以']))
          .filter(function (x) { return x !== mine; });
        runQuiz(stage, C.pairs.filter(function (x) { return x.fit; }).map(function (pr) {
          return { say: cardsSay(pr), long: true, options: [mine].concat(shuffle(pool)), after: pr.j, prompt: function () { return cardsEl(pr); } };
        }), api);
        return;
      }
      var fitIds = [], nonIds = [];
      C.pairs.forEach(function (x, i) { (x.fit ? fitIds : nonIds).push(i); });
      var ids = lv === 1 ? fitIds.slice(0, 3) : fitIds.slice(0, 1).concat(nonIds.slice(0, 1), fitIds.slice(1, 3)), q = 0;
      // 連接詞選項：等級 1 只有這一組；等級 2、3 混進別的句型的連接詞
      var others = ALL_CONN.filter(function (w) { return conn.indexOf(w) < 0; });
      function show() {
        stopSpeak(); stage.innerHTML = '';
        var pr = C.pairs[ids[q]], got = conn.map(function () { return ''; }), miss = 0, first = true;
        var card = h('div'), joinBox = h('div'), pick = h('div'), fb = h('div', { class: 'feedback' });
        var say = function (m, icon) { fb.innerHTML = ''; append(fb, h('div', { class: 'hintbox' }, icon || '💡', h('span', { style: 'flex:1' }, m), sayBtn(m))); speak(m); };
        var next = function () {
          append(fb, nextBtn(q < ids.length - 1 ? '下一題 →' : '完成 →', function () { q++; if (q < ids.length) show(); else api.next(); }));
        };
        // 2 問關係
        function askRel() {
          card.innerHTML = ''; append(card, stepsCard(1));
          var yes = h('button', { type: 'button', class: 'btn btn-primary' }, R.icon + ' ' + R.yes);
          var no = h('button', { type: 'button', class: 'btn btn-ghost' }, R.no);
          var answer = function (saysFit) {
            if (saysFit === pr.fit) {
              api.record(first); sfx.right(); pick.innerHTML = '';
              say('對！' + pr.why, '👍');
              if (pr.fit) placeConn();
              else {
                if (pr.alt) append(fb, h('div', { class: 'model' }, h('span', { class: 'tag' }, '可以這樣說'), h('span', {}, pr.alt), sayBtn(pr.alt)));
                next();
              }
            } else {
              if (first) api.record(false);
              first = false; miss++; sfx.wrong();
              say('再想一想：' + R.q + (miss >= c.wrongLimit ? '　' + pr.why : ''), '🤔');
            }
          };
          yes.addEventListener('click', function () { answer(true); });
          no.addEventListener('click', function () { answer(false); });
          pick.innerHTML = '';
          append(pick, h('div', { class: 'row', style: 'justify-content:center' }, h('div', { class: 'sub' }, R.q), sayBtn(R.q)),
            h('div', { class: 'row', style: 'justify-content:center;gap:12px' }, yes, no));
        }
        // 3 放連接詞：照順序點
        function placeConn() {
          card.innerHTML = ''; append(card, stepsCard(2));
          var opts = lv === 1 ? conn.slice() : conn.concat(shuffle(others).slice(0, lv === 2 ? 2 : 4));
          var draw = function () { joinBox.innerHTML = ''; append(joinBox, joinEl(pr, got)); };
          draw();
          var chips = shuffle(opts).map(function (w) {
            var b = h('button', { type: 'button', class: 'bchip conn-chip' + (lv === 1 ? ' conn-' + CONN_CLS(conn.lastIndexOf(w)) : '') }, w);
            b.addEventListener('click', function () {
              var at = got.indexOf('');
              if (w === conn[at]) {
                got[at] = w; b.disabled = true; b.classList.add('picked'); sfx.right(); draw(); fb.innerHTML = '';
                if (got.indexOf('') < 0) { pick.innerHTML = ''; append(pick, readAloud(pr.j, function () { next(); })); }
              } else {
                sfx.wrong(); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
                say(conn.indexOf(w) >= 0 ? '「' + w + '」要放在後面。先放前面空格的詞。'
                  : '「' + w + '」不是「' + p.pattern + '」的詞，要用「' + conn.join('」「') + '」。');
              }
            });
            return b;
          });
          pick.innerHTML = '';
          append(pick, h('div', { class: 'sub', style: 'text-align:center' }, '點連接詞，從前面的空格開始放。'), h('div', { class: 'bchips' }, chips));
        }
        append(stage, qbar(q, ids.length), cardsEl(pr), card, joinBox, pick, fb);
        askRel();
        if (c.autoRead) speak(cardsSay(pr) + R.q);
      }
      show();
    }));

    // ③ 看圖造句（練一次）：看圖＋提示詞，用句型說出圖裡的事；參考句放在「看例句」，不算抄例句
    var K = C.look;
    if (K) list.push(step('看圖造句：看圖和提示，用「' + p.pattern + '」說出圖裡的事。', 'quiz', function (stage, api) {
      var inner = h('div');
      var hintTxt = '提示：' + K.hint.join('、');
      append(stage, h('div', { class: 'look-box' },
        picEl(L.id, K.pic, true),
        h('div', { class: 'row', style: 'justify-content:center' }, h('div', { class: 'look-hints' }, K.hint.map(function (t) { return h('span', { class: 'idea-chip' }, t); })), sayBtn(hintTxt))), inner);
      runMake(inner, Object.assign({}, p, { models: [], origin: [] }), L, Object.assign({}, api, { example: K.model }));
    }));

    // ④ 自己造句：想自己的生活（想法卡），先說再寫；寫完自己檢查關係（沿用 runMake 的句型框和老師批改）
    list.push(step(lv < 3 ? '自己造句：想一件自己的事，先說再寫。' : '自己造句：用「' + p.pattern + '」寫一個句子。', 'quiz', function (stage, api) {
      var inner = h('div');
      append(stage, h('div', { class: 'idea-box' },
        h('div', { class: 'row' }, h('b', { style: 'flex:1' }, '💭 想一想你自己：' + R.idea), sayBtn('想一想你自己：' + R.idea)),
        h('div', { class: 'idea-chips' }, (R.ideas || []).map(function (t) { return h('span', { class: 'idea-chip' }, t); })),
        h('div', { class: 'sub' }, '🗣️ 先說給自己聽，再寫下來。寫完問自己：' + R.check)), inner);
      runMake(inner, p, L, api);
    }));
    return list;
  }

  // 混合合併（每課最後一組）：這課學過的關係混在一起，選出要用哪一個句型
  //   關係相同的句型只取一個（不然兩個都對）；提示：判斷卡（一個一個問）→ 這一題要問的問題和說明
  function mixUnits(L, c) {
    var seen = {}, ps = [];
    L.sentences.forEach(function (p) {
      if (!p.combine || (p.flex && c.level !== 3)) return;
      var r = (p.combine.rel || KIND_REL[p.kind]) + (p.combine.q ? '|' + p.combine.q : '');
      if (seen[r]) return;
      seen[r] = true; ps.push(p);
    });
    return ps.length >= 2 ? [{ key: 'mix', items: ps, label: '混合合併' }] : [];
  }
  function mixSteps(L, unit, c) {
    var ps = unit.items, pats = ps.map(function (p) { return p.pattern; });
    var judgeCard = function () {
      return h('div', { class: 'ask3' }, h('div', { class: 'ask3-title' }, '🗂️ 判斷卡：一個一個問，答「是」就用那一個句型'),
        ps.map(function (p, k) {
          var R = relOf(p);
          return h('div', { class: 'ask3-q blk-' + ['n', 'r', 'v', 'a', 'q'][k % 5] }, h('span', { class: 'ask3-n' }, k + 1),
            h('span', { style: 'flex:1' }, R.q + ' → ', h('b', {}, R.yes + '：' + p.pattern)), sayBtn(R.q + '，' + R.yes + '，就用' + p.pattern));
        }));
    };
    var items = [];
    ps.forEach(function (p) {
      p.combine.pairs.filter(function (x) { return x.fit; }).slice(0, c.level === 1 ? 1 : 2).forEach(function (pr) { items.push({ p: p, pr: pr }); });
    });
    return [step('混合合併：兩件事是什麼關係？選出要用的句型。', 'quiz', function (stage, api) {
      var box = h('div');
      append(stage, box);
      runQuiz(box, shuffle(items).map(function (it) {
        var R = relOf(it.p), jc = null;
        return {
          say: it.pr.a + '。' + it.pr.b + '。' + (it.pr.c ? it.pr.c + '。' : ''), long: true, fixed: pats.slice(), options: [it.p.pattern], after: it.pr.j,
          hints: [
            { text: '照判斷卡，一個一個問自己。', on: function () { if (jc) jc.hidden = false; } },
            { text: '問自己：' + R.q + it.pr.why }
          ],
          prompt: function () {
            jc = judgeCard(); jc.hidden = c.level === 1 ? false : true;
            return h('div', {}, h('div', { class: 'sc-pair' + (it.pr.c ? ' three' : '') }, h('div', { class: 'sc-emoji' }, it.pr.e || ''),
              h('div', { class: 'sc-card sc-a' }, h('small', {}, '第一件事'), h('b', {}, it.pr.a + '。')),
              h('div', { class: 'sc-card sc-b' }, h('small', {}, '第二件事'), h('b', {}, it.pr.b + '。')),
              it.pr.c ? h('div', { class: 'sc-card sc-c' }, h('small', {}, '第三件事'), h('b', {}, it.pr.c + '。')) : null), jc);
          }
        };
      }), api);
    })];
  }

  // ════════════════════════════════════════════════
  //  短語短句「積木」鷹架（p.blocks）：我做 → 我們一起做 → 你做；每組 3 步、約 8 分鐘
  //  ① 認識積木：老師放聲思考（配圖），最後自己換一塊積木、看見意思跟著變（怎麼選都對）；課本例子配圖
  //  ② 一起想：看圖，「三個問題」一直在、一題選一塊、選項只有和圖有關的（等級 3 不做）
  //  ③ 看圖自己想：做的事和 ② 一樣（看圖組出整個短語），只是引導撤掉：問題藏在 💡、整個詞庫、一次組完
  //     （等級 1 一張圖、2、3 兩張；等級 3 只看圖）；做完可以加玩骰子「合理嗎？」
  //  積木顏色全站固定：紅 v＝做什麼、藍 n＝誰／什麼、紫 r＝後來怎樣、綠 a＝樣子、橘 q＝數量
  // ════════════════════════════════════════════════
  var BLK_COLOR = { v: '紅', n: '藍', r: '紫', a: '綠', q: '橘' };
  // 詞性小卡與「分一分」：詞性要看它在短語裡怎麼用（同一個詞放在不同地方，詞性可能不一樣）
  //   test：小卡上的說明（括號裡是可以試試的檢查方法）；why：分一分的說明（一定是「在這裡……」）
  var POS = {
    '名詞': { test: '說的是人、東西、地方或一件事（常常在「的」後面）', why: '在這裡，「{w}」說的是人、東西、地方或一件事，所以是名詞。' },
    '動詞': { test: '在做的動作（常常可以加「正在」試試看）', why: '在這裡，「{w}」是在做的動作，所以是動詞。' },
    '形容詞': { test: '說什麼樣子（常常可以加「很」試試看）', why: '在這裡，「{w}」說的是什麼樣子，所以是形容詞。' },
    '量詞': { test: '說多少、哪一個，後面接東西', why: '在這裡，「{w}」說的是多少、哪一個，所以是量詞。' },
    '疊字詞': { test: '兩個一樣的字疊起來，說出樣子', why: '在這裡，「{w}」用兩個一樣的字疊起來，說出樣子，所以是疊字詞。' },
    '疊字量詞': { test: '量詞疊起來，表示很多', why: '在這裡，「{w}」是量詞疊起來，表示很多，所以是疊字量詞。' },
    '摹聲詞': { test: '模仿聲音的詞', why: '在這裡，「{w}」是在模仿聲音，所以是摹聲詞。' }
  };
  var ASK3 = { n: '圖裡有誰？有什麼？', r: '他們有什麼反應？', a: '它是什麼樣子？', v: '用哪一個紅色積木連起來？', q: '有多少？' };  // 問自己的問題（通用版）
  var ASK_ORDER = ['n', 'r', 'v', 'a', 'q'];  // 想的順序：先看圖判斷主體（人／東西、反應、動作），再選樣子、數量
  function blockSteps(L, p, c) {
    var B = p.blocks, bank = p.bank, lv = c.level, scenes = p.scenes || [];
    // 一進來就在背景先載好這一組要用的圖（示範圖、課本例子、情境圖），到後面的步驟就會直接出現
    if (!CAPTURE) [p.pic].concat(p.examplePics || [], scenes.map(function (sc) { return sc.pic; })).forEach(function (name) {
      if (name) new Image().src = 'images/lesson' + L.id + '/' + encodeURIComponent(name) + '.webp';
    });
    var slots = [];  // 要選的格子（不是字串的）
    B.forEach(function (b, i) { if (typeof b !== 'string') slots.push(i); });
    var slotOf = function (k) { return B.findIndex(function (b) { return b.k === k; }); };
    // 同一個顏色可以有兩塊（例如兩塊藍色：誰、什麼）：k 是自己的名字，c 是顏色（沒寫就和 k 一樣）
    var ck = function (k) { var b = B[slotOf(k)]; return (b && b.c) || k; };
    var info = function (k, w) { return (bank[k] || []).find(function (x) { return x.w === w; }) || { w: w }; };
    var colorOf = function (i) { return BLK_COLOR[B[i].c || B[i].k] + '色'; };
    // 等級 1 先幫忙放好的積木（例如量詞），學生不用選
    var pre = lv === 1 ? (p.prefill1 || []) : [];
    // 想的順序（p.order 可以自己指定）；先放好的不算
    var ORDER = (p.order || ASK_ORDER.filter(function (k) { return slotOf(k) >= 0; })
      .concat(slots.map(function (i) { return B[i].k; }).filter(function (k) { return ASK_ORDER.indexOf(k) < 0; })))
      .filter(function (k) { return pre.indexOf(k) < 0; });
    var NQ = ['', '一', '兩', '三', '四', '五'][ORDER.length] || ORDER.length;
    var preFill = function (sc, parts, got) { pre.forEach(function (k) { var i = slotOf(k); parts[i] = sc.ans[i]; if (got) got[k] = sc.ans[i]; }); };
    // 合理嗎？（老師的語感為準）回傳 { st: 'ok' | 'bad' | 'rare', why }
    //   ok：符合 p.ok 的常見說法；bad：物品（x）或符合 p.bad；rare：少見說法（不算錯，只建議常見說法）
    //   自己寫的人名當作「人」
    var judge = function (parts) {
      var w = {};
      slots.forEach(function (i) { w[B[i].k] = parts[i]; });
      var fill = function (t) { return t.replace(/\{(\w)\}/g, function (m, k) { return w[k] || ''; }); };
      var hit = function (rule) { return Object.keys(rule).every(function (k) { return k === 'why' || rule[k].indexOf(w[k]) >= 0; }); };
      var dup = slots.find(function (i) { return parts[i] && slots.some(function (j) { return j < i && parts[j] === parts[i]; }); });
      if (dup != null) return { st: 'bad', why: '「' + parts[dup] + '」用了兩次，換一個不一樣的詞試試。' };
      var thing = slots.find(function (i) { return info(B[i].k, parts[i]).x; });
      if (thing != null) return { st: 'bad', why: fill(p.thingWhy || '「{n}」放在這裡怪怪的，換一個試試。') };
      var bad = (p.bad || []).find(hit);
      if (bad) return { st: 'bad', why: fill(bad.why) };
      if (!p.ok || p.ok.some(function (rule) { return Object.keys(rule).every(function (k) { return rule[k].indexOf(w[k]) >= 0 || (k === 'n' && !info('n', w.n).e); }); })) return { st: 'ok', why: '' };
      return { st: 'rare', why: '' };
    };
    var okParts = function (t) { return judge(t).st === 'ok'; };
    // 一個常見的說法（換一塊積木就合理的），給「少見」時建議用
    var altOf = function (parts) {
      var alt = null;
      slots.some(function (i) { return bank[B[i].k].some(function (x) { var u = parts.slice(); u[i] = x.w; if (!x.x && okParts(u)) { alt = u.join(''); return true; } }); });
      return alt;
    };
    // 和圖相符嗎？（fit 有列的顏色才檢查；紅色積木靠 judge）
    var fits = function (sc, parts) {
      return slots.every(function (i) { var f = sc.fit[B[i].k]; return !f || f.indexOf(parts[i]) >= 0; });
    };
    // 詞性：p.roles（和 model 一格對一格），照這個詞在短語裡的用法標
    var roleAt = function (i) { return (p.roles || [])[i] || ''; };
    var roleOfK = function (k) { return roleAt(slotOf(k)); };
    var ROLES = uniq(slots.map(roleAt).filter(Boolean));
    // 詞性小卡（可以展開）：這個短語用到的詞性＋怎麼檢查
    var posCard = function () {
      var rs = ROLES.filter(function (r) { return POS[r]; });
      if (!rs.length) return null;
      return h('details', { class: 'pos-card' }, h('summary', {}, '📒 詞性小卡：看它在短語裡怎麼用'),
        h('div', { class: 'pos-body' }, rs.map(function (r) {
          var m = r + '：' + POS[r].test;
          return h('div', { class: 'pos-row' }, h('b', {}, r), h('span', { style: 'flex:1' }, POS[r].test), sayBtn(m));
        })));
    };
    // 一塊積木：上面小字是積木名稱（詞性），下面是詞（空的顯示「？」）
    var blockEl = function (i, w, cls) {
      var b = B[i];
      if (typeof b === 'string') return h('span', { class: 'blk blk-glue' }, h('small', {}, ' '), h('b', {}, b));
      return h('span', { class: 'blk blk-' + (b.c || b.k) + (w ? '' : ' blank') + (cls ? ' ' + cls : '') },
        h('small', {}, b.name + (roleAt(i) ? '（' + roleAt(i) + '）' : '')), h('b', {}, w || '？'));
    };
    var row = function (parts, blankAt) {
      return h('div', { class: 'blk-row' }, B.map(function (b, i) { return blockEl(i, i === blankAt ? '' : parts[i]); }));
    };
    // 詞的按鈕（等級 1：有顏色和圖示；等級 2：有圖示；等級 3：只有字）——輔助逐步撤除
    var chipEl = function (k, x, onTap) {
      var b = h('button', { type: 'button', class: 'bchip' + (lv === 1 ? ' blk-' + ck(k) : ' plain') }, x.e && lv < 3 ? h('i', {}, x.e) : null, x.w);
      b.addEventListener('click', function () { onTap(b); });
      return b;
    };
    // 情境圖＋說明（等級 3 只看圖，說明要按 🔊 才聽）
    var sceneEl = function (sc, hideText) {
      return h('div', { class: 'scene' }, picEl(L.id, sc.pic, true),
        h('div', { class: 'row', style: 'justify-content:center' }, hideText ? null : h('div', { class: 'scene-say' }, sc.say), sayBtn(sc.say, '情境')));
    };
    // 選了和圖不符的詞時要說的話：這個詞自己的說明（p.missWord）→ 這張圖的說明（sc.miss）→ 通用的問句
    var missText = function (sc, k, w) {
      return (p.missWord || {})[w] || (sc.miss || {})[k] ||
        (({ n: '再看一次圖：圖裡有「' + w + '」嗎？', a: '再看一次圖：圖裡的東西是「' + w + '」的嗎？', q: '再看一次圖：圖裡的東西要用「' + w + '」嗎？', r: '再看一次圖：圖裡的人有「' + w + '」嗎？' })[ck(k)] || '再看一次圖：圖裡的人是在「' + w + '」嗎？') + (sc.q && sc.q[k] ? sc.q[k] : '');
    };
    // 三個問題卡：自己問自己（active：現在在想哪一題；got：已經想好的詞）
    var askCard = function (sc, active, got) {
      return h('div', { class: 'ask3' }, h('div', { class: 'ask3-title' }, '🤔 想一想，問自己' + NQ + '個問題：'),
        ORDER.map(function (k, n) {
          var q = (sc && sc.q && sc.q[k]) || ASK3[k] || ASK3[ck(k)], i = slotOf(k);
          return h('div', { class: 'ask3-q blk-' + ck(k) + (active === k ? ' on' : '') + (got && got[k] ? ' done' : '') },
            h('span', { class: 'ask3-n' }, (n + 1)), h('span', { style: 'flex:1' }, q, h('small', {}, '（' + colorOf(i) + '積木）')),
            got && got[k] ? h('b', {}, '✓ ' + got[k]) : null, sayBtn(q));
        }));
    };
    var made = [];  // 這一組造出來的短語
    var madeEl = function () {
      return made.length ? h('div', { class: 'made-list' }, h('b', {}, '⭐ 我造的短語：'), made.map(function (t) { return h('span', { class: 'made-chip' }, t); })) : null;
    };
    var addMade = function (t) { if (made.indexOf(t) < 0) made.push(t); };
    var list = [];

    // ① 認識積木：老師放聲思考，一塊一塊點（配圖）
    list.push(step('認識積木：看看老師怎麼想，一塊一塊組成短語。', 'intro', function (stage, api) {
      var k = -1, txt = h('div', { class: 'think-txt' });
      var blocks = B.map(function (b, i) { return blockEl(i, p.model[i]); });
      var go = nextBtn('我知道了，開始練習 →', api.next);
      // 等級 1、2 要做完「分一分」才能下一步（老師講解可以不聽完）；沒有分一分的短語直接可以下一步
      var canSort = ROLES.length >= 1;
      go.disabled = lv !== 3 && canSort;
      var ex = h('div', { class: 'blk-examples', hidden: true }, h('div', { class: 'sub' }, '課本裡還有這些例子（看圖想一想）：'),
        h('div', { class: 'ex-grid' }, (p.examples || []).map(function (e, n) {
          var say = (p.exampleSay || [])[n] || '';
          return h('div', { class: 'ex-card' }, p.examplePics ? picEl(L.id, p.examplePics[n]) : null,
            h('div', {}, h('div', { class: 'row' }, row(e), sayBtn(e.join('') + '。' + say)), say ? h('div', { class: 'ex-say' }, say) : null));
        })));
      var btn = h('button', { class: 'btn btn-primary', type: 'button' }, '▶ 聽老師怎麼想');
      btn.addEventListener('click', function () {
        if (k >= p.think.length - 1) return;
        k++;
        var t = p.think[k];
        blocks.forEach(function (el, i) { el.classList.toggle('lit', t.at === i || t.at === -1); });
        // 老師放聲思考時說出詞性（照資料的詞性名稱）
        var tSay = t.say + (t.at >= 0 && roleAt(t.at) ? '這種詞叫' + roleAt(t.at) + '。' : '');
        txt.innerHTML = ''; append(txt, h('span', { style: 'flex:1' }, '🧑‍🏫 ' + tSay), sayBtn(tSay));
        speak(tSay);
        if (k >= p.think.length - 1) { btn.hidden = true; ex.hidden = false; }
        else btn.textContent = '▶ 下一塊（' + (k + 2) + '／' + p.think.length + '）';
      });
      // 分一分：一開始就有按鈕，不用等老師講完（換你試試已經拿掉）
      var sortBox = h('div', { class: 'try-box sort-box', hidden: true }), sorted = false;
      var sortBtn = h('button', { class: 'btn btn-ghost sort-btn', type: 'button', hidden: !canSort }, '🧩 分一分：這些詞是什麼詞？');
      sortBtn.addEventListener('click', function () { sortBtn.hidden = true; sortBox.hidden = false; runSort(); sortBox.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
      // 分一分：詞放回短語裡問（同一個詞在不同地方，詞性可能不一樣），選它在這裡是哪一種詞
      //   短語：先用課本的短語換掉那一格；不合理就用情境的答案；再不行就找一個合理的組合
      function phraseWith(i, w) {
        var t = p.model.slice(); t[i] = w;
        if (okParts(t)) return t;
        for (var s = 0; s < scenes.length; s++) { t = scenes[s].ans.slice(); t[i] = w; if (okParts(t)) return t; }
        var found = null;
        (function fill(j, cur) {
          if (found) return;
          if (j >= slots.length) { if (okParts(cur)) found = cur.slice(); return; }
          var si = slots[j];
          if (si === i) { fill(j + 1, cur); return; }
          (bank[B[si].k] || []).forEach(function (x) { if (!found && !x.x) { cur[si] = x.w; fill(j + 1, cur); } });
        })(0, (function () { var c0 = p.model.slice(); c0[i] = w; return c0; })());
        return found;
      }
      function runSort() {
        if (sortBox.firstChild) return;
        var words = [];
        ROLES.forEach(function (r) {
          var pool = [];
          slots.forEach(function (i) { if (roleAt(i) === r) (bank[B[i].k] || []).forEach(function (x) { if (!x.x && !pool.some(function (y) { return y.w === x.w; })) pool.push({ w: x.w, i: i }); }); });
          shuffle(pool).forEach(function (o) {
            if (words.filter(function (x) { return x.r === r; }).length >= (ROLES.length > 2 ? 1 : ROLES.length === 2 ? 2 : 4)) return;
            var ph = phraseWith(o.i, o.w);
            if (ph) words.push({ w: o.w, r: r, i: o.i, ph: ph });
          });
        });
        words = shuffle(words).slice(0, 5);
        if (!words.length) { sorted = true; go.disabled = false; sortBox.hidden = true; return; }
        // 選項：名詞、動詞、形容詞、量詞一定有，再加上這個短語用到的特別詞性（疊字詞等）
        var SORT_OPTS = uniq(['名詞', '動詞', '形容詞', '量詞'].concat(ROLES));
        var NEAR = { '疊字詞': '形容詞', '疊字量詞': '量詞', '摹聲詞': '形容詞' };
        var q = 0, box = h('div'), done = h('div');
        var ask = '分一分：在這個短語裡，畫線的詞是哪一種詞？';
        append(sortBox, h('div', { class: 'row' }, h('div', { class: 'sub', style: 'flex:1' }, ask), sayBtn(ask)), box, done);
        function one() {
          box.innerHTML = '';
          var it = words[q], fb = h('div'), solved = false;
          var why = function (r) { return (POS[r] ? POS[r].why : '「{w}」是' + r + '。').replace('{w}', it.w); };
          var phEl = h('div', { class: 'sort-word' }, it.ph.map(function (x, k) { return k === it.i ? h('u', { class: 'sort-hl' }, x) : x; }));
          append(box, h('div', { class: 'row', style: 'justify-content:center' }, phEl, sayBtn(it.ph.join(''))),
            h('div', { class: 'row', style: 'justify-content:center;gap:10px;flex-wrap:wrap' }, SORT_OPTS.map(function (r) {
              var b = h('button', { type: 'button', class: 'btn btn-ghost' }, r);
              b.addEventListener('click', function () {
                if (solved) return;
                if (r === it.r) {
                  solved = true; sfx.right(); b.classList.add('right');
                  fb.innerHTML = ''; var m = '對了！' + why(r);
                  append(fb, h('div', { class: 'hintbox' }, '✅', h('span', { style: 'flex:1' }, m), sayBtn(m)));
                  speak(m);
                  setTimeout(function () { q++; if (q < words.length) one(); else finish(); }, 1600);
                } else {
                  sfx.wrong(); b.disabled = true;
                  // 疊字詞／形容詞、疊字量詞／量詞、摹聲詞／形容詞：不算錯得離譜，提醒選更準確的
                  var near = NEAR[it.r] === r;
                  fb.innerHTML = ''; var m2 = near ? '「' + it.w + '」也是在說' + (r === '量詞' ? '多少' : '樣子') + '，不過這裡要選更準確的：它是' + (it.r === '摹聲詞' ? '模仿聲音的詞' : '疊起來的詞') + '。' : '再想一想。' + why(it.r).replace(/，所以是.+$/, '。');
                  append(fb, h('div', { class: 'hintbox' }, '💡', h('span', { style: 'flex:1' }, m2), sayBtn(m2)));
                  speak(m2);
                }
              });
              return b;
            })), fb);
        }
        function finish() {
          sorted = true; box.innerHTML = ''; ex.hidden = false;
          append(done, h('div', { class: 'praise' }, '分好了！'));
          go.disabled = false;
        }
        one();
      }
      append(stage, h('div', { class: 'card pattern-card' },
        h('span', { class: 'kind' }, p.kind || '短語練習'),
        p.pic ? picEl(L.id, p.pic, true) : null,
        h('div', { class: 'row', style: 'justify-content:center' }, h('div', { class: 'blk-row big' }, blocks), sayBtn(p.model.join(''))),
        h('div', { class: 'row', style: 'justify-content:center' }, h('div', { class: 'explain' }, p.explain), sayBtn(p.explain)),
        posCard(),
        txt, h('div', { class: 'row', style: 'justify-content:center;gap:10px;flex-wrap:wrap;margin:10px 0' }, btn, sortBtn), sortBox, ex),
        h('div', { style: 'margin-top:16px' }, go));
    }));

    // ② 一起想：看圖，照三個問題一塊一塊選（引導練習）
    if (scenes.length && p.guided && lv < 3) list.push(step('一起想：看圖，問自己幾個問題，一塊一塊選積木。', 'quiz', function (stage, api) {
      var ids = p.guided, q = 0;
      function show() {
        stopSpeak(); stage.innerHTML = '';
        var sc = scenes[ids[q]], parts = B.map(function (b) { return typeof b === 'string' ? b : ''; });
        var got = {}, step3 = 0, miss = 0, fb = h('div', { class: 'feedback' });
        preFill(sc, parts, got);
        var top = h('div'), card = h('div'), pickBox = h('div');
        function draw() {
          var k = ORDER[step3], i = slotOf(k);
          top.innerHTML = ''; append(top, row(parts));
          card.innerHTML = ''; append(card, askCard(sc, k, got));
          pickBox.innerHTML = '';
          if (k == null) return;
          // 選項：藍、紫只放和圖有關的（相符＋明顯不符），紅色全部
          var isV = ck(k) === 'v';
          var opts = isV ? bank[k].slice() : bank[k].filter(function (x) { return !x.x && ((sc.fit[k] || []).indexOf(x.w) >= 0 || ((sc.no || {})[k] || []).indexOf(x.w) >= 0); });
          var right = sc.ans[i], chips = [];
          shuffle(opts).forEach(function (x) {
            chips.push(chipEl(k, x, function (b) {
              var t = parts.slice(); t[i] = x.w;
              var used = slots.some(function (j) { return j !== i && parts[j] === x.w; });   // 兩塊同色積木不能放一樣的詞
              var ok = !used && (isV && !sc.fit[k] ? okParts(t) : (sc.fit[k] || []).indexOf(x.w) >= 0);
              fb.innerHTML = '';
              if (ok) {
                api.record(miss === 0); miss = 0; sfx.right();
                parts[i] = x.w; got[k] = x.w; step3++;
                if (step3 >= ORDER.length) return finish();
                draw();
                var nk = ORDER[step3];
                speak((sc.q || {})[nk] || ASK3[nk] || ASK3[ck(nk)]);
              } else {
                miss++; sfx.wrong(); b.disabled = true; b.classList.add('wrong', 'shake');
                var m = used ? '「' + x.w + '」已經用過了，選另一個。' : isV && !sc.fit[k] ? (judge(t).why || '念念看「' + t.join('') + '」，通順嗎？換一個試試。')
                  : missText(sc, k, x.w);
                append(fb, h('div', { class: 'hintbox' }, '💡', h('span', { style: 'flex:1' }, m), sayBtn(m)));
                speak(m);
                if (miss >= c.wrongLimit) chips.forEach(function (cb) { if (cb.textContent.indexOf(right) >= 0) cb.classList.add('reveal'); });
              }
            }));
          });
          append(pickBox, h('div', { class: 'bchips' }, chips));
        }
        function finish() {
          var t = parts.join('');
          top.innerHTML = ''; append(top, row(parts)); top.firstChild.classList.add('pop');
          card.innerHTML = ''; append(card, askCard(sc, null, got));
          pickBox.innerHTML = ''; addMade(t);
          append(fb, h('div', { class: 'row', style: 'justify-content:center' }, h('div', { class: 'praise' }, '你想出來了：「' + t + '」！'), sayBtn(t)),
            nextBtn(q < ids.length - 1 ? '下一張圖 →' : '完成 →', function () { q++; if (q < ids.length) show(); else api.next(); }));
          speak(t);
        }
        append(stage, qbar(q, ids.length), sceneEl(sc, false), h('div', { class: 'prompt' }, top), card, pickBox, fb);
        draw();
        speak(sc.say + '。' + ((sc.q || {})[ORDER[0]] || ASK3[ck(ORDER[0])]));
      }
      show();
    }));

    // ③ 看圖自己想：自己選積木造短語；提示：三個問題 → 哪一塊要換 → 放好一塊；做完可以玩骰子
    if (scenes.length && p.own) list.push(step('看圖自己想：看圖，自己選積木造一個短語。', 'quiz', function (stage, api) {
      var q = 0, own = lv === 1 ? p.own.slice(0, 1) : p.own;
      function show() {
        stopSpeak(); stage.innerHTML = '';
        // 照想的順序：先選圖的主體（藍／紅），再選樣子、數量；學生也可以自己點別塊
        var order = ORDER.map(slotOf);
        var sc = scenes[own[q]], parts = B.map(function (b) { return typeof b === 'string' ? b : ''; }), cur = order[0];
        preFill(sc, parts);
        var tier = 0, first = true, top = h('div'), card = h('div'), pickBox = h('div'), fb = h('div', { class: 'feedback' });
        var full = function () { return slots.every(function (i) { return parts[i]; }); };
        function draw() {
          top.innerHTML = '';
          append(top, h('div', { class: 'blk-row big' }, B.map(function (b, i) {
            if (typeof b === 'string') return blockEl(i, b);
            var el = blockEl(i, parts[i], i === cur ? 'cur' : '');
            el.setAttribute('role', 'button');
            if (pre.indexOf(b.k) < 0) el.addEventListener('click', function () { cur = i; draw(); });   // 先放好的不能換
            return el;
          })));
          pickBox.innerHTML = '';
          var k = B[cur].k;
          // 等級 1 只放和圖有關的詞，選項少一點
          var words = bank[k].filter(function (x) { return !x.x && (lv > 1 || ck(k) === 'v' || (sc.fit[k] || []).indexOf(x.w) >= 0 || ((sc.no || {})[k] || []).indexOf(x.w) >= 0); });
          var none = order.every(function (i) { return !parts[i]; });
          append(pickBox, h('div', { class: 'sub' }, (none ? '先看圖，圖裡主要是什麼？選' : '選') + colorOf(cur) + '的詞：' + B[cur].name),
            h('div', { class: 'bchips' }, words.map(function (x) {
              var b = chipEl(k, x, function () {
                parts[cur] = x.w; fb.innerHTML = '';
                var nxt = order.find(function (j) { return !parts[j]; });
                if (nxt != null) cur = nxt;
                draw();
              });
              if (parts[cur] === x.w) b.classList.add('picked');
              return b;
            })));
          if (full()) {
            var done = h('button', { type: 'button', class: 'btn btn-primary' }, '✅ 我造好了');
            done.addEventListener('click', check);
            append(pickBox, h('div', { class: 'row', style: 'justify-content:center;margin-top:6px' }, h('div', { class: 'sentence judge-s' }, parts.join('')), sayBtn(parts.join('')), done));
          }
        }
        function say(m, icon) { fb.innerHTML = ''; append(fb, h('div', { class: 'hintbox' }, icon || '💡', h('span', { style: 'flex:1' }, m), sayBtn(m))); speak(m); }
        function check() {
          var t = parts.join(''), J = judge(parts);
          if (J.st === 'ok' && fits(sc, parts)) {
            api.record(first); sfx.right(); addMade(t);
            fb.innerHTML = '';
            append(fb, h('div', { class: 'row', style: 'justify-content:center' }, h('div', { class: 'praise' }, '你自己想出來了：「' + t + '」！'), sayBtn(t)),
              q < own.length - 1 ? nextBtn('下一張圖 →', function () { q++; show(); }) : endPart());
            speak(t + '。你自己想出來了！');
            return;
          }
          if (first) { api.record(false); first = false; }
          sfx.wrong();
          // 先看和圖符不符（從主體開始），再看搭配合不合理
          var miss = order.find(function (i) { var f = sc.fit[B[i].k]; return f && f.indexOf(parts[i]) < 0; });
          if (miss != null) { cur = miss; draw(); return say('和圖不一樣喔。' + missText(sc, B[miss].k, parts[miss])); }
          if (J.st === 'bad') return say(J.why, '🤔');
          var alt = altOf(parts);
          say('「' + t + '」這樣說比較少見。' + (alt ? '換成「' + alt + '」，大家會更常這樣說。' : '換一塊積木試試看！'), '💬');
        }
        // 💡 提示：① 三個問題 → ② 指出要換哪一塊 → ③ 幫你放好一塊
        var hb = h('button', { class: 'btn btn-ghost', type: 'button' }, '💡 提示');
        hb.addEventListener('click', function () {
          first && api.record(false); first = false; tier++;
          if (tier === 1) { card.innerHTML = ''; append(card, askCard(sc, null)); return say('照順序問自己' + NQ + '個問題，一題選一塊積木。'); }
          var wrongAt = order.find(function (i) { return parts[i] !== sc.ans[i] && !(sc.fit[B[i].k] && sc.fit[B[i].k].indexOf(parts[i]) >= 0); });
          if (wrongAt == null) return say('積木都可以了，按「✅ 我造好了」。');
          cur = wrongAt; draw();
          var rw = roleAt(wrongAt);
          if (tier === 2) return say('看亮起來的那一塊：' + ((sc.q || {})[B[wrongAt].k] || ASK3[B[wrongAt].k] || ASK3[ck(B[wrongAt].k)]) +
            (rw && POS[rw] ? '這一塊放' + rw + '（' + POS[rw].test + '）。' : ''));
          parts[wrongAt] = sc.ans[wrongAt]; draw();
          say('老師幫你放好「' + sc.ans[wrongAt] + '」了。再想想其他的積木。');
        });
        if (lv === 1) append(card, askCard(sc, null));  // 等級 1 一開始就有三個問題
        append(stage, qbar(q, own.length), sceneEl(sc, lv === 3), h('div', { class: 'prompt' }, top), card, pickBox,
          c.hint ? h('div', { class: 'tools' }, hb) : null, posCard(), fb);
        draw();
        speak(lv === 3 ? '看圖，自己造一個短語。' : sc.say);
      }
      // 做完：完成，或加玩骰子
      function endPart() {
        var box = h('div'), diceBox = h('div');
        var more = h('button', { type: 'button', class: 'btn btn-ghost' }, '🎲 加碼：擲骰子，找出怪怪的短語');
        more.addEventListener('click', function () { more.remove(); diceGame(diceBox); });
        append(box, h('div', { class: 'row', style: 'justify-content:center;gap:10px;flex-wrap:wrap' }, more), diceBox, h('div', { style: 'margin-top:12px' }, nextBtn('完成 →', api.next)));
        return box;
      }
      show();
    }));

    // 骰子：擲出明確的組合（約一半合理、一半怪怪的），學生判斷「合理嗎？」
    function diceGame(box) {
      var parts = B.map(function (b) { return typeof b === 'string' ? b : ''; }), judged = false, score = { n: 0, ok: 0 };
      var top = h('div'), fb = h('div'), btns = h('div', { class: 'row', style: 'justify-content:center;gap:12px' });
      var dice = h('button', { type: 'button', class: 'btn btn-ghost dice' }, '🎲 擲骰子'), tally = h('span', { class: 'muted dice-tally' });
      function roll() {
        var wantOk = Math.random() < 0.5;
        for (var tries = 0; tries < 200; tries++) {
          slots.forEach(function (i) { parts[i] = pick(bank[B[i].k]).w; });
          if (judge(parts).st === (wantOk ? 'ok' : 'bad')) break;
        }
        judged = false; fb.innerHTML = ''; dice.classList.remove('again');
        dice.classList.remove('roll'); void dice.offsetWidth; dice.classList.add('roll');
        top.innerHTML = ''; append(top, row(parts), h('div', { class: 'row', style: 'justify-content:center' }, h('div', { class: 'sentence judge-s' }, parts.join('')), sayBtn(parts.join(''))));
        btns.hidden = false;
        speak(parts.join('') + '。合理嗎？');
      }
      function decide(saysOk) {
        if (judged) return;
        judged = true;
        // 判斷只有兩種：合理／怪怪的（少見說法也算合理）。答錯直接說哪裡不合，再按骰子玩下一題
        var J = judge(parts), isOk = J.st !== 'bad', right = saysOk === isOk, s = parts.join(''), m;
        if (isOk) m = right ? '答對了！「' + s + '」很合理。' : '答錯了。「' + s + '」是合理的，再念一次聽聽看。';
        else {
          // 骰子不能換積木，拿掉「換一個……試試」這類的話，只留解釋
          var why = J.why.replace(/，?[^，。！？]*換[^，。！？]*[。！？]?/g, '').trim();
          why = why ? why.replace(/[^。！？]$/, '$&。') : '這幾塊積木放在一起怪怪的。';
          m = right ? '答對了！' + why : '答錯了。這個短語怪怪的：' + why;
        }
        score.n++; if (right) score.ok++;
        right ? sfx.right() : sfx.wrong();
        btns.hidden = true;
        tally.textContent = '玩了 ' + score.n + ' 題・答對 ' + score.ok + ' 題';
        dice.classList.add('again');   // 提醒：按骰子再玩一題
        fb.innerHTML = '';
        append(fb, h('div', { class: 'hintbox' }, right ? '✅' : '❌', h('span', { style: 'flex:1' }, m), sayBtn(m)));
        speak(m);
      }
      var yes = h('button', { type: 'button', class: 'btn btn-primary' }, '👍 合理');
      var no = h('button', { type: 'button', class: 'btn btn-ghost' }, '🤔 怪怪的');
      yes.addEventListener('click', function () { decide(true); });
      no.addEventListener('click', function () { decide(false); });
      dice.addEventListener('click', roll);
      btns.hidden = true; append(btns, yes, no);
      box.innerHTML = '';
      append(box, h('div', { class: 'dice-game' }, h('div', { class: 'sub' }, '擲骰子，念一念，這個短語合理嗎？想玩幾次都可以，玩夠了按「完成」。'),
        h('div', { class: 'row', style: 'justify-content:center;gap:12px;margin:6px 0;flex-wrap:wrap' }, dice, tally), top, btns, fb));
      roll();
    }

    return list;
  }

  // 讀懂課文：畫面上方的小課文地圖。點一格會展開那一部分的大意和課文；light(i) 讓第 i 格亮起來並展開
  function readingMiniMap(lid, R) {
    var open = -1, lightKeys = null, detail = h('div', { class: 'mmap-detail', hidden: true });
    var boxes = R.map.map(function (m, k) {
      var b = h('button', { type: 'button', class: 'mmap-box', 'aria-label': m.tag + '：' + m.title }, h('b', {}, m.tag), h('span', {}, m.title));
      b.addEventListener('click', function () { toggle(k); });
      return b;
    });
    function toggle(k, force) {
      if (open === k && !force) { open = -1; detail.hidden = true; boxes[k].classList.remove('on'); return; }
      boxes.forEach(function (b, j) { b.classList.toggle('on', j === k); });
      open = k;
      var m = R.map[k], ps = m.paras, text = [];
      ps.forEach(function (no) { var x = (R.paras || []).find(function (pp) { return pp.no === no; }); if (x) text = text.concat(x.text); });
      var range = ps.length > 1 ? ps[0] + '～' + ps[ps.length - 1] : String(ps[0]);
      detail.innerHTML = '';
      append(detail, h('div', { class: 'mmap-sum' }, h('b', {}, m.tag + '：'), m.sum), text.length ? readingParaEl(lid, { no: range, text: text, keys: lightKeys }, !!lightKeys) : null);
      detail.hidden = false;
    }
    var el = h('div', { class: 'mmap' },
      h('div', { class: 'mmap-label' }, '🗺️ 課文地圖（點一格可以看那幾' + (R.unit || '段') + '課文）'),
      h('div', { class: 'mmap-row' + (R.map.length > 5 ? ' wrap' : '') }, mapRows(R.map, boxes, 'mmap')),
      detail);
    return {
      el: el,
      // keys：要用螢光筆畫出的證據（分類時用）
      light: function (k, keys) {
        boxes.forEach(function (b, j) { b.classList.toggle('lit', j === k); });
        lightKeys = keys || null;
        toggle(k, true);
        lightKeys = null;
      }
    };
  }

  // 「第 2～3 段」（詩用「節」）
  function rangeText(R, ps) {
    var u = R.unit || '段';
    return ps.length > 1 ? '第 ' + ps[0] + '～' + ps[ps.length - 1] + ' ' + u : '第 ' + ps[0] + ' ' + u;
  }

  // 課文地圖的排法：一般一格接一格（箭頭）；branch 的格子（說明文的「分說」）並排成一組
  function mapRows(map, boxes, cls) {
    var out = [], grp = null;
    map.forEach(function (m, k) {
      if (m.branch) {
        if (!grp) { grp = h('div', { class: cls + '-branch' }); if (out.length) out.push(h('span', { class: cls + '-arrow', 'aria-hidden': 'true' }, cls === 'rmap' ? '↓' : '→')); out.push(grp); }
        grp.appendChild(boxes[k]);
        return;
      }
      grp = null;
      if (out.length) out.push(h('span', { class: cls + '-arrow', 'aria-hidden': 'true' }, cls === 'rmap' ? '↓' : '→'));
      out.push(boxes[k]);
    });
    return out;
  }

  // 讀懂課文「一段一段讀」：顯示課文第 p.no 段（p.text 是課文段落的索引）；
  // 關鍵句先標好 rkey，外框加上 show-key 才會出現螢光筆（等級 1 一開始就出現，其他等級按提示或答錯才出現）。
  // 課文還沒解鎖時，只顯示段落編號和解鎖提示。
  function readingParaEl(lid, p, showKey) {
    var R = READINGS[lid], LR = (LESSONS[lid] && LESSONS[lid].reading) || {};
    var head = h('div', { class: 'sub', style: 'margin:0 0 6px' }, '第 ' + p.no + ' ' + (LR.unit || '段'));
    if (!R) {
      return h('div', {}, head, h('div', { class: 'note', style: 'text-align:left' }, '🔒 課文還沒解鎖。請老師回到本課，再點一次「讀懂課文」輸入教室密碼。'));
    }
    var all = [];
    R.sections.forEach(function (sec) { sec.paras.forEach(function (pa) { all.push(pa); }); });
    var box = h('div', { class: 'rpara' + (LR.poem ? ' poem' : '') }), say = '';
    // 課文詞語：畫底線，點一下在段落下面出現意思（長的詞先找，不重疊）
    var TW = ((LESSONS[lid] || {}).textWords || []).slice().sort(function (a, b) { return b.w.length - a.w.length; });
    var twBox = h('div', { class: 'tw-box', hidden: true }), twOn = null;
    function showTw(el, x) {
      if (twOn) twOn.classList.remove('on');
      if (twOn === el) { twOn = null; twBox.hidden = true; return; }
      twOn = el; el.classList.add('on');
      twBox.innerHTML = '';
      append(twBox, h('b', {}, x.w), h('span', { style: 'flex:1' }, x.meaning), sayBtn(x.w + '。' + x.meaning));
      twBox.hidden = false;
      speak(x.w + '。' + x.meaning);
    }
    p.text.forEach(function (ti) {
      var pa = all[ti] || [], full = pa.map(function (t) { return t[0]; }).join('');
      var twAt = {}, used = {};
      TW.forEach(function (x) {
        for (var s = full.indexOf(x.w); s >= 0; s = full.indexOf(x.w, s + 1)) {
          var free = true;
          for (var q = s; q < s + x.w.length; q++) if (used[q]) free = false;
          if (!free) continue;
          for (q = s; q < s + x.w.length; q++) used[q] = true;
          twAt[s] = x;
        }
      });
      var wrap = null, left = 0;
      // 要畫螢光筆的字（keys 可以有好幾句，對應正確答案裡的每個重點）
      // keys2：上下文線索（畫底線，外框加上 show-ctx 才出現）
      var mark = {}, mark2 = {}, at = 0;
      (p.keys || (p.key ? [p.key] : [])).forEach(function (k) {
        var ks = full.indexOf(k);
        for (var x = ks; ks >= 0 && x < ks + k.length; x++) mark[x] = true;
      });
      (p.keys2 || []).forEach(function (k) {
        var ks = full.indexOf(k);
        for (var x = ks; ks >= 0 && x < ks + k.length; x++) mark2[x] = true;
      });
      var line = h('p', { class: 'reader-p' });
      pa.forEach(function (tok) {
        var w = tok[0], zs = tok[1] ? tok[1].split(' ') : [];
        Array.from(w).forEach(function (ch, i) {
          var el = zs[i] ? h('span', { class: 'rc' }, withZy(ch, zs[i])) : h('span', { class: 'rc punct' }, ch);
          if (mark[at]) el.classList.add('rkey');
          if (mark2[at]) el.classList.add('rkey2');
          if (twAt[at]) {
            var x = twAt[at];
            wrap = h('span', { class: 'tw', role: 'button', tabindex: '0', 'aria-label': '課文詞語：' + x.w });
            wrap.addEventListener('click', (function (wEl, xx) { return function (e) { e.stopPropagation(); showTw(wEl, xx); }; })(wrap, x));
            line.appendChild(wrap); left = x.w.length;
          }
          if (left > 0) { wrap.appendChild(el); left--; } else line.appendChild(el);
          at++;
        });
        say += tok[2] && tok[2].length === w.length ? tok[2] : w;
      });
      box.appendChild(line);
    });
    return h('div', { class: showKey ? 'show-key' : '' }, h('div', { class: 'row', style: 'justify-content:center;gap:8px' }, head, sayBtn(say, '第 ' + p.no + ' 段')), box, twBox);
  }

  // ── 教室密碼：課文全文加密存放（data/reading.enc.js），輸入密碼後才在這台裝置解開 ──
  // 解開後的金鑰記在這台裝置（localStorage），之後不用再輸入；老師設定頁可以「鎖上」。
  var ENC = window.READINGS_ENC || null;
  var CLASS_KEY = 'tm-classkey';
  function hasReading(lid) { return !!READINGS[lid] || !!(ENC && ENC.lessons.indexOf(lid) >= 0); }
  function b64(s) { var bin = atob(s), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
  function unb64(buf) { var u = new Uint8Array(buf), s = ''; for (var i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); }
  function cryptoOk() { return !!(window.crypto && window.crypto.subtle); }
  function decryptWith(key) {
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(ENC.iv) }, key, b64(ENC.data)).then(function (buf) {
      var obj = JSON.parse(new TextDecoder().decode(buf));
      Object.keys(obj).forEach(function (k) { READINGS[k] = obj[k]; });
      return key;
    });
  }
  function unlockWithPassword(pw) {
    var enc = new TextEncoder();
    return crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveKey']).then(function (base) {
      return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64(ENC.salt), iterations: ENC.iter, hash: 'SHA-256' },
        base, { name: 'AES-GCM', length: 256 }, true, ['decrypt']);
    }).then(decryptWith).then(function (key) {
      return crypto.subtle.exportKey('raw', key).then(function (raw) {
        try { localStorage.setItem(CLASS_KEY, unb64(raw)); } catch (e) { /* 無法記住：下次再輸入 */ }
      });
    });
  }
  function unlockFromStore() {
    var raw = null;
    try { raw = localStorage.getItem(CLASS_KEY); } catch (e) { raw = null; }
    if (!ENC || !raw || !cryptoOk()) return Promise.resolve(false);
    return crypto.subtle.importKey('raw', b64(raw), { name: 'AES-GCM' }, false, ['decrypt'])
      .then(decryptWith).then(function () { return true; })
      .catch(function () { try { localStorage.removeItem(CLASS_KEY); } catch (e) { } return false; });
  }
  function lockReadings() {
    try { localStorage.removeItem(CLASS_KEY); } catch (e) { }
    if (ENC) Object.keys(READINGS).forEach(function (k) { delete READINGS[k]; });
  }
  function renderUnlock(kind, lid) {
    var no = parseInt(lid, 10);
    var crumbs = [{ text: '首頁', href: '#/' }];
    if (LESSONS[lid]) crumbs.push({ text: '第 ' + no + ' 課', href: '#/lesson/' + lid });
    crumbs.push({ text: { read: '課文點讀', score: '朗讀挑戰', reading: '讀懂課文' }[kind] });
    var main = shell(crumbs);
    var input = h('input', { type: 'password', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': '教室密碼' });
    var msg = h('p', { class: 'muted', style: 'min-height:1.6em;margin:0' });
    var go = h('button', { class: 'btn btn-primary btn-block', type: 'button' }, '進入教室 →');
    var busy = false;
    function submit() {
      var pw = input.value.trim();
      if (!pw || busy) return;
      if (!cryptoOk()) { msg.textContent = '這個瀏覽器不支援解鎖，請改用 Safari 或 Chrome 開啟正式網址。'; return; }
      busy = true; go.disabled = true; msg.textContent = '開門中……';
      unlockWithPassword(pw).then(function () { sfx.right(); route(); })
        .catch(function () {
          busy = false; go.disabled = false; input.value = '';
          msg.textContent = '密碼不對，再試一次。'; sfx.wrong();
          input.classList.remove('shake'); void input.offsetWidth; input.classList.add('shake');
        });
    }
    go.addEventListener('click', submit);
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); });
    append(main, h('div', { class: 'card gate', style: 'max-width:520px;margin:20px auto;text-align:center' },
      h('div', { style: 'font-size:56px' }, '🔒'),
      h('div', { class: 'row', style: 'justify-content:center' }, h('h2', {}, '請輸入教室密碼'), sayBtn('請輸入教室密碼，進入課文教室。')),
      h('p', { class: 'muted', style: 'line-height:1.8' }, '課文只給班上同學使用，', h('br'), '輸入一次後，這台 iPad 會記住。'),
      input, msg, go));
    setTimeout(function () { input.focus(); }, 50);
  }

  function renderReader(lid) {
    var R = READINGS[lid], info = LESSON_LIST.find(function (l) { return l.id === lid; }) || {};
    var no = parseInt(lid, 10);
    var crumbs = [{ text: '首頁', href: '#/' }];
    if (LESSONS[lid]) crumbs.push({ text: '第 ' + no + ' 課', href: '#/lesson/' + lid });
    crumbs.push({ text: '課文點讀' });
    var main = shell(crumbs, 'var(--c-reading)');
    var mode = 'word', playing = false, cur = [];
    var units = { char: [], word: [], sent: [] };   // 每個模式的點讀單位：{ els:[], text }
    var SENT_END = /[，。？！；：]/;

    function clearHl() { cur.forEach(function (e) { e.classList.remove('hl-read'); }); cur = []; }
    function play(u) {
      clearHl(); u.els.forEach(function (e) { e.classList.add('hl-read'); }); cur = u.els;
      return new Promise(function (res) {
        if (!synth) return res();
        synth.cancel();
        var t = new SpeechSynthesisUtterance(u.say || u.text);
        t.lang = 'zh-TW'; if (zhVoice) t.voice = zhVoice; t.rate = cfg().rate;
        t.onend = t.onerror = function () { res(); };
        synth.speak(t);
      });
    }
    function unitOf(el) { var list = units[mode]; for (var i = 0; i < list.length; i++) if (list[i].els.indexOf(el) >= 0) return list[i]; return null; }

    var text = h('div', { class: 'reader-text' });
    R.sections.forEach(function (sec) {
      if (sec.h) append(text, h('h3', { class: 'reader-h' }, sec.h));
      sec.paras.forEach(function (para) {
        var p = h('p', { class: 'reader-p' }), sent = { els: [], text: '', say: '' };
        // 換行規則：句號、逗號、下引號黏在前一個字後面；上引號黏在下一個字前面
        var lastWrap = null, pendingOpen = null;
        var place = function (el, c) {
          if (/[，。、；：？！」』）…─—]/.test(c) && lastWrap) { lastWrap.appendChild(el); return; }
          if (/[「『（]/.test(c)) { pendingOpen = pendingOpen || h('span', { class: 'nw-grp' }); pendingOpen.appendChild(el); return; }
          var w = pendingOpen || h('span', { class: 'nw-grp' }); pendingOpen = null;
          w.appendChild(el); p.appendChild(w); lastWrap = w;
        };
        para.forEach(function (tok) {
          // tok = [文字, 注音, 朗讀用字（可省略，例如連接詞「和」念ㄏㄢˋ時用「汗」）]
          var w = tok[0], zs = tok[1] ? tok[1].split(' ') : [], word = { els: [], text: w, say: tok[2] };
          Array.from(w).forEach(function (c, i) {
            var el = zs[i] ? h('span', { class: 'rc' }, withZy(c, zs[i])) : h('span', { class: 'rc punct' }, c);
            var sc = tok[2] && tok[2].length === w.length ? tok[2][i] : c;
            if (zs[i]) { units.char.push({ els: [el], text: c, say: sc }); word.els.push(el); }
            // 句尾後面的下引號，歸到上一句
            if (/[」』）]/.test(c) && !sent.els.length && units.sent.length) { var last = units.sent[units.sent.length - 1]; last.els.push(el); last.text += c; last.say += c; }
            else { sent.els.push(el); sent.text += c; sent.say += sc; }
            el.addEventListener('click', function () { if (playing) return; var u = unitOf(el); if (u) play(u); });
            place(el, c);
            if (SENT_END.test(c) && sent.text.replace(/[「」『』（）\s]/g, '').length > 1) { units.sent.push(sent); sent = { els: [], text: '', say: '' }; }
          });
          if (word.els.length) units.word.push(word);
        });
        if (sent.els.length) units.sent.push(sent);
        if (pendingOpen) p.appendChild(pendingOpen);
        append(text, p);
      });
    });

    var modeBox = h('div', { class: 'seg reader-modes' });
    [['char', '讀字'], ['word', '讀詞'], ['sent', '讀句']].forEach(function (m) {
      var b = h('button', { type: 'button', class: m[0] === mode ? 'on' : '' }, m[1]);
      b.addEventListener('click', function () { mode = m[0]; clearHl(); [].forEach.call(modeBox.children, function (x) { x.classList.remove('on'); }); b.classList.add('on'); });
      append(modeBox, b);
    });
    var allBtn = h('button', { class: 'btn btn-primary', type: 'button' }, '🔊 念全文');
    allBtn.addEventListener('click', function () {
      if (playing) { playing = false; stopSpeak(); clearHl(); allBtn.textContent = '🔊 念全文'; return; }
      playing = true; allBtn.textContent = '⏹ 停止';
      var i = 0;
      (function next() {
        if (!playing || i >= units.sent.length) { playing = false; clearHl(); allBtn.textContent = '🔊 念全文'; return; }
        var u = units.sent[i++]; u.els[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
        play(u).then(next);
      })();
    });
    append(main, h('div', { class: 'card reader' },
      h('div', { class: 'reader-bar' }, h('span', { class: 'muted' }, '點一下就會念：'), modeBox, h('span', { class: 'spacer' }), allBtn),
      h('h2', { class: 'reader-title' }, R.title || ('第 ' + no + ' 課 ' + (info.title || ''))),
      text));
  }

  // ════════════════════════════════════════════════
  //  朗讀挑戰：一段一段念，用瀏覽器內建的語音辨識（iPad Safari、Android／電腦 Chrome、Edge）
  //  辨識出來的字跟課文逐字比對讀音（不管聲調，同音字算對），標出沒念到的字、給星星。
  //  成績只存在這台裝置的瀏覽器（state.progress[課次].score），不上傳。
  // ════════════════════════════════════════════════
  var CHAR_READS = null;  // 字 → 讀音們（由 data/char_zy.js 反查）
  function charReads(ch) {
    if (!CHAR_READS) {
      CHAR_READS = {};
      var idx = window.CHAR_ZY || {};
      Object.keys(idx).forEach(function (z) { Array.from(idx[z]).forEach(function (c) { (CHAR_READS[c] = CHAR_READS[c] || []).push(z); }); });
    }
    return CHAR_READS[ch] || [];
  }
  var SPOKEN_DIGIT = { '0': '〇', '1': '一', '2': '二', '3': '三', '4': '四', '5': '五', '6': '六', '7': '七', '8': '八', '9': '九', '零': '〇', '○': '〇' };
  function bareZy(z) { return z.replace(/[˙ˊˇˋ]/g, ''); }
  // 課文的字 t {c, zy, bare} 跟辨識出來的字 got 比：'ok' 念對、'tone' 字音對但聲調不對、null 沒念到
  // 同一個字、輕聲字（念什麼聲調都算對）、「一、不」（有變調）不判斷聲調
  function judgeSound(t, got) {
    got = SPOKEN_DIGIT[got] || got;
    if ((SPOKEN_DIGIT[t.c] || t.c) === got) return 'ok';
    var reads = charReads(got);
    if (!reads.length) return null;
    var loose = t.zy.indexOf('˙') >= 0 || t.c === '一' || t.c === '不';
    if (!loose && reads.indexOf(t.zy) >= 0) return 'ok';
    var bare = reads.map(bareZy);
    if (bare.indexOf(t.bare) < 0) return null;
    return loose ? 'ok' : 'tone';
  }
  // 逐字對齊（編輯距離），回傳課文每個字的結果（'ok'／'tone'／null）
  function alignRead(targets, heard) {
    var n = targets.length, m = heard.length, D = [], J = [], k, j;
    for (k = 0; k <= n; k++) { D.push([k]); J.push([]); for (j = 1; j <= m; j++) D[k].push(k ? 0 : j); }
    for (k = 1; k <= n; k++) for (j = 1; j <= m; j++) {
      J[k][j] = judgeSound(targets[k - 1], heard[j - 1]);
      D[k][j] = Math.min(D[k - 1][j] + 1, D[k][j - 1] + 1, D[k - 1][j - 1] + (J[k][j] ? 0 : 1));
    }
    var res = targets.map(function () { return null; });
    k = n; j = m;
    while (k > 0 && j > 0) {
      if (D[k][j] === D[k - 1][j - 1] + (J[k][j] ? 0 : 1)) { res[k - 1] = J[k][j]; k--; j--; }
      else if (D[k][j] === D[k - 1][j] + 1) k--;
      else j--;
    }
    return res;
  }
  // 把課文切成一段一段：等級 1 到逗號就切（比較短）；等級 2、3 到句號、問號、驚嘆號才切，
  // 但一段太長（超過 18 字，等級 3 是 30 字）時，遇到逗號也切
  function scoreChunks(R, level) {
    var END = /[。？！；]/, SOFT = /[，：]/, MAX = level === 1 ? 0 : level === 2 ? 18 : 30;
    var out = [];
    R.sections.forEach(function (sec, si) {
      sec.paras.forEach(function (para) {
        var cur = [];
        var flush = function () { if (cur.some(function (x) { return x.bare; })) out.push({ sec: si, h: sec.h, chars: cur }); cur = []; };
        para.forEach(function (tok) {
          var zs = tok[1] ? tok[1].split(' ') : [];
          Array.from(tok[0]).forEach(function (c, i) {
            var z = zs[i] || '', x = { c: c, zy: z, bare: z.replace(/[˙ˊˇˋ]/g, ''), say: tok[2] && tok[2].length === tok[0].length ? tok[2][i] : c };
            // 句尾後面的下引號，歸到上一段
            if (/[」』）]/.test(c) && !cur.length && out.length) { out[out.length - 1].chars.push(x); return; }
            cur.push(x);
            if (END.test(c) || (SOFT.test(c) && cur.filter(function (y) { return y.bare; }).length >= MAX)) flush();
          });
        });
        flush();
      });
    });
    return out;
  }
  function scoreStars(p) { return p >= 90 ? 3 : p >= 70 ? 2 : p >= 40 ? 1 : 0; }
  function renderScore(lid) {
    var R = READINGS[lid], no = parseInt(lid, 10), c = cfg();
    var crumbs = [{ text: '首頁', href: '#/' }];
    if (LESSONS[lid]) crumbs.push({ text: '第 ' + no + ' 課', href: '#/lesson/' + lid });
    crumbs.push({ text: '朗讀挑戰' });
    var main = shell(crumbs, 'var(--c-reading)');
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    var chunks = scoreChunks(R, c.level), prog = modProg(lid, 'score'), at = 0;
    // 從第一段還沒念過的地方開始
    for (var q = 0; q < chunks.length; q++) if (prog[c.level + ':' + q] == null) { at = q; break; }
    var head = h('div', { class: 'score-head' }), body = h('div', { class: 'score-body' });
    append(main, h('div', { class: 'card reader score' }, h('h2', { class: 'reader-title' }, '🎙️ 朗讀挑戰：' + (R.title || '')), head, body));
    if (!SR) {
      append(body, h('div', { class: 'hintbox' }, '⚠️', h('span', { style: 'flex:1' }, '這個瀏覽器不能語音辨識。請用 iPad 的 Safari，或安卓、電腦的 Chrome、Edge 開啟。')));
      return;
    }
    var rec = null;
    function drawHead() {
      head.innerHTML = '';
      var done = chunks.filter(function (x, k) { return prog[c.level + ':' + k] != null; }).length;
      var avg = done ? Math.round(chunks.reduce(function (s, x, k) { return s + (prog[c.level + ':' + k] || 0); }, 0) / done) : 0;
      var dots = h('div', { class: 'score-dots' });
      chunks.forEach(function (x, k) {
        var p = prog[c.level + ':' + k];
        var b = h('button', { type: 'button', class: 'sd' + (k === at ? ' cur' : '') + (p == null ? '' : ' s' + scoreStars(p)), 'aria-label': '第 ' + (k + 1) + ' 段' + (p == null ? '' : '，' + p + ' 分') });
        b.addEventListener('click', function () { stopRec(); at = k; show(); });
        dots.appendChild(b);
      });
      append(head, h('div', { class: 'row' }, h('span', {}, '第 ' + (at + 1) + '／' + chunks.length + ' 段'), h('span', { class: 'spacer' }),
        h('span', { class: 'muted' }, '已念 ' + done + ' 段' + (done ? '・平均 ' + avg + ' 分' : ''))), dots);
    }
    function stopRec() { if (rec) { try { rec.abort(); } catch (e) { /* 已經停了 */ } rec = null; } }
    function show() {
      stopSpeak(); drawHead(); body.innerHTML = '';
      var ch = chunks[at], targets = ch.chars.filter(function (x) { return x.bare; });
      var line = h('p', { class: 'reader-p score-line' }), els = [];
      ch.chars.forEach(function (x) {
        var el = x.bare ? h('span', { class: 'rc' }, withZy(x.c, x.zy)) : h('span', { class: 'rc punct' }, x.c);
        if (x.bare) els.push(el);
        line.appendChild(el);
      });
      var live = h('div', { class: 'score-live muted' }), result = h('div', { class: 'feedback' });
      var demo = h('button', { class: 'btn btn-ghost', type: 'button' }, '🔊 聽示範');
      demo.addEventListener('click', function () { stopRec(); speak(ch.chars.map(function (x) { return x.say; }).join(''), demo); });
      var mic = h('button', { class: 'btn btn-primary score-mic', type: 'button' }, '🎙️ 開始念');
      var heard = '';
      function finish() {
        mic.classList.remove('rec'); mic.textContent = '🎙️ 再念一次';
        var got = Array.from(heard.replace(/[\s，。、；：？！「」『』（）,.!?;:'"]/g, ''));
        if (!got.length) { live.textContent = '沒有聽到聲音，靠近一點、大聲一點再念一次。'; return; }
        // 念對 1 分、聲調不對 0.5 分、沒念到 0 分
        var res = alignRead(targets, got), pts = 0, tones = 0;
        res.forEach(function (r) { pts += r === 'ok' ? 1 : r === 'tone' ? 0.5 : 0; if (r === 'tone') tones++; });
        var pct = Math.round(pts / targets.length * 100);
        els.forEach(function (el, k) { el.classList.toggle('sc-ok', res[k] === 'ok'); el.classList.toggle('sc-tone', res[k] === 'tone'); el.classList.toggle('sc-miss', !res[k]); });
        var key = c.level + ':' + at, best = prog[key];
        if (best == null || pct > best) { prog[key] = pct; save(); }
        result.innerHTML = '';
        var st = scoreStars(pct);
        if (st >= 2) sfx.right(); else sfx.wrong();
        append(result, h('div', { class: 'score-res' }, starsEl(st), h('b', {}, pct + ' 分'),
          h('span', {}, pct === 100 ? '每個字都念對了！' : (st >= 2 ? '很棒！' : '先按「聽示範」，再念一次。') +
            (res.some(function (r) { return !r; }) ? '紅色的字沒聽到。' : '') + (tones ? '橘色的字聲調不對。' : ''))));
        append(result, nextBtn(at < chunks.length - 1 ? '下一段 →' : '看成績 →', function () { if (at < chunks.length - 1) { at++; show(); } else summary(); }));
        drawHead();
      }
      mic.addEventListener('click', function () {
        if (rec) { rec.stop(); return; }   // 念完按「停止」
        stopSpeak(); heard = ''; result.innerHTML = '';
        els.forEach(function (el) { el.classList.remove('sc-ok', 'sc-tone', 'sc-miss'); });
        rec = new SR();
        rec.lang = 'zh-TW'; rec.interimResults = true; rec.continuous = true; rec.maxAlternatives = 1;
        rec.onresult = function (e) {
          var fin = '', tmp = '';
          for (var r = 0; r < e.results.length; r++) { if (e.results[r].isFinal) fin += e.results[r][0].transcript; else tmp += e.results[r][0].transcript; }
          heard = fin + tmp;
          live.textContent = '聽到：' + heard;
        };
        rec.onerror = function (e) {
          if (e.error === 'not-allowed' || e.error === 'service-not-allowed') live.textContent = '沒有使用麥克風的權限，請在瀏覽器設定裡允許這個網站使用麥克風。';
          else if (e.error === 'network') live.textContent = '語音辨識要連上網路，請確認網路後再試一次。';
        };
        rec.onend = function () { rec = null; finish(); };
        try { rec.start(); } catch (err) { rec = null; return; }
        mic.classList.add('rec'); mic.textContent = '⏹ 念完了';
        live.textContent = '請開始念……念完按「念完了」。';
      });
      append(body, ch.h ? h('div', { class: 'muted score-sec' }, ch.h) : null, h('div', { class: 'reader-text' }, line),
        h('div', { class: 'tools' }, demo, mic), live, result);
      if (c.autoRead) speak(ch.chars.map(function (x) { return x.say; }).join(''), demo);
    }
    function summary() {
      stopRec(); stopSpeak(); drawHead(); body.innerHTML = '';
      var done = chunks.filter(function (x, k) { return prog[c.level + ':' + k] != null; }).length;
      var avg = done ? Math.round(chunks.reduce(function (s, x, k) { return s + (prog[c.level + ':' + k] || 0); }, 0) / done) : 0;
      sfx.win();
      append(body, h('div', { class: 'score-sum' }, h('div', { class: 'big' }, avg + ' 分'), starsEl(scoreStars(avg)),
        h('p', {}, '念了 ' + done + '／' + chunks.length + ' 段。上面的圓點可以選一段重念，會留下最高分。')),
        h('div', { class: 'tools' }, btnTo('從頭再念一次', 'btn-ghost', function () { at = 0; show(); }),
          LESSONS[lid] ? btnTo('回到本課', 'btn-primary', function () { location.hash = '#/lesson/' + lid; }) : btnTo('回首頁', 'btn-primary', function () { location.hash = '#/'; })));
    }
    window.addEventListener('hashchange', stopRec, { once: true });
    show();
  }

  function route() {
    var p = location.hash.replace(/^#\/?/, '').split('/');
    if (p[0] === 'read' && READINGS[p[1]]) return renderReader(p[1]);
    if (p[0] === 'score' && READINGS[p[1]]) return renderScore(p[1]);
    if ((p[0] === 'read' || p[0] === 'score') && hasReading(p[1])) return renderUnlock(p[0], p[1]);
    if (p[0] === 'review') return renderReview(LESSONS[p[1]] ? p[1] : null);
    if (p[0] === 'test' && LESSONS[p[1]]) return renderTest(p[1]);
    if (p[0] === 'lesson' && LESSONS[p[1]]) {
      // 讀懂課文要看課文：還沒解鎖就在這裡直接輸入教室密碼（解開後回到讀懂課文）
      if (p[2] === 'm' && p[3] === 'reading' && !READINGS[p[1]] && hasReading(p[1])) return renderUnlock('reading', p[1]);
      if (p[2] === 'm' && MODULES[p[3]]) return renderModule(p[1], p[3], p[4] != null ? parseInt(p[4], 10) : null);
      return renderLesson(p[1]);
    }
    renderHome();
  }
  window.addEventListener('hashchange', route);
  unlockFromStore().then(route, route);
})();
