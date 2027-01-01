#!/usr/bin/env node
"use strict";
const fs=require("node:fs"), crypto=require("node:crypto"),path=require("node:path"),P=require("./pond-core.js");
const [mode,...args]=process.argv.slice(2);
const digest=b=>crypto.createHash("sha256").update(b).digest("hex");
try{
 if(mode==="demo"){
  const samples=P.sessions.map(s=>P.syntheticSession(s.id));
  const result=P.evaluate(samples);
  if(args[0]){fs.mkdirSync(args[0],{recursive:true});for(const x of samples)fs.writeFileSync(path.join(args[0],x.id+".json"),JSON.stringify(x));}
  console.log(JSON.stringify({...result,coreSha256:digest(fs.readFileSync(path.join(__dirname,"pond-core.js")))},null,2))
 }else if(mode==="evaluate"){
  if(!args.length)throw Error("Provide session JSON files");
  const files=[],sessions=[];
  for(const f of args){const bytes=fs.readFileSync(f);if(bytes.length>5e6)throw Error("Input exceeds 5 MB");const x=JSON.parse(bytes);files.push({file:path.basename(f),sha256:digest(bytes)});sessions.push(...(Array.isArray(x)?x:[x]))}
  const result=P.evaluate(sessions);
  console.log(JSON.stringify({...result,sourceFiles:files,coreSha256:digest(fs.readFileSync(path.join(__dirname,"pond-core.js")))},null,2));
 }else if(mode==="schedule"){console.log(JSON.stringify(P.sessions.map(s=>({...s,bits:P.schedule(s.id)})),null,2))}
 else throw Error("Usage: node pond-cli.js demo [output folder] | evaluate session.json ... | schedule")
}catch(e){console.error("REFUSED: "+e.message);process.exitCode=1}
