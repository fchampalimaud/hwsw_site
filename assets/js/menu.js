// Phone menu, shared by index.html and harp.html. Styles are in assets/css/menu.css.
(function () {
    const nav = document.querySelector('nav');
    const button = document.querySelector('.nav-toggle');
    if (!nav || !button) return;

    function setOpen(open) {
        nav.classList.toggle('open', open);
        button.setAttribute('aria-expanded', open);
        button.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    }

    button.addEventListener('click', function () { setOpen(!nav.classList.contains('open')); });

    // Close after choosing a link, tapping outside, or pressing Escape
    nav.querySelector('.nav-links').addEventListener('click', function (e) {
        if (e.target.closest('a')) setOpen(false);
    });
    document.addEventListener('click', function (e) {
        if (!nav.contains(e.target)) setOpen(false);
    });
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && nav.classList.contains('open')) { setOpen(false); button.focus(); }
    });
})();
