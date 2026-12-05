import { h, icon } from './dom';

export interface MenuItem {
  label: string;
  action?: () => void;
  checked?: () => boolean;
  shortcut?: string;
  separator?: boolean;
  submenu?: MenuItem[];
  heading?: boolean;
}

/** Top bar with the ORBIT logo and File / View / Settings / Help menus. */
export class TopBar {
  private openMenu: HTMLElement | null = null;

  constructor(root: HTMLElement, menus: { label: string; items: () => MenuItem[]; direct?: () => void }[], mobileToggles: { label: string; icon: Parameters<typeof icon>[0]; onClick: () => void }[]) {
    const logo = h(
      'div',
      { class: 'logo' },
      h('span', { class: 'logo-mark', 'aria-hidden': 'true' }),
      h('span', { class: 'logo-text' }, 'ORBIT'),
      h('span', { class: 'logo-sub' }, 'Gravitational Universe Simulator'),
    );
    const nav = h('nav', { class: 'menus', 'aria-label': 'Main menu' });
    for (const m of menus) {
      const dropdown = h('div', { class: 'menu-dropdown', role: 'menu' });
      const btn = h('button', { class: 'menu-btn', type: 'button', 'aria-haspopup': m.direct ? 'false' : 'true' }, m.label);
      const wrap = h('div', { class: 'menu' }, btn, dropdown);
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (m.direct) {
          this.close();
          m.direct();
          return;
        }
        if (this.openMenu === wrap) return this.close();
        this.close();
        this.renderItems(dropdown, m.items());
        wrap.classList.add('open');
        this.openMenu = wrap;
      });
      nav.append(wrap);
    }
    const toggles = h('div', { class: 'mobile-toggles' });
    for (const t of mobileToggles) toggles.append(h('button', { class: 'icon-btn', type: 'button', title: t.label, 'aria-label': t.label, onclick: t.onClick }, icon(t.icon)));
    root.append(logo, nav, toggles);
    document.addEventListener('pointerdown', (e) => {
      if (this.openMenu && !this.openMenu.contains(e.target as Node)) this.close();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.close();
    });
  }

  close(): void {
    this.openMenu?.classList.remove('open');
    this.openMenu = null;
  }

  private renderItems(dropdown: HTMLElement, items: MenuItem[]): void {
    dropdown.replaceChildren();
    for (const it of items) {
      if (it.separator) {
        dropdown.append(h('div', { class: 'menu-sep' }));
        continue;
      }
      if (it.heading) {
        dropdown.append(h('div', { class: 'menu-heading' }, it.label));
        continue;
      }
      const checked = it.checked?.();
      const el = h(
        'button',
        {
          class: `menu-item ${checked !== undefined ? 'checkable' : ''} ${checked ? 'checked' : ''}`,
          type: 'button',
          role: checked !== undefined ? 'menuitemcheckbox' : 'menuitem',
          'aria-checked': checked !== undefined ? String(checked) : undefined,
          onclick: (e: Event) => {
            e.stopPropagation();
            if (it.submenu) return;
            it.action?.();
            if (checked !== undefined) {
              // keep the menu open for toggles, refresh the tick
              const now = it.checked?.();
              el.classList.toggle('checked', !!now);
              el.setAttribute('aria-checked', String(!!now));
            } else this.close();
          },
        },
        h('span', { class: 'menu-check', 'aria-hidden': 'true' }, checked ? '✓' : ''),
        h('span', { class: 'menu-label' }, it.label),
        it.shortcut ? h('span', { class: 'menu-shortcut' }, it.shortcut) : null,
      );
      if (checked !== undefined) {
        const mark = el.querySelector('.menu-check')!;
        new MutationObserver(() => (mark.textContent = el.classList.contains('checked') ? '✓' : '')).observe(el, { attributes: true, attributeFilter: ['class'] });
      }
      dropdown.append(el);
    }
  }
}
