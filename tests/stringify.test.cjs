const {test}=require('node:test');
const assert=require('node:assert/strict');
const core=require('../format/core.js');

test('JSON to string compacts and escapes without changing long numeric tokens',()=>{
 const source=' { "code": 0, "desc": "测试", "orderId": 9007199254740993123, "items": [ { "num": 5, "price": 3.00 } ] } ';
 const compact='{"code":0,"desc":"测试","orderId":9007199254740993123,"items":[{"num":5,"price":3.00}]}';
 const result=core.stringifyJSON(source);
 assert.equal(result,JSON.stringify(compact));
 assert.equal(JSON.parse(result),compact);
});

test('JSON to string preserves embedded whitespace, quotes and backslashes',()=>{
 const source=String.raw`[ "a b", "quote: \" and path: C:\\tmp", "line\nend", true, null ]`;
 const compact=String.raw`["a b","quote: \" and path: C:\\tmp","line\nend",true,null]`;
 assert.equal(JSON.parse(core.stringifyJSON(source)),compact);
});

test('JSON to string rejects malformed JSON',()=>{
 assert.throws(()=>core.stringifyJSON('{"a":}'),SyntaxError);
});
