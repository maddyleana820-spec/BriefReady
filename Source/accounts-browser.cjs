const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { TOTP } = require("otpauth");
const fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto");
(async () => {
  const dir = fs.mkdtempSync(path.join(__dirname, "data-test-"));
  const child = spawn(
    process.execPath,
    [path.join(__dirname, "dist/server.cjs")],
    {
      windowsHide: true,
      env: { ...process.env, BRIEFREADY_DATA: dir, BRIEFREADY_PORT: "43872" },
    },
  );
  let browser;
  try {
    await new Promise((resolve, reject) => {
      child.stdout.once("data", resolve);
      child.once("exit", () => reject(new Error("Local server stopped")));
    });
    browser = await chromium.launch({ channel: "msedge", headless: true });
    const p = await browser.newPage({
      viewport: { width: 1280, height: 900 },
      deviceScaleFactor: 0.72,
    });
    p.setDefaultTimeout(15000);
    p.on("pageerror", (e) => {
      console.error(e);
      process.exitCode = 1;
    });
    await p.goto("http://127.0.0.1:43872/#project");
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    const modal = p.locator(".account-box");
    const press = (name) =>
      modal.getByRole("button", { name, exact: true }).click();
    const password = crypto.randomBytes(18).toString("hex");
    async function accountFields() {
      await modal.getByLabel("Username").fill("demo-user");
      await modal.getByLabel("Password").fill(password);
    }
    await click("Sign in");
    await p.waitForTimeout(1100);
    await p.screenshot({ path: "signin.png" });
    await press("Create account");
    await accountFields();
    await press("Continue to 2FA");
    await modal.locator(".qr svg").waitFor();
    const fixture = new TOTP({
      secret: await modal.locator("code").textContent(),
    });
    await modal.getByLabel("Authenticator code").fill(fixture.generate());
    await press("Verify and create account");
    await modal.locator(".codes").waitFor();
    const backup = await modal.locator(".codes code").first().textContent();
    assert.equal(await modal.locator(".codes code").count(), 6);
    await press("I saved my codes");
    await p.getByRole("button", { name: "Account", exact: true }).waitFor();
    await click("Draft brief");
    await p.getByLabel("Project overview").fill("account-only sample");
    await click("History");
    await click("Save version");
    await click("Load sample");
    await click("Portfolio");
    await click("Account");
    await press("Sign out");
    await p.getByRole("button", { name: "Sign in", exact: true }).waitFor();
    await click("Draft brief");
    assert.notEqual(
      await p.getByLabel("Project overview").inputValue(),
      "account-only sample",
    );
    await click("Sign in");
    await accountFields();
    await modal.getByLabel("Authenticator or recovery code").fill(backup);
    await press("Sign in");
    await p.getByRole("button", { name: "Account", exact: true }).waitFor();
    await click("Projects");
    assert.equal(await p.locator(".project-item").count(), 2);
    await p
      .locator(".project-item")
      .filter({ hasText: "Bakery website" })
      .locator("button")
      .first()
      .click();
    await click("History");
    await p.getByText(/Manual checkpoint/).waitFor();
    await click("Close");
    await click("Draft brief");
    assert.equal(
      await p.getByLabel("Project overview").inputValue(),
      "account-only sample",
    );
    await click("Account");
    await press("Sign out");
    await click("Sign in");
    await accountFields();
    await modal
      .getByLabel("Authenticator or recovery code")
      .fill(fixture.generate({ timestamp: Date.now() + 30000 }));
    await press("Sign in");
    await p.getByRole("button", { name: "Account", exact: true }).waitFor();
    console.log(
      "Local 2FA, recovery login, guest separation, account save and sign-out passed",
    );
  } finally {
    await browser?.close();
    child.kill();
    await new Promise((r) => setTimeout(r, 350));
    for (const file of [
      "reviews.sqlite",
      "local.key",
      "reviews.sqlite-journal",
    ]) {
      const item = path.join(dir, file);
      if (fs.existsSync(item)) fs.unlinkSync(item);
    }
    fs.rmdirSync(dir);
  }
})();
