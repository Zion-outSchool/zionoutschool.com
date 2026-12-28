// Local evidence for Two Knocks. No journal, audio, time-on-task or keystroke history.
// A first attempt is the first nonempty answer sent to "Check", never a draft.
window.twoKnocks=(()=>{
  'use strict';
  const units=window.crossing;
  const starts=new Set(['start','alt','image','buzz','w17p0']);
  const kind=t=>starts.has(t.id)||t.answer===null?'opening':t.choices||t.id==='makeword'?'practice':'writing';
  const norm=x=>String(x??'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const has=v=>typeof v==='string'?!!v.trim():Number.isInteger(v);
  const matchWord=x=>/^bilingual[.!]?$/i.test(String(x).trim());
  const right=(t,v)=>t.id==='makeword'?matchWord(v):v===t.answer;
  const display=(t,v,w)=>has(v)?String(t.choices?(window.wordsStudy?.choices(t,w)||t.choices)[v]??'':v).trim():'';
  function record(w,t,v,accepted){
    if(!has(v))return;
    const a=w.evidence??={};
    const old=a[t.id],isFirst=!old&&!(t.id in w.tries)&&!w.checkedBefore?.includes(t.id);
    const item=a[t.id]??={};
    if(isFirst&&kind(t)==='practice')item.first=v;
    if(t.choices&&kind(t)==='practice'&&!item.accepted){
      item.tried??=[];
      if(!item.tried.includes(v))item.tried.push(v);
    }
    // Save only the last response actually checked. Repeated clicks add no evidence.
    if(kind(t)==='writing'&&item.accepted&&norm(item.last)!==norm(v))item.edited=true;
    if(!accepted)item.help=true;
    item.last=v;item.accepted=accepted;
  }
  // Optional, fresh questions after a day. Only the first answer is kept.
  // These are outside practice, participation, teacher grading and lesson sequence.
  const probes={
    1:{q:'You hear a whistle. Which statement could the recording alone establish?',
      options:['The game has ended.','A high note sounds twice.','The coach is calling us.'],key:1,
      why:'A recording can establish a pattern. We need a convention or other evidence to establish its purpose.'},
    2:{q:'Compare moon and noon. Which part of what you hear changes?',
      options:['The starting sound','The vowel','The ending sound'],key:0,
      why:'The starting /m/ changes to /n/. The rest can stay the same.'},
    3:{q:'Someone holds a hum with both lips together. How can air keep leaving?',
      options:['The teeth make the air.','Air is trapped until the end.','An open nasal route lets it out.'],key:2,
      why:'For /m/ the lips meet while the soft palate allows air through the nose.'},
    4:{q:'A bicycle has two wheels. Why would adding a third rider leave the name unchanged?',
      options:['Bi- counts the wheels.','Bi- counts the riders.','Bi- means a moving object.'],key:0,
      why:'The base tells you what comes in twos. In bicycle it is the wheels.'},
    5:{q:'Read aloud in your English. Which pair differs only in its first sound?',
      options:['boat and beds','coat and goat','sit and tin'],key:1,
      why:'Coat and goat keep the same vowel and ending. Compare /k/ with /g/.'},
    6:{q:'A lexicon offers “sound” and “voice.” A sentence describes thunder during a weather observation. What best supports your choice?',
      options:['Which gloss comes first','The number of letters','What is making the noise and the kind of text'],key:2,
      why:'In plain weather reporting the situation points toward sound. A poetic passage might personify thunder.'},
    7:{q:'You meet מֶלֶךְ again, with no guide. Which letter do you read first?',
      options:['מ at the right','ל in the middle','ך at the left'],key:0,
      why:'Hebrew begins on the right. The first sound belongs to mem.'},
    8:{q:'One flash means stop. Two together mean go. You see three flashes in a list with all spaces removed. What would settle the order?',
      options:['A brighter bulb','The location of the longer gap','The name of the sender'],key:1,
      why:'The position of the boundary tells you whether the first instruction has one or two flashes.'}
  };
  Object.assign(probes,window.studyII.probes);
  function recallState(l,w,student){
    if(!closed(w))return null;
    const probe=window.wordsStudy?.probe(l.number,w)||probes[l.number];
    if(!probe)return null;
    const at=w.recall?.at, anchor=at?w.recall.anchor:w.submittedAt;
    if(at){
      const delayed=!!anchor&&at-anchor>=86400000;
      return {language:probe.language,done:true,delayed,q:probe.q,answer:probe.options[w.recall.index],correct:w.recall.index===probe.key,
        why:probe.why,days:delayed?Math.floor((at-anchor)/86400000):null};
    }
    const wait=anchor?Math.max(0,anchor+86400000-Date.now()):0;
    return {language:probe.language,done:false,wait,timed:!!anchor,...(student&&!wait?{q:probe.q,options:probe.options}:{})};
  }
  const labels={
    observe:'separating observation from inference',keys:'using a shared signal key',picture:'distinguishing a picture from its spoken name',sign:'checking the history of a word',
    switch:'isolating a change in the first sound',isolate:'separating /m/ from its letter name',
    particle:'tracking the particle in a sound wave',route:'finding the nasal air path for /m/',frame:'recognizing the limits of a still picture',
    outsider:'finding the point of contact for /f/',bilabial:'reading the Latin parts of bilabial',voicing:'distinguishing /f/ from /v/',biology:'testing for bilateral symmetry',makeword:'building bilingual from Latin parts',tongue:'interpreting two senses of tongue',biped:'applying bi- to a new base',
    pair:'isolating the change in mat and bat',might:'hearing a contrast despite spelling',ship:'finding a vowel contrast',sail:'recognizing homophones',
    phon:'locating phon in English words',meaning:'distinguishing translation from pronunciation',machine:'building an instrument name from Greek',find:'recognizing another form of φωνή',flute:'choosing a meaning from context',
    hum:'reading Greek μ as a sound',final:'recognizing both forms of mem',history:'distinguishing shared letters from shared meanings',ripple:'using the initial sound of mayim',king:'testing a claim with a counterexample',firstg:'starting Greek without an underline',firsth:'starting Hebrew without an underline',
    boundary:'reading the pause between signals',transfer:'testing where /p/ and /f/ are formed'
  };
  const models={
    cabins:'Compared the two cabin keys',wave:'Followed the particle in the wave model',mouth:'Tried hum, seal and release',parts:'Opened all three Latin word parts',
    build:'Constructed a pair with a shared ending',greek:'Followed the guided Greek letters in order',hebrew:'Followed the guided Hebrew letters in order',code:'Decoded three instructions with a chosen key'
  };
  // Search cues locate passages for a person to read. Presence or absence never assigns a grade.
  // Each cue has a narrow reading question, including possible counterevidence.
  const guides={
    memo:['The watchman’s note','Why did the groups act differently? For the revised activity, could the watchman test the new key with both groups before anyone crosses?',[
      ['the eastern group',/\beast(?:ern|ward)?\b/i],['the western group',/\bwest(?:ern|ward)?\b/i],
      ['a reason for the difference',/\b(key\w*|signal\w*|rule\w*|opposite\w*|because|convention\w*|agree\w*|code\w*|mean\w*|interpret\w*|taught|underst\w*)\b/i]]],
    line1:['The first scene','Can you picture an action or detail that fits the first call?',[]],
    line2:['The changed scene','Read the two lines together. Does a changed detail lead you to infer a different visitor?',[]],
    engineer:['The engineer’s explanation','Can a reader trace both routes and tell why the hum can last?',[
      ['lips meeting',/\b(lips?|mouth|clos\w*|seal\w*|shut|touch\w*)\b/i],
      ['the nasal route',/\b(nas\w*|nose\w*|nostril\w*|palate)\b/i],
      ['pressure or release',/\b(burst\w*|build\w*|puff\w*|pressur\w*|releas\w*|stop\w*|block\w*|trap\w*|pop\w*)\b/i]]],
    field:['Testing bilateral symmetry','Does the student name the two sides, locate the fold through the body and explain which outlines should match without spots?',[
      ['left and right sides',/\b(sides?|halves|half|left|right|both wings|two wings)\b/i],
      ['a line of comparison',/\b(fold\w*|mirror\w*|cent\w*|middle|axis|divid\w*|line)\b/i],
      ['what should match',/\b(overla\w*|match\w*|identical|coincid\w*|same|align\w*|mirror\w*|reflect\w*|equal\w*|fit\w*|line[ds]? up|cover\w*|correspond\w*)\b/i]]],
    proof:['The invented pair','Do the sentences give each word a meaning? Can you hear just one changed sound in this speaker’s English?',[
      ['the changed sound',/\b(first|initial|begin\w*|start\w*|chang\w*|switch\w*|replac\w*)\b/i],
      ['the shared sound',/\b(same|end\w*|last|rest|rhyme\w*|stay\w*|kept|shared|unchanged|alike|remain\w*)\b/i]]],
    voice:['The shepherd and the telephone','Which words in John support the reading? Is the link to the invention explained through word history?',[
      ['a clue from the verse',/\b(sheep|follow\w*|shepherd\w*|my|know\w*|hear\w*|speak\w*|recogn\w*|jesus|christ)\b/i],
      ['the Greek family',/φων|φω|ph[oō]n|greek|family|stem|root|deriv|related|origin/i]]],
    twowords:['Reading across alphabets','Does the advice distinguish the shared sound from the evidence needed for a translation?',[
      ['a shared sound',/\b(m|mu|mem|hum\w*|sound\w*|pronoun\w*)\b|μ|מ/i],
      ['a source for meaning',/\b(dictionar\w*|lexic\w*|context\w*|source\w*|sentence\w*|passage\w*|translat\w*|look\w*|check\w*|gloss\w*)\b/i]]],
    fix:['A rule for a new reader','Could another listener use the rule to separate two instructions? Try it against the chosen key.',[
      ['a boundary',/\b(paus\w*|space\w*|wait\w*|gap\w*|break\w*|separat\w*|delay\w*|bar|time|second\w*)\b|[|/]/i],
      ['a worked example',/●|·|\d|\||\b(come|wait|one|two|example|then)\b/i]]],
    test:['Repairing a message','Could the caller distinguish the two objects if the wind still hides the first sound?',[
      ['a clue beyond the word itself',/\b(metal\w*|attach\w*|fasten\w*|steer\w*|flat|point\w*|hold\w*|sharp|tiny|join\w*|rudder|turn\w*|small\w*|stab\w*|long\w*|shap\w*|direct\w*|back|part|water)\b/i]]],
    finalsignal:['The first guess revisited','What did the recording establish? What was inferred? Would another shared rule change the action?',[
      ['what was heard',/\b(sound\w*|knock\w*|tap\w*|hear\w*|heard|record\w*|two|noise\w*)\b/i],
      ['an interpretation',/\b(assum\w*|infer\w*|guess\w*|thought|knew|know\w*|might|could|imagin\w*|think\w*|believ\w*)\b/i],
      ['a convention',/\b(rule\w*|key\w*|code\w*|mean\w*|agree\w*|if|signal\w*|convention\w*)\b/i]]],
    finalair:['From mouth to ear','Could someone draw both air paths and explain what reached the listener?',[
      ['the nasal path',/\b(nas\w*|nose\w*|nostril\w*|palate)\b/i],
      ['closure or release',/\b(lips?|pressur\w*|releas\w*|burst\w*|puff\w*|block\w*|trap\w*|pop\w*|mouth)\b/i],
      ['what travels',/\b(wave\w*|vibrat\w*|disturb\w*|energy|compress\w*|pulse\w*|pressure|pattern\w*|particle\w*)\b/i]]],
    finalidea:['From sound to meaning','How does one sound change the word, the mental picture and the action? What depends on language experience?',[
      ['the contrast',/\b(bear\w*|mare\w*|sound\w*|m|b|phoneme\w*|first|initial|word\w*)\b/i],
      ['learned meaning',/\b(english|learn\w*|languag\w*|underst\w*|know\w*|mean\w*|taught|familiar\w*|recogniz\w*|recognis\w*)\b/i]]]
  };
  const inquiry=[
    'How could you tell a knock from a request without opening the door?',
    'If I covered the animal names, which detail would tell me what you heard?',
    'Keep your lips together. What can the air do for one sound that it cannot do for the other?',
    'Could a sign be bilingual and printed on just one side? Which piece of the word tells you?',
    'Would the words still be a minimal pair if we changed the last sound too?',
    'A bell can make a sound. Which clue in the verse suggests something more personal?',
    'If you can hum the first sound of both words, what do you still need to translate them?',
    'Someone heard every tap and still acted differently. How many explanations can you defend?'
  ];
  // Later probes test a related idea in a different setting. No claim of delayed retention.
  const links=[
    ['keys','boundary','A shared key','The cabins adopted one key. Later, even a shared key needs a way to separate messages.'],
    ['isolate','hum','Hearing /m/','The sustained beginning of mare returns as a Greek letter.'],
    ['switch','pair','A single contrast','The change in mare and bear returns in a new pair of words.'],
    ['outsider','transfer','Where a sound starts','The lip and teeth contrast returns at the dock with pin and fin.'],
    ['bilabial','biped','What bi- counts','The prefix moves from lips to feet.'],
    ['tongue','flute','Meaning in context','Choosing a sense of tongue prepares the reader to interpret the sound of a flute.'],
    ['sign','history','Limits of resemblance','Recognizing a word family and comparing alphabets both require evidence beyond appearance.']
  ];
  const watches={
    observe:'Replay the knocks. Which part of the story could a microphone alone confirm?',
    keys:'Let only the sender change the rule. Then teach both listeners. What changed even though the sound stayed the same?',
    sign:'What could you find in Latin writing? What does the little star before a PIE form tell you about the evidence?',
    particle:'Track one dot while the disturbance moves. Where does that dot finish?',
    route:'Hum, then switch to /b/. Which path admits air while the lips meet?',
    makeword:'Ask what the sign counts. Compare the middle of bilateral with the middle of bilingual.',
    firstg:'Try a different Greek word with the underline removed. Ask which edge comes first.',
    firsth:'Try a different Hebrew word without the underline. Ask how to find the beginning.',
    meaning:'Ask which entry tells a reader how to say a word and which gives a possible meaning.',
    boundary:'Give the same three taps two different pauses. Does the order of the instructions change?',
    transfer:'Use a mirror. What touches when you begin pin? What changes in fin?'
  };

  const closed=w=>w.state==='submitted'||w.state==='reviewed';
  const count=(list,fn)=>list.filter(fn).length;
  const pct=(n,d)=>d?Math.round(100*n/d):null;
  const cleanRating=x=>[0,50,100].includes(x)?x:null;
  const singleText=s=>String(s??'').replace(/\s+/g,' ').trim();
  const reused=s=>norm(s).split(' ').length>=5;
  const requestsHelp=value=>/^(?:i (?:really |honestly )?(?:don t know|dont know|do not know|have no idea|am not sure|can t tell)|idk|no idea|not sure|i give up)(?: yet| sorry| at all| the answer| what to write)?$/.test(norm(value));
  Object.assign(labels,window.studyII.labels);
  Object.assign(guides,window.studyII.guides);
  guides.w17p0=['Testing a definition','Would the definition work for a promise?',[]];
  inquiry.push(...window.studyII.inquiry);
  links.push(...window.studyII.links);
  function suspect(value){
    const s=norm(value),words=s.split(' ');
    if(/(?:\S)\1{6,}/i.test(value)||/\b(?:asdf\w*|qwerty\w*|blah blah blah|lorem ipsum|test test test)\b/i.test(value)||
       words.length>=9&&new Set(words).size<=words.length/3)return 'Repeated text may be a placeholder. Check the response.';
    return '';
  }
  function activity(k,w,values){
    const m=w.models?.[k]||{},complete=values.every(x=>m.seen?.includes(x));
    let text=models[k]||window.studyII.models[k]?.title;
    if(complete&&window.archiveStudy?.record(k,m))text+=' · '+window.archiveStudy.record(k,m);
    if(k==='build'&&complete)text+=' · '+m.one+m.end+' / '+m.two+m.end;
    if(k==='code'&&complete)text+=' · One means '+m.key+'. '+[...m.seq||''].join(' | ')+' · '+(m.picks||[]).join(', ');
    if(k==='sharedKey'&&complete&&[0,1].includes(m.key))text+=' · Tested '+['Pine','Cedar'][m.key]+'’s key and sent the reply.';
    return {id:k,text,complete,observation:['cabins','wave','mouth','parts','wing'].includes(k)||!!window.studyII.models[k]?.observation,help:!!(m.retried||m.usedCue)};
  }
  function part(l,w,student){
    const turned=closed(w), tasks=[], activities=[];
    const state=w.state;
    for(const [page,s] of l.pages.entries()){
      const locked=turned||!!w.checks?.[page];
      for(const [k,values] of s.need){
        const a=activity(k,w,values);
        if(a.complete)activities.push(a);
      }
      for(const t of s.tasks){
        const id=t.id, type=id==='w17p0'&&turned&&!w.models?.wordsEdition&&w.ratings?.[id]!=null?'writing':kind(t), item=w.evidence?.[id]||{},current=w.fields?.[id];
        const initial=w.tries?.[id]??item.first;
        // For older copies, a checked page, a submitted field or a first try is evidence.
        // A saved radio selection or half-written sentence alone is not a check.
        const checked=locked?current:item.last??w.tries?.[id];
        const draft=student&&(!locked&&has(current)&&current!==checked);
        const submittedVal=draft?current:checked;
        if(!has(checked)&&!draft)continue;
        const choice=type==='practice', attempted=has(checked), correct=choice&&attempted&&right(t,checked);
        const hasFirst=choice&&has(initial), first=hasFirst&&right(t,initial);
        const corrected=correct&&((hasFirst&&!first)||!!item.help);
        const previous=w.beforeRevision?.[id];
        const revision=type==='writing'&&has(previous)&&norm(previous)!==norm(checked)?String(previous):'';
        const value=display(t,submittedVal,w);
        const row={id,type,page,part:l.number,q:window.wordsStudy?.wording(t,w)||t.q,value,checked:display(t,checked,w),attempted,draft,
          hasFirst,first,initial:hasFirst?display(t,initial,w):'',correct,corrected,
          edited:!!item.edited,feedback:!!item.help,
          allOptions:t.choices?.length>=3&&item.tried?.length===t.choices.length,
          short:labels[id]||guides[id]?.[0]||'Opening thought',question:guides[id]?.[1],
          prompt:!student?watches[id]||t.tip?.[initial]||'':t.tip?.[checked]||'',
          rated:turned?cleanRating(w.ratings?.[id]):null,reviewed:state==='reviewed',revision};
        if(type==='writing'||type==='opening'&&!t.choices){
          row.support=attempted&&requestsHelp(row.checked);
          row.flag=attempted&&type==='writing'&&!row.support?suspect(row.checked):'';
          if(type==='writing'&&attempted&&!draft){
            const cues=guides[id]?.[2]||[];
            row.found=cues.filter(([,rx])=>rx.test(value)).map(([name])=>name);
            row.missing=cues.filter(([,rx])=>!rx.test(value)).map(([name])=>name);
            if(id==='memo'&&/\b(?:east\w*(?:\s+(?:group|walkers|people|should|will|must|can|would|is|ones|the|at|end|to|have|are|they)){0,5}\s+cross\w*|west\w*(?:\s+(?:group|walkers|people|should|will|must|can|would|is|ones|the|at|end|to|have|are|they)){0,5}\s+wait\w*)\b/i.test(value))
              row.alert='Check the direction of each action. The two groups may be reversed.';
          }
        }
        tasks.push(row);
      }
    }
    return {n:l.number,title:l.title,state,turned,language:window.wordsStudy?.confirmed(l,w)||[],submittedAt:w.submittedAt,pages:l.pages.length,
      done:turned?l.pages.length:count(l.pages,(_,i)=>!!w.checks?.[i]),
      expected:l.pages.flatMap(p=>p.tasks).length,version:w.version,
      feedback:singleText(w.feedback),percent:w.percent??null,
      participation:turned&&Number.isInteger(w.participation)?w.participation:null,
      tasks,activities,revised:w.revised||0,question:l.question,focus:inquiry[l.number-1],recall:recallState(l,w,student),
      rubric:student?'':l.rubric};
  }
  function score(parts){
    const tasks=parts.flatMap(p=>p.tasks).filter(t=>t.attempted),practice=tasks.filter(t=>t.type==='practice');
    const labs=parts.flatMap(p=>p.activities).filter(a=>!a.observation);
    const writing=tasks.filter(t=>t.type==='writing');
    const concerns=tasks.filter(t=>t.flag);
    const accurate=count(practice,t=>t.correct), known=count(practice,t=>t.hasFirst);
    const participationUnits=tasks.length+labs.length;
    // Participation is a suggestion about visible attempts. Keep a flagged item
    // pending until a teacher reads it. Never infer effort from pace or mistakes.
    return {practice,writing,labs,concerns,accurate,known,total:tasks.length,
      first:count(practice,t=>t.first),fixes:practice.filter(t=>t.corrected),
      miss:practice.filter(t=>!t.correct),edited:writing.filter(t=>t.edited||t.revision),
      pct:pct(accurate,practice.length),participationUnits,
      participation:pct(participationUnits-concerns.length,participationUnits)};
  }
  // A part's suggested academic mark weights practice and written reasoning equally.
  // A teacher must rate every explanation. No score is inferred from search cues.
  function suggested(stats,ratings){
    const grades=stats.writing.map(t=>cleanRating(ratings[t.id]));
    if(!grades.length||grades.includes(null)||stats.pct===null)return null;
    const mean=grades.reduce((a,b)=>a+b,0)/grades.length;
    return Math.round((100*stats.accurate/stats.practice.length+mean)/2);
  }
  function make(get,profile,student=false){
    const parts=units.slice(0,profile.through).map(l=>part(l,get(l.number),student));
    const items=parts.flatMap(p=>p.tasks),byId=Object.fromEntries(items.map(row=>[row.id,row]));
    const earlier=new Map();
    for(const row of items){
      if(!row.attempted||row.type==='practice'||row.support||!reused(row.checked))continue;
      const key=norm(row.checked);
      if(row.type==='writing'&&earlier.has(key)){
        const prior=earlier.get(key);
        row.flag=`This wording also appears in “${prior.q}” (part ${prior.part}). Check whether it answers both questions.`;
      }else earlier.set(key,row);
    }
    for(const p of parts)p.stats=score([p]);
    const complete=parts.filter(p=>p.turned),reviewed=parts.filter(p=>Number.isInteger(p.percent));
    const stats=score(parts);
    const returns=links.flatMap(([a,b,title,reason])=>{
      const start=byId[a],end=byId[b];
      return start?.attempted&&end?.attempted?[{start,end,title,reason}]:[];
    });
    // Compare only the specific, completed decisions. Earlier editions can have no
    // first-attempt data for a tracing activity. Keep that distinction visible.
    const actions=new Map(parts.flatMap(p=>p.language.map(a=>[a.id,a])));
    for(const [a,b,title,reason] of [
      ['ax29read1:0','ax35read1:0','From inscription to transcript','Recognize script in a noun. Use it later to identify a written record.'],
      ['ax30read1:0','ax36read1:0','The writing family','Recover kaf, tav, bet and then identify the document.'],
      ['ax33read1:0','ax36read1:1','Voice and record','Find the sound clue in a device. Recover the Greek noun among competing records.'],
      ['ax38read1:1','ax40read1:0','Competing branches','Follow portable to its verb. Test which porter can go beside it.'],
      ['ax42read1:0','ax44read1:0','Hearing and guarding','Find the three root letters in longer forms. Then choose a hearing verb without a guide.'],
      ['ax43read1:0','ax44read1:1','Greek from context','Recover the dictionary form in a line and again without the passage.'],
      ['auditor:0','casting:2','A Latin agent','Analyze audītor, then identify the listener in mixed type.'],
      ['whoMoves:0','casting:0','The volunteer','Find the speaker in Isaiah. Retrieve the ending in a different task.'],
      ['littleYou:0','casting:1','The Greek person','Find epsilon in σε. Recover the whole word from a mixed group.'],
      ['bench18x1','bench26x1','Root families','Select shin, mem, resh in the psalm. Select shin, lamed, het inside the volunteer’s reply.'],
      ['printerCase:0','bench15x1','Greek type','Find a repeated letter in a title, then assemble the letters of a complete word.'],
      ['logosBook:0','account:0','The dictionary heading','Follow λόγος into a passage that gives λόγον.'],
      ['recipient:0','thirdLine:0','Who is guarded?','Find the separate Greek word and identify its counterpart in Latin.'],
      ['recipient:1','whoMoves:0','Attached pronouns','Find the person guarded and the person volunteering.'],
      ['bench16x1','lastLetter:0','Final sigma','Set sigma in practice type, then recover the ending in the message from John.'],
      ['sendMatter:0','mission:0','A sending family','Split transmit and transmission. Then decide whether mission or missed belongs with them.'],
      ['voiceBook:0','audience:0','Find the voice','Follow the same Greek heading in a different passage.'],
      ['signBook:0','conserve:0','Use the record','Follow two word histories, then cite the earlier Latin verb that links conserve and preserve.']
    ]){
      const start=actions.get(a),end=actions.get(b);
      if(start&&end)returns.push({start,end,title,reason});
    }
    const current=parts.find(p=>p.state==='revise')||parts.findLast(p=>p.state!=='new')||parts[0];
    const flags=stats.writing.filter(t=>!t.draft&&(!t.reviewed&&(t.flag||t.alert||t.missing?.length)||t.rated!=null&&t.rated<100));
    const follow=items.find(t=>t.support&&!t.reviewed)||stats.miss.at(-1)||flags.find(t=>t.flag||t.alert)||flags.at(-1)||stats.fixes.at(-1);
    const approved=reviewed.filter(p=>p.participation!==null);
    return {...profile,student,parts,stats,returns,follow,byId,current:current?.n||1,submitted:complete.length,
      reviewed:reviewed.length,academic:pct(reviewed.reduce((s,p)=>s+p.percent,0),reviewed.length*100),
      participation:pct(approved.reduce((s,p)=>s+p.participation,0),approved.length*100),
      participationCount:approved.length,
      checked:parts.reduce((s,p)=>s+p.done,0),pages:parts.reduce((s,p)=>s+p.pages,0)};
  }
  return {make,record,suggested,kind,probes};
})();
