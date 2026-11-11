import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveInput, pickTargetWindow, mergeSuggestions } from '../extension/lib/model.js';

const S = 'https://duckduckgo.com/?q=%s';
test('resolveInput: urls', () => {
  assert.equal(resolveInput('https://x.y', S), 'https://x.y');
  assert.equal(resolveInput('localhost:8384', S), 'http://localhost:8384');
  assert.equal(resolveInput('comintern/home', S), 'http://comintern/home');
  assert.equal(resolveInput('100.69.13.12:8022', S), 'http://100.69.13.12:8022');
  assert.equal(resolveInput('github.com/marx161-cmd', S), 'https://github.com/marx161-cmd');
  assert.equal(resolveInput('about:addons', S), 'about:addons');
  assert.equal(resolveInput('  example.org  ', S), 'https://example.org');
});
test('resolveInput: searches', () => {
  assert.equal(resolveInput('rust borrow', S), 'https://duckduckgo.com/?q=rust%20borrow');
  assert.equal(resolveInput('kokoro', S), 'https://duckduckgo.com/?q=kokoro');
  assert.equal(resolveInput('what is a.b?', S), 'https://duckduckgo.com/?q=what%20is%20a.b%3F');
});
test('pickTargetWindow', () => {
  const w = [
    { id: 1, type: 'normal', focused: false, lastFocusedAt: 5 },
    { id: 2, type: 'normal', focused: false, lastFocusedAt: 9 },
    { id: 3, type: 'popup', focused: true, lastFocusedAt: 10 },
  ];
  assert.equal(pickTargetWindow(w, 3), 2);
  assert.equal(pickTargetWindow([...w, { id: 4, type: 'normal', focused: true, lastFocusedAt: 1 }], 3), 4);
  assert.equal(pickTargetWindow([w[2]], 3), null);
  assert.equal(pickTargetWindow([], null), null);
});
test('mergeSuggestions', () => {
  const r = mergeSuggestions(
    [{ title: 'h', url: 'https://a' }, { title: 'h2', url: 'https://h' }],
    [{ title: 'b', url: 'https://a' }, { title: 'b2', url: 'https://b' }],
    [{ title: 't', url: 'https://t' }], 3);
  assert.deepEqual(r.map(x => [x.kind, x.url]), [['tab', 'https://t'], ['bookmark', 'https://a'], ['bookmark', 'https://b']]);
  assert.equal(mergeSuggestions([], [], [], 8).length, 0);
});
