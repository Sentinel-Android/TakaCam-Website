import test from 'node:test';
import assert from 'node:assert/strict';
import {render} from './render.mjs';

test('USB walkthrough carries the same icon as the header inside the moving laptop', async () => {
  const {html}=await render();
  const brand=html.match(/class="brand-mark"><img src="([^"]+)"/)[1];
  const laptop=html.split('class="usb-demo-laptop"')[1].split('class="usb-demo-phone"')[0];
  assert.ok(laptop.includes('class="usb-laptop-mark"'));
  assert.ok(laptop.includes('href="'+brand+'"'));
  assert.match(laptop,/>TakaCam<\/text>/);
});

test('The camera footer keeps navigation and omits the development hardware list', async () => {
  const {html}=await render();
  const footer=html.split('<footer')[1].split('</footer>')[0];
  assert.doesNotMatch(footer,/test-device|DEVELOPMENT TEST DEVICES|Galaxy/);
  assert.match(footer,/href="\.\/privacy.html"/);
  assert.match(footer,/href="https:\/\/aditusan\.dev\/"/);
  assert.match(footer,/href="https:\/\/github\.com\/Sentinel-Android/);
});
