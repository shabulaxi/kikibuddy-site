import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createHandler } from '../scripts/preview.mjs';

let browser, base, devBase;
const servers = [];
const slugs = ['paw-nose-balm', 'ear-rinse', 'odor-spray', 'dental-spray', 'shampoo'];
const names = ['爪鼻膏', '宠物洗耳液', '除臭喷雾', '洁牙喷雾', '二合一洗护香波'];
before(async () => {
  for (const dirs of [[resolve('dist')], [resolve('src'), resolve('public')]]) {
    const server = createServer(createHandler(...dirs));
    await new Promise(done => server.listen(0, '127.0.0.1', done));
    servers.push(server);
  }
  [base, devBase] = servers.map(s => `http://127.0.0.1:${s.address().port}`);
  browser = await chromium.launch({ headless: true, ...(process.env.KIKI_BROWSER_CHANNEL ? { channel: process.env.KIKI_BROWSER_CHANNEL } : {}) });
});
after(async () => {
  await browser?.close();
  for (const s of servers) { s.closeAllConnections(); await new Promise(done => s.close(done)); }
});

test('five formal product pages work in source and static builds with unique related products', async () => {
  const page = await browser.newPage({ locale: 'zh-CN', reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    for (const origin of [base, devBase]) {
      for (const [i, slug] of slugs.entries()) {
        const response = await page.goto(`${origin}/product/${slug}`);
        assert.equal(response.status(), 200, `${origin}/product/${slug}`);
        await page.locator('h1').waitFor();
        assert.equal(await page.locator('h1').textContent(), names[i]);
        assert.equal(await page.locator('.detail-points li').count(), 3);
        assert.equal(await page.locator('.purchase-control').first().getAttribute('data-cart-add'), slug);
        assert.equal(await page.locator('.review-summary').count(), 0);
        assert.equal(await page.locator('#related-products .product-card').count(), 4);
        assert.equal(await page.locator(`#related-products a[href="/product/${slug}"]`).count(), 0);
        assert.doesNotMatch(await page.locator('main').innerText(), /待确认|防跳蚤|每天 1|酶系/);
        const video = page.locator('.detail-media video');
        assert.match(await video.getAttribute('data-src'), /product-0[1-5].*\.mp4$/);
        assert.equal((await page.request.head(`${origin}${await video.getAttribute('data-src')}`)).status(), 200);
      }
      assert.equal((await page.goto(`${origin}/product/not-a-product`)).status(), 404);
      assert.equal((await page.goto(`${origin}/product/paw-nose-balm/missing.webp`)).status(), 404);
    }
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

test('home links open real products and bundles link to the inquiry form', async () => {
  const page = await browser.newPage({ locale: 'zh-CN', reducedMotion: 'reduce' });
  try {
    await page.goto(base);
    await page.locator('#bundle-list .bundle-card').last().waitFor();
    assert.equal(await page.locator('#bundle-list .bundle-card').count(), 2);
    assert.equal(await page.locator('#bundle-list .purchase-control[href*="inquiryProduct="]').count(), 2);
    assert.equal(await page.locator('#bundle-list .bundle-items li').count(), 5);
    assert.equal(await page.locator('#featured + #bundles + #collection').count(), 1);
    for (const slug of slugs) {
      assert.equal(await page.locator(`#featured-list a[href="/product/${slug}"]`).count(), 2);
      assert.equal(await page.locator(`#product-track a[href="/product/${slug}"]`).count(), 2);
    }
    assert.equal(await page.locator('.review-summary').count(), 0);
    assert.equal(await page.locator('.review-empty').count(), 1);
    assert.equal(await page.locator('a[href^="mailto:"]').filter({ hasText: /Instagram|小红书/ }).count(), 0);
    await page.locator('#featured-list a').first().click();
    await page.waitForURL('**/product/paw-nose-balm');
    await page.locator('h1').waitFor();
    await page.locator('[data-language="en"]').click();
    assert.equal(await page.locator('h1').textContent(), 'Paw & Nose Balm');
    await page.reload();
    assert.equal(await page.locator('h1').textContent(), 'Paw & Nose Balm');
  } finally { await page.close(); }
});

test('pending prices link to inquiry and configured price plus checkout uses a safe new tab', async () => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  try {
    await page.goto(base);
    await page.evaluate(async () => {
      const { renderPurchase, renderPrice } = await import('/store-ui.js');
      const fixture = document.createElement('section'); fixture.id = 'commerce-fixture';
      fixture.innerHTML = renderPrice({ price: null, currency: 'CNY' }, 'zh') + renderPurchase({ buyUrl: null }, 'zh');
      document.body.prepend(fixture);
    });
    assert.match(await page.locator('#commerce-fixture').innerText(), /价格待定/);
    assert.equal(await page.locator('#commerce-fixture a').getAttribute('href'), '/#inquiry');
    await page.evaluate(async () => {
      const { renderPurchase, renderPrice } = await import('/store-ui.js');
      const item = { price: 68, compareAtPrice: 88, currency: 'CNY', buyUrl: 'https://example.com/buy?item=balm&qty=1' };
      document.querySelector('#commerce-fixture').innerHTML = renderPrice(item, 'zh') + renderPurchase(item, 'zh');
    });
    const buy = page.locator('#commerce-fixture a');
    assert.equal(await buy.textContent(), '立即购买');
    assert.equal(await buy.getAttribute('target'), '_blank');
    assert.match(await buy.getAttribute('rel'), /noopener/);
    assert.equal(await buy.getAttribute('href'), 'https://example.com/buy?item=balm&qty=1');
    assert.match(await page.locator('#commerce-fixture del').textContent(), /88/);
    assert.match(await page.locator('#commerce-fixture .price-value').textContent(), /68/);
  } finally { await page.close(); }
});

test('shared reviews sort, filter, average and show half stars with at most three accessible photos', async () => {
  const page = await browser.newPage({ reducedMotion: 'reduce', locale: 'zh-CN' });
  try {
    await page.goto(base);
    await page.evaluate(async () => {
      const { renderReviews } = await import('/store-ui.js');
      const photo = '/assets/856a8980624f2309.webp';
      const fixture = document.createElement('section'); fixture.id = 'review-fixture';
      const reviews = Array.from({ length: 8 }, (_, i) => ({ productSlug: i === 7 ? 'shampoo' : 'paw-nose-balm', rating: i === 0 ? 4 : 4.5, text_zh: `测试评价 ${i}`, text_en: `Test review ${i}`, author: `Test ${i}`, petTag: '测试宠物', photos: i === 6 ? [photo, photo, photo, photo] : [], date: `2026-11-${String(10 + i).padStart(2, '0')}` }));
      fixture.innerHTML = renderReviews(reviews, 'zh', 'paw-nose-balm'); document.body.prepend(fixture);
    });
    assert.equal(await page.locator('#review-fixture .review').count(), 7);
    assert.match(await page.locator('#review-fixture .review').first().innerText(), /测试评价 6/);
    assert.doesNotMatch(await page.locator('#review-fixture').innerText(), /测试评价 7/);
    assert.match(await page.locator('#review-fixture .review-summary').innerText(), /4\.4.*7/s);
    assert.ok(await page.locator('#review-fixture svg .star-half').count() > 0);
    assert.equal(await page.locator('#review-fixture [data-review-photo]').count(), 3);
    const photo = page.locator('#review-fixture [data-review-photo]').first();
    await photo.click();
    assert.equal(await page.locator('dialog[open] img').count(), 1);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('dialog[open]').count(), 0);
    assert.equal(await photo.evaluate(e => e === document.activeElement), true);
  } finally { await page.close(); }
});

test('four policy pages replace unresolved terms, switch language, and refresh on trailing-slash URLs', async () => {
  const page = await browser.newPage({ locale: 'zh-CN', reducedMotion: 'reduce' });
  try {
    for (const slug of ['privacy', 'returns', 'shipping', 'terms']) {
      for (const origin of [base, devBase]) {
        assert.equal((await page.goto(`${origin}/policies/${slug}/`)).status(), 200);
        await page.locator('[data-language="zh"]').click();
        const chinesePolicy = await page.locator('.policy-body').innerText();
        assert.match(chinesePolicy, slug === 'privacy' ? /登录会话/ : /待确认|待填写/);
        assert.doesNotMatch(chinesePolicy, /\[[^\]]+\]|\{\{/);
        await page.locator('[data-language="en"]').click();
        const englishPolicy = await page.locator('.policy-body').innerText();
        assert.match(englishPolicy, slug === 'privacy' ? /session cookie/i : /to be confirmed|to be provided/i);
        assert.doesNotMatch(englishPolicy, /\[[^\]]+\]|\{\{/);
        await page.reload();
        assert.equal(await page.locator('html').getAttribute('lang'), 'en');
        assert.equal(await page.locator('.site-footer a[href^="/policies/"]').count(), 4);
        assert.equal(await page.locator('.site-footer a[href="mailto:2559972398@qq.com"]').textContent(), '2559972398@qq.com');
        if (slug === 'privacy') {
          assert.match(englishPolicy, /language preference/);
          assert.match(englishPolicy, /email notification/);
          assert.match(englishPolicy, /carts and demo orders/i);
        }
        assert.equal(await page.locator('html').evaluate(e => e.scrollWidth <= innerWidth), true);
        await page.setViewportSize({ width: 375, height: 812 });
        assert.equal(await page.locator('html').evaluate(e => e.scrollWidth <= innerWidth), true);
        await page.setViewportSize({ width: 1440, height: 900 });
      }
    }
  } finally { await page.close(); }
});

test('mobile detail puts video before text and keeps purchase controls at the viewport bottom', async () => {
  const page = await browser.newPage({ locale: 'zh-CN', viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  try {
    await page.goto(`${base}/product/paw-nose-balm`);
    await page.locator('h1').waitFor();
    const media = await page.locator('.detail-media').boundingBox();
    const copy = await page.locator('.detail-copy').boundingBox();
    assert.ok(media.y + media.height <= copy.y + 1);
    await page.locator('#related-products').scrollIntoViewIfNeeded();
    const bar = await page.locator('.mobile-purchase').boundingBox();
    assert.ok(bar.y + bar.height >= 811 && bar.y < 812);
    assert.equal(await page.locator('html').evaluate(e => e.scrollWidth <= innerWidth), true);
    await page.locator('[data-language="en"]').click();
    assert.deepEqual(await page.locator('.mobile-purchase .purchase-control').allTextContents(), ['Add to cart', 'Inquire to buy']);
  } finally { await page.close(); }
});

test('collection search and category filter combine and show localized empty states at desktop and 375px', async () => {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 375, height: 812 }]) {
    const page = await browser.newPage({ locale: 'zh-CN', viewport, isMobile: viewport.width === 375, hasTouch: viewport.width === 375 });
    try {
      await page.goto(base);
      await page.locator('#product-category option[value="care"]').waitFor({ state: 'attached' });
      assert.ok(await page.locator('#product-category option').count() >= 5);
      await page.locator('#product-category').selectOption('care');
      await page.locator('#product-search').fill('Ear Rinse');
      assert.equal(await page.locator('#product-track .product-card').count(), 1);
      assert.match(await page.locator('#product-track h3').innerText(), /Pet Ear Rinse/i);
      assert.equal(await page.locator('#product-track .product-card .purchase-control[href*="inquiryProduct"]').getAttribute('href'), '/?inquiryProduct=ear-rinse#inquiry');
      await page.locator('#product-search').fill('no matching product');
      assert.equal(await page.locator('#product-track .product-card').count(), 0);
      assert.equal(await page.locator('#product-empty').isVisible(), true);
      assert.match(await page.locator('#product-empty').innerText(), /没有找到/);
      await page.locator('[data-language="en"]').click();
      assert.match(await page.locator('#product-empty').innerText(), /No products match/);
      assert.equal(await page.locator('html').evaluate(e => e.scrollWidth <= innerWidth), true);
    } finally { await page.close(); }
  }
});

test('Shop inquiry validates contact, submits with feedback, and preselects products at desktop and 375px', async () => {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 375, height: 812 }]) {
    const page = await browser.newPage({ locale: 'zh-CN', viewport, isMobile: viewport.width === 375, hasTouch: viewport.width === 375 });
    try {
      await page.goto(`${base}/?inquiryProduct=daily-care#inquiry`);
      const form = page.locator('#inquiry-form');
      assert.equal(await form.getAttribute('action'), '/api/inquiry');
      assert.equal(await form.getAttribute('method'), 'POST');
      await page.locator('#inquiry-product option[value="daily-care"]').waitFor({ state: 'attached' });
      assert.equal(await page.locator('#inquiry-product').inputValue(), 'daily-care');
      await page.locator('#inquiry-name').fill('Lin');
      await page.locator('#inquiry-contact').fill('not-a-contact');
      await page.locator('#inquiry-message').fill('Please share details');
      await form.locator('button[type="submit"]').click();
      assert.match(await page.locator('#inquiry-status').innerText(), /手机号或邮箱地址/);
      assert.equal(await page.locator('#inquiry-status').getAttribute('data-state'), 'error');

      await page.locator('#inquiry-contact').fill('lin@example.com');
      await page.route('**/*', route => route.request().method() === 'POST'
        ? route.fulfill({ status: 200, contentType: 'text/html', body: 'OK' })
        : route.continue());
      await form.locator('button[type="submit"]').click();
      await page.locator('#inquiry-status[data-state="success"]').waitFor();
      assert.match(await page.locator('#inquiry-status').innerText(), /已收到/);
      await page.locator('#inquiry-name').fill('Lin');
      await page.locator('#inquiry-contact').fill('138 1234 5678');
      await page.locator('#inquiry-product').selectOption('ear-rinse');
      await page.locator('#inquiry-message').fill('Please share the ingredients');
      await page.unroute('**/*');
      await form.locator('button[type="submit"]').click();
      await page.waitForFunction(() => document.querySelector('#inquiry-status').textContent.includes('提交失败'));
      assert.match(await page.locator('#inquiry-status').innerText(), /提交失败/);
      assert.equal(await page.locator('html').evaluate(e => e.scrollWidth <= innerWidth), true);
      await page.goto(`${base}/product/ear-rinse`);
      await page.locator('.detail-purchase a[href*="inquiryProduct"]').click();
      await page.waitForURL('**/?inquiryProduct=ear-rinse#inquiry');
      assert.equal(await page.locator('#inquiry-product').inputValue(), 'ear-rinse');
      assert.equal(await page.locator('html').evaluate(e => e.scrollWidth <= innerWidth), true);
    } finally { await page.close(); }
  }
});

