// 公共脚本：导航渲染、数据读取、搜索、失效链接检测、详情页与场景页渲染
(function () {
  var D = window.SITE_DATA;
  if (!D) { console.error("SITE_DATA 未加载"); return; }

  var KNOWN = { "index.html": 1, "index-actions.html": 1 };
  D.scenes.forEach(function (s) { KNOWN["scenes/" + s.id + ".html"] = 1; });
  D.actions.forEach(function (a) { KNOWN["actions/" + a.id + ".html"] = 1; });

  function rootPrefix() {
    var p = location.pathname;
    if (p.indexOf("/scenes/") !== -1 || p.indexOf("/actions/") !== -1) return "../";
    return "";
  }
  var ROOT = rootPrefix();

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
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
    html += '<li><a href="' + ROOT + 'index-actions.html">全部行礼一览</a></li></ul>';
    html += '<form class="nav-search" onsubmit="return goSearch(event)">';
    html += '<input type="text" id="nav-q" placeholder="搜索行礼（如：拱手）">';
    html += '<button type="submit">搜索</button></form>';
    nav.innerHTML = html;
  }

  window.goSearch = function (e) {
    e.preventDefault();
    var q = document.getElementById("nav-q").value.trim();
    location.href = ROOT + "index-actions.html?q=" + encodeURIComponent(q);
    return false;
  };

  function buildFooter() {
    var f = document.querySelector("footer");
    if (!f) return;
    f.innerHTML = '© 古代中华行礼礼仪科普网站 ｜ 仅收录有史料出处的正统行礼 ｜ <a href="' + ROOT + 'index.html">首页</a>';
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

    var srcHtml = "";
    if (a.sources.length && a.sources.some(function (s) { return s.quote; })) {
      a.sources.forEach(function (s) {
        if (!s.quote) return;
        srcHtml += '<blockquote class="quote">「' + withRuby(s.quote, a.pinyin) + '」</blockquote>' +
          '<p class="src">—— 《' + esc(s.book) + '·' + esc(s.chapter) + '》' +
          (s.verified ? '<span class="verify">常见引文，建议核对点校本</span>' : '<span class="verify">待核</span>') + '</p>';
      });
    } else {
      srcHtml = '<p class="src">' + esc(a.sourceNote) + '</p>';
    }
    document.getElementById("d-sources").innerHTML = srcHtml;
    window._copyText = a.sources.filter(function (s) { return s.quote; }).map(function (s) {
      return "《" + s.book + "·" + s.chapter + "》：「" + s.quote + "」";
    }).join("\n") || a.sourceNote;

    document.getElementById("d-steps").innerHTML = a.steps.map(function (t, i) {
      return '<div class="step"><h4>第 ' + (i + 1) + ' 步</h4><p>' + withRuby(t, a.pinyin) + '</p></div>';
    }).join("");

    document.getElementById("d-scenes").innerHTML = scenes.map(function (s) {
      return '<a href="' + ROOT + 'scenes/' + s.id + '.html">' + s.name + '</a>';
    }).join("");

    document.getElementById("d-ancient").textContent = a.ancient;
    document.getElementById("d-modern").textContent = a.modern;
  }

  window.copySource = function () {
    var t = window._copyText || "";
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(t).then(function () { alert("出处已复制"); },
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
    document.getElementById("s-breadcrumb").innerHTML =
      '<a href="' + ROOT + 'index.html">首页</a> › <a href="' + ROOT + 'index.html#' + c.id + '">' + c.name + '</a> › ' + s.name;
    document.getElementById("s-title").textContent = s.name;
    document.getElementById("s-intro").textContent = s.intro;
    document.getElementById("s-list").innerHTML = s.actions.map(function (aid) {
      var a = actionById(aid);
      return '<div class="scene-action"><div class="thumb">示范图 4:3</div><div class="info">' +
        '<h3>' + a.name + ' <span class="tier tier-' + a.tier + '">' + D.tierText[a.tier] + '</span></h3>' +
        '<p>' + esc(summary(a)) + '</p>' +
        '<a class="more" href="' + ROOT + 'actions/' + a.id + '.html">查看完整版 →</a></div></div>';
    }).join("");
  }

  window.D = D;
  window.ROOT = ROOT;

  document.addEventListener("DOMContentLoaded", function () {
    buildNav();
    buildFooter();
    bindLinkGuard();
    var b = document.body;
    if (b.dataset.page === "action") renderAction(b.dataset.id);
    if (b.dataset.page === "scene") renderScene(b.dataset.id);
    if (typeof window.pageInit === "function") window.pageInit();
  });
})();
