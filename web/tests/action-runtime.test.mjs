import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const workflow = name => readFileSync(new URL('../../.github/workflows/' + name + '.yml', import.meta.url), 'utf8').replaceAll('\r\n', '\n');

test('Node setup stays consistent across jobs without implicit cache access', () => {
  const pins = new Set();
  for (const name of ['tests', 'site', 'trader']) {
    const steps = workflow(name).split('uses: actions/setup-node@').slice(1);
    assert.ok(steps.length, name);
    for (const step of steps) {
      const pin = step.split(/\s/, 1)[0];
      assert.match(pin, /^[a-f0-9]{40}$/, name);
      pins.add(pin);
      const inputs = step.split('\n      - ')[0];
      assert.ok(inputs.includes("node-version: '22'"), name);
      assert.match(inputs, /^ +package-manager-cache: false$/m, name);
    }
  }
  assert.equal(pins.size, 1);
});
