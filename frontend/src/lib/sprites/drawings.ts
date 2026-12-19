/** One drawing function per catalog sprite. Palette index 0 is the main colour. */
import { ellipse, line, polygon, type Part } from "./parts";

const TAU = 2 * Math.PI;

export const drawSun = (): Part[] => {
  const rays = Array.from({ length: 8 }, (_, i) => {
    const a = (i * TAU) / 8;
    return line([
      [0.3 * Math.cos(a), 0.3 * Math.sin(a)],
      [0.42 * Math.cos(a), 0.42 * Math.sin(a)],
    ]);
  });
  return [ellipse(0, 0, 0.25, 0.25, 0), ...rays];
};

export const drawCloud = (): Part[] => [
  ellipse(-0.15, 0.05, 0.16, 0.12, 1),
  ellipse(0.02, -0.04, 0.2, 0.16, 1),
  ellipse(0.2, 0.06, 0.15, 0.11, 1),
];

export const drawTree = (): Part[] => [
  polygon([[-0.05, 0.1], [0.05, 0.1], [0.05, 0.4], [-0.05, 0.4]], 1),
  ellipse(0, -0.1, 0.25, 0.25, 0),
];

export const drawFlower = (): Part[] => {
  const petals = Array.from({ length: 5 }, (_, i) => {
    const a = (i * TAU) / 5 - Math.PI / 2;
    return ellipse(0.12 * Math.cos(a), -0.1 + 0.12 * Math.sin(a), 0.1, 0.1, 0);
  });
  return [line([[0, 0.05], [0, 0.45]]), ...petals, ellipse(0, -0.1, 0.07, 0.07, 1)];
};

export const drawBird = (): Part[] => [
  ellipse(0, 0, 0.22, 0.12, 0),
  ellipse(0.2, -0.06, 0.08, 0.08, 0),
  polygon([[-0.05, -0.02], [0.08, -0.2], [0.12, -0.02]], 1),
  polygon([[0.27, -0.06], [0.36, -0.04], [0.27, -0.02]], 1),
];

export const drawFish = (): Part[] => [
  ellipse(0, 0, 0.25, 0.14, 0),
  polygon([[-0.22, 0], [-0.4, -0.14], [-0.4, 0.14]], 1),
  ellipse(0.12, -0.03, 0.03, 0.03, null),
];

export const drawButterfly = (): Part[] => [
  ellipse(-0.14, -0.1, 0.14, 0.12, 0),
  ellipse(0.14, -0.1, 0.14, 0.12, 0),
  ellipse(-0.12, 0.1, 0.1, 0.09, 1),
  ellipse(0.12, 0.1, 0.1, 0.09, 1),
  line([[0, -0.16], [0, 0.18]]),
];

export const drawHouse = (): Part[] => [
  polygon([[-0.22, -0.02], [0.22, -0.02], [0.22, 0.25], [-0.22, 0.25]], 0),
  polygon([[-0.3, -0.02], [0, -0.32], [0.3, -0.02]], 1),
  polygon([[-0.05, 0.25], [-0.05, 0.1], [0.05, 0.1], [0.05, 0.25]], null),
];

export const drawBoat = (): Part[] => [
  polygon([[-0.3, 0.02], [0.3, 0.02], [0.2, 0.18], [-0.2, 0.18]], 0),
  line([[0, 0.02], [0, -0.3]]),
  polygon([[0.02, -0.28], [0.02, 0], [0.22, 0]], 1),
];

export const drawCar = (): Part[] => [
  polygon([[-0.3, 0.05], [0.3, 0.05], [0.3, 0.15], [-0.3, 0.15]], 0),
  polygon([[-0.16, 0.05], [-0.1, -0.1], [0.12, -0.1], [0.18, 0.05]], 1),
  ellipse(-0.17, 0.17, 0.09, 0.09, null),
  ellipse(0.17, 0.17, 0.09, 0.09, null),
];

export const drawStar = (): Part[] => {
  const points = Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const r = i % 2 === 0 ? 0.3 : 0.13;
    return [r * Math.cos(a), r * Math.sin(a)] as [number, number];
  });
  return [polygon(points, 0)];
};

export const drawBalloon = (): Part[] => [
  ellipse(0, -0.1, 0.2, 0.24, 0),
  ellipse(-0.06, -0.16, 0.04, 0.06, 2),
  line([[0, 0.14], [0, 0.38]]),
];
