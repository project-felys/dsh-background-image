window.__ModuleLoader__.load({
  id: '@local/background-image',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const PKG = '@local/background-image'
    const NS = 'settings.background-image'
    const PREFS_KEY = 'dsh.background-image.preferences'
    const LEGACY_STRENGTH_KEY = 'dsh.background-image.strength'
    const DB_NAME = 'dsh-background-image'
    const DB_STORE = 'wallpaper'
    const DB_KEY = 'current'
    const MAX_FILE_BYTES = 32 * 1024 * 1024
    const ACCEPTED_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
    const MAX_BLUR = 24
    const FITS = ['cover', 'contain', 'tile']
    const DEFAULT_PREFS = Object.freeze({
      source: 'preset',
      preset: 'cyrene',
      strength: 0.15,
      blur: 0,
      fit: 'cover',
    })

    /**
     * Resolve one artwork shipped in this package's `assets/` directory to a
     * root-relative URL. The version query busts the immutable asset cache when
     * a picture is replaced under the same filename; the fallback keeps this
     * module usable in plain page mocks.
     */
    function assetUrl(file, version) {
      const reference = `plugins/${PKG}/assets/${file}?v=${version}`
      const url = typeof require.asset === 'function' ? require.asset(reference) : reference
      return url.startsWith('/') || /^[a-z][a-z\d+.-]*:/i.test(url) ? url : `/${url}`
    }

    /** Built-in artworks, in display order. The first one is the default. */
    const PRESETS = [
      { id: 'cyrene', art: assetUrl('cyrene.jpg', 'dd4b0bb1') },
      { id: 'elysia', art: assetUrl('elysia.jpg', 'b7c9ead0') },
      { id: 'remielle', art: assetUrl('remielle.jpg', '8ad2975b') },
    ]
    const PRESET_IDS = new Set(PRESETS.map((preset) => preset.id))
    const DEFAULT_ART = PRESETS[0].art

    /**
     * The center column and the Conversation root each paint the base surface
     * over the frame, so the wallpaper would be tinted twice on the right side
     * and look shaded next to the clear sidebar. These rules clear only those
     * large surfaces (and the right column) while the wallpaper is on; cards,
     * fields, and full-screen overlays keep their own fill. The class suffixes
     * are stable per component; if a future Harness renames them, the rules
     * simply stop matching and the previous appearance returns.
     */
    const WALLPAPER_CSS = `
      /* The frame paints its own base surface; the body must not paint a
         second opaque layer over the fixed wallpaper layers. */
      html body {
        background: transparent !important;
      }
      html body::before,
      html body::after {
        content: "";
        position: fixed;
        pointer-events: none;
      }
      html body::before {
        inset: calc(var(--dsh-bg-blur, 0px) * -2 - 4px);
        z-index: -2;
        background-image: var(--dsh-bg-image, none);
        background-position: center center;
        background-size: var(--dsh-bg-size, cover);
        background-repeat: var(--dsh-bg-repeat, no-repeat);
        filter: var(--dsh-bg-filter, none);
      }
      html body::after {
        inset: 0;
        z-index: -1;
        background: var(--dsh-bg-scrim, none);
      }
      [class*="_centerCol"],
      [class*="_rightbarCol"],
      [class*="_root"][data-phase] {
        background: transparent !important;
      }
      /* Pages with a sticky title bar paint it in the base color so scrolled
         content stays readable; over a wallpaper that layer reads as a second,
         darker band. Letting it through keeps one continuous picture. */
      [data-plugin-bar][data-natural]::before {
        background: transparent !important;
      }
    `

    const CSS = `
      .dsh-bg-row {
        display: flex;
        flex-direction: column;
        gap: 12px;
        padding: 16px 0;
        border-bottom: 0.5px solid var(--dsw-alias-border-l2);
      }
      .dsh-bg-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 16px;
      }
      .dsh-bg-heading {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
      }
      .dsh-bg-title {
        font-size: 14px;
        line-height: 22px;
        color: var(--dsw-alias-label-primary);
      }
      .dsh-bg-desc {
        font-size: 12px;
        line-height: 18px;
        color: var(--dsw-alias-label-tertiary);
      }
      .dsh-bg-preview {
        position: relative;
        overflow: hidden;
        flex: 0 0 auto;
        width: 132px;
        height: 76px;
        padding: 0;
        border: 0.5px solid var(--dsw-alias-border-l4);
        border-radius: var(--dsw-radius-l, 8px);
        background-color: var(--dsw-alias-bg-layer-2);
        cursor: pointer;
        transition: border-color 120ms ease, box-shadow 120ms ease;
      }
      .dsh-bg-preview-art,
      .dsh-bg-preview-scrim {
        position: absolute;
        inset: 0;
        pointer-events: none;
      }
      .dsh-bg-preview-art {
        inset: -14px;
        background-position: center center;
      }
      .dsh-bg-preview-scrim {
        background: var(--dsw-alias-bg-base);
      }
      .dsh-bg-preview:hover:not(:disabled) {
        border-color: var(--dsw-alias-border-l3);
      }
      .dsh-bg-preview:disabled {
        cursor: default;
      }
      .dsh-bg-preview.is-dragging {
        border-color: var(--dsw-alias-brand-primary);
        box-shadow: 0 0 0 2px var(--dsw-alias-brand-primary);
      }
      .dsh-bg-presets {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .dsh-bg-preset {
        box-sizing: border-box;
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 3px 10px 3px 3px;
        border: 0.5px solid var(--dsw-alias-border-l4);
        border-radius: 999px;
        corner-shape: round;
        background: transparent;
        font: inherit;
        font-size: 12px;
        line-height: 18px;
        color: var(--dsw-alias-label-primary);
        cursor: pointer;
      }
      .dsh-bg-preset:hover:not(:disabled) {
        background: var(--dsw-alias-interactive-bg-hover);
      }
      .dsh-bg-preset:disabled {
        opacity: 0.55;
        cursor: default;
      }
      .dsh-bg-preset.is-active {
        border-color: var(--dsw-alias-border-selected);
        background: var(--dsw-alias-bg-module-platform);
      }
      .dsh-bg-swatch {
        width: 26px;
        height: 26px;
        border-radius: 50%;
        corner-shape: round;
        background-position: center;
        background-size: cover;
        box-shadow: inset 0 0 0 0.5px rgba(255, 255, 255, 0.18);
      }
      .dsh-bg-controls {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      .dsh-bg-button {
        box-sizing: border-box;
        font: inherit;
        font-size: 12px;
        line-height: 20px;
        padding: 3px 12px;
        color: var(--dsw-alias-label-primary);
        background: transparent;
        border: 0.5px solid var(--dsw-alias-border-l4);
        border-radius: var(--dsw-radius-m, 6px);
        cursor: pointer;
      }
      .dsh-bg-button:hover:not(:disabled) {
        background: var(--dsw-alias-interactive-bg-hover);
      }
      .dsh-bg-button:disabled {
        opacity: 0.45;
        cursor: default;
      }
      .dsh-bg-fields {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-end;
        gap: 16px 24px;
      }
      .dsh-bg-field {
        display: flex;
        flex-direction: column;
        gap: 6px;
        flex: 1 1 180px;
        min-width: 160px;
      }
      .dsh-bg-field-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .dsh-bg-label {
        font-size: 12px;
        line-height: 18px;
        color: var(--dsw-alias-label-secondary);
      }
      .dsh-bg-value {
        font-size: 12px;
        line-height: 18px;
        font-variant-numeric: tabular-nums;
        color: var(--dsw-alias-label-secondary);
      }
      .dsh-bg-range {
        width: 100%;
        margin: 0;
        accent-color: var(--dsw-alias-brand-primary);
        cursor: pointer;
      }
      .dsh-bg-segments {
        display: flex;
        gap: 4px;
        align-self: flex-start;
        padding: 2px;
        border: 0.5px solid var(--dsw-alias-border-l4);
        border-radius: var(--dsw-radius-m, 6px);
      }
      .dsh-bg-segment {
        font: inherit;
        font-size: 12px;
        line-height: 18px;
        padding: 2px 10px;
        border: 0;
        border-radius: calc(var(--dsw-radius-m, 6px) - 2px);
        background: transparent;
        color: var(--dsw-alias-label-secondary);
        cursor: pointer;
      }
      .dsh-bg-segment:hover {
        background: var(--dsw-alias-interactive-bg-hover);
        color: var(--dsw-alias-label-primary);
      }
      .dsh-bg-segment.is-active {
        background: var(--dsw-alias-bg-module-platform);
        color: var(--dsw-alias-label-primary);
        box-shadow: inset 0 0 0 0.5px var(--dsw-alias-border-selected);
      }
      .dsh-bg-error {
        font-size: 12px;
        line-height: 18px;
        color: var(--dsw-alias-state-error-primary);
      }
      .dsh-bg-notice {
        font-size: 12px;
        line-height: 18px;
        color: var(--dsw-alias-state-warn-primary);
      }
      .dsh-bg-hint {
        font-size: 12px;
        line-height: 18px;
        color: var(--dsw-alias-label-tertiary);
      }
      .dsh-bg-file {
        display: none;
      }
      @media (max-width: 560px) {
        .dsh-bg-preview {
          width: 96px;
          height: 56px;
        }
      }
    `

    const DICTS = {
      en: {
        title: 'Background image',
        description: 'Paint a wallpaper behind the interface, then tune how strongly it shows.',
        choose: 'Choose image…',
        chooseLabel: 'Choose, drop, or paste a background image',
        reset: 'Restore defaults',
        resetHint: 'Restores the Cyrene wallpaper, 15% visibility, and the default adjustments. Your image stays available.',
        removeImage: 'Remove image',
        removeHint: 'Deletes the stored image from this browser.',
        presets: 'Wallpaper',
        visibility: 'Visibility',
        blur: 'Blur',
        fit: 'Scaling',
        'fit.cover': 'Fill',
        'fit.contain': 'Fit',
        'fit.tile': 'Tile',
        'preset.cyrene': 'Cyrene',
        'preset.elysia': 'Elysia',
        'preset.remielle': 'Remielle',
        'preset.custom': 'Custom image',
        dropHint: 'Click, drop an image, or paste one here.',
        hint: 'PNG, JPEG, WebP or GIF up to 32 MB. Drop an image anywhere on this row, or paste one while Settings is open; it stays in this browser.',
        invalid: 'Choose a PNG, JPEG, WebP, or GIF image.',
        tooLarge: 'This image is larger than 32 MB.',
        loadFailed: 'This image could not be opened.',
        saving: 'Working…',
        saveFailed: 'Could not save this image in the browser.',
        sessionOnly:
          'The image is applied but could not be stored, so it returns to the default after a reload.',
      },
      zh: {
        title: '背景图片',
        description: '在界面背后铺一张壁纸，再调节它显露的强弱。',
        choose: '选择图片…',
        chooseLabel: '选择、拖入或粘贴一张背景图片',
        reset: '恢复默认',
        resetHint: '恢复「昔涟」壁纸、15% 可见度与其他默认调节；你的图片会保留在“自定义图片”里。',
        removeImage: '删除图片',
        removeHint: '从当前浏览器中删除这张图片。',
        presets: '壁纸',
        visibility: '可见度',
        blur: '模糊',
        fit: '缩放',
        'fit.cover': '铺满',
        'fit.contain': '适应',
        'fit.tile': '平铺',
        'preset.cyrene': '昔涟',
        'preset.elysia': '爱莉希雅',
        'preset.remielle': '蕾米埃尔',
        'preset.custom': '自定义图片',
        dropHint: '可以点这里、拖入图片，或者直接粘贴。',
        hint: '支持 PNG、JPEG、WebP、GIF，最大 32 MB。可以把图片拖到这一行，或在设置面板打开时直接粘贴；图片仅保存在当前浏览器中。',
        invalid: '请选择 PNG、JPEG、WebP 或 GIF 图片。',
        tooLarge: '图片大于 32 MB。',
        loadFailed: '无法打开这张图片。',
        saving: '正在处理…',
        saveFailed: '无法在浏览器中保存这张图片。',
        sessionOnly: '图片已应用，但无法保存到浏览器，刷新后会恢复默认。',
      },
    }

    function clamp(value, min, max, fallback) {
      const number = Number(value)
      if (!Number.isFinite(number)) return fallback
      return Math.min(max, Math.max(min, number))
    }

    /** Confirm the browser can decode the file before storing and applying it. */
    function canDecodeImage(file) {
      if (typeof Image === 'undefined' || typeof URL.createObjectURL !== 'function') {
        return Promise.resolve(true)
      }
      return new Promise((resolve) => {
        const url = URL.createObjectURL(file)
        const image = new Image()
        let settled = false
        const finish = (ok) => {
          if (settled) return
          settled = true
          URL.revokeObjectURL(url)
          resolve(ok)
        }
        image.onload = () => finish(true)
        image.onerror = () => finish(false)
        image.src = url
      })
    }

    function normalizePrefs(input) {
      const raw = input !== null && typeof input === 'object' ? input : {}
      return {
        source: raw.source === 'custom' ? 'custom' : 'preset',
        preset: PRESET_IDS.has(raw.preset) ? raw.preset : DEFAULT_PREFS.preset,
        strength: clamp(raw.strength, 0, 1, DEFAULT_PREFS.strength),
        blur: Math.round(clamp(raw.blur, 0, MAX_BLUR, DEFAULT_PREFS.blur)),
        fit: FITS.includes(raw.fit) ? raw.fit : DEFAULT_PREFS.fit,
      }
    }

    function readPrefs() {
      try {
        const raw = window.localStorage.getItem(PREFS_KEY)
        if (raw !== null) return { prefs: normalizePrefs(JSON.parse(raw)), stored: true }
        const legacy = window.localStorage.getItem(LEGACY_STRENGTH_KEY)
        if (legacy !== null) {
          return { prefs: normalizePrefs({ strength: legacy }), stored: false }
        }
      } catch {
        /* A blocked storage area only loses the preference. */
      }
      return { prefs: normalizePrefs(DEFAULT_PREFS), stored: false }
    }

    function writePrefs(prefs) {
      try {
        window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs))
      } catch {
        /* A blocked storage area only loses the preference. */
      }
    }

    /**
     * Open a fresh connection for one operation. A cached connection must never
     * outlive the operation: closing it here and reusing it later makes every
     * following transaction fail with "database is closed".
     */
    function openDb() {
      if (typeof indexedDB === 'undefined') return Promise.resolve(null)
      return new Promise((resolve) => {
        let request
        try {
          request = indexedDB.open(DB_NAME, 1)
        } catch {
          resolve(null)
          return
        }
        request.onupgradeneeded = () => {
          const db = request.result
          if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE)
        }
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => resolve(null)
      })
    }

    async function readStoredImage() {
      const db = await openDb()
      if (db === null) return null
      return new Promise((resolve) => {
        let settled = false
        const finish = (value) => {
          if (settled) return
          settled = true
          db.close()
          resolve(value)
        }
        let tx
        try {
          tx = db.transaction(DB_STORE, 'readonly')
        } catch {
          finish(null)
          return
        }
        tx.onabort = () => finish(null)
        const request = tx.objectStore(DB_STORE).get(DB_KEY)
        request.onsuccess = () => finish(request.result instanceof Blob ? request.result : null)
        request.onerror = () => finish(null)
      })
    }

    async function storeImage(blob) {
      const db = await openDb()
      if (db === null) throw new Error('IndexedDB is unavailable')
      return new Promise((resolve, reject) => {
        let tx
        try {
          tx = db.transaction(DB_STORE, 'readwrite')
        } catch (cause) {
          db.close()
          reject(cause)
          return
        }
        tx.objectStore(DB_STORE).put(blob, DB_KEY)
        tx.oncomplete = () => {
          db.close()
          resolve()
        }
        tx.onerror = () => {
          const cause = tx.error ?? new Error('IndexedDB write failed')
          db.close()
          reject(cause)
        }
        tx.onabort = () => {
          const cause = tx.error ?? new Error('IndexedDB write aborted')
          db.close()
          reject(cause)
        }
      })
    }

    async function removeImage() {
      const db = await openDb()
      if (db === null) return
      return new Promise((resolve) => {
        let tx
        try {
          tx = db.transaction(DB_STORE, 'readwrite')
        } catch {
          db.close()
          resolve()
          return
        }
        tx.objectStore(DB_STORE).delete(DB_KEY)
        tx.oncomplete = () => {
          db.close()
          resolve()
        }
        tx.onerror = () => {
          db.close()
          resolve()
        }
        tx.onabort = () => {
          db.close()
          resolve()
        }
      })
    }

    function createWallpaper(ctx) {
      const initial = readPrefs()
      let prefs = initial.prefs
      const hadStoredPrefs = initial.stored
      let customUrl = null
      let hasCustom = false
      let applied = null
      let veilTag = null
      let disposed = false
      let actionToken = 0
      const listeners = new Set()

      function emit() {
        for (const listener of [...listeners]) listener()
      }

      function currentImage() {
        if (prefs.source === 'custom' && customUrl !== null) return customUrl
        const preset = PRESETS.find((candidate) => candidate.id === prefs.preset)
        return preset === undefined ? DEFAULT_ART : preset.art
      }

      function isDefault() {
        return (
          prefs.source === 'preset' &&
          prefs.preset === DEFAULT_PREFS.preset &&
          prefs.strength === DEFAULT_PREFS.strength &&
          prefs.blur === DEFAULT_PREFS.blur &&
          prefs.fit === DEFAULT_PREFS.fit
        )
      }

      function syncVeil(on) {
        if (on && veilTag === null) {
          veilTag = document.createElement('style')
          veilTag.dataset.dshBackgroundVeil = ''
          veilTag.textContent = WALLPAPER_CSS
          document.head.appendChild(veilTag)
        } else if (!on && veilTag !== null) {
          veilTag.remove()
          veilTag = null
        }
      }

      function apply() {
        if (disposed) return
        const enabled = prefs.strength > 0
        syncVeil(enabled)
        if (!enabled) {
          if (applied !== null) {
            applied()
            applied = null
          }
          emit()
          return
        }
        const scrimOpacity = 1 - prefs.strength
        const scrimLight = `rgba(249, 250, 251, ${scrimOpacity.toFixed(3)})`
        const scrimDark = `rgba(21, 21, 23, ${scrimOpacity.toFixed(3)})`
        const size = prefs.fit === 'contain' ? 'contain' : prefs.fit === 'tile' ? 'auto' : 'cover'
        const repeat = prefs.fit === 'tile' ? 'repeat' : 'no-repeat'
        const filter = prefs.blur > 0 ? `blur(${prefs.blur}px)` : 'none'
        applied = ctx.theme.overrideTokens(PKG, {
          '--dsw-alias-bg-base': {
            light: 'rgba(249, 250, 251, 0.700)',
            dark: 'rgba(21, 21, 23, 0.560)',
          },
          // The sidebar paints its own translucent fill over the frame; clearing the
          // token lets the wallpaper reach it directly, so the sidebar fades with
          // the same visibility control as the rest of the window.
          '--dsw-specific-sidebar-fill': {
            light: 'transparent',
            dark: 'transparent',
          },
          '--dsh-bg-image': {
            light: `url("${currentImage()}")`,
            dark: `url("${currentImage()}")`,
          },
          '--dsh-bg-scrim': {
            light: `linear-gradient(${scrimLight}, ${scrimLight})`,
            dark: `linear-gradient(${scrimDark}, ${scrimDark})`,
          },
          '--dsh-bg-blur': {
            light: `${prefs.blur}px`,
            dark: `${prefs.blur}px`,
          },
          '--dsh-bg-filter': {
            light: filter,
            dark: filter,
          },
          '--dsh-bg-size': {
            light: size,
            dark: size,
          },
          '--dsh-bg-repeat': {
            light: repeat,
            dark: repeat,
          },
        })
        emit()
      }

      function snapshot() {
        return {
          source: prefs.source,
          preset: prefs.preset,
          strength: prefs.strength,
          blur: prefs.blur,
          fit: prefs.fit,
          image: currentImage(),
          customImage: customUrl,
          hasCustom,
          isDefault: isDefault(),
        }
      }

      function subscribe(listener) {
        listeners.add(listener)
        return () => {
          listeners.delete(listener)
        }
      }

      function update(patch) {
        prefs = normalizePrefs({ ...prefs, ...patch })
        writePrefs(prefs)
        apply()
      }

      async function choose(file) {
        const action = ++actionToken
        let saved = true
        try {
          await storeImage(file)
        } catch (cause) {
          saved = false
          console.error('background image: could not persist the chosen file', cause)
        }
        if (disposed || action !== actionToken) return saved
        const next = URL.createObjectURL(file)
        if (customUrl !== null) URL.revokeObjectURL(customUrl)
        customUrl = next
        hasCustom = true
        prefs = { ...prefs, source: 'custom' }
        writePrefs(prefs)
        apply()
        return saved
      }

      function reset() {
        prefs = { ...DEFAULT_PREFS }
        writePrefs(prefs)
        apply()
      }

      async function removeCustom() {
        const action = ++actionToken
        await removeImage()
        if (disposed || action !== actionToken) return
        if (customUrl !== null) {
          URL.revokeObjectURL(customUrl)
          customUrl = null
        }
        hasCustom = false
        prefs = { ...prefs, source: 'preset' }
        writePrefs(prefs)
        apply()
      }

      function selectPreset(id) {
        if (!PRESET_IDS.has(id)) return
        update({ source: 'preset', preset: id })
      }

      function selectCustom() {
        if (!hasCustom) return
        update({ source: 'custom' })
      }

      ctx.effect(() => {
        const tag = document.createElement('style')
        tag.dataset.dshBackgroundImage = ''
        tag.textContent = CSS
        document.head.appendChild(tag)
        return () => tag.remove()
      })

      ctx.effect(() => () => {
        disposed = true
        if (applied !== null) applied()
        syncVeil(false)
        if (customUrl !== null) URL.revokeObjectURL(customUrl)
      })

      apply()

      const hydrationAction = actionToken
      readStoredImage()
        .then((blob) => {
          if (disposed || actionToken !== hydrationAction) return
          if (blob === null) {
            if (prefs.source === 'custom') {
              prefs = { ...prefs, source: 'preset' }
              writePrefs(prefs)
              apply()
            }
            return
          }
          customUrl = URL.createObjectURL(blob)
          hasCustom = true
          // A stored image from the previous release, or a preference that asks
          // for the custom image, is adopted as the active wallpaper.
          if (!hadStoredPrefs || prefs.source === 'custom') {
            prefs = { ...prefs, source: 'custom' }
            writePrefs(prefs)
            apply()
          } else {
            emit()
          }
        })
        .catch(() => {
          /* The built-in artwork stays in place when stored data cannot be read. */
        })

      return {
        snapshot,
        subscribe,
        choose,
        reset,
        removeCustom,
        selectPreset,
        selectCustom,
        setStrength(value) {
          update({ strength: value })
        },
        setBlur(value) {
          update({ blur: value })
        },
        setFit(value) {
          update({ fit: value })
        },
      }
    }

    function createRow(wallpaper, locale, t) {
      return function BackgroundImageRow() {
        const [, setVersion] = React.useState(0)
        const [error, setError] = React.useState('')
        const [notice, setNotice] = React.useState('')
        const [dragging, setDragging] = React.useState(false)
        const [busy, setBusy] = React.useState(false)
        const inputRef = React.useRef(null)

        React.useEffect(() => {
          const offWallpaper = wallpaper.subscribe(() => setVersion((value) => value + 1))
          const offLocale = locale.subscribe(() => setVersion((value) => value + 1))
          return () => {
            offWallpaper()
            offLocale()
          }
        }, [])

        const applyFile = React.useCallback(
          async (file) => {
            setError('')
            setNotice('')
            if (!ACCEPTED_TYPES.has(file.type)) {
              setError(t('invalid'))
              return
            }
            if (file.size > MAX_FILE_BYTES) {
              setError(t('tooLarge'))
              return
            }
            setBusy(true)
            try {
              if (!(await canDecodeImage(file))) {
                setError(t('loadFailed'))
                return
              }
              const saved = await wallpaper.choose(file)
              setNotice(saved ? '' : t('sessionOnly'))
            } catch (cause) {
              console.error('background image: could not apply the chosen file', cause)
              setError(t('saveFailed'))
            } finally {
              setBusy(false)
            }
          },
          [t],
        )

        React.useEffect(() => {
          const guard = (event) => {
            const types = event.dataTransfer === null ? [] : event.dataTransfer.types
            if (Array.from(types).includes('Files')) event.preventDefault()
          }
          document.addEventListener('dragover', guard)
          document.addEventListener('drop', guard)
          return () => {
            document.removeEventListener('dragover', guard)
            document.removeEventListener('drop', guard)
          }
        }, [])

        React.useEffect(() => {
          const onPaste = (event) => {
            const target = event.target
            if (
              target instanceof HTMLElement &&
              (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
            ) {
              return
            }
            const files = event.clipboardData === null ? null : event.clipboardData.files
            const file = files === null ? null : files[0]
            if (file === null || file === undefined || !ACCEPTED_TYPES.has(file.type)) return
            event.preventDefault()
            void applyFile(file)
          }
          document.addEventListener('paste', onPaste)
          return () => document.removeEventListener('paste', onPaste)
        }, [applyFile])

        const state = wallpaper.snapshot()
        const percent = Math.round(state.strength * 100)

        const openPicker = () => {
          setError('')
          setNotice('')
          if (inputRef.current !== null) inputRef.current.click()
        }

        const onFile = (event) => {
          const input = event.target
          const file = input.files === null ? null : input.files[0]
          input.value = ''
          if (file === null || file === undefined) return
          void applyFile(file)
        }

        const onReset = () => {
          setError('')
          setNotice('')
          wallpaper.reset()
        }

        const onRemove = async () => {
          setError('')
          setNotice('')
          setBusy(true)
          try {
            await wallpaper.removeCustom()
          } catch (cause) {
            console.error('background image: could not remove the stored file', cause)
            setError(t('saveFailed'))
          } finally {
            setBusy(false)
          }
        }

        const onPreset = (id) => {
          setError('')
          setNotice('')
          wallpaper.selectPreset(id)
        }

        const onCustom = () => {
          setError('')
          setNotice('')
          wallpaper.selectCustom()
        }

        return h(
          'div',
          {
            className: 'dsh-bg-row',
            'aria-busy': busy,
            onDragOver: (event) => {
              if (!Array.from(event.dataTransfer.types).includes('Files')) return
              event.preventDefault()
              setDragging(true)
            },
            onDragLeave: (event) => {
              if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return
              setDragging(false)
            },
            onDrop: (event) => {
              event.preventDefault()
              setDragging(false)
              const file = event.dataTransfer.files === null ? null : event.dataTransfer.files[0]
              if (file === null || file === undefined) return
              void applyFile(file)
            },
          },
          h(
            'div',
            { className: 'dsh-bg-head' },
            h(
              'div',
              { className: 'dsh-bg-heading' },
              h('div', { className: 'dsh-bg-title' }, t('title')),
              h('div', { className: 'dsh-bg-desc' }, t('description')),
            ),
            h('button', {
              type: 'button',
              className: `dsh-bg-preview${dragging ? ' is-dragging' : ''}`,
              onClick: openPicker,
              disabled: busy,
              'aria-label': t('chooseLabel'),
              title: t('dropHint'),
            },
              h('span', {
                className: 'dsh-bg-preview-art',
                style: {
                  backgroundImage: `url("${state.image}")`,
                  backgroundSize:
                    state.fit === 'contain' ? 'contain' : state.fit === 'tile' ? '48px auto' : 'cover',
                  backgroundRepeat: state.fit === 'tile' ? 'repeat' : 'no-repeat',
                  filter: state.blur > 0 ? `blur(${Math.max(1, Math.round(state.blur / 2))}px)` : 'none',
                },
                'aria-hidden': true,
              }),
              h('span', {
                className: 'dsh-bg-preview-scrim',
                style: { opacity: String(1 - state.strength) },
                'aria-hidden': true,
              }),
            ),
          ),
          h(
            'div',
            { className: 'dsh-bg-presets', role: 'group', 'aria-label': t('presets') },
            PRESETS.map((preset) =>
              h(
                'button',
                {
                  key: preset.id,
                  type: 'button',
                  className:
                    'dsh-bg-preset' +
                    (state.source === 'preset' && state.preset === preset.id ? ' is-active' : ''),
                  'aria-pressed': state.source === 'preset' && state.preset === preset.id,
                  disabled: busy,
                  onClick: () => onPreset(preset.id),
                },
                h('span', {
                  className: 'dsh-bg-swatch',
                  style: { backgroundImage: `url("${preset.art}")` },
                  'aria-hidden': true,
                }),
                h('span', null, t(`preset.${preset.id}`)),
              ),
            ),
            state.hasCustom
              ? h(
                  'button',
                  {
                    type: 'button',
                    className: 'dsh-bg-preset' + (state.source === 'custom' ? ' is-active' : ''),
                    'aria-pressed': state.source === 'custom',
                    disabled: busy,
                    onClick: onCustom,
                  },
                  h('span', {
                    className: 'dsh-bg-swatch',
                    style: { backgroundImage: `url("${state.customImage}")` },
                    'aria-hidden': true,
                  }),
                  h('span', null, t('preset.custom')),
                )
              : null,
          ),
          h(
            'div',
            { className: 'dsh-bg-controls' },
            h(
              'button',
              { type: 'button', className: 'dsh-bg-button', onClick: openPicker, disabled: busy },
              t('choose'),
            ),
            state.hasCustom
              ? h(
                  'button',
                  {
                    type: 'button',
                    className: 'dsh-bg-button',
                    onClick: onRemove,
                    disabled: busy,
                    title: t('removeHint'),
                  },
                  t('removeImage'),
                )
              : null,
            h(
              'button',
              {
                type: 'button',
                className: 'dsh-bg-button',
                onClick: onReset,
                disabled: state.isDefault || busy,
                title: t('resetHint'),
              },
              t('reset'),
            ),
          ),
          h(
            'div',
            { className: 'dsh-bg-fields' },
            h(
              'label',
              { className: 'dsh-bg-field' },
              h(
                'span',
                { className: 'dsh-bg-field-head' },
                h('span', { className: 'dsh-bg-label' }, t('visibility')),
                h('span', { className: 'dsh-bg-value' }, `${percent}%`),
              ),
              h('input', {
                className: 'dsh-bg-range',
                type: 'range',
                min: 0,
                max: 100,
                step: 1,
                value: String(percent),
                'aria-label': t('visibility'),
                onChange: (event) => wallpaper.setStrength(Number(event.target.value) / 100),
              }),
            ),
            h(
              'label',
              { className: 'dsh-bg-field' },
              h(
                'span',
                { className: 'dsh-bg-field-head' },
                h('span', { className: 'dsh-bg-label' }, t('blur')),
                h('span', { className: 'dsh-bg-value' }, `${state.blur}px`),
              ),
              h('input', {
                className: 'dsh-bg-range',
                type: 'range',
                min: 0,
                max: MAX_BLUR,
                step: 1,
                value: String(state.blur),
                'aria-label': t('blur'),
                onChange: (event) => wallpaper.setBlur(Number(event.target.value)),
              }),
            ),
            h(
              'div',
              { className: 'dsh-bg-field dsh-bg-field-fit' },
              h('span', { className: 'dsh-bg-label' }, t('fit')),
              h(
                'div',
                { className: 'dsh-bg-segments', role: 'group', 'aria-label': t('fit') },
                FITS.map((fit) =>
                  h(
                    'button',
                    {
                      key: fit,
                      type: 'button',
                      className: 'dsh-bg-segment' + (state.fit === fit ? ' is-active' : ''),
                      'aria-pressed': state.fit === fit,
                      onClick: () => wallpaper.setFit(fit),
                    },
                    t(`fit.${fit}`),
                  ),
                ),
              ),
            ),
          ),
          error === '' ? null : h('div', { className: 'dsh-bg-error', role: 'alert' }, error),
          notice === '' ? null : h('div', { className: 'dsh-bg-notice', role: 'status' }, notice),
          busy ? h('div', { className: 'dsh-bg-hint', role: 'status' }, t('saving')) : null,
          h('div', { className: 'dsh-bg-hint' }, t('hint')),
          h('input', {
            ref: inputRef,
            className: 'dsh-bg-file',
            type: 'file',
            accept: 'image/png,image/jpeg,image/webp,image/gif',
            tabIndex: -1,
            'aria-hidden': true,
            disabled: busy,
            onChange: onFile,
          }),
        )
      }
    }

    return {
      name: PKG,
      inject: ['slots', 'theme', 'locale'],
      apply(ctx) {
        ctx.effect(() => {
          const offZh = ctx.locale.register(NS, 'zh', DICTS.zh)
          const offEn = ctx.locale.register(NS, 'en', DICTS.en)
          return () => {
            offZh()
            offEn()
          }
        })

        const t = ctx.locale.bind(NS)
        const wallpaper = createWallpaper(ctx)
        const Row = createRow(wallpaper, ctx.locale, t)

        ctx.slots.inject('settings.general.item', () =>
          ctx.slots.register(
            {
              name: 'settings.general.item',
              id: 'background-image',
              order: 13,
            },
            Row,
          ),
        )
      },
    }
  },
})
