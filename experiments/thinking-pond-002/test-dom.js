// Run with NODE_PATH pointing at jsdom. Mock video and timers: NOT a hardware test.
const fs=require("node:fs"),assert=require("node:assert/strict"),{JSDOM}=require("jsdom"),P=require("./pond-core.js");
const html=fs.readFileSync("THINKING-POND-002.html","utf8");
let clock=0, seq=0, frameCallback=null, timers=new Map(), timerId=0, exported=[], stopped=0, issues=[];
const dom=new JSDOM(html,{runScripts:"dangerously",url:"https://pond.local/",pretendToBeVisual:true,beforeParse(w){
 Object.defineProperty(w.performance,"now",{value:()=>clock});
 w.setInterval=fn=>{timers.set(++timerId,fn);return timerId};w.clearInterval=id=>timers.delete(id);
 w.HTMLCanvasElement.prototype.getContext=function(){return {drawImage(){},fillRect(){},getImageData(){let data=new Uint8ClampedArray(256);for(let i=0;i<64;i++){const a=(seq+i*7)%200+20;data.set([a,a,a,255],i*4)}return{data}}}};
 Object.defineProperty(w.HTMLMediaElement.prototype,"readyState",{get:()=>4});Object.defineProperty(w.HTMLVideoElement.prototype,"videoWidth",{get:()=>640});Object.defineProperty(w.HTMLVideoElement.prototype,"videoHeight",{get:()=>480});
 w.HTMLMediaElement.prototype.play=async()=>{};
 w.HTMLVideoElement.prototype.requestVideoFrameCallback=fn=>{frameCallback=fn;return 1};w.HTMLVideoElement.prototype.cancelVideoFrameCallback=()=>{frameCallback=null};
 Object.defineProperty(w.navigator,"mediaDevices",{value:{getUserMedia:async()=>({getTracks:()=>[{stop(){stopped++}}]})}});
 w.PondAndroid={save:(name,json)=>exported.push({name,json:JSON.parse(json)})};
 w.addEventListener("error",e=>issues.push(e.message));
}});
const w=dom.window,$=id=>w.document.getElementById(id),click=id=>$(id).click(),vm=x=>w.eval(x);
const check=(label,fn)=>{fn();console.log("PASS "+label)};
function tick(ms=50){clock+=ms;seq++;if(frameCallback)frameCallback(clock,{});for(const fn of [...timers.values()])fn()}
function runTrial(id){click(id);for(let i=0;i<76;i++)tick()}
async function mockImport(s){Object.defineProperty($("imports"),"files",{configurable:true,value:s.map(x=>({size:JSON.stringify(x).length,text:async()=>JSON.stringify(x)}))});await $("imports").onchange()}
(async()=>{
 check("page loads with 14 frozen options and disabled camera trial",()=>{assert.equal($("session").options.length,14);assert.equal($("trial").disabled,true);assert.equal(issues.length,0)});
 click("demo");check("offline simulation visual result and replay",()=>{assert.match($("analysisStatus").textContent,/SIMULATION_ONLY/);assert.equal($("replayPanel").hidden,false);assert.match($("metrics").textContent,/100%/)});
 click("replayPlay");tick();click("replayPlay");check("field replay advances",()=>assert.ok(Number($("replayFrame").value)>0));
 click("rehearse");click("advance");check("rehearsal marked replay",()=>assert.match($("feedback").textContent,/REPLAY/));
 click("clear");$("notes").value="Mock camera only";$("safe").checked=true;await vm("enable()");
 check("permission and readiness connect to capture button",()=>assert.equal($("trial").disabled,false));
 click("trial");tick();click("abort");check("aborted capture logged",()=>{assert.equal(vm("packet.failedAttempts.length"),1);assert.equal(vm("packet.trials.length"),0)});
 runTrial("trial");check("mock trial captures distinct time samples",()=>{assert.equal(vm("packet.trials.length"),1);assert.ok(vm("packet.trials[0].frames.length")>=35)});
 click("checkpoint");check("native export is pending, not assumed saved",()=>{assert.equal(exported.at(-1).name,"water-train-1-checkpoint.json");assert.equal($("newSession").disabled,true)});
 w.pondSaveResult(false,exported.at(-1).name);check("cancelled checkpoint does not permit reset",()=>assert.equal($("newSession").disabled,true));
 w.pondSaveResult(true,exported.at(-1).name);check("verified checkpoint enables new session",()=>assert.equal($("newSession").disabled,false));
 const checkpoint=exported.at(-1).json;click("newSession");
 Object.defineProperty($("resume"),"files",{configurable:true,value:[{size:JSON.stringify(checkpoint).length,text:async()=>JSON.stringify(checkpoint)}]});await $("resume").onchange();
 check("checkpoint restores exact prefix",()=>assert.equal(vm("packet.trials.length"),1));
 for(let i=1;i<16;i++)runTrial("trial");
 click("export");check("full session validates and native JSON export works",()=>{assert.equal(exported.at(-1).name,"water-train-1.json");P.validate(exported.at(-1).json);assert.equal(exported.at(-1).json.trials.length,16)});
 w.pondSaveResult(true,exported.at(-1).name);click("newSession");
 // Explicit camera-labeled mock sessions strictly internal to DOM fixture.
 const parents=P.sessions.filter(s=>s.condition==="water"&&s.split==="train").map(s=>{const x=P.syntheticSession(s.id);x.origin="camera-reported-v1";x.setup={notes:"MOCK ONLY, not physical",cropPercent:24,videoWidth:640,videoHeight:480,frameMethod:"video-frame-callback"};x.failedAttempts=[];return x});
 await mockImport(parents);
 check("two training sessions enable live exploratory path; HOLD evaluation",()=>{assert.equal($("live").disabled,false);click("run");assert.match($("analysisStatus").textContent,/HOLD_MISSING_SESSIONS/)});
 click("live");runTrial("liveStep");runTrial("liveStep");
 check("actual mock control flow feeds optical readout into next cue",()=>{const l=vm("live");assert.equal(l.steps.length,2);assert.equal(l.steps[1].trial.bits[0],l.steps[0].nextFirst)});
 click("liveSave");check("feedback export distinct from acceptance schema",()=>{const x=exported.at(-1).json;assert.equal(x.schema,"thinking-pond.feedback-exploration/v1");assert.throws(()=>P.validate(x));assert.equal($("liveEnd").disabled,true)});
 w.pondSaveResult(true,exported.at(-1).name);click("liveEnd");click("stop");check("camera track stopped and no runtime error",()=>{assert.equal($("trial").disabled,true);assert.ok(stopped>=1);assert.deepEqual(issues,[])});
 dom.window.close();console.log("PASS 16 mocked DOM/application interaction checks; no real camera or browser engine.")
})().catch(e=>{console.error(e);dom.window.close();process.exitCode=1});
