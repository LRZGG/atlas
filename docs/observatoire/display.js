import { $, tr } from './common.js'

// Rendering, hit testing and gestures share the same logical viewport.
// Only rotate the stage while the OS still reports a portrait viewport.
let landscape = false
export const view = {
  get rotated() {
    return landscape && innerWidth < innerHeight
  },
  get width() {
    return this.rotated ? innerHeight : innerWidth
  },
  get height() {
    return this.rotated ? innerWidth : innerHeight
  },
  point(e) {
    return this.rotated ? { x: e.clientY, y: innerWidth - e.clientX } : { x: e.clientX, y: e.clientY }
  },
}

export const installTip = tr(
  'Dans Safari sur iPhone, touche Partager puis « Sur l’écran d’accueil ». Active « Ouvrir comme app web » si proposé, puis lance Unknownpedia depuis son icône.',
  'On iPhone, in Safari, tap Share, then Add to Home Screen. Enable “Open as Web App” if available and launch Unknownpedia from its icon.',
)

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
    document.body.classList.toggle('sideways', view.rotated)
    state(
      full,
      compact || !!native(),
      compact || native() ? tr('Quitter le plein écran', 'Exit fullscreen') : tr('Plein écran', 'Fullscreen'),
    )
    state(
      rotate,
      landscape,
      landscape
        ? tr('Rotation automatique', 'Automatic rotation')
        : tr('Forcer le mode paysage', 'Force landscape'),
    )
  }
  function releaseOrientation() {
    if (orientationLocked) {
      try {
        screen.orientation.unlock()
      } catch {}
    }
    orientationLocked = landscape = false
    dispatchEvent(new Event('resize'))
  }
  $('showUI').onclick = () => {
    compact = !compact
    update()
  }
  function changed() {
    compact = !!native()
    if (!compact && landscape) releaseOrientation()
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
            ios
              ? installTip
              : tr(
                  'Le navigateur limite le plein écran. Les menus sont masqués.',
                  'Fullscreen is unavailable. The menus are hidden.',
                ),
            7000,
          )
      }
    } finally {
      busy = false
      update()
    }
  }
  rotate.onclick = async () => {
    if (busy) return
    auto = false
    if (landscape) {
      notify('')
      return releaseOrientation()
    }
    busy = true
    try {
      try {
        await enter()
      } catch {}
      if (screen.orientation?.lock) {
        try {
          await screen.orientation.lock('landscape')
          orientationLocked = true
        } catch {}
      }
      landscape = true
      dispatchEvent(new Event('resize'))
      if (view.rotated) notify(tr('Tourne ton téléphone vers la gauche.', 'Turn your phone to the left.'))
    } finally {
      busy = false
      update()
    }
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
    get landscape() {
      return landscape
    },
    start(sideways) {
      auto = false
      if (sideways && !landscape) return rotate.onclick()
      if (!installed && !native() && supported) return enter().catch(() => {})
    },
  }
}
