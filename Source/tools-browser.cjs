const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const p = await browser.newPage({
    viewport: { width: 1360, height: 960 },
    reducedMotion: "reduce",
    colorScheme: "light",
    deviceScaleFactor: 0.82,
  });
  try {
    p.setDefaultTimeout(15000);
    p.on("pageerror", (e) => {
      console.error(e);
      process.exitCode = 1;
    });
    await p.goto(
      require("url").pathToFileURL(
        require("path").resolve(__dirname, "dist/index.html"),
      ).href + "#project",
    );
    const button = (name) => p.getByRole("button", { name, exact: true });
    const click = (name) => button(name).click();
    const close = () => click("Close");
    const modal = p.locator("dialog[open]");
    await click("New review");
    await p.getByLabel("Project name").fill("Orchard Bakery");
    await p.getByLabel("Project type").selectOption("Website");
    await p.fill(
      "dialog[open] textarea",
      "Build a 3-page website for our bakery with a menu and a contact form. Budget is $800. Launch May 8. We will provide photos.",
    );
    await click("Analyze request");
    await p.locator("button.readiness").click();
    await modal.getByText("Hosting", { exact: false }).first().waitFor();
    await close();
    await click("Approval");
    await p.getByLabel("Client or approver").fill("Demo client");
    await p
      .getByLabel("Confirmation note or reference")
      .fill("Fictional sign-off");
    await modal.getByRole("checkbox").check();
    await click("Record approval");
    await button("Approved").waitFor();
    await click("Add client reply");
    await p.fill(
      "dialog[open] textarea",
      "Add checkout and a chatbot. Change to 6 pages. Budget is $950. Launch May 10. The menu is view-only.",
    );
    await click("Review reply");
    await button("Approval").waitFor();
    await p.locator(".tools button").nth(1).click();
    await modal.getByText("Budget", { exact: true }).first().waitFor();
    assert.match(await modal.innerText(), /checkout/);
    assert.match(await modal.innerText(), /Potential scope creep · 2/);
    await p.screenshot({ path: "risks.png" });
    await close();
    await p.locator(".tools button").nth(2).click();
    assert.match(await modal.innerText(), /Newly confirmed/);
    await p.screenshot({ path: "compare.png" });
    await close();
    const [download] = await Promise.all([
      p.waitForEvent("download"),
      click("Export PDF"),
    ]);
    await download.saveAs("example.pdf");
    await click("History");
    await modal.locator("summary").first().click();
    await click("Restore as draft");
    await click("Draft brief");
    assert.match(await p.getByLabel("Timeline").inputValue(), /May 8/);
    await click("Projects");
    await p.screenshot({ path: "projects.png" });
    await p.getByLabel("Search projects").fill("Orchard");
    assert.equal(await p.locator(".project-item").count(), 1);
    await close();
    await p.reload();
    await click("Projects");
    assert.equal(await p.locator(".project-item").count(), 2);
    await p.locator(".project-item").last().locator("button").first().click();
    await p.getByText("Bakery website", { exact: true }).waitFor();
    await p.setViewportSize({ width: 360, height: 800 });
    for (let i = 0; i < 5; i++) {
      await p.locator(".tools button").nth(i).click();
      assert(
        await modal.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
        "mobile dialog " + i,
      );
      await close();
    }
    await p.setViewportSize({ width: 1280, height: 910 });
    await click("Load sample");
    await click("Scope change demo");
    await modal.getByText("Newly confirmed").waitFor();
    const [comparison] = await Promise.all([
      p.waitForEvent("download"),
      click("Download comparison PDF"),
    ]);
    await comparison.saveAs("change-report.pdf");
    await p.screenshot({ path: "comparison-new.png" });
    await close();
    await p.locator(".tools button").nth(1).click();
    assert.match(await modal.innerText(), /Reply 1/);
    await click("Add scope question");
    await click("Questions");
    assert.match(
      await p.getByLabel("Item 1", { exact: true }).inputValue(),
      /quote.*checkout.*chatbot/,
    );
    await p.locator("button.readiness").click();
    await modal.getByText("Questions by priority").waitFor();
    await close();
    await click("Projects");
    await p.getByLabel("Sort projects").selectOption("Lowest readiness");
    const scores = await p.locator(".percent b").allTextContents();
    assert.deepEqual(
      scores.map(parseFloat),
      scores.map(parseFloat).sort((a, b) => a - b),
    );
    await p.screenshot({ path: "dashboard.png" });
    await close();
    console.log("Project tools workflow passed");
  } catch (e) {
    await p.screenshot({ path: "problem.png" });
    throw e;
  } finally {
    await browser.close();
  }
})();
