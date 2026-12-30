(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.Faultline=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const scenarios={
 normal:{name:'Steady traffic',desc:'Healthy baseline under everyday load.',traffic:320,dbFault:false,apiFault:false,cacheFault:false},
 spike:{name:'Flash sale',desc:'A sudden surge overwhelms a small service fleet.',traffic:1450,dbFault:false,apiFault:false,cacheFault:false},
 database:{name:'Database outage',desc:'The primary database becomes unreachable.',traffic:540,dbFault:true,apiFault:false,cacheFault:false},
 cache:{name:'Cache collapse',desc:'Cache misses send the full workload to storage.',traffic:850,dbFault:false,apiFault:false,cacheFault:true},
 zone:{name:'Region degraded',desc:'Half of the application capacity disappears.',traffic:920,dbFault:false,apiFault:true,cacheFault:false}
};
const defaults={traffic:320,replicas:3,cache:true,autoscale:false,circuit:true,rateLimit:false,dbFault:false,apiFault:false,cacheFault:false};
function initial(config={}){return{tick:0,queue:0,replicas:config.replicas||3,breaker:'CLOSED',openTicks:0,total:0,success:0,errors:0,latencySamples:[],history:[],last:null}}
function step(prev,config){
 const c={...defaults,...config},tick=prev.tick+1;
 let replicas=c.autoscale?clamp(prev.replicas||c.replicas,c.replicas,10):c.replicas;
 const incoming=Math.max(0,Math.round(c.traffic*(1+0.045*Math.sin(tick*1.29)+0.025*Math.cos(tick*.72))));
 const admitted=c.rateLimit?Math.min(incoming,replicas*245):incoming;
 const limited=incoming-admitted,available=Math.max(1,c.apiFault?Math.floor(replicas/2):replicas),apiCapacity=available*215;
 const waiting=prev.queue+admitted,processed=Math.min(waiting,apiCapacity);
 const queued=Math.min(waiting-processed,900),overflow=waiting-processed-queued;
 const hitRate=c.cache&&!c.cacheFault?.78:0;
 const hits=Math.round(processed*hitRate),dbRequests=processed-hits;
 const dbCapacity=c.dbFault?0:420;
 const dbSuccess=Math.min(dbRequests,dbCapacity);
 let breaker=c.circuit?prev.breaker:'DISABLED',openTicks=0;
 if(c.circuit){
   if(c.dbFault){breaker='OPEN';openTicks=prev.openTicks+1}
   else if(prev.breaker==='OPEN'){breaker='HALF-OPEN';openTicks=0}
   else breaker='CLOSED';
 }
 const success=hits+dbSuccess,fail=dbRequests-dbSuccess;
 const errors=limited+overflow+fail;
 const utilization=processed/Math.max(1,apiCapacity);
 const dbLoad=dbRequests/420;
 const latency=Math.round(20+utilization*65+Math.min(queued/Math.max(1,apiCapacity)*1000,1800)+(dbRequests?Math.min(dbLoad,2)*52:0)+(c.dbFault&&!c.circuit?720:0));
 const p95=Math.round(latency*(1.22+Math.min(queued/900,.75)));
 if(c.autoscale&&tick%3===0){if((utilization>.75||queued>0)&&replicas<10)replicas++;else if(utilization<.32&&queued===0&&replicas>c.replicas)replicas--}
 const total=prev.total+incoming,successTotal=prev.success+success,errorsTotal=prev.errors+errors;
 const last={tick,incoming,admitted,limited,available,replicas:available,apiCapacity,processed,queued,overflow,hits,dbRequests,dbSuccess,fail,errors,success,utilization,dbLoad,latency,p95,breaker,availability:success+errors?success/(success+errors)*100:100,cost:Math.round((replicas*.042+(c.cache?.025:0)+.12)*100)/100};
 const history=[...prev.history,last].slice(-60);
 return{tick,queue:queued,replicas,breaker,openTicks,total,success:successTotal,errors:errorsTotal,history,last};
}
function run(config,seconds=60){let state=initial(config);for(let i=0;i<seconds;i++)state=step(state,config);return state}
function summarize(s){const n=s.history.length||1;return{availability:s.success+s.errors?s.success/(s.success+s.errors)*100:100,successRps:s.success/Math.max(1,s.tick),latency:s.history.reduce((a,b)=>a+b.p95,0)/n,errors:s.errors,queue:s.queue,cost:s.history.reduce((a,b)=>a+b.cost,0)/n}}
function optimize(config){
 let best=null;
 for(let replicas=1;replicas<=10;replicas++)for(let m=0;m<16;m++){
  const design={...defaults,...config,replicas,cache:!!(m&1),autoscale:!!(m&2),circuit:!!(m&4),rateLimit:!!(m&8)};
  const state=run(design),result=summarize(state);
  if(result.availability<99.9||state.queue>0)continue;
  if(!best||result.cost<best.result.cost||(result.cost===best.result.cost&&result.latency<best.result.latency))best={design,result};
 }
 return best;
}
return{optimize,defaults,scenarios,initial,step,run,summarize}
});
