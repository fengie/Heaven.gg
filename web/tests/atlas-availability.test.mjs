import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const html = readFileSync(new URL('../../apps/aion2-value-atlas/index.html', import.meta.url), 'utf8');
const catalog = html.match(/<script id="catalog" type="application\/json">([\s\S]*?)<\/script>/)[1];
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];

function openAtlas(day, weights = [55, 30, 15]) {
  const values = { fashion: weights[0], play: weights[1], power: weights[2],
    category: 'all', search: '', sort: 'score', budget: 20, mileWeight: 0 };
  const nodes = { catalog: { textContent: catalog } };
  const get = id => nodes[id] ??= { value: values[id] ?? '', addEventListener() {}, appendChild() {} };
  const document = { getElementById: get, querySelectorAll: () => [], createElement: () => ({}) };
  class Clock extends Date { constructor() { super(day + 'T00:00:00Z'); } }
  vm.runInNewContext(script, { document, location: { hash: '' }, Date: Clock }, { timeout: 2000 });
  return { top: get('bestFits').innerHTML, history: get('productGrid').innerHTML };
}

test('dated listings leave the shortlist on the reported end date but remain searchable', () => {
  const first = openAtlas('2026-10-09');
  assert.match(first.top, /Season 1 Daeva Pass/);
  assert.match(first.top, /Featured Atelier/);
  assert.doesNotMatch(openAtlas('2026-10-28').top, /Featured Atelier/);
  assert.match(openAtlas('2026-12-14').top, /Season 1 Daeva Pass/);
  const ended = JSON.parse(catalog).products.filter(p => /2026/.test(p.availability));
  assert.equal(ended.length, 8);
  for (const weights of [[55,30,15], [100,0,0], [0,100,0], [0,0,100]]) {
    const { top, history } = openAtlas('2026-12-15', weights);
    assert.match(top, /Special Quai Membership/);
    for (const item of ended) {
      assert.ok(!top.includes(item.name), item.name);
      assert.ok(history.includes(item.name), item.name);
    }
    assert.equal(history.match(/At or past the reported end date/g)?.length, 8);
  }
});
