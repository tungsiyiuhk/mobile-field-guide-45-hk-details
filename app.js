(function () {
  "use strict";

  var Z = window.ZINE;
  if (!Z || !Array.isArray(Z.entries)) return;

  var entries = Z.entries;
  var total = entries.length;
  var byId = {};
  entries.forEach(function (e, i) { byId[e.id] = i; });

  var CATS = ["行", "味", "街", "藝", "野", "節"];
  var CAT_EN = { 行: "WALK", 味: "TASTE", 街: "STREET", 藝: "CRAFT", 野: "WILD", 節: "FESTIVAL" };
  var READ_KEY = "fg-read-v1";
  var currentCat = "全部";
  var currentIndex = -1;
  var lastFocused = null;

  function $(id) { return document.getElementById(id); }
  var app = $("app");
  var grid = $("grid");
  var filters = $("filters");
  var reader = $("reader");
  var readerPanel = $("readerPanel");
  var readerScroll = $("readerScroll");
  var progressText = $("progressText");
  var progressBar = $("progressBar");
  var resetRead = $("resetRead");

  /* ---------- read progress ---------- */
  var readSet = (function () {
    try {
      var raw = localStorage.getItem(READ_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      if (Array.isArray(arr)) return new Set(arr.filter(function (id) { return typeof id === "string"; }));
    } catch (err) { /* file:// storage can be unavailable */ }
    return new Set();
  })();

  function saveRead() {
    try {
      localStorage.setItem(READ_KEY, JSON.stringify(Array.from(readSet)));
    } catch (err) { /* ignore */ }
  }

  function readCount() {
    var n = 0;
    for (var i = 0; i < entries.length; i++) if (readSet.has(entries[i].id)) n++;
    return n;
  }

  function updateReadUI() {
    var cards = grid.querySelectorAll(".card");
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      var isRead = readSet.has(c.getAttribute("data-id"));
      c.classList.toggle("is-read", isRead);
      var flag = c.querySelector(".card-read");
      if (flag) flag.textContent = isRead ? "已讀" : "";
    }
    var n = readCount();
    progressText.textContent = "已讀 " + n + " / " + total;
    progressBar.style.width = (total ? (n / total) * 100 : 0) + "%";
    resetRead.hidden = n === 0;
  }

  function markRead(id) {
    if (readSet.has(id)) return;
    readSet.add(id);
    saveRead();
    updateReadUI();
  }

  resetRead.addEventListener("click", function () {
    if (!window.confirm("清除全部已讀標記？")) return;
    readSet.clear();
    saveRead();
    updateReadUI();
  });

  /* ---------- filters + grid ---------- */
  function buildFilters() {
    var counts = {};
    entries.forEach(function (e) { counts[e.cat] = (counts[e.cat] || 0) + 1; });
    var defs = [{ key: "全部", label: "全部", en: "ALL", count: total }];
    CATS.forEach(function (c) {
      if (counts[c]) defs.push({ key: c, label: c, en: CAT_EN[c] || "", count: counts[c] });
    });

    filters.innerHTML = "";
    defs.forEach(function (d) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chip-filter";
      b.setAttribute("data-filter", d.key);
      b.setAttribute("aria-pressed", String(d.key === currentCat));
      var label = document.createElement("span");
      label.textContent = d.key === "全部" ? "全部" : d.label + " · " + d.en;
      var small = document.createElement("small");
      small.textContent = String(d.count);
      b.appendChild(label);
      b.appendChild(small);
      b.addEventListener("click", function () {
        currentCat = d.key;
        var all = filters.querySelectorAll(".chip-filter");
        for (var i = 0; i < all.length; i++) {
          all[i].setAttribute("aria-pressed", String(all[i] === b));
        }
        renderGrid();
      });
      filters.appendChild(b);
    });
  }

  function renderGrid() {
    grid.innerHTML = "";
    var fragment = document.createDocumentFragment();
    var visible = 0;
    entries.forEach(function (e, idx) {
      if (currentCat !== "全部" && e.cat !== currentCat) return;
      var isRead = readSet.has(e.id);

      var card = document.createElement("button");
      card.type = "button";
      card.className = "card" + (isRead ? " is-read" : "");
      card.setAttribute("data-id", e.id);
      card.setAttribute("data-index", String(idx));
      card.setAttribute("data-cat", e.cat);
      card.setAttribute("aria-label", "第 " + e.n + " 篇：" + e.title + "，" + e.cat + "，" + e.place + (isRead ? "，已讀" : ""));
      card.style.animationDelay = Math.min(visible * 22, 330) + "ms";

      var media = document.createElement("div");
      media.className = "card-media";
      var img = document.createElement("img");
      img.src = e.img;
      img.alt = e.title + "，" + e.place;
      img.loading = "lazy";
      img.decoding = "async";
      media.appendChild(img);

      var num = document.createElement("span");
      num.className = "card-num";
      num.textContent = e.n;
      media.appendChild(num);

      var readFlag = document.createElement("span");
      readFlag.className = "card-read";
      readFlag.textContent = isRead ? "已讀" : "";
      media.appendChild(readFlag);

      var body = document.createElement("div");
      body.className = "card-body";
      var h3 = document.createElement("h3");
      h3.className = "card-title";
      h3.textContent = e.title;
      body.appendChild(h3);

      var foot = document.createElement("div");
      foot.className = "card-foot";
      var cat = document.createElement("span");
      cat.className = "card-cat";
      cat.textContent = e.cat + " · " + (CAT_EN[e.cat] || "");
      var arrow = document.createElement("span");
      arrow.className = "card-arrow";
      arrow.setAttribute("aria-hidden", "true");
      arrow.textContent = "→";
      foot.appendChild(cat);
      foot.appendChild(arrow);
      body.appendChild(foot);

      card.appendChild(media);
      card.appendChild(body);
      fragment.appendChild(card);
      visible++;
    });
    grid.appendChild(fragment);
    updateReadUI();
  }

  grid.addEventListener("click", function (ev) {
    var card = ev.target.closest ? ev.target.closest(".card") : null;
    if (!card) return;
    var i = parseInt(card.getAttribute("data-index"), 10);
    if (!isNaN(i)) openEntry(i);
  });

  /* ---------- cover slideshow ---------- */
  var coverIds = ["neon", "tram", "bamboo-theatre", "fire-dragon", "tai-o"];
  var coverEntries = coverIds.map(function (id) {
    return byId[id] !== undefined ? entries[byId[id]] : null;
  }).filter(Boolean);
  var coverLayers = [$("coverBgA"), $("coverBgB")];
  var coverActive = 0;
  var coverIdx = -1;
  var coverCredit = $("coverCredit");

  function showCover(i) {
    if (!coverEntries.length) return;
    coverIdx = ((i % coverEntries.length) + coverEntries.length) % coverEntries.length;
    var e = coverEntries[coverIdx];
    var next = 1 - coverActive;
    coverLayers[next].style.backgroundImage = 'url("' + e.img + '")';
    coverLayers[next].classList.add("is-active");
    coverLayers[coverActive].classList.remove("is-active");
    coverActive = next;
    coverCredit.textContent = "封面相片：" + e.credit.artist + "（" + e.credit.license + "）";
  }
  showCover(0);

  var reduceMotion = false;
  try {
    reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch (err) { /* ignore */ }
  if (!reduceMotion && coverEntries.length > 1) {
    window.setInterval(function () {
      if (document.hidden || reader.classList.contains("open")) return;
      showCover(coverIdx + 1);
    }, 6500);
  }

  /* ---------- reader ---------- */
  function licenseUrl(license) {
    if (!license) return "https://commons.wikimedia.org/";
    if (/^CC0/i.test(license)) return "https://creativecommons.org/publicdomain/zero/1.0/";
    if (/^Public domain/i.test(license)) return "https://creativecommons.org/publicdomain/mark/1.0/";
    if (/^Copyrighted free use/i.test(license)) return "https://commons.wikimedia.org/wiki/Template:Copyrighted_free_use";
    var m = /^CC (BY(?:-SA)?) ([0-9.]+)$/i.exec(license);
    if (m) return "https://creativecommons.org/licenses/" + m[1].toLowerCase() + "/" + m[2] + "/";
    return "https://commons.wikimedia.org/";
  }

  function creditLink(text, href) {
    var a = document.createElement("a");
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = text;
    return a;
  }

  function makeCredit(e) {
    var wrap = $("readerCredit");
    wrap.innerHTML = "";
    wrap.appendChild(document.createTextNode("相片："));
    wrap.appendChild(creditLink(e.credit.artist, e.credit.url));
    wrap.appendChild(document.createTextNode(" · "));
    wrap.appendChild(creditLink(e.credit.license, licenseUrl(e.credit.license)));
    wrap.appendChild(document.createTextNode(" · "));
    wrap.appendChild(creditLink("Wikimedia Commons", e.credit.url));
  }

  function preloadNeighbors(index) {
    [index - 1, index + 1].forEach(function (i) {
      var n = ((i % total) + total) % total;
      var im = new Image();
      im.src = entries[n].img;
    });
  }

  function openEntry(index) {
    if (!total) return;
    index = ((index % total) + total) % total;
    var e = entries[index];
    var wasOpen = reader.classList.contains("open");
    if (!wasOpen) lastFocused = document.activeElement;
    currentIndex = index;

    var img = $("readerImg");
    img.src = e.img;
    img.alt = e.title + "，" + e.place + "（相片由 " + e.credit.artist + " 拍攝）";
    $("readerPlace").textContent = e.place;
    $("readerCat").textContent = e.cat + " · " + (CAT_EN[e.cat] || "");
    $("readerNum").textContent = "第 " + e.n + " 篇 · " + e.place;
    $("readerTitle").textContent = e.title;
    $("readerEssay").textContent = e.essay;
    $("readerNote").textContent = e.note;
    $("readerCount").textContent = e.n + " / " + total;
    makeCredit(e);
    var wiki = $("readerWiki");
    wiki.href = "https://zh.wikipedia.org/wiki/" + encodeURIComponent(e.wiki);
    wiki.textContent = "延伸閱讀：" + e.wiki.replace(/ \([^)]*\)$/, "") + "（維基百科）↗";

    var prev = (index - 1 + total) % total;
    var next = (index + 1) % total;
    $("prevBtn").setAttribute("aria-label", "上一篇：" + entries[prev].title);
    $("nextBtn").setAttribute("aria-label", "下一篇：" + entries[next].title);
    $("prevBtn").textContent = "← " + entries[prev].title;
    $("nextBtn").textContent = entries[next].title + " →";

    markRead(e.id);
    readerScroll.scrollTop = 0;
    preloadNeighbors(index);

    if (!wasOpen) {
      reader.classList.add("open");
      reader.setAttribute("aria-hidden", "false");
      app.inert = true;
      document.body.classList.add("reader-open");
      window.setTimeout(function () {
        try { $("readerClose").focus({ preventScroll: true }); } catch (err) { $("readerClose").focus(); }
      }, 60);
    }
  }

  function closeReader() {
    if (!reader.classList.contains("open")) return;
    reader.classList.remove("open");
    reader.setAttribute("aria-hidden", "true");
    app.inert = false;
    document.body.classList.remove("reader-open");
    currentIndex = -1;
    if (lastFocused && typeof lastFocused.focus === "function") {
      try { lastFocused.focus({ preventScroll: true }); } catch (err) { lastFocused.focus(); }
    }
  }

  function stepEntry(delta) {
    if (currentIndex < 0) return openEntry(Math.floor(Math.random() * total));
    openEntry(currentIndex + delta);
  }

  function randomEntry() {
    if (total < 2) return openEntry(0);
    var i = Math.floor(Math.random() * (total - 1));
    if (currentIndex >= 0 && i >= currentIndex) i++;
    openEntry(i);
  }

  $("readerClose").addEventListener("click", closeReader);
  $("prevBtn").addEventListener("click", function () { stepEntry(-1); });
  $("nextBtn").addEventListener("click", function () { stepEntry(1); });
  $("readerRandom").addEventListener("click", randomEntry);
  reader.querySelector(".reader-scrim").addEventListener("click", closeReader);

  $("coverRandom").addEventListener("click", function () {
    openEntry(Math.floor(Math.random() * total));
  });

  $("dailyBtn").addEventListener("click", function () {
    var d = new Date();
    var seed = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
    var idx = seed % total;
    openEntry(idx);
  });

  /* keyboard */
  document.addEventListener("keydown", function (ev) {
    if (!reader.classList.contains("open")) return;
    if (ev.key === "Escape") { ev.preventDefault(); closeReader(); return; }
    if (ev.key === "ArrowLeft") { ev.preventDefault(); stepEntry(-1); return; }
    if (ev.key === "ArrowRight") { ev.preventDefault(); stepEntry(1); return; }
    if (ev.key === "Tab") {
      var items = reader.querySelectorAll("button, a[href]");
      var focusable = [];
      for (var i = 0; i < items.length; i++) {
        if (!items[i].disabled) focusable.push(items[i]);
      }
      if (!focusable.length) return;
      var first = focusable[0];
      var last = focusable[focusable.length - 1];
      if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
      else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
    }
  });

  /* touch swipe */
  var touchX = null, touchY = null;
  readerScroll.addEventListener("touchstart", function (ev) {
    if (ev.touches.length !== 1) { touchX = null; return; }
    touchX = ev.touches[0].clientX;
    touchY = ev.touches[0].clientY;
  }, { passive: true });
  readerScroll.addEventListener("touchend", function (ev) {
    if (touchX === null || !ev.changedTouches || !ev.changedTouches.length) return;
    var dx = ev.changedTouches[0].clientX - touchX;
    var dy = ev.changedTouches[0].clientY - touchY;
    touchX = null; touchY = null;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      stepEntry(dx < 0 ? 1 : -1);
    }
  }, { passive: true });

  /* ---------- boot ---------- */
  buildFilters();
  renderGrid();
  updateReadUI();
})();
