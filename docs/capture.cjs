const fs=require('fs');
const path=require('path');
const html=fs.readFileSync('extension/popup.html','utf8');
const track={title:'Somewhere After Midnight',artist:'Midnight Radio',source:'music',paused:false,position:84,duration:224,rate:1,url:'https://music.youtube.com/watch?v=demo'};
const cases=[
 ['Now playing',track,track,'Academic comeback'],
 ['Automatic activity',null,{source:'custom',app:'figma',title:'Designing in Figma',artist:'Just one more pixel.'},'off'],
 ['Personal mode',null,{source:'custom',icon:'cat09',title:'One last commit',artist:'Famous last words.'},'One last commit']
];
const panels=cases.map(([label,t,preview,value],i)=>{
 const state={available:[{id:'figma',name:'Figma',desktop:true}],enabled:true,config:{value,priority:'idle',auto:true,desktop:true,workFirst:true,disabled:[],lines:{}},player:t?{id:1,track:t,received:0}:null,preview,status:'Discord connected',away:false};
 const mock='<script>const demo='+JSON.stringify(state)+';if(demo.player)demo.player.received=Date.now();window.chrome.runtime={sendMessage:async()=>structuredClone(demo)};</script>';
 let page=html.replace('<script src="modes.js">',mock+'<script src="modes.js">');
 if(i===2)page=page.replace('</body>','<script>setTimeout(()=>document.querySelectorAll(".tile")[1]?.click(),500)</script></body>');
 fs.writeFileSync('extension/demo-'+i+'.html',page);
 return '<section><div>'+label+'</div><iframe src="demo-'+i+'.html"></iframe></section>';
}).join('');
fs.writeFileSync('extension/demo-board.html','<!DOCTYPE html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:#1a1c20;color:#e3e8ed;font-family:Segoe UI,sans-serif}body{display:flex;gap:16px;padding:18px}section{width:420px}section div{height:22px;font-size:17px;font-weight:600;margin-bottom:10px}iframe{border:0;width:420px;height:580px;border-radius:24px;display:block;background:#0c0d10}</style></head><body>'+panels+'</body></html>');
