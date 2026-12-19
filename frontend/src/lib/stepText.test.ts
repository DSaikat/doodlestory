import { describe, expect, it } from "vitest";
import { messages } from "../content/messages";
import { helperFor } from "./stepText";
import { initialState, type Step } from "./storyMachine";

describe("helperFor", () => {
  it("uses the wireframe wording for Page 2 with the name", () => {
    const helper = helperFor({ ...initialState, step: "TOPIC", name: "Mia" });
    expect(helper.lines).toEqual([messages.topic.welcome("Mia"), messages.topic.intro]);
  });

  it("shows the waiting icon only on the first draw page", () => {
    expect(helperFor({ ...initialState, step: "DRAW_1" }).waiting).toBe(true);
    expect(helperFor({ ...initialState, step: "DRAW_2" }).waiting).toBe(false);
  });

  it("shows the Page 4 message while thinking in rounds 1 and 2", () => {
    expect(helperFor({ ...initialState, step: "THINK_1" }).lines).toEqual([messages.think.great]);
    expect(helperFor({ ...initialState, step: "THINK_2" }).lines).toEqual([messages.think.great]);
  });

  it("shows no helper text during animation", () => {
    const steps: Step[] = ["ANIMATE_1", "ANIMATE_2", "ANIMATE_3"];
    for (const step of steps) {
      expect(helperFor({ ...initialState, step }).lines).toEqual([]);
    }
  });
});
