import { describe, expect, it } from "vitest";
import { messages } from "../content/messages";
import { helperFor } from "./stepText";
import { initialState } from "./storyMachine";

describe("helperFor", () => {
  it("uses the wireframe wording for Page 2 with the name", () => {
    expect(helperFor({ ...initialState, step: "TOPIC", name: "Mia" })).toEqual([
      messages.topic.welcome("Mia"),
      messages.topic.intro,
    ]);
  });

  it("shows the Page 4 message while thinking", () => {
    expect(helperFor({ ...initialState, step: "THINK" })).toEqual([messages.think.great]);
  });

  it("shows no helper text during animation or at the end", () => {
    expect(helperFor({ ...initialState, step: "ANIMATE" })).toEqual([]);
    expect(helperFor({ ...initialState, step: "END" })).toEqual([]);
  });
});
