(() => {
  const main = document.querySelector('.main-content');
  if (!main) return;

  // One viewport declaration, preserving pinch zoom and supporting display cutouts.
  const viewport = document.querySelector('meta[name="viewport"]');
  if (viewport) viewport.content = 'width=device-width, initial-scale=1, viewport-fit=cover';

  const menuButton = document.getElementById('menu-button');
  const siteNav = document.getElementById('site-nav');
  if (menuButton && siteNav) {
    const mobileMenu = window.matchMedia('(max-width: 799px)');
    const searchHeader = document.getElementById('main-header');
    const searchHome = document.createComment('Search header desktop position');
    if (searchHeader) searchHeader.before(searchHome);
    const placeSearch = () => {
      if (!searchHeader) return;
      if (mobileMenu.matches) siteNav.prepend(searchHeader);
      else searchHome.after(searchHeader);
    };
    placeSearch();
    const searchInput = searchHeader?.querySelector('input[type="text"], input[type="search"]');
    if (searchInput) { searchInput.placeholder = '학습 내용 검색'; searchInput.setAttribute('aria-label', '학습 내용 검색'); }
    mobileMenu.addEventListener('change', placeSearch);
    menuButton.setAttribute('aria-controls', 'site-nav');
    siteNav.setAttribute('aria-label', '학습 메뉴');
    const syncMenuLabel = () => {
      const open = menuButton.getAttribute('aria-expanded') === 'true';
      menuButton.setAttribute('aria-label', open ? '학습 메뉴 닫기' : '학습 메뉴 열기');
      if (mobileMenu.matches && !open) document.documentElement.classList.remove('search-active');
    };
    new MutationObserver(syncMenuLabel).observe(menuButton, {attributes: true, attributeFilter: ['aria-expanded']});
    syncMenuLabel();
    const closeMenu = (returnFocus = false) => {
      if (!mobileMenu.matches || menuButton.getAttribute('aria-expanded') !== 'true') return;
      menuButton.classList.remove('nav-open');
      siteNav.classList.remove('nav-open');
      document.getElementById('main-header')?.classList.remove('nav-open');
      menuButton.setAttribute('aria-expanded', 'false');
      if (returnFocus) menuButton.focus();
    };
    document.addEventListener('keydown', event => { if (event.key === 'Escape') closeMenu(true); });
    document.addEventListener('click', event => {
      if (!siteNav.contains(event.target) && !menuButton.contains(event.target)) closeMenu();
    });
    siteNav.addEventListener('click', event => {
      if (event.target.closest('a')) closeMenu();
    });
    // Do not leave a floating menu open when keyboard focus moves into the page.
    document.addEventListener('focusin', event => {
      if (!siteNav.contains(event.target) && !menuButton.contains(event.target)) closeMenu();
    });
    mobileMenu.addEventListener('change', () => {
      menuButton.classList.remove('nav-open');
      siteNav.classList.remove('nav-open');
      document.getElementById('main-header')?.classList.remove('nav-open');
      menuButton.setAttribute('aria-expanded', 'false');
    });
    siteNav.querySelectorAll('.nav-list-expander').forEach(button => {
      const link = button.nextElementSibling;
      button.setAttribute('aria-label', (link?.textContent.trim() || '하위 메뉴') + ' 펼치기 또는 접기');
      button.addEventListener('click', () => {
        if (!mobileMenu.matches) return;
        // Keep only one sibling section expanded; retain the theme's own toggle.
        const item = button.parentElement;
        [...item.parentElement.children].filter(sibling => sibling !== item).forEach(sibling => {
          sibling.classList.remove('active');
          sibling.querySelector(':scope > .nav-list-expander')?.setAttribute('aria-expanded', 'false');
        });
      });
    });
    siteNav.querySelectorAll('.nav-list-expander').forEach((expander, index) => {
      const link = expander.nextElementSibling;
      const children = expander.parentElement.querySelector(':scope > ul');
      if (!link || !children) return;
      expander.parentElement.classList.add('nav-group');
      children.id = children.id || `learning-nav-group-${index}`;
      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'nav-group-toggle btn-reset';
      const label = document.createElement('span');
      label.textContent = link.textContent.trim().replace('1권 — 생활과 업무에서 말하기', '1권 · 생활·업무 영어');
      toggle.append(label);
      const icon = expander.querySelector('svg')?.cloneNode(true);
      if (icon) toggle.append(icon);
      toggle.setAttribute('aria-controls', children.id);
      const sync = () => toggle.setAttribute('aria-expanded', expander.getAttribute('aria-expanded') || 'false');
      new MutationObserver(sync).observe(expander, {attributes: true, attributeFilter: ['aria-expanded']});
      sync();
      toggle.addEventListener('click', () => expander.click());
      children.before(toggle);
    });
    siteNav.querySelectorAll('.nav-category').forEach(label => {
      if (!label.nextElementSibling?.children.length) label.hidden = true;
    });
    const labels = new Map([
      ['1권 — 생활과 업무에서 말하기', '1권 · 생활·업무 영어']
    ]);
    siteNav.querySelectorAll('a').forEach(link => {
      const original = link.textContent.trim();
      if (labels.has(original)) { link.textContent = labels.get(original); link.setAttribute('aria-label', original); }
    });
  }

  main.querySelectorAll('table').forEach((table) => {
    let wrapper = table.closest('.table-wrapper');
    if (!wrapper) {
      wrapper = document.createElement('div');
      wrapper.className = 'table-wrapper';
      table.before(wrapper);
      wrapper.append(table);
    }
    const heading = [...main.querySelectorAll('h2, h3')].filter((h) => h.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING).pop();
    const headers = [...(table.tHead?.rows[0]?.cells || [])];
    const simple = headers.length && [...table.rows].every(row =>
      row.cells.length === headers.length && [...row.cells].every(cell => cell.colSpan === 1 && cell.rowSpan === 1));
    if (simple) {
      table.classList.add('mobile-stacked');
      // Explicit roles preserve table navigation when mobile CSS changes display.
      table.setAttribute('role', 'table');
      table.querySelectorAll('thead, tbody, tfoot').forEach(group => group.setAttribute('role', 'rowgroup'));
      [...table.rows].forEach(row => row.setAttribute('role', 'row'));
      headers.forEach(cell => { cell.scope = 'col'; cell.setAttribute('role', 'columnheader'); });
      [...table.tBodies].forEach(body => [...body.rows].forEach(row => [...row.cells].forEach((cell, i) => {
        cell.setAttribute('role', 'cell');
        const label = document.createElement('span');
        label.className = 'mobile-cell-label';
        label.setAttribute('aria-hidden', 'true');
        label.textContent = headers[i].textContent.trim() || '항목';
        cell.prepend(label);
      })));
      const media = window.matchMedia('(max-width: 799px)');
      const syncWrapper = () => {
        // Cards need no separate scroll region or extra keyboard stop.
        if (media.matches) {
          wrapper.removeAttribute('tabindex');
          wrapper.removeAttribute('role');
          wrapper.removeAttribute('aria-label');
        } else {
          wrapper.tabIndex = 0;
          wrapper.setAttribute('role', 'region');
          wrapper.setAttribute('aria-label', (heading ? heading.textContent.trim() + ' — ' : '') + '표');
        }
      };
      media.addEventListener('change', syncWrapper);
      syncWrapper();
    }

  });

  const days = [...main.querySelectorAll('h2')].filter((h) => /^Day\s+\d+/i.test(h.textContent.trim()));
  if (days.length) {
    const nav = document.createElement('nav');
    nav.className = 'reading-nav';
    nav.setAttribute('aria-label', '학습일 바로가기');
    const links = document.createElement('div');
    links.className = 'reading-nav-links';
    days.forEach((heading) => {
      const a = document.createElement('a');
      a.href = '#' + heading.id;
      a.textContent = heading.textContent.trim().match(/^Day\s+\d+/i)[0];
      a.setAttribute('aria-label', heading.textContent.trim());
      links.append(a);
    });
    nav.append(links);
    const title = main.querySelector('h1');
    if (title) title.after(nav);
    days.forEach((heading) => {
      let next = heading.nextElementSibling;
      while (next && next.tagName !== 'H2') {
        if (next.tagName === 'H3' && /^\d{2}\./.test(next.textContent.trim())) {
          next.classList.add('sentence-heading');
          if (next.nextElementSibling?.tagName === 'UL') next.nextElementSibling.classList.add('sentence-notes');
        }
        next = next.nextElementSibling;
      }
    });
  }
  const footer = document.createElement('nav');
  footer.className = 'reading-footer';
  footer.setAttribute('aria-label', '본문 이동');
  const top = document.createElement('a');
  top.href = '#top';
  top.textContent = '맨 위로 돌아가기';
  footer.append(top);
  main.append(footer);
})();
