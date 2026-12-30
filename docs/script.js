/* ═══════════════════════════════════════════════════════════════
   MindSheet - сайт-презентация · script.js
   Тема, прелоадер, reveal, 3D-наклон, карты на SVG, частицы,
   очередь сообщений ИИ-чата, счётчики.
   Без внешних библиотек.
   ═══════════════════════════════════════════════════════════════ */
(function () {
  'use strict'

  const root = document.documentElement
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduce) root.classList.add('reduce')

  /* ───────── Новогодний сезон (20 декабря - 15 января) ───────── */
  const NY = (function () {
    try {
      const q = new URLSearchParams(location.search).get('ny')
      if (q === '1') return true
      if (q === '0') return false
    } catch (_) {}
    const d = new Date()
    const m = d.getMonth()
    const day = d.getDate()
    return (m === 11 && day >= 20) || (m === 0 && day <= 15)
  })()
  if (NY) root.classList.add('ny')

  // тост из новогоднего блока (объявлен ниже) - безопасный вызов откуда угодно
  function nySay (text, ms) {
    if (window.__ny && typeof window.__ny.toast === 'function') window.__ny.toast(text, ms)
  }

  /* ───────── Тема ───────── */
  const THEME_KEY = 'mindsheet.site.theme'
  try {
    const saved = localStorage.getItem(THEME_KEY)
    if (saved === 'light' || saved === 'dark') root.dataset.theme = saved
  } catch (_) {}

  function syncThemeColor () {
    const m = document.querySelector('meta[name="theme-color"]')
    if (m) m.setAttribute('content', root.dataset.theme === 'light' ? '#f7f5f1' : '#0e0c0a')
  }
  syncThemeColor()

  const themeBtn = document.getElementById('themeBtn')
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light'
      try { localStorage.setItem(THEME_KEY, root.dataset.theme) } catch (_) {}
      syncThemeColor()
      if (window.__net && window.__net.recolor) window.__net.recolor()
      if (window.__snow && window.__snow.recolor) window.__snow.recolor()
    })
  }

  /* ───────── Прелоадер ───────── */
  const preloader = document.getElementById('preloader')
  const plPct = document.getElementById('plPct')
  const plBar = document.getElementById('plBar')
  let revealed = false

  function finishPreloader () {
    if (revealed) return
    revealed = true
    root.classList.remove('loading')
    root.classList.add('loaded')
    setTimeout(function () { if (preloader) preloader.remove() }, 800)
    initReveal()
    initCounts()
  }

  if (reduce) {
    finishPreloader()
  } else {
    const dur = 1500
    const t0 = performance.now()
    ;(function tick (now) {
      const k = Math.min(1, (now - t0) / dur)
      const p = Math.round(100 * (1 - Math.pow(1 - k, 3)))
      if (plPct) plPct.textContent = p + '%'
      if (plBar) plBar.style.transform = 'scaleX(' + k + ')'
      if (k < 1) requestAnimationFrame(tick)
      else setTimeout(finishPreloader, 180)
    })(t0)
    // страховка: если что-то пойдёт не так - не держим экран
    setTimeout(finishPreloader, 4200)
  }

  /* ───────── Reveal ───────── */
  function initReveal () {
    const els = document.querySelectorAll('[data-reveal]')
    if (!els.length) return
    if (reduce || !('IntersectionObserver' in window)) {
      els.forEach(function (el) { el.classList.add('in') })
      return
    }
    const io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add('in')
          io.unobserve(e.target)
        }
      })
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' })
    els.forEach(function (el) { io.observe(el) })
  }

  /* ───────── Счётчики ───────── */
  function initCounts () {
    const els = document.querySelectorAll('[data-count]')
    if (!els.length) return
    if (reduce || !('IntersectionObserver' in window)) {
      els.forEach(function (e) { e.textContent = e.dataset.count })
      return
    }
    const io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return
        io.unobserve(e.target)
        const el = e.target
        const target = Number(el.dataset.count) || 0
        const t0 = performance.now()
        ;(function tick (t) {
          const k = Math.min(1, (t - t0) / 1000)
          el.textContent = String(Math.round(target * (1 - Math.pow(1 - k, 3))))
          if (k < 1) requestAnimationFrame(tick)
        })(t0)
      })
    }, { threshold: 0.6 })
    els.forEach(function (el) { el.textContent = '0'; io.observe(el) })
  }

  /* ───────── Прогресс прокрутки + шапка + кнопка «Наверх» ───────── */
  const progress = document.getElementById('progress')
  const topbar = document.getElementById('topbar')
  const toTop = document.getElementById('toTop')
  let scrollTick = false
  function onScroll () {
    if (scrollTick) return
    scrollTick = true
    requestAnimationFrame(function () {
      const h = document.documentElement
      const max = h.scrollHeight - h.clientHeight
      const k = max > 0 ? h.scrollTop / max : 0
      if (progress) progress.style.transform = 'scaleX(' + k + ')'
      if (topbar) topbar.classList.toggle('scrolled', h.scrollTop > 24)
      if (toTop) toTop.classList.toggle('show', h.scrollTop > 600)
      scrollTick = false
    })
  }
  window.addEventListener('scroll', onScroll, { passive: true })
  onScroll()
  if (toTop) {
    toTop.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
    })
  }

  /* ───────── Tilt + подсветка карточек ───────── */
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches
  if (canHover && !reduce) {
    const tiltEls = document.querySelectorAll('[data-tilt]')
    tiltEls.forEach(function (el) {
      const MAX = 6
      el.addEventListener('pointermove', function (ev) {
        if (ev.buttons) return
        const r = el.getBoundingClientRect()
        const px = (ev.clientX - r.left) / r.width - 0.5
        const py = (ev.clientY - r.top) / r.height - 0.5
        el.style.setProperty('--ry', (px * MAX * 2).toFixed(2) + 'deg')
        el.style.setProperty('--rx', (-py * MAX * 2).toFixed(2) + 'deg')
        el.style.setProperty('--mx', ((px + 0.5) * 100).toFixed(1) + '%')
        el.style.setProperty('--my', ((py + 0.5) * 100).toFixed(1) + '%')
      })
      el.addEventListener('pointerleave', function () {
        el.style.removeProperty('--rx')
        el.style.removeProperty('--ry')
        el.style.removeProperty('--mx')
        el.style.removeProperty('--my')
      })
    })
  }

  /* ───────── Параллакс hero от курсора (слои .glow) ───────── */
  if (canHover && !reduce) {
    const hero = document.getElementById('hero')
    if (hero) {
      const MAXP = 14
      let px = 0
      let py = 0
      let rafId = 0
      function applyParallax () {
        rafId = 0
        hero.style.setProperty('--px', px.toFixed(2) + 'px')
        hero.style.setProperty('--py', py.toFixed(2) + 'px')
      }
      hero.addEventListener('pointermove', function (ev) {
        if (ev.pointerType && ev.pointerType !== 'mouse' && ev.pointerType !== 'pen') return
        const r = hero.getBoundingClientRect()
        if (!r.width || !r.height) return
        const nx = Math.max(-1, Math.min(1, ((ev.clientX - r.left) / r.width) * 2 - 1))
        const ny = Math.max(-1, Math.min(1, ((ev.clientY - r.top) / r.height) * 2 - 1))
        px = nx * MAXP
        py = ny * MAXP
        if (!rafId) rafId = requestAnimationFrame(applyParallax)
      })
      hero.addEventListener('pointerleave', function () {
        px = 0
        py = 0
        if (!rafId) rafId = requestAnimationFrame(applyParallax)
      })
    }
  }

  /* ───────── Магнитные кнопки (.btn) ───────── */
  if (canHover && !reduce) {
    const magBtns = Array.prototype.slice.call(document.querySelectorAll('.btn'))
    if (magBtns.length) {
      const RAD = 30
      const MAXB = 5
      let mx = -9999
      let my = -9999
      let mraf = 0
      function applyMagnet () {
        mraf = 0
        for (let i = 0; i < magBtns.length; i++) {
          const b = magBtns[i]
          const r = b.getBoundingClientRect()
          if (!r.width || !r.height) continue
          const dx = mx - (r.left + r.width / 2)
          const dy = my - (r.top + r.height / 2)
          if (Math.abs(dx) <= r.width / 2 + RAD && Math.abs(dy) <= r.height / 2 + RAD) {
            const tx = Math.max(-MAXB, Math.min(MAXB, (dx / (r.width / 2 + RAD)) * MAXB))
            const ty = Math.max(-MAXB, Math.min(MAXB, (dy / (r.height / 2 + RAD)) * MAXB))
            b.style.setProperty('--tx', tx.toFixed(2) + 'px')
            b.style.setProperty('--ty', ty.toFixed(2) + 'px')
          } else if (b.style.getPropertyValue('--tx')) {
            b.style.removeProperty('--tx')
            b.style.removeProperty('--ty')
          }
        }
      }
      document.addEventListener('pointermove', function (ev) {
        if (ev.pointerType && ev.pointerType !== 'mouse' && ev.pointerType !== 'pen') return
        mx = ev.clientX
        my = ev.clientY
        if (!mraf) mraf = requestAnimationFrame(applyMagnet)
      }, { passive: true })
      document.documentElement.addEventListener('pointerleave', function () {
        mx = -9999
        my = -9999
        if (!mraf) mraf = requestAnimationFrame(applyMagnet)
      })
    }
  }

  /* ───────── Частые вопросы: аккордеон ───────── */
  ;(function initFaq () {
    const items = Array.prototype.slice.call(document.querySelectorAll('.faq-item'))
    if (!items.length) return
    function setOpen (item, open) {
      const btn = item.querySelector('.faq-btn')
      const ans = item.querySelector('.faq-a')
      if (!btn) return
      item.classList.toggle('open', open)
      btn.setAttribute('aria-expanded', open ? 'true' : 'false')
      if (ans) ans.setAttribute('aria-hidden', open ? 'false' : 'true')
    }
    items.forEach(function (item) {
      const btn = item.querySelector('.faq-btn')
      if (!btn) return
      setOpen(item, item.classList.contains('open'))
      btn.addEventListener('click', function () {
        const willOpen = !item.classList.contains('open')
        items.forEach(function (other) { if (other !== item) setOpen(other, false) })
        setOpen(item, willOpen)
      })
    })
  })()

  /* ───────── Карты мыслей на SVG ───────── */
  const NS = 'http://www.w3.org/2000/svg'
  const BRANCH_COLORS = ['#d4884a', '#5f8f88', '#7d9668', '#8b7aa8', '#c06a4e', '#9a948a']

  function buildMap (svg, tree, opts) {
    opts = opts || {}
    const colX = opts.colX || [0, 210, 420]
    const rowGap = opts.rowGap || 58
    const nodeH = opts.nodeH || 40
    const rootH = opts.rootH || 48
    const fs = opts.fs || 14
    const rootFs = opts.rootFs || 16
    const pad = opts.pad || 16
    const palette = opts.palette || BRANCH_COLORS

    // цвета ветвей
    ;(function colorize (node, depth, color) {
      node.__c = color || palette[0]
      ;(node.c || []).forEach(function (ch, i) {
        if (depth === 0) colorize(ch, 1, palette[i % palette.length])
        else colorize(ch, depth + 1, color)
      })
    })(tree, 0, null)

    const nodes = []
    const links = []
    let leaf = 0

    function textW (s, size) { return String(s).length * size * 0.56 + 34 }

    ;(function place (node, depth, parentIdx) {
      const isRoot = depth === 0
      const size = isRoot ? rootFs : fs
      const w = Math.max(56, textW(node.t, size))
      const h = isRoot ? rootH : nodeH
      const me = {
        t: node.t,
        x: colX[Math.min(depth, colX.length - 1)] + pad,
        y: 0,
        w: w,
        h: h,
        depth: depth,
        color: node.__c,
        root: isRoot
      }
      const id = nodes.length
      nodes.push(me)
      if (parentIdx !== null && parentIdx !== undefined) links.push([parentIdx, id])
      const kids = node.c || []
      let cy
      if (!kids.length) {
        cy = leaf * rowGap
        leaf++
      } else {
        const ys = kids.map(function (k) { return place(k, depth + 1, id) })
        cy = (ys[0] + ys[ys.length - 1]) / 2
      }
      me.y = cy - h / 2
      return cy
    })(tree, 0, null)

    // сдвиг и размеры
    let minY = Infinity
    let maxY = -Infinity
    let maxX = 0
    nodes.forEach(function (n) {
      if (n.y < minY) minY = n.y
      if (n.y + n.h > maxY) maxY = n.y + n.h
      if (n.x + n.w > maxX) maxX = n.x + n.w
    })
    const shift = pad - minY
    nodes.forEach(function (n) { n.y += shift })
    svg.setAttribute('viewBox', '0 0 ' + (maxX + pad) + ' ' + (maxY - minY + pad * 2))

    let seq = 0

    // линии
    links.forEach(function (pair) {
      const p = nodes[pair[0]]
      const c = nodes[pair[1]]
      const x1 = p.x + p.w
      const y1 = p.y + p.h / 2
      const x2 = c.x
      const y2 = c.y + c.h / 2
      const dx = Math.max(30, (x2 - x1) * 0.55)
      const path = document.createElementNS(NS, 'path')
      path.setAttribute('d', 'M' + x1 + ' ' + y1 + ' C' + (x1 + dx) + ' ' + y1 + ' ' + (x2 - dx) + ' ' + y2 + ' ' + x2 + ' ' + y2)
      path.setAttribute('fill', 'none')
      path.setAttribute('stroke', c.color)
      path.setAttribute('stroke-width', '2.2')
      path.classList.add('m-link')
      svg.appendChild(path)
      const len = path.getTotalLength()
      path.style.strokeDasharray = len
      path.style.strokeDashoffset = len
      path.style.setProperty('--l', len)
      path.style.setProperty('--i', seq++)
    })

    // узлы
    nodes.forEach(function (n) {
      const g = document.createElementNS(NS, 'g')
      g.classList.add('m-node')
      if (n.root) g.classList.add('root')

      const r = document.createElementNS(NS, 'rect')
      r.setAttribute('x', n.x)
      r.setAttribute('y', n.y)
      r.setAttribute('width', n.w)
      r.setAttribute('height', n.h)
      r.setAttribute('rx', n.root ? 13 : 11)
      if (!n.root) {
        r.setAttribute('stroke', n.color)
        r.setAttribute('stroke-opacity', '0.55')
      }
      g.appendChild(r)

      const t = document.createElementNS(NS, 'text')
      t.setAttribute('x', n.x + n.w / 2)
      t.setAttribute('y', n.y + n.h / 2 + 0.5)
      t.setAttribute('text-anchor', 'middle')
      t.setAttribute('dominant-baseline', 'central')
      t.setAttribute('font-size', n.root ? rootFs : fs)
      t.textContent = n.t
      g.appendChild(t)

      g.style.setProperty('--i', seq++)
      svg.appendChild(g)
    })
  }

  const heroMapSvg = document.getElementById('heroMap')
  if (heroMapSvg) {
    buildMap(heroMapSvg, {
      t: 'Идея',
      c: [
        { t: 'План', c: [{ t: 'Цели' }, { t: 'Сроки' }] },
        { t: 'Дизайн', c: [{ t: 'Цвета' }, { t: 'Шрифт' }] },
        { t: 'Код', c: [{ t: 'Тесты' }, { t: 'Релиз' }] },
        { t: 'Люди', c: [{ t: 'Команда' }, { t: 'Отзывы' }] }
      ]
    }, { colX: [0, 200, 400], rowGap: 58, nodeH: 40, rootH: 48, fs: 14, rootFs: 16 })
  }

  const appMapSvg = document.getElementById('appMap')
  if (appMapSvg) initInteractiveMap(appMapSvg)

  /* ───────── Очередь сообщений ИИ-чата ───────── */
  const chatmock = document.getElementById('chatmock')
  if (chatmock) {
    const rows = Array.prototype.slice.call(chatmock.querySelectorAll('[data-seq]'))
    if (reduce) {
      rows.forEach(function (r) { r.classList.add('on') })
    } else {
      let i = 0
      let started = false
      let timer = null
      function next () {
        if (i < rows.length) {
          if (i === 5 && rows[4]) rows[4].classList.remove('on')
          rows[i].classList.add('on')
          i++
          timer = setTimeout(next, i === 1 ? 900 : 650)
        } else {
          timer = setTimeout(reset, 3600)
        }
      }
      function reset () {
        rows.forEach(function (r) { r.classList.remove('on') })
        i = 0
        timer = setTimeout(next, 600)
      }
      function start () {
        if (started) return
        started = true
        next()
      }
      if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver(function (entries) {
          entries.forEach(function (e) { if (e.isIntersecting) { start(); io.disconnect() } })
        }, { threshold: 0.3 })
        io.observe(chatmock)
      } else {
        start()
      }
    }
  }

  /* ───────── Частицы-сеть в hero ───────── */
  ;(function initNet () {
    const cv = document.getElementById('net')
    const hero = document.getElementById('hero')
    if (!cv || !hero || reduce) return
    const ctx = cv.getContext('2d')
    if (!ctx) return

    let W = 0
    let H = 0
    let pts = []
    let raf = 0
    let visible = true
    let colors = []
    const pointer = { x: 0, y: 0, active: false }

    function palette () {
      const cs = getComputedStyle(document.documentElement)
      return [
        (cs.getPropertyValue('--amber') || '#d4884a').trim(),
        (cs.getPropertyValue('--teal') || '#5f8f88').trim(),
        (cs.getPropertyValue('--lilac') || '#8b7aa8').trim()
      ]
    }

    function makePt () {
      return {
        x: Math.random() * W,
        y: Math.random() * H,
        vx: (Math.random() - 0.5) * 0.28,
        vy: (Math.random() - 0.5) * 0.28,
        r: 1 + Math.random() * 1.8,
        c: Math.floor(Math.random() * 3)
      }
    }

    function resize () {
      const r = hero.getBoundingClientRect()
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      W = Math.max(300, r.width)
      H = Math.max(300, r.height)
      cv.width = Math.round(W * dpr)
      cv.height = Math.round(H * dpr)
      cv.style.width = W + 'px'
      cv.style.height = H + 'px'
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const n = Math.round(Math.min(84, Math.max(26, (W * H) / 26000)))
      pts = []
      for (let i = 0; i < n; i++) pts.push(makePt())
      colors = palette()
    }

    function draw () {
      ctx.clearRect(0, 0, W, H)

      // движение + лёгкое отталкивание от курсора
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i]
        p.x += p.vx
        p.y += p.vy
        if (p.x < -30) p.x = W + 30
        if (p.x > W + 30) p.x = -30
        if (p.y < -30) p.y = H + 30
        if (p.y > H + 30) p.y = -30
        if (pointer.active) {
          const dx = p.x - pointer.x
          const dy = p.y - pointer.y
          const d2 = dx * dx + dy * dy
          if (d2 < 150 * 150 && d2 > 1) {
            const d = Math.sqrt(d2)
            const f = ((150 - d) / 150) * 0.4
            p.x += (dx / d) * f
            p.y += (dy / d) * f
          }
        }
      }

      // связи
      ctx.lineWidth = 1
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i]
        for (let j = i + 1; j < pts.length; j++) {
          const b = pts[j]
          const dx = a.x - b.x
          const dy = a.y - b.y
          const d2 = dx * dx + dy * dy
          if (d2 < 125 * 125) {
            ctx.globalAlpha = (1 - Math.sqrt(d2) / 125) * 0.16
            ctx.strokeStyle = colors[a.c]
            ctx.beginPath()
            ctx.moveTo(a.x, a.y)
            ctx.lineTo(b.x, b.y)
            ctx.stroke()
          }
        }
      }

      // точки
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i]
        ctx.globalAlpha = 0.6
        ctx.fillStyle = colors[p.c]
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.r, 0, 6.2832)
        ctx.fill()
      }
      ctx.globalAlpha = 1

      raf = requestAnimationFrame(draw)
    }

    function start () {
      if (!raf) raf = requestAnimationFrame(draw)
    }
    function stop () {
      if (raf) cancelAnimationFrame(raf)
      raf = 0
    }

    hero.addEventListener('pointermove', function (e) {
      const r = cv.getBoundingClientRect()
      pointer.x = e.clientX - r.left
      pointer.y = e.clientY - r.top
      pointer.active = true
    })
    hero.addEventListener('pointerleave', function () { pointer.active = false })

    let resizeTimer = null
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer)
      resizeTimer = setTimeout(resize, 150)
    })

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          visible = e.isIntersecting
          if (visible && !document.hidden) start()
          else stop()
        })
      }, { threshold: 0.02 })
      io.observe(hero)
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop()
      else if (visible) start()
    })

    resize()
    start()

    window.__net = {
      recolor: function () { colors = palette() },
      stop: stop
    }
  })()

  /* ───────── Живая карта в окне приложения ───────── */
  function initInteractiveMap (svg) {
    const NS = 'http://www.w3.org/2000/svg'
    const PAL = BRANCH_COLORS
    const FONT = 13.5
    const ROOT_FONT = 15
    const NODE_H = 34
    const ROOT_H = 44
    const COL_W = 240
    const ROW_H = 44
    const PAD = 14

    const svgWrap = svg.parentElement

    let uid = 0
    function mkNode (text, children) { return { id: 'n' + (++uid), text: text, children: children || [] } }

    function makeDefaultSheets () {
      uid = 0
      return [
        { title: 'Запуск', root: mkNode('Запуск MindSheet', [
          mkNode('Дизайн', [mkNode('Цвета'), mkNode('Шрифт')]),
          mkNode('Код', [mkNode('Карта'), mkNode('Тесты'), mkNode('Сборка')]),
          mkNode('Тексты', [mkNode('Сайт'), mkNode('Анонс')]),
          mkNode('Релиз', [mkNode('План'), mkNode('GitHub')])
        ]) },
        { title: 'План', root: mkNode('План недели', [
          mkNode('Сайт', [mkNode('Тексты'), mkNode('Проверка')]),
          mkNode('Приложение', [mkNode('Синхронизация'), mkNode('Тесты')]),
          mkNode('Учёба', [mkNode('Правила'), mkNode('Задачи')])
        ]) },
        { title: 'Идеи', root: mkNode('Идеи', [
          mkNode('ИИ', [mkNode('Агент'), mkNode('Память')]),
          mkNode('Сайт', [mkNode('Анимации'), mkNode('Блог')]),
          mkNode('Мелочи', [mkNode('Темы'), mkNode('Клавиши')])
        ]) }
      ]
    }

    const state = {
      sheets: makeDefaultSheets(),
      active: 0,
      selected: null,
      live: false,
      view: { z: 1, tx: 0, ty: 0 },
      editing: false
    }

    let viewport = null
    let editBox = null
    let drag = null
    let draggedAt = 0

    function goLive () {
      if (state.live) return
      state.live = true
      svg.classList.add('live')
    }

    function textW (s, fs) { return String(s).length * fs * 0.56 + 30 }

    function layout (root) {
      const nodes = []
      const byId = {}
      const links = []
      let leaf = 0

      function walk (n, depth, color, parentRec) {
        const isRoot = depth === 0
        const fs = isRoot ? ROOT_FONT : FONT
        const w = Math.max(52, textW(n.text, fs))
        const h = isRoot ? ROOT_H : NODE_H
        const rec = {
          id: n.id, text: n.text, depth: depth, color: color, root: isRoot,
          x: PAD + depth * COL_W, y: 0, w: w, h: h, parent: parentRec ? parentRec.id : null
        }
        nodes.push(rec)
        byId[rec.id] = rec
        if (parentRec) links.push([parentRec.id, rec.id])
        let cy
        const kids = n.children
        if (!kids.length) {
          cy = leaf * ROW_H
          leaf++
        } else {
          const ys = kids.map(function (ch, i) {
            return walk(ch, depth + 1, depth === 0 ? PAL[i % PAL.length] : color, rec)
          })
          cy = (ys[0] + ys[ys.length - 1]) / 2
        }
        rec.y = cy - h / 2
        return cy
      }
      walk(root, 0, PAL[0], null)

      let minY = Infinity
      let maxY = -Infinity
      let maxX = 0
      for (const rec of nodes) {
        if (rec.y < minY) minY = rec.y
        if (rec.y + rec.h > maxY) maxY = rec.y + rec.h
        if (rec.x + rec.w > maxX) maxX = rec.x + rec.w
      }
      for (const rec of nodes) rec.y += PAD - minY
      return { nodes: nodes, byId: byId, links: links, W: maxX + PAD, H: (maxY - minY) + PAD * 2 }
    }

    function viewTf () {
      const v = state.view
      return 'translate(' + v.tx + ' ' + v.ty + ') scale(' + v.z + ')'
    }

    function applyView () {
      if (viewport) viewport.setAttribute('transform', viewTf())
      const pct = document.getElementById('mfPct')
      if (pct) pct.textContent = Math.round(state.view.z * 100) + '%'
    }

    function zoomBy (f) {
      const v = state.view
      const z = Math.min(1.8, Math.max(0.55, v.z * f))
      if (Math.abs(z - v.z) < 0.0001) return
      const vb = svg.viewBox.baseVal
      const cx = vb ? vb.width / 2 : 0
      const cy = vb ? vb.height / 2 : 0
      v.tx += (v.z - z) * cx
      v.ty += (v.z - z) * cy
      v.z = z
      applyView()
    }

    function nodeInfo (id) {
      const root = state.sheets[state.active].root
      let found = null
      ;(function walk (n, parent) {
        if (found) return
        if (n.id === id) { found = { node: n, parent: parent }; return }
        n.children.forEach(function (ch) { walk(ch, n) })
      })(root, null)
      return found
    }

    function updateChrome () {
      const box = svgWrap ? svgWrap.querySelector('.mock-sheets') : null
      if (box) {
        box.innerHTML = ''
        state.sheets.forEach(function (s, i) {
          const b = document.createElement('button')
          b.type = 'button'
          b.className = 'ms-chip' + (i === state.active ? ' active' : '')
          b.setAttribute('data-sheet', String(i))
          b.textContent = (i + 1) + ' · ' + s.title
          box.appendChild(b)
        })
        const plus = document.createElement('button')
        plus.type = 'button'
        plus.className = 'ms-plus'
        plus.setAttribute('data-sheet', 'add')
        plus.setAttribute('aria-label', 'Новый лист')
        plus.textContent = '+'
        box.appendChild(plus)
      }
      const label = document.getElementById('mfSheet')
      if (label) label.textContent = 'лист ' + (state.active + 1) + ' / ' + state.sheets.length
      const pct = document.getElementById('mfPct')
      if (pct) pct.textContent = Math.round(state.view.z * 100) + '%'
    }

    function render () {
      const sheet = state.sheets[state.active]
      const lay = layout(sheet.root)
      const vbw = Math.max(600, Math.ceil(lay.W))
      const vbh = Math.max(400, Math.ceil(lay.H))
      const ox = (vbw - lay.W) / 2
      const oy = (vbh - lay.H) / 2
      for (const n of lay.nodes) { n.x += ox; n.y += oy }
      svg.setAttribute('viewBox', '0 0 ' + vbw + ' ' + vbh)
      svg.innerHTML = ''

      const vp = document.createElementNS(NS, 'g')
      vp.setAttribute('id', 'miViewport')
      vp.setAttribute('transform', viewTf())
      svg.appendChild(vp)
      viewport = vp

      const hot = {}
      if (state.selected && lay.byId[state.selected]) {
        let cur = lay.byId[state.selected]
        while (cur && cur.parent) { hot[cur.id] = true; cur = lay.byId[cur.parent] }
      }

      let seq = 0
      lay.links.forEach(function (pair) {
        const p = lay.byId[pair[0]]
        const c = lay.byId[pair[1]]
        const x1 = p.x + p.w
        const y1 = p.y + p.h / 2
        const x2 = c.x
        const y2 = c.y + c.h / 2
        const dx = Math.max(30, (x2 - x1) * 0.55)
        const path = document.createElementNS(NS, 'path')
        path.setAttribute('d', 'M' + x1 + ' ' + y1 + ' C' + (x1 + dx) + ' ' + y1 + ' ' + (x2 - dx) + ' ' + y2 + ' ' + x2 + ' ' + y2)
        path.setAttribute('fill', 'none')
        path.setAttribute('stroke', c.color)
        path.setAttribute('stroke-width', '2.2')
        path.setAttribute('stroke-linecap', 'round')
        path.classList.add('mi-link')
        if (hot[c.id]) path.classList.add('hot')
        if (!state.live) {
          const len = path.getTotalLength()
          path.style.strokeDasharray = len
          path.style.strokeDashoffset = len
        }
        path.style.setProperty('--i', seq++)
        vp.appendChild(path)
      })

      lay.nodes.forEach(function (n) {
        const g = document.createElementNS(NS, 'g')
        g.classList.add('mi-node')
        if (n.root) g.classList.add('root')
        if (n.id === state.selected) g.classList.add('sel')
        g.setAttribute('data-id', n.id)
        g.setAttribute('transform', 'translate(' + n.x + ' ' + n.y + ')')

        const r = document.createElementNS(NS, 'rect')
        r.setAttribute('width', n.w)
        r.setAttribute('height', n.h)
        r.setAttribute('rx', n.root ? 12 : 10)
        if (!n.root) {
          r.setAttribute('stroke', n.color)
          r.setAttribute('stroke-opacity', '0.55')
        }
        g.appendChild(r)

        const t = document.createElementNS(NS, 'text')
        t.setAttribute('x', n.w / 2)
        t.setAttribute('y', n.h / 2 + 0.5)
        t.setAttribute('text-anchor', 'middle')
        t.setAttribute('dominant-baseline', 'central')
        t.setAttribute('font-size', n.root ? ROOT_FONT : FONT)
        t.textContent = n.text
        g.appendChild(t)

        // новогодняя пасхалка: узел с именем «Ёлка» становится ёлочкой
        if (NY) {
          const low = String(n.text).trim().toLowerCase()
          if (low === 'ёлка' || low === 'елка') {
            g.classList.add('ny-tree-node')
            const star = document.createElementNS(NS, 'text')
            star.setAttribute('x', n.w - 2)
            star.setAttribute('y', -3)
            star.setAttribute('text-anchor', 'middle')
            star.setAttribute('font-size', '12')
            star.classList.add('mi-star')
            star.textContent = '★'
            g.appendChild(star)
          }
        }

        g.style.setProperty('--i', seq++)
        vp.appendChild(g)
      })

      updateChrome()
    }

    /* выбор и правка */
    function select (id) {
      if (state.selected === id) return
      state.selected = id
      goLive()
      render()
    }

    function addChild () {
      const info = state.selected ? nodeInfo(state.selected) : null
      if (!info) return
      const child = mkNode('Новая тема')
      info.node.children.push(child)
      state.selected = child.id
      goLive()
      render()
      startEdit(child.id)
    }

    function addSibling () {
      const info = state.selected ? nodeInfo(state.selected) : null
      if (!info) return
      if (!info.parent) { addChild(); return }
      const idx = info.parent.children.indexOf(info.node)
      const sib = mkNode('Новая тема')
      info.parent.children.splice(idx + 1, 0, sib)
      state.selected = sib.id
      goLive()
      render()
      startEdit(sib.id)
    }

    function deleteSelected () {
      const info = state.selected ? nodeInfo(state.selected) : null
      if (!info || !info.parent) return
      info.parent.children = info.parent.children.filter(function (c) { return c !== info.node })
      state.selected = info.parent.id
      goLive()
      render()
    }

    function switchSheet (i) {
      if (i === null || i === undefined || isNaN(i)) return
      if (i < 0 || i >= state.sheets.length || i === state.active) return
      state.active = i
      state.selected = null
      state.view = { z: 1, tx: 0, ty: 0 }
      goLive()
      render()
    }

    function addSheet () {
      const n = state.sheets.length + 1
      state.sheets.push({ title: 'Лист ' + n, root: mkNode('Новый лист', []) })
      switchSheet(state.sheets.length - 1)
      const sheet = state.sheets[state.active]
      state.selected = sheet.root.id
      render()
      svg.focus()
    }

    function endEdit (commit) {
      if (!editBox) return
      const box = editBox
      editBox = null
      state.editing = false
      const info = nodeInfo(box.id)
      const val = box.input.value.trim()
      try { box.input.remove() } catch (_) {}
      if (commit && info && val && val !== info.node.text) {
        info.node.text = val
        goLive()
        if (NY) {
          const low = val.trim().toLowerCase()
          if (low === 'ёлка' || low === 'елка') nySay('На карте выросла ёлочка', 2400)
        }
      }
      render()
      svg.focus()
    }

    function startEdit (id) {
      if (state.editing || !id) return
      state.selected = id
      goLive()
      render()
      const g = svg.querySelector('.mi-node[data-id="' + id + '"]')
      const info = nodeInfo(id)
      if (!g || !info || !svgWrap) return
      const gr = g.getBoundingClientRect()
      const wr = svgWrap.getBoundingClientRect()
      const input = document.createElement('input')
      input.className = 'mi-edit'
      input.type = 'text'
      input.value = info.node.text
      input.setAttribute('aria-label', 'Текст темы')
      input.style.left = (gr.left - wr.left) + 'px'
      input.style.top = (gr.top - wr.top) + 'px'
      input.style.width = Math.max(40, gr.width) + 'px'
      input.style.height = Math.max(26, gr.height) + 'px'
      input.style.fontSize = (info.parent ? FONT : ROOT_FONT) + 'px'
      svgWrap.appendChild(input)
      state.editing = true
      editBox = { input: input, id: id }
      input.focus()
      input.select()
      input.addEventListener('keydown', function (ev) {
        ev.stopPropagation()
        if (ev.key === 'Enter') { ev.preventDefault(); endEdit(true) }
        else if (ev.key === 'Escape') { ev.preventDefault(); endEdit(false) }
      })
      input.addEventListener('blur', function () {
        if (editBox && editBox.input === input) endEdit(true)
      })
    }

    /* события: клики по узлам и пустому холсту */
    svg.addEventListener('click', function (ev) {
      if (Date.now() - draggedAt < 100) return
      const g = ev.target.closest ? ev.target.closest('.mi-node') : null
      if (g) {
        if (state.editing) return
        select(g.getAttribute('data-id'))
        svg.focus()
      } else {
        if (state.selected) { state.selected = null; goLive(); render() }
        svg.focus()
      }
    })

    svg.addEventListener('dblclick', function (ev) {
      const g = ev.target.closest ? ev.target.closest('.mi-node') : null
      if (g) startEdit(g.getAttribute('data-id'))
    })

    /* клавиатура (когда карта в фокусе) */
    svg.addEventListener('keydown', function (ev) {
      if (state.editing) return
      if (ev.key === 'Tab') {
        ev.preventDefault()
        if (state.selected) addChild()
      } else if (ev.key === 'Enter') {
        ev.preventDefault()
        if (state.selected) addSibling()
      } else if (ev.key === 'F2') {
        ev.preventDefault()
        if (state.selected) startEdit(state.selected)
      } else if (ev.key === 'Delete' || ev.key === 'Backspace') {
        ev.preventDefault()
        deleteSelected()
      } else if (ev.key === 'Escape') {
        svg.blur()
      }
    })

    /* перетаскивание холста */
    svg.addEventListener('pointerdown', function (ev) {
      if (ev.button !== 0) return
      if (ev.pointerType !== 'mouse' && ev.pointerType !== 'pen') return
      if (ev.target.closest && ev.target.closest('.mi-node')) return
      drag = { x: ev.clientX, y: ev.clientY, tx: state.view.tx, ty: state.view.ty, moved: false }
      try { svg.setPointerCapture(ev.pointerId) } catch (_) {}
    })
    svg.addEventListener('pointermove', function (ev) {
      if (!drag) return
      const dx = ev.clientX - drag.x
      const dy = ev.clientY - drag.y
      if (!drag.moved && Math.abs(dx) + Math.abs(dy) > 4) {
        drag.moved = true
        svg.classList.add('dragging')
      }
      if (!drag.moved) return
      const cr = svg.getBoundingClientRect()
      const vb = svg.viewBox.baseVal
      const k = vb && cr.width ? vb.width / cr.width : 1
      state.view.tx = drag.tx + dx * k
      state.view.ty = drag.ty + dy * k
      if (viewport) viewport.setAttribute('transform', viewTf())
    })
    function endDrag (ev) {
      if (!drag) return
      const wasMoved = drag.moved
      drag = null
      svg.classList.remove('dragging')
      if (ev && ev.pointerId !== undefined) { try { svg.releasePointerCapture(ev.pointerId) } catch (_) {} }
      if (wasMoved) { draggedAt = Date.now(); goLive() }
    }
    svg.addEventListener('pointerup', endDrag)
    svg.addEventListener('pointercancel', function () { drag = null; svg.classList.remove('dragging') })

    /* чипы листов, кнопки масштаба */
    if (svgWrap) {
      const box = svgWrap.querySelector('.mock-sheets')
      if (box) {
        box.addEventListener('click', function (ev) {
          const b = ev.target.closest ? ev.target.closest('button') : null
          if (!b) return
          const d = b.getAttribute('data-sheet')
          if (d === 'add') addSheet()
          else switchSheet(Number(d))
        })
      }
    }
    const zoomBox = document.querySelector('.mf-zoom')
    if (zoomBox) {
      zoomBox.addEventListener('click', function (ev) {
        const b = ev.target.closest ? ev.target.closest('button') : null
        if (!b) return
        if (b.id === 'mfPct') { state.view = { z: 1, tx: 0, ty: 0 }; applyView(); return }
        const d = b.getAttribute('data-zoom')
        if (d === '1') zoomBy(1.15)
        else if (d === '-1') zoomBy(1 / 1.15)
      })
    }

    render()
  }

  /* ═══════════════════════════════════════════════════════════════
     Новогодняя атмосфера и пасхалки.
     Работает только 20 декабря - 15 января или принудительно ?ny=1;
     при ?ny=0 не создаётся ничего.
     ═══════════════════════════════════════════════════════════════ */
  if (NY) initNewYear()

  function initNewYear () {
    const FX_COLORS = ['#f2b378', '#d4884a', '#e8c76a', '#5f8f88', '#7d9668', '#8b7aa8', '#ffffff']
    const BULB_COLORS = ['var(--amber-2)', 'var(--teal)', 'var(--lilac)', 'var(--sage)']

    /* ───────── Тост ───────── */
    const toastEl = document.createElement('div')
    toastEl.className = 'ny-toast'
    toastEl.setAttribute('role', 'status')
    document.body.appendChild(toastEl)
    let toastT = 0
    function toast (text, ms) {
      toastEl.textContent = text
      toastEl.classList.add('on')
      clearTimeout(toastT)
      toastT = setTimeout(function () { toastEl.classList.remove('on') }, ms || 2600)
    }

    /* ───────── Искры и салют (один canvas, самоочистка) ───────── */
    let fx = null
    let fxCtx = null
    let fxRaf = 0
    let fxLast = 0
    let fxW = 0
    let fxH = 0
    let fxStillT = 0
    const fxParts = []

    function fxSize () {
      if (!fx) return
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      fxW = Math.max(1, window.innerWidth)
      fxH = Math.max(1, window.innerHeight)
      fx.width = Math.round(fxW * dpr)
      fx.height = Math.round(fxH * dpr)
      fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    function fxEnsure () {
      if (fx) return
      fx = document.createElement('canvas')
      fx.id = 'nyfx'
      fx.setAttribute('aria-hidden', 'true')
      document.body.appendChild(fx)
      fxCtx = fx.getContext('2d')
      fxSize()
      window.addEventListener('resize', fxSize)
    }
    function fxDot (p) {
      fxCtx.globalAlpha = Math.max(0, Math.min(1, p.life / 22))
      fxCtx.fillStyle = p.c
      fxCtx.beginPath()
      fxCtx.arc(p.x, p.y, Math.max(0.5, p.r), 0, 6.2832)
      fxCtx.fill()
    }
    // reduced-motion: один статичный кадр без анимации
    function fxStill () {
      if (!fxCtx) return
      fxCtx.clearRect(0, 0, fxW, fxH)
      for (let i = 0; i < fxParts.length; i++) fxDot(fxParts[i])
      fxCtx.globalAlpha = 1
      clearTimeout(fxStillT)
      fxStillT = setTimeout(function () {
        fxParts.length = 0
        if (fxCtx) fxCtx.clearRect(0, 0, fxW, fxH)
      }, 700)
    }
    function fxTick (now) {
      if (!fxLast) fxLast = now
      const k = Math.min(2.4, Math.max(0.2, (now - fxLast) / 16.7))
      fxLast = now
      fxCtx.clearRect(0, 0, fxW, fxH)
      for (let i = fxParts.length - 1; i >= 0; i--) {
        const p = fxParts[i]
        p.x += p.vx * k
        p.y += p.vy * k
        p.vy += p.g * k
        const drag = Math.pow(0.986, k)
        p.vx *= drag
        p.vy *= drag
        p.life -= k
        if (p.life <= 0 || p.y > fxH + 40) { fxParts.splice(i, 1); continue }
        fxDot(p)
      }
      fxCtx.globalAlpha = 1
      if (fxParts.length) {
        fxRaf = requestAnimationFrame(fxTick)
      } else {
        fxRaf = 0
        fxLast = 0
        fxCtx.clearRect(0, 0, fxW, fxH)
      }
    }
    function fxBurst (x, y, opts) {
      opts = opts || {}
      fxEnsure()
      const n = opts.n || 28
      const speed = opts.speed || 4.4
      const cols = opts.colors || FX_COLORS
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.2832
        const v = speed * (0.22 + Math.random() * 0.9)
        fxParts.push({
          x: x, y: y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v - (opts.up == null ? 1 : opts.up),
          g: opts.g == null ? 0.075 : opts.g,
          life: (opts.life || 30) + Math.random() * (opts.jitter || 22),
          r: (opts.r || 2) * (0.45 + Math.random() * 0.9),
          c: cols[(Math.random() * cols.length) | 0]
        })
      }
      if (reduce) { fxStill(); return }
      if (!fxRaf) { fxLast = 0; fxRaf = requestAnimationFrame(fxTick) }
    }
    function salute () {
      const w = window.innerWidth
      const h = window.innerHeight
      const spots = [[0.22, 0.32], [0.5, 0.22], [0.78, 0.34], [0.5, 0.42]]
      if (reduce) {
        spots.slice(0, 3).forEach(function (s) {
          fxBurst(w * s[0], h * s[1], { n: 26, speed: 3.4, g: 0.01, colors: FX_COLORS, r: 2.1, life: 40, up: 0 })
        })
        return
      }
      spots.forEach(function (s, i) {
        setTimeout(function () {
          const last = i === spots.length - 1
          fxBurst(
            w * (s[0] + (Math.random() - 0.5) * 0.06),
            h * (s[1] + (Math.random() - 0.5) * 0.05),
            last
              ? { n: 58, speed: 6.2, g: 0.07, colors: FX_COLORS, r: 2.4 }
              : { n: 38, speed: 5, g: 0.065, colors: FX_COLORS, r: 2.2 }
          )
        }, 50 + i * 230)
      })
    }

    /* ───────── Снег: один canvas, до 90 хлопьев, пауза в фоне ───────── */
    const snowCv = document.createElement('canvas')
    snowCv.id = 'snow'
    snowCv.setAttribute('aria-hidden', 'true')
    document.body.insertBefore(snowCv, document.body.firstChild)
    const sctx = snowCv.getContext('2d')
    let SW = 0
    let SH = 0
    let flakes = []
    let snowRaf = 0
    let snowVis = true
    let snowPrev = 0
    let snowResizeT = 0
    let blizzardUntil = 0
    let snowRGB = '255,255,255'

    function snowRecolor () {
      const v = getComputedStyle(root).getPropertyValue('--snow-rgb').trim()
      snowRGB = v || '255,255,255'
      if (reduce) snowStill()
    }
    function snowBuild () {
      const base = Math.round(Math.min(78, Math.max(34, (SW * SH) / 26000)))
      const extra = 36
      flakes = []
      for (let i = 0; i < base + extra; i++) {
        flakes.push({
          x: Math.random() * SW,
          y: Math.random() * SH,
          r: 0.6 + Math.random() * 1.9,
          vy: 0.28 + Math.random() * 0.8,
          vx: -0.12 + Math.random() * 0.34,
          ph: Math.random() * 6.2832,
          sw: 0.12 + Math.random() * 0.42,
          a: 0.28 + Math.random() * 0.55,
          extra: i >= base
        })
      }
    }
    function snowResize () {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      SW = Math.max(300, window.innerWidth)
      SH = Math.max(300, window.innerHeight)
      snowCv.width = Math.round(SW * dpr)
      snowCv.height = Math.round(SH * dpr)
      sctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      snowBuild()
      if (reduce) snowStill()
    }
    function snowIsBlizzard () { return performance.now() < blizzardUntil }
    // reduced-motion: статичные хлопья, без requestAnimationFrame
    function snowStill () {
      const bz = snowIsBlizzard()
      sctx.clearRect(0, 0, SW, SH)
      sctx.fillStyle = 'rgb(' + snowRGB + ')'
      for (let i = 0; i < flakes.length; i++) {
        const p = flakes[i]
        if (p.extra && !bz) continue
        sctx.globalAlpha = Math.min(1, p.a * (bz ? 0.95 : 0.85))
        sctx.beginPath()
        sctx.arc(p.x, p.y, p.r, 0, 6.2832)
        sctx.fill()
      }
      sctx.globalAlpha = 1
    }
    function snowTick (now) {
      if (!snowPrev) snowPrev = now
      const k = Math.min(2.2, Math.max(0.25, (now - snowPrev) / 16.7))
      snowPrev = now
      const bz = snowIsBlizzard()
      const wind = bz ? -1.15 : 0.18
      const speed = bz ? 2.5 : 1
      sctx.clearRect(0, 0, SW, SH)
      sctx.fillStyle = 'rgb(' + snowRGB + ')'
      for (let i = 0; i < flakes.length; i++) {
        const p = flakes[i]
        if (p.extra && !bz) continue
        p.ph += 0.012 * k
        p.x += (p.vx * speed + wind + Math.sin(p.ph) * p.sw) * k
        p.y += p.vy * speed * k
        if (p.y > SH + 8) { p.y = -8; p.x = Math.random() * SW }
        if (p.x < -12) p.x = SW + 12
        else if (p.x > SW + 12) p.x = -12
        sctx.globalAlpha = Math.min(1, p.a * (bz ? 1 : 0.9))
        sctx.beginPath()
        sctx.arc(p.x, p.y, p.r * (bz ? 0.9 : 1), 0, 6.2832)
        sctx.fill()
      }
      sctx.globalAlpha = 1
      snowRaf = requestAnimationFrame(snowTick)
    }
    function snowStart () {
      if (reduce || snowRaf || !snowVis || document.hidden) return
      snowPrev = 0
      snowRaf = requestAnimationFrame(snowTick)
    }
    function snowStop () {
      if (snowRaf) cancelAnimationFrame(snowRaf)
      snowRaf = 0
    }
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          snowVis = e.isIntersecting
          if (snowVis) snowStart()
          else snowStop()
        })
      }, { threshold: 0 })
      io.observe(snowCv)
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) snowStop()
      else snowStart()
    })
    window.addEventListener('resize', function () {
      clearTimeout(snowResizeT)
      snowResizeT = setTimeout(snowResize, 150)
    })
    snowResize()
    snowRecolor()
    snowStart()
    window.__snow = { recolor: snowRecolor, stop: snowStop }

    /* ───────── Гирлянда под шапкой ───────── */
    const bar = document.getElementById('topbar')
    let garland = null
    let garlandT = 0
    function garlandLayout () {
      if (!garland || !bar) return
      const w = bar.clientWidth || window.innerWidth
      const n = Math.max(7, Math.min(22, Math.round(w / 66)))
      const old = garland.querySelectorAll('.ny-bulb')
      for (let i = 0; i < old.length; i++) old[i].remove()
      for (let i = 0; i < n; i++) {
        const t = 0.035 + (i / (n - 1)) * 0.93
        // та же квадратичная кривая, что у нити: M0 1 Q 50 30 100 1
        const y = (1 - t) * (1 - t) * 1 + 2 * t * (1 - t) * 30 + t * t * 1
        const b = document.createElement('i')
        b.className = 'ny-bulb'
        b.style.left = (t * 100).toFixed(2) + '%'
        b.style.top = ((y / 30) * 100).toFixed(2) + '%'
        b.style.setProperty('--c', BULB_COLORS[i % BULB_COLORS.length])
        b.style.setProperty('--t', ((i * 0.37) % 2.2).toFixed(2) + 's')
        garland.appendChild(b)
      }
    }
    if (bar) {
      garland = document.createElement('div')
      garland.className = 'ny-garland'
      garland.setAttribute('aria-hidden', 'true')
      garland.innerHTML = '<svg class="ny-wire" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><path d="M0 1 Q 50 30 100 1" vector-effect="non-scaling-stroke"/></svg>'
      bar.appendChild(garland)
      garlandLayout()
      window.addEventListener('resize', function () {
        clearTimeout(garlandT)
        garlandT = setTimeout(garlandLayout, 150)
      })
    }

    /* ───────── Бейдж «С Новым годом!» и отсчёт дней ───────── */
    function pluralDays (n) {
      const a = n % 10
      const b = n % 100
      if (a === 1 && b !== 11) return n + ' день'
      if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return n + ' дня'
      return n + ' дней'
    }
    function daysToNewYear () {
      const now = new Date()
      if (now.getMonth() === 0) return 0 // после 1 января не показываем
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
      return Math.round((new Date(now.getFullYear() + 1, 0, 1) - today) / 86400000)
    }
    ;(function addChip () {
      const copy = document.querySelector('.hero-copy')
      const facts = copy && copy.querySelector('.facts')
      if (!copy || !facts) return
      const d = daysToNewYear()
      const chip = document.createElement('p')
      chip.className = 'ny-chip'
      chip.innerHTML =
        '<svg class="ny-chip-tree" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5 17 9.5h-3.1l4.1 5.5h-2.8l4.3 5.6H4.5l4.3-5.6H6l4.1-5.5H7L12 2.5Z" fill="currentColor"/><path d="M10.8 20.6h2.4V23h-2.4z" fill="currentColor"/></svg>' +
        '<span>С Новым годом!</span>' +
        (d > 0 ? '<span class="ny-count">· до Нового года ' + pluralDays(d) + '</span>' : '')
      copy.insertBefore(chip, facts)
    })()

    /* ───────── Ёлочка в подвале (и пасхалка с огоньками) ───────── */
    ;(function addFooterTree () {
      const copy = document.querySelector('.foot-copy')
      if (!copy) return
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'ny-tree'
      btn.setAttribute('aria-label', 'Ёлочка')
      btn.innerHTML =
        '<svg viewBox="0 0 40 46" aria-hidden="true">' +
        '<path class="ny-tstar" d="M20 0.8l1.9 4.1 4.4.6-3.2 3.1.8 4.4L20 10.9l-3.9 2.1.8-4.4-3.2-3.1 4.4-.6z"/>' +
        '<path class="ny-tbody" d="M20 12.6 27.6 22h-4.2L30 31.2h-4.6L32 40.4H8l6.6-9.2H10L16.6 22h-4.2z"/>' +
        '<rect class="ny-ttrunk" x="18" y="40.2" width="4" height="4.8" rx="1.2"/>' +
        '<circle class="ny-tdot d1" cx="20" cy="25.4" r="1.7"/>' +
        '<circle class="ny-tdot d2" cx="16.2" cy="33.8" r="1.7"/>' +
        '<circle class="ny-tdot d3" cx="23.8" cy="34.4" r="1.7"/>' +
        '<circle class="ny-tdot d4" cx="20" cy="31" r="1.6"/>' +
        '<circle class="ny-tdot d5" cx="20" cy="38.4" r="1.8"/>' +
        '</svg>'
      copy.appendChild(btn)
      let litT = 0
      btn.addEventListener('click', function () {
        btn.classList.remove('ny-lit')
        void btn.offsetWidth
        btn.classList.add('ny-lit')
        const r = btn.getBoundingClientRect()
        fxBurst(r.left + r.width / 2, r.top + r.height / 3, { n: 16, speed: 2.6, g: 0.04, colors: FX_COLORS, r: 1.8, life: 24 })
        clearTimeout(litT)
        litT = setTimeout(function () { btn.classList.remove('ny-lit') }, 4200)
      })
    })()

    /* ───────── Пасхалка: 5 быстрых кликов по логотипу ───────── */
    const logo = document.querySelector('#topbar .brand-mark')
    let logoTaps = 0
    let logoAt = 0
    if (logo) {
      logo.addEventListener('click', function (ev) {
        const now = Date.now()
        if (now - logoAt > 900) logoTaps = 0
        logoTaps++
        logoAt = now
        if (logoTaps >= 5) {
          logoTaps = 0
          ev.preventDefault()
          ev.stopPropagation()
          salute()
          toast('С Новым годом!', 3200)
        }
      })
    }

    /* ───────── Пасхалка: клик по «∞» в фактах hero ───────── */
    const infDt = Array.prototype.filter.call(document.querySelectorAll('.facts dt'), function (el) {
      return el.textContent.trim() === '∞'
    })[0]
    if (infDt) {
      let infT = 0
      infDt.classList.add('ny-inf')
      infDt.addEventListener('click', function () {
        infDt.classList.add('ny-snowman')
        infDt.textContent = '☃'
        const r = infDt.getBoundingClientRect()
        fxBurst(r.left + r.width / 2, r.top + r.height / 2, { n: 14, speed: 2.2, g: 0.035, colors: ['#ffffff', '#cfe3f5', '#f2b378'], r: 1.7, life: 24, up: 0.4 })
        clearTimeout(infT)
        infT = setTimeout(function () {
          infDt.classList.remove('ny-snowman')
          infDt.textContent = '∞'
        }, 2800)
      })
    }

    /* ───────── Пасхалка: зелёные точки-огоньки ───────── */
    Array.prototype.forEach.call(document.querySelectorAll('.hn-dot, .tip-dot'), function (dot) {
      let dotT = 0
      dot.addEventListener('click', function (ev) {
        ev.preventDefault()
        ev.stopPropagation()
        const r = dot.getBoundingClientRect()
        fxBurst(r.left + r.width / 2, r.top + r.height / 2, { n: 12, speed: 2.2, g: 0.05, colors: ['#f2b378', '#e8c76a', '#5f8f88', '#8b7aa8', '#ffffff'], r: 1.7, life: 22, up: 0.6 })
        dot.classList.remove('ny-ball')
        void dot.offsetWidth
        dot.classList.add('ny-ball')
        clearTimeout(dotT)
        dotT = setTimeout(function () { dot.classList.remove('ny-ball') }, 1800)
      })
    })

    /* ───────── Пасхалка: слово «снег» (и «ура») с клавиатуры ───────── */
    let wordBuf = ''
    let wordAt = 0
    let blizzardT = 0
    function startBlizzard (ms) {
      ms = ms || 10000
      blizzardUntil = performance.now() + ms
      root.classList.add('ny-blizzard')
      clearTimeout(blizzardT)
      blizzardT = setTimeout(function () {
        blizzardUntil = 0
        root.classList.remove('ny-blizzard')
        if (reduce) snowStill()
      }, ms)
      if (reduce) snowStill()
      toast('Метель!', 2600)
    }
    window.addEventListener('keydown', function (ev) {
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return
      const t = ev.target
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return
      if (!ev.key || ev.key.length !== 1) return
      const now = Date.now()
      if (now - wordAt > 1500) wordBuf = ''
      wordAt = now
      wordBuf = (wordBuf + ev.key.toLowerCase()).slice(-10)
      if (wordBuf.slice(-4) === 'снег' || wordBuf.slice(-4) === 'snow') {
        wordBuf = ''
        startBlizzard(10000)
      } else if (wordBuf.slice(-3) === 'ура') {
        wordBuf = ''
        salute()
        toast('Ура! С Новым годом!', 2800)
      }
    })

    window.__ny = { active: true, toast: toast, blizzard: startBlizzard, salute: salute }
  }

  /* ───────── Отсчёт до релиза: 1 января 2027, 12:00 (МСК) ───────── */
  ;(function initCountdown () {
    const timer = document.getElementById('cdTimer')
    if (!timer) return
    const done = document.getElementById('cdDone')
    const target = Date.parse('2027-01-01T12:00:00+03:00')
    const el = {
      d: document.getElementById('cdD'), h: document.getElementById('cdH'),
      m: document.getElementById('cdM'), s: document.getElementById('cdS')
    }
    const lab = {
      d: document.getElementById('cdLd'), h: document.getElementById('cdLh'),
      m: document.getElementById('cdLm'), s: document.getElementById('cdLs')
    }
    const words = {
      d: ['день', 'дня', 'дней'], h: ['час', 'часа', 'часов'],
      m: ['минута', 'минуты', 'минут'], s: ['секунда', 'секунды', 'секунд']
    }
    function plural (n, f) {
      const a = n % 10, b = n % 100
      if (a === 1 && b !== 11) return f[0]
      if (a >= 2 && a <= 4 && (b < 10 || b >= 20)) return f[1]
      return f[2]
    }
    function pad (n) { return n < 10 ? '0' + n : String(n) }
    let iv = null
    function tick () {
      const left = target - Date.now()
      if (left <= 0) {
        if (iv) { clearInterval(iv); iv = null }
        timer.hidden = true
        if (done) done.hidden = false
        return false
      }
      const t = Math.floor(left / 1000)
      const vals = { d: Math.floor(t / 86400), h: Math.floor(t / 3600) % 24, m: Math.floor(t / 60) % 60, s: t % 60 }
      for (const k in vals) {
        el[k].textContent = k === 'd' ? String(vals[k]) : pad(vals[k])
        lab[k].textContent = plural(vals[k], words[k])
      }
      return true
    }
    if (tick()) iv = setInterval(tick, 1000)
  })()

})()

/* ───────── Окно конфликта синхронизации: кнопки решения ───────── */
;(function () {
  const dialog = document.querySelector('.dialog')
  if (!dialog) return
  const btns = dialog.querySelectorAll('.dlg-btn')
  const out = dialog.querySelector('.dlg-result')
  const texts = {
    local: 'Принято. Оставляем версию с этого Mac.',
    remote: 'Принято. Оставляем версию с другого устройства.',
    both: 'Принято. Оставляем обе карты: «Мои инструменты 1» и «Мои инструменты 2».'
  }
  btns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      btns.forEach(function (b) { b.classList.toggle('is-chosen', b === btn) })
      if (out) {
        out.textContent = texts[btn.dataset.choice] || ''
        out.classList.add('show')
      }
    })
  })
})()
