const assert = require('node:assert/strict');
const { chromium, firefox, webkit } = require('playwright');

const [address = 'http://127.0.0.1:8765/', engine = 'chromium'] = process.argv.slice(2);
const browsers = { chromium, firefox, webkit };
const sizes = [320, 375, 390, 430, 768, 1024, 1440, 1920];
const ids = ['services', 'about', 'projects'];
const chromeChannel = process.env.SKARB_CHROME_CHANNEL;
const options = engine === 'chromium' && chromeChannel ? { channel: chromeChannel } : {};

async function verify(browser) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const errors = [];
  const submissions = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
  });
  page.on('requestfailed', (request) => {
    const error = request.failure()?.errorText;
    const replacedImage = request.resourceType() === 'image' && /^(?:cancelled|net::ERR_ABORTED|NS_BINDING_ABORTED)$/i.test(error ?? '');
    if (!request.redirectedTo() && !replacedImage) errors.push(`${error} ${request.url()}`);
  });
  page.on('request', (request) => {
    if (request.method() !== 'GET') submissions.push(request.url());
  });

  const load = () => page.goto(address);
  const tab = (id) => page.locator(`#${id} .folder-head:not([hidden])`);
  const expanded = (id) => tab(id).getAttribute('aria-expanded');
  const cta = (section) => page.locator(`${section} a.cta[href="#contacts"]`);

  await load();
  await page.keyboard.press('Tab');
  if (engine === 'webkit' && await page.evaluate(() => document.activeElement.getAttribute('href')) !== '#main-content') {
    // On macOS, WebKit may reserve unmodified Tab for form controls.
    await load();
    await page.keyboard.press('Alt+Tab');
  }
  assert.equal(await page.locator(':focus').getAttribute('href'), '#main-content');
  await page.keyboard.press('Enter');
  assert.equal(await page.locator(':focus').getAttribute('id'), 'main-content');
  await load();

  const loadedFonts = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].map(({ family, status }) => [family.replace(/^['"]|['"]$/g, ''), status]);
  });
  assert.deepEqual(loadedFonts, [['Neutral Face', 'loaded'], ['Inter', 'loaded']]);

  for (const id of ids) {
    assert.equal(await expanded(id), 'false');
    await tab(id).focus();
    await page.keyboard.press('Enter');
    assert.equal(await expanded(id), 'true');
    assert.equal(await page.locator(`#${id}-content`).evaluate((element) => element.inert), false);
    await page.keyboard.press('Space');
    assert.equal(await expanded(id), 'false');
    assert.equal(await page.locator(`#${id}-content`).evaluate((element) => element.inert), true);
  }

  await page.locator('#all').click();
  assert.deepEqual(await Promise.all(ids.map(expanded)), ['true', 'true', 'true']);
  await page.locator('#all').click();
  assert.deepEqual(await Promise.all(ids.map(expanded)), ['false', 'false', 'false']);
  await page.locator('#all').click();

  for (const picture of await page.locator('.founder > img, .project img').all()) {
    await picture.scrollIntoViewIfNeeded();
    const image = await picture.elementHandle();
    await page.waitForFunction((element) => element.complete && element.naturalWidth > 0, image);
    await picture.evaluate((element) => element.decode());
  }

  for (const selector of ['.hero', '.services', '.about']) {
    await cta(selector).click();
    assert.equal(new URL(page.url()).hash, '#contacts');
    assert.equal(await page.locator(':focus').getAttribute('id'), 'contacts');
    await page.waitForFunction(() => Math.abs(document.querySelector('#contacts').getBoundingClientRect().top) < 4);
  }
  await page.locator('header a').click();
  assert.equal(new URL(page.url()).hash, '#top');
  assert.equal(await page.locator(':focus').getAttribute('id'), 'top');

  const submit = page.locator('form button');
  await submit.click();
  assert.equal(await page.locator(':focus').getAttribute('id'), 'form-name');
  assert.equal(await page.locator('#form-name').getAttribute('aria-invalid'), 'true');
  await page.locator('#form-name').fill('  ');
  await page.locator('#form-contact').fill('invalid address');
  await submit.click();
  assert.equal(await page.locator('#name-error').isVisible(), true);
  assert.equal(await page.locator('#contact-error').isVisible(), true);
  await page.locator('#form-name').fill('Рита');
  await page.locator('#form-contact').fill('invalid address');
  await submit.click();
  assert.equal(await page.locator(':focus').getAttribute('id'), 'form-contact');

  for (const value of ['+375 (29) 123-45-67', '@ritabartosh', 'https://t.me/ritabartosh', 'wa.me/375291234567']) {
    await page.locator('#form-contact').fill(value);
    await submit.click();
    assert.match(await page.locator('#form-status').textContent(), /Данные прошли проверку/);
    assert.equal(await page.locator('#form-contact').getAttribute('aria-invalid'), null);
  }
  assert.deepEqual(submissions, []);

  await page.goto(new URL('#contacts', address).href);
  await page.reload();
  await page.waitForFunction(() => Math.abs(document.querySelector('#contacts').getBoundingClientRect().top) < 4);
  assert.equal(await page.locator('#form-status').textContent(), '');
  await page.goto(new URL('#projects', address).href);
  assert.equal(await expanded('projects'), 'true');

  for (const width of sizes) {
    await page.setViewportSize({ width, height: width >= 768 ? 900 : 844 });
    await load();
    await page.evaluate(() => document.fonts.ready);
    const heroLoaded = await page.locator('.hero img').evaluateAll(async (images) => {
      await Promise.all(images.map((image) => image.decode()));
      return images.every((image) => image.naturalWidth > 0);
    });
    assert.ok(heroLoaded, `hero assets did not load at ${width}px`);
    await page.locator('#all').click();

    const result = await page.evaluate(() => ({
      actual: document.documentElement.scrollWidth,
      cards: document.querySelectorAll('.project').length,
      minTargets: Math.min(...[...document.querySelectorAll('.folder-head:not([hidden]), .cta, #all')].map((item) => item.getBoundingClientRect().height)),
      headings: [...document.querySelectorAll('h1, h2:not(.visually-hidden), h3')].every((item) => item.scrollWidth <= item.clientWidth + 1),
      assetLinks: [...document.querySelectorAll('a[href^="#"]')].every((item) => document.getElementById(item.hash.slice(1))),
    }));

    assert.equal(result.actual, width, `horizontal overflow at ${width}px`);
    assert.equal(result.cards, 5);
    assert.ok(result.minTargets >= 44, `small touch target at ${width}px`);
    assert.ok(result.headings, `heading overflow at ${width}px`);
    assert.ok(result.assetLinks, 'internal link target missing');
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await load();
  await page.mouse.move(600, 350);
  for (const id of ids) {
    await page.locator('#' + id).evaluate(async (section) => {
      window.scrollTo({ top: section.offsetTop - 240, behavior: 'instant' });
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });
    for (let turn = 0; turn < 3 && await expanded(id) === 'false'; turn++) {
      await page.mouse.wheel(0, 85);
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    }
    await page.waitForFunction((id) => document.querySelector(`#${id} button`).getAttribute('aria-expanded') === 'true', id);
  }

  await tab('projects').click();
  assert.equal(await expanded('projects'), 'false');
  await page.mouse.wheel(0, 45);
  await page.waitForTimeout(550);
  assert.equal(await expanded('projects'), 'false');

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await load();
  await page.locator('#services button').scrollIntoViewIfNeeded();
  await page.locator('#services button').evaluate((button) => {
    button.click();
    button.click();
    button.click();
  });
  assert.equal(await expanded('services'), 'true');
  await page.waitForFunction(() => document.querySelector('#services-content').getBoundingClientRect().height > 500);
  await page.locator('#services .service').last().scrollIntoViewIfNeeded();
  const headingTop = (await tab('services').boundingBox()).y;
  assert.ok(headingTop < 3, `folder tab should stay reachable at ${headingTop}px`);
  await tab('services').click();
  await page.waitForFunction(() => document.querySelector('#services-content').getBoundingClientRect().height < 1);
  assert.equal(await expanded('services'), 'false');
  const closingHeadingTop = (await tab('services').boundingBox()).y;
  assert.ok(closingHeadingTop >= -3 && closingHeadingTop <= 56, `closing tab moved out of view: ${closingHeadingTop}px`);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  const motion = await page.locator('.chrome.three').evaluate((image) => getComputedStyle(image).animationName);
  assert.equal(motion, 'none');
  const ctaHref = await page.locator('.contact-footer a').evaluateAll((links) => links.map((link) => link.href));
  assert.deepEqual(ctaHref, ['https://www.instagram.com/skarb.agency/', 'https://www.instagram.com/design_bartosh/']);
  assert.deepEqual(errors, []);

  const noScript = await browser.newPage({ javaScriptEnabled: false });
  await noScript.goto(address);
  assert.ok(await noScript.locator('#services-content h3').first().isVisible());
  assert.ok(await noScript.locator('#projects-content .project').first().isVisible());
  assert.ok(await noScript.locator('form button').isDisabled());
  await noScript.close();
  await page.close();
}

(async () => {
  const browser = await browsers[engine].launch(options);
  try {
    await verify(browser);
    console.log(`${engine} ${browser.version()}: passed at ${sizes.join(', ')} px`);
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
