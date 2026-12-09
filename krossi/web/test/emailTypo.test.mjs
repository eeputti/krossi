import { test } from 'node:test';
import assert from 'node:assert/strict';
import { suggestEmail, isSurelyWrong } from '../src/lib/emailTypo.js';

test('suggests the meant address for common typos', () => {
  assert.equal(suggestEmail('katlin@gmail.con'), 'katlin@gmail.com');
  assert.equal(suggestEmail('x@gmial.com'), 'x@gmail.com');
  assert.equal(suggestEmail('x@gmail.co'), 'x@gmail.com');
  assert.equal(suggestEmail('x@hotmial.fi'), 'x@hotmail.fi');
  assert.equal(suggestEmail('x@outlok.com'), 'x@outlook.com');
  assert.equal(suggestEmail('x@icloud.cmo'), 'x@icloud.com');
  assert.equal(suggestEmail('x@luukku.fii'), 'x@luukku.fi');
});

test('leaves real addresses alone', () => {
  for (const a of ['x@gmail.com', 'X@Gmail.Com', 'x@hotmail.fi', 'x@mail.com', 'x@aalto.fi', 'x@yritys.fi', 'x@gmail.fi', 'x@hotmail.se', '']) {
    assert.equal(suggestEmail(a), null, a);
  }
});

test('isSurelyWrong only for endings that are no top-level domain', () => {
  assert.equal(isSurelyWrong('x@gmail.con'), true);
  assert.equal(isSurelyWrong('x@gmail.com'), false);
  assert.equal(isSurelyWrong('x@gmail.co'), false);
  assert.equal(isSurelyWrong('x@gmial.com'), false);
});
