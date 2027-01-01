/* Thinking Pond 002. Observation/readout, not a claim of physical computation.
   The luma coefficients and crop principle inherit SkyMirror 002. */
(function(root){
"use strict";
const SCHEMA="thinking-pond.session/v1", PLAN="pond-002-frozen-v1", N=8, COUNT=16;
const conditions=["water","dry","sham","geometry"];
const sessions=conditions.flatMap(c=>(c==="geometry"?["holdout"]:["train","holdout"]).flatMap(p=>[1,2].map(n=>({id:c+"-"+p+"-"+n,condition:c,split:p,seed:8027+conditions.indexOf(c)*1000+(p==="train"?0:500)+n*31}))));
const byId=Object.fromEntries(sessions.map(s=>[s.id,s]));
function rng(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}}
function shuffle(arr,r){for(let i=arr.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]]}return arr}
function schedule(id){const s=byId[id];if(!s)throw Error("Unknown session");return shuffle(Array.from({length:COUNT},(_,i)=>[Math.floor(i%4/2),i%2]),rng(s.seed))}
function fail(msg){throw Error(msg)}
function check(ok,msg){if(!ok)fail(msg)}
function luma(r,g,b){return Math.max(0,Math.min(255,Math.round(.2126*r+.7152*g+.0722*b)))}
function validate(s,{partial=false}={}){
 check(s&&s.schema===SCHEMA&&s.plan===PLAN,"Wrong schema or frozen plan");
 const p=byId[s.id];check(p&&s.condition===p.condition&&s.split===p.split,"Unregistered or changed session");
 check(["synthetic-wave-v1","camera-reported-v1"].includes(s.origin),"Unknown origin");
 check(typeof s.started==="string"&&Number.isFinite(Date.parse(s.started)),"Missing start timestamp");
 check(s.setup&&typeof s.setup==="object"&&typeof s.setup.notes==="string"&&s.setup.notes.length<=3000,"Missing setup notes");
 if(s.origin==="camera-reported-v1"){
  check(Number.isFinite(s.setup.cropPercent)&&s.setup.cropPercent>=8&&s.setup.cropPercent<=60&&Number.isInteger(s.setup.videoWidth)&&s.setup.videoWidth>0&&Number.isInteger(s.setup.videoHeight)&&s.setup.videoHeight>0&&["video-frame-callback","currentTime-change"].includes(s.setup.frameMethod),"Camera setup metadata missing");
  check(Array.isArray(s.failedAttempts)&&s.failedAttempts.length<=1000,"Attempt log missing or too large");
 }
 check(Array.isArray(s.trials)&&(partial?s.trials.length<=COUNT:s.trials.length===COUNT),"Whole 16-trial session required");
 const order=schedule(s.id);
 for (let i=0;i<s.trials.length;i++){
  const t=s.trials[i];check(t&&t.index===i&&Array.isArray(t.bits)&&t.bits.join(",")===order[i].join(","),"Trial order/label mismatch");
  check(Array.isArray(t.cues)&&t.cues.length===2&&t.cues.every(Number.isFinite)&&Math.abs(t.cues[0]-600)<=150&&Math.abs(t.cues[1]-1400)<=150,"Cue timing outside tolerance");
  check(Array.isArray(t.frames)&&t.frames.length>=35&&t.frames.length<=180,"Insufficient/excess frames");
  let last=-1;
  for (const f of t.frames){
   check(f&&Number.isFinite(f.t)&&f.t>last&&f.t<=3900,"Invalid/increasing sample time required");last=f.t;
   check(Array.isArray(f.y)&&f.y.length===64&&f.y.every(v=>Number.isInteger(v)&&v>=0&&v<=255),"Invalid 8x8 luminance frame");
  }
  features(t); // requires real coverage of baseline and every poststimulus time bin
 }
 return s;
}
function meanFrames(frames,lo,hi){
 const a=frames.filter(f=>f.t>=lo&&f.t<hi);
 check(a.length>=5,"Timing coverage insufficient in a frozen window");
 check(a.at(-1).t-a[0].t>=180,"Samples concentrated at one instant");
 return Array.from({length:64},(_,i)=>a.reduce((sum,f)=>sum+f.y[i],0)/a.length);
}
function features(t){
 const base=meanFrames(t.frames,0,500), out=[];
 // 4x4 spatial cells, 3 post-cue bins. No command, cue argument,
 // trial ID, time-of-day or session ID in readout. Fixed windows.
 for(const [lo,hi] of [[1850,2350],[2350,2850],[2850,3350]]){
  const a=meanFrames(t.frames,lo,hi);
  for(let y=0;y<8;y+=2)for(let x=0;x<8;x+=2){
   const idx=[y*8+x,y*8+x+1,(y+1)*8+x,(y+1)*8+x+1];
   out.push(idx.reduce((z,i)=>z+a[i]-base[i],0)/4);
  }
 }
 return out;
}
function solve(A,b){
 let m=A.map((row,i)=>[...row,b[i]]), n=b.length;
 for(let i=0;i<n;i++){
  let k=i;for(let j=i+1;j<n;j++)if(Math.abs(m[j][i])>Math.abs(m[k][i]))k=j;
  [m[i],m[k]]=[m[k],m[i]];const u=m[i][i];check(Math.abs(u)>1e-12,"Singular readout");
  for(let j=i;j<=n;j++)m[i][j]/=u;
  for(let k=0;k<n;k++)if(k!==i){let v=m[k][i];for(let j=i;j<=n;j++)m[k][j]-=v*m[i][j]}
 }
 return m.map(row=>row[n]);
}
function fit(rows,y){
 check(rows.length>=8,"Too few training rows");
 const d=rows[0].length,mu=Array.from({length:d},(_,j)=>rows.reduce((s,x)=>s+x[j],0)/rows.length);
 const sd=mu.map((v,j)=>Math.max(.5,Math.sqrt(rows.reduce((s,x)=>s+(x[j]-v)**2,0)/rows.length)));
 const encode=x=>[1,...x.map((v,j)=>(v-mu[j])/sd[j])];
 const X=rows.map(encode),n=d+1;
 const A=Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>X.reduce((s,x)=>s+x[i]*x[j],0)+(i===j&&i>0?4:0)));
 const b=Array.from({length:n},(_,i)=>X.reduce((s,x,j)=>s+x[i]*y[j],0));
 const w=solve(A,b);
 return {predict:x=>encode(x).reduce((s,v,j)=>s+v*w[j],0)>=.5?1:0,score:x=>encode(x).reduce((s,v,j)=>s+v*w[j],0),coefficients:w,mu,sd};
}
const xor=b=>b[0]^b[1];
function rowsFor(ss){return ss.flatMap(s=>s.trials.map(t=>({x:features(t),bits:t.bits,id:s.id})))}
function metric(rows,pred,target){let good=0;const per={};rows.forEach((r,i)=>{const ok=pred[i]===target(r.bits)?1:0;good+=ok;const p=per[r.id]??={correct:0,n:0};p.correct+=ok;p.n++});return{correct:good,n:rows.length,accuracy:good/rows.length,perSession:per}}
function permutation(rows,pred,target){
 const groups={};rows.forEach((r,i)=>(groups[r.id]??=[]).push(i));
 const observed=metric(rows,pred,target).correct, r=rng(29999);let ge=0;
 for(let k=0;k<999;k++){let correct=0;for(const idx of Object.values(groups)){const labels=shuffle(idx.map(i=>target(rows[i].bits)),r);idx.forEach((i,j)=>{if(pred[i]===labels[j])correct++})}if(correct>=observed)ge++}
 return (ge+1)/1000;
}
function evaluate(input){
 check(Array.isArray(input)&&input.length>0,"No sessions");
 const data=input.map(validate), ids=new Set(data.map(s=>s.id));
 check(ids.size===data.length,"Duplicate session, no repeated holdout");
 check(new Set(data.map(s=>s.origin)).size===1,"Do not mix synthetic, camera and file evidence");
 const traces=new Set();
 for(const session of data)for(const trial of session.trials){
  const trace=JSON.stringify(trial.frames);check(!traces.has(trace),"Duplicate optical trace refused");traces.add(trace);
 }
 const missing=sessions.filter(s=>!ids.has(s.id)).map(s=>s.id);
 if(missing.length)return{plan:PLAN,status:"HOLD_MISSING_SESSIONS",origin:data[0].origin,missing};
 const train=c=>rowsFor(data.filter(s=>s.condition===c&&s.split==="train")),test=c=>rowsFor(data.filter(s=>s.condition===c&&s.split==="holdout"));
 const water=train("water"), wtest=test("water"), models=[xor,b=>b[0],b=>b[1]].map(target=>fit(water.map(r=>r.x),water.map(r=>target(r.bits))));
 const linearCommand=fit(water.map(r=>r.bits),water.map(r=>xor(r.bits)));
 const res={};
 for(const c of conditions){
  const rows=test(c), m=models[0], preds=rows.map(r=>m.predict(r.x));
  const bits0=rows.map(r=>models[1].predict(r.x)),bits1=rows.map(r=>models[2].predict(r.x));
  const mixed=rows.filter(r=>xor(r.bits)===1);
  const shuffled=rows.map((r,i)=>rows[Math.floor(i/16)*16+(i+5)%16].x);
  const entry={waterTrainedParity:metric(rows,preds,xor),withinConditionParity:null,
    parityPermutationP:permutation(rows,preds,xor),shiftedField:metric(rows,shuffled.map(x=>m.predict(x)),xor),
    orderOnMixed:metric(mixed,mixed.map(r=>models[1].predict(r.x)),b=>b[0]),
    fourClassCorrect:rows.filter((r,i)=>bits0[i]===r.bits[0]&&bits1[i]===r.bits[1]).length,
    commandLinearParity:metric(rows,rows.map(r=>linearCommand.predict(r.bits)),xor),
    commandExactParity:metric(rows,rows.map(r=>xor(r.bits)),xor),
    constantParity:metric(rows,rows.map(()=>0),xor)};
  if(c!=="geometry"){const tr=train(c), cm=fit(tr.map(r=>r.x),tr.map(r=>xor(r.bits)));entry.withinConditionParity=metric(rows,rows.map(r=>cm.predict(r.x)),xor)}
  res[c]=entry;
 }
 const w=res.water.waterTrainedParity, dry=res.dry.withinConditionParity,sham=res.sham.withinConditionParity;
 // Screening gate, not proof: separate sessions, fixed threshold and controls.
 const gate=w.accuracy>=.75&&Object.values(w.perSession).every(x=>x.correct/x.n>=.6875)&&res.water.parityPermutationP<=.05&&
   w.accuracy-Math.max(dry.accuracy,sham.accuracy,res.dry.waterTrainedParity.accuracy,res.sham.waterTrainedParity.accuracy,res.water.shiftedField.accuracy)>=.15;
 return {plan:PLAN,status:data[0].origin==="synthetic-wave-v1"?"SIMULATION_ONLY":gate?"CANDIDATE_REQUIRES_INDEPENDENT_PHYSICAL_REVIEW":"NOT_SUPPORTED_BY_THIS_CAPTURE",
   origin:data[0].origin,screeningGate:gate,geometryTransport:res.geometry.waterTrainedParity.accuracy>=.75,
   limits:["No advantage over known-command XOR is possible on this task.","Camera/file provenance and actual perturbations require human and independent review.","Permutation assumes trial exchangeability within each session; descriptive only if there is drift.","No physical proof from synthetic data."],results:res};
}
function syntheticTrial(bits,index,r,condition){
 const size=24;
  let a=new Float64Array(size*size),prev=new Float64Array(a.length),frames=[];
  const water=condition==="water"||condition==="geometry", geom=condition==="geometry", phase=r()*Math.PI*2;
  const pulse=(b)=>{let cx=b===0?6:17,cy=geom?8:12;for(let y=1;y<size-1;y++)for(let x=1;x<size-1;x++){const q=(x-cx)**2+(y-cy)**2;a[y*size+x]+=1.6*Math.exp(-q/4)}};
  for(let k=0;k<=112;k++){
   if(water&&k===18)pulse(bits[0]);if(water&&k===42)pulse(bits[1]);
   let next=new Float64Array(a.length);
   for(let y=1;y<size-1;y++)for(let x=1;x<size-1;x++){const i=y*size+x;next[i]=(1.985*a[i]-.985*prev[i]+.19*(a[i-1]+a[i+1]+a[i-size]+a[i+size]-4*a[i]))}
   prev=a;a=next;
   if(k%2===0){const pixels=[];for(let y=0;y<8;y++)for(let x=0;x<8;x++){
    const i=(y*3+1)*size+x*3+1,v=a[i],grad=a[i+1]-a[i-1];
    const baseline=120+6*Math.sin(x*.8+y*.7+phase);
    pixels.push(Math.max(0,Math.min(255,Math.round(baseline+28*v+48*grad**2+(r()-.5)*4))));
   }frames.push({t:k*100/3,y:pixels})}
  }
  return{index,bits,cues:[600,1400],frames};
}
function syntheticSession(id){
 const p=byId[id];check(p,"Unknown session");const r=rng(p.seed+319);
 const trials=schedule(id).map((bits,index)=>syntheticTrial(bits,index,r,p.condition));
 return{schema:SCHEMA,plan:PLAN,id,condition:p.condition,split:p.split,origin:"synthetic-wave-v1",started:"2027-01-01T00:00:00Z",
 setup:{notes:"Numerical finite-difference wave model; optical mapping invented; no physical water"},trials};
}
function feedbackSimulation(){
 const training=sessions.filter(s=>s.condition==="water"&&s.split==="train").flatMap(s=>syntheticSession(s.id).trials);
 const model=fit(training.map(features),training.map(t=>xor(t.bits)));
 const modes={};
 for(const mode of ["WAVE_READOUT","DRY_READOUT","FORCED_ZERO","COMMAND_ORACLE"]){
  let first=0;const trace=[];
  for(let index=0;index<12;index++){
   const bits=[first,Math.floor(index/2)%2],t=syntheticTrial(bits,index,rng(88331+index*31),mode==="DRY_READOUT"?"dry":"water");
   const prediction=mode==="FORCED_ZERO"?0:mode==="COMMAND_ORACLE"?xor(bits):model.predict(features(t));
   const next=prediction===0?1-bits[1]:bits[1];
   trace.push({step:index,bits,prediction,correct:prediction===xor(bits),nextFirst:next,features:features(t).map(x=>Math.round(x*1e6)/1e6)});
   first=next;
  }
  modes[mode]=trace;
 }
 return {schema:"thinking-pond.numerical-feedback/v1",status:"SIMULATION_ONLY",rule:"Readout same→opposite, different→same. Next first input uses previous result; second alternates in pairs (00,11).",modes,
  differsFromForcedZero:modes.WAVE_READOUT.some((t,i)=>t.bits.join()!==modes.FORCED_ZERO[i].bits.join()),
  differsFromDry:modes.WAVE_READOUT.some((t,i)=>t.bits.join()!==modes.DRY_READOUT[i].bits.join()),
  boundary:"New numerical fields are constructed for each adaptive input. No physical actuation, no holdout admission, no efficiency advantage claimed."};
}
const api={SCHEMA,PLAN,N,COUNT,sessions,byId,schedule,luma,validate,features,fit,evaluate,syntheticSession,feedbackSimulation};
if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.Pond=api;
})(globalThis);
