(function () {
    const root = document.documentElement;
    const savedTheme = localStorage.getItem('club-events-theme');
    const preferredTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    const initialTheme = savedTheme === 'dark' || savedTheme === 'light' ? savedTheme : preferredTheme;

    root.dataset.theme = initialTheme;

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'theme-toggle';
    toggle.setAttribute('aria-label', 'Switch to ' + (initialTheme === 'dark' ? 'light' : 'dark') + ' mode');
    toggle.textContent = initialTheme === 'dark' ? 'Light' : 'Dark';

    toggle.addEventListener('click', function () {
        const nextTheme = root.dataset.theme === 'dark' ? 'light' : 'dark';
        root.dataset.theme = nextTheme;
        localStorage.setItem('club-events-theme', nextTheme);
        toggle.textContent = nextTheme === 'dark' ? 'Light' : 'Dark';
        toggle.setAttribute('aria-label', 'Switch to ' + (nextTheme === 'dark' ? 'light' : 'dark') + ' mode');
    });

    if (document.body) {
        document.body.appendChild(toggle);
    } else {
        document.addEventListener('DOMContentLoaded', function () {
            document.body.appendChild(toggle);
        });
    }
})();
