import { h } from './dom';

export interface DialogButton {
  label: string;
  kind?: 'primary' | 'danger' | 'default';
  /** Return false to keep the dialog open. */
  onClick?: () => boolean | void;
}

let toastRoot: HTMLElement | null = null;

/** Generic modal dialog. Resolves with the index of the button pressed (-1 if dismissed). */
export function showDialog(title: string, content: Node | string, buttons: DialogButton[], opts: { wide?: boolean } = {}): Promise<number> {
  return new Promise((resolve) => {
    const prevFocus = document.activeElement as HTMLElement | null;
    const close = (i: number) => {
      backdrop.remove();
      document.removeEventListener('keydown', onKey, true);
      prevFocus?.focus?.();
      resolve(i);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close(-1);
      }
    };
    const footer = h('div', { class: 'dialog-footer' });
    buttons.forEach((b, i) => {
      footer.append(
        h(
          'button',
          {
            class: `btn ${b.kind === 'primary' ? 'btn-primary' : b.kind === 'danger' ? 'btn-danger' : ''}`,
            type: 'button',
            onclick: () => {
              if (b.onClick && b.onClick() === false) return;
              close(i);
            },
          },
          b.label,
        ),
      );
    });
    const dialog = h(
      'div',
      { class: `dialog ${opts.wide ? 'dialog-wide' : ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('div', { class: 'dialog-header' }, h('h2', {}, title), h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Close', onclick: () => close(-1) }, '✕')),
      h('div', { class: 'dialog-body' }, typeof content === 'string' ? h('p', {}, content) : content),
      footer,
    );
    const backdrop = h('div', { class: 'dialog-backdrop' }, dialog);
    backdrop.addEventListener('pointerdown', (e) => {
      if (e.target === backdrop) close(-1);
    });
    document.addEventListener('keydown', onKey, true);
    document.body.append(backdrop);
    const firstInput = dialog.querySelector<HTMLElement>('input, select, textarea') ?? footer.querySelector<HTMLElement>('.btn-primary, .btn-danger, .btn');
    firstInput?.focus();
  });
}

export async function confirmDialog(title: string, message: string, okLabel = 'OK', danger = false): Promise<boolean> {
  const r = await showDialog(title, message, [{ label: 'Cancel' }, { label: okLabel, kind: danger ? 'danger' : 'primary' }]);
  return r === 1;
}

export function toast(message: string, kind: 'info' | 'success' | 'warning' | 'error' = 'info', ms = 3500, action?: { label: string; onClick: () => void }): void {
  if (!toastRoot) {
    toastRoot = h('div', { class: 'toast-root', 'aria-live': 'polite' });
    document.body.append(toastRoot);
  }
  const el = h('div', { class: `toast toast-${kind}` }, h('span', {}, message));
  const remove = () => {
    el.classList.add('leaving');
    setTimeout(() => el.remove(), 250);
  };
  if (action) {
    el.append(
      h('button', { class: 'btn btn-small btn-primary', type: 'button', onclick: () => { action.onClick(); remove(); } }, action.label),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Dismiss', onclick: remove }, '✕'),
    );
  }
  toastRoot.append(el);
  setTimeout(remove, ms);
}
