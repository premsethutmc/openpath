import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { chromium } from "playwright";
import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { problemOf } from "../../packages/learning/src/families.ts";
import { decide } from "../../packages/learning/src/grade.ts";
import { Figure } from "../src/year/Figure.tsx";

test("the phone ruler labels the tip at 3.1 cm and asks for 31 mm", async () => {
  const q = problemOf("gen:abmeas:2,3,1")!;
  Object.assign(globalThis, { React }); // Node renders the JSX outside the Vite pipeline.
  const figure = renderToStaticMarkup(createElement(Figure, { v: q.figure! }));
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  try {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
    await page.setContent('<meta name="viewport" content="width=device-width"><p></p>' + figure);
    await page.locator("p").first().evaluate((p, prompt) => { p.textContent = prompt; }, q.prompt);
    await page.addStyleTag({ content: readFileSync(new URL("../src/year/scene.css", import.meta.url), "utf8") });
    assert.match(await page.locator("p").first().innerText(), /numbers are in centimetres.*small space is one millimetre.*in millimetres\?/);
    const label = page.locator("svg text").filter({ hasText: /^3\.1$/ });
    const box = await label.boundingBox();
    assert.ok(box && box.width > 0 && box.x >= 0 && box.x + box.width <= 360);
    const x = Number(await label.getAttribute("x"));
    assert.ok(Math.abs(x - Number(await page.locator("svg circle").getAttribute("cx"))) < 0.0001);
    assert.equal(decide(q.id, "31").credit, true);
    assert.equal(decide(q.id, "3.1").credit, false);
  } finally {
    await browser.close();
  }
});
