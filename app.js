'use strict';
const F=window.Faultline,$=id=>document.getElementById(id),fmt=n=>Math.round(n).toLocaleString('en-US'),pct=n=>n.toFixed(1)+'%';
let config={...F.defaults},state,active='normal',paused=false,events=[],lastHealth='';
const shared=new URLSearchParams(location.hash.slice(1));
for(const k in config)if(shared.has(k)){const v=Number(shared.get(k));if(Number.isFinite(v))config[k]=typeof config[k]==='boolean'?v===1:k==='traffic'?Math.min(2200,Math.max(50,v)):Math.min(10,Math.max(1,Math.round(v)));active=''}
state=F.initial(config);
let marks=[];
const css=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const patternDefs=[['cache','Redis caching','Serve repeated reads from cache'],['autoscale','Horizontal autoscaling','Add replicas under pressure'],['circuit','Circuit breaker','Fail fast if storage is down'],['rateLimit','Rate limiting','Reject excess gateway requests']];
const faultDefs=[['dbFault','Database outage'],['cacheFault','Cache outage'],['apiFault','App node failure']];
function log(message,severity='green'){events.unshift({message,severity,tick:state.tick});events=events.slice(0,35);renderEvents()}
function renderEvents(){$('events').replaceChildren(...events.map(e=>{let div=document.createElement('div');div.className='event';let dot=document.createElement('i');dot.className='dot '+e.severity;let message=document.createElement('span');message.textContent=e.message;let time=document.createElement('time');time.textContent='+'+e.tick+'s';div.append(dot,message,time);return div}));if(!events.length){$('events').textContent='No recent events.'}}
for(const [key,s] of Object.entries(F.scenarios)){const b=document.createElement('button');b.className='scenario';b.dataset.scenario=key;b.textContent=s.name;b.title=s.desc;b.onclick=()=>{Object.assign(config,{traffic:s.traffic,dbFault:s.dbFault,apiFault:s.apiFault,cacheFault:s.cacheFault});active=key;sync();marks.push({tick:state.tick+1,label:s.name});log('Scenario: '+s.name,key==='normal'?'green':'amber');refresh();};$('scenarios').append(b)}
for(const [key,name,desc] of patternDefs){const label=document.createElement('label');label.className='toggle';label.innerHTML='<span><strong>'+name+'</strong><small>'+desc+'</small></span><input type="checkbox" class="switch" id="'+key+'" aria-label="'+name+'">';$('toggles').append(label);$(key).onchange=e=>{config[key]=e.target.checked;log(name+(config[key]?' enabled':' disabled'));refresh()}}
for(const [key,name] of faultDefs){const b=document.createElement('button');b.id=key;b.className='fault';b.innerHTML=name+'<span>+</span>';b.onclick=()=>{config[key]=!config[key];active='';sync();marks.push({tick:state.tick+1,label:name+(config[key]?'':' fixed')});log(name+(config[key]?' injected':' resolved'),config[key]?'red':'green');refresh()};$('faults').append(b)}
let searched='';
const workload=()=>[config.traffic,config.dbFault,config.cacheFault,config.apiFault].join();
function sync(){
 if(searched&&searched!==workload()){searched='';$('optimum').textContent='Traffic or faults changed. Run the search again.'}
 $('traffic').value=config.traffic;$('traffic-value').textContent=fmt(config.traffic);$('replicas-value').textContent=config.replicas;
 $('dec').disabled=config.replicas<=1;$('inc').disabled=config.replicas>=10;
 document.querySelectorAll('.scenario').forEach(b=>{b.classList.toggle('active',b.dataset.scenario===active);b.setAttribute('aria-pressed',b.dataset.scenario===active)});
 for(const [key] of patternDefs)$(key).checked=config[key];
 for(const [key] of faultDefs){$(key).classList.toggle('active',config[key]);$(key).querySelector('span').textContent=config[key]?'×':'+';$(key).setAttribute('aria-pressed',config[key])}
}
$('traffic').oninput=e=>{config.traffic=Number(e.target.value);active='';sync();if(paused)refresh()};
$('traffic').onchange=()=>log('Traffic set to '+fmt(config.traffic)+' req/s');
function replica(d){config.replicas=Math.max(1,Math.min(10,config.replicas+d));sync();log('Replica target: '+config.replicas);refresh()}
$('dec').onclick=()=>replica(-1);$('inc').onclick=()=>replica(1);
$('pause').onclick=()=>{paused=!paused;$('pause').textContent=paused?'Resume':'Pause';$('session-status').textContent=paused?'Paused':'Running';log(paused?'Simulation paused':'Simulation resumed')};
$('reset').onclick=()=>{config={...F.defaults};state=F.initial(config);active='normal';events=[];lastHealth='';marks=[];$('benchmark').textContent='';$('optimum').textContent='';paused=false;$('pause').textContent='Pause';$('session-status').textContent='Running';sync();log('Session initialized');tick()};
$('clear').onclick=()=>{events=[];renderEvents()};
function node(id,condition){$(id).classList.toggle('amber',condition==='amber');$(id).classList.toggle('red',condition==='red')}
function status(id,val,kind=''){$(id).textContent=val;$(id).className='metric-value '+(kind?kind+'-text':'')}
function setLoad(id,val){const el=$(id);el.style.width=Math.min(100,val*100)+'%';el.style.background=val>.95?'var(--red)':val>.75?'var(--amber)':'var(--green)'}
function insight(title,body,kind=''){return '<div class="insight '+kind+'"><strong>'+title+'</strong><p>'+body+'</p></div>'}
function analyze(m){
 let items=[];
 if(config.dbFault)items.push(insight('Storage unavailable',config.circuit?'The open circuit fails database-bound requests quickly; cache hits can still succeed. Restore storage to recover.':'Database-bound requests fail and incur a timeout penalty. Enable the circuit breaker to reduce tail latency.','danger'));
 if(config.cacheFault||!config.cache)items.push(insight('Cache bypassed','All processed requests reach the database. Restore caching to reduce database pressure.','warn'));
 if(m.queued>0)items.push(insight('Backpressure detected',fmt(m.queued)+' requests are queued. Increase replica count or enable autoscaling to reduce wait time.','warn'));
 if(m.dbLoad>1&&!config.dbFault)items.push(insight('Database bottleneck','Database demand exceeds 420 req/s. Extra app replicas alone cannot fix storage saturation.','danger'));
 if(m.limited)items.push(insight('Gateway protection',fmt(m.limited)+' requests rejected this second to limit overload. This protects internal capacity but reduces user-visible availability.','warn'));
 if(config.apiFault)items.push(insight('Replica loss','Only '+m.replicas+' app replicas are serving. Scale out or restore the failed nodes.','danger'));
 if(!items.length)items.push(insight('Architecture stable','Current capacity can handle the workload. Try Flash sale or inject an outage to test recovery.'));
 if(m.availability<99.9)items.push(insight('SLO at risk','Resolved-request availability is '+pct(m.availability)+' versus a 99.9% target. Check the bottlenecks above.','warn'));
 $('diagnosis').innerHTML=items.slice(0,3).join('');
}
function render(m){
 $('clock').textContent=state.tick+'s';
 status('availability',pct(m.availability),m.availability>=99.9?'green':m.availability>=95?'amber':'red');
 $('availability-sub').textContent=m.availability>=99.9?'Within 99.9% target':'Below 99.9% target';
 status('latency',fmt(m.p95)+' ms',m.p95>500?'red':m.p95>200?'amber':'');
 status('throughput',fmt(m.success));$('throughput-sub').textContent='of '+fmt(m.incoming)+' incoming req/s';
 let errorRate=m.success+m.errors?m.errors/(m.success+m.errors)*100:0;status('error-rate',pct(errorRate),errorRate>5?'red':errorRate>0?'amber':'green');
 $('error-sub').textContent=fmt(m.errors)+' failed or rejected';
 $('client-stat').textContent=fmt(m.incoming)+' req/s';$('gateway-stat').textContent=fmt(m.admitted)+' admitted';
 $('app-stat').textContent=m.replicas+' active · '+Math.round(m.utilization*100)+'%';$('cache-stat').textContent=m.hits?fmt(m.hits)+' hits/s':config.cacheFault?'Offline':'Bypassed';
 $('db-stat').textContent=config.dbFault?'UNREACHABLE':fmt(m.dbRequests)+' queries/s';
 setLoad('app-load',m.utilization);setLoad('db-load',m.dbLoad);
 node('node-gateway',m.limited?'amber':'');node('node-app',config.apiFault?'red':m.utilization>.9?'amber':'');node('node-cache',config.cacheFault?'red':!config.cache?'amber':'');node('node-db',config.dbFault?'red':m.dbLoad>.9?'amber':'');
 $('queue').textContent=fmt(m.queued);$('breaker').textContent=m.breaker;$('breaker').className=m.breaker==='OPEN'?'red-text':m.breaker==='HALF-OPEN'?'amber-text':'green-text';$('cost').textContent='$'+m.cost.toFixed(2)+'/hr';
 $('topology-status').textContent=m.errors||m.queued?'Degraded service':'All services operational';$('topology-status').className=m.errors?'red-text':m.queued?'amber-text':'green-text';
 analyze(m);drawChart();
}
function tick(){let before=state.replicas;state=F.step(state,config);render(state.last);if(state.replicas!==before&&config.autoscale)log('Autoscaler: '+before+' → '+state.replicas+' replicas');let health=state.last.errors?'errors':state.queue?'queue':'healthy';if(lastHealth&&health!==lastHealth)log(health==='healthy'?'Service recovered':health==='queue'?'Request queue growing':'Errors detected',health==='healthy'?'green':health==='queue'?'amber':'red');lastHealth=health}
function refresh(){if(paused){const preview=F.step(state,config);render(preview.last)}else tick()}
function drawChart(){const canvas=$('chart'),box=canvas.getBoundingClientRect();if(!box.width)return;const dpr=window.devicePixelRatio||1;canvas.width=box.width*dpr;canvas.height=box.height*dpr;const ctx=canvas.getContext('2d');ctx.scale(dpr,dpr);const w=box.width,h=box.height,left=48,right=15,top=20,bottom=28,innerW=w-left-right,innerH=h-top-bottom;const history=state.history;const max=Math.max(200,Math.ceil(Math.max(...history.map(m=>Math.max(m.success,m.errors)),0)/200)*200);ctx.font='12px system-ui';ctx.lineWidth=1;ctx.fillStyle=css('--muted');for(let i=0;i<=4;i++){const y=top+i*innerH/4;ctx.strokeStyle=css('--line');ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(w-right,y);ctx.stroke();ctx.fillText(fmt(max*(1-i/4)),6,y+3)}const x=i=>left+(i/Math.max(1,59))*innerW,y=v=>top+innerH-v/max*innerH;const offset=60-history.length;for(let i=0;i<=3;i++){const xx=left+i*innerW/3;ctx.fillStyle=css('--muted');ctx.textAlign=i===0?'left':i===3?'right':'center';ctx.fillText(i===3?'now':(60-i*20)+'s ago',xx,h-7)}ctx.textAlign='left';let row=0;for(const k of marks){const i=history.findIndex(m=>m.tick===k.tick);if(i<0)continue;const xx=x(offset+i);ctx.strokeStyle=ctx.fillStyle=css('--accent');ctx.setLineDash([3,3]);ctx.beginPath();ctx.moveTo(xx,top);ctx.lineTo(xx,top+innerH);ctx.stroke();ctx.setLineDash([]);ctx.textAlign=xx>w*.7?'right':'left';ctx.fillText(k.label,xx+(xx>w*.7?-5:5),top+10+(row++%3)*15)}ctx.textAlign='left';for(const [key,color] of [['success',css('--green')],['errors',css('--red')]]){if(!history.length)continue;ctx.beginPath();history.forEach((m,i)=>i===0?ctx.moveTo(x(offset+i),y(m[key])):ctx.lineTo(x(offset+i),y(m[key])));ctx.strokeStyle=color;ctx.lineWidth=2.2;ctx.stroke();const last=history.at(-1);ctx.fillStyle=color;ctx.beginPath();ctx.arc(x(59),y(last[key]),3,0,Math.PI*2);ctx.fill()}}
$('compare').onclick=()=>{const baseline={...config,replicas:2,cache:false,autoscale:false,circuit:false,rateLimit:false},base=F.summarize(F.run(baseline)),optimized=F.summarize(F.run(config));const rows=[['Availability',pct(base.availability),pct(optimized.availability),optimized.availability>=base.availability],['Avg. estimated P95',fmt(base.latency)+' ms',fmt(optimized.latency)+' ms',optimized.latency<=base.latency],['Successful req/s',fmt(base.successRps),fmt(optimized.successRps),optimized.successRps>=base.successRps],['Total errors',fmt(base.errors),fmt(optimized.errors),optimized.errors<=base.errors],['Estimated hourly cost','$'+base.cost.toFixed(2),'$'+optimized.cost.toFixed(2),optimized.cost<=base.cost]];$('benchmark').innerHTML='<table class="bench-table"><thead><tr><th>Metric</th><th>Baseline</th><th>Current design</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+r[0]+'</td><td>'+r[1]+'</td><td class="'+(r[3]?'green-text':'amber-text')+'">'+r[2]+'</td></tr>').join('')+'</tbody></table><div class="benchmark-note">Same traffic and injected failures; fresh simulation for 60 ticks. Baseline uses 2 replicas without resilience patterns. Cost is illustrative, not a cloud quote.</div>';log('Architecture benchmark completed')};
$('export').onclick=()=>{const keys=['tick','incoming','success','errors','queued','p95','replicas','hits','dbRequests','availability','cost','breaker'];const rows=[keys.join(','),...state.history.map(m=>keys.map(k=>m[k]).join(','))];const url=URL.createObjectURL(new Blob([rows.join('\n')],{type:'text/csv'}));const a=document.createElement('a');a.href=url;a.download='faultline-telemetry.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);log('Telemetry exported')};
window.addEventListener('resize',drawChart);
$('optimize').onclick=()=>{
 const best=F.optimize(config),box=$('optimum');box.textContent='';searched=workload();
 if(!best){box.textContent=config.dbFault?'No setup reaches 99.9% while the database is down. Restore it, or add a replica database to the model.':'No setup with up to 10 replicas reaches 99.9% at this load.';return}
 const d=best.design,on=patternDefs.filter(([k])=>d[k]).map(p=>p[1]);
 const text=document.createElement('p');text.textContent=d.replicas+' replicas with '+(on.join(', ')||'no extra patterns')+'. About $'+best.result.cost.toFixed(2)+'/hr. ';
 const use=document.createElement('button');use.textContent='Apply design';use.onclick=()=>{for(const k of ['replicas','cache','autoscale','circuit','rateLimit'])config[k]=d[k];active='';sync();marks.push({tick:state.tick+1,label:'New design'});log('Cheapest design applied');refresh()};
 box.append(text,use);
};
$('share').onclick=async()=>{const q=new URLSearchParams();for(const k in F.defaults)q.set(k,Number(config[k]));history.replaceState(null,'','#'+q);try{await navigator.clipboard.writeText(location.href);log('Link copied')}catch{log('Copy the link from the address bar','amber')}};
function theme(t){document.documentElement.dataset.theme=t;try{localStorage.setItem('theme',t)}catch{}drawChart()}
$('theme').onclick=()=>theme(document.documentElement.dataset.theme==='dark'?'light':'dark');
let saved;try{saved=localStorage.getItem('theme')}catch{}
theme(saved||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'));
document.addEventListener('keydown',e=>{if(e.code==='Space'&&!e.target.closest('button,input,a')){e.preventDefault();$('pause').click()}});
sync();log('Session initialized');tick();
setInterval(()=>{if(!paused)tick()},1000);