test('all requested concept products have clickable detail pages in source and static builds', async () => {
  const expected = ['pet-blanket', 'pet-raincoat', 'pet-pool', 'massage-comb', 'toy-ball', 'pet-leash', 'sleep-pod', 'travel-suitcase'];
  const page = await browser.newPage({ locale: 'zh-CN', reducedMotion: 'reduce' });
  try {
    for (const origin of [base, devBase]) {
      await page.goto(origin);
      for (const slug of expected) {
        const link = page.locator(`#product-track a[href="/concept/${slug}"]`);
        assert.equal(await link.count(), 2, `${slug} must have media and text entry points`);
        assert.equal((await page.request.get(`${origin}/concept/${slug}`)).status(), 200);
      }
      await page.goto(`${origin}/concept/pet-raincoat`);
      assert.match(await page.locator('main').innerText(), /概念系列/);
      assert.equal(await page.locator('.detail-media video').count(), 0);
      assert.equal(await page.locator('.detail-media [data-video-button]').count(), 0);
      assert.equal(await page.locator('.detail-media img').count(), 1);
    }
  } finally { await page.close(); }
});

test('mobile navigation opens and closes, scrolls to the shared collection anchor, and highlights sections', async () => {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 375, height: 812 }]) {
    const page = await browser.newPage({ viewport, isMobile: viewport.width === 375, hasTouch: viewport.width === 375 });
    try {
      await page.goto(base);
      const header = page.locator('.site-header');
      assert.equal(await header.evaluate(e => getComputedStyle(e).position), 'fixed');
      const navigationHref = await page.locator('.site-nav a[data-nav-target="collection"]').getAttribute('href');
      const footerHref = await page.locator('.footer-links a').first().getAttribute('href');
      assert.equal(navigationHref.replace(/^\//, ''), footerHref.replace(/^\//, ''));
      const toggle = page.locator('.menu-toggle');
      if (viewport.width === 375) {
        await toggle.click();
        assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
        await page.locator('.site-nav a[data-nav-target="collection"]').click();
        assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
        await page.waitForFunction(() => document.querySelector('.site-nav a[aria-current="location"]')?.dataset.navTarget === 'collection');
      } else {
        assert.equal(await toggle.isVisible(), false);
        await page.locator('.site-nav a[data-nav-target="story"]').click();
        await page.waitForFunction(() => document.querySelector('.site-nav a[aria-current="location"]')?.dataset.navTarget === 'story');
      }
      await page.locator('#collection').scrollIntoViewIfNeeded();
      await page.waitForFunction(() => document.querySelector('.site-nav a[aria-current="location"]')?.dataset.navTarget === 'collection');
      await page.locator('#story').scrollIntoViewIfNeeded();
      await page.waitForFunction(() => document.querySelector('.site-nav a[aria-current="location"]')?.dataset.navTarget === 'story');
      await page.locator('#faq').scrollIntoViewIfNeeded();
      await page.waitForFunction(() => document.querySelector('.site-nav a[aria-current="location"]')?.dataset.navTarget === 'faq');
      assert.equal(await page.locator('html').evaluate(e => e.scrollWidth <= innerWidth), true);
    } finally { await page.close(); }
  }
});

