// Runs as soon as the script is parsed (it sits at the end of <body>), so a
// previously dismissed notice never flashes before being hidden.
(function hideDismissedNotice() {
  try {
    if (localStorage.getItem('grNoticeDismissed') === '1') {
      const notice = document.getElementById('site-notice');
      if (notice) notice.hidden = true;
    }
  } catch (e) {
    // Storage blocked: show the notice, which is the safe default.
  }
})();

function toggleMenu() {
  const nav = document.getElementById('nav');
  const open = nav.classList.toggle('active');
  // Tell screen readers whether the menu is open, not just that a button exists.
  const button = document.querySelector('.menu-toggle');
  if (button) button.setAttribute('aria-expanded', String(open));
}

/**
 * Hide the work-in-progress notice and remember it for this browser.
 * Storage is wrapped because private browsing can throw on write.
 */
function dismissNotice() {
  const notice = document.getElementById('site-notice');
  if (notice) notice.hidden = true;
  try {
    localStorage.setItem('grNoticeDismissed', '1');
  } catch (e) {
    // Storage unavailable — the notice simply returns on the next visit.
  }
}

/** True when the visitor has asked their OS to minimise animation. */
function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

document.addEventListener('DOMContentLoaded', function() {

  const navLinks = document.querySelectorAll('nav a[href^="#"]');
  
  navLinks.forEach(link => {
    link.addEventListener('click', function(e) {
      e.preventDefault();
      
      const targetId = this.getAttribute('href');
      const targetSection = document.querySelector(targetId);
      
      if (targetSection) {
        const offsetTop = targetSection.offsetTop - 80;
        
        window.scrollTo({
          top: offsetTop,
          behavior: prefersReducedMotion() ? 'auto' : 'smooth'
        });

        const nav = document.getElementById('nav');
        nav.classList.remove('active');
        const button = document.querySelector('.menu-toggle');
        if (button) button.setAttribute('aria-expanded', 'false');
      }
    });
  });

  const form = document.getElementById('contact-form');
  if (form) {
    const status = document.getElementById('form-status');
    const button = form.querySelector('button[type="submit"]');

    form.addEventListener('submit', async function(e) {
      e.preventDefault();

      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }

      const original = button.textContent;
      button.disabled = true;
      button.textContent = 'Sending...';
      status.textContent = '';
      status.className = 'form-status';

      try {
        const response = await fetch(form.action, {
          method: 'POST',
          headers: { 'Accept': 'application/json' },
          body: new FormData(form)
        });
        const result = await response.json();

        status.textContent = result.message;
        status.className = 'form-status ' + (result.ok ? 'is-ok' : 'is-error');
        if (result.ok) form.reset();
      } catch (err) {
        status.textContent =
          "Sorry — that didn't send. Please call (828) 262-5593 and we'll take the details.";
        status.className = 'form-status is-error';
      } finally {
        button.disabled = false;
        button.textContent = original;
      }
    });
  }

  window.addEventListener('scroll', function() {
    const navbar = document.querySelector('.navbar');
    if (window.scrollY > 100) {
      navbar.style.backgroundColor = 'rgba(255, 255, 255, 0.95)';
      navbar.style.backdropFilter = 'blur(10px)';
    } else {
      navbar.style.backgroundColor = 'var(--white)';
      navbar.style.backdropFilter = 'none';
    }
  });
});

/**
 * Photo viewer. Any link with data-lightbox opens its image full-size; links
 * sharing a data-lightbox value form one set you can step through. Without
 * JavaScript the links still work — they open the large image directly.
 */
