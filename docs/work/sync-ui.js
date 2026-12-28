// MindSheet 2.32 — окно конфликта карты (ПЛАН-v2.32-клиент §7).
//
// Показывается поверх приложения, когда после синхронизации есть конфликты:
// две миниатюры (renderThumb) — этот Mac и другой Mac, три кнопки решения.
// «Оставить обе карты» — основная (primary, фокус по умолчанию).
// Несколько конфликтов — по одному: после решения открывается следующий.
//
// Модуль сам создаёт разметку и стили (один файл), подключается из router.js.

import { renderThumb } from './thumbnails.js'

const STYLE_ID = 'sync-conflict-style'

const CSS = `
.sync-conflict[hidden] { display: none !important; }
.sync-conflict {
  position: fixed; inset: 0; z-index: 140;
  display: flex; align-items: center; justify-content: center;
  padding: 24px;
}
.sync-conflict-scrim {
  position: absolute; inset: 0;
  background: rgba(15, 14, 12, .42);
  -webkit-backdrop-filter: blur(2px); backdrop-filter: blur(2px);
}
.sync-conflict-card {
  position: relative; z-index: 1;
  width: min(600px, calc(100vw - 48px));
  max-height: calc(100vh - 48px); overflow: auto;
  background: var(--panel, #fbfaf7); color: var(--ink, #2a2723);
  border: 1px solid var(--line, #e5e0d7);
  border-radius: 16px;
  box-shadow: 0 24px 64px rgba(0, 0, 0, .28);
  padding: 24px 24px 20px;
  font-family: var(--font-body, -apple-system, BlinkMacSystemFont, sans-serif);
  animation: sync-conflict-in .18s ease-out;
}
@keyframes sync-conflict-in {
  from { opacity: 0; transform: translateY(8px) scale(.985); }
  to { opacity: 1; transform: none; }
}
.sync-conflict-close {
  position: absolute; top: 12px; right: 12px;
  width: 30px; height: 30px; padding: 0;
  display: inline-flex; align-items: center; justify-content: center;
  border: 1px solid transparent; border-radius: 8px;
  background: transparent; color: var(--ink-2, #6f6a61);
  font: inherit; font-size: 16px; line-height: 1; cursor: pointer;
}
.sync-conflict-close:hover { background: var(--panel-2, #f1ede5); color: var(--ink, #2a2723); }
.sync-conflict-close:focus-visible { outline: 2px solid var(--amber, #c98a4b); outline-offset: 2px; }
.sync-conflict-title {
  margin: 0 32px 18px 0;
  font-size: 16px; font-weight: 600; line-height: 1.35;
  color: var(--ink, #2a2723);
}
.sync-conflict-cols {
  display: grid; grid-template-columns: 1fr 1fr; gap: 16px;
  margin-bottom: 16px;
}
.sync-conflict-col { min-width: 0; }
.sync-conflict-thumb {
  display: flex; align-items: center; justify-content: center;
  min-height: 112px; padding: 10px;
  background: var(--panel-2, #f1ede5);
  border: 1px solid var(--line, #e5e0d7);
  border-radius: 10px;
}
.sync-conflict-thumb canvas {
  width: 184px; height: 92px; max-width: 100%;
  display: block;
}
.sync-conflict-cap {
  margin-top: 8px;
  font-size: 12px; line-height: 1.35;
  color: var(--ink-2, #6f6a61);
  overflow-wrap: anywhere;
}
.sync-conflict-note {
  margin: 0 0 10px;
  font-size: 12px; line-height: 1.4;
  color: var(--ink-2, #6f6a61);
}
.sync-conflict-actions {
  display: flex; flex-wrap: wrap; gap: 10px; align-items: center;
}
.sync-conflict-actions .btn { height: 34px; }
.sync-conflict-msg {
  margin: 10px 0 0; min-height: 16px;
  font-size: 12px; line-height: 1.4;
  color: var(--danger, #b4573f);
}
`

