const {test} = require('node:test');
const assert = require('node:assert/strict');
const {Duplex, PassThrough, Readable} = require('node:stream');
const {once} = require('node:events');
const {createServer} = require('node:net');
const {activity, encode, frames, run} = require('./host.cjs');

const project = 'https://github.com/SanskariXD/MeCurrently';
const personalLinks = {details_url:project, buttons:[{label:'About MeCurrently',url:project}]};
const musicAssets = {large_image:'https://raw.githubusercontent.com/SanskariXD/MeCurrently/3956ca54838f75d4a6d1de15a3e7fcfd21a2d16c/extension/icons/music.png',large_text:'YouTube Music'};

test('formats listening and progress, and filters unsupported asset and track URLs', () => {
  assert.deepEqual(activity({
    title: ' Track ', artist: 'Artist', position: 10, duration: 60, rate: 2,
    art: 'https://evil.example/image', url: 'https://music.youtube.com.evil.example/watch'
  }, 20000), {name:'YouTube Music', type: 2, details: 'Track', state: 'Artist', assets:musicAssets, timestamps: {start: 15, end: 45}});
  assert.equal(activity(null), null);
});

test('decodes fragmented and joined native messages', async () => {
  const binary = Buffer.concat([encode({track: null}), encode({track: {title: '夜'}})]);
  const items = [];
  for await (const item of frames(Readable.from([binary.subarray(0, 3), binary.subarray(3)]))) {
    items.push(item.value);
  }
  assert.deepEqual(items, [{track: null}, {track: {title: '夜'}}]);
});

test('handshake, play, pause, reconnect and clear on shutdown', {timeout: 8000}, async () => {
  const windows = process.platform === 'win32';
  const endpoint = '\\\\.\\pipe\\mecurrently-test-' + process.pid;
  const inbound = new PassThrough();
  const outbound = new PassThrough();
  const messages = frames(outbound);
  let connections = 0;
  let peer;
  const received = [];
  function accept(socket) {
    peer = socket;
    connections++;
    void (async () => {
      for await (const {opcode, value} of frames(socket, true)) {
        if (opcode === 0) {
          assert.deepEqual(value, {v: 1, client_id: '123456789012345678'});
          socket.write(encode({evt: 'READY'}, 1));
        } else {
          received.push(value.args.activity);
          socket.write(encode({cmd: value.cmd, nonce: value.nonce}, 1));
        }
      }
    })().catch(() => {});
  }
  const server = windows ? createServer(accept) : null;
  if (server) {
    server.listen(endpoint);
    await once(server, 'listening');
  }
  function inMemoryDial() {
    const clientToServer = new PassThrough();
    const serverToClient = new PassThrough();
    accept(Duplex.from({readable: clientToServer, writable: serverToClient}));
    return Duplex.from({readable: serverToClient, writable: clientToServer});
  }
  try {
    const host = run(inbound, outbound, '123456789012345678', [endpoint], windows ? undefined : inMemoryDial);
    async function send(track) {
      inbound.write(encode({track}));
      assert.deepEqual((await messages.next()).value.value, {ok: true});
    }
    await send({title: 'Test Song', url: 'https://music.youtube.com/watch?v=example'});
    assert.equal(received[0].name,'YouTube Music');
    assert.equal(received[0].details, 'Test Song');
    assert.equal(received[0].buttons[0].url, 'https://music.youtube.com/watch?v=example');
    await send({source:'custom',app:'figma',title:'Designing in Figma',artist:'Just one more pixel.'});
    assert.equal(received[1].name,'Figma');
    assert.equal(received[1].details,'Designing in Figma');
    assert.equal(received[1].state,'Just one more pixel.');
    assert.ok(received[1].assets.large_image.endsWith('/figma.png'));
    assert.equal(received[1].buttons[0].url,'https://www.figma.com/');
    await send({source:'custom',title:'One last commit',icon:'cat09'});
    assert.equal(received[2].name,'One last commit');
    assert.ok(received[2].assets.large_image.endsWith('/cat09.jpg'));
    assert.equal(connections,1);
    await send(null);
    assert.equal(received[3], null);
    peer.destroy();
    // Let EOF reach the host before sending the next event.
    await new Promise(resolve => setTimeout(resolve, 50));
    await send({title: 'After restart'});
    assert.equal(connections, 2);
    inbound.end();
    await host;
    assert.equal(received.at(-1), null);
  } finally {
    peer?.destroy();
    server?.close();
  }
});

test('formats regular YouTube and custom idle activity', () => {
  assert.deepEqual(activity({source:'video',title:'A video',artist:'Creator',url:'https://www.youtube.com/watch?v=test'}), {name:'YouTube Music',type:2,details:'A video',state:'Creator',assets:musicAssets,buttons:[{label:'Open on YouTube',url:'https://www.youtube.com/watch?v=test'}]});
  assert.deepEqual(activity({source:'custom',title:'Exploring ideas',art:'https://i.ytimg.com/1.png'}), {name:'Exploring ideas',type:0,details:'Exploring ideas',state:'Custom activity',...personalLinks});
  assert.equal(activity({source:'video',title:'A video',url:'https://www.youtube.com.evil.example/watch'}).buttons, undefined);
});

