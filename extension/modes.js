globalThis.MODES = [
  ['Figma at 2 AM', 'Moved it 1px. Moved it back.', 0],
  ['One last commit', 'Famous last words.', 1],
  ['Academic comeback', 'Starting tomorrow since 2024.', 4],
  ['Let him cook', 'No idea what he’s doing.', 2],
  ['Locked in', '47 tabs. Zero distractions.', 8],
  ['Professional procrastinator', 'Researching how to start.', 7],
  ['Trust the process', 'The process is ChatGPT.', 5],
  ['Final_final_v7', 'Actually final this time.', 6],
  ['Doing absolutely nothing', 'And somehow still busy.', 3],
  ['Unavailable', 'Probably said yes to another project.', 7],
  ['Side quest', 'Anything except the main task.', 6],
  ['Sanskari mode', 'Username checks out. Allegedly.', 0]
];

// Only explicitly listed hosts can supply a work activity. Never use page titles.
globalThis.APPS = [
  ['figma','Figma','Designing in Figma',['figma.com','www.figma.com'],['Just one more pixel.','Final_final_v7. For real this time.','Undoing the last two hours.']],
  ['gpt','ChatGPT','Prompt engineering',['chatgpt.com','chat.openai.com'],['Bro, think properly.','I said keep the rest unchanged.','Giving it one final chance. Again.']],
  ['claude','Claude','Asking Claude',['claude.ai'],['Getting a second opinion on the first one.','Cross-examining ChatGPT.']],
  ['gemini','Gemini','Asking Gemini',['gemini.google.com'],['Making it a panel discussion.','Two models disagreed. Bring in a third.']],
  ['code','VS Code','One last commit',['vscode.dev','github.dev'],['Famous last words.','Fixing the fix.','It worked before I improved it.']],
  ['cursor','Cursor','Coding in Cursor',[],['Tab. Tab. Trust.','Reading what I just wrote. Apparently.']],
  ['github','GitHub','Reviewing code',['github.com'],['Approving my own mistakes.','Reading the diff after pushing.']],
  ['vercel','Vercel','Deploying to production',['vercel.com'],['What’s the worst that could happen?','Refreshing the build log for moral support.']],
  ['iitm','IIT Madras','Academic comeback',['study.iitm.ac.in','onlinedegree.iitm.ac.in','ds.study.iitm.ac.in','seek.onlinedegree.iitm.ac.in'],['This semester for sure.','Two degrees. One functioning tab.']],
  ['amity','Amity LMS','Studying',['amizone.net','www.amizone.net','student.amizone.net','lms.amity.edu'],['Attendance is a social construct.','Doing the maths before going to class.']],
  ['leetcode','LeetCode','Solving problems',['leetcode.com'],['Currently creating more.','Brute force has feelings too.']],
  ['canva','Canva','Designing in Canva',['canva.com','www.canva.com'],['Figma will never know.','The poster was due yesterday.']],
  ['slack','Slack','Catching up on Slack',['app.slack.com'],['Could’ve been a message. Wait.','Circling back to the circle back.']],
  ['meet','Google Meet','On Google Meet',['meet.google.com'],['You’re on mute.','Can everyone see my screen?']],
  ['docs','Google Docs','Writing something',['docs.google.com'],['Professionally overthinking.','The heading is done.']],
  ['photoshop','Photoshop','Editing in Photoshop',['photoshop.adobe.com'],['Just one more layer.','Layer 47 copy 3 is holding this together.']],
  ['luma','Luma','Planning an event',['lu.ma','luma.com'],['One more workshop won’t hurt.','Counting check-ins and burgers.']]
].map(([id,name,title,hosts,lines],art)=>({id,name,title,hosts,lines,art}));

// Manual modes and detected work are separate even when their text matches.
globalThis.MODE_ICONS = {
  'Figma at 2 AM':'figma',
  'One last commit':'cat09',
  'Academic comeback':'cat02',
  'Let him cook':'cat11',
  'Locked in':'cat08',
  'Professional procrastinator':'cat05',
  'Trust the process':'cat12',
  'Doing absolutely nothing':'cat00',
  'Sanskari mode':'cat10'
};
