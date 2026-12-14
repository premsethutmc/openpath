import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { test } from "node:test";
import { chromium } from "playwright";
import { question } from "../../packages/learning/src/content.ts";

const base = process.env.PREVIEW_URL ?? "http://127.0.0.1:4312";
const shots = process.env.SHOTS ?? "/tmp/teaching-first-preview";
mkdirSync(shots, { recursive: true });
const examples = [
  { board: "tn", grade: 10, competency: "MATH.algebra.relations", name: "tn-grade10" },
  { board: "cbse", grade: 7, competency: "MATH.number.integer-add", name: "cbse-grade7" },
];

for (const width of [360, 393]) test(`${width}px teaching-first preview uses real Grade 7 and Tamil Nadu Grade 10 content`, async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? "/usr/bin/chromium" });
  const context = await browser.newContext({ viewport: { width, height: 820 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const writes = [];
  page.on("request", (r) => { if (r.url().includes("/api/") && r.method() !== "GET") writes.push(`${r.method()} ${r.url()}`); });
  try {
    for (const x of examples) {
      await page.goto(`${base}/curriculum/?preview=1#b=${x.board}&g=${x.grade}&c=${encodeURIComponent(x.competency)}`);
      await page.locator(".teaching-page").waitFor();
      // the lesson opens on the idea; its first checked worked example is on the page, its steps hidden until asked for
      const example = page.locator(".teaching-block[data-verified='true'] .progressive-worked").first();
      assert.ok(await example.isVisible(), "the lesson has a checked worked example");
      assert.equal(await page.locator(".preview-stages").count(), 0, "developer state strip is removed");
      assert.equal(await page.locator(".tech, .families, .review-line").count(), 0, "no internal metadata is shown");
      if (x.board === "tn") {
        assert.doesNotMatch(await page.locator(".teaching-page").innerText(), /reflexive|symmetric|transitive/i, "the product-count lesson does not mix in a separate relations-property concept");
        assert.match(await page.locator(".pair-visual").innerText(), /\(1, a\).*\(3, b\)/s, "the product visual contains actual ordered pairs");
        assert.match(await page.locator(".pair-visual").innerText(), /n\(A × B\) = 5 × 7 = 35/, "the grid is connected to its formula");
      } else {
        // every number line shows its own section's question: start at a, move by b (or by −b for a subtraction)
        const lines = await page.locator(".movement-line").evaluateAll((els) => els.map((e) => [e.closest(".teaching-block")?.dataset.instance ?? "", e.getAttribute("aria-label")]));
        assert.ok(lines.length >= 1, "a number line shows the movement");
        const sign = (v) => (v < 0 ? `−${-v}` : String(v));
        for (const [instance, label] of lines) {
          const [a, b, op] = instance.split(":")[2].split(",").map(Number), end = op ? a - b : a + b;
          assert.equal(label, `Number line movement ${end > a ? "right" : "left"} from ${sign(a)} to ${sign(end)}`, `${instance}: the mathematically correct movement`);
        }
        assert.match(await page.locator(".teaching-page").innerText(), /larger absolute value/i);
        assert.doesNotMatch(await page.locator(".teaching-page").innerText(), /larger size/i);
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "teaching has no horizontal overflow");
      await page.screenshot({ path: `${shots}/${width}-${x.name}-teaching-initial.png`, fullPage: true });
      await example.getByRole("button", { name: /Next step/ }).click();
      assert.equal(await example.locator(".worked-step").count(), 1);
      await page.screenshot({ path: `${shots}/${width}-${x.name}-teaching-intermediate.png`, fullPage: true });
      while (await example.getByRole("button", { name: /Next step/ }).count()) await example.getByRole("button", { name: /Next step/ }).click();
      const total = await example.locator(".worked-step").count();
      assert.ok(total >= 1 && /\d/.test(await example.locator(".worked-step").last().innerText()), `every step revealed, the last states a result (${total})`);
      await page.screenshot({ path: `${shots}/${width}-${x.name}-teaching-complete.png`, fullPage: true });

      await page.getByRole("button", { name: "Practice this concept" }).click();
      await page.locator(".practice-workspace").waitFor();
      // stage 2: practice starts with a fresh question of the kind taught (not the solved example); its answer comes from the question
      const q = question(await page.locator(".practice-workspace").getAttribute("data-qid"));
      const choice = q.type === "choice";
      const enter = async (v) => { if (choice) await page.getByRole("radio").nth("ABCD".indexOf(v)).click(); else await page.getByLabel("Your answer").fill(v); };
      if (!choice) assert.ok(await page.getByLabel("Your answer").isVisible(), "keyboard answer input is available");
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "practice has no horizontal overflow");
      const first = await page.locator(".practice-head h2").innerText();
      await enter(choice ? (q.answer === "A" ? "B" : "A") : "987654");
      await page.getByRole("button", { name: "Check answer" }).click();
      await page.getByText("Not quite yet.", { exact: true }).waitFor();
      if (x.board === "tn") await page.screenshot({ path: `${shots}/${width}-${x.name}-practice.png`, fullPage: true });
      await page.getByRole("button", { name: "Try again" }).click();
      await enter(q.answer);
      await page.getByRole("button", { name: "Check answer" }).click();
      await page.getByText("That’s right.", { exact: true }).waitFor();
      if (x.board === "cbse") {
        assert.ok((await page.locator(".practice-feedback").innerText()).length > 20, "the right-answer feedback explains the solution");
        await page.screenshot({ path: `${shots}/${width}-${x.name}-practice.png`, fullPage: true });
      }
      await page.getByRole("button", { name: "Another question" }).click();
      assert.notEqual(await page.locator(".practice-head h2").innerText(), first, "another question is fresh");
      await page.getByRole("button", { name: /Teaching/ }).click();
      await page.locator(".teaching-page").waitFor();
    }
    assert.deepEqual(writes, [], "read-only preview never writes learner evidence");
  } finally {
    await context.close();
    await browser.close();
  }
});
