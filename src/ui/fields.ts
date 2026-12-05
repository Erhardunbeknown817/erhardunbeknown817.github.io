import { parseNumber } from '../objects/BodyFactory';
import type { Vec3 } from '../physics/vector';
import { h } from './dom';
import { formatInput } from './format';

export interface NumberField {
  el: HTMLElement;
  input: HTMLInputElement;
  /** Parsed value (NaN if invalid). */
  value(): number;
  set(v: number): void;
  setError(msg: string | null): void;
}

/** A labelled text input that accepts plain or scientific notation (e.g. 5.972e24). */
export function numberField(label: string, unit: string, initial: number, opts: { positive?: boolean; id?: string } = {}): NumberField {
  const input = h('input', { class: 'input mono', type: 'text', inputmode: 'decimal', autocomplete: 'off', spellcheck: 'false', 'aria-label': `${label} (${unit})`, value: formatInput(initial) });
  const err = h('div', { class: 'field-error' });
  const el = h('label', { class: 'field' }, h('span', { class: 'field-label' }, label, h('span', { class: 'unit' }, unit)), input, err);
  const f: NumberField = {
    el,
    input,
    value: () => parseNumber(input.value),
    set: (v) => {
      input.value = formatInput(v);
      f.setError(null);
    },
    setError: (msg) => {
      err.textContent = msg ?? '';
      input.classList.toggle('invalid', !!msg);
    },
  };
  input.addEventListener('input', () => {
    const v = f.value();
    if (input.value.trim() === '') f.setError('Required');
    else if (Number.isNaN(v)) f.setError('Not a number (e.g. 5.972e24)');
    else if (opts.positive && !(v > 0)) f.setError('Must be positive');
    else f.setError(null);
  });
  return f;
}

export interface VecField {
  el: HTMLElement;
  fields: [NumberField, NumberField, NumberField];
  value(): Vec3;
  set(v: Vec3): void;
  valid(): boolean;
}

export function vecField(title: string, unit: string, initial: Vec3): VecField {
  const fx = numberField('X', unit, initial.x);
  const fy = numberField('Y', unit, initial.y);
  const fz = numberField('Z', unit, initial.z);
  const el = h('fieldset', { class: 'vec-field' }, h('legend', {}, title), h('div', { class: 'vec-row' }, fx.el, fy.el, fz.el));
  return {
    el,
    fields: [fx, fy, fz],
    value: () => ({ x: fx.value(), y: fy.value(), z: fz.value() }),
    set: (v) => {
      fx.set(v.x);
      fy.set(v.y);
      fz.set(v.z);
    },
    valid: () => [fx, fy, fz].every((f) => Number.isFinite(f.value())),
  };
}

/** Read-only value row: "label ... value unit". */
export function readRow(label: string): { el: HTMLElement; value: HTMLElement } {
  const value = h('span', { class: 'rv mono' });
  return { el: h('div', { class: 'read-row' }, h('span', { class: 'rl' }, label), value), value };
}
