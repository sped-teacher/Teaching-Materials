/* 第 7～12 課綜合複習遊戲（國語五上學習樂園）
 *   🌉 句型搭橋：選對關聯詞，把橋搭到寶藏島（題目在 data.js，新寫的）
 *   🌫️ 語詞打怪：念出語詞，聲波趕跑迷霧怪；最後的霧大王考這次最不熟的 3 個語詞
 *   🃏 語詞哆寶：兩張圓卡找出共同的語詞，再選解釋；可兩人左右對戰
 *   🏃 錯字跑酷：三條跑道，寫對的語詞吃、寫錯的閃開（各課形近字家族）
 * 原則和學習樂園一樣：不計時、不扣分、不會輸；答錯先給提示，再錯就標出答案。
 * 紀錄只存在這台 iPad（localStorage），不上傳、不記姓名。圖：Codex 畫（tools/cards_arcade.json）。
 */
(function () {
  'use strict';

  var LES = window.LESSONS || {}, QZ = window.QUIZ_ZY || {}, A = window.ARCADE || {};
  // 範圍：arcade/?u=1-6 是第 1～6 課（期中考），沒有寫是第 7～12 課（期末考）；兩份的紀錄分開存
  var RANGE = /u=1-6/.test(location.search) ? '1-6' : '7-12';
  var IDS = RANGE === '1-6' ? ['01', '02', '03', '04', '05', '06'] : ['07', '08', '09', '10', '11', '12'];
  var RANGE_NAME = RANGE === '1-6' ? '第 1～6 課' : '第 7～12 課';
  var STORE = RANGE === '1-6' ? 'tm-arcade-1-6-v1' : 'tm-arcade-v1';
  // 句型搭橋的題目、句型、「也說得通」的組合（data.js）
  if (RANGE === '1-6' && A.sets && A.sets['1-6']) { A.patterns = A.sets['1-6'].patterns; A.bridge = A.sets['1-6'].bridge; A.conflicts = A.sets['1-6'].conflicts; }
  document.title = RANGE_NAME + '綜合複習｜國語五上學習樂園';
  var topTitle = document.querySelector('.top-title');
  if (topTitle) topTitle.textContent = '🎮 ' + RANGE_NAME + '綜合複習';
  var IMG = 'images/';

  // ── 小工具 ─────────────────────────────────
  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === 'class') el.className = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }
  function add(el) {
    for (var i = 1; i < arguments.length; i++) {
      var c = arguments[i];
      if (c == null || c === false) continue;
      if (Array.isArray(c)) c.forEach(function (x) { add(el, x); });
      else el.appendChild(typeof c === 'object' ? c : document.createTextNode(String(c)));
    }
    return el;
  }
  function toast(msg) {
    var t = document.getElementById('toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toast.tm); toast.tm = setTimeout(function () { t.classList.remove('show'); }, 2400);
  }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pic(name, cls) {
    var im = h('img', { class: 'sprite ' + (cls || ''), src: IMG + encodeURIComponent(name) + '.webp', alt: '' });
    im.onerror = function () { im.style.visibility = 'hidden'; };   // 圖還沒畫好也能玩
    return im;
  }
  function title(id) { return LES[id] ? LES[id].title : ''; }

  // ── 紀錄 ───────────────────────────────────
  var S = { lessons: IDS.slice(), level: 2, zy: true, demo: true, snd: true, words: {}, best: {} };
  try { var saved = JSON.parse(localStorage.getItem(STORE) || 'null'); if (saved) Object.keys(saved).forEach(function (k) { S[k] = saved[k]; }); } catch (e) { /* 沒有紀錄 */ }
  function save() { try { localStorage.setItem(STORE, JSON.stringify(S)); } catch (e) { /* 無法儲存 */ } }
  function lessonsOn() { return S.lessons.filter(function (id) { return LES[id]; }); }

  // ── 聲音 ───────────────────────────────────
  var synth = window.speechSynthesis, zhVoice = null;
  function pickVoice() {
    if (!synth) return;
    var vs = synth.getVoices();
    zhVoice = vs.filter(function (v) { return /zh[-_]TW/i.test(v.lang); })[0] || vs.filter(function (v) { return /^zh/i.test(v.lang); })[0] || null;
  }
  if (synth) { pickVoice(); synth.onvoiceschanged = pickVoice; }
  function speak(text, btn) {
    if (!synth) return;
    synth.cancel();
    var u = new SpeechSynthesisUtterance(text.replace(/＿＿/g, '，'));
    u.lang = 'zh-TW'; u.rate = 0.85; if (zhVoice) u.voice = zhVoice;
    if (btn) { btn.classList.add('speaking'); u.onend = u.onerror = function () { btn.classList.remove('speaking'); }; }
    synth.speak(u);
  }
  function stopSpeak() { if (synth) synth.cancel(); }
  function sayBtn(text) {
    var b = h('button', { class: 'say', type: 'button', 'aria-label': '念給我聽' }, '🔊');
    b.addEventListener('click', function () { speak(typeof text === 'function' ? text() : text, b); });
    return b;
  }
  var actx = null;
  function tone(freqs, dur, gap) {
    if (!S.snd) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      freqs.forEach(function (f, i) {
        var o = actx.createOscillator(), g = actx.createGain(), t0 = actx.currentTime + i * gap;
        o.frequency.value = f; o.type = 'triangle';
        g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.18, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        o.connect(g); g.connect(actx.destination); o.start(t0); o.stop(t0 + dur + 0.02);
      });
    } catch (e) { /* 沒有聲音也沒關係 */ }
  }
  var sfx = {
    ok: function () { tone([660, 880], 0.16, 0.09); },
    soft: function () { tone([392, 349], 0.2, 0.12); },
    hit: function () { tone([520, 780, 1040], 0.12, 0.06); },
    win: function () { tone([523, 659, 784, 1047, 1319], 0.3, 0.12); },
    boom: function () { tone([1047, 1319, 1568, 2093], 0.12, 0.05); },
    fog: function () { tone([220, 196, 175], 0.28, 0.14); },
    warn: function () { tone([196, 0, 196, 0, 147], 0.25, 0.22); },
    beat: function () { tone([110, 98], 0.15, 0.16); },
    whistle: function () { tone([784, 988, 784, 988], 0.22, 0.2); },
    clank: function () { tone([880, 660, 990], 0.08, 0.07); }
  };
  // 場景用：換主角的動作（過一下換回原本的樣子）、放一下特效圖
  function poser(img) {
    var tm = null;
    return function (name, ms) {
      clearTimeout(tm);
      img.src = IMG + encodeURIComponent(name) + '.webp';
      tm = setTimeout(function () { img.src = IMG + encodeURIComponent('主角') + '.webp'; }, ms);
    };
  }
  function fxIn(scene, name, cls, css, ms) {
    var im = h('img', { class: 'sprite fx ' + cls, src: IMG + encodeURIComponent(name) + '.webp', alt: '', style: css });
    add(scene, im); setTimeout(function () { im.remove(); }, ms);
    return im;
  }
  function shake(el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
  var sndBtn = document.getElementById('sndBtn');
  function drawSnd() { sndBtn.textContent = S.snd ? '🔔 音效開' : '🔕 音效關'; }
  sndBtn.addEventListener('click', function () { S.snd = !S.snd; save(); drawSnd(); });
  drawSnd();

  // ── 注音（國字右邊直排） ───────────────────
  function zyColumn(syl) {
    var col = h('span', { class: 'zy-v', 'aria-hidden': 'true' });
    var light = syl.indexOf('˙') >= 0, tn = '';
    if (light) syl = syl.replace('˙', '');
    if (/[ˊˇˋ]$/.test(syl)) { tn = syl.slice(-1); syl = syl.slice(0, -1); }
    var sy = Array.from(syl);
    if (light) add(col, h('span', { class: 'zy-light', style: 'grid-row:1' }, '˙'));
    sy.forEach(function (s, k) { add(col, h('span', { class: 'zy-s', style: 'grid-row:' + (k + 2) }, s)); });
    if (tn) add(col, h('span', { class: 'zy-t', style: 'grid-row:' + (sy.length + 1) }, tn));
    return col;
  }
  function wordZy(w) {
    var z = (QZ[w] || '').trim().split(/\s+/), cs = Array.from(w).filter(isHan);
    return z.length === cs.length && z[0] ? z : null;
  }
  function isHan(c) { return /[㐀-鿿]/.test(c); }

  // ── 讀音比對（和朗讀挑戰、孵寵物一樣：同音字算對、聲調錯算一半） ──
  var CHAR_READS = null;
  function charReads(ch) {
    if (!CHAR_READS) {
      CHAR_READS = {};
      var idx = window.CHAR_ZY || {};
      Object.keys(idx).forEach(function (z) { Array.from(idx[z]).forEach(function (c) { (CHAR_READS[c] = CHAR_READS[c] || []).push(z); }); });
    }
    return CHAR_READS[ch] || [];
  }
  var DIGIT = { '0': '〇', '1': '一', '2': '二', '3': '三', '4': '四', '5': '五', '6': '六', '7': '七', '8': '八', '9': '九', '零': '〇', '○': '〇' };
  function bareZy(z) { return z.replace(/[˙ˊˇˋ]/g, ''); }
  function judgeSound(t, got) {
    got = DIGIT[got] || got;
    if ((DIGIT[t.c] || t.c) === got) return 'ok';
    if (!t.zy) return null;
    var reads = charReads(got);
    if (!reads.length) return null;
    var loose = t.zy.indexOf('˙') >= 0 || t.c === '一' || t.c === '不';
    if (!loose && reads.indexOf(t.zy) >= 0) return 'ok';
    if (reads.map(bareZy).indexOf(t.bare) < 0) return null;
    return loose ? 'ok' : 'tone';
  }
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
  var SR_CLASS = window.SpeechRecognition || window.webkitSpeechRecognition;

  // ── 畫面骨架 ───────────────────────────────
  var app = document.getElementById('app');
  function screen() { stopSpeak(); app.innerHTML = ''; window.scrollTo(0, 0); return app; }

  var GAMES = {
    bridge: { name: '句型搭橋', icon: '🌉', img: '寶藏島', desc: '選對關聯詞，一塊一塊把橋搭到寶藏島。', key: true },
    monster: { name: '語詞打怪', icon: '🌫️', img: '迷霧怪1', desc: '大聲念出語詞，用聲波趕跑迷霧怪。' },
    run: { name: '錯字跑酷', icon: '🏃', img: '主角_跑步', desc: '寫對的語詞跑過去吃，寫錯的要閃開！', levels: ['支持（一次一枚：吃或閃）', '標準（一次兩枚：選對的）', '挑戰（一次三枚：選對的）'] },
    match: { name: '語詞哆寶', icon: '🃏', img: '圓卡', desc: '找出兩張卡都有的語詞，再選出正確的解釋。可以兩個人對戰！', levels: ['支持（每張卡 4 個語詞）', '標準（每張卡 5 個語詞）', '挑戰（每張卡 6 個，字更歪）'] }
  };

  function renderHome() {
    var m = screen();
    add(m, h('div', { class: 'hero' },
      h('h1', {}, RANGE_NAME + '綜合複習'),
      h('p', {}, (RANGE === '1-6' ? '期中考範圍：' : '期末考範圍：') + IDS.map(function (id) { return '第' + parseInt(id, 10) + '課'; }).join('、') + '。選一個遊戲開始！')));
    var grid = h('div', { class: 'games' });
    Object.keys(GAMES).forEach(function (k) {
      var g = GAMES[k], best = S.best[k];
      var im = h('img', { src: IMG + encodeURIComponent(g.img) + '.webp', alt: '' });
      var ic = h('span', { class: 'ic', hidden: true }, g.icon);
      im.onerror = function () { im.remove(); ic.hidden = false; };
      add(grid, h('a', { class: 'game-tile' + (g.key ? ' key' : ''), href: '#/' + k },
        im, ic, h('span', { class: 't' }, g.icon + ' ' + g.name),
        g.key ? h('span', { class: 'tag-key' }, '⭐ 先練這個') : null,
        h('span', { class: 'd' }, g.desc),
        best ? h('span', { class: 'best' }, '玩過 ' + best + ' 次') : null));
    });
    add(m, grid);
  }

  // ── 設定頁（三個遊戲共用） ─────────────────
  function chip(label, on, fn) {
    var c = h('button', { class: 'chip' + (on ? ' on' : ''), type: 'button', 'aria-pressed': on ? 'true' : 'false' }, label);
    c.addEventListener('click', fn);
    return c;
  }
  function renderSetup(key, rules, extra, start) {
    var g = GAMES[key], m = screen();
    var box = h('div', { class: 'card setup' });
    add(m, h('div', { class: 'hero' }, h('h1', {}, g.icon + ' ' + g.name)));
    var ruleText = rules.join('。');
    add(box, h('div', { style: 'display:flex;gap:10px;align-items:flex-start' }, h('ol', { class: 'rules', style: 'flex:1' }, rules.map(function (r) { return h('li', {}, r); })), sayBtn(ruleText)));
    var lesBox = h('div', { class: 'chips' });
    function drawLes() {
      lesBox.innerHTML = '';
      IDS.forEach(function (id) {
        var on = S.lessons.indexOf(id) >= 0;
        add(lesBox, chip('第' + parseInt(id, 10) + '課 ' + title(id), on, function () {
          if (on) { if (S.lessons.length > 1) S.lessons = S.lessons.filter(function (x) { return x !== id; }); else toast('至少要選一課'); }
          else S.lessons = S.lessons.concat(id).sort();
          save(); drawLes();
        }));
      });
      add(lesBox, chip('全部', S.lessons.length === IDS.length, function () { S.lessons = IDS.slice(); save(); drawLes(); }));
    }
    drawLes();
    add(box, h('h2', {}, '① 選課次'), lesBox);
    var lvBox = h('div', { class: 'chips' });
    function drawLv() {
      lvBox.innerHTML = '';
      (g.levels || ['支持（2 個選項）', '標準（3 個選項）', '挑戰（4 個選項）']).map(function (t, i) { return [i + 1, t]; }).forEach(function (x) {
        add(lvBox, chip(x[1], S.level === x[0], function () { S.level = x[0]; save(); drawLv(); }));
      });
    }
    if (key !== 'monster') { drawLv(); add(box, h('h2', {}, '② 選程度'), lvBox); }
    if (extra) add(box, extra());
    add(box, h('div', { class: 'row' }, h('a', { class: 'btn', href: '#/' }, '← 回去'),
      h('button', { class: 'btn btn-main', type: 'button', onclick: function () { S.best[key] = (S.best[key] || 0) + 1; save(); start(); } }, '開始 ▶')));
    add(m, box);
  }
  function toggles() {
    var wrap = h('div');
    function draw() {
      wrap.innerHTML = '';
      add(wrap, h('h2', {}, '② 設定'), h('div', { class: 'chips' },
        chip(S.zy ? 'ㄅ 注音：開' : 'ㄅ 注音：關', S.zy, function () { S.zy = !S.zy; save(); draw(); }),
        chip(S.demo ? '🔊 先念給我聽：開' : '🙊 先念給我聽：關', S.demo, function () { S.demo = !S.demo; save(); draw(); })));
    }
    draw();
    return wrap;
  }
  function hud(text, i, n) {
    return h('div', { class: 'hud' }, h('a', { class: 'btn btn-sm', href: '#/' }, '✕ 結束'), h('span', { class: 'spacer' }), h('span', {}, text), h('b', {}, (i + 1) + '／' + n));
  }

  // ═════════════════ 🌉 句型搭橋 ═════════════════
  var BRIDGE_N = 10;
  function conflict(g1, g2) {
    if (g1 === g2) return true;
    // 放進句子也可能說得通的組合，不當作錯的選項（例：「爸爸＿開車，＿聽廣播」放「因為……所以」也通）
    var pairs = A.conflicts || ['AB', 'AE', 'BE', 'BF', 'EF', 'EG', 'FG', 'CD'];
    return pairs.indexOf(g1 + g2) >= 0 || pairs.indexOf(g2 + g1) >= 0;
  }
  function connLabel(pid) {
    var c = A.patterns[pid].conn;
    return [h('span', { class: 'c1' }, c[0]), '……', h('span', { class: 'c2' }, c[1])];
  }
  function bridgeItems() {
    var on = lessonsOn(), byP = {};
    (A.bridge || []).forEach(function (it) {
      var p = A.patterns[it.p];
      if (p && on.indexOf(p.lesson) >= 0) (byP[it.p] = byP[it.p] || []).push(it);
    });
    // 每個句型輪流抽，題目平均
    var keys = shuffle(Object.keys(byP)), out = [];
    keys.forEach(function (k) { byP[k] = shuffle(byP[k]); });
    for (var r = 0; out.length < BRIDGE_N && r < 5; r++) keys.forEach(function (k) { if (out.length < BRIDGE_N && byP[k][r]) out.push(byP[k][r]); });
    return shuffle(out);
  }
  function bridgeOpts(pid) {
    var n = S.level + 1, g = A.patterns[pid].g, picked = [pid];
    shuffle(Object.keys(A.patterns)).forEach(function (k) {
      if (picked.length >= n || k === pid) return;
      var gk = A.patterns[k].g;
      if (conflict(g, gk)) return;
      var lab = A.patterns[k].conn.join('');
      if (picked.some(function (q) { return A.patterns[q].conn.join('') === lab; })) return;
      picked.push(k);
    });
    return shuffle(picked);
  }
  function startBridge() {
    var items = bridgeItems(), i = 0, first = 0, missed = [];
    if (!items.length) { toast('選的課沒有句型題目，換幾課試試'); return renderSetupBridge(); }
    function show() {
      var it = items[i], p = A.patterns[it.p], tries = 0, done = false, m = screen();
      add(m, hud('句型搭橋', i, items.length));
      // 場景：左邊懸崖、右邊寶藏島，中間一格一格的木板
      var scene = h('div', { class: 'scene bridge' }), deck = h('div', { class: 'deck' }), slots = [];
      for (var k = 0; k < items.length; k++) {
        var sl = h('div', { class: 'slot' });
        if (k < i) add(sl, h('img', { src: IMG + encodeURIComponent('木板') + '.webp', alt: '', style: 'animation:none' }));
        slots.push(sl); add(deck, sl);
      }
      var hero = pic('主角', 'hero');
      // 背景會動：雲慢慢飄、海鷗飛過、水波流動
      add(scene, pic('雲', 'cloud c1'), pic('雲', 'cloud c2'), pic('海鷗', 'gull'), h('div', { class: 'waves' }),
        h('div', { class: 'rope' }), pic('懸崖', 'cliff'), pic('寶藏島', 'island'), deck, hero);
      add(m, scene);
      var poseTm = null;
      function pose(name, ms) {   // 換主角的動作（歡呼／緊張），過一下再換回來
        clearTimeout(poseTm);
        hero.src = IMG + encodeURIComponent(name) + '.webp';
        poseTm = setTimeout(function () { hero.src = IMG + encodeURIComponent('主角') + '.webp'; }, ms);
      }
      function fx(name, cls, x, y, ms) {   // 在場景裡放一下特效圖（水花、星星）
        var im = pic(name, 'fx ' + cls);
        im.style.left = x + 'px'; im.style.bottom = y + 'px';
        add(scene, im); setTimeout(function () { im.remove(); }, ms);
        return im;
      }
      function slotX(n) { var sl = slots[Math.min(n, slots.length - 1)]; return deck.offsetLeft + sl.offsetLeft + sl.offsetWidth / 2; }
      function dropWrong() {   // 選錯：木板掉進河裡、濺起水花，主角嚇一跳
        var x = slotX(i), pl = pic('木板', 'fall');
        pl.style.left = (x - 30) + 'px';
        add(scene, pl);
        setTimeout(function () { pl.remove(); fx('水花', 'splash', x - 40, 8, 900); }, 650);
        pose('主角_緊張', 1500);
        hero.classList.remove('wobble', 'jump'); void hero.offsetWidth; hero.classList.add('wobble');
      }
      function cheer() {   // 選對：主角跳起來歡呼、冒星星
        pose('主角_歡呼', 1300);
        hero.classList.remove('jump', 'wobble'); void hero.offsetWidth; hero.classList.add('jump');
        var x = parseFloat(hero.style.left) || 30;
        fx('星星', 'sparkle', x + 40, 175, 1200);
      }
      function heroAt(n) {   // 站在第 n 塊木板（0＝懸崖上）
        var w = scene.clientWidth, left = 96, right = 128, step = (w - left - right) / items.length;
        hero.style.left = (n === 0 ? 30 : left + step * (n - 0.5) - 43) + 'px';
      }
      requestAnimationFrame(function () { heroAt(i); });
      // 句子
      var parts = it.s.split('＿＿'), gaps = [];
      var sent = h('div', { class: 'sent' });
      parts.forEach(function (t, k) {
        add(sent, t);
        if (k < parts.length - 1) { var gp = h('span', { class: 'gap' + (k ? ' g2' : '') }, '＿'); gaps.push(gp); add(sent, gp); }
      });
      var card = h('div', { class: 'card' },
        h('div', { style: 'display:flex;align-items:center;gap:8px' }, h('span', { class: 'muted', style: 'flex:1' }, '選一組關聯詞，放進兩個空格：'), sayBtn(it.s)), sent);
      var opts = h('div', { class: 'opts' }), fb = h('div');
      var btns = {};
      bridgeOpts(it.p).forEach(function (pid) {
        var b = h('button', { class: 'opt', type: 'button' }, connLabel(pid));
        btns[pid] = b;
        b.addEventListener('click', function () {
          if (done || b.classList.contains('no')) return;
          if (pid === it.p) return right();
          tries++; sfx.soft(); b.classList.add('no'); dropWrong();
          fb.innerHTML = '';
          var msg = tries === 1 ? '再讀一次：' + p.clue : '是這一組喔！放進去讀讀看。';
          add(fb, h('div', { class: 'hintbox' }, '💡', h('span', { style: 'flex:1' }, msg), sayBtn(msg)));
          if (tries >= 2) btns[it.p].classList.add('show');
        });
        add(opts, b);
      });
      function right() {
        done = true; sfx.ok();
        if (!tries) first++; else missed.push(it);
        Object.keys(btns).forEach(function (k) { btns[k].classList.remove('show'); });
        btns[it.p].classList.add('yes');
        gaps.forEach(function (gp, k) { gp.textContent = p.conn[k]; gp.classList.add('fill'); });
        var full = it.s.replace('＿＿', p.conn[0]).replace('＿＿', p.conn[1]);
        add(slots[i], h('img', { src: IMG + encodeURIComponent('木板') + '.webp', alt: '' }));
        cheer();
        setTimeout(function () { heroAt(i + 1); }, 900);
        fb.innerHTML = '';
        var last = i === items.length - 1;
        add(fb, h('div', { class: 'okbox' }, '✅', h('span', { style: 'flex:1' }, full), sayBtn(full)),
          h('div', { class: 'row' }, h('button', { class: 'btn btn-main', type: 'button', onclick: function () { i++; if (last) finish(); else show(); } }, last ? '走到寶藏島 🏝️' : '下一塊木板 →')));
        speak(full);
      }
      add(card, opts, fb);
      add(m, card);
    }
    function finish() {
      sfx.win();
      var m = screen();
      add(m, h('div', { class: 'card finish' },
        h('div', { class: 'finish-pic' }, h('img', { src: IMG + encodeURIComponent('寶藏島') + '.webp', alt: '' }), h('img', { class: 'jump-loop', src: IMG + encodeURIComponent('主角_歡呼') + '.webp', alt: '' })),
        h('h1', {}, '橋搭好了，走到寶藏島！'),
        h('p', {}, '一共 ' + items.length + ' 題，一次就選對 ' + first + ' 題。'),
        missed.length ? h('div', {}, h('p', { class: 'muted' }, '這幾句再讀一次：'),
          h('ul', {}, missed.map(function (it) { var p = A.patterns[it.p]; var s = it.s.replace('＿＿', p.conn[0]).replace('＿＿', p.conn[1]); return h('li', {}, s, ' ', sayBtn(s)); }))) : h('p', {}, '全部一次就答對，太厲害了！'),
        h('div', { class: 'row' }, h('a', { class: 'btn', href: '#/' }, '回到遊戲選單'), h('button', { class: 'btn btn-main', type: 'button', onclick: startBridge }, '再搭一座橋'))));
    }
    show();
  }
  function renderSetupBridge() {
    renderSetup('bridge', ['讀句子，想一想前後是什麼關係', '選一組關聯詞放進兩個空格，就能放上一塊木板', '選錯了會有提示，不限時間', '放滿 ' + BRIDGE_N + ' 塊木板，就能走到寶藏島'], null, startBridge);
  }

  // ═════════════════ 🌫️ 語詞打怪 ═════════════════
  var MONS = [{ img: '迷霧怪1', name: '灰灰霧' }, { img: '迷霧怪2', name: '紫紫霧' }, { img: '迷霧怪3', name: '綠綠霧' }, { img: '迷霧怪4', name: '粉粉霧' }, { img: '迷霧怪5', name: '黃黃霧' }];
  var MON_N = 4, MON_HP = 6, BOSS_HP = 9;
  function monsterWords() {
    var on = lessonsOn(), all = [];
    on.forEach(function (id) {
      (LES[id].words || []).forEach(function (x) {
        var z = wordZy(x.w) || (x.zy ? x.zy.trim().split(/\s+/) : null);
        var cs = Array.from(x.w).filter(isHan);
        if (z && z.length !== cs.length) z = null;
        all.push({ w: x.w, zy: z, lesson: id });
      });
    });
    return shuffle(all);
  }
  function startMonster() {
    var pool = monsterWords(), pi = 0, seen = {};
    var mons = shuffle(MONS).slice(0, MON_N).map(function (x) { return { img: x.img, name: x.name, hp: MON_HP, max: MON_HP }; });
    mons.push({ img: '霧大王', name: '霧大王', hp: BOSS_HP, max: BOSS_HP, boss: true });
    var mi = 0, bossWords = null, bi = 0, combo = 0, bossIntro = false;
    mons.forEach(function (x) { x.near = 0; });   // 迷霧怪離主角多近（0 最遠～3 貼到主角）
    function nextWord() {
      var M = mons[mi];
      if (M.boss) {
        if (!bossWords) {
          // 這次念的語詞裡，最不熟的 3 個（第一次念的分數最低）
          bossWords = Object.keys(seen).map(function (k) { return seen[k]; }).sort(function (a, b) { return a.score - b.score || Math.random() - 0.5; }).slice(0, 3).map(function (x) { return x.item; });
          if (!bossWords.length) bossWords = pool.slice(0, 3);
        }
        return bossWords[bi++ % bossWords.length];
      }
      var it = pool[pi++ % pool.length];
      return it;
    }
    function show() {
      var M = mons[mi], it = nextWord(), m = screen(), solved = false, rec = null;
      var targets = Array.from(it.w).filter(isHan).map(function (c, k) { var z = it.zy ? it.zy[k] : ''; return { c: c, zy: z, bare: bareZy(z) }; });
      add(m, h('div', { class: 'hud' }, h('a', { class: 'btn btn-sm', href: '#/' }, '✕ 結束'), h('span', { class: 'spacer' }),
        h('span', {}, M.boss ? '👑 最後的霧大王' : '第 ' + (mi + 1) + ' 隻迷霧怪'), h('b', {}, (mi + 1) + '／' + mons.length)));
      var scene = h('div', { class: 'scene fight' });
      var hp = h('div', { class: 'hp' });
      function drawHp() { hp.innerHTML = ''; for (var k = 0; k < M.max; k++) add(hp, h('i', { class: k < M.hp ? 'left' : '' })); }
      drawHp();
      var mon = pic(M.img, 'mon' + (M.boss ? ' boss' : ''));
      var heroImg = pic('主角', 'hero'), pose = poser(heroImg);
      var comboTag = h('span', { class: 'combo', hidden: !(combo >= 2) }, '🔥 連擊 ' + combo);
      function place() { mon.style.right = (M.boss ? 36 : 50) + M.near * 70 + 'px'; scene.classList.toggle('close', M.near >= 2); }
      place();
      add(scene, h('span', { class: 'lvl' }, '⭐ 等級 ' + (mi + 1)), heroImg, mon, hp, comboTag, h('span', { class: 'mon-name' }, M.name + (M.boss ? '（考你最不熟的語詞）' : '')), h('div', { class: 'fogcover' }));
      add(m, scene);
      if (M.near >= 2) setTimeout(sfx.beat, 400);   // 怪物很近：心跳聲
      if (M.boss && !bossIntro) {   // 霧大王出場：畫面變暗、跳出警告
        bossIntro = true;
        var warn = h('div', { class: 'boss-warn' }, h('b', {}, '⚠️ 霧大王來了！'), h('span', {}, '牠會考你最不熟的語詞'));
        add(scene, warn); scene.classList.add('dark'); sfx.warn(); shake(scene);
        setTimeout(function () { warn.remove(); scene.classList.remove('dark'); }, 2200);
      }
      var word = h('div', { class: 'word' });
      function drawWord(res) {
        word.innerHTML = '';
        var k = 0;
        Array.from(it.w).forEach(function (c) {
          if (!isHan(c)) { add(word, h('span', { class: 'wc' }, c)); return; }
          var r = res ? res[k] : undefined, cls = 'wc' + (res ? (r === 'ok' ? ' ok' : r === 'tone' ? ' tone' : ' miss') : '');
          add(word, h('span', { class: cls }, c, S.zy && targets[k].zy ? zyColumn(targets[k].zy) : null));
          k++;
        });
      }
      drawWord(null);
      var heard = h('div', { class: 'heard' }, '　'), fb = h('div');
      var mic = h('button', { class: 'mic', type: 'button' }, '🎤 按我，念出來');
      var card = h('div', { class: 'card center' }, h('div', { style: 'display:flex;justify-content:flex-end' }, sayBtn(it.w)), word, heard);
      function attack(pts, res) {
        drawWord(res);
        var key = it.w;
        if (!seen[key]) seen[key] = { item: it, score: pts };
        var st = S.words[key] || { n: 0, best: 0 }; st.n++; st.best = Math.max(st.best, pts); S.words[key] = st; save();
        // 連擊：連續念對，傷害 +1
        combo = pts === 3 ? combo + 1 : 0;
        var dmg = pts + (combo >= 2 ? 1 : 0);
        comboTag.textContent = '🔥 連擊 ' + combo; comboTag.hidden = combo < 2;
        // 聲波飛過去
        for (var k = 0; k < dmg; k++) (function (k) { setTimeout(function () { var wv = h('span', { class: 'wave' }); add(scene, wv); setTimeout(function () { wv.remove(); }, 600); }, k * 150); })(k);
        add(scene, h('span', { class: 'score-pop' }, pts === 3 ? (combo >= 2 ? '連擊！+' + dmg : '念對了！+3') : pts === 2 ? '很接近！+2' : '有開口！+1'));
        if (pts === 3) pose('主角_歡呼', 1400);
        setTimeout(function () {
          sfx.hit(); mon.classList.remove('hit'); void mon.offsetWidth; mon.classList.add('hit');
          if (pts === 3) {   // 爆擊：怪物身上爆開、畫面震一下，怪物被推遠
            sfx.boom(); shake(scene);
            fxIn(scene, '爆擊', 'burst', 'right:' + (parseFloat(mon.style.right) + 30) + 'px;bottom:70px', 700);
            M.near = Math.max(0, M.near - 1); place();
          }
          M.hp = Math.max(0, M.hp - dmg); drawHp();
          if (!M.hp) return beaten();
          if (pts < 3) setTimeout(counter, 500);
        }, 500);
        fb.innerHTML = '';
        if (pts < 3) {
          var msg = '紅色的字再念一次會更好。';
          add(fb, h('div', { class: 'hintbox' }, '💡', h('span', { style: 'flex:1' }, msg), sayBtn(it.w)));
        }
        var nx = h('div', { class: 'row' });
        if (pts < 3) add(nx, h('button', { class: 'btn', type: 'button', onclick: function () { if (!M.hp) return; solved = false; fb.innerHTML = ''; drawWord(null); heard.textContent = '　'; mic.hidden = false; } }, '🔁 再念一次'));
        add(nx, h('button', { class: 'btn btn-main', type: 'button', onclick: function () { if (M.hp) show(); } }, '下一個語詞 →'));
        add(fb, nx);
        fb._next = nx;
      }
      function counter() {   // 迷霧怪反擊：往前逼近、噴霧氣，畫面被霧蓋住一下（不扣分）
        M.near = Math.min(3, M.near + 1); place();
        sfx.fog(); pose('主角_緊張', 1600);
        fxIn(scene, '霧氣', 'fogblow', 'right:' + (parseFloat(mon.style.right) + 120) + 'px;bottom:60px', 900);
        setTimeout(function () { scene.classList.add('fogged'); setTimeout(function () { scene.classList.remove('fogged'); }, 1300); }, 350);
        add(scene, h('span', { class: 'score-pop warn' }, M.near >= 3 ? '迷霧怪貼過來了！快念對把牠推回去！' : '迷霧怪靠近了！'));
      }
      function beaten() {
        mon.classList.add('gone'); sfx.win();
        if (fb._next) fb._next.remove();
        var last = mi === mons.length - 1;
        add(fb, h('div', { class: 'okbox' }, '🎉', h('span', { style: 'flex:1' }, M.boss ? '霧大王被趕跑了！天空變藍了！' : M.name + '被趕跑了！升到等級 ' + (mi + 2) + '！')),
          h('div', { class: 'row' }, h('button', { class: 'btn btn-main', type: 'button', onclick: function () { mi++; if (last) finish(); else show(); } }, last ? '看看我的成績 ⭐' : (mi === mons.length - 2 ? '挑戰霧大王 👑' : '下一隻迷霧怪 →'))));
      }
      if (SR_CLASS) {
        mic.addEventListener('click', function () {
          if (solved) return;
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
            rec = null; mic.classList.remove('rec'); mic.textContent = '🎤 按我，念出來';
            var hz = Array.from(got.replace(/[^㐀-鿿0-9〇零○]/g, ''));
            if (!hz.length) { heard.textContent = '沒有聽清楚，靠近一點、大聲一點再念一次。'; return; }
            var res = alignRead(targets, hz);
            var ok = res.filter(function (r) { return r === 'ok'; }).length, near = res.filter(function (r) { return r; }).length;
            var pts = ok === targets.length ? 3 : near * 2 >= targets.length ? 2 : 1;
            solved = true; mic.hidden = true;
            attack(pts, res);
          };
          try { rec.start(); mic.classList.add('rec'); mic.textContent = '👂 請念……（念完會自動停）'; heard.textContent = '　'; } catch (err) { rec = null; }
        });
        add(card, h('div', {}, mic));
      } else {
        // 不能語音辨識的瀏覽器：老師在旁邊聽，幫忙按
        add(card, h('p', { class: 'small muted' }, '這個瀏覽器不能聽聲音，請老師聽完幫忙按：'),
          h('div', { class: 'row' },
            h('button', { class: 'btn btn-main', type: 'button', onclick: function () { if (!solved) { solved = true; attack(3, targets.map(function () { return 'ok'; })); } } }, '✓ 念對了'),
            h('button', { class: 'btn', type: 'button', onclick: function () { if (!solved) { solved = true; attack(2, null); } } }, '△ 很接近'),
            h('button', { class: 'btn', type: 'button', onclick: function () { if (!solved) { solved = true; attack(1, null); } } }, '○ 有開口')));
      }
      add(card, fb);
      add(m, card);
      if (S.demo) setTimeout(function () { speak(it.w); }, 300);
    }
    function finish() {
      var m = screen(), list = Object.keys(seen).map(function (k) { return seen[k]; });
      var perfect = list.filter(function (x) { return x.score === 3; }).length;
      var weak = list.filter(function (x) { return x.score < 3; });
      add(m, h('div', { class: 'card finish' },
        h('div', { class: 'big' }, '🌈'),
        h('h1', {}, '迷霧都趕跑了！'),
        h('p', {}, '念了 ' + list.length + ' 個語詞，第一次就念對 ' + perfect + ' 個。'),
        weak.length ? h('div', {}, h('p', { class: 'muted' }, '這幾個語詞再多念幾次：'), h('ul', {}, weak.map(function (x) { return h('li', {}, x.item.w, ' ', sayBtn(x.item.w)); }))) : h('p', {}, '每個都第一次就念對，太厲害了！'),
        h('div', { class: 'row' }, h('a', { class: 'btn', href: '#/' }, '回到遊戲選單'), h('button', { class: 'btn btn-main', type: 'button', onclick: startMonster }, '再打一次'))));
      sfx.win();
    }
    show();
  }
  function renderSetupMonster() {
    renderSetup('monster', ['看語詞，按 🎤 大聲念出來', '念對發出 3 道聲波，很接近 2 道，有開口 1 道', '趕跑 ' + MON_N + ' 隻迷霧怪，最後的霧大王會考你這次最不熟的語詞', '念不好也不會輸，再念一次就好'],
      toggles, startMonster);
    if (!SR_CLASS) add(app.querySelector('.setup'), h('p', { class: 'small muted' }, '⚠️ 這個瀏覽器不能語音辨識（請用 iPad 的 Safari 或 Chrome）；也可以由老師聽完幫忙按。'));
    else add(app.querySelector('.setup'), h('p', { class: 'small muted' }, '🎤 第一次念的時候，瀏覽器會問能不能用麥克風，請按「允許」。'));
  }

  // ═════════════════ 🏃 錯字跑酷 ═════════════════
  // 三條跑道，前面來一排語詞金牌：寫對的吃、寫錯的閃開。
  // 預設「看好了再走」：每一排停在中間，等學生換好跑道按「走！」；也可以改成自動前進（2～5 秒）。
  var RUN_N = 10;
  function runItems() {
    var on = lessonsOn(), byL = {};
    on.forEach(function (id) {
      (LES[id].families || []).forEach(function (f) {
        var chars = [];
        f.members.forEach(function (m) { if (chars.indexOf(m.c) < 0) chars.push(m.c); });
        if (chars.length < 2) return;          // 多音字家族（同一個字）不出
        f.members.forEach(function (m) {
          (m.words || []).forEach(function (w) {
            if (w.indexOf(m.c) < 0) return;
            var wrongs = chars.filter(function (c) { return c !== m.c && w.indexOf(c) < 0; })
              .map(function (c) { return w.replace(m.c, c); });
            if (wrongs.length) (byL[id] = byL[id] || []).push({ w: w, right: m.c, wrongs: shuffle(wrongs), lesson: id });
          });
        });
      });
    });
    var keys = shuffle(Object.keys(byL)), out = [], used = {};
    keys.forEach(function (k) { byL[k] = shuffle(byL[k]); });
    for (var r = 0; r < 40; r++) keys.forEach(function (k) {
      var it = byL[k][r];
      if (it && !used[it.w]) { used[it.w] = 1; out.push(it); }
    });
    return out;
  }
  function startRun() {
    var pool = runItems(), pi = 0, gems = 0, streak = 0, rows = 0, missed = [], lane = 1, autoTm = null;
    if (!pool.length) { toast('選的課沒有形近字題目，換幾課試試'); return renderSetupRun(); }
    var m = screen();
    var gemTag = h('b', {}, '💎 0／' + RUN_N);
    add(m, h('div', { class: 'hud' }, h('a', { class: 'btn btn-sm', href: '#/' }, '✕ 結束'), h('span', { class: 'spacer' }), h('span', {}, '吃到寫對的語詞'), gemTag));
    // 畫面：canvas 畫天空、草地條紋、透視跑道、路邊的樹（一直往後退）；語詞金牌和主角放在上面
    var scene = h('div', { class: 'scene run' }), cv = h('canvas', { class: 'run-cv' }), layer = h('div', { class: 'run-layer' });
    var hero = h('img', { class: 'sprite runner', src: IMG + encodeURIComponent('主角_跑步') + '.webp', alt: '' });
    var streakTag = h('span', { class: 'combo', hidden: true }, '');
    add(scene, cv, layer, hero, streakTag);
    var ctrl = h('div', { class: 'run-ctrl' });
    var goBtn = h('button', { class: 'btn btn-main go', type: 'button', disabled: true }, '走！▶');
    add(ctrl, h('button', { class: 'btn', type: 'button', 'aria-label': '往左', onclick: function () { move(-1); } }, '◀ 左'), goBtn,
      h('button', { class: 'btn', type: 'button', 'aria-label': '往右', onclick: function () { move(1); } }, '右 ▶'));
    var fb = h('div', { class: 'run-fb' });
    add(m, scene, ctrl, fb);

    // ── 透視：距離 d（0＝主角腳下，越大越遠）→ 畫面上的高度 y、縮放 p ──
    var ctx = cv.getContext('2d'), W = 0, H = 0, Y0 = 0.17, LANE = [-2 / 3, 0, 2 / 3];
    var treeImg = new Image(); treeImg.src = IMG + encodeURIComponent('樹叢') + '.webp';
    function size() {
      var dpr = window.devicePixelRatio || 1;
      W = scene.clientWidth; H = scene.clientHeight;
      cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function pOf(d) { return 1 / (1 + d); }
    function yOf(d) { return H * Y0 + H * (1 - Y0) * pOf(d); }
    function dOfY(y) { var p = (y - H * Y0) / (H * (1 - Y0)); return 1 / p - 1; }
    function halfW(p) { return W * (0.025 + 0.36 * p); }
    function laneXAt(n, d) { return W / 2 + LANE[n] * halfW(pOf(d)); }
    size();
    window.addEventListener('resize', size);

    var s = 0, speed = 0, want = 0;      // s：已經跑了多遠（讓條紋、虛線、樹往後退）
    var trees = [];
    for (var k = 0; k < 10; k++) trees.push({ side: k % 2 ? 1 : -1, d: (k / 10) * 9, wob: Math.random() * 0.4 });
    function draw() {
      ctx.clearRect(0, 0, W, H);
      var y0 = H * Y0;
      var sky = ctx.createLinearGradient(0, 0, 0, y0);
      sky.addColorStop(0, '#BFE3F7'); sky.addColorStop(1, '#EAF6FC');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, y0 + 1);
      // 遠山
      ctx.fillStyle = '#B9D9A8';
      ctx.beginPath(); ctx.moveTo(0, y0);
      for (var x = 0; x <= W; x += 20) ctx.lineTo(x, y0 - 10 - 8 * Math.sin(x / 60) - 6 * Math.sin(x / 23));
      ctx.lineTo(W, y0); ctx.closePath(); ctx.fill();
      for (var y = Math.ceil(y0); y < H; y += 2) {
        var p = (y - y0) / (H - y0); if (p <= 0.004) continue;
        var d = 1 / p - 1, band = Math.floor((d + s) * 1.3) % 2, hw = halfW(p), cx = W / 2;
        ctx.fillStyle = band ? '#93C873' : '#86BE66'; ctx.fillRect(0, y, W, 2);          // 草地條紋
        ctx.fillStyle = band ? '#DCC7A2' : '#D5BF98'; ctx.fillRect(cx - hw, y, hw * 2, 2); // 跑道
        var rw = Math.max(2, hw * 0.07);
        ctx.fillStyle = band ? '#D9584A' : '#FFFFFF';                                       // 路肩紅白
        ctx.fillRect(cx - hw - rw, y, rw, 2); ctx.fillRect(cx + hw, y, rw, 2);
        if (Math.floor((d + s) * 2.6) % 2 === 0) {                                          // 跑道虛線
          var lw = Math.max(1, hw * 0.025);
          ctx.fillStyle = 'rgba(255,255,255,.85)';
          ctx.fillRect(cx - hw / 3 - lw / 2, y, lw, 2); ctx.fillRect(cx + hw / 3 - lw / 2, y, lw, 2);
        }
      }
      // 路邊的樹：遠的先畫
      if (treeImg.complete && treeImg.naturalWidth) {
        trees.slice().sort(function (a, b) { return b.d - a.d; }).forEach(function (t) {
          if (t.d < -0.15) return;
          var p = pOf(Math.max(t.d, -0.14)), sz = H * 0.62 * p, x = W / 2 + t.side * (halfW(p) * (1.35 + t.wob) + sz * 0.35);
          ctx.globalAlpha = Math.min(1, (9 - t.d) / 1.5);
          ctx.drawImage(treeImg, x - sz / 2, yOf(t.d) - sz * 0.92, sz, sz);
          ctx.globalAlpha = 1;
        });
      }
    }

    // ── 主角、操作 ──
    var HERO_D = 0;
    function drawHero() { hero.style.left = (laneXAt(lane, HERO_D) - hero.offsetWidth / 2) + 'px'; }
    var canMove = true;
    function move(dd) { if (!canMove) return; lane = Math.max(0, Math.min(2, lane + dd)); drawHero(); }
    scene.addEventListener('click', function (e) {
      if (!canMove) return;
      var r = scene.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      if (y < H * Y0) return;
      var d = dOfY(y), best = 0;
      [0, 1, 2].forEach(function (n) { if (Math.abs(laneXAt(n, d) - x) < Math.abs(laneXAt(best, d) - x)) best = n; });
      lane = best; drawHero();
    });
    var sx = null;
    scene.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
    scene.addEventListener('touchend', function (e) { if (sx == null) return; var dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 40) move(dx > 0 ? 1 : -1); sx = null; });
    function onKey(e) {
      if (e.key === 'ArrowLeft' || e.key === 'a') move(-1);
      else if (e.key === 'ArrowRight' || e.key === 'd') move(1);
      else if ((e.key === ' ' || e.key === 'ArrowUp' || e.key === 'Enter') && state === 'wait') { e.preventDefault(); go(); }
    }
    document.addEventListener('keydown', onKey);

    // ── 一排語詞：遠方出現 → 停在前面等（看好了再走）→ 跑過去 → 判斷 ──
    var D_FAR = 7, D_STOP = 0, D_HIT = 0, row = null, it = null, state = 'idle', arch = null;
    function stops() { D_STOP = dOfY(H * 0.62); D_HIT = dOfY(H - hero.offsetHeight * 0.55); }
    function nextRow() {
      if (gems >= RUN_N) return finish();
      stops();
      it = pool[pi++ % pool.length]; rows++;
      var n = S.level;   // 支持 1 枚、標準 2 枚、挑戰 3 枚
      var words = n === 1 ? [Math.random() < 0.5 ? it.w : it.wrongs[0]] : [it.w].concat(it.wrongs.slice(0, n - 1));
      var lanes = shuffle([0, 1, 2]).slice(0, words.length);
      row = { d: D_FAR, tokens: words.map(function (w, i) { return { w: w, ok: w === it.w, lane: lanes[i] }; }) };
      row.tokens.forEach(function (t) {
        t.el = h('div', { class: 'token' }, h('img', { src: IMG + encodeURIComponent('金牌') + '.webp', alt: '' }), h('span', { class: 'tw' }, t.w));
        add(layer, t.el);
      });
      state = 'enter'; want = 3.2;
      fb.innerHTML = '';
      add(fb, h('div', { class: 'muted center' }, n === 1 ? '這個語詞寫對了嗎？寫對就吃，寫錯就閃開！' : '只有一個是寫對的，跑過去吃它！'));
    }
    function waitHere() {
      state = 'wait'; want = 0.45; goBtn.disabled = false;   // 放慢成小跑步，等學生選跑道
      if (S.auto) {
        var left = S.autoSec || 3;
        goBtn.textContent = '走！（' + left + '）';
        (function tick() { autoTm = setTimeout(function () { if (state !== 'wait') return; left--; if (left <= 0) go(); else { goBtn.textContent = '走！（' + left + '）'; tick(); } }, 1000); })();
      } else goBtn.textContent = '走！▶';
    }
    function go() {
      if (state !== 'wait') return;
      clearTimeout(autoTm); goBtn.disabled = true; goBtn.textContent = '走！▶';
      state = 'go'; want = 3.4;
    }
    goBtn.addEventListener('click', go);
    function resolve() {
      state = 'after'; canMove = false;
      var t = row.tokens.filter(function (x) { return x.lane === lane; })[0];
      var good, msg;
      if (t && t.ok) { good = true; gems++; msg = '吃到「' + it.w + '」，寫對了！'; t.el.classList.add('eaten'); sfx.ok(); speak(it.w); fxIn(scene, '寶石', 'gem', 'left:' + (laneXAt(lane, HERO_D) - 30) + 'px;bottom:110px', 900); }
      else if (t && !t.ok) { good = false; msg = '哎呀，「' + t.w + '」寫錯了！正確的是「' + it.w + '」。'; t.el.classList.add('bad'); stumble(); }
      else if (row.tokens.some(function (x) { return x.ok; })) { good = false; msg = '沒吃到！寫對的是「' + it.w + '」。'; sfx.soft(); }
      else { good = true; msg = '閃開了！「' + row.tokens[0].w + '」寫錯了，正確的是「' + it.w + '」。'; sfx.ok(); }
      if (good) streak++; else { streak = 0; if (missed.indexOf(it) < 0) missed.push(it); }
      streakTag.textContent = '🔥 連續 ' + streak + ' 個'; streakTag.hidden = streak < 3;
      if (streak >= 3 && streak % 3 === 0) { sfx.boom(); shake(scene); }
      gemTag.textContent = '💎 ' + gems + '／' + RUN_N;
      fb.innerHTML = '';
      add(fb, h('div', { class: good ? 'okbox' : 'hintbox' }, good ? '✅' : '💡', h('span', { style: 'flex:1' }, msg), sayBtn(it.w)));
      if (!good) want = 0.6;   // 吃錯或漏掉：慢下來讓學生看清楚正確的字
      setTimeout(function () {
        row.tokens.forEach(function (x) { x.el.remove(); }); row = null;
        canMove = true; state = 'idle'; nextRow();
      }, good ? 1200 : 2600);
    }
    function stumble() {
      sfx.fog(); shake(scene); want = 0.3;
      hero.src = IMG + encodeURIComponent('主角_絆倒') + '.webp';
      setTimeout(function () { hero.src = IMG + encodeURIComponent('主角_跑步') + '.webp'; }, 1400);
    }
    function placeTokens() {
      if (!row) return;
      var p = pOf(row.d), y = yOf(row.d), lw = halfW(p) * 2 / 3;
      row.tokens.forEach(function (t) {
        var w = lw * 0.97, x = laneXAt(t.lane, row.d);
        t.el.style.width = w + 'px';
        t.el.style.left = (x - w / 2) + 'px';
        t.el.style.top = (y - w * 0.27) + 'px';
        t.el.style.fontSize = Math.max(8, w * (t.w.length >= 4 ? 0.19 : 0.25)) + 'px';
        t.el.style.zIndex = Math.round(100 - row.d * 10);
      });
    }
    // ── 每一格畫面 ──
    var last = performance.now(), raf = 0, alive = true;
    function frame(now) {
      if (!alive) return;
      var dt = Math.min(0.25, (now - last) / 1000); last = now;
      speed += (want - speed) * Math.min(1, dt * 4);
      s += speed * dt;
      trees.forEach(function (t) { t.d -= speed * dt; if (t.d < -0.15) { t.d += 9; t.wob = Math.random() * 0.4; } });
      if (row) {
        if (state === 'enter') { row.d -= speed * dt; if (row.d <= D_STOP) { row.d = D_STOP; waitHere(); } }
        else if (state === 'go') { row.d -= speed * dt; if (row.d <= D_HIT) { row.d = D_HIT; resolve(); } }
        else if (state === 'after') { row.d = Math.max(-0.3, row.d - speed * dt); }
      }
      if (arch) { arch.d -= speed * dt; var ap = pOf(arch.d), aw = H * 1.1 * ap; arch.el.style.width = aw + 'px'; arch.el.style.left = (W / 2 - aw / 2) + 'px'; arch.el.style.top = (yOf(arch.d) - aw * 0.95) + 'px'; }
      hero.classList.toggle('jog', speed < 1.2);
      hero.style.animationDuration = Math.max(0.22, 0.6 - speed * 0.1) + 's';
      draw(); placeTokens();
      raf = requestAnimationFrame(frame);
    }
    if (/debug/.test(location.search)) window.__runTick = function (ms) { last -= ms; frame(performance.now()); };   // 測試用：快轉
    function stop() { alive = false; cancelAnimationFrame(raf); document.removeEventListener('keydown', onKey); window.removeEventListener('resize', size); clearTimeout(autoTm); }
    window.addEventListener('hashchange', function () { stop(); stopSpeak(); }, { once: true });
    function finish() {
      // 終點拱門從遠方出現，主角跑進去
      state = 'end'; want = 3; canMove = false; sfx.win();
      arch = { d: 6, el: h('img', { class: 'arch', src: IMG + encodeURIComponent('終點') + '.webp', alt: '' }) };
      add(layer, arch.el);
      setTimeout(function () {
        stop();
        var mm = screen();
        add(mm, h('div', { class: 'card finish' },
          h('div', { class: 'finish-pic' }, h('img', { src: IMG + encodeURIComponent('終點') + '.webp', alt: '', style: 'left:10px;bottom:0;width:200px;height:200px' }), h('img', { class: 'jump-loop', src: IMG + encodeURIComponent('主角_歡呼') + '.webp', alt: '' })),
          h('h1', {}, '跑到終點了！'),
          h('p', {}, '跑了 ' + rows + ' 排，吃到 ' + gems + ' 顆寶石。'),
          missed.length ? h('div', {}, h('p', { class: 'muted' }, '這幾個語詞要看清楚：'), h('ul', {}, missed.map(function (x) { return h('li', {}, x.w, '（不是「' + x.wrongs[0] + '」）', ' ', sayBtn(x.w)); }))) : h('p', {}, '一次都沒有吃錯，眼睛真厲害！'),
          h('div', { class: 'row' }, h('a', { class: 'btn', href: '#/' }, '回到遊戲選單'), h('button', { class: 'btn btn-main', type: 'button', onclick: startRun }, '再跑一次'))));
      }, 2400);
    }
    requestAnimationFrame(function () { drawHero(); want = 2; raf = requestAnimationFrame(frame); setTimeout(nextRow, 700); });
    hero.addEventListener('load', drawHero);
  }
  function renderSetupRun() {
    renderSetup('run', ['語詞金牌會從前面跑過來，看清楚每個字有沒有寫對', '寫對的語詞跑過去吃，寫錯的要閃開', '點跑道、左右滑，或按 ◀ ▶ 換跑道，選好了按「走！」', '吃到 ' + RUN_N + ' 個寫對的語詞，就跑到終點'],
      function () {
        var wrap = h('div');
        function draw() {
          wrap.innerHTML = '';
          add(wrap, h('h2', {}, '③ 看字時間'), h('div', { class: 'chips' },
            chip('🐢 看好了再走（不計時）', !S.auto, function () { S.auto = false; save(); draw(); }),
            [2, 3, 4, 5].map(function (sec) { return chip('⏱️ 自動前進 ' + sec + ' 秒', S.auto && (S.autoSec || 3) === sec, function () { S.auto = true; S.autoSec = sec; save(); draw(); }); })));
        }
        draw();
        return wrap;
      }, startRun);
  }

  // ═════════════════ 🃏 語詞哆寶 ═════════════════
  // 兩張圓卡各有幾個語詞，只有一個兩張都有：先找出來，再選出正確的解釋。
  // 單人：不計時，10 題。雙人對戰：畫面分左右兩半，兩邊同一組題目、各玩各的，先拿到 8 分的贏。
  var MATCH_SOLO = 10, MATCH_WIN = 8;
  function matchWords() {
    var out = [];
    lessonsOn().forEach(function (id) {
      (LES[id].words || []).forEach(function (x) {
        var mean = (x.meaning || '').replace(/。$/, '');
        if (mean && x.w.length <= 4 && !out.some(function (o) { return o.w === x.w; })) out.push({ w: x.w, mean: mean, lesson: id });
      });
    });
    return out;
  }
  function matchQuestions(n) {
    var all = matchWords(), per = S.level + 3, qs = [], targets = shuffle(all);
    for (var i = 0; i < n; i++) {
      var T = targets[i % targets.length];
      // 兩張卡其他的語詞：互相不重複、也不包含答案的字串（避免「平坦」「坦」這種一看就像的）
      var rest = shuffle(all.filter(function (x) { return x.w !== T.w && x.w.indexOf(T.w) < 0 && T.w.indexOf(x.w) < 0; }));
      var A = rest.slice(0, per - 1), B = rest.slice(per - 1, (per - 1) * 2);
      // 錯的解釋：同一課的別的語詞優先
      var same = shuffle(all.filter(function (x) { return x.w !== T.w && x.lesson === T.lesson && x.mean !== T.mean; }));
      var others = shuffle(all.filter(function (x) { return x.w !== T.w && x.lesson !== T.lesson && x.mean !== T.mean; }));
      var wrong = same.concat(others).slice(0, 2);
      qs.push({ T: T, A: shuffle(A.concat(T)), B: shuffle(B.concat(T)), opts: shuffle([T].concat(wrong)), seedA: Math.random(), seedB: Math.random() });
    }
    return qs;
  }
  // 在圓卡上排語詞：大小、角度都不一樣（挑戰程度歪更多）
  function layoutCard(words, seed) {
    var n = words.length, rnd = mulberry(Math.floor(seed * 1e9)), tilt = S.level === 3 ? 70 : S.level === 2 ? 40 : 18;
    var start = rnd() * Math.PI * 2, center = n >= 5 ? Math.floor(rnd() * n) : -1, ring = n - (center >= 0 ? 1 : 0), k = 0;
    return words.map(function (x, i) {
      var pos;
      if (i === center) pos = { x: 50, y: 50 };
      else { var a = start + (k++ / ring) * Math.PI * 2, r = n >= 5 ? 31 : 26; pos = { x: 50 + r * Math.cos(a), y: 50 + r * Math.sin(a) }; }
      var scale = [0.85, 1, 1.15][Math.floor(rnd() * 3)] * (x.w.length >= 4 ? 0.8 : 1);
      return { x: x, left: pos.x, top: pos.y, rot: Math.round((rnd() * 2 - 1) * tilt), scale: scale };
    });
  }
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  function startMatch() {
    var duo = !!S.duo, qs = matchQuestions(duo ? 30 : MATCH_SOLO), over = false;
    if (matchWords().length < 12) { toast('選的課語詞太少，多選幾課'); return renderSetupMatch(); }
    var m = screen();
    var wrap = h('div', { class: 'match' + (duo ? ' duo' : '') }), bar = null;
    if (duo) {
      // 面對面：iPad 橫放在兩人中間，上半邊轉 180 度給對面的人；中間一條放結束、再比一次
      bar = h('div', { class: 'mbar' }, h('a', { class: 'btn btn-sm', href: '#/' }, '✕ 結束'), h('span', {}, '🆚 先拿到 ' + MATCH_WIN + ' 分的贏！'));
      add(wrap, bar);
      add(m, wrap);
      document.body.classList.add('duo-on');
      window.addEventListener('hashchange', function () { document.body.classList.remove('duo-on'); }, { once: true });
    } else add(m, h('div', { class: 'hud' }, h('a', { class: 'btn btn-sm', href: '#/' }, '✕ 結束'), h('span', { class: 'spacer' }), h('span', {}, '找出兩張卡都有的語詞')), wrap);
    var panels = duo ? [panel(0), panel(1)] : [panel(0)];
    function panel(pn) {
      var P = { pn: pn, qi: 0, score: 0, first: 0, missed: [] };
      var avatar = duo ? (pn === 0 ? '主角' : '玩家2') : null;
      var root = h('div', { class: 'mpanel p' + pn });
      var scoreEl = h('b', {}, '');
      var head = h('div', { class: 'mhead' },
        avatar ? h('img', { class: 'mav', src: IMG + encodeURIComponent(avatar) + '.webp', alt: '' }) : null,
        h('span', { class: 'mname' }, duo ? '玩家 ' + (pn + 1) : ''), h('span', { class: 'spacer' }), scoreEl);
      var cards = h('div', { class: 'mcards' }), msg = h('div', { class: 'mmsg' }), opts = h('div', { class: 'mopts' });
      add(root, head, cards, msg, opts);
      add(wrap, root);
      function drawScore() { scoreEl.textContent = duo ? '⭐ ' + P.score + '／' + MATCH_WIN : '第 ' + Math.min(P.qi + 1, qs.length) + '／' + qs.length + ' 題　⭐ ' + P.score; }
      var phase = 'find', lockTm = null;
      function show() {
        if (over) return;
        if (!duo && P.qi >= qs.length) return soloFinish(P);
        var q = qs[P.qi % qs.length];
        phase = 'find'; drawScore();
        cards.innerHTML = ''; opts.innerHTML = ''; msg.className = 'mmsg'; msg.textContent = '兩張卡都有的是哪一個語詞？';
        [['A', q.seedA], ['B', q.seedB]].forEach(function (cfg) {
          var card = h('div', { class: 'mcard' }, h('img', { class: 'mbg', src: IMG + encodeURIComponent('圓卡') + '.webp', alt: '' }));
          layoutCard(q[cfg[0]], cfg[1]).forEach(function (L) {
            var b = h('button', { class: 'mword', type: 'button', style: 'left:' + L.left + '%;top:' + L.top + '%;--r:' + L.rot + 'deg;--s:' + L.scale }, L.x.w);
            b._w = L.x.w;
            b.addEventListener('click', function () { tap(b, q); });
            add(card, b);
          });
          add(cards, card);
        });
      }
      function tap(b, q) {
        if (phase !== 'find' || over) return;
        if (b._w === q.T.w) {
          phase = 'mean'; sfx.ok();
          cards.querySelectorAll('.mword').forEach(function (x) { if (x._w === q.T.w) x.classList.add('hit'); else x.classList.add('dim'); });
          if (!duo) speak(q.T.w);
          msg.textContent = '找到了！「' + q.T.w + '」是什麼意思？';
          q.opts.forEach(function (o) {
            var ob = h('button', { class: 'opt mopt', type: 'button' }, o.mean);
            ob.addEventListener('click', function () { choose(ob, o, q); });
            add(opts, ob);
          });
        } else {
          phase = 'lock'; sfx.soft();
          b.classList.add('miss'); shake(b.parentNode);
          msg.className = 'mmsg warn'; msg.textContent = '不是「' + b._w + '」，等一下再找……';
          clearTimeout(lockTm);
          lockTm = setTimeout(function () { b.classList.remove('miss'); if (phase === 'lock') { phase = 'find'; msg.className = 'mmsg'; msg.textContent = '再找找看！'; } }, 1000);
          P.slowAt = P.qi;   // 這一題按錯過（兩個人各自算）
        }
      }
      function choose(ob, o, q) {
        if (phase !== 'mean' || over) return;
        phase = 'done';
        var ok = o.w === q.T.w;
        opts.querySelectorAll('.mopt').forEach(function (x) { x.disabled = true; });
        if (ok) {
          ob.classList.add('yes'); sfx.hit(); P.score++; if (P.slowAt !== P.qi) P.first++;
          msg.className = 'mmsg good'; msg.textContent = '答對了！+1 ⭐';
          if (avatar) { var av = head.querySelector('.mav'); av.src = IMG + encodeURIComponent(avatar + '_歡呼') + '.webp'; setTimeout(function () { av.src = IMG + encodeURIComponent(avatar) + '.webp'; }, 900); }
        } else {
          ob.classList.add('no'); sfx.soft();
          opts.querySelectorAll('.mopt').forEach(function (x) { if (x.textContent === q.T.mean) x.classList.add('yes'); });
          msg.className = 'mmsg warn'; msg.textContent = '「' + q.T.w + '」的意思是綠色那一個。';
          if (P.missed.indexOf(q.T) < 0) P.missed.push(q.T);
        }
        drawScore();
        if (duo && P.score >= MATCH_WIN) return duoFinish(pn);
        setTimeout(function () { P.qi++; show(); }, ok ? 900 : 2200);
      }
      P.show = show; P.root = root;
      return P;
    }
    function soloFinish(P) {
      over = true; sfx.win();
      var mm = screen();
      add(mm, h('div', { class: 'card finish' },
        h('div', { class: 'finish-pic' }, h('img', { src: IMG + encodeURIComponent('獎盃') + '.webp', alt: '', style: 'left:30px;bottom:0;width:170px;height:170px' })),
        h('h1', {}, '語詞哆寶完成！'),
        h('p', {}, '一共 ' + qs.length + ' 題，答對 ' + P.score + ' 題的解釋。'),
        P.missed.length ? h('div', {}, h('p', { class: 'muted' }, '這幾個語詞的意思再看一次：'),
          h('ul', {}, P.missed.map(function (x) { return h('li', {}, h('b', {}, x.w), '：' + x.mean + '　', sayBtn(x.w + '，' + x.mean)); }))) : h('p', {}, '解釋全部答對，太厲害了！'),
        h('div', { class: 'row' }, h('a', { class: 'btn', href: '#/' }, '回到遊戲選單'), h('button', { class: 'btn btn-main', type: 'button', onclick: startMatch }, '再玩一次'))));
    }
    function duoFinish(win) {
      over = true; sfx.win();
      panels.forEach(function (P) {
        var me = P.pn === win;
        add(P.root, h('div', { class: 'mover' + (me ? ' win' : '') },
          me ? h('img', { src: IMG + encodeURIComponent('獎盃') + '.webp', alt: '' }) : h('img', { src: IMG + encodeURIComponent(P.pn === 0 ? '主角' : '玩家2') + '.webp', alt: '' }),
          h('b', {}, me ? '🏆 玩家 ' + (P.pn + 1) + ' 贏了！' : '差一點點！'),
          h('span', {}, '拿到 ' + P.score + ' 分'),
          P.missed.length ? h('span', { class: 'small' }, '要再看的語詞：' + P.missed.map(function (x) { return x.w; }).join('、')) : null));
      });
      bar.innerHTML = '';
      add(bar, h('a', { class: 'btn btn-sm', href: '#/' }, '回到遊戲選單'), h('button', { class: 'btn btn-main btn-sm', type: 'button', onclick: function () { document.body.classList.remove('duo-on'); startMatch(); } }, '🔁 再比一次'));
    }
    panels.forEach(function (P) { P.show(); });
  }
  function renderSetupMatch() {
    renderSetup('match', ['兩張圓卡各有幾個語詞，只有一個語詞兩張都有', '先找出那個語詞按下去，再選出正確的解釋', '按錯了要等一下才能再找', '可以一個人玩，也可以兩個人面對面對戰（iPad 橫放在中間，各用一半畫面），先拿到 ' + MATCH_WIN + ' 分的贏'],
      function () {
        var wrap = h('div');
        function draw() {
          wrap.innerHTML = '';
          add(wrap, h('h2', {}, '③ 幾個人玩'), h('div', { class: 'chips' },
            chip('🙋 一個人（' + MATCH_SOLO + ' 題，不計時）', !S.duo, function () { S.duo = false; save(); draw(); }),
            chip('🆚 兩個人面對面對戰（iPad 橫放在中間）', !!S.duo, function () { S.duo = true; save(); draw(); })));
        }
        draw();
        return wrap;
      }, startMatch);
  }

  // ── 路由 ───────────────────────────────────
  function route() {
    var k = location.hash.replace(/^#\/?/, '');
    if (k === 'bridge') renderSetupBridge();
    else if (k === 'monster') renderSetupMonster();
    else if (k === 'run') renderSetupRun();
    else if (k === 'match') renderSetupMatch();
    else renderHome();
  }
  window.addEventListener('hashchange', route);
  route();
})();
