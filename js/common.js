// 公共脚本：导航渲染、数据读取、搜索、失效链接检测、详情页与场景页渲染、
// 以及首页轮播 / 场景展开条 / 滚动滑入 / 行礼图鉴 / 页脚阶梯色块 / 目录高亮
(function () {
  var D = window.SITE_DATA;
  if (!D) { console.error("SITE_DATA 未加载"); return; }

  // 根级固定页面（新增页面需同步登记，否则下面的链接守卫会误判为失效）
  var KNOWN = { "index.html": 1, "index-actions.html": 1, "atlas.html": 1 };
  D.scenes.forEach(function (s) { KNOWN["scenes/" + s.id + ".html"] = 1; });
  D.actions.forEach(function (a) { KNOWN["actions/" + a.id + ".html"] = 1; });

  function rootPrefix() {
    var p = location.pathname;
    if (p.indexOf("/scenes/") !== -1 || p.indexOf("/actions/") !== -1) return "../";
    return "";
  }
  var ROOT = rootPrefix();

  // 有男女双示范的行礼（-main.jpg 为男式，-f.jpg 为女式）
  var DUAL = { yili: 1, changyi: 1, baoquan: 1, teyi: 1, qishou: 1 };
  // 仅有女式示范的行礼（-main.jpg 即女式）
  var FEMALE_ONLY = { subai: 1, wanfu: 1 };

  function imgFiles(id) {
    var files = [id + "-main.jpg"];
    if (DUAL[id]) files.push(id + "-f.jpg");
    return files;
  }

  // 图片每 5s 在男女两版之间循环：双图层滑移（当前图向左滑出，下一图从右侧滑入）
  // btn 为卡片内的「下一张」按钮，点击后立即切换并重新计时
  function startCycle(img, id, btn) {
    var files = imgFiles(id);
    if (!img || files.length < 2) return;
    files.forEach(function (f) { var p = new Image(); p.src = ROOT + "img/actions/" + f; });
    if (img._cyc) clearTimeout(img._cyc);
    if (img._back && img._back.parentNode) img._back.parentNode.removeChild(img._back);

    // 建两层图叠放：front 当前可见，back 停在右侧待命
    var front = img;
    var back = img.cloneNode(false);
    back.removeAttribute("id");
    back.removeAttribute("loading");
    back.removeAttribute("onload");
    back.removeAttribute("onerror");
    back.className = (img.className || "") + " cyc-back";
    front.className = (img.className || "") + " cyc-front";
    img.parentNode.insertBefore(back, img.nextSibling);
    img._back = back;
    var TRANS = "transform 1s linear";
    front.style.transition = TRANS;
    back.style.transition = "none";
    back.style.transform = "translateX(100%)";

    // 男式/女式状态徽标：左下角显示当前示范性别，避开右下角切换按钮
    var badge = img.parentNode.querySelector(".cyc-sex");
    if (!badge) {
      badge = document.createElement("span");
      badge.className = "cyc-sex";
      badge.setAttribute("aria-hidden", "true");
      img.parentNode.appendChild(badge);
    }
    function sexOf(file) { return file.indexOf("-f.jpg") !== -1 ? "女式" : "男式"; }
    function syncSex() {
      badge.textContent = sexOf(files[k]);
      if (btn) {
        var nextSex = sexOf(files[(k + 1) % files.length]);
        btn.setAttribute("aria-label", "切换到" + nextSex + "示范图");
        btn.setAttribute("title", "切换到" + nextSex + "示范");
      }
    }

    var k = 0;
    var busy = false;
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var swapMs = reduce ? 0 : 1040;
    syncSex();

    function apply() {
      if (busy) return;
      busy = true;
      k = (k + 1) % files.length;
      var nextSrc = ROOT + "img/actions/" + files[k];
      var probe = new Image();
      probe.onload = probe.onerror = function () {
        // 待命层先无动画就位到右侧，再与当前层同时滑动
        back.style.transition = "none";
        back.style.transform = "translateX(100%)";
        back.src = nextSrc;
        void back.offsetWidth;
        requestAnimationFrame(function () {
          back.style.transition = TRANS;
          front.style.transition = TRANS;
          back.style.transform = "translateX(0)";
          front.style.transform = "translateX(-100%)";
          setTimeout(function () {
            var t = front; front = back; back = t;
            img._back = back;
            syncSex();
            // 旧 front 已在左侧，瞬间归位右侧待命，不带动画
            back.style.transition = "none";
            back.style.transform = "translateX(100%)";
            void back.offsetWidth;
            busy = false;
          }, swapMs);
        });
      };
      probe.src = nextSrc;
    }

    function next() { apply(); }

    // 方案4：可暂停的周期计时——悬停时冻结，移开后按剩余时间继续，避免连切
    var PERIOD = 5000;
    var remaining = PERIOD;
    var startedAt = 0;
    var paused = false;
    var holder = img.parentNode;

    function resetRing() {
      if (!btn) return;
      btn.classList.remove("ring-run");
      void btn.offsetWidth;
      btn.classList.add("ring-run");
    }
    function tick() {
      startedAt = Date.now();
      img._cyc = setTimeout(function () {
        if (paused) return;
        apply();
        remaining = PERIOD;
        resetRing();
        tick();
      }, remaining);
    }
    function pause() {
      if (paused) return;
      paused = true;
      if (img._cyc) { clearTimeout(img._cyc); img._cyc = null; }
      remaining = Math.max(0, remaining - (Date.now() - startedAt));
      if (holder) holder.classList.add("is-paused");
    }
    function resume() {
      if (!paused) return;
      paused = false;
      if (holder) holder.classList.remove("is-paused");
      tick();
    }
    function restart() {
      if (img._cyc) clearTimeout(img._cyc);
      remaining = PERIOD;
      paused = false;
      if (holder) holder.classList.remove("is-paused");
      resetRing();
      tick();
    }
    restart();

    if (holder) {
      holder.addEventListener("mouseenter", pause);
      holder.addEventListener("mouseleave", resume);
      holder.addEventListener("focusin", pause);
      holder.addEventListener("focusout", resume);
    }
    if (btn) {
      var onNext = function (e) {
        e.preventDefault();
        e.stopPropagation();
        next();
        restart();
      };
      btn.addEventListener("click", onNext);
      btn.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") onNext(e);
      });
    }
  }

  // 图片加载失败兜底：保留图框，显示墨色占位文字，不留空白块
  window.imgFallback = function (img) {
    if (!img || !img.parentNode) return;
    var box = img.parentNode;
    img.style.display = "none";
    var label = (img.getAttribute("alt") || "图片").replace(/示范图|场景人物图/g, "").trim() || "图片";
    var old = box.querySelector(".img-fallback");
    if (!old) {
      old = document.createElement("span");
      old.className = "img-fallback";
      box.appendChild(old);
    }
    old.textContent = "图待补 · " + label;
    if (box.classList) box.classList.add("has-fallback");
  };

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // 生僻字注音：ruby 标签，关闭 CSS 后正文汉字仍完整可读
  function withRuby(text, pinyin) {
    var out = esc(text);
    (pinyin || []).forEach(function (p) {
      var target = esc(p.char);
      out = out.split(target).join("<ruby>" + target + "<rt>" + esc(p.py) + "</rt></ruby>");
    });
    return out;
  }

  function actionById(id) {
    return D.actions.filter(function (a) { return a.id === id; })[0];
  }
  function sceneById(id) {
    return D.scenes.filter(function (s) { return s.id === id; })[0];
  }
  function catById(id) {
    return D.categories.filter(function (c) { return c.id === id; })[0];
  }
  function scenesOf(aid) {
    return D.scenes.filter(function (s) { return s.actions.indexOf(aid) !== -1; });
  }
  function summary(a) {
    // 场景页摘要只取简介首句，避免与正本整段重复
    return a.intro.split("。")[0] + "。";
  }
  function sceneSummary(s) {
    return s.intro.split("。")[0] + "。";
  }

  function buildNav() {
    var nav = document.querySelector(".site-nav");
    if (!nav) return;
    var html = '<span class="logo"><a href="' + ROOT + 'index.html">古礼</a></span><ul>';
    D.categories.forEach(function (c) {
      var scenes = D.scenes.filter(function (s) { return s.cat === c.id; });
      html += '<li><a href="' + ROOT + 'index.html#' + c.id + '">' + c.name + '</a><ul class="dropdown">';
      scenes.forEach(function (s) {
        html += '<li><a href="' + ROOT + 'scenes/' + s.id + '.html">' + s.name + '</a></li>';
      });
      html += '</ul></li>';
    });
    html += '<li><a href="' + ROOT + 'index-actions.html">全部行礼一览</a></li>';
    html += '<li><a href="' + ROOT + 'atlas.html">六面图鉴</a></li></ul>';
    html += '<form class="nav-search" onsubmit="return goSearch(event)">';
    html += '<input type="text" id="nav-q" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" placeholder="搜索行礼（如：拱手）">';
    html += '<button type="submit">搜索</button></form>';
    nav.innerHTML = html;

    // 搜索补全：全站共享 datalist，只列正确礼名；错字仍由一览页 fuzzyMatch 容错
    if (!document.getElementById("ritualNames")) {
      var dl = document.createElement("datalist");
      dl.id = "ritualNames";
      var alias = { gongshou: "供手", yili: "依礼" };
      dl.innerHTML = D.actions.map(function (a) {
        var tip = alias[a.id] ? ' label="也可输入：' + alias[a.id] + '"' : "";
        return '<option value="' + esc(a.name) + '"' + tip + '></option>';
      }).join("");
      document.body.appendChild(dl);
    }
  }

  // 搜索：从“实际提交的表单”里取值，首页与导航两处都能用
  window.goSearch = function (e) {
    e.preventDefault();
    var f = e.target;
    var inp = f && f.querySelector ? f.querySelector('input[type="text"]') : null;
    var q = inp ? inp.value.trim() : "";
    location.href = ROOT + "index-actions.html?q=" + encodeURIComponent(q);
    return false;
  };

  // ---------- 搜索建议：宣纸化自绘面板（导航 + 首页两处） ----------
  // 原生 datalist 留作无 JS 兜底；有 JS 时由下面接管输入体验。
  function initSearchSuggest() {
    var inputs = document.querySelectorAll('.nav-search input[type="text"], .hc-search input[type="text"]');
    if (!inputs.length) return;
    var FIX = { "供": "拱", "首": "手", "依": "揖" };
    var alias = { gongshou: "供手", yili: "依礼" };
    function norm(s) {
      return (s || "").split("").map(function (ch) { return FIX[ch] || ch; }).join("");
    }
    function sceneOf(id) {
      for (var i = 0; i < D.scenes.length; i++) {
        if ((D.scenes[i].actions || []).indexOf(id) !== -1) return D.scenes[i].name;
      }
      return "";
    }
    function mark(name, q) {
      if (!q) return esc(name);
      var i = norm(name).indexOf(norm(q));
      if (i < 0) return esc(name);
      return esc(name.slice(0, i)) + "<mark>" + esc(name.slice(i, i + q.length)) + "</mark>" + esc(name.slice(i + q.length));
    }
    var uid = 0;
    var RECENT_KEY = "gly_recent_actions";
    function getRecent() {
      try {
        var a = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
        return Array.isArray(a) ? a.filter(function (id) {
          return typeof id === "string" && !!actionById(id);
        }).slice(0, 4) : [];
      } catch (e) { return []; }
    }
    function pushRecent(id) {
      try {
        var a = getRecent().filter(function (x) { return x !== id; });
        a.unshift(id);
        localStorage.setItem(RECENT_KEY, JSON.stringify(a.slice(0, 4)));
      } catch (e) {}
    }
    function clearRecent() {
      try { localStorage.removeItem(RECENT_KEY); } catch (e) {}
    }
    inputs.forEach(function (inp) {
      var panel = document.createElement("div");
      panel.className = "sg-panel";
      panel.id = "sg-panel-" + (++uid);
      panel.setAttribute("role", "listbox");
      panel.hidden = true;
      inp.parentNode.appendChild(panel);
      var list = [], active = -1, recentCount = 0;
      function close() {
        panel.hidden = true; panel.innerHTML = "";
        inp.setAttribute("aria-expanded", "false");
        inp.removeAttribute("aria-activedescendant");
        active = -1; list = [];
      }
      function setActive(i) {
        if (!list.length) return;
        active = (i + list.length) % list.length;
        Array.prototype.forEach.call(panel.querySelectorAll(".sg-item"), function (el, k) {
          var on = k === active;
          el.classList.toggle("is-active", on);
          el.setAttribute("aria-selected", on ? "true" : "false");
          if (on) inp.setAttribute("aria-activedescendant", el.id);
        });
      }
      function open() {
        var q = (inp.value || "").trim();
        recentCount = 0;
        if (!q) {
          // 空输入：最近浏览置顶，其后接全部行礼（去重）
          var seen = {}, recents = [];
          getRecent().forEach(function (id) {
            var a = actionById(id);
            if (a && !seen[id]) { seen[id] = 1; recents.push(a); }
          });
          recentCount = recents.length;
          list = recents.concat(D.actions.filter(function (a) { return !seen[a.id]; }));
        } else {
          var nq = norm(q);
          list = D.actions.filter(function (a) {
            return norm(a.name).indexOf(nq) !== -1 ||
              (alias[a.id] && norm(alias[a.id]).indexOf(nq) !== -1);
          }).slice(0, 6);
        }
        if (!list.length) { close(); return; }
        var hint = q ? "按 ↑↓ 选择，回车进入行礼详情" : "全部行礼 · 输入关键词可筛选";
        panel.innerHTML = '<div class="sg-hint">' + hint +
          (recentCount ? '<button type="button" class="sg-clear">清除</button>' : '') + '</div>' +
          (recentCount ? '<div class="sg-group">最近浏览</div>' : '') +
          list.map(function (a, i) {
            var sc = sceneOf(a.id);
            var head = (recentCount && i === recentCount) ? '<div class="sg-group">全部行礼</div>' : '';
            return head + '<div class="sg-item" id="' + panel.id + '-it' + i + '" role="option" aria-selected="false" data-id="' + esc(a.id) + '">' +
              '<span class="sg-name">' + mark(a.name, q) + '</span>' +
              (sc ? '<span class="sg-scene">' + esc(sc) + '</span>' : '') + '</div>';
          }).join("");
        panel.hidden = false;
        inp.setAttribute("aria-expanded", "true");
        active = -1;
      }
      function go(id) {
        if (!id) return;
        pushRecent(id);
        close();
        location.href = ROOT + "actions/" + id + ".html";
      }
      inp.addEventListener("input", open);
      inp.addEventListener("focus", open);
      inp.addEventListener("blur", function () { setTimeout(close, 140); });
      inp.addEventListener("keydown", function (e) {
        if (e.key === "Escape") { if (!panel.hidden) { e.preventDefault(); close(); } return; }
        if (panel.hidden) return;
        if (e.key === "ArrowDown") { e.preventDefault(); setActive(active + 1); }
        else if (e.key === "ArrowUp") { e.preventDefault(); setActive(active - 1); }
        else if (e.key === "Enter") {
          if (active >= 0 && list[active]) { e.preventDefault(); e.stopPropagation(); go(list[active].id); }
          else close();
        }
      });
      panel.addEventListener("mousedown", function (e) { e.preventDefault(); }); // 防止 blur 抢先关闭
      panel.addEventListener("click", function (e) {
        if (e.target.closest && e.target.closest(".sg-clear")) {
          clearRecent();
          open();
          return;
        }
        var it = e.target.closest ? e.target.closest(".sg-item") : null;
        if (it) go(it.getAttribute("data-id"));
      });
    });
  }

  function buildFooter() {
    var f = document.querySelector("footer");
    if (!f) return;
    // 页脚山景：宣纸天幕 + 四层水墨远山（参考用户提供的山景图），右上角缀一小枝樱花
    var scene =
      '<svg class="fm-svg" viewBox="0 0 1440 300" preserveAspectRatio="none" aria-hidden="true" focusable="false">' +
        '<defs><linearGradient id="fm-mist" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0" stop-color="#F7F4ED" stop-opacity="0"/>' +
          '<stop offset=".55" stop-color="#F7F4ED" stop-opacity=".85"/>' +
          '<stop offset="1" stop-color="#F7F4ED" stop-opacity="0"/>' +
        '</linearGradient></defs>' +
        '<path class="fm-layer fm-far" fill="#BDB7AA" opacity=".45" d="M0 130 C55 112 100 74 165 82 C230 90 270 120 330 112 C390 104 428 64 492 72 C556 80 598 116 660 110 C722 104 764 66 828 76 C892 86 934 118 996 112 C1058 106 1100 70 1164 80 C1228 90 1270 122 1332 114 L1440 108 L1440 300 L0 300 Z"/>' +
        '<rect x="0" y="100" width="1440" height="120" fill="url(#fm-mist)"/>' +
        '<path class="fm-layer fm-mid" fill="#8E8779" opacity=".5" d="M0 190 C62 172 108 134 178 144 C248 154 288 186 352 182 C416 178 454 138 522 146 C590 154 632 190 700 186 C768 182 808 144 876 154 C944 164 986 196 1054 192 C1122 188 1164 150 1232 160 C1300 170 1342 200 1408 194 L1440 190 L1440 300 L0 300 Z"/>' +
        '<path class="fm-layer fm-near" fill="#5A544A" opacity=".72" d="M0 238 C70 224 128 192 206 202 C284 212 326 244 402 240 C478 236 520 200 596 208 C672 216 714 248 790 244 C866 240 908 206 984 214 C1060 222 1102 252 1178 248 C1254 244 1296 216 1370 226 L1440 232 L1440 300 L0 300 Z"/>' +
        '<path class="fm-layer fm-front" fill="#23211D" opacity=".9" d="M0 276 C80 262 150 246 228 254 C306 262 366 282 444 278 C522 274 592 250 670 258 C748 266 808 286 886 282 C964 278 1034 256 1112 264 C1190 272 1260 288 1338 284 L1440 280 L1440 300 L0 300 Z"/>' +
      '</svg>';
    var blossom =
      '<div class="fb-branch" aria-hidden="true">' +
        '<svg viewBox="0 0 300 240" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">' +
          '<g fill="none" stroke="rgba(122,102,84,.62)" stroke-linecap="round">' +
            '<path stroke-width="2.6" d="M300 2 C262 18 232 38 205 62 C178 86 156 112 140 140 C128 160 116 182 106 206"/>' +
            '<path stroke-width="1.6" d="M232 38 C244 26 258 18 272 12"/>' +
            '<path stroke-width="1.5" d="M204 60 C218 56 232 58 246 68"/>' +
            '<path stroke-width="1.4" d="M168 96 C156 78 150 60 150 44"/>' +
            '<path stroke-width="1.3" d="M146 132 C126 124 108 120 88 122"/>' +
            '<path stroke-width="1.2" d="M118 170 C132 184 140 196 144 210"/>' +
          '</g>' +
          '<g fill="#E4B2A0" opacity=".85">' +
            '<circle cx="204" cy="52" r="2.8"/><circle cx="86" cy="128" r="2.6"/>' +
          '</g>' +
        '</svg>' +
        '<img class="fb-flower" alt="" loading="lazy" decoding="async" src="' + ROOT + 'img/petals/flower2.png" style="left:90.7%;top:4.2%;width:15.3%;transform:translate(-50%,-50%) rotate(20deg)">' +
        '<img class="fb-flower" alt="" loading="lazy" decoding="async" src="' + ROOT + 'img/petals/flower1.png" style="left:82%;top:29.2%;width:13.3%;transform:translate(-50%,-50%) rotate(-15deg)">' +
        '<img class="fb-flower" alt="" loading="lazy" decoding="async" src="' + ROOT + 'img/petals/flower3.png" style="left:50%;top:15.8%;width:14.7%;transform:translate(-50%,-50%) rotate(25deg)">' +
        '<img class="fb-flower" alt="" loading="lazy" decoding="async" src="' + ROOT + 'img/petals/flower1.png" style="left:28%;top:48.3%;width:16.7%;transform:translate(-50%,-50%) rotate(-30deg)">' +
        '<img class="fb-flower" alt="" loading="lazy" decoding="async" src="' + ROOT + 'img/petals/flower3.png" style="left:65.3%;top:26.7%;width:11.3%;transform:translate(-50%,-50%) rotate(55deg)">' +
        '<img class="fb-flower" alt="" loading="lazy" decoding="async" src="' + ROOT + 'img/petals/flower2.png" style="left:47.3%;top:83.3%;width:13.3%;transform:translate(-50%,-50%) rotate(10deg)">' +
        '<img class="fb-flower" alt="" loading="lazy" decoding="async" src="' + ROOT + 'img/petals/flower3.png" style="left:37.3%;top:57.5%;width:10%;transform:translate(-50%,-50%) rotate(-50deg)">' +
        '<img class="fb-flower" alt="" loading="lazy" decoding="async" src="' + ROOT + 'img/petals/flower1.png" style="left:55.3%;top:40%;width:9.3%;transform:translate(-50%,-50%) rotate(75deg)">' +
      '</div>';
    f.innerHTML = '<div class="footer-main"><a href="' + ROOT + 'index.html">首页</a></div>' +
      '<div class="footer-sub">© 古代中华行礼礼仪科普网站 ｜ 仅收录有史料出处的正统行礼</div>' +
      '<div class="footer-hint">按 <kbd>?</kbd> 查看快捷键</div>' +
      '<div class="footer-scene">' + scene + '</div>' +
      '<div class="footer-blossom">' + blossom + '</div>';
  }

  function bindLinkGuard() {
    document.addEventListener("click", function (e) {
      var a = e.target.closest("a");
      if (!a) return;
      var href = a.getAttribute("href");
      if (!href || href.indexOf("mailto:") === 0 || href.indexOf("#") === 0 || href.indexOf("http") === 0) return;
      var abs = href;
      if (abs.indexOf("../") === 0) abs = abs.substring(3);
      if (abs.indexOf("./") === 0) abs = abs.substring(2);
      abs = abs.split("#")[0].split("?")[0];
      if (abs && !KNOWN[abs]) {
        e.preventDefault();
        alert("页面不存在或链接失效：" + href + "\n即将返回上一页。");
        history.back();
      }
    });
  }

  // ---------- 详情页 ----------
  function renderAction(aid) {
    var a = actionById(aid);
    if (!a) { alert("内容不存在，即将返回。"); history.back(); return; }
    var scenes = scenesOf(aid);
    var first = scenes[0];
    document.title = a.name + "｜古代中华行礼礼仪科普网站";

    document.getElementById("d-breadcrumb").innerHTML =
      '<a href="' + ROOT + 'index.html">首页</a> › <a href="' + ROOT + 'scenes/' + first.id + '.html">' + first.name + '</a> › ' + a.name;
    document.getElementById("d-title").textContent = a.name;
    var cats = [];
    scenes.forEach(function (s) {
      var n = catById(s.cat).name;
      if (cats.indexOf(n) === -1) cats.push(n);
    });
    document.getElementById("d-cats").textContent = cats.join("、");
    document.getElementById("d-intro").innerHTML = withRuby(a.intro, a.pinyin);

    document.getElementById("d-tier").innerHTML =
      '<span class="tier tier-' + a.tier + '">' + D.tierText[a.tier] + '</span>';
    document.getElementById("d-tiernote").textContent = a.sourceNote;

    var quotes = a.sources.filter(function (s) { return s.quote; });
    var srcHtml = "";
    if (quotes.length) {
      var inner = quotes.map(function (s) {
        return '<div class="quote-frame"><blockquote class="quote">「' + withRuby(s.quote, a.pinyin) + '」</blockquote>' +
          '<p class="src">—— 《' + esc(s.book) + '·' + esc(s.chapter) + '》' +
          (s.verified ? '<span class="verify">常见引文，建议核对点校本</span>' : '<span class="verify">待核</span>') + '</p></div>';
      }).join("");
      srcHtml = '<details class="source-drawer"><summary>查看文献依据（' + quotes.length + ' 条）</summary>' + inner + '</details>';
    } else {
      srcHtml = '<p class="src">' + esc(a.sourceNote) + '</p>';
    }
    document.getElementById("d-sources").innerHTML = srcHtml;
    window._copyText = quotes.map(function (s) {
      return "《" + s.book + "·" + s.chapter + "》：「" + s.quote + "」";
    }).join("\n") || a.sourceNote;

    // 分步图解：竖向时间轴
    document.getElementById("d-steps").innerHTML = a.steps.map(function (t, i) {
      return '<li class="tl-item"><h4>第 ' + (i + 1) + ' 步</h4><p>' + withRuby(t, a.pinyin) + '</p></li>';
    }).join("");

    document.getElementById("d-scenes").innerHTML = scenes.map(function (s) {
      return '<a href="' + ROOT + 'scenes/' + s.id + '.html">' + s.name + '</a>';
    }).join("");

    document.getElementById("d-ancient").textContent = a.ancient;
    document.getElementById("d-modern").textContent = a.modern;
    buildAdjNav("action", aid);
  }

  // ---------- 上一条 / 下一条：纯 JS 注入，不改各内页 HTML ----------
  // 行礼按 data.js 顺序，场景也按 data.js 顺序；首尾条不循环，按钮禁用
  function buildAdjNav(kind, id) {
    if (document.querySelector(".adj-nav")) return;
    var list = kind === "action" ? D.actions : D.scenes;
    var i = -1;
    list.forEach(function (x, n) { if (x.id === id) i = n; });
    if (i < 0 || !list.length) return;
    function item(n, dir) {
      var x = list[n];
      if (!x) {
        return '<span class="adj-item adj-disabled" aria-disabled="true">' +
          (dir < 0 ? "‹ 上一条" : "下一条 ›") + '</span>';
      }
      var url = ROOT + (kind === "action" ? "actions/" : "scenes/") + x.id + ".html";
      var label = dir < 0 ? "‹ " + x.name : x.name + " ›";
      return '<a class="adj-item" href="' + url + '" data-adj="' + dir + '" aria-label="' +
        (dir < 0 ? "上一条：" : "下一条：") + esc(x.name) + '">' + label + '</a>';
    }
    var nav = document.createElement("nav");
    nav.className = "adj-nav";
    nav.setAttribute("aria-label", "相邻条目导航");
    nav.innerHTML = item(i - 1, -1) + '<span class="adj-hint">← → 键可切换</span>' + item(i + 1, 1);
    var main = document.querySelector("main");
    if (main) main.appendChild(nav);
    else document.body.appendChild(nav);

    // 同场景的其他行礼：行礼页专属，插在上下条之前
    if (kind === "action") buildSameScene(id);
  }

  // 含当前礼的场景里，除自身外的其他礼，取最多 4 条做小卡组
  function buildSameScene(aid) {
    if (document.querySelector(".same-scene")) return;
    var ids = [], seen = {};
    scenesOf(aid).forEach(function (s) {
      (s.actions || []).forEach(function (x) {
        if (x !== aid && !seen[x]) { seen[x] = 1; ids.push(x); }
      });
    });
    if (!ids.length) return;
    var cards = ids.slice(0, 4).map(function (id) {
      var a = actionById(id);
      if (!a) return "";
      return '<a class="same-card" href="' + ROOT + 'actions/' + id + '.html">' +
        '<span class="same-name">' + esc(a.name) + '</span>' +
        '<span class="tier tier-' + a.tier + '">' + esc(D.tierText[a.tier]) + '</span>' +
        '<span class="same-arrow">→</span></a>';
    }).join("");
    var box = document.createElement("section");
    box.className = "same-scene";
    box.setAttribute("aria-label", "同场景的其他行礼");
    box.innerHTML = '<h3 class="same-title">同场景的其他行礼</h3><div class="same-grid">' + cards + '</div>';
    var adj = document.querySelector(".adj-nav");
    if (adj && adj.parentNode) adj.parentNode.insertBefore(box, adj);
    else if (adj) adj.before(box);
  }

  // 页内轻提示：替代复制成功时的 alert，2 秒后自动淡出
  function showToast(msg) {
    var el = document.getElementById("guliToast");
    if (!el) {
      el = document.createElement("div");
      el.id = "guliToast";
      el.className = "guli-toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add("is-on");
    clearTimeout(el._timer);
    el._timer = setTimeout(function () { el.classList.remove("is-on"); }, 2000);
  }

  window.copySource = function () {
    var t = window._copyText || "";
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(t).then(function () { showToast("出处已复制"); },
        function () { alert("出处：\n" + t); });
    } else {
      alert("出处：\n" + t);
    }
  };

  // ---------- 场景页 ----------
  function renderScene(sid) {
    var s = sceneById(sid);
    if (!s) { alert("内容不存在，即将返回。"); history.back(); return; }
    var c = catById(s.cat);
    document.title = s.name + "｜古代中华行礼礼仪科普网站";

    var hero = document.getElementById("s-hero");
    if (hero) hero.className = "scene-hero hue-" + s.cat;
    document.getElementById("s-cat").textContent = c.name;

    document.getElementById("s-breadcrumb").innerHTML =
      '<a href="' + ROOT + 'index.html">首页</a> › <a href="' + ROOT + 'index.html#' + c.id + '">' + c.name + '</a> › ' + s.name;
    document.getElementById("s-title").textContent = s.name;
    document.getElementById("s-intro").textContent = s.intro;

    document.getElementById("s-list").innerHTML = s.actions.map(function (aid) {
      var a = actionById(aid);
      var canCycle = imgFiles(a.id).length > 1;
      return '<a class="scene-action media-card" href="' + ROOT + 'actions/' + a.id + '.html">' +
        '<div class="thumb" data-seal="' + esc(D.tierText[a.tier]) + '"><img src="' + ROOT + 'img/actions/' + a.id + '-main.jpg" alt="' + a.name + '示范图" loading="lazy" decoding="async" onerror="window.imgFallback && window.imgFallback(this)">' +
        (canCycle ? '<span class="cyc-next" role="button" tabindex="0" aria-label="切换下一张示范图" title="切换下一张">›</span>' : '') +
        '</div>' +
        '<div class="info"><h3>' + a.name + ' <span class="tier tier-' + a.tier + '">' + D.tierText[a.tier] + '</span></h3>' +
        '<p>' + esc(summary(a)) + '</p>' +
        '<span class="more">查看完整版 →</span></div></a>';
    }).join("");

    // 场景卡图片：有男女双示范的每 5s 轮换（与首页常用行礼卡一致）
    Array.prototype.forEach.call(document.querySelectorAll("#s-list img"), function (im) {
      var m = /actions\/([a-z]+)-main\.jpg/.exec(im.getAttribute("src") || "");
      if (m) startCycle(im, m[1], im.parentNode.querySelector(".cyc-next"));
    });

    // 相邻场景：同类别下的其他场景
    var adjHost = document.getElementById("s-adjacent");
    if (adjHost) {
      var adj = D.scenes.filter(function (x) { return x.cat === s.cat && x.id !== s.id; });
      adjHost.innerHTML = adj.map(function (x) {
        return '<a class="scene-action media-card" href="' + ROOT + 'scenes/' + x.id + '.html">' +
          '<div class="thumb"><img src="' + ROOT + 'img/scenes/' + x.id + '.jpg" alt="' + esc(x.name) + '场景人物图" loading="lazy" decoding="async" onerror="window.imgFallback && window.imgFallback(this)"></div>' +
          '<div class="info"><h3>' + x.name + '</h3><p>' + esc(sceneSummary(x)) + '</p>' +
          '<span class="more">进入场景 →</span></div></a>';
      }).join("");
      if (!adj.length) {
        var box = adjHost.closest(".section-head");
        if (box) box.style.display = "none";
        adjHost.style.display = "none";
      }
    }
    buildAdjNav("scene", sid);
  }

  // ---------- 详情页：示范图点击放大 / 下载 ----------
  function initDetailZoom() {
    if (!document.querySelector(".detail-figs img")) return;
    var overlay = document.createElement("div");
    overlay.className = "img-zoom";
    overlay.id = "imgZoom";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "示范图放大查看");
    overlay.innerHTML =
      '<div class="iz-inner">' +
      '<button type="button" class="iz-close" aria-label="关闭放大">×</button>' +
      '<img class="iz-img" alt="">' +
      '<p class="iz-cap"></p>' +
      '<p class="iz-count" aria-live="polite"></p>' +
      '<div class="iz-nav">' +
      '<button type="button" class="iz-prev" aria-label="上一张示范图">‹ 上一张</button>' +
      '<button type="button" class="iz-next" aria-label="下一张示范图">下一张 ›</button>' +
      '</div>' +
      '<a class="iz-download" href="#" download>下载图片 ↓</a>' +
      '</div>' +
      '<p class="iz-src"></p>';
    document.body.appendChild(overlay);
    var zSrc = overlay.querySelector(".iz-src");
    var zImg = overlay.querySelector(".iz-img");
    var zCap = overlay.querySelector(".iz-cap");
    var zCount = overlay.querySelector(".iz-count");
    var zNav = overlay.querySelector(".iz-nav");
    var zPrev = overlay.querySelector(".iz-prev");
    var zNext = overlay.querySelector(".iz-next");
    var zDl = overlay.querySelector(".iz-download");
    var zClose = overlay.querySelector(".iz-close");
    var lastFocus = null;
    var gallery = Array.prototype.slice.call(document.querySelectorAll(".detail-figs img"));
    var gi = 0;

    function close() {
      overlay.classList.remove("is-on");
      document.body.classList.remove("iz-open");
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }
    function showAt(i) {
      if (!gallery.length) return;
      gi = (i + gallery.length) % gallery.length;
      var img = gallery[gi];
      var src = img.currentSrc || img.src;
      if (!src) return;
      zImg.onerror = function () {
        zImg.style.display = "none";
        var old = overlay.querySelector(".iz-fallback");
        if (!old) {
          old = document.createElement("p");
          old.className = "iz-fallback";
          zImg.parentNode.insertBefore(old, zImg.nextSibling);
        }
        old.textContent = "此示范图暂缺 · " + (img.alt || "示范图");
      };
      zImg.onload = function () {
        zImg.style.display = "";
        var old = overlay.querySelector(".iz-fallback");
        if (old) old.parentNode.removeChild(old);
      };
      zImg.style.display = "";
      zImg.src = src;
      zImg.alt = img.alt || "示范图";
      var fig = img.closest ? img.closest("figure") : null;
      var cap = fig && fig.querySelector("figcaption");
      zCap.textContent = (img.alt || "示范图") + (cap ? " · " + cap.textContent.trim() : "");
      zDl.href = src;
      zDl.setAttribute("download", src.split("/").pop() || "示范图.jpg");
      var multi = gallery.length > 1;
      zCount.textContent = multi ? (gi + 1) + " / " + gallery.length : "";
      zNav.style.display = multi ? "" : "none";
      // 方案6：出处角标——同一详情页为同一行礼，出处固定，直接取首图的 id
      if (zSrc) {
        var first = gallery[0];
        var am = first && /actions\/([a-z]+)-/.exec(first.currentSrc || first.src || "");
        var act = am ? (typeof actionById === "function" ? actionById(am[1]) : null) : null;
        var src0 = act && act.sources && act.sources.filter(function (x) { return x.book; })[0];
        zSrc.textContent = src0
          ? "典出 《" + src0.book + "·" + src0.chapter + "》"
          : (act ? D.tierText[act.tier] + " · 详解见正文" : "");
      }
    }
    function open(img) {
      lastFocus = img;
      var at = gallery.indexOf(img);
      showAt(at < 0 ? 0 : at);
      overlay.classList.add("is-on");
      document.body.classList.add("iz-open");
      zClose.focus();
    }
    function step(d) { if (gallery.length > 1) showAt(gi + d); }

    zPrev.addEventListener("click", function () { step(-1); });
    zNext.addEventListener("click", function () { step(1); });

    document.addEventListener("click", function (e) {
      var img = e.target.closest ? e.target.closest(".detail-figs img") : null;
      if (img) { e.preventDefault(); open(img); return; }
      if (e.target === overlay || (e.target.closest && e.target.closest(".iz-close"))) { close(); return; }
      if (e.target.closest && e.target.closest(".iz-download")) close();
    });
    document.addEventListener("keydown", function (e) {
      if (!overlay.classList.contains("is-on")) return;
      if (e.key === "Escape") { close(); return; }
      if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); return; }
      if (e.key === "ArrowRight") { e.preventDefault(); step(1); return; }
      if (e.key === "Tab") {
        // 焦点锁在弹层内循环
        var f = [zClose, zPrev, zNext, zDl].filter(function (x) {
          return x && x.offsetParent !== null;
        });
        if (!f.length) return;
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  }

  // ---------- 首页：场景展开条 ----------
  function initSceneStrip() {
    var host = document.getElementById("homeSceneStrip");
    if (!host) return;
    host.innerHTML = D.scenes.map(function (s, i) {
      return '<a class="ss-card ss-' + s.cat + (i === 0 ? " is-on" : "") + '" href="' + ROOT + 'scenes/' + s.id + '.html">' +
        '<img class="ss-photo" src="' + ROOT + 'img/scenes/' + s.id + '.jpg" alt="' + s.name + '场景人物图" onerror="window.imgFallback && window.imgFallback(this)">' +
        '<span class="ss-tint"></span>' +
        '<span class="ss-ph">待补：' + s.name + ' 人物图，3:4</span>' +
        '<div class="ss-inner">' +
        '<div class="ss-vtitle">' + s.name + '</div>' +
        '<div class="ss-body"><h3>' + s.name + '</h3><p>' + esc(sceneSummary(s)) + '</p>' +
        '<span class="ss-more">查看场景 →</span></div>' +
        '</div></a>';
    }).join("");

    var cards = host.querySelectorAll(".ss-card");
    function activate(card) {
      cards.forEach(function (c) { c.classList.remove("is-on"); });
      card.classList.add("is-on");
    }
    cards.forEach(function (card) {
      var im = card.querySelector(".ss-photo");
      if (im) {
        if (im.complete && im.naturalWidth === 0) card.classList.add("no-photo");
        im.addEventListener("error", function () { card.classList.add("no-photo"); });
      }
      card.addEventListener("mouseenter", function () { activate(card); });
      card.addEventListener("focus", function () { activate(card); });
      // 触屏：第一次点按先展开并显示人物图，再点才进入场景
      card.addEventListener("pointerdown", function (e) {
        if (e.pointerType === "touch" && !card.classList.contains("is-on")) {
          card.setAttribute("data-tap-guard", "1");
          activate(card);
        }
      });
      card.addEventListener("click", function (e) {
        if (card.getAttribute("data-tap-guard") === "1") {
          e.preventDefault();
          card.removeAttribute("data-tap-guard");
          return;
        }
        if (!card.classList.contains("is-on")) {
          e.preventDefault();
          activate(card);
        }
      });
    });
  }

  // ---------- 首页：常用行礼卡 ----------
  function initHomeHot() {
    var host = document.getElementById("homeHot");
    if (!host) return;
    buildTodayPick(host);
    var hot = ["gongshou", "yili", "changyi", "baoquan", "subai"];
    host.innerHTML = hot.map(function (id, i) {
      var a = actionById(id);
      if (!a) return "";
      var canCycle = imgFiles(a.id).length > 1;
      return '<a class="media-card" href="' + ROOT + 'actions/' + a.id + '.html">' +
        '<div class="mc-figure" data-seal="' + esc(D.tierText[a.tier]) + '"><div class="mc-ph">待补：' + a.name + ' 示范图，4:3，1200×900</div>' +
        '<img src="' + ROOT + 'img/actions/' + a.id + '-main.jpg" alt="' + a.name + '示范图" loading="lazy" decoding="async" onload="this.parentNode.classList.add(\'has-img\')" onerror="window.imgFallback && window.imgFallback(this)">' +
        (canCycle ? '<span class="cyc-next" role="button" tabindex="0" aria-label="切换下一张示范图" title="切换下一张">›</span>' : '') +
        '</div>' +
        '<div class="mc-body"><h3 class="mc-title">' + a.name + '</h3>' +
        '<p class="mc-desc">' + esc(summary(a)) + '</p>' +
        '<div class="mc-foot"><span class="tier tier-' + a.tier + '">' + D.tierText[a.tier] + '</span>' +
        '<span class="more-link">查看详情<span class="fish"></span></span></div></div></a>';
    }).join("");
    Array.prototype.forEach.call(host.querySelectorAll("img"), function (im) {
      var m = /actions\/([a-z]+)-main\.jpg/.exec(im.getAttribute("src") || "");
      if (m) startCycle(im, m[1], im.parentNode.querySelector(".cyc-next"));
    });
  }

  // 首页：今日一礼（按日期取模，纯前端无后端）
  function buildTodayPick(host) {
    if (!D.actions.length) return;
    var now = new Date();
    var day = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
    var a = D.actions[day % D.actions.length];
    if (!a) return;
    var files = imgFiles(a.id);
    var src = ROOT + "img/actions/" + a.id + "-main.jpg";
    var bar = document.createElement("a");
    bar.className = "today-pick";
    bar.href = ROOT + "actions/" + a.id + ".html";
    bar.setAttribute("aria-label", "今日一礼：" + a.name);
    bar.innerHTML = '<span class="tp-tag">今日一礼</span>' +
      '<span class="tp-thumb"><img src="' + src + '" alt="' + esc(a.name) + '示范图" onerror="window.imgFallback && window.imgFallback(this)"></span>' +
      '<span class="tp-body"><strong>' + esc(a.name) + '</strong>' +
      '<span class="tp-desc">' + esc(summary(a)) + '</span></span>' +
      '<span class="tp-go">查看 <span class="fish"></span></span>';
    host.parentNode.insertBefore(bar, host);
  }

  // ---------- 首页：六边形速览 ----------
  function initHomeHex() {
    var host = document.getElementById("homeHex");
    if (!host) return;
    var pick = D.actions.slice(0, 8);
    host.innerHTML = pick.map(function (a) {
      return '<a class="hex-item" href="' + ROOT + 'actions/' + a.id + '.html">' +
        '<span class="hex"><span class="hex-char">' + a.name.charAt(0) + '</span></span>' +
        '<span class="hex-label">' + a.name + '</span></a>';
    }).join("");
  }

  // ---------- 首页：行礼图鉴（文字悬停切换图片） ----------
  function initAtlas() {
    var list = document.getElementById("atlasList");
    if (!list) return;
    var img = document.getElementById("atlasImg");
    var ph = document.getElementById("atlasPh");
    var cap = document.getElementById("atlasCap");

    list.innerHTML = D.actions.map(function (a, i) {
      return '<li data-id="' + a.id + '" tabindex="0"' + (i === 0 ? ' class="is-on"' : '') + '>' +
        a.name + '<span class="al-py">' + D.tierText[a.tier] + '</span></li>';
    }).join("");

    var cyc = null;
    function stopCycle() { if (cyc) { clearInterval(cyc); cyc = null; } }
    function showFile(a, file) {
      if (!img) return;
      img.classList.remove("is-on");
      img.onload = function () { img.classList.add("is-on"); if (ph) ph.style.display = "none"; };
      img.onerror = function () {
        img.classList.remove("is-on");
        if (ph) { ph.style.display = "flex"; ph.textContent = "待补：" + a.name + " 示范图，4:3，1200×900"; }
      };
      img.src = ROOT + "img/actions/" + file;
    }

    function show(a, li) {
      list.querySelectorAll("li").forEach(function (x) { x.classList.remove("is-on"); });
      li.classList.add("is-on");
      if (cap) cap.textContent = a.name + "：" + summary(a);
      stopCycle();
      var files = imgFiles(a.id);
      if (!img) return;
      if (files.length > 1) files.forEach(function (f) { var p = new Image(); p.src = ROOT + "img/actions/" + f; });
      var k = 0;
      showFile(a, files[0]);
      if (files.length > 1) {
        cyc = setInterval(function () { k = (k + 1) % files.length; showFile(a, files[k]); }, 5000);
      }
    }

    list.querySelectorAll("li").forEach(function (li) {
      var a = actionById(li.getAttribute("data-id"));
      li.addEventListener("mouseenter", function () { show(a, li); });
      li.addEventListener("focus", function () { show(a, li); });
      li.addEventListener("click", function () { location.href = ROOT + "actions/" + a.id + ".html"; });
      li.addEventListener("keydown", function (e) {
        if (e.key === "Enter") location.href = ROOT + "actions/" + a.id + ".html";
      });
    });

    var firstLi = list.querySelector("li");
    if (firstLi) show(actionById(firstLi.getAttribute("data-id")), firstLi);
  }

  // ---------- 首页：hero 轮播 ----------
  function initHeroCarousel() {
    var root = document.getElementById("heroCarousel");
    if (!root) return;
    var slides = Array.prototype.slice.call(root.querySelectorAll(".hc-slide"));
    var dotsWrap = root.querySelector(".hc-dots");
    var idx = 0;
    var timer = null;
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var subText = document.getElementById("hcSubText");
    var subLines = ["拱手 · 立于庭", "揖礼 · 尊贤士", "顿首 · 敬长者", "再拜 · 承古意"];
    // 方案A：中文页码（壹/贰/叁/肆），随当前图切换
    var pageNum = document.getElementById("hcPageNum");
    var pageTotal = document.getElementById("hcPageTotal");
    var cnNums = ["壹", "贰", "叁", "肆", "伍", "陆", "柒", "捌", "玖", "拾"];
    if (pageTotal) pageTotal.textContent = cnNums[slides.length - 1] || String(slides.length);

    // 首屏只加载第 1 张，其余用 data-src 占位，切到或空闲时再加载（减轻首屏网络压力）
    function loadSlide(s) {
      if (!s) return;
      var im = s.querySelector("img[data-src]");
      if (im) {
        im.addEventListener("load", function () { s.classList.remove("no-img"); });
        im.addEventListener("error", function () { s.classList.add("no-img"); });
        im.src = im.getAttribute("data-src");
        im.removeAttribute("data-src");
        s.classList.remove("no-img"); // 开始加载即撤占位牌，避免加载期间一直显示"待补"
      }
    }

    // 图片缺失时显示占位牌（只检测已设 src 的图；data-src 占位图尚未加载，不判定）
    slides.forEach(function (s) {
      var im = s.querySelector("img[src]");
      if (im) {
        if (im.complete && im.naturalWidth === 0) s.classList.add("no-img");
        im.addEventListener("error", function () { s.classList.add("no-img"); });
        im.addEventListener("load", function () { s.classList.remove("no-img"); });
      }
    });

    var swapMs = 1300; // 与样式中交叉晕染的过渡时长保持一致

    function go(n, instant) {
      var next = (n + slides.length) % slides.length;
      var prevIdx = idx;
      idx = next;
      loadSlide(slides[next]); // 切到哪张才请求哪张大图

      if (instant || reduced || !slides.length) {
        slides.forEach(function (s, i) {
          s.classList.remove("is-out", "is-enter");
          s.classList.toggle("is-on", i === idx);
        });
      } else {
        var outSlide = slides[prevIdx];
        var inSlide = slides[idx];
        if (outSlide && inSlide && outSlide !== inSlide) {
          // 旧图继续放大并微微左移后淡出；新图从 1.08 推近淡入。两层叠加，全程无空白帧
          outSlide.classList.remove("is-on", "is-enter");
          outSlide.classList.add("is-out");
          inSlide.classList.remove("is-out");
          inSlide.classList.add("is-enter");
          void inSlide.offsetWidth; // 强制回流，锁定起始帧，避免起始态被合并
          inSlide.classList.remove("is-enter");
          inSlide.classList.add("is-on");
          window.setTimeout(function () { outSlide.classList.remove("is-out"); }, swapMs + 80);
        }
      }
      if (dotsWrap) {
        dotsWrap.querySelectorAll(".hc-dot").forEach(function (d, i) {
          d.classList.toggle("is-on", i === idx);
        });
      }
      // 方案A：中文页码随当前图切换
      if (pageNum) {
        var cn = cnNums[idx] || String(idx + 1);
        if (pageNum.textContent !== cn) {
          pageNum.textContent = cn;
          if (!instant && !reduced) {
            pageNum.classList.remove("is-swap");
            void pageNum.offsetWidth;
            pageNum.classList.add("is-swap");
          }
        }
      }
      // 方案A：文字随当前图主体侧切换（主体在右→文字居左，主体在左→文字居右）
      var side = (slides[idx] && slides[idx].getAttribute("data-side")) || "right";
      root.setAttribute("data-side", side);
      // 方案2：副标题短句随当前图切换，淡入并上移 8px
      if (subText) {
        var line = subLines[idx] || subLines[0];
        if (subText.textContent !== line) {
          subText.textContent = line;
          if (!instant && !reduced) {
            subText.classList.remove("is-swap");
            void subText.offsetWidth;
            subText.classList.add("is-swap");
          }
        }
      }
    }
    function start() {
      if (reduced) return;
      stop();
      root.classList.remove("is-paused"); // 方案5：进度条与定时器同步恢复
      timer = setInterval(function () { go(idx + 1); }, 6000);
    }
    function stop() {
      if (timer) { clearInterval(timer); timer = null; }
      root.classList.add("is-paused"); // hover/focus 时进度条一并暂停
    }
    function bump(n) { go(idx + n); start(); }

    if (dotsWrap) {
      slides.forEach(function (_, i) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "hc-dot";
        b.setAttribute("aria-label", "第 " + (i + 1) + " 张");
        b.addEventListener("click", function () { go(i); start(); });
        dotsWrap.appendChild(b);
      });
    }
    var prev = root.querySelector(".hc-prev");
    var next = root.querySelector(".hc-next");
    if (prev) prev.addEventListener("click", function () { bump(-1); });
    if (next) next.addEventListener("click", function () { bump(1); });

    root.addEventListener("mouseenter", stop);
    root.addEventListener("mouseleave", start);
    root.addEventListener("focusin", stop);
    root.addEventListener("focusout", start);
    root.setAttribute("tabindex", "0");
    root.addEventListener("keydown", function (e) {
      if (e.target && e.target.tagName === "INPUT") return;
      if (e.key === "ArrowLeft") { bump(-1); }
      if (e.key === "ArrowRight") { bump(1); }
    });

    // 触屏左右滑动
    var sx = 0;
    root.addEventListener("touchstart", function (e) { sx = e.touches[0].clientX; }, { passive: true });
    root.addEventListener("touchend", function (e) {
      var dx = e.changedTouches[0].clientX - sx;
      if (Math.abs(dx) > 48) bump(dx > 0 ? -1 : 1);
    }, { passive: true });

    go(0, true);
    start();

    // 首屏渲染完成后，空闲时逐张预加载后续轮播图（不阻塞首屏）
    var idle = window.requestIdleCallback || function (fn) { return setTimeout(fn, 1200); };
    var preloadIdx = 1;
    function preloadNext() {
      if (preloadIdx < slides.length) {
        loadSlide(slides[preloadIdx++]);
        idle(preloadNext);
      }
    }
    idle(preloadNext);

    // hero 文字揭入：有开场 splash 时由 splash 淡出联动触发，否则（含 reduced）直接触发
    if (reduced || !document.getElementById("splash")) triggerHeroReveal();
  }

  // ---------- hero 文字揭入触发（供 initHeroCarousel / initSplash 调用） ----------
  function triggerHeroReveal() {
    var overlay = document.querySelector(".hc-overlay");
    if (overlay && !overlay.classList.contains("is-in")) overlay.classList.add("is-in");
  }

  // ---------- 开场 splash（仅首页 #splash 存在时执行） ----------
  function initSplash() {
    var el = document.getElementById("splash");
    if (!el) return;
    var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    var seen = sessionStorage.getItem("guli_splash_seen");

    // reduced 或本会话已展示过：瞬切跳过，仍需触发 hero 揭入
    if (reduced || seen) {
      el.classList.add("is-out");
      el.style.display = "none";
      triggerHeroReveal();
      return;
    }
    sessionStorage.setItem("guli_splash_seen", "1");

    // 兜底：3.6s 未正常退场则强制淡出，防止 JS 异常导致内容被永久遮挡
    var force = setTimeout(function () {
      if (!el.classList.contains("is-out")) {
        el.classList.add("is-out");
        triggerHeroReveal();
        setTimeout(function () { el.style.display = "none"; }, 950);
      }
    }, 3600);

    setTimeout(function () {
      clearTimeout(force);
      el.classList.add("is-out");
      triggerHeroReveal(); // 联动：splash 淡出的同时启动 hero 揭入
      setTimeout(function () { el.style.display = "none"; }, 950);
    }, 1900); // 入场与钤印动画完成后停留片刻
  }

  // ---------- 点击波纹（事件委托，reduced 下不启用） ----------
  function initRipple() {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var sel = ".hc-prev, .hc-next, .hc-dot, .it-tab, .atlas-list li, .chip, .chip-reset, .dual-col button";
    document.querySelectorAll(sel).forEach(function (el) { el.classList.add("js-ripple"); });
    document.addEventListener("pointerdown", function (e) {
      var host = e.target.closest(".js-ripple");
      if (!host) return;
      var r = host.getBoundingClientRect();
      var s = document.createElement("span");
      s.className = "ripple";
      var size = Math.max(r.width, r.height);
      s.style.width = s.style.height = size + "px";
      s.style.left = (e.clientX - r.left - size / 2) + "px";
      s.style.top = (e.clientY - r.top - size / 2) + "px";
      host.appendChild(s);
      setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 650);
    });
  }

  // ---------- 滚动滑入 ----------
  function initReveal() {
    var items = document.querySelectorAll(".reveal");
    if (!items.length) return;
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    items.forEach(function (el, i) {
      if (!el.style.getPropertyValue("--d")) el.style.setProperty("--d", (i % 4) * 80 + "ms");
    });
    if (reduced || !("IntersectionObserver" in window)) {
      items.forEach(function (el) { el.classList.add("in"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
      });
    }, { threshold: 0.12 });
    items.forEach(function (el) { io.observe(el); });
  }

  // ---------- 详情页：步骤时间轴逐节点点亮 ----------
  function initStepTimeline() {
    var items = Array.prototype.slice.call(document.querySelectorAll("#d-steps .tl-item"));
    if (!items.length) return;
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || !("IntersectionObserver" in window)) {
      items.forEach(function (el) { el.classList.add("is-lit"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add("is-lit");
          io.unobserve(en.target);
        }
      });
    }, { rootMargin: "0px 0px -12% 0px", threshold: 0.12 });
    items.forEach(function (el) { io.observe(el); });
  }

  // ---------- 导航：滚过首屏后收缩为磨砂细条（滞回阈值，避免临界抖动） ----------
  function initNavShrink() {
    var nav = document.querySelector(".site-nav");
    if (!nav) return;
    var hero = document.querySelector(".hero-carousel");
    function threshold() {
      return hero ? Math.max(140, Math.min(360, hero.offsetHeight * 0.45)) : 140;
    }
    var enter = threshold(), exit = enter - 60;
    var on = false, pending = false;
    function draw() {
      var y = window.pageYOffset || document.documentElement.scrollTop || 0;
      if (!on && y > enter) { on = true; nav.classList.add("is-compact"); }
      else if (on && y < exit) { on = false; nav.classList.remove("is-compact"); }
      pending = false;
    }
    function schedule() { if (!pending) { pending = true; window.requestAnimationFrame(draw); } }
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", function () {
      enter = threshold(); exit = enter - 60; schedule();
    });
  }

  // ---------- 顶部墨线滚动进度 + 章节名提示 ----------
  function initScrollProgress() {
    var bar = document.createElement("div");
    bar.className = "guli-progress";
    bar.setAttribute("aria-hidden", "true");
    bar.innerHTML = '<span class="guli-progress-fill"></span><span class="guli-progress-label"></span>';
    document.body.appendChild(bar);
    var fill = bar.querySelector(".guli-progress-fill");
    var label = bar.querySelector(".guli-progress-label");
    var pending = false;
    function draw() {
      var d = document.documentElement;
      var max = Math.max(0, d.scrollHeight - d.clientHeight);
      var y = window.pageYOffset || d.scrollTop || 0;
      var p = max ? Math.min(1, Math.max(0, y / max)) : 0;
      fill.style.transform = "scaleX(" + p + ")";
      pending = false;
    }
    function schedule() {
      if (!pending) { pending = true; window.requestAnimationFrame(draw); }
    }
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    draw();

    var titles = Array.prototype.slice.call(document.querySelectorAll(".sh-title"));
    if (!titles.length || !("IntersectionObserver" in window)) return;
    var tio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var txt = (en.target.textContent || "").replace(/\s+/g, "").trim();
        if (!txt) return;
        label.textContent = txt;
        label.classList.add("is-on");
        clearTimeout(label._t);
        label._t = setTimeout(function () { label.classList.remove("is-on"); }, 1600);
      });
    }, { rootMargin: "-12% 0px -72% 0px" });
    titles.forEach(function (t) { tio.observe(t); });
  }

  // ---------- 全局按键交互：/ 聚焦搜索、Esc 清空、← → 上下条 ----------
  function initShortcuts() {
    // 跳转到正文：给 main 补 id，并把 skip-link 放在最前面
    var main = document.querySelector("main");
    if (main && !main.id) main.id = "main";
    if (!document.querySelector(".skip-link")) {
      var skip = document.createElement("a");
      skip.className = "skip-link";
      skip.href = "#main";
      skip.textContent = "跳到主要内容";
      document.body.insertBefore(skip, document.body.firstChild);
    }

    var help = buildHelpPanel();

    function typing(el) {
      if (!el) return false;
      var t = el.tagName;
      return t === "INPUT" || t === "TEXTAREA" || t === "SELECT" || el.isContentEditable;
    }
    document.addEventListener("keydown", function (e) {
      var zoomOn = document.getElementById("imgZoom") &&
        document.getElementById("imgZoom").classList.contains("is-on");
      if (zoomOn) return; // 放大层有自己的键盘处理

      var ae = document.activeElement;
      if (typing(ae)) {
        if (e.key === "Escape") {
          if (ae.value) { ae.value = ""; ae.dispatchEvent(new Event("input", { bubbles: true })); }
          else ae.blur();
          e.preventDefault();
        }
        return;
      }
      if (e.key === "?" || (e.key === "/" && e.shiftKey)) {
        e.preventDefault();
        help.toggle();
        return;
      }
      if (help.isOpen() && e.key === "Escape") { help.close(); e.preventDefault(); return; }
      if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        var q = document.getElementById("nav-q");
        if (q) { e.preventDefault(); q.focus(); q.select(); }
        return;
      }
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        var hero = document.getElementById("heroCarousel");
        if (hero && hero.contains(ae)) return; // Hero 自己处理方向键
        var link = document.querySelector('.adj-nav .adj-item[data-adj="' +
          (e.key === "ArrowLeft" ? "-1" : "1") + '"]');
        if (link) { e.preventDefault(); location.href = link.href; }
      }
    });
  }

  // 快捷键帮助面板：按当前页面类型列出可用按键
  function buildHelpPanel() {
    var el = document.createElement("div");
    el.className = "help-panel";
    el.id = "helpPanel";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-label", "快捷键说明");
    el.setAttribute("aria-hidden", "true");

    var body = document.body;
    var isAtlas = !!document.getElementById("atlas-cube");
    var isAction = body.dataset.page === "action";
    var isScene = body.dataset.page === "scene";
    var isList = !!document.getElementById("gallery");

    var rows = [
      ["/", "聚焦搜索框"],
      ["?", "打开 / 关闭本帮助"],
      ["Esc", "关闭弹层或清空搜索"]
    ];
    if (isAtlas) {
      rows = rows.concat([
        ["← / →", "上一面 / 下一面"],
        ["Home / End", "首面 / 末面"],
        ["1 – 6", "直达对应面"]
      ]);
    } else if (isAction || isScene) {
      rows.push(["← / →", "上一条 / 下一条"]);
      if (isAction) rows.push(["放大图内 ← →", "切换男女示范图"]);
    } else if (isList) {
      rows.push(["输入关键词", "即时筛选行礼"]);
    } else {
      rows.push(["← / →", "首页轮播切换"]);
    }

    var html = '<div class="hp-inner"><div class="hp-head">' +
      '<h2>快捷键</h2><button type="button" class="hp-close" aria-label="关闭帮助">×</button></div>' +
      '<ul class="hp-list">';
    rows.forEach(function (r) {
      html += '<li><kbd>' + esc(r[0]) + '</kbd><span>' + esc(r[1]) + '</span></li>';
    });
    html += '</ul><p class="hp-foot">按 <kbd>?</kbd> 或 <kbd>Esc</kbd> 关闭</p></div>';
    el.innerHTML = html;
    document.body.appendChild(el);

    var opener = null;
    function open() {
      opener = document.activeElement;
      el.classList.add("is-on");
      el.setAttribute("aria-hidden", "false");
      var c = el.querySelector(".hp-close");
      if (c) c.focus();
    }
    function close() {
      el.classList.remove("is-on");
      el.setAttribute("aria-hidden", "true");
      if (opener && opener.focus) opener.focus();
    }
    function isOpen() { return el.classList.contains("is-on"); }
    el.addEventListener("click", function (e) {
      if (e.target === el || (e.target.closest && e.target.closest(".hp-close"))) close();
    });
    return { open: open, close: close, toggle: function () { isOpen() ? close() : open(); }, isOpen: isOpen };
  }

  // 回到顶部：滚动超过 1.5 屏淡入朱砂圆钮，点击平滑回顶
  function initBackTop() {
    if (document.querySelector(".back-top")) return;
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "back-top";
    btn.setAttribute("aria-label", "回到顶部");
    btn.title = "回到顶部";
    btn.textContent = "↑";
    document.body.appendChild(btn);
    var ticking = false;
    function update() {
      var y = window.pageYOffset || document.documentElement.scrollTop || 0;
      btn.classList.toggle("is-on", y > (window.innerHeight || 800) * 1.5);
      ticking = false;
    }
    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();
    btn.addEventListener("click", function () {
      if (reduce || !window.scrollTo) window.scrollTo(0, 0);
      else window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  // ---------- 方案6：首页章节滚动指示（右侧细线圆点） ----------
  function initChapterRail() {
    var ids = ["ch-scene", "ch-interactive", "ch-hot", "ch-hex", "ch-atlas"];
    var names = ["场景导览", "选礼与关系", "常用行礼", "礼仪速览", "六面图鉴"];
    var sections = ids.map(function (id) { return document.getElementById(id); });
    if (sections.some(function (s) { return !s; })) return; // 仅首页五章齐全时启用
    var hero = document.getElementById("heroCarousel");
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    var rail = document.createElement("nav");
    rail.className = "chapter-rail";
    rail.setAttribute("aria-label", "章节快速导航");
    var dots = [];
    sections.forEach(function (sec, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chapter-dot";
      b.setAttribute("aria-label", "转到" + names[i]);
      b.title = names[i];
      var line = document.createElement("span");
      line.className = "ch-line";
      var label = document.createElement("span");
      label.className = "ch-name";
      label.textContent = names[i];
      b.appendChild(line);
      b.appendChild(label);
      b.addEventListener("click", function () {
        var y = Math.max(0, sec.getBoundingClientRect().top + (window.pageYOffset || 0) - 88);
        if (reduce || !window.scrollTo) window.scrollTo(0, y);
        else window.scrollTo({ top: y, behavior: "smooth" });
      });
      rail.appendChild(b);
      dots.push(b);
    });
    document.body.appendChild(rail);

    var ticking = false;
    function update() {
      var y = window.pageYOffset || document.documentElement.scrollTop || 0;
      var heroH = hero ? hero.offsetHeight : (window.innerHeight || 800);
      rail.classList.toggle("is-on", y > heroH * 0.55);
      var mark = y + (window.innerHeight || 800) * 0.42;
      var cur = 0;
      for (var i = 0; i < sections.length; i++) {
        if (sections[i].getBoundingClientRect().top + y <= mark) cur = i;
      }
      dots.forEach(function (d, i) {
        d.classList.toggle("is-on", i === cur);
        if (i === cur) d.setAttribute("aria-current", "true");
        else d.removeAttribute("aria-current");
      });
      ticking = false;
    }
    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    update();
  }

  // ---------- 图片显影：加载完成后从模糊宣纸中浮现 ----------
  // 状态加在容器上，只标记一次；轮播后续换源不会重新触发模糊，避免切换闪动
  function initImageReveal() {
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    var groups = [
      [".mc-figure", "img"],
      [".scene-action .thumb", "img"],
      [".detail-figs figure", "img"]
    ];
    groups.forEach(function (g) {
      Array.prototype.forEach.call(document.querySelectorAll(g[0]), function (box) {
        var imgs = Array.prototype.slice.call(box.querySelectorAll(g[1]));
        if (!imgs.length) return;
        box.classList.add("img-reveal");
        var pending = imgs.length;
        var done = false;
        function finish() {
          if (done) return;
          pending--;
          if (pending <= 0) { done = true; box.classList.add("is-loaded"); }
        }
        imgs.forEach(function (im) {
          if (im.complete && im.naturalWidth) finish();
          else {
            im.addEventListener("load", finish, { once: true });
            im.addEventListener("error", finish, { once: true });
          }
        });
        // 兜底：图片出错或事件丢失时也要显影，不能一直糊着
        setTimeout(function () {
          if (!done) { done = true; box.classList.add("is-loaded"); }
        }, 3000);
      });
    });
  }

  // ---------- 页脚山景分层视差 ----------
  function initFooterParallax() {
    var foot = document.querySelector("footer");
    if (!foot) return;
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    var layers = [
      { el: foot.querySelector(".fm-far"), k: 7 },
      { el: foot.querySelector(".fm-mid"), k: 16 },
      { el: foot.querySelector(".fm-near"), k: 28 }
    ].filter(function (x) { return x.el; });
    if (!layers.length) return;
    var pending = false;
    function draw() {
      var r = foot.getBoundingClientRect();
      var vh = window.innerHeight || document.documentElement.clientHeight;
      var p = Math.max(0, Math.min(1, (vh - r.top) / (vh + r.height)));
      var shift = (p - 0.5) * 2;
      layers.forEach(function (x) {
        x.el.style.transform = "translateY(" + (shift * x.k).toFixed(1) + "px)";
      });
      pending = false;
    }
    function schedule() { if (!pending) { pending = true; window.requestAnimationFrame(draw); } }
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    draw();
    // 花瓣用 translate 属性浮动，与内联 transform 的居中/旋转叠加，不互相覆盖
    Array.prototype.forEach.call(foot.querySelectorAll(".fb-flower"), function (im, i) {
      im.style.animationDuration = (3.4 + (i % 5) * 0.6).toFixed(1) + "s";
      im.style.animationDelay = (-(i * 0.73)).toFixed(2) + "s";
    });
  }

  // ---------- 详情页目录高亮 ----------
  function initToc() {
    var toc = document.querySelector(".toc");
    if (!toc) return;
    var links = Array.prototype.slice.call(toc.querySelectorAll("a"));
    links.forEach(function (a) {
      a.addEventListener("click", function (e) {
        var id = a.getAttribute("href").slice(1);
        var t = document.getElementById(id);
        if (!t) return;
        e.preventDefault();
        if (t.scrollIntoView) t.scrollIntoView({ behavior: "smooth", block: "start" });
        if (history.replaceState) history.replaceState(null, "", "#" + id);
      });
    });
    if (!("IntersectionObserver" in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        links.forEach(function (l) {
          l.classList.toggle("is-on", l.getAttribute("href") === "#" + en.target.id);
        });
      });
    }, { rootMargin: "-20% 0px -70% 0px" });
    links.forEach(function (l) {
      var t = document.getElementById(l.getAttribute("href").slice(1));
      if (t) io.observe(t);
    });
  }

  // ---------- “更多”点击旋转 ----------
  function initMoreSpin() {
    document.querySelectorAll(".more-link").forEach(function (a) {
      a.addEventListener("pointerdown", function () {
        a.classList.add("spin");
        setTimeout(function () { a.classList.remove("spin"); }, 600);
      });
    });
  }

  // ---------- 全站飘花背景 ----------
  function initPetals() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (document.getElementById("flowers")) return;
    var wrap = document.createElement("div");
    wrap.id = "flowers";
    wrap.setAttribute("aria-hidden", "true");
    var imgs = ["flower1.png", "flower2.png", "flower3.png"];
    var count = window.matchMedia("(max-width: 768px)").matches ? 5 : 9;
    for (var i = 0; i < count; i++) {
      var im = document.createElement("img");
      im.className = "petal";
      im.src = ROOT + "img/petals/" + imgs[i % imgs.length];
      im.alt = "";
      im.style.setProperty("--s", (22 + Math.random() * 30).toFixed(0) + "px");
      im.style.setProperty("--x", (Math.random() * 100).toFixed(1) + "%");
      im.style.setProperty("--dur", (14 + Math.random() * 12).toFixed(1) + "s");
      im.style.setProperty("--delay", (-Math.random() * 22).toFixed(1) + "s");
      im.style.setProperty("--drift", (Math.random() * 160 - 80).toFixed(0) + "px");
      im.style.setProperty("--rot", (Math.random() * 360 - 180).toFixed(0) + "deg");
      wrap.appendChild(im);
    }
    document.body.insertBefore(wrap, document.body.firstChild);
  }

  // ---------- 第 9 轮：互动区块（选礼助手 + 关系图）----------
  // 两个标签页合在首页一个 section 内；不判分、不存储、无后端，全部内容读 SITE_DATA。
  function initInteractive() {
    var section = document.getElementById("homeInteractive");
    if (!section) return;
    initTabs(section);
    initPicker(section);
    initRelationMap(section);
  }

  function initTabs(section) {
    var tabs = section.querySelectorAll(".it-tab");
    var panels = section.querySelectorAll(".it-panel");
    tabs.forEach(function (tab, idx) {
      tab.addEventListener("click", function () {
        tabs.forEach(function (t, i) {
          var on = (i === idx);
          t.classList.toggle("is-on", on);
          t.setAttribute("aria-selected", on ? "true" : "false");
          t.setAttribute("tabindex", on ? "0" : "-1");
          if (panels[i]) {
            panels[i].classList.toggle("is-on", on);
            panels[i].hidden = !on;
          }
        });
      });
      tab.addEventListener("keydown", function (e) {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          var n = e.key === "ArrowRight"
            ? (idx + 1) % tabs.length
            : (idx - 1 + tabs.length) % tabs.length;
          tabs[n].focus();
          tabs[n].click();
        }
      });
    });
  }

  function initPicker(section) {
    var host = section.querySelector("#it-pick");
    if (!host) return;

    var RELATIONS = [
      { key: "peer", label: "平辈" },
      { key: "elder", label: "长辈或上级" },
      { key: "teacher", label: "师长" },
      { key: "couple", label: "夫妻" },
      { key: "ancestor", label: "祭祖对象" }
    ];
    var OCCASIONS = [
      { key: "daily", label: "日常相见" },
      { key: "life", label: "人生仪式" },
      { key: "festival", label: "岁时节庆" },
      { key: "rite", label: "祭祀" }
    ];
    // 映射矩阵：[关系][场合] → 场景 id（值均为 data.js 已收录场景，至少 3 条行礼）
    var MATRIX = {
      peer:     { daily: "peers",    life: "coming",   festival: "newyear", rite: "ancestor" },
      elder:    { daily: "elders",   life: "wedding",  festival: "newyear", rite: "ancestor" },
      teacher:  { daily: "elders",   life: "master",   festival: "newyear", rite: "ancestor" },
      couple:   { daily: "peers",    life: "wedding",  festival: "newyear", rite: "ancestor" },
      ancestor: { daily: "ancestor", life: "ancestor", festival: "ancestor", rite: "ancestor" }
    };

    var state = { relation: null, occasion: null, drawn: false };
    var CN = { peer: "平辈", elder: "长辈", teacher: "师长", couple: "夫妻", ancestor: "祭祖" };

    function optBtn(grp, item) {
      return '<button type="button" class="pk-opt" data-grp="' + grp + '" data-key="' + item.key + '" aria-pressed="false">' + esc(item.label) + '</button>';
    }

    host.innerHTML =
      '<div class="picker qpicker">' +
        '<div class="qk-steps">' +
          '<div class="pk-step"><div class="pk-label">第 1 签 · 对方是谁？</div>' +
            '<div class="pk-options">' + RELATIONS.map(function (r) { return optBtn("relation", r); }).join("") + '</div></div>' +
          '<div class="pk-step"><div class="pk-label">第 2 签 · 什么场合？</div>' +
            '<div class="pk-options">' + OCCASIONS.map(function (o) { return optBtn("occasion", o); }).join("") + '</div></div>' +
        '</div>' +
        '<button type="button" class="qk-draw" id="qkDraw" disabled>执签 · 求一礼</button>' +
        '<div class="pk-result qk-result" id="pkResult" aria-live="polite"></div>' +
      '</div>';

    var result = host.querySelector("#pkResult");
    var drawBtn = host.querySelector("#qkDraw");

    function reset() {
      state.relation = null;
      state.occasion = null;
      state.drawn = false;
      render();
    }

    function sceneForCurrent() {
      var row = MATRIX[state.relation];
      var sceneId = row ? row[state.occasion] : null;
      var scene = sceneId ? sceneById(sceneId) : null;
      return scene || sceneById("peers"); // 兜底，保证不白屏
    }

    // 未抽状态：签筒舞台（3 根签收在筒口内、阴刻区留白不写字）
    function idleStageHTML() {
      var h = '<div class="qk-idle-stage">';
      h += '<div class="qk-idle-tube">';
      // 3 根签：根部在筒内深处聚成一点，从筒口呈放射状长出
      var fans = [
        { rot: -5, h: 288 },
        { rot: 0, h: 310 },
        { rot: 5, h: 288 }
      ];
      fans.forEach(function (f) {
        h += '<img class="qk-idle-stick" src="' + ROOT + 'img/qian.webp" alt="" ' +
          'style="--rot:' + f.rot + 'deg;--h:' + f.h + 'px">';
      });
      h += '<img class="qk-idle-barrel" src="' + ROOT + 'img/tube.webp" alt="">';
      h += '</div>';
      h += '<div class="qk-idle-hint">签筒已备 · 请先选定对方身份与场合</div>';
      h += '</div>';
      return h;
    }

    function render() {
      host.querySelectorAll(".pk-opt").forEach(function (b) {
        var on = state[b.dataset.grp] === b.dataset.key;
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
      var ready = !!(state.relation && state.occasion);
      drawBtn.disabled = !ready || state.drawn;
      if (!ready) {
        result.classList.remove("is-drawn");
        result.innerHTML = idleStageHTML();
        return;
      }
      if (!state.drawn) {
        result.classList.remove("is-drawn");
        result.innerHTML = idleStageHTML().replace(
          '签筒已备 · 请先选定对方身份与场合',
          '签已备好 · 点击上方「执签 · 求一礼」抽签');
        return;
      }

      var scene = sceneForCurrent();
      var acts = scene.actions.map(function (id) { return actionById(id); }).filter(Boolean);
      var first = acts[0] || { id: "gongshou", name: "拱手" };
      var hasHand = scene.actions.indexOf("gongshou") !== -1 || scene.actions.indexOf("yili") !== -1;

      var html = '<div class="qk-stage">';
      // 竹签舞台：竹筒 + 抽出的竹签（竖排首选礼名）
      html += '<div class="qk-display">' +
          '<div class="qk-tube" aria-hidden="true"><img src="' + ROOT + 'img/tube.webp" alt=""></div>' +
          '<div class="qk-stick" title="' + esc(first.name) + '">' +
            '<img src="' + ROOT + 'img/qian.webp" alt="">' +
            '<span class="qk-stick-word" style="writing-mode:horizontal-tb!important;text-orientation:mixed!important;left:50%!important;top:30%!important;transform:translateX(-50%)!important;display:inline-flex!important;align-items:center;justify-content:center;font-family:STKaiti,KaiTi,serif!important;font-size:20px!important;line-height:1!important;letter-spacing:0!important;color:#8c2f26!important;padding:4px 3px!important;border:2px solid #8c2f26!important;border-radius:3px!important;background:rgba(140,47,38,.07)!important;white-space:nowrap!important">' + esc(Array.from(first.name)[0] || first.name) + '</span>' +
          '</div>' +
          '<div class="qk-sign">' + esc(CN[state.relation] || "") + ' · ' +
            esc((OCCASIONS.filter(function(o){return o.key===state.occasion;})[0]||{}).label || "") + '</div>' +
        '</div>';
      // 结果详情
      html += '<div class="qk-outcome">' +
          '<div class="qk-seal" aria-hidden="true">荐</div>' +
          '<h3 class="pk-scene-name">推荐场景：' + esc(scene.name) + '</h3>' +
          '<p class="pk-scene-intro">' + esc(sceneSummary(scene)) + '</p>' +
          '<ul class="pk-list">';
      acts.forEach(function (a, i) {
        html += '<li class="pk-item' + (i === 0 ? " is-first" : "") + '">';
        if (i === 0) html += '<span class="pk-pick-tag">首选</span>';
        html += '<a class="pk-name" href="' + ROOT + 'actions/' + a.id + '.html">' + esc(a.name) + '</a>';
        html += '<span class="tier tier-' + a.tier + '">' + esc(D.tierText[a.tier]) + '</span>';
        html += '<p class="pk-item-desc">' + esc(summary(a)) + '</p>';
        html += '</li>';
      });
      html += '</ul>';
      if (hasHand) {
        html += '<p class="pk-hand">手位提示：左右手细节见<a href="' + ROOT + 'actions/gongshou.html">「拱手」页</a>。</p>';
      }
      html += '<div class="pk-foot">' +
          '<a class="pk-enter" href="' + ROOT + 'scenes/' + scene.id + '.html">进入该场景 →</a>' +
          '<button type="button" class="pk-reset" id="pkReset">重求一签</button>' +
        '</div>' +
        '<p class="pk-disclaimer">推荐依据为本站已收录的 7 个场景，仅作查阅指引，不作礼制断代结论。</p>' +
        '</div></div>';
      result.innerHTML = html;
      result.classList.add("is-drawn");

      var rst = result.querySelector("#pkReset");
      if (rst) rst.addEventListener("click", reset);
    }

    host.addEventListener("click", function (e) {
      var btn = e.target.closest ? e.target.closest(".pk-opt") : null;
      if (btn) {
        state[btn.dataset.grp] = btn.dataset.key;
        state.drawn = false;
        render();
        return;
      }
      if (e.target.closest && e.target.closest("#qkDraw")) {
        if (drawBtn.disabled) return;
        // 摇签：先给舞台加晃动+动态模糊，动画结束后再揭晓结果
        var stage = result.querySelector(".qk-idle-stage");
        drawBtn.disabled = true;
        if (stage) {
          stage.classList.add("is-shaking");
          setTimeout(function () {
            state.drawn = true;
            render();
          }, 720);
        } else {
          state.drawn = true;
          render();
        }
        // 切到结果区（移动端竹签在下方，滚动过去）
        var st = result.querySelector(".qk-stage");
        if (st && section.scrollWidth <= window.innerWidth) {
          try { st.scrollIntoView({ behavior: "smooth", block: "nearest" }); } catch (e2) {}
        }
      }
    });

    render();
  }

  function initRelationMap(section) {
    var host = section.querySelector("#it-map");
    if (!host) return;

    var VB_W = 880, VB_H = 920, PAD = 16, NODE_H = 44;
    var SCENE_X = 24, SCENE_W = 170, ACT_X = 686, ACT_W = 170;
    var sceneN = D.scenes.length, actN = D.actions.length;
    // 间距自适应：保证两列都落在画布内、顶底对齐（节点 ≥2 时）
    var sceneGap = sceneN > 1 ? (VB_H - PAD * 2 - sceneN * NODE_H) / (sceneN - 1) : 0;
    var actGap = actN > 1 ? (VB_H - PAD * 2 - actN * NODE_H) / (actN - 1) : 0;
    var actIndex = {};
    D.actions.forEach(function (a, j) { actIndex[a.id] = j; });

    function sceneY(i) { return PAD + i * (NODE_H + sceneGap); }
    function actY(j) { return PAD + j * (NODE_H + actGap); }
    function sceneCY(i) { return sceneY(i) + NODE_H / 2; }
    function actCY(j) { return actY(j) + NODE_H / 2; }

    // 连线先画，垫在节点下方
    var paths = "";
    D.scenes.forEach(function (s, i) {
      var y1 = sceneCY(i);
      s.actions.forEach(function (aid) {
        var j = actIndex[aid];
        if (j == null) return;
        var y2 = actCY(j);
        paths += '<path class="rm-link" data-scene="' + s.id + '" data-action="' + aid + '" d="M ' + (SCENE_X + SCENE_W) + ' ' + y1 + ' C 380 ' + y1 + ', 500 ' + y2 + ', ' + ACT_X + ' ' + y2 + '"/>';
      });
    });

    var sceneNodes = "";
    D.scenes.forEach(function (s, i) {
      var names = s.actions.map(function (id) { var a = actionById(id); return a ? a.name : ""; }).filter(Boolean).join("、");
      sceneNodes += '<g class="rm-node rm-scene" data-id="' + s.id + '" data-kind="scene" tabindex="0" role="link" aria-label="' + esc(s.name) + '，包含 ' + esc(names) + '">' +
        '<rect class="sc-' + s.cat + '" x="' + SCENE_X + '" y="' + sceneY(i) + '" width="' + SCENE_W + '" height="' + NODE_H + '" rx="4"/>' +
        '<text x="' + (SCENE_X + SCENE_W / 2) + '" y="' + (sceneY(i) + 28) + '" text-anchor="middle" font-size="17">' + esc(s.name) + '</text></g>';
    });

    var actNodes = "";
    D.actions.forEach(function (a, j) {
      var sceneNames = scenesOf(a.id).map(function (s) { return s.name; }).join("、");
      actNodes += '<g class="rm-node rm-action" data-id="' + a.id + '" data-kind="action" tabindex="0" role="link" aria-label="' + esc(a.name) + '，见于 ' + esc(sceneNames) + '">' +
        '<rect x="' + ACT_X + '" y="' + actY(j) + '" width="' + ACT_W + '" height="' + NODE_H + '" rx="4"/>' +
        '<text x="' + (ACT_X + ACT_W / 2) + '" y="' + (actY(j) + 27) + '" text-anchor="middle" font-size="16">' + esc(a.name) + '</text></g>';
    });

    // 移动端降级：按场景分组的胶囊列表
    var list = '<div class="rm-list">';
    D.scenes.forEach(function (s) {
      list += '<div class="rm-list-group"><h4 class="rm-list-title rml-' + s.cat + '">' + esc(s.name) + '</h4><div class="rm-list-chips">';
      s.actions.forEach(function (aid) {
        var a = actionById(aid);
        if (a) list += '<a href="' + ROOT + 'actions/' + aid + '.html">' + esc(a.name) + '</a>';
      });
      list += '</div></div>';
    });
    list += '</div>';

    host.innerHTML = '<div class="relmap" id="relMap">' +
      '<svg class="relmap-svg" viewBox="0 0 ' + VB_W + ' ' + VB_H + '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="场景与行礼关系图：左侧 7 个场景，右侧 11 条行礼，连线表示该场景所行的礼。">' +
      paths + sceneNodes + actNodes + '</svg>' + list + '</div>';

    var map = host.querySelector("#relMap");
    var nodes = map.querySelectorAll(".rm-node");
    var links = map.querySelectorAll(".rm-link");

    function clearHi() {
      map.classList.remove("is-active");
      nodes.forEach(function (n) { n.classList.remove("is-linked"); });
      links.forEach(function (l) { l.classList.remove("is-linked"); });
    }
    function hi(node) {
      var kind = node.dataset.kind, id = node.dataset.id;
      clearHi();
      map.classList.add("is-active");
      node.classList.add("is-linked");
      if (kind === "scene") {
        links.forEach(function (l) { if (l.dataset.scene === id) l.classList.add("is-linked"); });
        var sc = sceneById(id);
        if (sc) sc.actions.forEach(function (aid) {
          var n = map.querySelector('.rm-action[data-id="' + aid + '"]');
          if (n) n.classList.add("is-linked");
        });
      } else {
        links.forEach(function (l) { if (l.dataset.action === id) l.classList.add("is-linked"); });
        scenesOf(id).forEach(function (s) {
          var n = map.querySelector('.rm-scene[data-id="' + s.id + '"]');
          if (n) n.classList.add("is-linked");
        });
      }
    }
    function go(node) {
      var kind = node.dataset.kind, id = node.dataset.id;
      location.href = ROOT + (kind === "scene" ? "scenes/" : "actions/") + id + ".html";
    }

    nodes.forEach(function (node) {
      node.addEventListener("mouseenter", function () { hi(node); });
      node.addEventListener("mouseleave", clearHi);
      node.addEventListener("focus", function () { hi(node); });
      node.addEventListener("blur", clearHi);
      // 触屏两段：第一次 tap 先高亮，第二次才跳转（与场景卡一致）
      node.addEventListener("pointerdown", function (e) {
        if (e.pointerType === "touch" && !node.classList.contains("is-linked")) {
          node.setAttribute("data-tap-guard", "1");
          hi(node);
        }
      });
      node.addEventListener("click", function () {
        if (node.getAttribute("data-tap-guard") === "1") {
          node.removeAttribute("data-tap-guard");
          return;
        }
        go(node);
      });
      node.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          go(node);
        }
      });
    });
  }

  window.D = D;
  window.ROOT = ROOT;

  document.addEventListener("DOMContentLoaded", function () {
    buildNav();
    buildFooter();
    initSearchSuggest();
    bindLinkGuard();
    initPetals();
    initSplash(); // 开场 splash，仅首页有 #splash 时生效

    var b = document.body;
    if (b.dataset.page === "action") renderAction(b.dataset.id);
    if (b.dataset.page === "scene") renderScene(b.dataset.id);
    initDetailZoom();
    initStepTimeline();

    // 首页组件（仅当对应节点存在时执行）
    initHeroCarousel();
    initSceneStrip();
    initHomeHot();
    initHomeHex();
    initAtlas();
    initInteractive();

    initMoreSpin();
    initToc();

    if (typeof window.pageInit === "function") window.pageInit();

    // 波纹打标需在动态内容（.hc-dot / .atlas-list li / .dual-col button / 一览页切换按钮）生成后
    initRipple();

    // 动态内容生成后再挂滚动滑入，避免漏掉 JS 渲染的卡片
    initReveal();
    initImageReveal();
    initFooterParallax();

    // 顶部墨线进度（所有页面通用，动态条不依赖 HTML 结构）
    initNavShrink();
    initScrollProgress();
    initShortcuts();
    initBackTop();
    initChapterRail();
  });
})();
