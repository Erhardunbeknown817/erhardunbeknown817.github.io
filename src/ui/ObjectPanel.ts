import { BODY_TYPE_LABELS, type CelestialBody } from '../objects/CelestialBody';
import { clear, h, icon, setText } from './dom';

export interface ObjectPanelCallbacks {
  create(): void;
  select(id: string): void;
  focus(id: string): void;
  toggleTrail(id: string): void;
}

/** Left sidebar: CREATE BODY button, search/filter, object count and the list of bodies. */
export class ObjectPanel {
  private list: HTMLElement;
  private search: HTMLInputElement;
  private countEl: HTMLElement;
  private bodies: readonly CelestialBody[] = [];
  private selected: string | null = null;
  private signature = '';

  constructor(root: HTMLElement, private cb: ObjectPanelCallbacks) {
    const createBtn = h('button', { class: 'btn btn-primary btn-create', type: 'button', onclick: () => cb.create(), title: 'Create a new celestial body (N)' }, icon('plus'), ' CREATE BODY');
    this.search = h('input', { class: 'input search', type: 'search', placeholder: 'Search bodies…', 'aria-label': 'Search bodies' });
    this.search.addEventListener('input', () => this.render(true));
    this.countEl = h('span', { class: 'count-badge' }, '0');
    this.list = h('ul', { class: 'body-list', role: 'listbox', 'aria-label': 'Celestial bodies' });
    root.append(
      createBtn,
      h('div', { class: 'panel-section-title' }, h('span', {}, 'Objects'), this.countEl),
      this.search,
      this.list,
    );
  }

  setBodies(bodies: readonly CelestialBody[], selected: string | null): void {
    this.bodies = bodies;
    this.selected = selected;
    this.render(false);
  }

  private render(force: boolean): void {
    const q = this.search.value.trim().toLowerCase();
    const sig = `${q}|${this.selected}|${this.bodies.map((b) => `${b.id}:${b.name}:${b.color}:${b.type}:${b.trailVisible}`).join(',')}`;
    if (!force && sig === this.signature) return;
    this.signature = sig;
    setText(this.countEl, String(this.bodies.length));
    clear(this.list);
    const shown = q ? this.bodies.filter((b) => b.name.toLowerCase().includes(q) || BODY_TYPE_LABELS[b.type].toLowerCase().includes(q)) : this.bodies;
    if (this.bodies.length === 0) {
      this.list.append(h('li', { class: 'empty-hint' }, 'The universe is empty. Press CREATE BODY to add a planet, star or moon.'));
      return;
    }
    if (shown.length === 0) {
      this.list.append(h('li', { class: 'empty-hint' }, 'No bodies match the search.'));
      return;
    }
    for (const b of shown) {
      const trailBtn = h(
        'button',
        {
          class: `icon-btn small ${b.trailVisible ? '' : 'off'}`,
          type: 'button',
          title: b.trailVisible ? 'Hide trajectory' : 'Show trajectory',
          'aria-label': b.trailVisible ? 'Hide trajectory' : 'Show trajectory',
          onclick: (e: Event) => {
            e.stopPropagation();
            this.cb.toggleTrail(b.id);
          },
        },
        icon(b.trailVisible ? 'eye' : 'eyeOff'),
      );
      const focusBtn = h(
        'button',
        { class: 'icon-btn small', type: 'button', title: 'Focus camera', 'aria-label': 'Focus camera', onclick: (e: Event) => { e.stopPropagation(); this.cb.focus(b.id); } },
        icon('focus'),
      );
      const dot = h('span', { class: 'color-dot' });
      dot.style.background = b.color;
      const li = h(
        'li',
        {
          class: `body-item ${b.id === this.selected ? 'selected' : ''}`,
          role: 'option',
          'aria-selected': String(b.id === this.selected),
          tabindex: '0',
          onclick: () => this.cb.select(b.id),
          ondblclick: () => this.cb.focus(b.id),
          onkeydown: (e: Event) => {
            if ((e as KeyboardEvent).key === 'Enter') this.cb.select(b.id);
          },
        },
        dot,
        h('span', { class: 'body-name' }, b.name),
        h('span', { class: 'body-type' }, BODY_TYPE_LABELS[b.type]),
        focusBtn,
        trailBtn,
      );
      this.list.append(li);
    }
  }
}