function ensureStyles () {
  if (document.getElementById(STYLE_ID)) return
  const st = document.createElement('style')
  st.id = STYLE_ID
  st.textContent = CSS
  document.head.appendChild(st)
}

function fmtDate (ms) {
  if (!ms) return '—'
  try {
    const d = new Date(ms)
    const date = d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' })
    const time = d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
    return date + ', ' + time
  } catch (_) {
    return ''
  }
}

function buildModal () {
  const root = document.createElement('div')
  root.id = 'sync-conflict'
  root.className = 'sync-conflict'
  root.hidden = true
  root.innerHTML = [
    '<div class="sync-conflict-scrim" data-sync-close></div>',
    '<div class="sync-conflict-card" role="dialog" aria-modal="true" aria-labelledby="sync-conflict-title">',
    '  <button type="button" class="sync-conflict-close" id="sync-conflict-close" aria-label="Закрыть" data-sync-close>✕</button>',
    '  <h2 class="sync-conflict-title" id="sync-conflict-title"></h2>',
    '  <div class="sync-conflict-cols">',
    '    <div class="sync-conflict-col">',
    '      <div class="sync-conflict-thumb"><canvas id="sync-thumb-local" width="184" height="92" aria-label="Карта на этом Mac"></canvas></div>',
    '      <div class="sync-conflict-cap" id="sync-cap-local"></div>',
    '    </div>',
    '    <div class="sync-conflict-col">',
    '      <div class="sync-conflict-thumb"><canvas id="sync-thumb-remote" width="184" height="92" aria-label="Карта на другом Mac"></canvas></div>',
    '      <div class="sync-conflict-cap" id="sync-cap-remote"></div>',
    '    </div>',
    '  </div>',
    '  <p class="sync-conflict-note" id="sync-conflict-note"></p>',
    '  <div class="sync-conflict-actions">',
    '    <button type="button" class="btn" id="sync-choice-local">Оставить с этого Mac</button>',
    '    <button type="button" class="btn" id="sync-choice-remote">Оставить с другого Mac</button>',
    '    <button type="button" class="btn btn-primary" id="sync-choice-both">Оставить обе карты</button>',
    '  </div>',
    '  <p class="sync-conflict-msg" id="sync-conflict-msg" role="status" aria-live="polite"></p>',
    '</div>'
  ].join('')
  document.body.appendChild(root)
  return root
}

/**
 * @param {object} [opts]
 *   toast(msg) — необязательная заметка для пользователя
 * @returns {{open:Function, openNext:Function, close:Function, isOpen:Function}}
 */
