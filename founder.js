/* ═══════════════════════════════════════════════════════════
   王炜 · 第一人称  |  founder.js
   原则：动效服务于阅读节奏，不表演。任何一处动画都可被
   prefers-reduced-motion 完整关闭，关闭后页面仍然完整可读。
   无依赖、无构建。
   ═══════════════════════════════════════════════════════════ */

(function () {
  "use strict";

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var isCoarse = window.matchMedia("(pointer: coarse)").matches;

  /* ───────── 1. 分字：把文本切成可独立编排的字符 ───────── */

  function splitText(el) {
    var base = parseInt(el.dataset.delay || "0", 10);
    var text = el.textContent;
    var frag = document.createDocumentFragment();
    var chars = [];

    Array.from(text).forEach(function (ch, i) {
      if (ch === " " || ch === "\u00a0") {
        frag.appendChild(document.createTextNode("\u00a0"));
        return;
      }
      var span = document.createElement("span");
      span.className = "char";
      span.textContent = ch;
      // 每字 52ms 递进，前面的字带一点点缓入的加速度
      span.style.setProperty("--d", base + i * 52 + "ms");
      frag.appendChild(span);
      chars.push(span);
    });

    el.textContent = "";
    el.appendChild(frag);
    el._chars = chars;
    el._settleAt = base + chars.length * 52 + 1200;
    return chars;
  }

  var splitEls = Array.prototype.slice.call(
    document.querySelectorAll("[data-split]")
  );
  splitEls.forEach(splitText);

  /* ───────── 2. 揭示：进入视口即显影 ───────── */

  var revealEls = Array.prototype.slice.call(
    document.querySelectorAll("[data-reveal], [data-blur], [data-split]")
  );

  revealEls.forEach(function (el) {
    if (el.dataset.delay && !el.hasAttribute("data-split")) {
      el.style.setProperty("--d", el.dataset.delay + "ms");
    }
  });

  function markIn(el) {
    el.classList.add("is-in");
    if (el.hasAttribute("data-split") && el._settleAt != null) {
      window.setTimeout(function () {
        el.classList.add("is-settled");
      }, el._settleAt);
    }
  }

  if (reduced || !("IntersectionObserver" in window)) {
    revealEls.forEach(function (el) {
      el.classList.add("is-in", "is-settled");
    });
  } else {
    var revealIO = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          markIn(entry.target);
          revealIO.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
    );

    revealEls.forEach(function (el) {
      // 首屏元素不必等滚动
      if (el.getBoundingClientRect().top < window.innerHeight * 0.92) {
        markIn(el);
      } else {
        revealIO.observe(el);
      }
    });
  }

  /* ───────── 3. 磁吸：指针靠近时，字会轻轻让开 ───────── */

  if (!reduced && !isCoarse) {
    var magnetics = Array.prototype.slice.call(
      document.querySelectorAll("[data-magnetic]")
    );

    magnetics.forEach(function (host) {
      var hero = host.closest(".hero") || host;
      var chars = host._chars || [];
      var boxes = [];
      var raf = null;
      var px = 0;
      var py = 0;

      function measure() {
        boxes = chars.map(function (c) {
          var r = c.getBoundingClientRect();
          return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        });
      }

      function apply() {
        raf = null;
        var radius = 190;
        for (var i = 0; i < chars.length; i++) {
          var b = boxes[i];
          if (!b) continue;
          var dx = b.x - px;
          var dy = b.y - py;
          var dist = Math.sqrt(dx * dx + dy * dy);
          if (dist > radius) {
            chars[i].style.transform = "";
            continue;
          }
          var force = (1 - dist / radius) * 16;
          var nx = (dx / (dist || 1)) * force;
          var ny = (dy / (dist || 1)) * force;
          chars[i].style.transform =
            "translate(" + nx.toFixed(2) + "px," + ny.toFixed(2) + "px)";
        }
      }

      hero.addEventListener("pointermove", function (e) {
        px = e.clientX;
        py = e.clientY;
        if (!boxes.length) measure();
        if (!raf) raf = requestAnimationFrame(apply);
      });

      hero.addEventListener("pointerleave", function () {
        chars.forEach(function (c) {
          c.style.transform = "";
        });
      });

      window.addEventListener("resize", function () {
        boxes = [];
      });
      window.addEventListener("scroll", function () {
        boxes = [];
      }, { passive: true });
    });
  }

  /* ───────── 4. 指针暖光 ───────── */

  var spotlight = document.querySelector(".spotlight");
  if (spotlight && !reduced && !isCoarse) {
    var sRaf = null;
    var sx = 0;
    var sy = 0;
    window.addEventListener("pointermove", function (e) {
      sx = e.clientX;
      sy = e.clientY;
      if (sRaf) return;
      sRaf = requestAnimationFrame(function () {
        sRaf = null;
        spotlight.style.setProperty("--mx", sx + "px");
        spotlight.style.setProperty("--my", sy + "px");
        spotlight.classList.add("is-live");
      });
    });
  }

  /* ───────── 5. 滚动：进度条 + 导航态 ───────── */

  var rail = document.querySelector(".scroll-rail-fill");
  var nav = document.getElementById("nav");
  var ticking = false;

  function onScroll() {
    ticking = false;
    var y = window.scrollY || window.pageYOffset;
    var max = document.documentElement.scrollHeight - window.innerHeight;
    if (rail) rail.style.height = max > 0 ? (y / max) * 100 + "%" : "0%";
    if (nav) nav.classList.toggle("is-stuck", y > window.innerHeight * 0.6);
  }

  window.addEventListener(
    "scroll",
    function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(onScroll);
    },
    { passive: true }
  );
  onScroll();

  /* ───────── 6. 五种语言：粘性索引跟随 ───────── */

  (function () {
    var index = document.querySelector(".lang-index");
    var numEl = document.getElementById("langNum");
    var labelEl = document.getElementById("langLabel");
    var yearEl = document.getElementById("langYear");
    var langs = Array.prototype.slice.call(document.querySelectorAll(".lang"));
    if (!index || !numEl || !langs.length) return;

    var current = null;

    function swapTo(el) {
      if (el === current) return;
      current = el;
      var write = function () {
        numEl.textContent = el.dataset.num;
        labelEl.textContent = el.dataset.label;
        yearEl.textContent = el.dataset.year;
      };
      if (reduced) {
        write();
        return;
      }
      index.classList.add("is-swapping");
      window.setTimeout(function () {
        write();
        index.classList.remove("is-swapping");
      }, 260);
    }

    if (!("IntersectionObserver" in window)) return;

    // 以视口中线为判定线，取最接近的一段
    var langIO = new IntersectionObserver(
      function () {
        var mid = window.innerHeight / 2;
        var best = null;
        var bestDist = Infinity;
        langs.forEach(function (el) {
          var r = el.getBoundingClientRect();
          if (r.bottom < 0 || r.top > window.innerHeight) return;
          var center = r.top + r.height / 2;
          var d = Math.abs(center - mid);
          // 长段落用「是否覆盖中线」优先
          if (r.top <= mid && r.bottom >= mid) d = -1;
          if (d < bestDist) {
            bestDist = d;
            best = el;
          }
        });
        if (best) swapTo(best);
      },
      { threshold: [0, 0.15, 0.3, 0.5, 0.7, 0.9, 1] }
    );
    langs.forEach(function (el) {
      langIO.observe(el);
    });

    // 滚动中也校准一次（IO 在长段落内不触发）
    var langTick = false;
    window.addEventListener(
      "scroll",
      function () {
        if (langTick) return;
        langTick = true;
        requestAnimationFrame(function () {
          langTick = false;
          var mid = window.innerHeight / 2;
          for (var i = 0; i < langs.length; i++) {
            var r = langs[i].getBoundingClientRect();
            if (r.top <= mid && r.bottom >= mid) {
              swapTo(langs[i]);
              break;
            }
          }
        });
      },
      { passive: true }
    );
  })();

  /* ───────── 7. 数字：进入视口后走一遍 ───────── */

  (function () {
    var counters = Array.prototype.slice.call(
      document.querySelectorAll("[data-count]")
    );
    if (!counters.length) return;

    // HTML 里写的就是终值：没有 JS / 关闭动效时，数字依然是对的
    if (reduced) return;

    counters.forEach(function (el) {
      el.textContent = "0" + (el.dataset.suffix || "");
    });

    function run(el) {
      var target = parseFloat(el.dataset.count);
      var suffix = el.dataset.suffix || "";
      var dur = 1500;
      var t0 = null;
      function step(ts) {
        if (t0 === null) t0 = ts;
        var p = Math.min((ts - t0) / dur, 1);
        var eased = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(target * eased) + suffix;
        if (p < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    }

    if (!("IntersectionObserver" in window)) {
      counters.forEach(run);
      return;
    }
    var cIO = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (e) {
          if (!e.isIntersecting) return;
          run(e.target);
          cIO.unobserve(e.target);
        });
      },
      { threshold: 0.5 }
    );
    counters.forEach(function (el) {
      cIO.observe(el);
    });
  })();

  /* ───────── 8. 跑马灯：复制一份内容以求无缝 ───────── */

  (function () {
    var row = document.querySelector(".marquee-row");
    if (!row) return;
    if (reduced) {
      row.style.animation = "none";
      return;
    }
    row.innerHTML = row.innerHTML + row.innerHTML;
  })();

  /* ───────── 9. 颗粒场：Hero 背后缓慢漂浮的经验颗粒 ───────── */

  (function () {
    var canvas = document.getElementById("qualiaField");
    if (!canvas || reduced) return;

    var ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = 0;
    var h = 0;
    var grains = [];
    var pointer = { x: -9999, y: -9999, live: false };
    var running = true;

    function resize() {
      var rect = canvas.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
    }

    // 一致向上的微粒容易被读成香火/纸灰；变体里改为无方向的漂浮
    var floaty = !!document.body.dataset.variant;

    function seed() {
      var count = Math.min(Math.round((w * h) / 12000), 130);
      grains = [];
      for (var i = 0; i < count; i++) {
        grains.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: Math.random() * 1.5 + 0.35,
          vx: (Math.random() - 0.5) * (floaty ? 0.16 : 0.13),
          vy: floaty
            ? (Math.random() - 0.5) * 0.16
            : -(Math.random() * 0.16 + 0.03),
          a: Math.random() * 0.4 + 0.08,
          // 每颗颗粒有自己的呼吸相位
          ph: Math.random() * Math.PI * 2,
          sp: Math.random() * 0.006 + 0.002
        });
      }
    }

    function frame() {
      if (!running) return;
      ctx.clearRect(0, 0, w, h);

      for (var i = 0; i < grains.length; i++) {
        var g = grains[i];

        g.x += g.vx;
        g.y += g.vy;
        g.ph += g.sp;

        // 指针：极轻微的排斥，像手拂过灰尘
        if (pointer.live) {
          var dx = g.x - pointer.x;
          var dy = g.y - pointer.y;
          var d2 = dx * dx + dy * dy;
          if (d2 < 16000 && d2 > 0.5) {
            var d = Math.sqrt(d2);
            var f = (1 - d / 126) * 0.5;
            g.x += (dx / d) * f;
            g.y += (dy / d) * f;
          }
        }

        // 环绕：飘出边界就从另一侧回来
        if (g.y < -8) {
          g.y = h + 8;
          if (!floaty) g.x = Math.random() * w;
        }
        if (g.y > h + 8) g.y = -8;
        if (g.x < -8) g.x = w + 8;
        if (g.x > w + 8) g.x = -8;

        var alpha = g.a * (0.55 + 0.45 * Math.sin(g.ph));
        ctx.beginPath();
        ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(196, 165, 116, " + alpha.toFixed(3) + ")";
        ctx.fill();
      }

      requestAnimationFrame(frame);
    }

    var hero = document.querySelector(".hero");
    if (hero && !isCoarse) {
      hero.addEventListener("pointermove", function (e) {
        var rect = canvas.getBoundingClientRect();
        pointer.x = e.clientX - rect.left;
        pointer.y = e.clientY - rect.top;
        pointer.live = true;
      });
      hero.addEventListener("pointerleave", function () {
        pointer.live = false;
      });
    }

    var rTick;
    window.addEventListener("resize", function () {
      clearTimeout(rTick);
      rTick = setTimeout(resize, 180);
    });

    // Hero 滚出视口后停机，省电
    if ("IntersectionObserver" in window && hero) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting && !running) {
            running = true;
            requestAnimationFrame(frame);
          } else if (!e.isIntersecting) {
            running = false;
          }
        });
      }).observe(hero);
    }

    resize();
    canvas.classList.add("is-live");
    requestAnimationFrame(frame);
  })();
})();
