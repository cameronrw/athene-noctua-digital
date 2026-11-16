import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const hero = (page: Page) => page.locator("[data-hero-artwork]");
const toggle = (page: Page) => page.locator("[data-hero-toggle]");

// Software-rendered WebGL can be slow enough to trip the quality fallback,
// so live-scene tests skip rather than fail when that happens.
async function waitForScene(page: Page) {
  await expect(hero(page)).toHaveAttribute("data-state", /ready|fallback/, {
    timeout: 15_000,
  });
  const state = await hero(page).getAttribute("data-state");
  test.skip(state === "fallback", "WebGL fell back to the poster");
}

test("shows the poster before the scene loads", async ({ page }) => {
  await page.goto("/en/");
  await expect(hero(page).locator("img")).toBeVisible();
  await expect(hero(page).locator("canvas")).toHaveAttribute(
    "aria-hidden",
    "true",
  );
});

test("starts playing and toggles with mouse and keyboard", async ({ page }) => {
  await page.goto("/en/");
  await waitForScene(page);
  const button = toggle(page);
  await expect(button).toBeVisible();
  await expect(button).toHaveAccessibleName("Pause animation");
  await expect(button).toHaveAttribute("aria-pressed", "false");

  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");

  await button.focus();
  await page.keyboard.press("Enter");
  await expect(button).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("Space");
  await expect(button).toHaveAttribute("aria-pressed", "true");
});

test("starts paused with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/en/");
  await waitForScene(page);
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");
});

test("falls back to the poster without WebGL", async ({ page }) => {
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      ...args: unknown[]
    ) {
      if (type.startsWith("webgl")) return null;
      return (original as (...a: unknown[]) => unknown).call(
        this,
        type,
        ...args,
      );
    } as typeof original;
  });
  await page.goto("/en/");
  await expect(hero(page)).toHaveAttribute("data-state", "fallback", {
    timeout: 15_000,
  });
  await expect(hero(page).locator("img")).toBeVisible();
  await expect(toggle(page)).toBeHidden();
  expect(errors).toEqual([]);
});

test("localises the toggle label", async ({ page }) => {
  await page.goto("/el/");
  await waitForScene(page);
  await expect(toggle(page)).toHaveAccessibleName("Παύση κίνησης");
});

test("has no axe violations in the hero", async ({ page }) => {
  await page.goto("/en/");
  await expect(hero(page)).toHaveAttribute("data-state", /ready|fallback/, {
    timeout: 15_000,
  });
  const results = await new AxeBuilder({ page })
    .include(".home-hero")
    .analyze();
  expect(results.violations).toEqual([]);
});

test("does not shift layout while loading", async ({ page }) => {
  await page.goto("/en/");
  await expect(hero(page)).toHaveAttribute("data-state", /ready|fallback/, {
    timeout: 15_000,
  });
  const cls = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let total = 0;
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries() as (PerformanceEntry & {
            value: number;
            hadRecentInput: boolean;
          })[]) {
            if (!entry.hadRecentInput) total += entry.value;
          }
        }).observe({ type: "layout-shift", buffered: true });
        setTimeout(() => resolve(total), 500);
      }),
  );
  expect(cls).toBeLessThan(0.01);
});