export function initSyncUI (opts = {}) {
  if (typeof window !== 'undefined' && window.__syncUI) return window.__syncUI
  const api = typeof window !== 'undefined' && window.prismShell && window.prismShell.sync
    ? window.prismShell.sync
    : null
  if (!api) {
    const noop = { open () {}, openNext () {}, close () {}, isOpen: () => false }
    if (typeof window !== 'undefined') window.__syncUI = noop
    return noop
  }

  ensureStyles()
  const root = document.getElementById('sync-conflict') || buildModal()
  const $ = id => root.querySelector('#' + id)
  const elTitle = $('sync-conflict-title')
  const elCapLocal = $('sync-cap-local')
  const elCapRemote = $('sync-cap-remote')
  const elNote = $('sync-conflict-note')
  const elMsg = $('sync-conflict-msg')
  const cLocal = $('sync-thumb-local')
  const cRemote = $('sync-thumb-remote')
  const btnLocal = $('sync-choice-local')
  const btnRemote = $('sync-choice-remote')
  const btnBoth = $('sync-choice-both')
  const buttons = [btnLocal, btnRemote, btnBoth]

  let current = null // { id, preview }
  let busy = false

  function isOpen () {
    return !root.hidden
  }

  function setMsg (text) {
    elMsg.textContent = text || ''
  }

  function setButtonsDisabled (on) {
    for (const b of buttons) if (b) b.disabled = !!on
  }

  function close () {
    root.hidden = true
    current = null
    busy = false
    setMsg('')
    setButtonsDisabled(false)
  }

  function paint (pv) {
    elTitle.textContent = 'Карта „' + (pv.title || '') + '“ изменена на двух Mac'
    const remoteName = pv.remoteDeviceName || 'Другой Mac'
    elCapLocal.textContent = 'Этот Mac · ' + fmtDate(pv.localAt)
    elCapRemote.textContent = remoteName + ' · ' + fmtDate(pv.remoteAt)
    const names = pv.names || { local: (pv.title || 'Карта') + ' 1', remote: (pv.title || 'Карта') + ' 2' }
    elNote.textContent = 'Будут созданы: „' + names.local + '“ и „' + names.remote + '“'
    requestAnimationFrame(() => {
      try { renderThumb(cLocal, pv.localData) } catch (_) {}
      try { renderThumb(cRemote, pv.remoteData) } catch (_) {}
    })
  }

  async function showConflict (id) {
    let pv
    try {
      pv = await api.conflictPreview(id)
    } catch (err) {
      pv = { ok: false, message: String((err && err.message) || err) }
    }
    if (!pv || !pv.ok) {
      busy = false
      const msg = (pv && (pv.message || pv.error)) || 'не удалось открыть конфликт'
      if (typeof opts.toast === 'function') { try { opts.toast('Конфликт: ' + msg) } catch (_) {} }
      return
    }
    current = { id, preview: pv }
    paint(pv)
    setMsg('')
    setButtonsDisabled(false)
    root.hidden = false
    busy = false
    requestAnimationFrame(() => {
      try { btnBoth.focus() } catch (_) {}
    })
  }

  async function openNext () {
    if (isOpen() || busy) return
    busy = true
    let list
    try {
      list = await api.conflicts()
    } catch (err) {
      busy = false
      return
    }
    const items = (list && Array.isArray(list.items)) ? list.items : []
    if (!items.length) { busy = false; return }
    await showConflict(items[0].id)
  }

  async function choose (choice) {
    if (!current || busy) return
    busy = true
    setMsg('')
    setButtonsDisabled(true)
    let res
    try {
      res = await api.resolve(current.id, choice)
    } catch (err) {
      res = { ok: false, message: String((err && err.message) || err) }
    }
    if (res && res.ok) {
      root.hidden = true
      current = null
      busy = false
      setButtonsDisabled(false)
      // Следующий конфликт — по одному.
      setTimeout(() => { openNext() }, 180)
      return
    }
    busy = false
    setButtonsDisabled(false)
    setMsg((res && (res.message || res.error)) || 'не удалось сохранить выбор')
  }

  root.addEventListener('click', ev => {
    const t = ev.target
    if (t && t.closest && t.closest('[data-sync-close]')) { close(); return }
    if (t && t.closest && t.closest('#sync-choice-local')) { choose('local'); return }
    if (t && t.closest && t.closest('#sync-choice-remote')) { choose('remote'); return }
    if (t && t.closest && t.closest('#sync-choice-both')) { choose('both'); return }
  })

  document.addEventListener('keydown', ev => {
    if (!isOpen()) return
    if (ev.key === 'Escape') {
      ev.preventDefault()
      ev.stopPropagation()
      close()
    }
  }, true)

  api.onChanged(st => {
    if (!st || typeof st !== 'object') return
    if (!st.conflicts) return
    if (isOpen() || busy) return
    // Окно, закрытое крестиком, не исчезает насовсем: при следующей
    // синхронизации/старте (новом sync:changed с конфликтами) оно откроется снова.
    openNext()
  })

  // На старте: если конфликты уже накопились — показать окно.
  try {
    Promise.resolve(api.status()).then(st => {
      if (st && st.conflicts > 0) setTimeout(() => openNext(), 350)
    }).catch(() => {})
  } catch (_) {}

  const ui = {
    open: () => openNext(),
    openNext,
    close,
    isOpen
  }
  window.__syncUI = ui
  return ui
}

export default initSyncUI
