/** Real demonstration build, without an approval fixture: complete authored workings and their money pictures at phone widths. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium } from "playwright";

const base = process.env.PREVIEW_URL ?? "http://127.0.0.1:4312";
for (const width of [320,393]) test(`${width}px money totals: all six chapter screens and matching pictures`, async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? "/usr/bin/chromium", args: ["--no-sandbox"] });
  try {
    const page = await browser.newPage({ viewport: { width, height: 820 }, isMobile: true, hasTouch: true });
    await page.goto(`${base}/curriculum/?preview=1#b=cbse&g=1&c=MATH.measurement.money-totals`);
    await page.locator(".teaching-page").waitFor();
    const blocks = page.locator(".teaching-block");
    assert.equal(await blocks.count(),10); // six chapter screens and the four existing strategy IDs
    const expected = [["₹2","₹2","₹2"],["₹2","₹2","₹2","₹2","₹2"],["₹10","₹2","₹2","₹2","₹2"],
      ["₹5","₹5","₹2","₹2","₹2"],["₹5","₹5","₹5","₹1"]];
    for (let i=0;i<6;i++) {
      const b = blocks.nth(i);
      assert.equal(await b.getAttribute("data-verified"),"true");
      if(i<5) assert.deepEqual(await b.locator("svg text").allTextContents(),expected[i],`picture on chapter screen ${i+1}`);
      const sizes = await b.locator("svg text").evaluateAll(nodes => nodes.map(n => parseFloat(getComputedStyle(n).fontSize) * n.getScreenCTM().a));
      assert.ok(sizes.length && Math.min(...sizes)>=12,`readable picture labels on screen ${i+1}: ${sizes}`);
      const next = b.getByRole("button",{name:/Next step/});
      while(await next.count()) await next.click();
    }
    assert.match(await blocks.nth(1).innerText(),/Coin 5: ₹8 \+ ₹2 = ₹10/);
    assert.match(await blocks.nth(2).innerText(),/4 ₹2 coins were added/);
    assert.match(await blocks.nth(4).innerText(),/How much is ₹5 \+ ₹5 \+ ₹5 \+ ₹1 altogether/);
    assert.equal(await blocks.nth(4).locator(".worked-options").count(),0);
    assert.deepEqual(await blocks.nth(5).locator("svg text").allTextContents(),
      ["12","13","14","15","16","17","18","19","+₹1","+₹1","+₹1","+₹1","+₹1","+₹1","+₹1"]);
    const mistake = blocks.filter({hasText:"Coins and rupees are different"});
    while(await mistake.getByRole("button",{name:/Next step/}).count()) await mistake.getByRole("button",{name:/Next step/}).click();
    assert.match(await mistake.innerText(),/₹10 \+ ₹2 = ₹12/);
    assert.match(await mistake.innerText(),/₹12 \+ ₹1 = ₹13/);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,"no horizontal overflow");
  } finally { await browser.close(); }
});
