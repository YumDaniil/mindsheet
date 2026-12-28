/* ═══════════════════════════════════════════════════════════════
   MindSheet — сайт-презентация · script.js
   Тема, прелоадер, reveal, 3D-наклон, карты на SVG, частицы,
   очередь сообщений ИИ-чата, счётчики.
   Без внешних библиотек.
   ═══════════════════════════════════════════════════════════════ */
(function () {
  'use strict'

  const root = document.documentElement
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduce) root.classList.add('reduce')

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
    // страховка: если что-то пойдёт не так — не держим экран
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

  /* ───────── Прогресс прокрутки + шапка ───────── */
  const progress = document.getElementById('progress')
  const topbar = document.getElementById('topbar')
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
      scrollTick = false
    })
  }
  window.addEventListener('scroll', onScroll, { passive: true })
  onScroll()

  /* ───────── Tilt + подсветка карточек ───────── */
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches
  if (canHover && !reduce) {
    const tiltEls = document.querySelectorAll('[data-tilt]')
    tiltEls.forEach(function (el) {
      const MAX = 6
      el.addEventListener('pointermove', function (ev) {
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
  if (appMapSvg) {
    buildMap(appMapSvg, {
      t: 'Запуск MindSheet',
      c: [
        { t: 'Дизайн', c: [{ t: 'Цвета' }, { t: 'Шрифт' }] },
        { t: 'Код', c: [{ t: 'Карта' }, { t: 'Тесты' }, { t: 'Сборка' }] },
        { t: 'Тексты', c: [{ t: 'Сайт' }, { t: 'Анонс' }] },
        { t: 'Релиз', c: [{ t: 'План' }, { t: 'GitHub' }] }
      ]
    }, { colX: [0, 250, 520], rowGap: 46, nodeH: 36, rootH: 46, fs: 13.5, rootFs: 15, pad: 12 })
  }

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
})()
