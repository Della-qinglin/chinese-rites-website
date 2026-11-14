// 公共脚本：导航渲染、数据读取、搜索、失效链接检测
(function () {
  var D = window.SITE_DATA;
  if (!D) { console.error("SITE_DATA 未加载"); return; }

  // 已知页面（相对站点根）
  var KNOWN = {
    "index.html": 1, "index-actions.html": 1
  };
  D.scenes.forEach(function (s) { KNOWN["scenes/" + s.id + ".html"] = 1; });
  D.actions.forEach(function (a) { KNOWN["actions/" + a.id + ".html"] = 1; });

  function rootPrefix() {
    var p = location.pathname;
    if (p.indexOf("/scenes/") !== -1 || p.indexOf("/actions/") !== -1) return "../";
    return "";
  }
  var ROOT = rootPrefix();

  function buildNav() {
    var nav = document.querySelector(".site-nav");
    if (!nav) return;
    var html = '<span class="logo"><a href="' + ROOT + 'index.html">古礼</a></span>';
    html += '<ul>';
    D.categories.forEach(function (c) {
      var scenes = D.scenes.filter(function (s) { return s.cat === c.id; });
      html += '<li><a href="' + ROOT + 'index.html#' + c.id + '">' + c.name + '</a>';
      html += '<ul class="dropdown">';
      scenes.forEach(function (s) {
        html += '<li><a href="' + ROOT + 'scenes/' + s.id + '.html">' + s.name + '</a></li>';
      });
      html += '</ul></li>';
    });
    html += '<li><a href="' + ROOT + 'index-actions.html">全部行礼一览</a></li>';
    html += '</ul>';
    html += '<form class="nav-search" onsubmit="return goSearch(event)">';
    html += '<input type="text" id="nav-q" placeholder="搜索行礼（如：拱手）">';
    html += '<button type="submit">搜索</button>';
    html += '</form>';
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

  // 失效链接检测：点击链接时检查目标是否在已知页面清单
  function bindLinkGuard() {
    document.addEventListener("click", function (e) {
      var a = e.target.closest("a");
      if (!a) return;
      var href = a.getAttribute("href");
      if (!href || href.indexOf("mailto:") === 0 || href.indexOf("#") === 0 || href.indexOf("http") === 0) return;
      // 解析相对路径到站点根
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

  window.D = D;
  window.ROOT = ROOT;

  document.addEventListener("DOMContentLoaded", function () {
    buildNav();
    buildFooter();
    bindLinkGuard();
    if (typeof window.pageInit === "function") window.pageInit();
  });
})();
