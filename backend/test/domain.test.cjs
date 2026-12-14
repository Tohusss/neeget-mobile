const {test}=require('node:test');const assert=require('node:assert/strict');const {transition,distance}=require('../dist/domain');
test('worker lifecycle',()=>{assert.equal(transition('worker','pending','accept'),'confirmed');assert.equal(transition('worker','confirmed','start'),'in_progress');assert.equal(transition('worker','in_progress','complete'),'completed');});
test('customer cancellation boundaries',()=>{assert.equal(transition('customer','pending','cancel'),'cancelled');assert.equal(transition('customer','in_progress','cancel'),undefined);});
test('invalid role or state denied',()=>{assert.equal(transition('customer','pending','accept'),undefined);assert.equal(transition('worker','completed','start'),undefined);});
test('distance sanity',()=>{assert.equal(distance(23,90,23,90),0);assert.ok(Math.abs(distance(0,0,0,1)-111.195)<0.01);});
