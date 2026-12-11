const skipLink = document.querySelector('.skip-link');

function activateSkipLink(event) {
    const targetId = skipLink.getAttribute('href')?.slice(1);
    const target = targetId ? document.getElementById(targetId) : null;
    if (!target) return;

    event.preventDefault();
    event.stopImmediatePropagation();
    target.focus({ preventScroll: true });
    target.scrollIntoView({
        block: 'start',
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
    // Buying views use the hash as a route and history state as a storage fallback.
    if (!document.body.dataset.buyingPage) {
        history.replaceState(history.state, '', `${location.pathname}${location.search}#${targetId}`);
    }
}

skipLink?.addEventListener('click', activateSkipLink, { capture: true });
skipLink?.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') activateSkipLink(event);
});

const menuButton = document.getElementById('hamburger');
const menuCloseButton = document.getElementById('mobile-close');

if (menuButton && menuCloseButton) {
    const focusOpenMenu = new MutationObserver(() => {
        if (menuButton.getAttribute('aria-expanded') === 'true') menuCloseButton.focus();
    });
    focusOpenMenu.observe(menuButton, { attributes: true, attributeFilter: ['aria-expanded'] });
}

// Phone menu in the shared page header (the homepage's own menu is in buying/home-wise.js).
{
    const siteMenuButton = document.querySelector('[data-site-menu-toggle]');
    const siteMenu = document.getElementById('site-menu');
    if (siteMenuButton && siteMenu) {
        const setOpen = (open) => {
            siteMenu.hidden = !open;
            siteMenuButton.setAttribute('aria-expanded', String(open));
        };
        siteMenuButton.addEventListener('click', () => setOpen(siteMenu.hidden));
        siteMenu.addEventListener('click', (event) => {
            if (event.target.closest('a, button')) setOpen(false);
        });
        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && !siteMenu.hidden) {
                setOpen(false);
                siteMenuButton.focus();
            }
        });
        window.matchMedia('(min-width: 761px)').addEventListener('change', (event) => {
            if (event.matches) setOpen(false);
        });
    }
}
