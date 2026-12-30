const {test}=require('node:test');const assert=require('node:assert/strict');const F=require('../engine.js');
test('baseline healthy under normal traffic',()=>{let s=F.run(F.defaults);assert.equal(s.errors,0);assert.equal(s.queue,0)});
test('conserves all request outcomes including backlog',()=>{let s=F.run({...F.defaults,traffic:2100,cache:false,dbFault:true,rateLimit:true});assert.equal(s.total,s.success+s.errors+s.queue)});
test('cache reduces database requests and prevents pressure',()=>{let s=F.run({...F.defaults,traffic:850,replicas:5});let b=F.run({...F.defaults,traffic:850,replicas:5,cache:false});assert.ok(s.errors<b.errors);assert.ok(s.last.dbRequests<b.last.dbRequests)});
test('autoscaling improves throughput under spike',()=>{let b=F.run({...F.defaults,traffic:1450});let s=F.run({...F.defaults,traffic:1450,autoscale:true});assert.ok(s.replicas>3);assert.ok(s.success>b.success)});
test('circuit breaker reduces outage latency',()=>{let b=F.run({...F.defaults,dbFault:true,circuit:false}),s=F.run({...F.defaults,dbFault:true,circuit:true});assert.equal(s.breaker,'OPEN');assert.ok(s.last.p95<b.last.p95)});
test('circuit recovers after outage',()=>{let s=F.run({...F.defaults,dbFault:true});s=F.step(s,F.defaults);assert.equal(s.breaker,'HALF-OPEN');s=F.step(s,F.defaults);assert.equal(s.breaker,'CLOSED')});
test('history stays bounded and benchmark is deterministic',()=>{let c={...F.defaults,traffic:900};assert.equal(F.run(c,120).history.length,60);assert.deepEqual(F.run(c),F.run(c))});
test('optimizer returns a passing design, or null during a database outage',()=>{const best=F.optimize({...F.defaults,traffic:900});assert.ok(best.result.availability>=99.9);assert.equal(F.optimize({...F.defaults,dbFault:true}),null)});
