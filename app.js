/* ==========================================================================
   猫藏 · Mewseum — Interactive Story Report Engine
   - QQ Music Annual Report full-screen 3D depth-stack transitions
   - Inertia-safe mouse wheel, touch swipe, keyboard & rail navigation
   - Subtle Web Audio paper-rustle + music-box chime (opt-in sound toggle)
   - Ambient sunlit dust motes / twilight stars canvas
   - Interactive FAQ, module spotlight, permission tabs & full-text toggle
   ========================================================================== */

(function () {
  'use strict';

  const stage = document.querySelector('.story-stage');
  const slides = Array.from(document.querySelectorAll('.story-slide'));
  const rail = document.querySelector('.story-rail');
  const railFill = document.querySelector('.rail-thread-fill');
  const counterEl = document.querySelector('.scene-counter');
  const swipeCue = document.querySelector('.swipe-cue');
  const modeToggleBtn = document.getElementById('mode-toggle');
  const soundToggleBtn = document.getElementById('sound-toggle');
  const toastEl = document.getElementById('copy-toast');

  if (!stage || slides.length === 0) return;

  let current = 0;
  let isAnimating = false;
  let isFullText = false;
  let soundEnabled = false;
  let audioCtx = null;
  let wheelLockUntil = 0;

  // Build side embroidery rail buttons
  const railDots = [];
  if (rail) {
    slides.forEach((slide, index) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'rail-dot';
      btn.setAttribute('aria-label', `跳转到第 ${index + 1} 幕：${slide.dataset.label || ''}`);
      btn.dataset.label = slide.dataset.label || `第 ${index + 1} 幕`;
      btn.addEventListener('click', () => goTo(index));
      rail.appendChild(btn);
      railDots.push(btn);
    });
  }

  // Synthesize gentle paper-turn rustle + soft music-box note when sound is enabled
  function playPageSound(direction) {
    if (!soundEnabled) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();

      const now = audioCtx.currentTime;

      // 1. Soft filtered noise burst simulating cotton paper turning
      const bufLen = Math.floor(audioCtx.sampleRate * 0.14);
      const buffer = audioCtx.createBuffer(1, bufLen, audioCtx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufLen; i++) {
        const env = Math.sin((i / bufLen) * Math.PI);
        data[i] = (Math.random() * 2 - 1) * env * 0.14;
      }
      const noise = audioCtx.createBufferSource();
      noise.buffer = buffer;

      const filter = audioCtx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1400, now);
      filter.Q.setValueAtTime(1.1, now);

      const nGain = audioCtx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.exponentialRampToValueAtTime(0.16, now + 0.04);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

      noise.connect(filter).connect(nGain).connect(audioCtx.destination);
      noise.start(now);

      // 2. Warm pentatonic music-box chime matching slide index
      const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
      const freq = pentatonic[current % pentatonic.length] * (direction < 0 ? 0.94 : 1);
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + 0.03);
      gain.gain.setValueAtTime(0.0001, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.055, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(now + 0.03);
      osc.stop(now + 0.48);
    } catch (_) {
      // Ignore Web Audio restrictions gracefully
    }
  }

  function applySlideStates(initial = false) {
    slides.forEach((slide, i) => {
      slide.classList.remove('is-active', 'is-prev', 'is-next');
      if (i < current) slide.classList.add('is-prev');
      else if (i > current) slide.classList.add('is-next');
      else slide.classList.add('is-active');
      slide.setAttribute('aria-hidden', i === current ? 'false' : 'true');
    });

    // Adapt top chrome to dark / light slide theme
    const isDark = slides[current].dataset.theme === 'dark';
    document.body.classList.toggle('theme-dark', isDark);

    // Update embroidery thread progress rail
    railDots.forEach((dot, i) => {
      dot.classList.toggle('is-active', i === current);
      dot.classList.toggle('is-visited', i < current);
    });
    if (railFill && slides.length > 1) {
      const pct = (current / (slides.length - 1)) * 100;
      railFill.style.height = `calc(${pct}% - ${pct > 0 ? 0 : 0}px)`;
    }

    // Update numeric page indicator
    if (counterEl) {
      const curStr = String(current + 1).padStart(2, '0');
      const totStr = String(slides.length).padStart(2, '0');
      counterEl.innerHTML = `<strong>${curStr}</strong> / ${totStr}`;
    }

    // Hide swipe cue on the last slide
    if (swipeCue) {
      swipeCue.classList.toggle('is-hidden', current === slides.length - 1);
    }

    // Reset inner scroll position on newly entered slide
    const inner = slides[current].querySelector('.slide-inner');
    if (inner && !initial) inner.scrollTop = 0;

    // Update URL hash cleanly without jumping scroll
    const slug = slides[current].id;
    if (slug && !initial) {
      history.replaceState(null, '', `#${slug}`);
    }
  }

  function goTo(index) {
    if (isFullText) {
      const target = slides[index];
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    const clamped = Math.max(0, Math.min(slides.length - 1, index));
    if (clamped === current || isAnimating) return;

    const dir = clamped > current ? 1 : -1;
    isAnimating = true;
    current = clamped;
    applySlideStates(false);
    playPageSound(dir);

    window.setTimeout(() => {
      isAnimating = false;
    }, 680);
  }

  function next() { goTo(current + 1); }
  function prev() { goTo(current - 1); }

  // Expose click triggers (`[data-goto]`, `[data-next]`, `[data-prev]`)
  document.querySelectorAll('[data-next]').forEach(el => el.addEventListener('click', next));
  document.querySelectorAll('[data-prev]').forEach(el => el.addEventListener('click', prev));
  document.querySelectorAll('[data-goto]').forEach(el => {
    el.addEventListener('click', () => {
      const idx = Number(el.dataset.goto);
      if (!Number.isNaN(idx)) goTo(idx);
    });
  });

  if (swipeCue) swipeCue.addEventListener('click', next);

  // Check whether inner scrollable container can still scroll in the requested direction
  function innerCanScroll(deltaY) {
    const inner = slides[current].querySelector('.slide-inner');
    if (!inner) return false;
    const maxScroll = inner.scrollHeight - inner.clientHeight;
    if (maxScroll <= 4) return false;
    if (deltaY > 0 && inner.scrollTop < maxScroll - 3) return true;
    if (deltaY < 0 && inner.scrollTop > 3) return true;
    return false;
  }

  // Mouse wheel / Trackpad inertia-safe handler
  window.addEventListener('wheel', (e) => {
    if (isFullText) return;
    if (Math.abs(e.deltaY) < 16) return;
    if (innerCanScroll(e.deltaY)) return;

    const now = Date.now();
    if (now < wheelLockUntil || isAnimating) {
      e.preventDefault();
      return;
    }
    e.preventDefault();
    wheelLockUntil = now + 820;
    if (e.deltaY > 0) next();
    else prev();
  }, { passive: false });

  // Touch swipe support (mobile QQ Music report gesture!)
  let touchStartY = 0;
  let touchStartX = 0;
  window.addEventListener('touchstart', (e) => {
    if (isFullText || e.touches.length !== 1) return;
    touchStartY = e.touches[0].clientY;
    touchStartX = e.touches[0].clientX;
  }, { passive: true });

  window.addEventListener('touchend', (e) => {
    if (isFullText || e.changedTouches.length !== 1) return;
    const dy = touchStartY - e.changedTouches[0].clientY;
    const dx = touchStartX - e.changedTouches[0].clientX;
    if (Math.abs(dy) < 48 || Math.abs(dy) < Math.abs(dx) * 1.2) return;
    if (innerCanScroll(dy)) return;
    if (dy > 0) next();
    else prev();
  }, { passive: true });

  // Keyboard navigation
  window.addEventListener('keydown', (e) => {
    if (isFullText) return;
    if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
    if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') {
      e.preventDefault();
      next();
    } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
      e.preventDefault();
      prev();
    } else if (e.key === 'Home') {
      e.preventDefault();
      goTo(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      goTo(slides.length - 1);
    }
  });

  // Full-Text Linear Mode vs Full-Screen Report Mode toggle
  if (modeToggleBtn) {
    modeToggleBtn.addEventListener('click', () => {
      isFullText = !isFullText;
      document.body.classList.toggle('mode-fulltext', isFullText);
      modeToggleBtn.classList.toggle('is-on', isFullText);
      modeToggleBtn.innerHTML = isFullText
        ? '<span>返回翻页动效</span>'
        : '<span>全文平铺</span>';
      if (!isFullText) {
        window.scrollTo({ top: 0 });
        applySlideStates(true);
      } else {
        document.body.classList.remove('theme-dark');
      }
    });
  }

  // Sound toggle button
  if (soundToggleBtn) {
    soundToggleBtn.addEventListener('click', () => {
      soundEnabled = !soundEnabled;
      soundToggleBtn.classList.toggle('is-on', soundEnabled);
      soundToggleBtn.setAttribute('aria-pressed', String(soundEnabled));
      soundToggleBtn.innerHTML = soundEnabled
        ? '<span>翻页音 · 开</span>'
        : '<span>翻页音 · 关</span>';
      if (soundEnabled) playPageSound(1);
    });
  }

  // Interactive Module Spotlight (Support Slide 2)
  const moduleBtns = document.querySelectorAll('.module-btn');
  const spotImg = document.getElementById('spotlight-img');
  const spotTitle = document.getElementById('spotlight-title');
  const spotDesc = document.getElementById('spotlight-desc');
  const spotTips = document.getElementById('spotlight-tips');

  if (moduleBtns.length && spotTitle) {
    moduleBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        moduleBtns.forEach(b => b.classList.remove('is-selected'));
        btn.classList.add('is-selected');
        if (spotImg) {
          spotImg.style.opacity = '0';
          spotImg.style.transform = 'scale(0.88)';
          window.setTimeout(() => {
            spotImg.src = btn.dataset.img;
            spotImg.alt = btn.dataset.title;
            spotImg.style.opacity = '1';
            spotImg.style.transform = 'scale(1)';
          }, 140);
        }
        spotTitle.textContent = btn.dataset.title || '';
        if (spotDesc) spotDesc.textContent = btn.dataset.desc || '';
        if (spotTips && btn.dataset.tips) {
          const items = btn.dataset.tips.split('|');
          spotTips.innerHTML = items.map(t => `<span>• ${t}</span>`).join('');
        }
      });
    });
  }

  // Interactive FAQ Accordions (Support Slide 6)
  document.querySelectorAll('.faq-q').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = btn.closest('.faq-item');
      const wasOpen = item.classList.contains('is-open');
      document.querySelectorAll('.faq-item.is-open').forEach(el => {
        el.classList.remove('is-open');
        el.querySelector('.faq-q')?.setAttribute('aria-expanded', 'false');
      });
      if (!wasOpen) {
        item.classList.add('is-open');
        btn.setAttribute('aria-expanded', 'true');
      }
    });
  });

  // Interactive Permission Tabs (Privacy Slide 4)
  const permTabs = document.querySelectorAll('.perm-tab');
  const permWhen = document.getElementById('perm-when');
  const permUse = document.getElementById('perm-use');
  const permDeny = document.getElementById('perm-deny');

  if (permTabs.length && permWhen) {
    permTabs.forEach(tab => {
      tab.addEventListener('click', () => {
        permTabs.forEach(t => t.classList.remove('is-selected'));
        tab.classList.add('is-selected');
        permWhen.textContent = tab.dataset.when || '';
        if (permUse) permUse.textContent = tab.dataset.use || '';
        if (permDeny) permDeny.textContent = tab.dataset.deny || '';
      });
    });
  }

  // Interactive Feedback Topic Chips & Copy Email
  const mailLink = document.getElementById('mailto-btn');
  document.querySelectorAll('.topic-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.topic-chip').forEach(c => c.classList.remove('is-selected'));
      chip.classList.add('is-selected');
      if (mailLink) {
        const subject = encodeURIComponent(`猫藏 · ${chip.dataset.subject || '使用反馈'}`);
        const body = encodeURIComponent(chip.dataset.body || '设备型号：\n系统版本：\n详细说明：\n');
        mailLink.href = `mailto:asterdong0409@163.com?subject=${subject}&body=${body}`;
      }
    });
  });

  let toastTimer = null;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 2200);
  }

  document.querySelectorAll('[data-copy-email]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const email = 'asterdong0409@163.com';
      try {
        await navigator.clipboard.writeText(email);
        showToast('已复制联系邮箱：asterdong0409@163.com');
      } catch (_) {
        showToast('联系邮箱：asterdong0409@163.com');
      }
    });
  });

  // Check initial URL hash
  if (window.location.hash) {
    const targetId = window.location.hash.slice(1);
    const found = slides.findIndex(s => s.id === targetId);
    if (found >= 0) current = found;
  }
  applySlideStates(true);

  // Ambient Sunlit Dust Motes / Starry Specks Canvas
  const canvas = document.getElementById('ambient-canvas');
  if (canvas && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const ctx = canvas.getContext('2d');
    let W = 0, H = 0;
    const particles = Array.from({ length: 28 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 1.4 + Math.random() * 2.6,
      vx: (Math.random() - 0.5) * 0.00018,
      vy: -0.00012 - Math.random() * 0.00022,
      phase: Math.random() * Math.PI * 2,
    }));

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize);

    function tick(t) {
      ctx.clearRect(0, 0, W, H);
      const isDark = document.body.classList.contains('theme-dark');
      for (const p of particles) {
        p.x = (p.x + p.vx + 1) % 1;
        p.y = (p.y + p.vy + 1) % 1;
        const alpha = (0.22 + 0.35 * (0.5 + 0.5 * Math.sin(t * 0.0014 + p.phase))) * (isDark ? 1.15 : 0.72);
        ctx.beginPath();
        ctx.arc(p.x * W, p.y * H, p.r, 0, Math.PI * 2);
        ctx.fillStyle = isDark
          ? `rgba(235, 205, 138, ${alpha.toFixed(3)})`
          : `rgba(216, 162, 88, ${alpha.toFixed(3)})`;
        ctx.fill();
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }
})();
