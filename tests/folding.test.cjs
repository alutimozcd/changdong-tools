const {test}=require('node:test');
const assert=require('node:assert/strict');
const core=require('../format/core.js');

test('JSON folding follows structure, ignores brackets in strings, and keeps raw numbers',()=>{
 const text=core.formatJSON('{"orderId":1065102260000010770,"items":[{"text":"} ] { [","price":3.00}],"empty":{}}');
 const ranges=core.foldingRanges(text,'JSON');
 assert.equal(ranges.length,3);
 const rows=text.split('\n');
 assert.equal(rows[ranges[0].start],'{');
 assert.equal(rows[ranges[0].end],'}');
 assert.equal(rows[ranges[1].start].trim(),'"items": [');
 const view=core.foldedView(rows,ranges,new Set([ranges[1].start]));
 assert.ok(!view.text.includes('"price"'));
 assert.ok(view.text.includes('1065102260000010770'));
 assert.equal(core.foldedView(rows,ranges,new Set()).text,text);
 assert.equal(core.foldedView(rows,ranges,new Set(ranges.map(r=>r.start))).rows.length,1);
 assert.equal(text.includes('3.00'),true);
});

test('XML folding ignores comments, CDATA and quoted >, preserving original row numbers',()=>{
 const text='<?xml version="1.0"?>\n<root note="a > b">\n  <!-- <fake>\n  </fake> -->\n  <items>\n    <item/>\n  </items>\n  <![CDATA[<x>\n  </x>]]>\n</root>';
 const ranges=core.foldingRanges(text,'XML');
 assert.deepEqual(ranges.map(r=>[r.start,r.end]),[[1,9],[4,6]]);
 const view=core.foldedView(text.split('\n'),ranges,new Set([4]));
 assert.deepEqual(view.rows,[0,1,2,3,4,7,8,9]);
 assert.ok(view.text.includes('…'));
 assert.equal(core.foldedView(text.split('\n'),ranges,new Set()).text,text);
});

test('single-line values and mixed XML cannot swallow adjacent content',()=>{
 assert.deepEqual(core.foldingRanges('{"a":{}}','JSON'),[]);
 assert.deepEqual(core.foldingRanges('<p>before <b>bold</b> after</p>','XML'),[]);
 const mixed='<root>\n  <p>hello <b>one\ntwo</b> tail</p>\n</root>';
 const ranges=core.foldingRanges(mixed,'XML');
 assert.equal(ranges.length,2);
 assert.deepEqual(ranges.map(r=>[r.start,r.end]),[[0,3],[1,2]]);
});
