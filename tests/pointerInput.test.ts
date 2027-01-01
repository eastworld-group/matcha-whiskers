import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PointerInput } from '../src/game/PointerInput';

const calls: string[] = [];
let element: EventTarget;
let input: PointerInput<string>;

function fire(type: string, x: number, pointerId = 1): void {
  element.dispatchEvent(Object.assign(new Event(type), { pointerId, clientX: x, clientY: 0, pointerType: 'touch' }));
}

beforeEach(() => {
  calls.length = 0;
  element = new EventTarget();
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('document', new EventTarget());
  input = new PointerInput(element as HTMLElement, {
    down: (x) => calls.push(`down ${x}`) > 0,
    move: (x) => void calls.push(`move ${x}`),
    up: () => void calls.push('up'),
    cancel: () => void calls.push('cancel'),
    buttonAt: (x) => (x >= 1000 ? `b${x}` : null),
    buttonHeld: () => {},
    buttonTapped: (button) => void calls.push(`tap ${button}`),
  });
});
afterEach(() => vi.unstubAllGlobals());

it('counts the last stretch of a quick flick', () => {
  fire('pointerdown', 10);
  fire('pointerup', 80);
  expect(calls).toEqual(['down 10', 'move 80', 'up']);
});

it('adds no movement when a still finger lifts', () => {
  fire('pointerdown', 10);
  fire('pointermove', 40);
  fire('pointerup', 40);
  expect(calls).toEqual(['down 10', 'move 40', 'up']);
});

it('tells an interruption from a lift', () => {
  fire('pointerdown', 10);
  fire('pointercancel', 10);
  fire('pointerdown', 20);
  document.dispatchEvent(new Event('visibilitychange'));
  expect(calls).toEqual(['down 10', 'cancel', 'down 20', 'cancel']);
});

it('ignores a second finger', () => {
  fire('pointerdown', 10);
  fire('pointerdown', 50, 2);
  fire('pointermove', 60, 2);
  fire('pointerup', 60, 2);
  fire('pointermove', 20);
  expect(calls).toEqual(['down 10', 'move 20']);
});

it('lets another finger work the next bowl after the old one was replaced', () => {
  fire('pointerdown', 10);
  input.dropBowl();
  fire('pointermove', 30);
  fire('pointerdown', 50, 2);
  fire('pointerup', 30);
  expect(calls).toEqual(['down 10', 'down 50']);
});

it('frees held buttons when another screen comes up', () => {
  fire('pointerdown', 1000);
  input.dropAll();
  fire('pointerdown', 1001, 2);
  fire('pointerup', 1001, 2);
  fire('pointerup', 1000);
  expect(calls).toEqual(['tap b1001']);
});

it('frees both captured pointers without tapping or releasing a pour twice', () => {
  fire('pointerdown', 10);
  fire('pointerdown', 1001, 2);
  fire('lostpointercapture', 10);
  fire('lostpointercapture', 1001, 2);
  fire('pointerup', 1001, 2);
  fire('pointerdown', 20, 3);
  fire('pointerup', 20, 3);
  fire('lostpointercapture', 20, 3);
  expect(calls).toEqual(['down 10', 'cancel', 'down 20', 'up']);
});

it.each(['pointermove', 'pointerup'])('never sends the rest of a %s stroke to a replacement bowl', type => {
  input.destroy();
  input = new PointerInput(element as HTMLElement, {
    down: () => true,
    move: x => { calls.push('move ' + x); input.dropBowl(); },
    up: () => void calls.push('up'),
    cancel: () => {},
    buttonAt: () => null, buttonHeld: () => {}, buttonTapped: () => {},
  });
  fire('pointerdown', 10);
  element.dispatchEvent(Object.assign(new Event(type), {
    pointerId: 1, clientX: 30, clientY: 0,
    getCoalescedEvents: () => [20, 30].map(clientX => ({ clientX, clientY: 0 })),
  }));
  expect(calls).toEqual([type === 'pointerup' ? 'move 30' : 'move 20']);
});
