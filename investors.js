/* Qualia · Investor Brief 交互层
   1) Hero 颗粒场：灯下浮尘般的粒子，语义呼应「留住灵魂的颗粒感」
   2) 产品演示：四屏自动轮播 + 可点击切换，离屏与悬停时暂停
   3) 真实数字滚动：仅用于已发生的事实（思庐用户/阅读量）
   全部纯前端绘制，无外部素材依赖。*/

(() => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- 1. Hero 颗粒场 ---------- */
  const initGrainField = () => {
    const canvas = document.getElementById("grainField");
    if (!canvas || reduceMotion) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let motes = [];
    let raf = 0;
    const pointer = { x: 0.5, y: 0.5, cx: 0.5, cy: 0.5 };

    const palette = [
      "196, 165, 116", // amber
      "196, 165, 116",
      "184, 160, 232", // violet ink
      "243, 239, 232"  // ink
    ];

    const build = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const density = Math.round((width * height) / 16000);
      const count = Math.max(40, Math.min(150, density));

      motes = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * 1.7 + 0.4,
        // 极缓慢上浮，模拟灯下浮尘
        vy: -(Math.random() * 0.16 + 0.03),
        vx: (Math.random() - 0.5) * 0.12,
        base: Math.random() * 0.45 + 0.12,
        phase: Math.random() * Math.PI * 2,
        speed: Math.random() * 0.012 + 0.004,
        tint: palette[Math.floor(Math.random() * palette.length)],
        // 少量「颗粒」更亮，带光晕
        glow: Math.random() > 0.86
      }));
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);

      // 指针缓动，形成极轻微的视差
      pointer.cx += (pointer.x - pointer.cx) * 0.04;
      pointer.cy += (pointer.y - pointer.cy) * 0.04;
      const shiftX = (pointer.cx - 0.5) * 26;
      const shiftY = (pointer.cy - 0.5) * 16;

      motes.forEach((m) => {
        m.x += m.vx;
        m.y += m.vy;
        m.phase += m.speed;

        if (m.y < -12) {
          m.y = height + 12;
          m.x = Math.random() * width;
        }
        if (m.x < -12) m.x = width + 12;
        if (m.x > width + 12) m.x = -12;

        const flicker = m.base * (0.6 + 0.4 * Math.sin(m.phase));
        const px = m.x + shiftX * (m.r / 2);
        const py = m.y + shiftY * (m.r / 2);

        if (m.glow) {
          const g = ctx.createRadialGradient(px, py, 0, px, py, m.r * 9);
          g.addColorStop(0, `rgba(${m.tint}, ${flicker * 0.7})`);
          g.addColorStop(1, `rgba(${m.tint}, 0)`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(px, py, m.r * 9, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = `rgba(${m.tint}, ${flicker})`;
        ctx.beginPath();
        ctx.arc(px, py, m.r, 0, Math.PI * 2);
        ctx.fill();
      });

      raf = window.requestAnimationFrame(draw);
    };

    const start = () => {
      if (!raf) raf = window.requestAnimationFrame(draw);
    };

    const stop = () => {
      if (raf) {
        window.cancelAnimationFrame(raf);
        raf = 0;
      }
    };

    build();
    start();

    let resizeTimer = 0;
    window.addEventListener("resize", () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(build, 180);
    });

    window.addEventListener(
      "pointermove",
      (e) => {
        pointer.x = e.clientX / window.innerWidth;
        pointer.y = e.clientY / window.innerHeight;
      },
      { passive: true }
    );

    // Hero 离开视口即停，避免无谓耗电
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => (entry.isIntersecting ? start() : stop()));
        },
        { threshold: 0.02 }
      );
      io.observe(canvas);
    }

    document.addEventListener("visibilitychange", () => {
      document.hidden ? stop() : start();
    });
  };

  /* ---------- 2. 产品演示轮播 ---------- */
  const initDemo = () => {
    const demo = document.getElementById("demo");
    if (!demo) return;

    const steps = Array.from(demo.querySelectorAll(".demo-step"));
    const screens = Array.from(demo.querySelectorAll(".scr"));
    const tabs = Array.from(demo.querySelectorAll(".ptab"));
    if (!steps.length || !screens.length) return;

    // 每屏停留时长，与各屏内部动画时长对齐
    const dwell = { capture: 5400, cocreate: 5800, closure: 5200, memory: 4800 };

    let index = 0;
    let timer = 0;
    let paused = false;
    let inView = true;

    const show = (i) => {
      index = (i + screens.length) % screens.length;
      const key = screens[index].dataset.scr;

      steps.forEach((s, k) => {
        const on = k === index;
        s.classList.toggle("is-active", on);
        s.setAttribute("aria-selected", String(on));
        s.style.setProperty("--dwell", `${dwell[key] || 5200}ms`);
      });

      screens.forEach((s) => s.classList.toggle("is-active", s.dataset.scr === key));
      tabs.forEach((t) => t.classList.toggle("is-on", t.dataset.tab === key));
    };

    const schedule = () => {
      window.clearTimeout(timer);
      if (paused || !inView || reduceMotion) return;
      const key = screens[index].dataset.scr;
      timer = window.setTimeout(() => {
        show(index + 1);
        schedule();
      }, dwell[key] || 5200);
    };

    const setPaused = (state) => {
      paused = state;
      demo.classList.toggle("is-paused", state);
      state ? window.clearTimeout(timer) : schedule();
    };

    steps.forEach((step, i) => {
      step.addEventListener("click", () => {
        show(i);
        schedule();
      });
    });

    // 悬停/聚焦时暂停，方便投资人细看某一屏
    demo.addEventListener("pointerenter", () => setPaused(true));
    demo.addEventListener("pointerleave", () => setPaused(false));
    demo.addEventListener("focusin", () => setPaused(true));
    demo.addEventListener("focusout", () => setPaused(false));

    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            inView = entry.isIntersecting;
            inView ? schedule() : window.clearTimeout(timer);
          });
        },
        { threshold: 0.25 }
      );
      io.observe(demo);
    }

    show(0);
    schedule();
  };

  /* ---------- 3. 数字滚动（仅真实事实） ---------- */
  const initCounters = () => {
    const nodes = Array.from(document.querySelectorAll("[data-count]"));
    if (!nodes.length) return;

    const run = (el) => {
      const target = Number(el.dataset.count) || 0;
      const suffix = el.dataset.suffix || "";
      if (reduceMotion) {
        el.textContent = `${target}${suffix}`;
        return;
      }

      const duration = 1400;
      const startedAt = performance.now();

      const tick = (now) => {
        const p = Math.min((now - startedAt) / duration, 1);
        // easeOutCubic
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = `${Math.round(target * eased)}${suffix}`;
        if (p < 1) window.requestAnimationFrame(tick);
      };

      window.requestAnimationFrame(tick);
    };

    if (!("IntersectionObserver" in window)) {
      nodes.forEach(run);
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          run(entry.target);
          io.unobserve(entry.target);
        });
      },
      { threshold: 0.6 }
    );

    nodes.forEach((n) => io.observe(n));
  };

  const boot = () => {
    initGrainField();
    initDemo();
    initCounters();
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