test('related product selection drops duplicates and the current item', async () => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  try {
    await page.goto(base);
    const related = await page.evaluate(async () => {
      const { relatedProductsFor } = await import('/data/products.js');
      const current = { slug: 'current' };
      return relatedProductsFor(current, [current, { slug: 'ear' }, { slug: 'ear' }, { slug: 'shampoo' }]).map(item => item.slug);
    });
    assert.deepEqual(related, ['ear', 'shampoo']);
  } finally { await page.close(); }
});

test('all internal links open a real route and every local hash has a target', async () => {
  const page = await browser.newPage({ locale: 'zh-CN', reducedMotion: 'reduce' });
  try {
    for (const route of ['/', '/product/paw-nose-balm', '/concept/pet-raincoat', '/policies/privacy']) {
      await page.goto(`${base}${route}`);
      const hrefs = await page.locator('a[href]').evaluateAll(links => links.map(link => link.href));
      for (const href of hrefs) {
        const link = new URL(href);
        if (link.origin !== new URL(base).origin) continue;
        const response = await page.request.get(`${link.origin}${link.pathname}${link.search}`);
        assert.equal(response.status(), 200, `${href} should open a page`);
        if (link.hash && (link.pathname === route || (link.pathname === '/' && route === '/'))) {
          assert.equal(await page.locator(link.hash).count(), 1, `${href} should target an existing element`);
        }
      }
    }
  } finally { await page.close(); }
});

