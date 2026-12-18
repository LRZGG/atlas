import { $, tr } from './common.js'

// Never rotate the page independently of the OS and its keyboard.
export const view = {
  get width() {
    return innerWidth
  },
  get height() {
    return innerHeight
  },
  point(e) {
    return { x: e.clientX, y: e.clientY }
  },
}

export function displayControls(notify) {
  const root = document.documentElement
  const full = $('expand'),
    rotate = $('landscape')
  const native = () => document.fullscreenElement || document.webkitFullscreenElement
  const supported = !!(root.requestFullscreen
    ? document.fullscreenEnabled !== false
    : root.webkitRequestFullscreen && document.webkitFullscreenEnabled !== false)
  const installed =
    navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches
  const ios =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  let compact = false,
    auto = !installed,
    orientationLocked = false,
    busy = false
  function state(button, active, label) {
    button.setAttribute('aria-pressed', String(active))
    button.title = label
    button.setAttribute('aria-label', label)
  }
  function update() {
    document.body.classList.toggle('compact', compact)
    $('showUI').hidden = !native()
    state(
      $('showUI'),
      !compact,
      compact ? tr('Afficher les menus', 'Show menus') : tr('Masquer les menus', 'Hide menus'),
    )
    state(
      full,
      compact || !!native(),
      compact || native() ? tr('Quitter le plein écran', 'Exit fullscreen') : tr('Plein écran', 'Fullscreen'),
    )
    state(
      rotate,
      orientationLocked,
      orientationLocked ? tr('Rotation automatique', 'Automatic rotation') : tr('Mode paysage', 'Landscape'),
    )
  }
  function releaseOrientation() {
    if (orientationLocked) {
      try {
        screen.orientation.unlock()
      } catch {}
    }
    orientationLocked = false
    update()
  }
  $('showUI').onclick = () => {
    compact = !compact
    update()
  }
  function changed() {
    compact = !!native()
    if (!compact && orientationLocked) releaseOrientation()
    update()
  }
  async function enter() {
    if (native() || installed) return
    if (root.requestFullscreen && document.fullscreenEnabled !== false)
      await root.requestFullscreen({ navigationUI: 'hide' })
    else if (
      !root.requestFullscreen &&
      root.webkitRequestFullscreen &&
      document.webkitFullscreenEnabled !== false
    )
      await root.webkitRequestFullscreen()
  }
  full.onclick = async () => {
    if (busy) return
    auto = false
    busy = true
    try {
      if (native()) {
        if (document.exitFullscreen) await document.exitFullscreen()
        else document.webkitExitFullscreen()
      } else if (compact) {
        compact = false
        notify('')
      } else {
        try {
          await enter()
        } catch {}
        compact = true
        if (!native() && !installed)
          notify(
            tr('Plein écran indisponible dans ce navigateur.', 'Fullscreen is unavailable in this browser.'),
            7000,
          )
      }
    } finally {
      busy = false
      update()
    }
  }
  async function requestLandscape() {
    if (busy || orientationLocked) return
    busy = true
    auto = false
    try {
      try {
        await enter()
      } catch {}
      if (screen.orientation?.lock) {
        try {
          await screen.orientation.lock('landscape')
          orientationLocked = true
        } catch {
          // The mobile guide stays in portrait until the OS rotates.
        }
      }
    } finally {
      busy = false
      update()
    }
  }
  rotate.onclick = async () => {
    if (orientationLocked) return releaseOrientation()
    await requestLandscape()
    if (innerHeight > innerWidth)
      notify(tr('Tourne ton appareil à l’horizontale.', 'Turn your device sideways.'))
  }
  // Native fullscreen requires a user gesture. Try once on the first direct
  // tap in the room, never on a drag, a menu click or after an explicit exit.
  $('world').addEventListener('roomtap', () => {
    if (!auto) return
    auto = false
    enter().catch(() => {})
  })
  document.addEventListener('fullscreenchange', changed)
  document.addEventListener('webkitfullscreenchange', changed)
  addEventListener('resize', update)
  update()
  return {
    ios,
    installed,
    supported,
    native,
    get locked() {
      return orientationLocked
    },
    releaseOrientation,
    requestLandscape,
    start() {
      auto = false
      if (!installed && !native() && supported) return enter().catch(() => {})
    },
  }
}
