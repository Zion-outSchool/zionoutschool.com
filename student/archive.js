// Language first. Parts 29–44 share the existing journal, rubric, privacy boundary and recall queue.
window.archiveStudy=(()=>{
'use strict';
const {models,probes,terms,offers,labels,inquiry,guides,links}=window.studyII;
const {desk}=window.wordsStudy, anchors={}, records={},plans=[];
const {compare,steps,rows}=window.studyText;
const p=t=>'<p>'+t+'</p>', note=t=>'<p class="wNote">'+t+'</p>';
const he=t=>'<bdi lang="he" dir="rtl" class="wScript">'+t+'</bdi>',gr=t=>'<bdi lang="el" dir="ltr" class="wScript">'+t+'</bdi>';
const play=(id,label)=>'<button type="button" class="listen" data-clip="'+id+'">▶ '+label+'</button>';
const ref=(label,url)=>({label,url}), history=w=>ref('Etymonline · '+w,'https://www.etymonline.com/word/'+w);
const lex=(lang,n)=>ref(lang+' · '+n,'https://biblehub.com/'+lang.toLowerCase()+'/'+n+'.htm');
const H=n=>lex('Hebrew',n),G=n=>lex('Greek',n);
const txt=(name,id)=>ref(name+' · interlinear','https://biblehub.com/text/'+id+'.htm');
const link=r=>'<a target="_blank" rel="noopener noreferrer" href="'+r.url+'">'+r.label+' ↗</a>';
const box=(head,t)=>'<div class="wwRecord"><b>'+head+'</b>'+t+'</div>';
const pair=(a,b)=>'<div class="wwRecords">'+a+b+'</div>';
const strip=t=>'<div class="axStrip">'+t+'</div>';
const hint=(head,t)=>'<details class="axHint"><summary>'+head+'</summary>'+p(t)+'</details>';
const mark=t=>'<span class="axInk">'+t+'</span>';
const keys=(ls,at,d)=>'<div class="wKeys">'+ls.map((s,i)=>'<button type="button" class="wKey" data-use="pick'+i+'" aria-pressed="'+(at===i)+'">'+(d.seen.includes('pick'+i)?'<span aria-label="Opened">✓ </span>':'')+s+'</button>').join('')+'</div>';
const units=[
 ['A missing letter','Where did the b in describe go?','Write a history someone else can check.','Feb 15–21','Matthew 6–7','Matthew 7:29','matt/7',29,'Study the occupation after the stem. Why would a description of teaching mention scribes? A translation has a history of its own.'],
 ['The silent recording','Can you write a sound?','Choose the medium that can answer your question.','Feb 22–28','Matthew 8, Mark 2–4 and Luke 7','Mark 4:39','mark/4',39,'Try two readings of the command to the sea. Which words survive both? Label imagined delivery honestly.'],
 ['The false family','Does looking alike make two words relatives?','Challenge a promising connection with a competing source.','Mar 1–7','Matthew 9–10, Mark 5 and Luke 9','Matthew 10:10','matt/10',10,'Try the travel instructions as a test case for scrip. Read the Greek bag entry only after making the prediction.'],
 ['The unanswered bell','Can you hear a command without obeying it?','Choose a question and tell a fair story from incomplete testimony.','Mar 8–14','Matthew 11–12 and Luke 11','Luke 11:28','luke/11',28,'Pair hearing with keeping. Return to Matthew 7:24–26. What is shared by both hearers and where do their actions diverge?']
].map(([unit,big,care,date,reading,name,book,line,idea],i)=>({unit,big,care,idea,
 manual:ref('Come, Follow Me · '+date+', 2027 · '+reading,'https://www.churchofjesuschrist.org/study/manual/come-follow-me-for-home-and-church-new-testament-2027/'+String(8+i).padStart(2,'0')+'?lang=eng'),
 passage:ref(name,'https://www.churchofjesuschrist.org/study/scriptures/nt/'+book+'?lang=eng&id=p'+line+'#p'+line)}));
function alongside(i,t){
 const u=units[i-7];
 return '<details class="axHint"><summary>Another place to try it · '+u.passage.label+'</summary>'+p(link(u.passage))+p(t)+p('<small>'+link(u.manual)+'</small>')+'</details>';
}
function progression(){
 return '<h3>From a clue to a question of your own · 7–10</h3>'+
 p('Watch for the moment a learner picks a source, changes a claim or asks for missing evidence without a prompt. Ask what changed their mind. A first choice records recognition. Read the explanation before judging independence.')+
 units.map((u,i)=>box((i+7)+' · '+u.unit,p(u.care)+'<strong>'+link(u.manual)+'</strong>'+p(link(u.passage)+'　'+u.idea))).join('')+
 p('Use these passages after the language work, whenever the class reaches it. If time is short, keep the application and return to the passage later. A private response never counts toward the score.')+
 p('Printable aid · In My Word Journal, save the two Hebrew families, the Greek headings and the Latin stems. Print a blank quiz after Part 40. On paper, add one text clue that a list of glosses alone cannot supply.');
}
// A comparison must be visited, or a source actually opened. Actions are stable through save/resume.
// Record the initial research choice separately from graded decisions.
function lab(n,i,title,aim,options,view,required,closing,log=false){
 const key='ax'+n+'lab'+i,pg=window.crossing[n-1].pages[i];
 pg.need.push([key,['done'],'Use “'+title+'”. '+aim]);
 pg.body+='<div class="trylab wBench wwDesk axLab" data-lab="'+key+'"></div>';
 if(log)records[key]=options;
 models[key]={title,aim,observation:!log,route:options.slice(0,required).map((_,i)=>'pick'+i),
  use(d,x){
   const j=options.findIndex((_,i)=>x==='pick'+i);
   if(j<0)return;
   d.at=j;if(d.source==null)d.source=j;
   if(!d.seen.includes(x))d.seen.push(x);
   if(d.seen.length>=required&&!d.seen.includes('done'))d.seen.push('done');
  },
  view(d){
   const j=Number.isInteger(d.at)&&options[d.at]?d.at:-1,done=d.seen.includes('done');
   return '<div class="over">'+title+'</div>'+p(aim)+keys(options,j,d)+'<div aria-live="polite">'+view(j,d)+
    '<div class="axState">'+(done?'✓ '+closing:'Opened '+d.seen.length+' of '+required+' needed. '+(d.seen.length?'Try another.':''))+'</div></div>';
  }
 };
}
function record(k,m){return records[k]?.[m.source]?'First file · '+records[k][m.source]:''}
function file(n,title,files){
 lab(n,2,title,'Choose a file to investigate. The short records give you the evidence here. Open a linked entry for more detail. You may change your mind.',files.map(f=>f[0]),j=>j<0?note('The choice is yours. Use a named clue from the file in your answer.'):box(files[j][0],p(files[j][1])+link(files[j][2])),1,'File open. Use your own words to explain what it establishes.',true);
}
const reasons=[
 'The old stem explains a spelling a printer could otherwise only memorize.',
 'The reader can correct a museum label before learning an entire alphabet.',
 'Grammatical evidence protects a real person from a false job title.',
 'A writer can question advice about a manuscript without discarding its history.',
 'The meaning of record changes which invention deserves a place in the museum.',
 'One letter can change the evidence a scientist collects.',
 'An actor and a reporter can use the same words while making different promises to a reader.',
 'A curator must decide which feature a damaged artifact still preserves.',
 'A careful reader may rescue a genuine word from an unnecessary correction.',
 'An everyday adjective on a stove becomes evidence about how a word traveled.',
 'One precise action in a request can get the right help to a traveler.',
 'A student can challenge a beautiful display and show the curator how to fix it.',
 'The report may change how an adult treats a new pupil.',
 'The same short English gloss can conceal the difference between noticing and acting.',
 'Recognizing one ending gives the student grounds to challenge a shortened translation.',
 'A student chooses which question deserves an answer and writes a report that could change a decision.'
];
function part(n,o){
 const investigation=7+Math.floor((n-29)/4),u=units[investigation-7];
 const {question,hook,goals,prior,back,limit,lens,demo,repair,returnTo,only,quiet,rubric,refs,opening,work,solo,recall,follow,minutes=[3,6,5]}=o;
 const [a,scene,predict,picks,teach,more='']=opening,[b,workshop,check,choices,answer,tip,why,extra='']=work;
 const [c,brief,q,help,example,cues,words=9]=solo;
 const id='a'+n, tasks=[
  {id:id+'p',q:predict,choices:picks,answer:null,why:teach},
  {id:id+'q',q:check,choices,answer,tip,why},
  {id:id+'write',q,help,why:example,words}
 ];
 if(o.free){
  const [q,help,anchor,words=4]=o.free;
  tasks[0]={id:id+'p',q,words,help,answer:null,why:teach};
  anchors[id+'p']=[['initial clue',anchor]];
 }
 const pages=[a,b,c].map((title,i)=>({title,body:[scene,workshop,brief][i],after:[more,extra,(o.alternate || '')+note(o.close || 'Your teacher will read your reasoning. A different answer can work if the evidence supports it.')][i],need:[],tasks:[tasks[i]]}));
 if(window.crossing.length!==n-1)throw Error('Out of order study part '+n);
 window.crossing.push({number:n,investigation,unit:u.unit,big:u.big,care:u.care+' '+reasons[n-29],title:a,question,hook,goals,prior,back,limit,lens,demo,
  reach:repair[0],support:repair[1],returnTo,only,quiet,rubric,refs,minutes,breaks:[2],breakAt:'Pause before “'+c+'”. '+(o.pace||'Reopen the model if needed. Take the final writing at your own pace.'),pages});
 labels[id+'p']=a;labels[id+'q']=b;guides[id+'write']=[c,q,cues];anchors[id+'write']=cues;
 const [language,ask,options,key,reason]=recall;
 probes[n]={language,q:ask,options,key,why:reason};
 inquiry.push(follow);
 o.journal.forEach((list,i)=>{offers[tasks[i].id]=['',list]});
 if(o.days)plans.push([n,...o.days]);
}
function checkWriting(t,v){
 const cues=anchors[t.id];
 if(!cues||!v?.trim())return '';
 if(/^(?:\s*(?:asdf|qwerty|blah|test|idk)[\s.!?]*){3,}$/i.test(v))return 'Try naming a clue you can see, even if you are unsure of its meaning.';
 if(t.answer===null&&!cues[0][1].test(v)&&!v.includes('?'))return 'Give us a clue to what you are wondering about. '+t.help;
 if(t.answer===null)return '';
 if(!cues.some(([,r])=>r.test(v)))return 'Give your reader one checkable detail. '+t.help;
 return '';
}
const latin=(...args)=>['Latin',...args],greek=(...args)=>['Greek',...args],hebrew=(...args)=>['Hebrew',...args];
function look(n,i,title,setup,steps,close=''){
 const key='ax'+n+'read'+i;
 desk(n,i,key,title,setup,steps,close);
 models[key].aim=steps.map(([lang,q,a,k,h])=>lang+' · '+q+' → '+a[k]+'. '+h).join(' ').replace(/<[^>]+>/g,' ');
}
// 7. History before analogy.
const wrote=he('כָּתַב'),letter=he('מִכְתָּב'),heard=he('שָׁמַע'),kept=he('שָׁמַר'),voice=gr('φωνή'),write=gr('γράφω'),hear=gr('ἀκούω');
const latinPair=pair(box('Latin · scrībere',p('to write · SKREE-beh-reh')+play('scribere','Say scrībere')),box('Latin · scrīptum',p('written · SKRIP-toom')+play('scriptum','Say scrīptum')));
const hebrewPair=pair(box('Hebrew · '+wrote,p('he wrote · kah-TAHV')+play('katav','Hear the verb')),box('Hebrew · '+letter,p('a writing or letter · mikh-TAHV')+play('mikhtav','Hear the noun')));

part(29,{
 question:'Where did the b go?',hook:'A conservator finds a brass plate with one corner missing. Two surviving words can help her restore a third.',
 goals:['Compare a verb with a noun that names its result.','Use a Latin entry to justify a spelling prediction.'],
 prior:'Recognize an action word. A noun can name a thing or a process.',back:'Find mit and miss in transmit and transmission. One family can have more than one stem.',
 limit:'Latin already has the two stems. A spelling comparison cannot establish a universal English rule.',
 lens:'A stem is the part a form is built on. Latin scrīb- and scrīpt- both belong to the writing family. English inherited both shapes.',
 demo:'Line up de + scrib + e and de + script + ion. Hold the beginning still. Exchange the stem and ending, then replace de with in.',
 repair:['If the student proposes changing every b to p, compare rub and rubbing.','Cover the prefixes, show the two Latin stems again, then try prescribe.'],
 returnTo:'31 tests what the nouns name. 35 recovers script inside transcript without the paired verb.',only:'A troublesome spelling can be a clue to a much older story.',
 quiet:'Whose description would help you see a place you have never visited? Which word would you hope they kept?',
 rubric:'Accept transcript or transcription for the written copy. Look for scrib in the verb and script in the noun, or their Latin forms. Transcription can also name the work of making the copy.',
 refs:['describe','description','inscribe','inscription','transcription'].map(history),
 opening:['The gap in the brass',strip('Please <b>describe</b> the seal.<br>Keep your <b>description</b> brief.<br>Then <b>inscribe</b> its name.<br>Save a rubbing of the <b>in…</b>')+p('Say the first two bold words slowly. Look just before the last e of the first word. Now find the place after descri in the second. Remember transmit and transmission.'),
 'Which spelling would you pencil into the gap before checking?', ['inscribtion','inscription','inscribement'],
 'The noun is inscription. Both pairs change shape at the very same spot. That gives us a prediction. Now we need a record that explains why.',
 latinPair+p('These are two forms in one Latin verb family. The line over ī marks a long vowel.')+
 rows(['<b>Stem</b>','A base used to build forms. English borrowed words built on both <b>scrīb-</b> and <b>scrīpt-</b>.'],['<b>Derivation</b>','Building a related word, for example turning an action word into a noun.'])+p('The b was never lost off this plate!')],
 work:['Slide the type',p('Imagine a printer with pieces of movable type. Make an action and a result. Watch for two pieces that move together.'),
 'A jeweler cuts a date into a ring. Which sentence labels the finished letters?', ['We inscribe the ring.','The inscriber checks the date.','The inscription is tiny.'],2,['The verb says what the jeweler does. Look for a thing.','Who is checking? Now find the letters themselves.',''],
 'The inscription is the writing you can touch. The other sentences point to an action and a person. This spelling works in this family. It would be a poor rule for every word ending in b.'],
 solo:['A voice on paper',p('A historian will <b>transcribe</b> an interview, making a written copy of the speech. Her box needs a label beginning “Interview trans…”')+hint('A reminder about the box','You want the name of the written copy. Keep trans- and try the stems from the press.'),
 'Finish the label. Use the two stem spellings to explain your decision to the printer.','Give the copy a name, then explain which part changed from the verb.',
 'I could label the box “Interview transcript” or “Interview transcription.” Transcribe has scrib. Both labels for the written copy have script, as in inscription.',
 [['copy',/transcript/i],['stem comparison',/scrib|scrīb|scrīpt|stem|letter b/i]]],
 close:'“I finished the transcription.” Did you picture someone finishing a job or holding a stack of pages? Watch what happens to this word when the sentence changes.',
 recall:latin('The verb is prescribe. Which card shows its noun and the older stem it uses?',['prescribtion · scrib','prescription · script','prescription · scrib'],1,'The second stem is visible in pre + script + ion.'),
 journal:['scribere scriptum stem','scribpair inscription','transcript trans'],follow:'How could you check a spelling pattern before teaching it as a rule?',
 days:['Latin · writing stems','Recover both stems in describe and description.','Give subscribe. Ask for the noun and a record that checks it.','Separate transcript from transcribe by job and spelling.','Choose a new writing word in a science notebook. Check the proposed stem against its history.']
});
lab(29,1,'The printer’s case','Set all three lines. Read each complete word aloud or trace the parts. Find the piece that stays the same across the first two lines.',['Give the details','Name the account','Cut letters in brass'],j=>{
 const rows=[['de','scrib','e','describe · give an account'],['de','script','ion','description · the account'],['in','scrib','e','inscribe · mark a surface']];
 const [a,b,c,t]=rows[j]||['…','…','…','Choose a line to set.'];
 return strip('<span class="axType"><i>'+a+'</i><i>'+b+'</i><i>'+c+'</i></span><br>'+t);
},3,'Now finish the brass label yourself.');
look(29,1,'Supply the missing type',p('in + ___ + ion'),[latin('Which stem completes the name of the writing?',['scrib','script','miss'],1,'Use the Latin form meaning written. Look for the t before ion.','Inscription preserves the same second stem as description.')]);
part(30,{
 question:'Can you find a verb inside a noun?',hook:'In English, a letter can be a single mark or a whole message. Today you will find three letters inside a letter.',
 goals:['Read a new Hebrew pair from the right.','Trace a root even when one consonant sounds different.'],
 prior:'Read Hebrew from the right. Recognize mem. A root can connect related words.',back:'Recover the first sound of mem and recall the three consonants in shamar.',
 limit:'The shared root is supported by the Hebrew entries. The whole verb is not tucked unchanged into a noun. The writing words in Latin offer a comparison of meaning only.',
 lens:'The Hebrew root kaf, tav, bet appears in a verb and a noun. Added letters and vowel patterns help shape a word. A sound can change while a root letter stays.',
 demo:'Lay the unpointed pair on top of one another. Restore the vowels and dots and listen for k versus kh.',
 repair:['If the learner counts the marks as root letters, mask them and count again from the right.','Point to mem in mayim. Ask what evidence would justify removing it there.'],
 returnTo:'36 uses the noun to identify a document. 37 compares initial and final mem. 42 tests whether a changed last consonant still belongs.',
 only:'A reader who cannot yet translate a whole sentence can still make a small discovery in it.',
 quiet:'If you could unfold one old family letter, whose handwriting would you hope to see? What would the shape of the writing tell you?',
 rubric:'Names kaf, tav and bet in order, identifies the extra initial mem and uses the two headwords to distinguish an act from a document. Accept transliteration.',
 refs:[H(3789),H(4385),txt('Exodus 32:16','exodus/32-16')],
 opening:['Three letters inside a message',pair(box('A verb · he wrote',he('<u>כ</u>תב')),box('A noun · a letter',he('<u>מ</u>כתב')))+p('Begin at the underline on the <b>right</b> of each Hebrew word and move left, one letter at a time. Read English guides the usual way, from the left. I have hidden the little reading marks for one comparison.'),
 'If the words share three letters, where is the extra letter in the noun?',['On the left, at the end','On the right, at the beginning','Between the shared letters'],
 'The first letter on the right in the noun is mem. Slide past it and you find kaf, tav and bet in the same order as the verb. Now put the reading marks back.',
 hebrewPair+rows(['Verb','Find the little T under the first letter on the right. Remember <b>qamats</b> under shin in “he guarded”? Here it gives the same ah under kaf. Listen for <b>k</b> in kah.'],['Noun','The dot below mem gives i. Listen for a raspy <b>kh</b> in mikh, like the end of Scottish <i>loch</i>.'])+p('You can point instead of making the sound.')],
 work:['Which marks belong to the family?',p('Follow one letter through both forms. Each time, say the letter name first, then try the sound in that word.'),
 'Another word begins with mem. What can you conclude from that alone?',['Its first letter is mem.','It must be a document.','Remove it to find the root.'],0,['','Mem occurs in many words, including water.','A root may include mem. Find related forms first.'],
 'The noun for a letter and the verb write share a root. The dot in kaf changes its sound here.',rows(['Same sound','Mem changes shape at the end of a word and keeps its sound.'],['Different jobs','The initial mem belongs to this noun pattern. In the middle of <i>shamar</i>, mem belongs to the root.'])],
 solo:['Two labels in the wrong drawer',p('A curator has labeled both '+wrote+' and '+letter+' “a letter”. Check the two dictionary slips. The labels are the numbers a reader can search.')+
 pair(box(link(H(3789)),wrote+' · verb · write'),box(link(H(4385)),letter+' · noun · writing, document, letter')),
 'Correct one label and keep the other. How do the shared root letters and the extra letter help you explain this decision?',
 'Use the entry numbers or sound guides. Name the letters in reading order. No Hebrew keyboard needed.',
 '3789 can read “he wrote.” I kept “a letter” for 4385. Both have kaf, tav, bet. The noun adds mem at the right.',
 [['root in order',/kaf|kaph|ktb|k.t.b|כתב|tav|bet/i],['added sign',/mem|initial|right|extra|מ/],['job',/writ|wro|letter|noun|verb|document/i]]],
 recall:hebrew('You see מכתב without the reading marks. Which set remains if you cover just the added letter in this noun?',['מכת','כתמ','כתב'],2,'Cover the rightmost mem. Read kaf, tav, bet from the right.'),
 journal:['katav mikhtav root','kaf tav bet mem dagesh','katav mikhtav'],follow:'What else would you need before calling a new mem an addition?',
 days:['Hebrew · root and pattern','Point out the first letter in each writing word.','Show מכתב unpointed. Name the root in order.','Compare the two marked forms. Which letter changes sound?','Show the marked form of a different root beside its dictionary entry. Ask the learner to test a proposed extra letter.'],minutes:[4,6,5]
});
lab(30,1,'The copyist’s glass','Inspect all three positions. The color follows a consonant through the two forms.',['1 · kaf','2 · tav','3 · bet'],j=>{
 const word=(a,m='')=>he(m+a.map((s,i)=>j===i?mark(s):s).join(''));
 return strip(word(['כָּ','תַ','ב'])+'　'+word(['כְ','תָּ','ב'],'מִ'))+p([
 'Kaf with a dot inside gives k here. Without it we read kh. The dot inside is a dagesh. It has several jobs in Hebrew.',
 'Tav gives t in both words in our classroom reading. The mark beneath tav supplies ah in each of these words. A dot inside the second tav is also a dagesh.',
 'Bet without the inside dot gives v in these words. Compare '+he('בּ')+' for b. A letter name and its sound are different things.'
 ][j]||'Start on the right of each line. Skip only the opening mem of the noun.');
},3,'The sounds vary. Now follow the letters without color.');
look(30,1,'One fragment survived',he('כתב')+'　'+he('שׁמר'),[hebrew('Which fragment carries the writing family?',[he('שׁמר'),he('כתב')],1,'Find the open kaf at the right. Shin has three upward strokes.','Kaf, tav, bet. The other fragment belongs to guarding or keeping.')]);

part(31,{
 question:'Is every writer a scribe?',hook:'A museum label could give a child a profession she never had.',
 goals:['Separate a worker from the work and its result.','Use a sentence to choose a noun’s sense.'],
 prior:'An agent noun can name the doer of an action.',back:'Retrieve keeper, servātor and script.',
 limit:'Scribe has distinct historical roles. The English term in Matthew translates a Greek occupation. It cannot identify the language someone spoke.',
 lens:'An agent noun names a doer. Another noun may name a process or its product. Family membership alone cannot choose a meaning.',
 demo:'Change the predicate after transcription. Took a week measures work. Tore in half requires a physical copy.',
 repair:['If every writer becomes a professional, ask whether baking one loaf proves employment.','Change only what happens to the noun. Ask which clue forces a new picture.'],
 returnTo:'35 weighs what a transcript preserves. 39 separates two porters by their tasks.',
 only:'A job title makes a claim about someone. Check the evidence before printing it.',
 quiet:'Which title do people give you? What part of your story might it leave out?',
 rubric:'Uses prescription naturally in distinct senses. Accept direction versus document or process versus product. Identifies a deciding expression.',
 refs:[history('scribe'),history('transcription'),history('prescription'),G(1122),txt('Matthew 7:29','matthew/7-29'),units[0].passage],
 opening:['The ink on her hand',strip('Nell copied a poem before breakfast.<br>A label reads <i>Nell, a professional scribe</i>.')+p('Cover the proposed label. What do you know about Nell from the first line?'),
 'What title would you risk printing so far?',['The poet','The person who copied this poem','The town’s professional scribe'],
 'We can credit Nell with copying. Authorship and employment require more evidence. Adding -er to write gives writer, a doer. Scribe also names a person even without -er.',
 p('English <b>scribe</b> comes through Latin <i>scrība</i>, a clerk or writer. In a manuscript room a scribe might spend years copying. Elsewhere the same English title can carry quite different responsibilities.')],
 work:['A week folded in half',p('Read each ending literally. Can you fold a week of work?'),
 '“The translation slipped under the door.” What most likely happened?',['Someone was translating quietly.','A written copy passed under it.','The translator entered.'],1,['What can physically pass under the door?','','Compare translator with translation. Which ending can name the doer?'],
 'A product can take the same name as the work that produced it. Slipped makes a physical copy plausible. Related senses in one word give us polysemy again.',
 alongside(7,'The Greek form '+gr('γραμματεῖς')+' (gram-mah-TAYS) names scribes. Here the comparison concerns teaching. '+link(G(1122))+' describes a role that can include expertise in the law.</p><p>Imagine replacing “scribes” with “people with nice handwriting.” What would disappear? The English translator chose a Latin-derived title for a Greek term.')],
 solo:['Two prescriptions',p('To <b>prescribe</b> is to direct what should be done. A <b>prescription</b> can mean a direction, or the document carrying it. A fictional doctor directs a sailor to rest.')+hint('A starting image','Imagine someone questioning the direction and another person trying to keep a slip of paper dry.'),
 'Write two short lines using prescription, once for the direction and once for its written copy. Point out the clue that changes the picture.',
 'Keep the same noun in both sentences. Give each a different action.',
 'The crew followed the prescription. Rain soaked the prescription. Followed takes a direction, while soaked suggests the paper copy.',
 [['repeated noun',/prescription/i],['sense clue',/direct|paper|advice|document|order|copy|slip|written|follow|read|rule/i]],10],
 recall:latin('“The inscription took him a month.” Which reading does the time phrase favor?',['The act of inscribing','The inscriber','The name of a tool'],0,'The time phrase measures work. “The inscription cracked” would point to the finished object.'),
 journal:['scribe agent','polysemy transcript','prescription scribpair'],follow:'What clue could turn a result back into an activity?'
});
lab(31,1,'One noun, two endings','Open both endings. Watch what the verb asks you to imagine.',['took a week','tore in half'],j=>strip('The transcription '+(['<b>took a week.</b>','<b>tore in half.</b>'][j]||'…'))+p(['We are timing the work of putting speech on paper.','We are handling the document someone made.'][j]||'What could the noun stand for?'),2,'Both readings belong to the same word.');
look(31,1,'At the museum',p('Lina will transcribe the guide’s talk and deliver a transcript.'),[latin('Which Latin-derived word names the result?',['transcribe','transcript'],1,'Try pointing to the thing Lina can hand over.','A transcript can be delivered. The verb transcribe supplies the action.')]);
const man=history('manuscript'),sub=history('subscription');
part(32,{
 question:'Could a new word fool you?',hook:'A book arrives as a file. An editor calls it a manuscript. Does she know something about the author’s hands?',
 free:['What would you send the editor, and what would you check first?','Keep your first idea, even if you expect it to change.',/editor|file|hand|draft|photo|scan|copy|page|send|manu|ask|check|paper|type|print|write|writ|email|book|word|meaning/i],
 goals:['Distinguish history from current meaning.','Leave a research path another reader can repeat.'],
 prior:'Compare two Latin stems. A headword is the heading of a dictionary entry.',back:'Recall how the action in Part 31 selected a sense.',
 limit:'The abbreviated histories skip some intermediate forms. An older sense does not establish current use.',
 lens:'Etymology traces a word’s development. Test a proposed meaning against current usage and the actual sentence.',
 demo:'Read inscription in a book. Check the writing stem, then ask whether the book requires stone or a chisel.',
 repair:['If a learner translates each piece literally, put the definition in the sentence.','Change the setting. Ask a partner to retrace the path by entry name.'],
 returnTo:'36 asks which record to trust. 37 presents a near match. 40 removes the suggested lookup path.',
 only:'You can love an origin story and still challenge a conclusion someone drew from it.',
 quiet:'What word would you follow through a stack of dictionaries if no one had assigned it?',
 rubric:'Names a headword and older form, explains the contextual sense and limits the claim. Either file is sufficient.',
 refs:[history('inscription'),man,sub],
 opening:['The editor’s request',strip('“Please email your manuscript before Friday.”')+p('An author insists the editor must want a photograph of pages written by hand. Another offers a typed draft.'),
 null,null,
 'Manuscript goes back to Latin for written by hand. An editor can now ask for a typed work awaiting publication. Email could carry either a scan or a typed file.',
 p('Look up <b>described</b> under <b>describe</b>. The heading collects more than one form. To check a word’s <b>etymology</b>, leave a trail someone else can follow.')+steps('Name the entry.','Copy the older form accurately. Keep an asterisk if the record has one.','Point to the clue that settles the meaning in this sentence.')],
 work:['A note in a book',strip('“The inscription in my book says, For Nell, on her tenth birthday.”')+p('Look up '+link(history('inscription'))+' or use this short record. Latin <i>inscriptio</i> is linked to <i>inscribere</i>, to write on.'),
 'A classmate says the inscription must be carved in stone. Which clue most weakens that claim?',['The word ends in -ion.','The writer locates it inside a book.','The writer knows Nell.'],1,['That ending leaves the material open.','','Knowing someone tells us little about the writing surface.'],
 'Here is one research note. “Etymonline, inscription. Inscribere supports writing on something. In my book suggests a dedication here. I cannot tell what tool was used.”'],
 solo:['Leave a trail',p('Challenge one museum label. <b>A</b> says a typed manuscript cannot exist. <b>B</b> says a reader who renewed a digital subscription must have signed underneath a page. You decide which to investigate.'),
 'Write a correction a classmate could verify. Give the entry and an older form. Explain the clue in the label and the limit of the old sense.',
 'Name the entry in your file. Quote just the spelling you need.',
 'A. The manuscript entry traces the name to Latin manu scriptum, written by hand. A typed draft can still be a manuscript. Its name alone cannot tell us how it was made.',
 [['entry',/subscription|manuscript|etymonline/i],['older form',/manu|scriptum|subscripti[oō]|sign|latin/i],['context',/digital|typed|access|renew|draft|type|online|sign/i]],12],
 close:'B. The subscription entry leads to Latin <i>subscriptio</i>. Renewed digital access describes an arrangement. We would need evidence of how the reader signed up to claim a handwritten signature.',
 recall:latin('A poet sends a manuscript as a PDF. What would settle whether the poet used ink?',['The word manu alone','The spelling of script','Evidence of how the draft was made'],2,'The old sense suggests a question. The circumstances of this draft would answer it.'),
 journal:['etymology manuscript','inscription','subscription headword'],follow:'Could a partner check your claim without asking you where to look?',minutes:[3,5,6]
});
look(32,1,'Test the reference',p('You have one minute to verify the claim about writing.'),[latin('Which part of the entry connects to scrībere?',['The date of an English example','The form inscribere','The page number'],1,'Look inside the older verb for scrib.','In + scribere gives us a family clue. The date answers another question.')]);
file(32,'Choose your disputed label',[['A · manuscript','Latin manu scriptum means written by hand. Editors also use manuscript of an author’s draft before publication, including a typed one.',man],['B · subscription','Latin subscriptio involved writing beneath or signing. Later uses include arrangements for regular delivery or access. A reader can renew a subscription online.',sub]]);

// 8. What did the instrument preserve?
const scott=ref('Smithsonian · Picturing Sound','https://americanhistory.si.edu/explore/exhibitions/hear-my-voice/online/picturing-sound');
const usgs=ref('USGS · Seismographs','https://www.usgs.gov/programs/earthquake-hazards/seismographs-keeping-track-earthquakes');
const line=(count,height,from,width,y)=>Array.from({length:221},(_,i)=>(i?'L':'M')+(from+width*i/220).toFixed(1)+' '+(y-height*Math.sin(count*2*Math.PI*i/220)).toFixed(1)).join('');
function art(name,w,h,body){return '<svg class="axArt" role="img" aria-label="'+name+'" viewBox="0 0 '+w+' '+h+'" xmlns="http://www.w3.org/2000/svg">'+body+'</svg>'}
function phonautograph(j){
 const [a,k]=[[10,4],[10,8],[24,4]][j]||[0,0];
 const label=['Four cycles with shallow movement','Eight cycles in the same time','Four cycles with deeper movement'][j]||'Stylus at rest';
 return art(label+'. A horn leads to a membrane linked to a stylus above a moving soot strip.',430,210,`
 <rect width="430" height="210" rx="15" fill="#173c40"/>
 <path d="M28 27 Q90 63 135 57 V86 Q90 80 28 116Z" fill="#e1b777" stroke="#f9dfac" stroke-width="2"/>
 <ellipse cx="28" cy="71" rx="11" ry="45" fill="#8d502e" stroke="#ffe2ac" stroke-width="3"/>
 <g stroke="#70cdc2" stroke-width="2" fill="none">${Array.from({length:k},(_,i)=>`<path d="M${50+i*10} 58q6 12 0 24"/>`).join('')}</g>
 <path d="M136 49 Q${135+a*.9} 72 136 94" fill="none" stroke="#f4f2df" stroke-width="5"/>
 <path d="M${136+a*.45} 72L${190+a} 72 215 148" stroke="#e3bb79" stroke-width="4" fill="none"/>
 <rect x="17" y="112" width="397" height="71" rx="4" fill="#0d2529" stroke="#99afa1"/>
 <path d="M20 148H410" stroke="#60827d" stroke-dasharray="2 6"/>
 <path class="axTrace" stroke="#ffdda4" stroke-width="2.6" fill="none" d="${line(k,a,215,184,148)}"/>
 <circle cx="215" cy="148" r="4" fill="#faf3dd"/>
 <g fill="#ffecd3" font-size="14"><text x="146" y="32">membrane</text><text x="235" y="88">stylus</text><text x="30" y="203">moving surface →</text><text x="289" y="203">trace in soot</text></g>
 <path d="M157 37L139 52M228 85L197 80" stroke="#f9efd9"/>`)+p(label+'.');
}
part(33,{
 question:'Can a machine record without replaying?',hook:'An inventor captured a voice in soot. His machine could never play it back. Should the museum call it a recording?',
 goals:['Recover a Greek word for voice.','Test two senses of record against a working model.'],
 prior:'A vibration can move a nearby surface. A noun can name the result of an action.',back:'Recall the eardrum and φωνή from the crossing.',
 limit:'The diagram uses ideal tones and fixed paper speed. It illustrates a principle, without reconstructing a particular recording or a spoken word.',
 lens:'To record is to preserve information. A record may survive in a form its maker could see but could not play back. Greek phōnē contributes sound or voice.',
 demo:'Change cycles per interval while holding height steady. Then change height only. Follow each change to the line.',
 repair:['If height is confused with speed, mark the tops of four waves.','Match a new line by counting peaks first. Return to the museum claim.'],
 returnTo:'34 names an instrument and its record. 36 chooses a trace as evidence. 41 tests the leap from signal to listener.',
 only:'Ask what survived before dismissing an old technology.',
 quiet:'If the sound of a person you love could leave just one kind of mark, what would you want that mark to preserve?',
 rubric:'Replaces the overclaim with an accurate caption. Links a vibrating part to the physical trace and distinguishes recording from playback.',
 refs:[scott,G(5456),history('phonograph')],
 opening:['A voice you could hold',strip('1857 · A Paris inventor patents a way to write sound.')+art('An illustration of a thin wavy line in soot, not an original recording.',380,70,'<rect width="380" height="70" rx="9" fill="#182f32"/><path fill="none" stroke="#ead8b3" stroke-width="2" d="'+line(6,8,12,120,35)+line(12,18,132,120,35)+line(5,10,252,116,35)+'"/>')+p('<small>An imagined trace in soot. Watch the middle of the line.</small>')+p('Édouard-Léon Scott de Martinville worked with printed words. Imagine holding a strip of dark paper from his machine. All you can see is a fine pale wiggle. You cannot hear a thing.'),
 'Which test would persuade you that the line recorded a sound?',['The machine has to sing it back.','A change in the sound produces a matching change in the line.','The line resembles handwriting.'],
 'Scott’s phonautograph made a trace for the eye. A thin skin called a membrane vibrated with the sound. It moved a fine point, a stylus, through soot on a moving surface. That is a record even without playback.',
 p('Remember the stirrup in your ear? When your eardrum vibrates, tiny bones move. When the machine’s membrane vibrates, a stylus draws a line in soot. '+link(scott)+' shows the real marks. Say <b>foh-NAW-tuh-graf</b>. Later machines called phonographs could play recordings.')],
 work:['A pen fast enough for sound',p('These are simplified tones. Each strip covers the same time. Count the peaks. Then compare their height above the dotted line.'),
 'A fourth trace has eight shallow cycles. Which change from the first tone best explains it?',['The point moved farther on each stroke.','The vibration slowed.','The vibration repeated twice as often.'],2,['That would change the height. Count the peaks.','Slower would give fewer cycles in the same time.',''],
 'Frequency counts cycles per unit of time. At the same surface speed, doubling the frequency doubles the cycles on this strip. Taller strokes instead indicate greater movement in this model.'],
 solo:['Correct the museum card',strip('“Scott’s machine played the voices it recorded in soot.”')+p('The curator wants to preserve everything true in that sentence. You may inspect the '+link(scott)+' exhibit or rely on the model.'),
 'Write a two-sentence replacement. Explain what the machine recorded, how it did it and which ability the old card invented.',
 'Follow the movement from one named part to the trace.',
 'A vibrating membrane moved a stylus to trace sound in soot. The machine made a visual record but had no playback mechanism.',
 [['movement',/vibr|wobbl|mov|shak|membrane|stylus/i],['record',/trace|writ|soot|mark|line|record/i],['limit',/play|listen|hear|silent/i]]],
 recall:greek('Which Greek headword would you follow for the sound in phonograph?',['γράφω','φωνή','λόγος'],1,'Phōnē gives the sound clue. Graphō explains the writing.'),
 journal:['phone phon','wave frequency phonautograph','observation'],follow:'If someone recovered sound from the marks today, which claim about the original machine would still hold?'
});
lab(33,1,'Scott’s sound writer','Compare the reference tone with each change. The line is drawn in the direction the paper carries the record.',['First tone','Faster vibration','Larger movement'],phonautograph,3,'Check your peak count against the height.');
look(33,1,'Read the surviving piece',p('Recall the Greek word for voice before asking for a clue.')+hint('Recover a sound','Phi starts with the sound in fish. Omega carries oh. Nu gives n. The last syllable gets the beat.'),[greek('Which word gives phonograph its sound clue?',[gr('λόγος'),gr('μου'),voice],2,'Look for phi at the left.','Trace phon in microphone and telephone. Read φ, ω, ν, ή from the left. Accent the end. '+play('phone','foh-NAY'))]);
const grwrite=box('Greek · '+write,p('GRAH-foh · I write')+play('grapho','Say γράφω'));
const grlight=box('Greek · '+gr('φῶς')+' · '+gr('φωτός'),p('Light · of light')+play('phos','fohs')+play('photos','foh-TOSS'));
part(34,{
 question:'Can light and sound both write?',hook:'Two museum drawers differ by one letter. One holds a face, the other a voice.',
 goals:['Read γράφω from the left and find its stem.','Use Greek elements to predict an instrument’s job, then check it.'],
 prior:'Phi gives f. Omega can supply oh. A stem may change shape.',back:'Phōnē names voice or sound. Retrieve the difference between a trace and its maker.',
 limit:'Modern technical coinages use Greek elements. The Greek verb by itself names no camera or scientific device.',
 lens:'Graph- carries writing or recording into many technical words. Phon- points to sound. Phot- points to light. The device and the resulting record may have different endings.',
 demo:'Change only n to t in phono and photo before graph. Match the changed base to the incoming signal.',
 repair:['If phōs hides the t, show the form phōtos.','Test a fresh device name using the supplied seismo- clue and verify with USGS.'],
 returnTo:'35 compares Greek graph- and Latin script-. 36 makes the student choose the evidence. 43 contrasts two Greek verbs.',
 only:'One consonant can change the instrument a scientist needs.',
 quiet:'What invisible change would you love to leave a visible record of? What might you learn?',
 rubric:'Correctly assigns seismograph to device and seismogram to trace. Gives the motion clue and distinguishes an observation from a forecast.',
 refs:[G(1125),G(5457),G(5456),history('photograph'),history('phonograph'),usgs],
 opening:['The two drawers',strip('PHONOGRAPH<br>PHOTOGRAPH')+p('Start at the left. Cover everything the two words have in common. What tiny difference remains?'),
 'What would you file with a picture made using light?',['PHOTOGRAPH','PHONOGRAPH','Either, since both have graph'],
 'One letter separates phono- from photo-. The n is in the family of phōnē, sound. Light is phōs in Greek. Look at another form, phōtos, and the t in photo- comes into view.',
 pair(grlight,grwrite)+steps('Read <b>gamma, rho, alpha, phi, omega</b>.','Join g + r + ah, then f + oh. The accent on alpha emphasizes the first beat.','Find ω at the end of '+write+'. It helps express “I” here.')+p('Graph- carries the writing clue into English.')],
 work:['Choose what reaches the recorder',p('Try a light path and a vibration path, then change the input to ground motion. These are diagrams of the idea in each name.'),
 'A geologist points to a seismograph. With seismo- meaning shaking, what is the safest prediction?',['It makes a photograph of a crack.','It records shaking.','It tells when the next quake will come.'],1,['The first piece would need to indicate light.','','A record of motion gives no date for a future event.'],
 'USGS distinguishes a seismograph, the recording instrument, from a seismogram, its record of ground motion. That use is worth checking. A photograph itself is a record even though its name ends in graph.'],
 solo:['The envelope from the observatory',strip('Packing slip · one recording instrument<br>Envelope · one paper trace of ground motion, 09:14')+p('A reporter wants to print “New seismogram predicts tomorrow’s quake.” Compare the slip with the '+link(usgs)+' distinction you just learned.'),
 'Label the two objects for the reporter. Which part of the headline outruns the evidence? Use the shaking clue.',
 'Say what each name belongs to and what the recorded time establishes.',
 'The seismograph is the instrument. The seismogram records shaking at 09:14. That movement gives no prediction for tomorrow.',
 [['device',/seismograph|instrument/i],['record',/seismogram|trace/i],['limit',/predict|future|tomorrow|forecast|next/i]]],
 recall:greek('Which pair helps explain the t in photography?',['φῶς and φωτός','φωνή and φωνῆς','γράφω and γράφω'],0,'The second form for light makes phot- visible.'),
 journal:['grapho phos graph photo','phone seismo','seismogram'],follow:'How would a record differ if the ground shook for twice as long?',
 days:['Greek · a stem in a device name','Read γράφω aloud or point to the stressed syllable.','Find the one changed letter in photo and phono.','Ask why the dictionary entry for light needs a second form.','Give an unfamiliar instrument name with a Greek element. Check a prediction against a real description.']
});
lab(34,1,'Three ways to leave a mark','Connect each input. Compare the signal at the left with the record at the right.',['Light','Sound','Ground movement'],j=>j<0?note('Look for what changes when the input changes.'):art(['Light rays form an image of a tree','A sound wave drives a stylus to make a groove','A ground tremor produces an uneven trace'][j],390,120,`<rect width="390" height="120" rx="14" fill="#153e42"/>
 <path d="M123 60H260m-9-6 9 6-9 6" stroke="#f6cd83" fill="none" stroke-width="2"/>
 ${j===0?'<g fill="#7ac6b3"><path d="M63 16L29 82h68Z"/><rect x="59" y="81" width="8" height="20"/></g><path d="M80 26L278 102M80 94L278 18" stroke="#e8bd6d"/><rect x="278" y="12" width="88" height="96" fill="#f2ebd3"/><path d="M322 94L296 42H348Z M319 24h6v18h-6Z" fill="#2e6867"/>':j===1?'<path d="'+line(4,23,14,98,60)+'" stroke="#9bd7be" stroke-width="3" fill="none"/><g fill="none" stroke="#f0deba"><circle cx="321" cy="60" r="42"/><circle cx="321" cy="60" r="34"/><circle cx="321" cy="60" r="26"/><circle cx="321" cy="60" r="13"/></g>':'<path d="M12 62L39 16 61 54 85 30 115 65H12Z" fill="#97cdb9"/><path d="M20 75h56l-7 10h32L43 105" stroke="#fcc974" fill="none"/><path class="axTrace" d="M271 60h17l5-4 6 12 4-43 6 72 5-52 5 18 5-15 6 19 5-10 5 3H380" stroke="#fff0c4" fill="none" stroke-width="2"/>'}`)+p(['Photography · Light forms an image. The small tree is upside down at the image plane.','A recording phonograph · Vibrations can be preserved in a groove.','A seismograph · A trace follows movement of the ground over time.'][j]),3,'Try an unfamiliar technical word next.');
look(34,1,'The label has rubbed off',p('Greek once again. Find the verb behind the second part of both names.'),[greek('Which heading has the letters gamma, rho, alpha and phi in order?',[write,voice,gr('φωτός')],0,'Begin at the left and find γ, then ρ.','Take off the last ω here and γραφ- remains. English uses ph for φ in these words.')]);

const takes=(a,b,words)=>pair(box('Take A',play(a,'Listen to A')+hint('Read the sound description',words+' · A quiet breathy whisper, with air audible between the words.')),box('Take B',play(b,'Listen to B')+hint('Read the sound description',words+' · A projected call with a long, ringing stressed vowel.')));
part(35,{
 question:'What would a transcript leave out?',hook:'An actor has one line and two performances. A court reporter has room for one line. Can both be faithful?',
 free:['Write the two words the actor says. Add one difference you noticed between the takes.','Give a sound clue. A guess about the feeling is welcome too.',/came|come|loud|whisper|breath|soft|high|low|quiet|sound|voice|call|take|long|short/i,5],
 goals:['Identify a transcript by its Latin stem.','Separate wording, vocal delivery and a storyteller’s interpretation.'],
 prior:'Recognize a written copy and a voice recording. Text alternatives describe each performance.',back:'Retrieve transcribe, φωνή and the first crossing’s difference between observation and inference.',
 limit:'These original performances invite several interpretations. A transcript can include annotations. A plain word-only transcript omits vocal detail.',
 lens:'Prosody includes pitch, stress and timing. A transcript can preserve words and sometimes mark delivery. Tone may suggest a feeling without proving it.',
 demo:'Compare two performances with identical words. Write one plain line, a sound note and a possible reading.',
 repair:['If relief is called a sound, ask what a microphone could register.','Offer a second motive for the same whisper. Keep an observation shared by both accounts.'],
 returnTo:'36 tests a curator’s claim. 41 separates a sound from someone’s response. 44 revises a witness account.',
 only:'You can report a person’s words accurately while leaving room for what you cannot hear in print.',
 quiet:'Whose voice do you hear in your mind when you read their words? What might a stranger miss?',
 rubric:'Keeps the two words, describes a vocal or timing feature of a named take and qualifies an interpretation. Accept a sound description in place of listening.',
 refs:[history('transcript'),G(5456),units[1].passage,txt('Mark 4:39','mark/4-39')],
 opening:['The actor at the door',p('Use the buttons or the written sound descriptions. Imagine someone opening a door after a long wait. Listen twice. The performances are made for this exercise.')+takes('camequiet','camecall','You came'),
 null,null,
 '“You came” fits both. The whisper and the sustained call sound different. Relief, surprise and even alarm could fit a scene. A recording cannot decide a speaker’s private feeling for us.',
 p('Pitch, stress and timing are parts of <b>prosody</b>. A word-only transcript omits those clues. A careful editor can add a separate note. Try this one. “You came” [whispered]. Perhaps the speaker hoped a sleeping baby would stay asleep.')],
 work:['The editor’s pencil',p('Keep the line fixed. Switch the editor’s note and watch when new claims enter the scene.'),
 'Which note adds the least speculation to Take B?',['[angry about the delay]','[calling to a friend across a street]','[draws out the vowel in came]'],2,['Which part of the recording establishes anger?','Can you locate the listener from the sound alone?',''],
 'The lengthened vowel can be checked by replay. A street, a friend and anger belong to possible stories.',
 alongside(8,'Read the command in Mark 4:39 two ways. Which words or events constrain your reading? Try marking one vocal detail you supplied yourself.</p><p>The text gives us the command and its effect. It gives no measured volume or recording of the voice.')],
 solo:['A second scene',takes('rememberquiet','remembercall','You remembered')+p('Choose A or B. Imagine you are preparing the line for an actor who has never heard the take.'),
 'Write the exact words. Add one checkable sound note for your take. Then suggest what the speaker might be feeling and explain the uncertainty.',
 'You may use the sound descriptions. Keep your stage direction separate from the spoken words.',
 'A. “You remembered.” [Whispered.] Perhaps she is grateful. The whisper could also mean that someone nearby is asleep.',
 [['wording',/you remembered/i],['delivery',/whisper|hush|quiet|draw|vowel|call|strong|ring|breath|loud|long|project/i],['qualified reading',/might|perhaps|could|may|unsure|possibly|maybe|seem|cannot/i]],10],
 close:'B. “You remembered.” [Calls out, holding the stressed vowel.] Perhaps she is delighted. She may simply need the listener to hear her across a crowd.',
 recall:latin('A transcript has a note [long pause]. Which part connects its name to writing?',['trans-','script','pause'],1,'The writing stem is script. The bracketed note adds information about delivery.'),
 journal:['transcript prosody','inference observation','polysemy'],follow:'Which punctuation mark would change an actor’s reading most?'
});
lab(35,1,'Three editions','Open all three editorial choices. Pick out the first word the speaker never said.',['Words only','Performance note','Storyteller'],j=>strip(['You came','“You came.” <i>[whispered]</i>','“You came,” she whispered, <i>afraid of waking the baby.</i>'][j]||'…')+p(['The words both takes share.','A separate observation about A.','A writer has supplied a motive and a baby. A useful fiction, if we label it.'][j]||'Compare how much an editor can add with one word.'),3,'Separate the evidence from the story.');
look(35,1,'Label the archive',p('The archive needs a short name for a word-for-word copy.'),[latin('Which item is the copy?',['transcriber','transcript','transcribe'],1,'Set aside the doer and the action.','Transcript names the result. In Greek the voice behind the record could be called φωνή.')]);
const display=pair(box('Exhibit 1 · paper',strip('Turn back')+'A typist’s two-word transcript, without punctuation.'),box('Exhibit 2 · time',art('A brief burst, silence for one second, then another burst',320,72,'<rect width="320" height="72" rx="8" fill="#173c40"/><path stroke="#f1cd8c" stroke-width="2" fill="none" d="'+line(6,13,10,70,28)+'H190'+line(10,23,190,120,28)+'"/><text fill="#fff1d0" font-size="14" x="87" y="61">1 second</text>')+'A calibrated sound trace. Its flat interval lasts one second.'));
part(36,{
 question:'Which kind of record would you trust?',hook:'A storm has ruined an expedition recording. The museum can show only two surviving records. You decide what the public learns.',
 goals:['Distinguish words for writing and voice in three languages.','Match a claim to a record and state what is missing.'],
 prior:'A plain transcript records wording. A simple sound trace can represent timing.',back:'Find the Hebrew document, Greek voice and Latin writing stem without underlined starts.',
 limit:'The records are invented for this exercise. Matching an object to a function establishes no shared linguistic origin. The diagram alone cannot identify the speaker.',
 lens:'A record deserves trust for a particular claim. Distinguish what the witness wrote, what a trace measured and what an editor inferred.',
 demo:'Ask one question about spelling and one about silence of the same evidence. Switch which record gets priority.',
 repair:['If a learner picks the most impressive device every time, ask it to spell a name.','Keep both exhibits and change the question. Ask for a reason to change the order.'],
 returnTo:'37 chooses between competing dictionary senses. 40 requires a source. 44 lets the student frame the investigation.',
 only:'The best source depends on the question you bring to it.',
 quiet:'What part of an experience would you want to record in your own words before someone else explained it?',
 rubric:'States an answerable question, uses a specific fact from each exhibit, identifies the stronger source for the question, connects script to writing and leaves a genuine uncertainty.',
 refs:[H(4385),G(5456),G(1125),history('transcript'),scott],
 opening:['The ruined cylinder',p('A typist heard the whole message before the cylinder broke. A second machine captured this time trace during the message. These are imagined museum objects.')+display,
 'If you wanted to recreate the pause, which record would you reach for first?',['The time trace','The transcript','The name of the inventor'],
 'The trace gives an interval the typist left out. To check the spelling of back, the typed line wins. Neither exhibit tells us what frightened the explorers, or even whether they were frightened.'],
 work:['Three catalog drawers',p('A visitor says every word here comes from Latin because the exhibits are filed together. Rebuild the catalog one label at a time.'),
 'Why can a Hebrew writing and an English transcript sit in one display?',['Both words must descend from scrībere.','Both can be written records.','Both always preserve pitch.'],1,['A function is different from a word history.','','Look at the word-only record. Where is its pitch?'],
 'A shared use is a reason to compare objects. To claim that the names themselves are related, we would need evidence of transmission between languages.'],
 solo:['Your two-object exhibition',display+p('Choose the question your exhibition will answer. Put the stronger record first. The second should add something the first cannot.'),
 'Write a short exhibit label. State your question, give one clue from each object, explain the writing stem in transcript and name something a visitor should leave undecided.',
 'You may investigate the wording or the timing. Explain your order to a visitor who cannot hear the original.',
 'How long was the gap? Start with the trace. It measures one second. The transcript supplies the words “Turn back” but gives no timing. Its script stem points to Latin writing. We cannot tell whether the speaker was warning someone or rehearsing a play.',
 [['paper',/turn|back|typ|paper|word|transcript/i],['timing',/trace|time|second|pause|gap|silence/i],['limit',/unknown|cannot|unsure|can.t|could|whether|tell|uncertain/i]],13],
 recall:hebrew('A catalog needs a Hebrew heading for a written document. Which entry fits?',['שָׁמַר','כָּתַב','מִכְתָּב'],2,'The opening mem belongs to the noun built on kaf, tav, bet.'),
 journal:['transcript observation','mikhtav phone scribpair','inference'],follow:'Which new object would answer the question you left open?',minutes:[3,5,7]
});
look(36,1,'File the three labels','',[
 hebrew('Which could label a document?',[wrote,letter,kept],1,'Find kaf, tav, bet and one added initial mem.','Mikh-TAHV is the noun. '+play('mikhtav','Check it')),
 greek('Which could label a voice?',[voice,write,gr('φῶς')],0,'Listen for the sound in phono-. Look for nu.','Phōnē gives us voice. Graphō points to writing.'),
 latin('Which piece of transcript points to writing?',['trans','-pt alone','script'],2,'Restore the whole stem from description.','The complete stem script connects the copy with writing.')
]);
file(36,'First object in your exhibit',[['The paper','Preserve the words in order. State which detail a typist could have omitted. Compare the word history below.',history('transcript')],['The trace','Use the calibrated interval, then add the evidence on paper. Compare Scott’s historical recording method below.',scott]]);

// 9. Similarity is an invitation to verify.
const bag=ref('American Heritage · scrip, bag','https://www.ahdictionary.com/word/search.html?q=scrip+3');
const oldbag=ref('Dictionaries of the Scots Language · scrip','https://www.dsl.ac.uk/entry/dost/scrip_n_1');
const packet=gr('πήρα'),mother=he('אֵם');
const bagSlip=box('Travel file · '+link(G(4082)),p(gr('πήραν')+' in Matthew 10:10. The heading is '+packet+', a bag for provisions. In the Greek entry, find the lexicon line about a wallet or pouch for food.')+play('pera','Heading · PAY-rah'));
part(37,{
 question:'Can a family hide its own name?',hook:'A traveler reaches for his bag. A printer reaches for a sheet of writing. An old English word has led them both here.',
 free:['Would you add the t? Give one reason or say what you would need to look up.','You can change your mind. Explain what made you suspicious.',/scrip|travel|letter|pack|journey|look|word|spell|writ|book|bag|paper|correct|mistake|hist|context|text|dict|check|read|print|add|mean|list|bible/i],
 goals:['Check a proposed relationship against a particular sense.','Recognize Greek pi and Hebrew aleph in new words.'],
 prior:'A headword can look different in a sentence. Start Greek on the left, Hebrew on the right.',back:'Recall script and transcription, then compare the shapes of mem.',
 limit:'The historical bag sense is distinct from the paper entry. Accounts differ about the bag’s remote origin. Greek supplies evidence of meaning in translation.',
 lens:'A spelling can have several histories. Identify the sense before following a family. A translation can check a meaning without supplying the English word’s origin.',
 demo:'Compare scrip with script, then trace Matthew’s πήραν back to πήρα. Compare the final sign in אֵם with the opening of מים.',
 repair:['If every scrip becomes a script, cover the spelling and read the travel list.','Try a certificate redeemable for goods. Ask which reference fits that sense.'],
 returnTo:'39 repeats the trap with identical job titles. 42 asks how much a single letter can change a Hebrew root.',
 only:'An apparent misprint can preserve a use of English that has almost slipped out of everyday life.',
 quiet:'When has an unfamiliar word made you linger over a verse or a story you thought you knew?',
 rubric:'Identifies the travel bag, cites a journey clue or the verse form plus its entry and explains why a different scrip or script would mislead.',
 refs:[bag,oldbag,history('scrip'),history('script'),G(4082),txt('Matthew 10:10','matthew/10-10'),units[2].passage,H(517)],
 opening:['A printer loses a t',strip('<b>keep · kept</b><br><b>scribe · script</b><br><b>scrip · script</b>')+p('Kept belongs under keep even with a vowel change. Check keeper and keeping, then test the last pair. A printer finds “scrip for your journey” in an old English Bible. Someone has penciled in a t.'),
 null,null,
 'The King James text really does say scrip. In this line it means a travel bag. A surprising spelling deserves a lookup. Now see why even a dictionary search might send you to the wrong family.',
 pair(box(link(bag),p('An older use for a small bag. A historical spelling is <i>scrippe</i>.')),box(link(history('scrip')),p('A paper slip or certificate. This sense probably does have a link to script.')))+alongside(9,'Read the surrounding list of travel supplies. Decide what a traveler would pack in a bag. Then check the Greek on the next page.')],
 work:['A letter at each end',bagSlip+p('Greek <b>pi</b> '+gr('π')+' gives p here. Read π, η, ρ, α from the left.</p><p>The ending nu in the passage belongs to this grammatical form. Take the dictionary heading as a whole. Removing every final nu would fail in other words.')+
 p('In Hebrew '+mother+' means mother. '+play('em','aym'))+rows(['Start on the right · '+he('א'),'Aleph can mark a small catch in the throat. Here you may hear just the vowel ay from the two dots below.'],['Finish on the left · '+he('ם'),'Closed final mem. Can you hear the hum?']),
 'What can the Greek entry tell you about the English word in this line?',['Which sense the translators used','That English borrowed scrip from Greek','That all scrip means bag'],0,['','A translation can use a word from a different family. Look at the English histories.','Consider the separate paper entry.'],
 'The verse and its Greek wording support bag. A history of the English term needs separate evidence. Letter names, translations and family histories answer different questions.'],
 solo:['A proofreader’s decision','<div class="echo" data-past="a37p" data-caption="Your first reading"></div>'+strip('Printer’s proposed revision · “script for your journey”')+p('Read '+link(units[2].passage)+' or use the list here. The instructions mention a scrip, coats and shoes. '+link(oldbag)+' records the old bag use.'),
 'Accept or decline the added t. Cite a source or an entry number, use one travel clue and explain what a reader might picture if you made the change.',
 'You can cite Matthew 10:10, the Greek heading, or one of the dictionaries by name.',
 'I would keep scrip. Matthew lists coats and shoes, and Greek entry 4082 gives a travel bag. Script could send a reader looking for a written page.',
 [['bag sense',/bag|pouch|wallet|pack|satchel/i],['source',/matt|greek|4082|dict|heritage|scot|p[eē]ra|πήρ/i],['contrast',/script|writing|written|paper|page|letter t/i]],12],
 recall:greek('A travel line contains πήραν. Which heading gives its bag sense?',['φωνή','πήρα','γράφω'],1,'Track pi, eta, rho and alpha from the left. The passage has a final nu.'),
 journal:['script etymology','pi pera aleph em mem','headword translation'],follow:'When would a reader be right to follow the paper entry?',minutes:[3,7,5]
});
look(37,1,'Recover a familiar shape',p('Remember the sound m. In both languages it can sit inside words that mean entirely different things.'),[
 hebrew('Which letter in the mother word also ends '+he('מַיִם')+'?', [he('א'),he('ם'),he('י')],1,'The leftmost letter ends each word.','Closed mem ends both. In water the first mem is open. This match alone establishes no relationship.'),
 greek('A tray mixes two alphabets. Which pair can both begin a word with m?',[gr('π')+' and '+he('מ'),gr('μ')+' and '+he('מ'),gr('π')+' and '+gr('μ')],1,'Which Greek letter did you trace at the bridge? Compare mu with pi.','Greek mu and Hebrew mem can both give m. The rest of the word is a separate question.'),
 greek('Now change direction. Which letter begins the bag word?',[gr('μ'),gr('η'),gr('π')],2,'Start on the left. Compare the two legs of pi with the tail of lowercase mu.','Pi gives p. Mu gives m. A sound is a clue to reading, never a complete definition.')
]);
const ports=pair(box('Latin · portāre',p('to carry · por-TAH-reh')+play('portare','Hear the verb')),box('Latin · portus',p('harbor · POR-toos')+play('portus','Hear the noun')));
function harbor(j){
 const x=[58,181,303][j]??58;
 return art('A case moves from the quay to a ship to the opposite quay. The harbor stays in place.',380,147,`<rect width="380" height="147" rx="12" fill="#e4efea"/><path d="M0 90H380V144H0Z" fill="#2b707a"/><path d="M0 74H113V94H0M270 74H380V94H270" fill="#98552f"/><path d="M129 74H251L229 104H151Z" fill="#153944"/><path d="M155 70V22L180 53H155" stroke="#203e40" fill="#f6d38e" stroke-width="3"/><g fill="none" stroke="#9ad4cf" stroke-width="2">${[0,12,24].map(y=>`<path d="M0 ${109+y}q12 6 24 0${'t24 0'.repeat(14)}"/>`).join('')}</g>
 <g transform="translate(${x} 42)"><rect width="32" height="32" fill="#ebad4e" stroke="#754421" stroke-width="2"/><path d="M1 1L31 31M1 31L31 1" stroke="#754421" stroke-width="2"/></g><g font-size="14" fill="#14363d"><text x="14" y="23">west quay</text><text x="292" y="23">east quay</text></g>`);
}
part(38,{
 question:'Did a ship carry its port?',hook:'The same four letters seem to be riding on the ship and waiting for it on shore.',
 goals:['Distinguish portāre from portus by evidence.','Build a possible English word, then check the historical record.'],
 prior:'A verb may name an action. A place can have a noun for a name.',back:'Recover trans- from transmit. Reuse the source test for scrip.',
 limit:'Portus and portāre may have deeper kinship. Today’s test concerns the particular Latin word behind an English sense.',
 lens:'Portāre supplies a carrying clue in portable and transport. A harbor called a port follows Latin portus. Similar spelling alone cannot decide the route.',
 demo:'Move the case from quay to ship. Keep the harbor fixed. Match an action and a place to two entries.',
 repair:['If a student uses portus for portable, ask what is moving.','Move the action inland. Can a portable lamp work miles from water? Verify the entry.'],
 returnTo:'39 adds a gate to the harbor. 40 asks students to judge a whole collection with a stated membership rule.',
 only:'Knowing the exact question a dictionary can answer makes an apparent contradiction useful.',
 quiet:'Think of something another person carried for you. Would the kind of carrying change the word you would use?',
 rubric:'Offers a plausible English formation, names transport and portāre after checking, explains trans- and distinguishes a moving object from a place.',
 refs:['port','portable','transport'].map(history),
 opening:['The impossible shipping label',strip('At the port, a sailor unloaded a portable stove.')+p('You can take the stove inland. Can you take the port with you? Try imagining that <i>portable</i> means “able to be a harbor.”'),
 'Which idea would explain a portable stove on a mountain?',['It can be carried.','It once crossed an ocean.','It has room for ships.'],
 'Portable belongs to the Latin verb for carrying. The harbor goes back to a noun. Listen to the different endings before you rely on the four shared letters.',
 ports+p('A shortened record from '+link(history('portable'))+' runs from portable through French and Latin <i>portabilis</i> to <i>portare</i>. '+link(history('port'))+' traces the harbor sense to <i>portus</i>. A dictionary may omit long-vowel marks.')],
 work:['Unload without moving the harbor',p('The dock is called a quay, pronounced “key.” Watch the case. The scene helps you imagine a sense. Use the entry for its history.'),
 'A guidebook links port and portable to one identical Latin word. What is the precise correction?',['They cannot share any older history.','Both come from portus.','These senses lead to different Latin words.'],2,['Our two records stop well before the beginnings of language.','Follow portable through portabilis.',''],
 'Portus and portāre can be compared further back in time. The nearer Latin words still differ. A good conclusion names the level you checked.'],
 solo:['Carry something across',p('An English word should mean “carry across.” Try building it with the prefix in <b>transmit</b> and the carrying base in <b>portable</b>. Say or jot your prediction before opening the check.')+
 hint('Open the record after predicting',link(history('transport'))+' traces the verb through Latin transportare, from trans- and portare.'),
 'Record your proposed word, then the checked spelling. Explain both pieces to someone who thinks it must involve a harbor.',
 'Your first attempt may differ. Give a land example and name the Latin clue that supports it.',
 'I predicted transport. Transport checks out. Trans- gives across and portāre means carry. A truck can transport grain over land without reaching a port.',
 [['formed word',/trans.?port/i],['carrying',/port[aā]re|carri|carry|convey/i],['prefix or route',/across|over|trans-|road|land|harbo/i]]],
 recall:latin('Which English word is supported by portabilis and portāre?',['port in a storm','portable','portrait'],1,'Portable follows the carrying verb. A port in a storm is a harbor here.'),
 journal:['portare portus','portable stem','trans transport'],follow:'Which part of your history would still be true if the stove never left the house?'
});
lab(38,1,'Harbor crossing','Inspect the crate at each station. Which object can take the adjective portable?',['West quay','On board','East quay'],j=>harbor(j)+p(['The port provides shelter.','The crew has carried the case aboard.','The case has crossed the harbor. Its ability to be carried did not depend on water.'][j]||'The case begins on land.'),3,'Now choose the record for each clue.');
look(38,1,'One shared spelling',p('“The portable radio stayed in port.”'),[latin('Which word history belongs to the place?',['portāre','portus'],1,'Look for the noun that names a harbor.','The place belongs with portus.'),latin('Which one explains the adjective?',['portāre','portus'],0,'Can you carry the radio?','Portable describes what can be carried.')]);
const porterRef=history('porter');
const porterA=box('Entry A · carrier',p('Old French porteor. The Latin trail includes portator, a carrier, and portare, to carry.')+play('portare','por-TAH-reh'));
const porterB=box('Entry B · gatekeeper',p('Old French portier. Later Latin portarius leads to porta, a gate.')+play('porta','POR-tah'));
part(39,{
 question:'Can the wrong porter arrive?',hook:'A hotel sends a porter. Your trunk stays in the rain. The porter may have done exactly the job requested.',
 goals:['Use two histories for an identical spelling.','Repair a request by changing a single clue.'],
 prior:'Know the carrying branch and the harbor noun.',back:'Recover a doer from an action and compare scrip’s separate senses.',
 limit:'A person may do both jobs. Separate word histories do not prove there were two workers.',
 lens:'Homonyms can have the same spelling and sound but distinct histories. Polysemy describes related senses of a word. Dictionaries can differ in how they divide senses.',
 demo:'Hold porter fixed while swapping the object of the request from luggage to control of entry.',
 repair:['If -er alone settles it, ask what action the worker performs.','Offer the bare line again and allow “undetermined” until a distinguishing clause appears.'],
 returnTo:'40 asks which worker belongs on the carrying branch. 42 separates Hebrew forms. 44 leaves intention open.',
 only:'A single verb can spare another person an unnecessary trip.',
 quiet:'When could you make an instruction kinder by making it more exact?',
 rubric:'Retains porter in each request. Makes one job about carrying, the other about guarding entry. Connects each to the correct earlier word.',
 refs:[porterRef,history('port'),H(8104)],
 opening:['A knock in the rain',strip('“Please send the porter at once.”')+p('The inn employs one worker who handles luggage and one who controls the gate. The note has no more words.'),
 'Which worker can you identify with confidence?',['The one at the gate','The one carrying trunks','Either reading still fits'],
 'English porter can name either worker. The two job titles have distinct histories. Compare the entries for each job under the same spelling at Etymonline.',
 pair(porterA,porterB)+p(link(porterRef)+'　We can call these job titles <b>homonyms</b>. Compare <b>polysemy</b> in transcription, where the activity and its result are connected senses. Here, there are two paths through French to distinguish.')],
 work:['Change the job, keep the person',p('Imagine Jo working two shifts in one day. File the word porter according to the job in each line.'),
 'The guest writes “Send the porter who works at the gate.” What is still unclear?',['A place alone may fit both jobs.','Gate must mean a harbor.','Both jobs come directly from portāre.'],0,['','Compare Latin porta and portus.','One of the entries leads to the noun for gate.'],
 'A luggage carrier might also work at the gate. A verb like check admission or carry luggage does more to settle the sense than the location.'],
 solo:['Rewrite the wet note',strip('“Send the porter.”')+p('Write for two visitors. One needs help getting a heavy case upstairs. The other wants the entrance guarded until morning.'),
 'Write two unmistakable requests using porter. Attach the Latin clue to each. Would you have to hire two people?',
 'Use one action in each request. Explain whether a single worker could have both responsibilities.',
 'Send the porter to lift the trunk, from portāre. Send the porter to guard the entrance, from porta. One person could work both shifts.',
 [['carrier',/lift|carri|carry|bag|trunk|case|luggage/i],['gate',/guard|entry|admission|door|gate|entrance/i],['older words',/porta|portā|portier|porteor/i]],12],
 recall:latin('“The porter admits visitors.” Which Latin word is the closest job clue?',['porta','portus','portāre'],0,'Admission points to the gate. Portus is a harbor.'),
 journal:['porta homonym','portare shamar','polysemy agent'],follow:'What could you add to a third request to keep both meanings possible?'
});
look(39,1,'Which label fits this shift?',p('Jo, morning porter, carried a case. Jo, evening porter, checked who could enter.'),[
 latin('Follow the morning action. Which entry?',['B · portarius','A · portator'],1,'Follow the case, even if Jo walks through a gate.','A leads to portāre.'),
 latin('Follow the evening responsibility. Which Latin clue?',['portus','portāre','porta'],2,'We are controlling an entrance.','Porta supplies the gate.'),
 hebrew('Which Hebrew verb could describe guarding this gate?',[kept,wrote],0,'Look for shin, mem, resh.','Shamar can express guarding. This is a translation comparison, independent of the Latin history. '+play('shamar','Check shamar'))
]);
part(40,{
 question:'Which branch would you remove?',hook:'A student has found four words at a dock and hung them on one family tree. Your task is to rescue the tree without cutting off too much.',
 free:['Which branch would you challenge first? Name a clue that could prove you wrong.','A false start is welcome. You will test it with the records.',/port|harbo|dock|latin|verb|sack|ship|carry|carri|histor|entry|root|ancestor|word|clue|look|source/i,5],
 goals:['State a membership rule.','Test a rival explanation and verify a replacement relative.'],
 prior:'Read a shortened history. Compare portus, porta and portāre.',back:'Recall the two porters and why shared spelling did not decide.',
 limit:'Judge only descent through the stated Latin verb. Leave possible relationships further back open.',
 lens:'An etymological family claim specifies an ancestor and a sense. A counterexample can narrow a claim while leaving other relationships possible.',
 demo:'Try filing gatekeeper porter under portāre, then follow portarius to porta. Require the same kind of evidence for a new branch.',
 repair:['If a student removes an object just because it floats, require the named ancestor for each item.','Try import with a digital file. Ask whether an ocean is necessary.'],
 returnTo:'43 requires a Greek family choice from a longer word. 44 asks the student to choose a question as well as a source.',
 only:'A wrong guess can sharpen the question you take back to a source.',
 quiet:'Which discovery required you to give up a good idea? What made the evidence worth following?',
 rubric:'Rejects the harbor sense under this rule, traces portus, supplies a verified relative with a portāre path and qualifies the rejection. Accept an independently verified alternative.',
 refs:['port','portable','porter','transport','import','export','predict'].map(history),
 opening:['The tree at the wharf',strip('<b>Root label · through Latin portāre</b><br>portable　·　transport<br>porter who lifts sacks　·　port where ships dock')+p('A ship carries things. A port receives ships. A porter lifts things at the port. That sounds like a beautiful connection.'),
 null,null,
 'A scene tells us how things work together. A family tree makes a historical claim. Test that claim against the exact rule on the label, even if the scene makes perfect sense.'],
 work:['Try to disprove your idea',p('Start with the best case for the word you suspect. A harbor serves the carrying trade. Does its name go through the verb for carrying? Check the branches.'),
 'Which caption would survive a deeper history linking portus and portāre?',['The harbor could never be related at any distance.','All words at a harbor come from one verb.','The harbor fails our stated portāre test.'],2,['The tree only tests the named verb.','An association is different from a recorded path.',''],
 'We can reject a particular route without claiming to know every earlier connection. Give the next researcher enough detail to challenge the route you did accept.'],
 solo:['Repair the family tree','<div class="echo" data-past="a40p" data-caption="Your first challenge · how did it hold up?"></div>'+strip('portable · transport · porter who lifts sacks · port where ships dock')+p('Choose a fresh word below. Form your prediction before opening its entry. If you know another word you can verify, use it instead.'),
 'Write a new tree label. Name the branch you removed and why, add one checked relative and cite the record. What larger claim have you left open?',
 'Include a precise Latin spelling and the name of your reference. Explain why the new word fits even in a different setting.',
 'My rule is through portāre. I removed harbor port because it goes through portus. Etymonline traces export through exportare, carry out. Earlier kinship is still possible.',
 [['rejection',/portus|harbo|dock/i],['new entry',/import|export|portage|portfol|support|report|etym|dictionary/i],['rule',/port[aā]re|carry|carri|ancestr/i]],13],
 recall:latin('Which pair has the strongest evidence for the same carrying verb?',['harbor port and porta','portable and export','portus and gatekeeper porter'],1,'Portable and export both lead through portāre.'),
 journal:['etymology stem','portare portus porta','import export'],follow:'What evidence could convince you to restore your rejected branch?',minutes:[3,5,7],
 days:['Latin · testing a rival','Ask for a carrier and a gatekeeper in Latin.','Offer two porter sentences with no location. Ask for the decisive action.','Have a learner defend an English import with no ship in the story.','Ask for two plausible histories of a new word. Which evidence would distinguish them?']
});
lab(40,1,'Inspect the four branches','Open the records. Read from English back toward the named Latin word.',['portable','transport','porter · carrier','port · harbor'],j=>{
 const entry=[['portable','Latin portabilis, able to be carried, from portare.'],['transport','Latin transportare combines trans- and portare.'],['porter','The carrying sense goes through Latin portator to portare. The gatekeeper entry goes to porta.'],['port','The harbor sense leads to Latin portus, a harbor.']][j];
 return entry?box(link(history(entry[0])),p(entry[1])):note('Inspect the branch most likely to fool you first.');
},4,'Which route did the label promise?');
look(40,1,'A rival tree',p('Someone wants to add the porter who admits guests.'),[latin('Which route checks the claim?',['porter · portarius · porta','porter · portator · portāre'],0,'Find the gatekeeper entry.','The job directs us to porta. That worker could still carry a guest’s bag.'),
 latin('Here is a counterexample. The history of predict leads to Latin praedicere, from prae-, before, and dicere, to say. What rules it out?',['It has a prefix.','Its history points to saying rather than carrying.'],1,'Transport has a prefix too. Compare the verbs.','Look up '+link(history('predict'))+'. To foretell something is to say it beforehand.')]);
file(40,'Choose a replacement',[['import','Latin importare, to bring in. Its beginning im- here comes from in- before p. Its carrying part comes from portare. Try importing a photo into a document.',history('import')],['export','Latin exportare combines ex-, out, with portare, to carry. Try exporting a drawing from an app.',history('export')]]);

// 10. From signal to testimony.
const ring='<div class="axBell"><button type="button" data-taps="2" data-bell="yes" class="playknock">▶ Ring twice</button><span class="dots" role="img" aria-label="Two bell strikes"><span><i>●</i><i>●</i></span></span></div>';
const clock=(j)=>art('Timeline. Two strikes at 9, a turn a second later, then a choice of routes.',380,110,`<rect width="380" height="110" rx="12" fill="#153d40"/><path stroke="#8ec7bf" d="M43 54H337" stroke-width="2"/>
 ${['two strikes','Mara turns','stays seated'].map((s,i)=>`<circle cx="${57+i*135}" cy="54" r="${i===j?11:6}" fill="${i===j?'#f7c076':'#88b8b0'}"/><g font-size="14" fill="#fbf5df" text-anchor="middle"><text x="${57+i*135}" y="29">09:00:0${[0,1,5][i]}</text><text x="${57+i*135}" y="89">${s}</text></g>`).join('')}`);
part(41,{
 question:'Did the child hear the bell?',hook:'Mara has been accused of ignoring a signal. You are responsible for the sentence that goes into the record.',
 free:['Which part of the report goes beyond what the monitor observed? Try replacing it with a fairer phrase.','Keep one detail someone else could have observed.',/mar[a]|ignor|bell|hear|heard|know|s[aie]t|step|monitor|seated|sound|signal|stay|turn|chose|decid|refus|strike/i],
 goals:['Separate a signal from its perception and a response.','Test the difference between hear, listen and obey.'],
 prior:'An observation can support several explanations.',back:'Return to the first investigation’s agreed signal. Recover Latin audīre from audience.',
 limit:'The demonstration uses generated chimes and fictional times. Visible movement cannot certify a private experience.',
 lens:'A sound can be present. Hearing is perceiving it. Listening often directs attention. Obeying involves acting on a direction. Ordinary speech sometimes folds them together.',
 demo:'Add first a signal, then a turn, then stillness. Change the ending of “She heard the coach” without contradiction.',
 repair:['If lack of movement proves defiance, imagine an unfamiliar signal.','Ask for a second ending that keeps “heard” true. Decide what the new clause contributes.'],
 returnTo:'42 compares hearing and heeding in Hebrew. 43 tests understanding in Greek. 44 asks for a fair account under uncertainty.',
 only:'An exact verb can protect someone from an unfair accusation.',
 quiet:'When someone seems to have ignored you, what might you want to ask before deciding why?',
 rubric:'Both continuations preserve hearing. One shows action on the direction, the other gives a plausible alternative. Names the evidence needed before alleging a deliberate refusal.',
 refs:[history('audible'),G(191),H(8085),ref('Matthew 7:24–26','https://www.churchofjesuschrist.org/study/scriptures/nt/matt/7?lang=eng&id=p24-p26#p24')],
 opening:['Two strikes at nine',ring+p('Two strikes mean “come inside” at this school. A monitor hears both. Looking through the window, he sees a new student, Mara, still sitting on the step.')+strip('His report reads “Mara ignored the bell.”'),
 null,null,
 'Ignored suggests that Mara knew there was a call and disregarded it. The monitor observed a sound and a seated child. A claim about her intention needs another source.',
 rows(['<b>Hear</b>','Perceive a sound.'],['<b>Listen</b>','Often adds attention.'],['<b>Obey</b>','Do what was directed.'])+p('“Hear me out” asks for attention. Now try “I heard the whistle but had never learned the signal.” The sentence holds together.')],
 work:['Five seconds in slow motion',p('Open the three moments in the monitor’s log. Which one changes your estimate of what Mara heard?'),
 'What does the turn of her head add?',['Evidence consistent with noticing a sound','Proof that she knew the signal','Proof that she wanted to stay outside'],0,['','A turn shows no knowledge of a code.','A direction of movement cannot settle her intention.'],
 'The turn followed the sound, which makes hearing plausible. She might also have seen the door open. Sequence is a clue. It cannot establish the cause on its own.',
 hint('Return to an earlier reading',link(ref('Matthew 7:24–26','https://www.churchofjesuschrist.org/study/scriptures/nt/matt/7?lang=eng&id=p24-p26#p24'))+' In verses 24 and 26, find what both people do with the sayings of Jesus. Read just past “sayings of mine.” Which few words change the outcome?')],
 solo:['Two endings, one honest beginning',strip('“She heard the coach call, ‘Stop at the line,’ and …”'),
 'Finish the sentence twice. In one version she follows the instruction. In the other she keeps running for an innocent reason. What evidence would you need to claim deliberate refusal?',
 'Keep heard true in both endings. You can write only the two endings and your last explanation.',
 'She stopped at the line. Or she ran on because she thought he meant a teammate. I would ask who she thought he meant before saying she refused.',
 [['response',/stop|halt|slow|line/i],['counterexample',/run|ran|continu|kept|past|thought/i],['evidence',/ask|know|meant|why|evidence|underst|refus/i]],12],
 recall:latin('A visitor sat in the audience. What does that Latin family suggest by itself?',['The visitor agreed.','A connection with hearing.','The visitor obeyed.'],1,'Audīre means to hear. A person’s presence or title gives no verdict about agreement.'),
 journal:['audire audience','inference observation','context'],follow:'What one new sentence would change your verdict the most?'
});
lab(41,1,'The monitor’s log','Open each time. Separate what the monitor wrote down from what he might think it means.',['At the bell','One second later','Five seconds later'],j=>clock(j)+p(['The monitor hears both strikes. His hearing is established.','Mara turns toward the door. Which other senses could have supplied a clue?','Mara stays seated. The monitor cannot see whether she knows the code.'][j]||'The marks on the timeline are observations.'),3,'Choose a verb that fits what the monitor could know.');
look(41,1,'Recover the Latin verb',play('audire','Check your memory · audīre'),[latin('Which label belongs to the hearing family?',['inscription','audience','portable'],1,'Find aud- before deciding what anyone did.','Audience names a group of listeners. It cannot tell you whether each one understood.')]);
const garden=txt('Genesis 3:10','genesis/3-10'),moses=txt('Exodus 18:24','exodus/18-24');
const twins=pair(box('A · '+heard,play('shama','shah-MAH')),box('B · '+kept,play('shamar','shah-MAR')));
part(42,{
 question:'How can one letter change the family?',hook:'A watchman hears a gate slam. He guards it too. The two Hebrew words look almost like twins.',
 goals:['Distinguish ayin from resh in a Hebrew root.','Use the rest of a line to test hear, listen and heed.'],
 prior:'Read from right to left. Recognize shin and mem. A dictionary form can stand for a family.',back:'Retrieve shamar. Compare changes in sound and changes in the root itself.',
 limit:'The classroom guide softens final ayin. Many traditions give it a distinct throat sound. English glosses depend on context. The verse forms differ from the headwords.',
 lens:'Shin, mem, ayin belongs to hearing. Shin, mem, resh belongs to keeping or guarding. One changed root consonant can distinguish families. A context may support heeding.',
 demo:'Hold the first two consonants still. Exchange the last one, then locate those three consonants within a longer form.',
 repair:['If a reader drops ayin, point to the last visible letter even when the recording ends in a vowel.','Shuffle the two words without color. Ask which line supports a report of action.'],
 returnTo:'43 contrasts hearing and keeping in Greek. 44 selects the right Hebrew family from memory.',
 only:'A quiet letter still matters. Care for a small distinction can change what you say about another person.',
 quiet:'Is there counsel you first heard on one day and understood much later? You may simply sit with that memory.',
 rubric:'Points to the hearing family by name or letters. Uses what Moses did as separate evidence and avoids treating every occurrence as obedience.',
 refs:[H(8085),H(8104),garden,moses],
 opening:['The watchman’s two words',twins+p('Place your finger on the right of each Hebrew line. Travel left one sign at a time. Listen again. Look closely at the place where you stop.'),
 'Where do the consonants first differ in reading order?',['At the first sign','At the second sign','At the third sign'],
 'Both begin shin, mem. The last letter, on the left, is ayin in A and resh in B. The root itself changes. A can mean he heard. B can mean he guarded.',
 rows([he('ע')+' · <b>ayin</b>','Some readers make a distinct sound deep in the throat. Our guide may sound like just ah here. Keep the letter in view without forcing the sound.'],[he('ר')+' · <b>resh</b>','Listen for r.'])],
 work:['A sound in a garden',p('The short dictionary forms are like labels on drawers. The words in actual sentences can be longer. Find the hearing family in these two records.'),
 'A reader translates every hearing word as “obeyed.” Which detail makes that risky?',['Both forms have shin.','A sound in the garden can be perceived without being an order.','Moses has a father-in-law.'],1,['A common first letter does not decide a sense.','','Identify what each person heard.'],
 'In Genesis the speaker reports hearing a voice. In Exodus the surrounding action supports the stronger idea of heeding advice. A dictionary offers possibilities. The line helps select one.'],
 solo:['What convinced you?',pair(box(link(garden),'The speaker heard a voice in the garden and hid.'),box(link(moses),'Moses listened to his father-in-law and carried out his advice.'))+p('These are short summaries. Both use forms from the hearing family.'),
 'A student says “I know Moses obeyed because the root always means obey.” Keep what is sound in that claim and correct the reason. Use both lines.',
 'Name the root by its letters or sound guide. What evidence is present in one account and missing in the other?',
 'Shama can describe hearing a voice in the garden. Moses did follow the advice, but it is the report of what he did that confirms his response.',
 [['hearing family',/sham|hear|ayin|שמע|listen/i],['contrast',/garden|voice|genesis|hid/i],['response',/advice|action|did|follow|carried|obey/i]],11],
 recall:hebrew('Which sequence ends with the consonant in the hearing root?',['שמע','שמר','כתב'],0,'Ayin sits on the left at the end of שמע. The guard word ends with resh.'),
 journal:['ayin resh shama shamar','root context','gloss'],follow:'What meaning would you defend if the last half of the Moses account were lost?',minutes:[4,6,5],
 days:['Hebrew · one changed consonant','Distinguish ayin and resh in the two roots.','Remove the vowels and shuffle the pair. Ask what changed.','Find the root in שמעתי. Name the additional signs.','Give the learner an entry with multiple senses and two short contexts. Ask for one defended choice per line.']
});
lab(42,1,'The last consonant','Inspect both families. Follow the first two letters, then read the last one at the left.',['Hear the gate','Guard the gate'],j=>strip(he('שׁמ'+mark(['ע','ר'][j]||'□')))+p(['Shin · mem · ayin. '+play('shama','shah-MAH')+' Hearing is possible even without a response.','Shin · mem · resh. '+play('shamar','shah-MAR')+' A guard might rely on sight.'][j]||'Which sound do you expect at the end?'),2,'Now find the signs inside a longer form.');
look(42,1,'Two lines without vowel marks',p(link(garden)+' · '+he('שמעתי')+' · “I heard”<br>'+link(moses)+' · '+he('וישמע')+' · “and he listened”')+hint('How to find the letters','In the first line start at the right. In the second pass over vav and yod, the two narrow signs on the right. You are matching the consonants. Reading the whole word comes later.'),[
 hebrew('Which three root letters occur in both forms?',[he('שמר'),he('שמע'),he('כתב')],1,'Find the forked ayin. Do you see the rounded corner of resh?','Shin, mem, ayin survive both changes. The added letters help the forms do different jobs in their sentences.'),
 hebrew('A traveler heard thunder. Which last consonant would you expect in the root?',[he('ע'),he('ר')],0,'A rounded corner ends the guard word. Find the other shape.','Ayin completes the hearing root even in an unfamiliar setting.')
]);

const luke=txt('Luke 11:28','luke/11-28'),hearers=gr('ἀκούοντες'),keepers=gr('φυλάσσοντες');
const lukeStrip=strip(hearers+' … '+gr('καὶ')+' '+keepers)+p('Greek · hearing … and keeping. The omitted words name what is heard. '+link(luke));
part(43,{
 question:'Could I hear without understanding?',hook:'For a moment you can be the listener in your own experiment. Let an unfamiliar sound reach you before you see its spelling.',
 goals:['Follow a longer Greek form to its dictionary heading.','Distinguish hearing, understanding and keeping in a line of text.'],
 prior:'Greek runs left to right. A heading may look different from the form in a sentence.',back:'Retrieve the two Hebrew families and Greek γράφω. Recover final sigma.',
 limit:'Greek and Hebrew are being compared by use. Luke’s wording supplies no proof of a borrowing. These are approximate teaching pronunciations.',
 lens:'Akouō can mean hear or listen. The pair ου supplies one vowel sound here. A shared ending links two actions grammatically while different stems supply different meanings.',
 demo:'Align ἀκούω with ἀκούοντες. Exchange the stem for φυλάσσ- and retain -οντες. Recover the two actions from the line.',
 repair:['If a learner treats -ontes as hearing, point out that both verbs have it.','Offer graphō beside akouō. Ask for a choice based on the beginning rather than the final omega.'],
 returnTo:'44 asks which family names a perception and which evidence supports understanding. The later recall returns to an unseen form.',
 only:'Even without fluency you can test a translation by locating two small, consequential words.',
 quiet:'Why might the Savior have spoken of both hearing and keeping? What would you like to keep from something you heard today?',
 rubric:'Identifies the two distinct actions and uses the shared ending or the connective to explain their relationship. Does not claim one entails the other. No personal belief is scored.',
 refs:[G(191),G(5442),luke,units[3].passage,txt('Matthew 13:13','matthew/13-13')],
 opening:['Listen once before you look',play('akouontes','Hear the mystery word')+hint('Read the sound instead','ah-KOO-on-tess. Tap once for each syllable. Which one carries the beat?')+p('Try repeating the sound, or tap its rhythm. Could you give a definition yet? If you already know this word, imagine a first-time listener.'),
 'Which ability would a faithful echo demonstrate?',['Reproducing sounds','Knowing the meaning','Doing what a speaker asked'],
 'An echo can reproduce sounds without understanding anything. You heard a form meaning “hearing.” Its dictionary heading is ἀκούω, I hear or listen.',
 p(hear+'　'+play('akouo','ah-KOO-oh')+'　Read from the left.')+
 rows([gr('ἀ')+' · ah','Alpha. The little curve is a smooth breathing mark. Add no h.'],[gr('κ')+' · k','Kappa gives the k sound.'],[gr('ού')+' · OO','Omicron and upsilon together give <b>oo</b>. The accent over the second letter marks the stressed syllable.'],[gr('ω')+' · oh','Omega closes the word.'])+
 p('Compare '+gr('υ')+' alone in '+gr('φυλάσσω')+'. Our reading uses rounded ü. Try saying ee with rounded lips.')],
 work:['Two words with the same tail',lukeStrip+p('In Luke 11:28 the two forms describe the same group of people. '+gr('καὶ')+' (kai, like the first part of kite) joins the actions. Move the window below to see what stays and what changes.'),
 'Why would matching only the final letters give the wrong dictionary entry?',['The letters are read from the right.','Both actions share that ending.','An ending always means hearing.'],1,['Read Greek from the left.','','Compare the second action. Does it involve the same verb?'],
 'The shared -οντες is a participle ending here. A participle lets a verb describe people by what they are doing. The differing stems carry hearing and keeping. “Those who hear … and keep” expresses both.',
 alongside(10,'Follow the two Greek actions into the English verse. Try covering “and keep it.” Consider what the shorter line would leave out. A comparison later in Matthew 13:13 also distinguishes hearing and understanding.')],
 solo:['Restore a missing action',lukeStrip+p('An editor shortens the line to “those who hear.” A second editor says the ending already includes keeping. The keeping verb is listed under '+gr('φυλάσσω')+' (fü-LAHS-soh), guard or keep.'),
 'Write the editor a correction. Use the two word beginnings or the joining word to show what to restore. Explain why hearing alone leaves something open.',
 'Use English guides if you like. Explain the language of the line. Your private response to it is yours.',
 'Restore “and keep.” Akou- gives hearing. The other stem gives keeping. Both share -ontes, so the ending alone cannot tell us that a listener acted.',
 [['hearing',/hear|listen|akou|ἀκο/i],['keeping',/keep|guard|phyl|φυλ/i],['grammar',/ending|stem|begin|join|kai|οντες|ontes/i]],12],
 recall:greek('A new line gives ἀκούει. Which heading would you try first?',['γράφω','φυλάσσω','ἀκούω'],2,'The shared ἀκού- points to the family. Check the form and context before translating.'),
 journal:['akouo kappa upsilon ou','participle phylasso','shama shamar'],follow:'How would you explain two actions in one line to someone who cannot read Greek yet?',
 days:['Greek · independent lookup','Align ἀκούω with ἀκούοντες.','Ask for a reading of ου and the stressed syllable.','Show ἀκούει beside γράφει. Let the reader choose headings and explain the match.','Offer a short new Greek line with an interlinear. Ask for a claim about its words and a limit of the translation.'],minutes:[4,6,5]
});
lab(43,1,'Move the reading window','Inspect the shared ending and both beginnings. Read each highlighted strip from the left.',['The ending','The beginnings'],j=>{
 const cut=s=>gr((j===1?mark(s):s)+(j===0?mark('οντες'):'οντες'));
 return strip(cut('ἀκού')+'<br>'+cut('φυλάσσ'))+p(['The ending -ontes helps describe people doing these things. The last letter ς is lowercase sigma in final position.','ah-KOO-on-tess · hearing. fü-LAHS-son-tess · keeping. Sigma inside the word has the shape σ.'][j]||'Can you locate the boundary before the final five letters?');
},2,'Try finding a heading with a different ending.');
look(43,1,'Choose your own dictionary route',p('Find '+hearers+' in the line. Say the part that stays before opening the entry.'),[greek('Which heading would let you check its meaning?',[write,hear,gr('φυλάσσω')],1,'Look for alpha, kappa and the pair ου. Look past the shared omega of all three headings.','Check '+link(G(191))+'. The first part matches. This entry includes hearing and listening. To test understanding, ask the listener to put a message into their own words. '+play('akouontes','Return to the passage'))]);
const log=pair(box('A · recording near the bell',p('Two strikes at 09:00. The microphone was beside the bell, across the yard from Mara.')),box('B · rule card',p('Two strikes call pupils indoors. The rule card is printed in English and was posted inside.')));
part(44,{
 question:'What did the listener actually do?',hook:'Mara has returned with a witness. The school needs a fair account. This time the first question belongs to you.',
 free:['Ask your own question about Mara or the bell. What would you need to know before giving an answer?','Keep the question small enough to investigate. It will come back when you write.',/mara|bell|hear|aud|heard|clock|sound|ear|rule|know|headphone|ring|rang|ignore|why|how|what|who|when|where|whether|signal|step/i,5],
 goals:['Use audīre to distinguish audible, inaudible and heard.','Frame a question and revise a claim using independent evidence.'],
 prior:'A prefix can change meaning. Separate perception, understanding and response.',back:'Retrieve Latin audīre, Hebrew shama and Greek akouō without a preselected source.',
 limit:'A sensor measures at its own location. Fictional witnesses can report what they experienced. The comparison of three languages concerns meaning alone.',
 lens:'Audible means able to be heard. Inaudible denies that possibility under the stated conditions. Unheard can report what happened. None of these by itself establishes intent.',
 demo:'Compare a capable instrument with an actual user. Then locate the microphone and listen to a new account before revising the opening report.',
 repair:['If a learner treats possible as actual, compare readable with read.','If the conclusion outruns a source, ask for the strongest rival account. Change only the verb, then try again.'],
 returnTo:'The next meeting starts with a new witness. Days 7, 21 and 56 repeat the method in another discipline without the evidence menu.',
 only:'A careful word can give another person a fair hearing. You can take a question of your own to more than one source.',
 quiet:'Think of a word you want to keep because it would help you listen more generously. What might you do with it tomorrow?',
 rubric:'Look for a question, two relevant records, an accurate language clue, a defensible decision and an uncertainty. Either witness can support a fair account. This is an invited investigation. Give no extra credit for exploring beyond it.',
 refs:[history('audible'),history('inaudible'),history('unheard'),H(8085),G(191),units[3].passage],
 opening:['A word that changes the verdict',strip('The bell was <b>audible</b> on the step.<br>Mara <b>heard</b> the bell.')+p('These are two proposed statements. Imagine the first is true and Mara is wearing headphones. Test each sentence again.'),
 null,null,
 'Latin audīre means to hear. Audible describes what can be heard. In- means “not” here, so inaudible describes what cannot be heard under the conditions. Unheard can report that nobody heard something, even when it was possible.',
 p(play('audire','Latin · audīre')+' Compare a readable page in a closed book. Being readable gives us no proof that anyone read it.')],
 work:['Take charge of the inquiry',log+p('The original report says “Mara ignored the bell.” Form your own question about that claim now. Decide which piece of evidence you would seek before giving an answer.'),
 'Which claim can you already defend from A and B alone?',['The two strikes matched the posted rule.','Mara had read the rule card.','The sound was inaudible on the step.'],0,['','A posted card cannot tell you who read it.','Check where the microphone stood.'],
 'Two strikes match the signal on the card. You still need evidence about this listener. Take your question to a witness. You may decide a different question is more interesting.'],
 solo:['Your question, your account','<div class="echo" data-past="a44p" data-caption="Your opening question · keep it or revise it"></div>'+log+p('At 09:00 Mara turned toward the door and stayed seated. Select one witness or compare both. Decide whether to keep, qualify or replace <i>ignored</i>.')+hint('If you need a starting point','Try asking about one person, one word or one instant. Name the record that could change your mind. There is no required verdict.'),
 'Start with your own question. Write a fair report using two named clues, including a witness. Explain one language choice. End with something still worth finding out.',
 'Use a clue from Hebrew, Greek or Latin, or a precise English distinction it helped you make. A source may support more than one interpretation.',
 'With Mara’s account, I asked whether she recognized a call. The recorder caught two strikes. Mara says she thought it was a clock. I would report that she heard the rings. Ignored assumes she recognized a call. When did she learn the rule?',
 [['source',/mara|jo|witness|record|monitor|card|microphone|said|report/i],['language',/aud|hear|heard|listen|ignor|sham|akou|obey|underst|recogn|respond|meaning/i],['inquiry',/\?|ask|whether|what|why|how|when|wonder|if |question/i]],16],
 alternate:hint('Another possible account using Jo’s evidence','Did Mara know the signal? The rule card was inside. Jo showed it to Mara at lunch. I can report that Mara stayed seated. Ignored assumes she knew what to do. I still need to find out whether she saw the card before nine.'),
 close:'Two knocks at the cabins. Two strikes of a school bell. This time you chose what to ask and whose account to check. If a word catches your attention somewhere else, that trail is yours to follow.',
 recall:latin('A ship’s warning was audible on deck. Which claim needs a witness or other evidence?',['There was a possibility of hearing it.','Every sailor understood it.','Audible belongs to the hearing family.'],1,'An audible signal can still be missed or misunderstood.'),
 journal:['audire audible inaudible','akouo shama','inference context'],follow:'What evidence would make you change the verb in your own report?',minutes:[3,5,8],
 pace:'Let the learner write the question, pause and return to the witness file. The final report may need a second sitting.',
 days:['Independent inquiry · source choice','Ask which witness could change the conclusion.','Swap in a silent light signal. Have the student distinguish visible from seen.','Bring a line from literature. Ask for two rival readings and a discriminating clue.','Invite a student-selected word from science, scripture or home. Evaluate the question, source choice, warranted claim and remaining uncertainty.']
});
look(44,1,'One idea, three routes',p('A catalog groups verbs by meaning, regardless of origin. Select the hearing entry in each language. Check your sound guides afterward.'),[
 hebrew('Hebrew · Find the hearing family.',[letter,kept,heard],2,'The final consonant should be ayin.','Shama. '+play('shama','Hear it')),
 greek('Greek · Recover the dictionary heading.',[hear,write,voice],0,'Choose the verb with the pair ου.','Akouō. The noun for voice names what you might hear. '+play('akouo','Hear it')),
 latin('Latin · Which word helps you test the adjective audible?',['servāre','audīre','portāre'],1,'Match the aud- stem.','Audīre supplies hearing. What would be needed to prove understanding?'),
 latin('A microphone detected a tone too faint for Lee to hear. Repair “There was no sound.”',['Lee ignored the tone.','The tone was inaudible to Lee.','The tone was audible to Lee.'],1,'Find the prefix that denies audibility for this listener.','In- negates audible here. Lee’s experience and the measurement can both be true.')
]);
lab(44,2,'Choose your first witness','Open at least one account. These are fictional witness statements. Give the speaker credit for what they could have known.',['Mara · the listener','Jo · at the window'],(j,d)=>[0,1].filter(i=>d.seen.includes('pick'+i)).map(i=>[box('C · Mara',p('“I heard two rings. I thought the clock was striking. Yesterday was my first day.”')),box('D · Jo',p('“I saw Mara turn when I opened the door. I showed her the rule card at lunch. I don’t know whether she had seen it earlier.”'))][i]).join('')||note('Whose experience matters most to your question?'),1,'You can compare both statements or work with this evidence.',true);

// Reference pages unlock after the relevant teaching, not at prediction time.
terms.push(
 ['scribere','la','scrībere','To write.','Compare describe and inscribe.','SKREE-beh-reh','scribere'],
 ['scriptum','la','scrīptum','Written.','A form belonging to scrībere. Compare manuscript.','SKRIP-toom','scriptum'],
 ['scribpair','latin','scrib- / script-','Two stems in a Latin writing family.','Describe the design. Check its description.'],
 ['stem','terms','stem','A base on which a word form is built.','Some families have several stem shapes.'],
 ['inscription','terms','inscription','Writing marked on a surface or the act of inscribing.','Ask what the surrounding verb requires.'],
 ['transcript','terms','transcript','A written record, such as a copy of speech.','Compare transcribe, the action.'],
 ['katav','he','כָּתַב','He wrote.','Read from the right. Kaf, tav, bet.','kah-TAHV','katav'],
 ['mikhtav','he','מִכְתָּב','A writing, document or letter.','Look past the opening mem for kaf, tav, bet.','mikh-TAHV','mikhtav'],
 ['tav','letters','ת','Tav. Our classroom reading uses t here.','Find it between kaf and bet in the writing family.'],
 ['bet','letters','בּ ב','Bet. With this dot, b. Without it, v in our reading.','Listen for v at the end of katav.'],
 ['dagesh','letters','כּ','Dagesh, a dot within a letter. Its function varies.','Compare kaf with and without it in the two writing words.'],
 ['scribe','terms','scribe','A writer or copyist. The title can denote an expert in the law.','A title needs a historical setting.'],
 ['prescription','terms','prescription','A direction or the document containing it.','A person can follow or fold a prescription.'],
 ['manuscript','terms','manuscript','Historically a handwritten work. Also an author’s draft.','Latin manu scriptum, written by hand.'],
 ['subscription','terms','subscription','An arrangement for access or regular delivery, among other senses.','The older history includes writing underneath.'],
 ['frequency','science','frequency','Number of cycles per unit of time.','Compare wave peaks over equal durations.'],
 ['phonautograph','science','phonautograph','A machine for tracing sound vibrations on a surface.','Scott’s device was designed for visual study.'],
 ['grapho','el','γράφω','I write.','Compare the graph- in photograph.','GRAH-foh','grapho'],
 ['phos','el','φῶς','Light.','The form φωτός lets us see the t in phot-.','fohs','phos'],
 ['photo','greek','phot- / photo-','Light.','Change n in phono- to t and a sound clue becomes a light clue.'],
 ['seismo','greek','seismo-','Shaking or earthquake.','Compare seismograph with seismogram.'],
 ['seismogram','science','seismogram','A record of ground motion over time.','A seismograph makes a seismogram.'],
 ['prosody','terms','prosody','Features of speech including stress, timing and pitch.','Try saying the same two words as a question and a statement.'],
 ['pi','alphabet','Π π','Pi. The p sound in the Greek bag word.','Compare initial pi and mu.'],
 ['pera','el','πήρα','A travel bag or pouch.','Matthew 10:10 uses the form πήραν.','PAY-rah','pera'],
 ['aleph','letters','א','Aleph. Can mark a catch in the throat.','At the right of the mother word.'],
 ['em','he','אֵם','Mother.','Compare final mem in mayim.','aym','em'],
 ['portare','la','portāre','To carry.','Think of a portable object.','por-TAH-reh','portare'],
 ['portus','la','portus','Harbor.','The English harbor sense of port leads here.','POR-toos','portus'],
 ['porta','la','porta','A gate.','Check the doorkeeper sense of porter.','POR-tah','porta'],
 ['portable','terms','portable','Able to be carried.','The Latin path includes portabilis.'],
 ['transport','terms','transport','To carry or convey from place to place.','Compare trans- in transmit.'],
 ['homonym','terms','homonym','Here, words sharing spelling and sound with distinct histories.','Compare the two jobs called porter.'],
 ['import','terms','import','To bring in.','Latin importare includes portare.'],
 ['export','terms','export','To send or carry out.','Look for the prefix ex- in exportare.'],
 ['ayin','letters','ע','Ayin. A consonant even when faint in our guide.','Contrast the final resh in shamar.'],
 ['shama','he','שָׁמַע','He heard or listened. Context can support heeding.','Shin, mem, ayin. The final ayin is softened in this recording.','shah-MAH','shama'],
 ['akouo','el','ἀκούω','I hear or listen.','Find ἀκού- inside ἀκούοντες.','ah-KOO-oh','akouo'],
 ['kappa','alphabet','Κ κ','Kappa. A k sound.','The second letter of ἀκούω.'],
 ['upsilon','alphabet','Υ υ','Upsilon. Its sound depends on the combination and reading tradition.','In ου the two letters together give oo in our reading.'],
 ['ou','greek','ου','Omicron and upsilon, pronounced oo here.','Read the pair in ἀκούω.'],
 ['participle','terms','participle','A verb form that can describe someone by an action.','Compare hearing and keeping in Luke 11:28.'],
 ['phylasso','el','φυλάσσω','I guard or keep.','The form φυλάσσοντες is paired with hearing in Luke 11:28.','fü-LAHS-soh'],
 ['inaudible','terms','inaudible','Unable to be heard under the stated conditions.','In- negates audible. Compare unheard.']
);
links.push(
 ['w27p10','a29q','Changing stems','Compare mit and miss with scrib and script. Name the evidence for each link.'],
 ['a29q','a31q','From action to object','Test a new noun by changing the verb that follows it.'],
 ['a30q','a36q','Form and function','Ask how two words can label related objects without being relatives.'],
 ['a32q','a37q','A surprising sense','Test the current context before following an old form.'],
 ['a33q','a35q','What survives','Distinguish an observable change from a guessed motive.'],
 ['a38q','a40q','A limit on family claims','Explain why a word fails the immediate test without dismissing older kinship.'],
 ['a41q','a44q','Hearing and response','Ask whose experience the evidence actually records.'],
 ['a42q','a43q','Reading past a resemblance','Check the root and the ending separately in each language.']
);
return {progression,plans,record,checkWriting};
})();
