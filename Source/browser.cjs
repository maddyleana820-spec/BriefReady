const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  let browser = await chromium.launch({ channel: "msedge", headless: true });
  try {
    const p = await browser.newPage({
      viewport: { width: 1360, height: 960 },
      deviceScaleFactor: 0.8,
    });
    p.on("pageerror", (e) => {
      console.error(e);
      process.exitCode = 1;
    });
    await p.goto(
      require("url").pathToFileURL(
        require("path").resolve(__dirname, "dist/index.html"),
      ).href + "#project",
    );
    p.setDefaultTimeout(15000);
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    const intro = p.locator(".intro");
    await intro.waitFor({ state: "visible" });
    await p.waitForTimeout(630);
    await p.screenshot({ path: "outline.png" });
    await p.waitForTimeout(755);
    await p.screenshot({ path: "wordmark.png" });
    await intro.waitFor({ state: "detached" });
    await p.waitForTimeout(700);
    await p.screenshot({ path: "desktop.png" });
    await click("Lagoon files");
    assert.equal(
      await p
        .getByRole("button", { name: "Lagoon files" })
        .getAttribute("aria-pressed"),
      "true",
    );
    await click("Glacier files");
    await click("Show annotations");
    await click("Hide annotations");
    await p.emulateMedia({
      colorScheme: "light",
      reducedMotion: "no-preference",
    });
    await p.reload();
    await click("Skip intro");
    await intro.waitFor({ state: "detached" });
    const inspectCursor = () =>
      p.locator("button.theme").evaluate(async (el) => {
        const cursor = getComputedStyle(el).cursor;
        const src = cursor.slice(
          cursor.indexOf('"') + 1,
          cursor.lastIndexOf('"'),
        );
        if (!src.startsWith("data:image/svg+xml"))
          throw Error("Offline cursor missing: " + cursor.slice(0, 65));
        const icon = new Image();
        icon.src = src;
        await icon.decode();
        return icon.naturalWidth;
      });
    assert.equal(await inspectCursor(), 24);
    await p.mouse.move(455, 30);
    await p.mouse.move(365, 45, { steps: 4 });
    await p.locator(".pointer-trail").waitFor({ state: "visible" });
    await p.locator(".pointer-trail").waitFor({ state: "hidden" });
    await click("Switch to dark mode");
    await p.waitForTimeout(615);
    await p.screenshot({ path: "wave.png" });
    await p.waitForTimeout(210);
    await p.screenshot({ path: "second.png" });
    await p.locator(".ink").waitFor({ state: "detached" });
    assert(await p.locator("html.dark").count());
    assert.equal(await inspectCursor(), 24);
    await p.screenshot({ path: "night.png" });
    await p.reload();
    await intro.waitFor({ state: "visible" });
    await p.waitForTimeout(1380);
    await p.screenshot({ path: "intro-night.png" });
    await p.keyboard.press("Escape");
    await intro.waitFor({ state: "detached" });
    await click("Rename project");
    await p.getByLabel("Project name").fill("Orchard Bakery");
    await click("Save name");
    await p.reload();
    await p.getByText("Orchard Bakery", { exact: true }).waitFor();
    await click("Draft brief");
    assert.equal(
      await p
        .getByLabel("Project overview")
        .evaluate((el) => getComputedStyle(el).cursor),
      "text",
    );
    await p.getByLabel("Project overview").fill("Saved theme test");
    await click("Switch to light mode");
    await p.locator(".ink").waitFor({ state: "detached" });
    assert.equal(
      await p.getByLabel("Project overview").inputValue(),
      "Saved theme test",
    );
    await p.setViewportSize({ width: 360, height: 800 });
    await p.emulateMedia({ reducedMotion: "reduce" });
    await click("Switch to dark mode");
    assert.equal(await p.locator(".ink").count(), 0);
    await p.reload();
    await p.locator(".brand").waitFor();
    assert.equal(await intro.count(), 0);
    await click("Scope audit");
    await p.screenshot({ path: "night-mobile.png" });
    await click("Switch to light mode");
    await p.emulateMedia({ reducedMotion: "no-preference" });
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(1950);
    await p.screenshot({ path: "mobile.png" });
    await click("clean");
    await p.locator(".chosen").waitFor();
    await click("Add client reply");
    await p.fill(
      "dialog textarea",
      "Launch by January 12, 2027. Budget is $2500. We will provide copy.",
    );
    await click("Review reply");
    await click("Draft brief");
    assert.match(await p.getByLabel("Timeline").inputValue(), /January/);
    await p.getByLabel("Project overview").fill("My edit");
    await click("Add client reply");
    await p.fill("dialog textarea", "No payments.");
    await click("Review reply");
    await click("Undo last review change");
    await p.reload();
    await click("Draft brief");
    assert.equal(
      await p.getByLabel("Project overview").inputValue(),
      "My edit",
    );
    await click("Checklist");
    await p.locator("input").first().check();
    await click("Questions");
    await click("Copy");
    await p.getByText("Copied to clipboard").waitFor();
    await p.getByLabel("Format").selectOption("Markdown");
    await click("Export all");
    let [download] = await Promise.all([
      p.waitForEvent("download"),
      p.locator("dialog").getByText("Download").click(),
    ]);
    assert.match(
      require("fs").readFileSync(await download.path(), "utf8"),
      /Orchard Bakery[\s\S]*My edit[\s\S]*\[x\][\s\S]*## Client questions/,
    );
    await click("Close");
    for (let width of [320, 360, 390, 664, 768, 900, 960, 1280]) {
      await p.setViewportSize({ width, height: 800 });
      for (let tab of [
        "Scope audit",
        "Draft brief",
        "Questions",
        "Checklist",
      ]) {
        await click(tab);
        assert(
          await p.evaluate(() => {
            const area = document.getElementById("screen-scroll");
            return (
              document.documentElement.scrollWidth <= innerWidth &&
              area.scrollWidth <= area.clientWidth + 1
            );
          }),
          tab + " " + width,
        );
      }
    }
    await click("Clear data");
    await click("Clear permanently");
    await click("New review");
    await p.fill("dialog textarea", "Build a modern website quickly.");
    await click("Analyze request");
    assert.equal(await p.locator(".finding.Unclear").count(), 2);
    console.log("Edge workflow passed");
  } finally {
    await browser.close();
  }
})();
