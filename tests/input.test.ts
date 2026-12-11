import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bindings,controlsVersion,migrateBindings} from '../src/client/input.ts';

test('version two defaults migrate to the requested controls without losing a deliberate remap',()=>{
  const keys=migrateBindings({sprint:'Space',shield:'ShiftLeft',run:'KeyY',tactics:'KeyV',pass:'KeyK',
    roulette:'Digit4',heel:'Digit2'},2);
  assert.equal(keys.sprint,'ShiftLeft');assert.equal(keys.stand,'Space');assert.equal(keys.shield,'KeyC');
  assert.equal(keys.roulette,'Digit2');assert.equal(keys.heel,'Digit4');assert.equal(keys.run,'KeyV');
  assert.equal(keys.pass,'KeyK');assert.equal(new Set(Object.values(keys)).size,Object.keys(keys).length);
  const custom=migrateBindings({...bindings,sprint:'AltLeft'},controlsVersion);
  assert.equal(custom.sprint,'AltLeft');
});
