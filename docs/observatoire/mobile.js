import { plans } from './galleries.js'
import { $, esc, get, set, tr } from './common.js'

const tourKey = 'mobileTour2'
const paths = {
  share: 'M12 15V2m-5 5 5-5 5 5M6 10H3v12h18V10h-3',
  more: 'M5 9l7 7 7-7M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
  menu: 'M3 5h18M3 12h18M3 19h18',
  dots: 'M11 5h2v1h-2zM11 12h2v1h-2zM11 19h2v1h-2z',
  phone: 'M3 6h18v12H3zM17 10v4',
  lock: 'M8 11h8v7H8zM10 11V9a2 2 0 0 1 4 0v2M4 6a10 10 0 1 1-2 6M4 2v5h5',
  add: 'M3 3h18v18H3zM12 7v10M7 12h10',
  launch: 'M3 11 12 3l9 8M5 10v11h14V10M10 21v-7h4v7',
  walk: 'M12 2v20M2 12h20M8 6l4-4 4 4M8 18l4 4 4-4M6 8l-4 4 4 4M18 8l4 4-4 4',
  look: 'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  gem: 'M12 3 21 12 12 21 3 12Z',
}
function row(icon, text) {
  return `<li><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[icon]}"/></svg><span>${text}</span></li>`
}
function action(id, text, cls = '') {
  return `<button data-mobile="${id}" class="${cls}">${esc(text)}</button>`
}
export function mobileControls(display, pause, hallPlan) {
  const dialog = $('mobile')
  const compact = matchMedia(
    '(pointer: coarse), (max-width: 760px), (max-width: 1050px) and (max-height: 520px)',
  )
  const enabled = () =>
    compact.matches || (navigator.maxTouchPoints > 0 && /iPhone|iPad|Android/.test(navigator.userAgent))
  const ua = navigator.userAgent
  const samsungBrowser = /SamsungBrowser/i.test(ua)
  const galaxy = samsungBrowser || /SM-|SAMSUNG/i.test(ua)
  const android = /Android/i.test(ua)
  const chrome = android && /Chrome\//.test(ua) && !/SamsungBrowser|EdgA|OPR|; wv|YaBrowser|Vivaldi/.test(ua)
  const safari = display.ios && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua)
  let needsInstall = !display.installed && (display.ios || samsungBrowser || chrome)
  let installPrompt
  addEventListener('beforeinstallprompt', (event) => {
    if (!needsInstall || display.ios) return
    event.preventDefault()
    installPrompt = event
    if (dialog.open && (page === 'intro' || page === 'install')) install(page === 'intro')
  })
  addEventListener('appinstalled', () => {
    installPrompt = null
    needsInstall = false
    if (dialog.open && page === 'intro') gestures()
  })
  let page, wide
  function adapt() {
    document.body.classList.toggle('mobile', enabled())
    $('mobileMenu').hidden = !enabled()
    if (!enabled()) {
      $('years').classList.remove('visible')
      if (dialog.open) close()
    }
  }
  function close() {
    dialog.close()
    pause(false)
  }
  function show(key, title, body, footer = '') {
    $('years').classList.remove('visible')
    const tour = key === 'intro' || key === 'gestures'
    page = key
    const step = tour && needsInstall ? (key === 'intro' ? ' · 1/2' : ' · 2/2') : ''
    dialog.innerHTML = `<div class="mobileBar"><span>Unknownpedia${step}</span>${action('close', tour ? tr('Passer', 'Skip') : tr('Fermer', 'Close'), 'quiet')}</div>
      <h1 id="mobileTitle" tabindex="-1">${esc(title)}</h1>${body}
      <div class="mobileActions">${footer}</div>`
    if (!dialog.open) {
      pause(true)
      dialog.showModal()
    }
    $('mobileTitle').focus({ preventScroll: true })
    dialog.scrollTop = 0
  }
  function install(tour) {
    const title = display.ios
      ? tr('Sans les barres de Safari', 'Hide the Safari bars')
      : tr('Ajouter à l’écran d’accueil', 'Add to Home screen')
    let steps
    if (display.ios) {
      steps =
        row(
          'share',
          (safari ? '' : tr('Ouvre cette page dans Safari. ', 'Open this page in Safari. ')) +
            tr(
              'Touche <b>Partager</b> dans Safari, via le menu de la page si besoin.',
              'Tap <b>Share</b> in Safari, using the page menu if needed.',
            ),
        ) +
        row(
          'more',
          tr(
            'En bas à droite, touche <b>En voir plus</b> si cette flèche apparaît.',
            'At the bottom right, tap <b>View More</b> if you see this arrow.',
          ),
        ) +
        row(
          'add',
          tr(
            'Touche <b>Sur l’écran d’accueil</b> à côté du signe <b>+</b>. Active <b>Ouvrir comme app web</b> si proposé.',
            'Tap <b>Add to Home Screen</b> beside the <b>+</b>. Turn on <b>Open as Web App</b> if offered.',
          ),
        ) +
        row(
          'launch',
          tr(
            'Touche <b>Ajouter</b>, puis lance <b>Unknownpedia</b> depuis son icône.',
            'Tap <b>Add</b>, then launch <b>Unknownpedia</b> from its icon.',
          ),
        )
    } else if (installPrompt) {
      steps = row(
        'add',
        tr(
          'Touche <b>Installer</b> puis confirme dans la fenêtre du navigateur.',
          'Tap <b>Install</b> and confirm in your browser.',
        ),
      )
    } else {
      steps = samsungBrowser
        ? row(
            'menu',
            tr(
              'Dans <b>Samsung Internet</b>, ouvre le menu à trois traits.',
              'Open the three-line menu in <b>Samsung Internet</b>.',
            ),
          ) +
          row(
            'add',
            tr(
              'Touche <b>Ajouter la page à</b>, puis <b>Écran d’accueil</b>.',
              'Tap <b>Add page to</b>, then <b>Home screen</b>.',
            ),
          )
        : row(
            'dots',
            tr(
              'Dans <b>Chrome</b>, ouvre le menu à trois points en haut à droite.',
              'Open the three-dot menu at the top right of <b>Chrome</b>.',
            ),
          ) +
          row(
            'add',
            tr(
              'Choisis <b>Ajouter à l’écran d’accueil</b>, puis <b>Installer</b> ou <b>Créer un raccourci</b>.',
              'Choose <b>Add to Home screen</b>, then <b>Install</b> or <b>Create shortcut</b>.',
            ),
          )
      steps += row(
        'launch',
        tr(
          'Confirme et ouvre <b>Unknownpedia</b> depuis son icône.',
          'Confirm and open <b>Unknownpedia</b> from its icon.',
        ),
      )
    }
    const next = tour
      ? action(
          'gestures',
          tr('Continuer sans installer', 'Continue without installing'),
          installPrompt ? '' : 'primary',
        )
      : action('settings', tr('Retour aux réglages', 'Back to settings'))
    show(
      tour ? 'intro' : 'install',
      title,
      '<ol class="installSteps">' + steps + '</ol>',
      (installPrompt ? action('prompt', tr('Installer', 'Install'), 'primary') : '') + next,
    )
  }
  async function promptInstall() {
    const prompt = installPrompt
    if (!prompt) return
    installPrompt = null
    try {
      await prompt.prompt()
      await prompt.userChoice
    } catch {}
    if (!dialog.open) return
    if (page === 'intro') gestures()
    else if (page === 'install') settings()
  }
  function waitForRotation() {
    const unlock = display.ios
      ? tr(
          'Si rien ne bouge, ouvre le <b>Centre de contrôle</b>. Touche le <b>cadenas avec une flèche</b> s’il est rouge, puis reviens ici.',
          'If nothing moves, open <b>Control Center</b>. Tap the <b>lock with an arrow</b> if it is red, then return here.',
        )
      : galaxy
        ? tr(
            'Si rien ne bouge, balaie depuis le haut pour ouvrir les raccourcis. Touche <b>Portrait</b> pour activer <b>Rotation auto</b>.',
            'If nothing moves, swipe down to open Quick Settings. Tap <b>Portrait</b> to turn on <b>Auto rotate</b>.',
          )
        : tr(
            'Si rien ne bouge, active la <b>rotation automatique</b> dans les réglages rapides de ton appareil.',
            'If nothing moves, turn on <b>Auto-rotate</b> in your device’s quick settings.',
          )
    show(
      'turn',
      tr('Tourne ton écran', 'Turn your screen'),
      '<ol class="turnSteps">' +
        row(
          'phone',
          tr(
            'Tiens ton appareil <b>à l’horizontale</b>. Le clavier suivra l’orientation du système.',
            'Hold your device <b>sideways</b>. The keyboard follows the system orientation.',
          ),
        ) +
        row('lock', unlock) +
        '</ol><p>' +
        tr('La visite reprend dès que l’écran pivote.', 'Your visit resumes as soon as the screen turns.') +
        '</p>',
      action('close', tr('Rester en portrait', 'Stay in portrait'), 'primary'),
    )
  }
  async function landscape() {
    dismiss()
    if (display.locked) return display.releaseOrientation()
    await display.requestLandscape()
    if (innerHeight > innerWidth && enabled() && !document.querySelector('dialog[open]') && !$('ui').inert)
      waitForRotation()
  }
  function gestures() {
    wide = innerWidth >= innerHeight
    const fullscreen = display.supported && !display.installed && !display.native()
    show(
      'gestures',
      tr('Explorer la bibliothèque', 'Explore the library'),
      '<ol>' +
        row(
          'walk',
          tr(
            'Glisse <b>en bas à gauche</b> pour marcher. Relâche pour t’arrêter.',
            'Drag at the <b>bottom left</b> to walk. Release to stop.',
          ),
        ) +
        row(
          'look',
          tr(
            'Glisse <b>à droite</b> pour regarder autour de toi.',
            'Drag on the <b>right</b> to look around.',
          ),
        ) +
        row(
          'gem',
          tr(
            'Avance sur le verre, puis touche une <b>région</b> ou un <b>anneau doré</b>. Touche une échelle pour changer d’étage.',
            'Walk onto the glass, then tap a <b>region</b> or a <b>gold ring</b>. Tap a ladder to change floors.',
          ),
        ) +
        '</ol>' +
        '<p>' +
        (fullscreen ? tr('Plein écran si possible. ', 'Fullscreen if available. ') : '') +
        tr('Retrouve les commandes dans Menu.', 'Find controls in Menu.') +
        '</p>',
      wide
        ? action('play', tr('Commencer', 'Start'), 'primary')
        : action('rotate', tr('Mode paysage', 'Landscape'), 'primary') +
            action('play', tr('Mode portrait', 'Portrait')),
    )
  }
  function tour() {
    if (needsInstall) install(true)
    else gestures()
  }
  function sizeControls() {
    const current = hallPlan()
    if (!current) return ''
    const label = tr('Taille de la salle', 'Hall size')
    return (
      '<fieldset class="hallSizes"><legend>' +
      label +
      ' · ' +
      current.diameter +
      ' m</legend><div>' +
      plans
        .map(
          (option, i) =>
            '<button data-do="hallSize" data-id="' +
            i +
            '" aria-pressed="' +
            (current === option) +
            '" aria-label="' +
            label +
            ' ' +
            (i + 1) +
            ', ' +
            option.diameter +
            ' m">' +
            (i + 1) +
            '</button>',
        )
        .join('') +
      '</div></fieldset>'
    )
  }
  function menu() {
    show(
      'menu',
      $('place').textContent || 'Menu',
      '<div class="mobileGrid">' +
        $('menu').innerHTML +
        action('settings', tr('Réglages', 'Settings')) +
        '</div>' +
        sizeControls(),
      action('tour', tr('Revoir le guide', 'Replay guide'), 'primary') + action('help', tr('Aide', 'Help')),
    )
  }
  function settings() {
    const full = !display.installed && display.supported
    show(
      'settings',
      tr('Réglages', 'Settings'),
      '<div class="mobileGrid">' +
        (needsInstall
          ? action(
              'install',
              display.ios
                ? tr('Sans les barres de Safari', 'Hide Safari bars')
                : tr('Ajouter à l’accueil', 'Add to Home screen'),
            )
          : '') +
        (full ? action('expand', $('expand').title) : '') +
        (display.locked || innerWidth < innerHeight ? action('landscape', $('landscape').title) : '') +
        action('sound', $('sound').title) +
        action(
          'torch',
          $('torch').classList.contains('active')
            ? tr('Éteindre la lampe', 'Light off')
            : tr('Allumer la lampe', 'Light on'),
        ) +
        action('lang', tr('English', 'Français')) +
        ($('years').hidden ? '' : action('years', tr('Chronologie', 'Timeline'))) +
        '</div>',
      action('menu', tr('Retour au menu', 'Back to menu')),
    )
  }
  function dismiss() {
    if (page === 'intro' || page === 'gestures') set(tourKey, true)
    if (page === 'turn') display.releaseOrientation()
    close()
  }
  dialog.oncancel = (e) => {
    e.preventDefault()
    dismiss()
  }
  dialog.onclick = (e) => {
    const btn = e.target.closest('button')
    if (!btn) return
    if (btn.dataset.do) {
      // The main navigation is delegated by the application.
      close()
      return
    }
    const key = btn.dataset.mobile
    switch (key) {
      case 'close':
        return dismiss()
      case 'menu':
        return menu()
      case 'settings':
        return settings()
      case 'install':
        return install(false)
      case 'gestures':
        return gestures()
      case 'tour':
        return tour()
      case 'prompt':
        return promptInstall()
      case 'rotate':
      case 'landscape':
        return landscape()
      case 'play':
        dismiss()
        display.start()
        return
      case 'years':
        close()
        $('years').classList.add('visible')
        return
      case 'sound':
        $('sound').click()
        btn.textContent = $('sound').title
        return
      case 'expand':
      case 'lang':
      case 'torch':
      case 'help':
        close()
        $(key).click()
        return
    }
  }
  $('timeplay').setAttribute('aria-label', tr('Lecture ou pause des années', 'Play or pause years'))
  $('closeYears').textContent = tr('Fermer', 'Close')
  $('closeYears').onclick = () => {
    if ($('timeplay').textContent === 'Ⅱ') $('timeplay').click()
    $('years').classList.remove('visible')
  }
  // iOS can pan the visual viewport as well as shrink it when the keyboard opens.
  const panel = $('panel')
  function keyboardLayout() {
    const viewport = window.visualViewport
    // Keep the layout steady between a result's pointerdown and its click.
    const typing =
      enabled() &&
      panel.open &&
      (panel.classList.contains('typing') || panel.querySelector('input:focus, textarea:focus')) &&
      viewport &&
      viewport.height < innerHeight - 80
    panel.classList.toggle('typing', !!typing)
    if (typing) {
      panel.style.setProperty('--visible-top', viewport.offsetTop + 'px')
      panel.style.setProperty('--visible-height', viewport.height + 'px')
    }
  }
  window.visualViewport?.addEventListener('resize', keyboardLayout)
  window.visualViewport?.addEventListener('scroll', keyboardLayout)
  panel.addEventListener('focusin', keyboardLayout)
  panel.addEventListener('close', keyboardLayout)
  $('mobileMenu').onclick = menu
  addEventListener('resize', () => {
    if (!dialog.open) return
    if (page === 'turn' && innerWidth > innerHeight) close()
    if (page === 'settings') settings()
    if (page === 'gestures' && wide !== innerWidth >= innerHeight) gestures()
  })
  compact.addEventListener('change', adapt)
  adapt()
  return {
    enabled,
    welcome() {
      if (!get(tourKey, false)) tour()
    },
  }
}