test('carousel controls and FAQ buttons produce visible state changes', async () => {
  const page = await browser.newPage({ locale: 'zh-CN', viewport: { width: 1440, height: 900 } });
  try {
    await page.goto(base);
    const viewport = page.locator('#collection-viewport');
    await viewport.scrollIntoViewIfNeeded();
    assert.equal(await page.locator('#collection-prev').isDisabled(), true);
    assert.equal(await page.locator('#collection-next').isDisabled(), false);
    await page.locator('#collection-next').click();
    await page.waitForFunction(() => document.querySelector('#collection-viewport').scrollLeft > 0);
    await page.locator('#faq').scrollIntoViewIfNeeded();
    const answer = page.locator('#faq-list details').first();
    await answer.locator('summary').click();
    assert.equal(await answer.evaluate(element => element.open), true);
  } finally { await page.close(); }
});

test('detail video uses the existing viewport controller and supports pause/resume', async () => {
  const page = await browser.newPage({ locale: 'en', viewport: { width: 1440, height: 900 } });
  try {
    await page.goto(`${base}/product/paw-nose-balm`);
    const video = page.locator('.detail-media video');
    await page.waitForFunction(() => { const v = document.querySelector('.detail-media video'); return v && !v.paused && v.currentTime > 0; });
    await page.locator('.detail-media [data-video-button]').click();
    assert.equal(await video.evaluate(v => v.paused), true);
    await page.locator('.detail-media [data-video-button]').click();
    await page.waitForFunction(() => !document.querySelector('.detail-media video').paused);
    await page.locator('.site-footer').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector('.detail-media video').paused);
  } finally { await page.close(); }
});

