import { expect, test, type Page } from "@playwright/test";

type Runner = {
  modules(): string[]; count(): number; runnable(): string[];
  cases(): { id: string; command: string; stdout: string }[];
  run(n: string, id: string, command: string): Promise<string>; load(): Promise<unknown>;
  state(): { mod: string; ex: string; case?: string };
};
const r = <T>(page: Page, f: string, ...args: unknown[]) =>
  page.evaluate(([f, args]) => (globalThis as unknown as { runner: Record<string, (...a: unknown[]) => unknown> }).runner[f as string](...(args as unknown[])), [f, args] as const) as Promise<T>;

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error" && !/fonts\.(googleapis|gstatic)/.test(m.text())) errors.push(m.text()); });
  (page as unknown as { errors: string[] }).errors = errors;
  await page.goto("demo/");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true");
});
test.afterEach(async ({ page }) => { expect((page as unknown as { errors: string[] }).errors).toEqual([]); });

test("all five modules and 29 exercises are collected", async ({ page }) => {
  expect(await r<string[]>(page, "modules")).toEqual(["0", "1", "2", "3", "4"]);
  expect(await r<number>(page, "count")).toBe(29);
  const runnable = await r<string[]>(page, "runnable");
  expect(runnable).toContain("3/ex02");
  expect(runnable).not.toContain("1/ex00"); // numpy
  expect(runnable).not.toContain("0/ex08"); // tqdm
});

test("every pure-Python case gives the recorded output when run in the page", async ({ page }) => {
  test.setTimeout(180_000);
  await r(page, "load");
  const cases = await r<{ id: string; command: string; stdout: string }[]>(page, "cases");
  expect(cases.length).toBeGreaterThanOrEqual(25);
  const differ: string[] = [];
  for (const c of cases) {
    const [n, id] = c.id.split("/");
    if ((await r<string>(page, "run", n, id, c.command)) !== c.stdout) differ.push(c.id);
  }
  expect(differ).toEqual([]);
});

test("run an exercise with other arguments @mobile", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("demo/#0/ex07/sos");
  await page.reload();
  await expect(page.locator("#term")).toContainText("... --- ...");
  await page.getByRole("textbox", { name: "arguments" }).fill('sos.py "python 310"');
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.locator("body")).toHaveAttribute("data-result", "ran", { timeout: 90_000 });
  await expect(page.locator("#term")).toContainText(".--. -.-- - .... --- -. / ...-- .---- -----");
});

test("running the recorded case says it matches", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("demo/#3/ex02");
  await page.reload();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.locator("body")).toHaveAttribute("data-result", "match", { timeout: 90_000 });
  await expect(page.locator("#note")).toContainText("same output as the recording");
});

test("a numpy exercise shows its recording and its figure, not a Run button @mobile", async ({ page }) => {
  await page.goto("demo/#1/ex05");
  await page.reload();
  await expect(page.getByRole("button", { name: "Run", exact: true })).toBeHidden();
  await expect(page.locator("#term")).toContainText("The shape of image is: (257, 450, 3)");
  await expect(page.locator("#note")).toContainText("numpy");
  const img = page.locator("#figures img");
  await expect(img).toHaveCount(1);
  await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth)).toBeGreaterThan(100);
});

test("picking a module, exercise and case updates the link", async ({ page }) => {
  await page.getByRole("button", { name: "4 · Data-oriented Python" }).click();
  await page.getByRole("button", { name: "ex02 · Call limit" }).click();
  expect(page.url()).toContain("#4/ex02/call-limit");
  await expect(page.locator("#code")).toContainText("def callLimit");
  await expect(page.locator("#term")).toContainText("call too many times");
});

test("version stamp", async ({ request }) => {
  const v = await (await request.get("demo/version.json")).json();
  expect(v.sha).toMatch(/^[0-9a-f]{7,40}$/);
  if (process.env.EXPECT_SHA) expect(v.sha).toBe(process.env.EXPECT_SHA);
});
