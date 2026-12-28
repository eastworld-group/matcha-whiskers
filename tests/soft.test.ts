import { expect, it } from 'vitest';
import { bend, COLUMNS, grid, type Pose, ROWS, type Shape } from '../src/view/soft';

const shape: Shape = { width: 400, height: 500, anchorX: 0.5, anchorY: 1, neck: 0.45 };
const still: Pose = { sway: 0, tilt: 0, look: 0, nod: 0, breath: 0, ear: 0 };
const bent = (pose: Partial<Pose>) => {
  const { vertices } = grid();
  bend(vertices, shape, { ...still, ...pose });
  return (row: number, column: number) => vertices.slice((row * (COLUMNS + 1) + column) * 4, (row * (COLUMNS + 1) + column) * 4 + 2);
};

it('leaves the picture as it is painted when nothing moves', () => {
  const at = bent({});
  expect(at(0, 0)).toEqual([-200, -500]);
  expect(at(ROWS, COLUMNS)[0]).toBeCloseTo(200);
  expect(at(ROWS, COLUMNS)[1]).toBeCloseTo(0);
});

it('keeps the feet on the floor whatever the cat does', () => {
  const at = bent({ sway: 0.1, tilt: 0.3, look: 1, nod: 1, breath: 0.05, ear: 0.4 });
  for (let column = 0; column <= COLUMNS; column++) {
    expect(at(ROWS, column)[0]).toBeCloseTo((column / COLUMNS - 0.5) * 400);
    expect(at(ROWS, column)[1]).toBeCloseTo(0);
  }
});

it('turns the face without moving the outline', () => {
  const [flat, looking] = [bent({}), bent({ look: 1 })];
  const face = Math.round(ROWS * 0.3);
  expect(looking(face, COLUMNS / 2)[0]!).toBeGreaterThan(flat(face, COLUMNS / 2)[0]! + 10);
  expect(looking(face, 0)).toEqual(flat(face, 0));
  expect(looking(face, COLUMNS)).toEqual(flat(face, COLUMNS));
});
