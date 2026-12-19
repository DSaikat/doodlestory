/** Maps each catalog sprite id to its drawing function. */
import { drawBalloon, drawBird, drawBoat, drawButterfly, drawCar, drawCloud, drawFish, drawFlower, drawHouse, drawStar, drawSun, drawTree } from "./drawings";
import type { Part } from "./parts";

export const DRAWINGS: Record<string, () => Part[]> = {
  sun: drawSun,
  cloud: drawCloud,
  tree: drawTree,
  flower: drawFlower,
  bird: drawBird,
  fish: drawFish,
  butterfly: drawButterfly,
  house: drawHouse,
  boat: drawBoat,
  car: drawCar,
  star: drawStar,
  balloon: drawBalloon,
};