test('sends both lines of a mode without playback details', () => {
  const payload = activity({source:'custom',title:'One last commit',artist:'Deployed a fix for the fix.',duration:80,position:3,rate:1});
  assert.deepEqual(payload,{name:'One last commit',type:0,details:'One last commit',state:'Deployed a fix for the fix.',...personalLinks});
});

test('desktop observer emits only allowlisted identifiers and stops with the host',async()=>{
  const {EventEmitter}=require('node:events');
  const child=new EventEmitter();
  child.stdout=new PassThrough();
  let killed=false;
  child.kill=()=>{killed=true;};
  const out=new PassThrough();
  const events=frames(out);
  const stop=require('./host.cjs').observe(out,()=>child);
  child.stdout.write('figma\r\nPrivate window title\r\n');
  assert.deepEqual((await events.next()).value.value,{event:'focus',app:'figma'});
  assert.deepEqual((await events.next()).value.value,{event:'focus',app:''});
  stop();
  assert.equal(killed,true);
  out.end();
});

test('Windows foreground helper starts and reports a safe first sample', {
  skip: process.platform !== 'win32', timeout: 25000
}, async () => {
  const output = new PassThrough();
  const stop = require('./host.cjs').observe(output);
  const timeout = setTimeout(() => output.end(), 20000);
  try {
    const first = await frames(output).next();
    assert.equal(first.done, false, 'No initial desktop sample');
    assert.equal(first.value.value.event, 'focus');
    assert.ok(!first.value.value.unavailable, 'Windows foreground helper failed to start');
    assert.ok(['','figma','code','cursor','slack','canva','gpt','photoshop','premiere','illustrator','blender'].includes(first.value.value.app));
  } finally {
    clearTimeout(timeout);
    stop();
    output.end();
  }
});

test('app logos win over sticker choices, and music keeps album art',()=>{
  const app = activity({source:'custom',app:'photoshop',icon:'cat00',title:'Editing'});
  assert.ok(app.assets.large_image.endsWith('/photoshop.png'));
  const cat = activity({source:'custom',icon:'cat02',title:'Academic comeback'});
  assert.ok(cat.assets.large_image.endsWith('/cat02.jpg'));
  assert.equal(activity({source:'custom',icon:'../private',title:'Custom'}).assets,undefined);
  const song = activity({source:'video',title:'Song',art:'https://i.ytimg.com/vi/demo.jpg'});
  assert.equal(song.assets.small_image,musicAssets.large_image);
  assert.equal(song.assets.large_image,'https://i.ytimg.com/vi/demo.jpg');
});

test('work links use fixed public homepages and personal activities keep their own identity',()=>{
  for (const [app,host] of [['figma','www.figma.com'],['gpt','chatgpt.com'],['slack','slack.com'],['photoshop','photoshop.adobe.com']]) {
    const card=activity({source:'custom',app,title:'Work',url:'https://private.invalid/document'});
    assert.equal(card.buttons[0].url,'https://'+host+'/');
    assert.equal(card.assets.large_url,card.details_url);
    assert.ok(!JSON.stringify(card).includes('private.invalid'));
  }
  const mode=activity({source:'custom',title:'Figma at 2 AM',icon:'figma'});
  assert.ok(mode.assets.large_image.endsWith('/figma.png'));
  assert.equal(mode.buttons[0].url,project);
});

test('all detected apps use display names independently of details and preset artwork',()=>{
  const context={};
  require('node:vm').runInNewContext(require('node:fs').readFileSync(__dirname + '/../extension/modes.js','utf8'),context);
  for(const app of context.APPS){
    const card=activity({source:'custom',app:app.id,title:app.title});
    assert.equal(card.name,({code:'Visual Studio Code',photoshop:'Adobe Photoshop'})[app.id] || app.name);
    assert.equal(card.details,app.title);
    assert.ok(card.assets.large_image.endsWith('/' + app.id + '.png'),app.id);
    assert.equal(card.buttons[0].url,card.details_url);
  }
  assert.equal(activity({source:'custom',icon:'figma',title:'Figma at 2 AM'}).name,'Figma at 2 AM');
});

test('only allowlisted app IDs and a game flag cross the native boundary',async()=>{
  const child=new (require('node:events').EventEmitter)();
  child.stdout=new PassThrough();
  child.kill=()=>{};
  const output=new PassThrough();
  const stop=require('./host.cjs').observe(output,()=>child);
  child.stdout.write('open:game,figma,private-document,figma,gpt,blender,illustrator,premiere,canva\r\n');
  const event=(await frames(output).next()).value.value;
  assert.deepEqual(event,{event:'focus',app:'figma',apps:['figma','canva','gpt','premiere','illustrator','blender'],game:true});
  stop();
});
test('Unavailable uses its standalone cover and retains the custom button',()=>{
  const card=activity({source:'custom',title:'Unavailable',icon:'unavailable'});
  assert.ok(card.assets.large_image.endsWith('/icons/unavailable.jpg'));
  assert.equal(card.buttons[0].url,project);
});
