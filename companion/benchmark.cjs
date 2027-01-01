'use strict';
const {spawn,execFile}=require('node:child_process');
const {promisify}=require('node:util');
const {once}=require('node:events');
const {createServer}=require('node:net');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {encode,frames}=require('./host.cjs');
const assert=require('node:assert/strict');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const exec=promisify(execFile);
const ps=path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'mecurrently-benchmark-'));
fs.mkdirSync(path.join(root,'MeCurrently'));
fs.writeFileSync(path.join(root,'MeCurrently','config.json'),JSON.stringify({applicationId:'123456789012345678'}));
const endpoint=String.raw`\\.\pipe\discord-ipc-0`;
const peers=new Set();
let lastActivity,updates=0,host,focus,hostError;
const server=createServer(socket=>{
  peers.add(socket);socket.on('close',()=>peers.delete(socket));
  void (async()=>{
    for await(const {opcode,value} of frames(socket,true)){
      if(opcode===0) socket.write(encode({evt:'READY'},1));
      else {lastActivity=value.args.activity;updates++;socket.write(encode({cmd:value.cmd,nonce:value.nonce},1));}
    }
  })().catch(e=>console.error(e.message));
});
let ack=0;
function send(track,monitor){host.stdin.write(encode({track,monitor}));}
async function waitFor(check,label){
  const start=Date.now();while(!check()){if(hostError)throw Error(hostError);if(Date.now()-start>25000)throw Error('Timed out: '+label);await sleep(50);}
}
async function measure(name,monitor,playing){
  const track=playing?{source:'music',title:'Synthetic benchmark',artist:'Synthetic artist',duration:240,position:0,rate:1}:{source:'custom',title:'Idle benchmark',artist:'No music',icon:'cat02'};
  const before=ack;focus=null;send(track,monitor);
  await waitFor(()=>ack>before,'host acknowledgment');
  if(monitor && name==='idle')await waitFor(()=>focus!==null,'detector first event');
  assert.equal(lastActivity.type,playing?2:0);
  await sleep(2500);
  const startUpdates=updates;
  const script=`
$ErrorActionPreference='Stop'
$hostId=${host.pid}
$ids=@($hostId)
$children=@(Get-CimInstance Win32_Process -Filter "ParentProcessId = $hostId" | Where-Object Name -eq 'MeCurrentlyDetector.exe')
if (${monitor?'$true':'$false'}) { if($children.Count -ne 1){throw "Expected one detector, got $($children.Count)"}; $ids+= [int]$children[0].ProcessId } else { if($children.Count -ne 0){throw 'Detector still running'} }
$rows=@()
$timer=[Diagnostics.Stopwatch]::StartNew()
for($i=0;$i -le 30;$i++){
  foreach($id in $ids){
    $p=Get-Process -Id $id
    $rows+= [pscustomobject]@{pid=$id; name=$p.ProcessName; t=$timer.Elapsed.TotalSeconds; cpu=$p.TotalProcessorTime.TotalSeconds; ws=$p.WorkingSet64; private=$p.PrivateMemorySize64}
  }
  if($i -lt 30){Start-Sleep -Milliseconds 1000}
}
[pscustomobject]@{logical=[Environment]::ProcessorCount; cpuName=(Get-CimInstance Win32_Processor | Select-Object -First 1).Name; samples=$rows} | ConvertTo-Json -Compress -Depth 4
`;
  let tick;
  if(playing)tick=setInterval(()=>{track.position+=10;send(track,monitor)},10000);
  let data;
  try{const {stdout}=await exec(ps,['-NoProfile','-NonInteractive','-Command',script],{timeout:60000,maxBuffer:1024*1024,windowsHide:true});data=JSON.parse(stdout);}
  finally{clearInterval(tick);}
  const groups=[];
  for(const pid of new Set(data.samples.map(x=>x.pid))){
    const rows=data.samples.filter(x=>x.pid===pid);const first=rows[0],last=rows.at(-1);
    const core=100*(last.cpu-first.cpu)/(last.t-first.t);
    groups.push({role:pid===host.pid?'host':'detector',process:first.name,samples:rows.length,seconds:last.t-first.t,cpuSeconds:last.cpu-first.cpu,cpuOneCore:core,cpuTotal:core/data.logical,ramMiB:rows.reduce((a,x)=>a+x.ws,0)/rows.length/1048576,ramPeakMiB:Math.max(...rows.map(x=>x.ws))/1048576,privateMiB:rows.reduce((a,x)=>a+x.private,0)/rows.length/1048576});
  }
  if(playing)assert.ok(updates-startUpdates>=2,'music updates missing');
  console.log('BENCH_RESULT '+JSON.stringify({name,logical:data.logical,cpuName:data.cpuName,updates:updates-startUpdates,groups}));
}
(async()=>{
  try{
    server.listen(endpoint);await once(server,'listening');
    host=spawn(path.resolve('windows/MeCurrently.exe'),[],{env:{...process.env,LOCALAPPDATA:root},stdio:['pipe','pipe','pipe'],windowsHide:true});
    host.on('error',e=>{hostError=e.message});host.stderr.on('data',x=>console.error(x.toString()));
    void (async()=>{for await(const {value} of frames(host.stdout)){if(value.error)hostError=value.error;if(value.ok)ack++;if(value.event==='focus'){if(value.unavailable)hostError='Detector unavailable';else focus=value.app;}}})().catch(e=>{hostError=e.message;});
    await measure('idle',true,false);
    await measure('music',true,true);
    await measure('detector-disabled',false,false);
    host.stdin.end();await once(host,'exit');
  }finally{host?.kill();for(const peer of peers)peer.destroy();server.close();fs.rmSync(root,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1});