test('add in place, update the cart drawer and navigate only on checkout', async () => {
  const page = await browser.newPage({locale:'zh-CN', reducedMotion:'reduce'});
  let qty = 0;
  const sku = 'paw-nose-balm';
  const url = base+'/product/'+sku;
  try {
    await page.route('**/api/*', route => {
      if(route.request().method()==='POST'){
        const body = route.request().postDataJSON();
        assert.equal(body.sku,sku);
        qty += body.delta;
      }
      return route.fulfill({json:{cart:qty?[{sku,qty,title:'爪鼻膏',unit:3900,image:'/assets/8c05addb232f7fd9.webp'}]:[]}});
    });
    await page.goto(url);
    await page.locator('.detail-copy [data-cart-add]').first().click({timeout:5000});
    await page.locator('.kb-mini').click();
    assert.equal(page.url(),url);
    assert.equal(await page.locator('.kb-bottom strong').textContent(),'¥39.00');
    await page.locator('[data-step="1"]').click();
    await page.waitForFunction(()=>document.querySelector('.kb-bottom strong').textContent==='¥78.00');
    assert.equal(page.url(),url);
    assert.equal(await page.locator('.kb-bottom a').getAttribute('href'),'/shop.html#bag');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.kb-cart').isVisible(),false);
  } finally {await page.close()}
});

