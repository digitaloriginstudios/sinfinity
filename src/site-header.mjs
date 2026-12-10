const sections = [
  ['/videos', 'Videos'],
  ['/creator-portal', 'Creator Portal'],
  ['/live-cams', 'Live Cams'],
  ['/image-hub', 'Image Hub'],
  ['/legal-and-safety', 'Legal and Safety'],
  ['/account', 'Account'],
];

const parentSections = new Map([
  ['/guidelines', '/legal-and-safety'],
  ['/privacy', '/legal-and-safety'],
  ['/account-safety', '/legal-and-safety'],
  ['/report', '/legal-and-safety'],
  ['/login', '/account'],
  ['/register', '/account'],
  ['/profile', '/account'],
  ['/verify-email', '/account'],
]);

export function renderSiteHeader(html, route) {
  const current = parentSections.get(route) ?? route;
  const links = sections.map(([href, label]) => {
    const active = href === current ? ` aria-current="${href === route ? 'page' : 'location'}"` : '';
    return `<a href="${href}"${active}>${label}</a>`;
  });
  const home = ['/', '/index.html', '/creator/index.html'].includes(route) ? ' aria-current="page"' : '';

  return html.replace('<!-- site-header -->', () => `<header class="site-header home-header">
  <a class="brand" href="/"${home}>
    <img src="/creator/sinfinity-logo.webp" width="783" height="225" alt="Sinfinity home">
  </a>
  <nav class="home-primary" aria-label="Main navigation">
    ${links.join('\n    ')}
  </nav>
  <details class="home-menu">
    <summary><span aria-hidden="true">☰</span> Menu</summary>
    <nav class="home-menu-panel" aria-label="Home menu">
      ${links.join('\n      ')}
    </nav>
  </details>
</header>`);
}
