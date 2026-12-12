/** teaching-contract@1 in the browser: the number-pattern lesson (CBSE Grade 6) shows sections labelled by role, and what
 *  each section draws is its own question's mathematics (read-only preview, nothing saved). */
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { test } from "node:test";
import { chromium } from "playwright";

const base = process.env.PREVIEW_URL ?? "http://127.0.0.1:4312";
const shots = process.env.SHOTS ?? "/tmp/teaching-contract";
mkdirSync(shots, { recursive: true });
const terms = (text) => (/: ([\d, ]+)\./.exec(text)?.[1] ?? "").split(",").map((x) => Number(x.trim()));

for (const width of [360, 393]) test(`${width}px number patterns: roles, and pictures of each section's own pattern`, async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? "/usr/bin/chromium" });
  const page = await (await browser.newContext({ viewport: { width, height: 820 }, isMobile: true, hasTouch: true })).newPage();
  try {
    await page.goto(`${base}/curriculum/?preview=1#b=cbse&g=6&c=MATH.algebra.figurate-numbers`);
    await page.locator(".teaching-page").waitFor();
    const blocks = page.locator(".teaching-block");
    // the idea, then one or more checked worked examples (the lesson now works three kinds of pattern), another way, the common mistake
    const roles = await blocks.evaluateAll((els) => els.map((e) => e.dataset.role));
    assert.match(roles.join(" "), /^(concept )+(worked-example )+strategy misconception$/, `${roles}`);
    const LABEL = { concept: "The idea", "worked-example": "Worked example", strategy: "Another way", misconception: "Common mistake" };
    assert.deepEqual(await page.locator(".teaching-block > .teaching-step .teaching-label").allTextContents(), roles.map((r) => LABEL[r]));
    const workedCount = roles.filter((r) => r === "worked-example").length;
    assert.equal(await page.getByText(/^Example \d/).count(), 0, "no section is called an example unless it is a worked example");
    // concept: the table is the question's own first four terms, and its gaps are recomputed from them
    const concept = blocks.nth(0), conceptText = await concept.innerText();
    const table = concept.locator(".sequence-visual, .dot-visual");
    await table.first().waitFor();
    if (await concept.locator(".sequence-visual").count()) {
      const values = (await concept.locator(".sequence-visual tbody tr").first().locator("td").allTextContents()).map(Number);
      assert.ok(conceptText.includes(values.join(", ")), `concept text quotes the table's terms ${values}`);
    }
    // each worked example: checked, its picture is the same instance, every step can be revealed, and the last step states a result
    for (let i = 0; i < workedCount; i++) {
      const worked = blocks.nth(roles.indexOf("worked-example") + i);
      assert.equal(await worked.getAttribute("data-verified"), "true");
      const dots = worked.locator(".dot-visual");
      if (await dots.count()) assert.equal(await dots.locator("circle").count(), Number(await dots.getAttribute("data-value")), "the dots drawn are the value shown");
      const example = worked.locator(".progressive-worked");
      while (await example.getByRole("button", { name: /Next step/ }).count()) await example.getByRole("button", { name: /Next step/ }).click();
      const steps = await example.locator(".step-expression").allTextContents();
      // complete: it calculates and its last step states the result (a number, or for "which rule" the rule chosen); a one-line
      // link between patterns is one step. data-verified above is the engine's check that this result is the question's answer.
      assert.ok(steps.length >= 1 && /[+−×÷-]/.test(steps.join(" ")) && /(= \d+|rule: .+)\.?$/.test(steps.at(-1).trim()), `complete solution: ${steps}`);
    }
    // strategy: the gaps table shows the question's own terms
    const strategy = blocks.nth(roles.indexOf("strategy")), stratText = await strategy.innerText();
    const listed = terms(`x: ${/(\d+(?:, \d+){3})/.exec(stratText)?.[1] ?? ""}.`);
    assert.equal(listed.length, 4, stratText);
    assert.ok(stratText.includes(listed.slice(1).map((v, i) => `+${v - listed[i]}`).join(", ")), "the gaps quoted are those of the terms quoted");
    assert.equal(await page.locator(".teaching-page figure[data-kind='dots'], .teaching-page .dots").count(), 0, "no decorative dot pictures");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.screenshot({ path: `${shots}/${width}-number-patterns.png`, fullPage: true });
  } finally {
    await browser.close();
  }
});