function setupLightbox() {
  const links = document.querySelectorAll('a[data-lightbox]');
  if (!links.length) return;

  const dialog = document.createElement('dialog');
  dialog.className = 'lightbox';
  dialog.setAttribute('aria-label', 'Photo viewer');
  dialog.innerHTML =
    '<figure class="lightbox-figure">' +
      '<img class="lightbox-img" alt="">' +
      '<figcaption><span class="lightbox-caption"></span><span class="lightbox-count"></span></figcaption>' +
    '</figure>' +
    '<button type="button" class="lightbox-btn lightbox-close" aria-label="Close photo"><i class="fas fa-times" aria-hidden="true"></i></button>' +
    '<button type="button" class="lightbox-btn lightbox-prev" aria-label="Previous photo"><i class="fas fa-chevron-left" aria-hidden="true"></i></button>' +
    '<button type="button" class="lightbox-btn lightbox-next" aria-label="Next photo"><i class="fas fa-chevron-right" aria-hidden="true"></i></button>';
  document.body.appendChild(dialog);

  const img = dialog.querySelector('.lightbox-img');
  const caption = dialog.querySelector('.lightbox-caption');
  const count = dialog.querySelector('.lightbox-count');
  const prev = dialog.querySelector('.lightbox-prev');
  const next = dialog.querySelector('.lightbox-next');
  let set = [];
  let index = 0;

  // Only photos currently shown — a filtered-out photo isn't part of the set.
  const visibleSet = (name) =>
    Array.from(document.querySelectorAll('a[data-lightbox="' + name + '"]'))
      .filter((a) => !a.closest('[hidden]'));

  function show(i) {
    index = (i + set.length) % set.length;
    const link = set[index];
    const thumb = link.querySelector('img');
    img.src = link.getAttribute('href');
    img.alt = thumb ? thumb.alt : '';
    caption.textContent = link.dataset.caption || '';
    count.textContent = set.length > 1 ? (index + 1) + ' / ' + set.length : '';
    prev.hidden = next.hidden = set.length < 2;
  }

  links.forEach((link) => {
    link.addEventListener('click', (event) => {
      // Let modified clicks open the image in a new tab as normal.
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      set = visibleSet(link.dataset.lightbox);
      show(set.indexOf(link));
      dialog.showModal();
    });
  });

  dialog.querySelector('.lightbox-close').addEventListener('click', () => dialog.close());
  prev.addEventListener('click', () => show(index - 1));
  next.addEventListener('click', () => show(index + 1));

  // A click on the dark surround (not the photo or a button) closes it.
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });

  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') { event.preventDefault(); show(index - 1); }
    if (event.key === 'ArrowRight') { event.preventDefault(); show(index + 1); }
  });

  // Swipe on touch screens.
  let touchX = null;
  dialog.addEventListener('touchstart', (event) => { touchX = event.touches[0].clientX; }, { passive: true });
  dialog.addEventListener('touchend', (event) => {
    if (touchX === null || set.length < 2) return;
    const dx = event.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 50) show(index + (dx < 0 ? 1 : -1));
    touchX = null;
  });
}

/** Job Sites / Equipment filter on the gallery page. */
function setupWorkFilters() {
  const buttons = document.querySelectorAll('.work-filter');
  if (!buttons.length) return;
  const tiles = Array.from(document.querySelectorAll('.work-grid--all .work-tile'));
  const count = document.querySelector('.work-count');

  function apply(kind) {
    let shown = 0;
    tiles.forEach((tile) => {
      const on = kind === 'all' || tile.dataset.kind === kind;
      tile.hidden = !on;
      if (on) shown++;
    });
    buttons.forEach((button) => {
      const on = button.dataset.filter === kind;
      button.classList.toggle('is-active', on);
      button.setAttribute('aria-pressed', String(on));
    });
    if (count) count.textContent = shown + (shown === 1 ? ' photo' : ' photos');
  }

  buttons.forEach((button) => button.addEventListener('click', () => apply(button.dataset.filter)));
  apply('all');
}

// Wired here rather than with onclick="" attributes: the payment page sends a
// Content Security Policy (Square requires one), and a strict policy blocks
// inline handlers — the menu would silently stop working there.
document.addEventListener('DOMContentLoaded', function () {
  const toggle = document.querySelector('.menu-toggle');
  if (toggle) toggle.addEventListener('click', toggleMenu);
  const close = document.querySelector('.site-notice-close');
  if (close) close.addEventListener('click', dismissNotice);
  setupLightbox();
  setupWorkFilters();
});
