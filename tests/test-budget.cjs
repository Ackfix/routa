const assert = require('node:assert/strict');
const {amount, estimate, splitCost} = require('../addon-budget.js');
const trip = {distance: '150', consumption: '7,5', unitPrice: '1.85'};
assert.equal(amount('7,5', 100), 7.5);
assert.equal(amount('0', 100), 0);
assert.equal(amount('', 100), null);
assert.equal(amount('', 100, true), 0);
assert.equal(amount('-1', 100), null);
assert.equal(amount('1e3', 10000), null);
assert.equal(amount('7,5.6', 100), null);
assert.equal(amount('101', 100), null);
const fuel = estimate(trip);
assert.equal(fuel.quantity, 11.25);
assert.equal(fuel.energy, 2081);
assert.equal(fuel.total, 2081);
assert.equal(estimate({...trip,toll:'10',parking:'5.25',other:'0.5'}).total,3656);
assert.equal(estimate({distance:'100',consumption:'18',unitPrice:'0,40'}).total,720);
assert.equal(estimate({...trip,unitPrice:'0'}).total,0);
assert.equal(estimate({...trip,distance:'0'}),null);
assert.equal(estimate({...trip,unitPrice:''}),null);
assert.equal(estimate({...trip,consumption:'0'}),null);
assert.equal(estimate({...trip,toll:'-1'}),null);
assert.equal(estimate({...trip,parking:'n/a'}),null);
assert.deepEqual(splitCost('100', '3'), {total:10000,people:3,base:3333,extra:1});
assert.deepEqual(splitCost('0.01', '3'), {total:1,people:3,base:0,extra:1});
assert.deepEqual(splitCost('0', '3'), {total:0,people:3,base:0,extra:0});
assert.deepEqual(splitCost('12.5','1'),{total:1250,people:1,base:1250,extra:0});
assert.equal(splitCost('9', '0'),null);
assert.equal(splitCost('9', '1.5'),null);
assert.equal(splitCost('9', '1000'),null);
assert.equal(splitCost('', '3'),null);
assert.equal(splitCost('-1', '3'),null);
for (let n=1;n<=50;n++) {
  const v=splitCost('123.45',n);
  assert.equal(v.extra*(v.base+1)+(n-v.extra)*v.base,12345);
}
console.log('Budget and split: 78 deterministic assertions passed');
const { translate, TRANSLATIONS, LANG_INDEX } = require('../addon-budget.js');
const expected = [
  'Currency', 'Trip budget', 'Estimate trip costs. You can change the distance and all values.',
  'Fuel', 'Electricity', 'Current route', 'Total distance (km)', 'Tolls / road pass (optional)',
  'Parking (optional)', 'Other costs (optional)',
  'Enter your own prices and estimate tolls and parking. Blank fields exclude that cost. No live prices; hills, traffic and weather can change consumption.',
  'Calculate budget', 'Consumption (kWh/100 km)', 'Price per kWh', 'Consumption (L/100 km)', 'Price per litre',
  'Enter a positive distance and consumption, and valid, non-negative amounts.', 'Estimated total',
  'Estimated electricity', 'Estimated fuel', 'Tolls / road pass', 'Parking', 'Other costs', 'Split costs',
  'Split an amount between everyone who pays, including the driver if they contribute.',
  'Estimated budget copied from the calculation. Change it if you know the actual costs.',
  'Total amount to split', 'Number of people', 'Calculate shares',
  'Enter a non-negative amount and a whole number of people (1 to 999).',
  'Per person', 'Share rounded up to the next cent', 'people', 'Remaining share', 'Total amount',
  'The shares add up exactly to the amount being split (rounded to cents). No payment or message sent.'
];
assert.deepEqual(Object.keys(TRANSLATIONS).sort(), expected.slice().sort());
assert.deepEqual(Object.keys(LANG_INDEX).sort(), ['de','es','it','pt','sq','sr','tr']);
let count = 0;
for(const msg of expected) {
  assert.equal(translate('French test',msg,{lang:'fr'}),'French test');
  assert.equal(translate('French test',msg,{lang:'en'}),msg);
  count+=2;
  for (const lang of Object.keys(LANG_INDEX)) {
    const t=translate('French test',msg,{lang,t:()=> 'partial'});
    assert.equal(t,TRANSLATIONS[msg][LANG_INDEX[lang]]);
    assert.ok(t.trim().length > 0);
    assert.notEqual(t, 'French test');
    count+=3;
    if(msg.includes('1 to 999')) { assert.ok(t.includes('1') && t.includes('999')); count++; }
    if(msg.includes('(km)')) { assert.ok(t.includes('(km)')); count++; }
    if(msg.includes('kWh/100 km')) { assert.ok(t.includes('kWh/100 km')); count++; }
    if(msg.includes('L/100 km')) { assert.ok(t.includes('L/100 km')); count++; }
  }
}
assert.equal(translate('Bonjour','Hello',{lang:'xx',t:()=> 'Hallo'}),'Hallo');
assert.equal(translate('Bonjour','Hello',{lang:'xx',t:()=> 'Bonjour'}),'Hello');
console.log('Budget i18n: 36 messages across 9 languages; four literal placeholders preserved; '+(count+4)+' assertions passed');
