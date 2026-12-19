import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Home from "./page";

describe("Home page", () => {
  it("shows the app name", () => {
    expect(renderToStaticMarkup(<Home />)).toContain("Doodle Tales");
  });
});
