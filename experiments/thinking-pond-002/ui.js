"use strict";
const $=id=>document.getElementById(id), P=Pond;
for(const s of P.sessions){const o=document.createElement("option");o.value=s.id;o.textContent=s.id;$("session").append(o)}
const video=$("video"),ctx=$("sample").getContext("2d",{willReadFrequently:true});
let stream=null, packet=null, attempt=null, timer=null, callback=null,lastFrame=-1,loaded=[],result=null,feedbackState=null, live=null, liveSaved=false, sessionSaved=false,checkpointSaved=false;
const status=s=>$("status").textContent=s;
const safe=()=>!!stream&&$("safe").checked&&$("notes").value.trim().length>0;
const sessionChange=()=>{$("trial").disabled=!safe()||!!live||!!attempt||!!(packet&&packet.trials.length===P.COUNT);$("abort").disabled=!attempt;$("export").disabled=!(packet&&packet.trials.length===P.COUNT);$("done").textContent=(packet?.trials.length||0)+" / 16 saved";$("session").disabled=!!packet||!!live;$("crop").disabled=!!packet||!!live;$("notes").disabled=!!packet||!!live;$("newSession").disabled=!(sessionSaved||checkpointSaved)||!!attempt||!!live;$("checkpoint").disabled=!packet||!!attempt||packet.trials.length>=P.COUNT;$("resume").disabled=!!packet||!!live||!!attempt;$("camera").disabled=!!stream;$("stop").disabled=!stream;$("live").disabled=!!live||!!attempt||!!packet||!safe()||loaded.filter(s=>s.condition==="water"&&s.split==="train"&&s.origin==="camera-reported-v1").length!==2;$("liveStep").disabled=!live||!!attempt||!stream||live.steps.length>=12;$("liveSave").disabled=!live||!live.steps.length||!!attempt;$("liveEnd").disabled=!live||!!attempt||(!liveSaved&&live.steps.length>0)};
function download(name,obj){if(window.PondAndroid){window.PondAndroid.save(name,JSON.stringify(obj));return false}const url=URL.createObjectURL(new Blob([JSON.stringify(obj)],{type:"application/json"})),a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return true}
function sample(){
 if(!stream||video.readyState<2||!video.videoWidth)return;
 const w=video.videoWidth,h=video.videoHeight,ratio=Number($("crop").value)/100,sw=Math.max(1,Math.round(w*ratio)),sh=Math.max(1,Math.round(h*ratio));
 ctx.drawImage(video,Math.round((w-sw)/2),Math.round((h-sh)/2),sw,sh,0,0,8,8);
 const a=ctx.getImageData(0,0,8,8).data,y=[];
 for(let i=0;i<a.length;i+=4)y.push(P.luma(a[i],a[i+1],a[i+2]));
 if(attempt){const t=performance.now()-attempt.began;if(t>=0&&t<=3800&&t-attempt.lastSample>=42){attempt.frames.push({t:Math.round(t*100)/100,y});attempt.lastSample=t}}
}
function onFrame(_,meta){if(!stream)return;sample();callback=video.requestVideoFrameCallback(onFrame)}
let fallback=null;
async function enable(){
 if(!navigator.mediaDevices?.getUserMedia){status("Camera permission API unavailable in this browser. Open the supplied HTML via localhost on a camera-equipped computer. No camera started.");return}
 try{stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"},width:{ideal:640},height:{ideal:480},frameRate:{ideal:30}}});video.srcObject=stream;await video.play();
 if(video.requestVideoFrameCallback)callback=video.requestVideoFrameCallback(onFrame);else fallback=setInterval(()=>{if(video.currentTime!==lastFrame){lastFrame=video.currentTime;sample()}},45);
 status("Camera active; inspect the crop. Keep the display itself out of the optical path.");
 }catch(e){stop();status("Camera unavailable: "+e.message)}sessionChange()
}
function stop(){if(attempt)finish("camera stopped");if(callback!==null&&video.cancelVideoFrameCallback)video.cancelVideoFrameCallback(callback);callback=null;clearInterval(fallback);fallback=null;stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;sessionChange()}
function begin(){
 if(!safe()||attempt||live)return;
 if(!packet){const id=$("session").value,p=P.byId[id];packet={schema:P.SCHEMA,plan:P.PLAN,id,condition:p.condition,split:p.split,origin:"camera-reported-v1",started:new Date().toISOString(),setup:{notes:$("notes").value.trim(),cropPercent:Number($("crop").value),videoWidth:video.videoWidth,videoHeight:video.videoHeight,frameMethod:video.requestVideoFrameCallback?"video-frame-callback":"currentTime-change"},trials:[],failedAttempts:[]}}
 const index=packet.trials.length;if(index>=P.COUNT)return;if(video.videoWidth!==packet.setup.videoWidth||video.videoHeight!==packet.setup.videoHeight){status("Camera resolution differs from saved session. Restore original setup before continuing.");return}
 startAttempt(index,P.schedule(packet.id)[index],false);
}
function startAttempt(index,bits,exploratory){
 attempt={index,bits,exploratory,began:performance.now(),lastSample:-1000,cues:[],frames:[]};
 $("cue").textContent="HOLD STILL";status((exploratory?"Feedback step ":"Recording trial ")+(index+1)+". Follow each cue once.");
 timer=setInterval(()=>{
  if(!attempt)return;const t=performance.now()-attempt.began;
  if(t>=600&&attempt.cues.length===0){attempt.cues.push(t);$("cue").textContent=attempt.bits[0]?"TOUCH RIGHT":"TOUCH LEFT"}
  if(t>=1400&&attempt.cues.length===1){attempt.cues.push(t);$("cue").textContent=attempt.bits[1]?"TOUCH RIGHT":"TOUCH LEFT"}
  if(t>=1850)$("cue").textContent="HANDS OFF";
  if(t>=3750)finish();
 },15);sessionChange()
}
function finish(reason){
 if(!attempt)return;
 clearInterval(timer);timer=null;const a=attempt;attempt=null;
 const trial={index:a.index,bits:a.bits,cues:a.cues.map(t=>Math.round(t*100)/100),frames:a.frames};
 try{if(reason)throw Error(reason);if(trial.frames.length<35||trial.cues.length!==2||Math.abs(trial.cues[0]-600)>150||Math.abs(trial.cues[1]-1400)>150)throw Error("Timing/coverage insufficient");const x=P.features(trial);if(a.exploratory){const prediction=live.model.predict(x),next=prediction===0?1-trial.bits[1]:trial.bits[1];live.steps.push({trial,parity:prediction,nextFirst:next,rule:"same→opposite; different→same"});live.nextFirst=next;liveSaved=false;$("feedback").textContent="CAMERA-REPORTED EXPLORATION "+live.steps.length+" / 12\nReadout: "+(prediction?"different":"same")+"\nNext first gesture: "+(next?"RIGHT":"LEFT")+"\nAllow water to settle, then capture next feedback step. Human actuation unverified.";status("Exploratory step saved, excluded from qualification.")}else{packet.trials.push(trial);checkpointSaved=false;status("Trial saved. Let water settle completely before the next trial. No predictions shown.")}}
 catch(e){if(!a.exploratory)checkpointSaved=false;(a.exploratory?live:packet).failedAttempts.push({index:a.index,reason:e.message,frames:a.frames.length,cues:trial.cues});status("Attempt refused: "+e.message+". Logged; repeat only after correcting capture issue.")}
 $("cue").textContent="SETTLE";sessionChange();
 if(packet&&packet.trials.length===P.COUNT){try{P.validate(packet);status("Session complete. Save JSON before closing this page.")}catch(e){status("Session validation refused: "+e.message)}}
}
$("camera").onclick=enable;$("stop").onclick=stop;$("trial").onclick=begin;$("abort").onclick=()=>finish("operator aborted");
$("crop").oninput=()=>$("cropValue").textContent=$("crop").value+"%";$("safe").onchange=sessionChange;$("notes").oninput=sessionChange;
$("export").onclick=()=>{try{P.validate(packet);sessionSaved=download(packet.id+".json",packet)||sessionSaved;sessionChange()}catch(e){status(e.message)}};
$("checkpoint").onclick=()=>{try{P.validate(packet,{partial:true});checkpointSaved=download(packet.id+"-checkpoint.json",packet)||checkpointSaved;sessionChange()}catch(e){status("Checkpoint refused: "+e.message)}};
$("resume").onchange=async()=>{try{if(packet||live||attempt)throw Error("Finish current session first");const f=$("resume").files[0];if(!f||f.size>5e6)throw Error("No valid file");const s=JSON.parse(await f.text());P.validate(s,{partial:true});if(s.origin!=="camera-reported-v1"||s.trials.length>=P.COUNT)throw Error("Only incomplete camera sessions can resume");packet=s;checkpointSaved=true; $("session").value=s.id;$("notes").value=s.setup.notes;$("crop").value=s.setup.cropPercent;$("cropValue").textContent=s.setup.cropPercent+"%";status("Checkpoint restored. Recreate the exact setup; ensure camera resolution matches, allow water to settle, then continue.")}catch(e){status("Resume refused: "+e.message)}finally{$("resume").value="";sessionChange()}};
$("newSession").onclick=()=>{packet=null;sessionSaved=false;checkpointSaved=false;status("New session ready. Select a new frozen session and describe its setup.");sessionChange()};
document.addEventListener("visibilitychange",()=>{if(document.hidden&&attempt)finish("page lost visibility during trial")});
window.addEventListener("pagehide",()=>stop());
let replayTimer=null;for(let i=0;i<16;i++){const o=document.createElement("option");o.value=i;o.textContent="Trial "+(i+1);$("replayTrial").append(o)}
function clearResult(){clearInterval(replayTimer);replayTimer=null;$("replayPanel").hidden=true;result=null;$("report").disabled=true;$("metrics").replaceChildren();$("results").replaceChildren();$("raw").textContent="";feedbackState=null;$("advance").disabled=true}
function loadStatus(){clearResult();$("analysisStatus").textContent=loaded.length+" / "+P.sessions.length+" sessions loaded. "+(loaded[0]?.origin||"");$("rehearse").disabled=!(loaded.filter(s=>s.condition==="water"&&s.split==="train").length===2);sessionChange()}
$( "imports").onchange=async()=>{try{if(live)throw Error("End and save active feedback loop first.");let next=loaded.slice();for(const f of $("imports").files){if(f.size>5e6)throw Error("File too large");const x=JSON.parse(await f.text());for(const s of Array.isArray(x)?x:[x]){P.validate(s);if(next.some(a=>a.id===s.id))throw Error("Duplicate session "+s.id);if(next.length&&next[0].origin!==s.origin)throw Error("Mixed evidence origins");next.push(s)}}loaded=next;loadStatus()}catch(e){$("analysisStatus").textContent="Import refused: "+e.message}finally{$("imports").value=""}};
$("clear").onclick=()=>{if(live){$("analysisStatus").textContent="End and save active feedback loop first.";return}loaded=[];loadStatus();$("feedback").textContent="No rehearsal loaded."};
const pc=x=>Math.round(100*x)+"%";
function show(r){
 result=r;$("raw").textContent=JSON.stringify(r,null,2);$("report").disabled=false;
 $("analysisStatus").textContent=r.status+(r.missing?"\nMissing: "+r.missing.join(", "):"\nScreening gate: "+(r.screeningGate?"passed":"not passed")+" · No physical proof from this report alone.");
 $("metrics").replaceChildren();$("results").replaceChildren();if(!r.results)return;$("replayPanel").hidden=false;resetReplay();
 for(const [label,acc] of [["Water",r.results.water.waterTrainedParity.accuracy],["Dry control",r.results.dry.withinConditionParity.accuracy],["Sham control",r.results.sham.withinConditionParity.accuracy],["Unseen geometry",r.results.geometry.waterTrainedParity.accuracy]]){let d=document.createElement("div"), b=document.createElement("strong"),s=document.createElement("small");d.className="metric";s.textContent=label;b.textContent=pc(acc);d.append(s,b);$("metrics").append(d)}
 const table=document.createElement("table"),head=document.createElement("tr");for(const name of ["Condition","Water readout","Own readout","Shifted field","Order (mixed)","Exact digital XOR"]){const th=document.createElement("th");th.textContent=name;head.append(th)}table.append(head);
 for(const [c,v] of Object.entries(r.results)){let row=document.createElement("tr");for(const cell of [c,pc(v.waterTrainedParity.accuracy),v.withinConditionParity?pc(v.withinConditionParity.accuracy):"—",pc(v.shiftedField.accuracy),pc(v.orderOnMixed.accuracy),pc(v.commandExactParity.accuracy)]){const td=document.createElement("td");td.textContent=cell;row.append(td)}table.append(row)}$("results").append(table)
}
function replayData(){return loaded.find(s=>s.condition===$("replayCondition").value&&s.split==="holdout")?.trials[Number($("replayTrial").value)]}
function paintReplay(){const t=replayData();if(!t)return;const f=t.frames[Number($("replayFrame").value)],c=$("replayCanvas").getContext("2d");if(!f)return;
 for(let y=0;y<8;y++)for(let x=0;x<8;x++){const l=f.y[y*8+x];c.fillStyle="rgb("+Math.round(l*.62)+","+Math.round(l*.91)+","+Math.min(255,Math.round(l*1.14))+")";c.fillRect(x,y,1,1)}
 $("replayTime").textContent=Math.round(f.t)+" ms";$("replayLabel").textContent=(t.bits[0]?"R":"L")+" → "+(t.bits[1]?"R":"L")+" / "+((t.bits[0]^t.bits[1])?"different":"same")+" · "+loaded[0].origin;
}
function resetReplay(){clearInterval(replayTimer);replayTimer=null;const t=replayData();if(!t)return;$("replayFrame").max=t.frames.length-1;$("replayFrame").value=0;paintReplay()}
$("replayCondition").onchange=resetReplay;$("replayTrial").onchange=resetReplay;$("replayFrame").oninput=paintReplay;$("replayPlay").onclick=()=>{if(replayTimer){clearInterval(replayTimer);replayTimer=null;return}replayTimer=setInterval(()=>{const s=$("replayFrame");s.value=(Number(s.value)+1)%(Number(s.max)+1);paintReplay()},66)};
$("run").onclick=()=>{try{show(P.evaluate(loaded))}catch(e){$("analysisStatus").textContent="Evaluation refused: "+e.message}};
$("demo").onclick=()=>{try{if(live)throw Error("End and save active feedback loop first.");if(loaded.length&&loaded[0].origin!=="synthetic-wave-v1")throw Error("Save your physical files and clear loaded data before simulation.");loaded=P.sessions.map(s=>P.syntheticSession(s.id));loadStatus();show(P.evaluate(loaded))}catch(e){$("analysisStatus").textContent=e.message}};
$("report").onclick=()=>download("THINKING-POND-evaluation.json",result);
let loopTrace=null;
$("simLoop").onclick=()=>{loopTrace=P.feedbackSimulation();$("loopTrace").textContent=Object.entries(loopTrace.modes).map(([k,ts])=>k+"  "+ts.map(t=>t.bits.join("")).join(" ")+"  · "+ts.filter(t=>t.correct).length+"/12").join("\n")+"\nSIMULATION ONLY · New numerical waves, not recorded replay."; $("saveLoop").disabled=false};
$("saveLoop").onclick=()=>{if(loopTrace)download("POND-NUMERICAL-FEEDBACK.json",loopTrace)};
$("rehearse").onclick=()=>{
 try{const train=loaded.filter(s=>s.condition==="water"&&s.split==="train").flatMap(s=>s.trials), held=train;
 const model=P.fit(train.map(P.features),train.map(t=>t.bits[0]^t.bits[1]));feedbackState={model,held,index:0};$("advance").disabled=false;$("feedback").textContent="Training replay ready. No physical actuation; the proposal will not alter qualification data."}catch(e){$("feedback").textContent=e.message}
};
$("advance").onclick=()=>{const f=feedbackState;if(!f||f.index>=f.held.length)return;const t=f.held[f.index++],p=f.model.predict(P.features(t)),next=p===0?1-t.bits[1]:t.bits[1];$("feedback").textContent="REPLAY "+f.index+" / "+f.held.length+"\nReadout: "+(p?"different":"same")+"\nSuggested next side: "+(next?"RIGHT":"LEFT")+"\nNo physical action taken or claimed.";if(f.index>=f.held.length)$("advance").disabled=true};
$("live").onclick=()=>{
 if(!safe()||packet||attempt||live)return;
 const parents=loaded.filter(s=>s.condition==="water"&&s.split==="train"&&s.origin==="camera-reported-v1");
 if(parents.length!==2)return;
 const tr=parents.flatMap(s=>s.trials);
 live={schema:"thinking-pond.feedback-exploration/v1",origin:"camera-reported-v1",started:new Date().toISOString(),parentIds:parents.map(s=>s.id),setup:{notes:$("notes").value,cropPercent:Number($("crop").value)},nextFirst:0,steps:[],failedAttempts:[],model:P.fit(tr.map(P.features),tr.map(t=>t.bits[0]^t.bits[1]))};
 liveSaved=false; $("feedback").textContent="Exploration ready. First step starts LEFT; second gesture alternates in pairs. The next first gesture will be chosen by the preceding optical readout.";
 sessionChange()
};
$("liveStep").onclick=()=>{if(live&&safe()&&!attempt&&live.steps.length<12)startAttempt(live.steps.length,[live.nextFirst,Math.floor(live.steps.length/2)%2],true)};
$("liveSave").onclick=()=>{if(!live||attempt)return;const {model,...trace}=live;liveSaved=download("POND-FEEDBACK-EXPLORATORY.json",{...trace,readout:{coefficients:model.coefficients,mean:model.mu,scale:model.sd},boundary:"Exploratory manual loop; no independent proof, no holdout admission."})||liveSaved;sessionChange()};
$("liveEnd").onclick=()=>{if(live&&!attempt&&(liveSaved||!live.steps.length)){live=null;liveSaved=false;$("feedback").textContent="Live exploration ended.";sessionChange()}};
window.pondSaveResult=(ok,name)=>{if(ok){if(packet&&name===packet.id+".json")sessionSaved=true;if(packet&&name===packet.id+"-checkpoint.json")checkpointSaved=true;if(live&&name==="POND-FEEDBACK-EXPLORATORY.json")liveSaved=true;status("Saved "+name)}else status("Saving cancelled or failed. Keep the page open and try again.");sessionChange()};
window.pondPause=()=>stop();
sessionChange();loadStatus();
