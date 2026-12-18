import { $, esc, get, set, tr } from './common.js'

const tourKey = 'mobileTour1'
const paths = {
  share: 'M12 15V2m-5 5 5-5 5 5M6 10H3v12h18V10h-3',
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
export function mobileControls(display, pause) {
  const dialog = $('mobile')
  const compact = matchMedia(
    '(pointer: coarse), (max-width: 760px), (max-width: 1050px) and (max-height: 520px)',
  )
  const enabled = () =>
    compact.matches || (navigator.maxTouchPoints > 0 && /iPhone|iPad|Android/.test(navigator.userAgent))
  const needsInstall = display.ios && !display.installed && !display.supported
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
    show(
      tour ? 'intro' : 'install',
      tr('Sans les barres de Safari', 'Hide the Safari bars'),
      '<ol>' +
        row(
          'share',
          tr(
            'Dans Safari, touche <b>Partager</b>. Si besoin, ouvre d’abord le menu de la page.',
            'In Safari, tap <b>Share</b>. Open the <b>…</b> menu first if needed.',
          ),
        ) +
        row(
          'add',
          tr(
            'Fais défiler jusqu’à <b>Sur l’écran d’accueil</b>. Active <b>Ouvrir comme app web</b> si proposé.',
            'Choose <b>Add to Home Screen</b>. Enable <b>Open as Web App</b> if available.',
          ),
        ) +
        row(
          'launch',
          tr(
            'Touche <b>Ajouter</b>, puis ouvre <b>Unknownpedia</b> depuis son icône.',
            'Tap <b>Add</b>, then launch <b>Unknownpedia</b> from its icon.',
          ),
        ) +
        '</ol>',
      tour
        ? action('gestures', tr('Continuer dans Safari', 'Continue in Safari'), 'primary')
        : action('settings', tr('Retour aux réglages', 'Back to settings'), 'primary'),
    )
  }
  function gestures() {
    wide = innerWidth >= innerHeight || display.landscape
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
            'Touche un <b>losange doré</b> pour interagir. Tire le coin d’une page pour la tourner.',
            'Tap a <b>gold diamond</b> to interact. In a book, drag a page corner.',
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
  function menu() {
    show(
      'menu',
      $('place').textContent || 'Menu',
      '<div class="mobileGrid">' +
        $('menu').innerHTML +
        action('settings', tr('Réglages', 'Settings')) +
        '</div>',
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
          ? action('install', tr('Sans les barres de Safari', 'Hide Safari bars'))
          : full
            ? action('expand', $('expand').title)
            : '') +
        action('landscape', $('landscape').title) +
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
      case 'play':
      case 'rotate':
        dismiss()
        display.start(key === 'rotate')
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
      case 'landscape':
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
  $('mobileMenu').onclick = menu
  addEventListener('resize', () => {
    if (dialog.open && page === 'gestures' && wide !== (innerWidth >= innerHeight || display.landscape))
      gestures()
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