test('mobile member, address, security and checkout views stay separate', async () => {
  const page=await browser.newPage({locale:'zh-CN',viewport:{width:375,height:812}});
  try {
    await page.route('**/api/state',route=>route.fulfill({json:{
      email:'demo',addresses:[],orders:[],reviews:[],inquiries:[],
      cart:[{sku:'paw-nose-balm',qty:1,title:'爪鼻膏',unit:3900,image:'/assets/8c05addb232f7fd9.webp'}]
    }}));
    await page.goto(base+'/shop.html');
    await page.locator('.member-links').waitFor();
    assert.equal(await page.locator('[data-cart-add],.shelf,[href="#store"]').count(),0);
    await page.locator('nav [data-cart-open]').click();
    assert.equal(page.url(),base+'/shop.html');
    await page.locator('.kb-bottom a').click();
    await page.locator('#delivery form').waitFor();
    assert.equal(await page.locator('[type=password]').count(),0);
    await page.locator('nav [href="#member"]').click();
    await page.locator('[href="#security"]').click();
    await page.locator('#password').waitFor();
    assert.equal(await page.locator('[data-form=address]').count(),0);
    await page.locator('nav [href="#orders"]').click();
    await page.locator('h1:text("我的订单")').waitFor();
    assert.equal(await page.locator('[data-cart-add],.shelf,[href="#store"]').count(),0);
  } finally {await page.close()}
});
