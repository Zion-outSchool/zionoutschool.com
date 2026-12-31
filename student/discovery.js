// Language investigations. Keep the original page, task and submission keys.
window.wordsStudy=(()=>{
'use strict';
const {models,offers,terms,guides}=window.studyII;
const {compare,steps}=window.studyText;
const L=n=>window.crossing[n-1], P=(n,i)=>L(n).pages.at(i);
const he=t=>'<bdi dir="rtl" lang="he" class="wScript">'+t+'</bdi>',gr=t=>'<bdi dir="ltr" lang="el" class="wScript">'+t+'</bdi>';
const play=(id,label)=>'<button type="button" class="listen" data-clip="'+id+'">▶ '+label+'</button>';
const ref=(url,name)=>'<a target="_blank" rel="noopener noreferrer" href="'+url+'">'+name+' ↗</a>';
const textRef=(id,label)=>ref('https://biblehub.com/text/'+id+'.htm',label);
const history=w=>ref('https://www.etymonline.com/word/'+w,w);
const path=(en,steps)=>`<div class="wwRecord"><b>${en}</b>${steps}</div>`;
const pair=(a,b)=>'<div class="wwRecords">'+a+b+'</div>';
const etym=(w,trace)=>path(history(w),trace);
const add=(n,i,html)=>{P(n,i).body+=html};
const after=(n,i,html)=>{P(n,i).after+=html};
const teach=(n,t)=>L(n).goals.push(t);
const keys={};

// Each choice is tied to a specific piece of evidence. Store only positions,
// never text, external browsing, private notes or a guess about speaking ability.
function desk(n,i,key,title,setup,steps,close='',prepend=false){
 const page=P(n,i);
 const html='<div class="trylab wBench wwDesk" data-lab="'+key+'"></div>';
 page.body=prepend?html+page.body:page.body+html;
 page.need.push([key,['done'],'Finish “'+title+'”. Use the clue beside the choices if you need a second look.']);
 keys[key]={n,i,title,steps};
 models[key]={title,route:steps.map(([, , ,a],j)=>'s'+j+'c'+a),decision:true,
   use(d,x){
     const j=d.progress||0,row=steps[j];
     if(!row||!Number.isInteger(j))return;
     const choice=row[2].findIndex((_,v)=>x==='s'+j+'c'+v);
     if(choice<0)return;
     d.first??=[];
     if(d.first[j]==null)d.first[j]=choice;
     d.miss=choice!==row[3];
     if(d.miss){
       d.retried=true;
       if(row[6])d.missedOption=choice;
       return;
     }
     delete d.missedOption;
     d.progress=j+1;
     if(d.progress===steps.length){d.seen=['done'];d.finished=new Date().toISOString()}
   },
   view(d){
     const j=Number.isInteger(d.progress)&&d.progress<=steps.length&&d.progress>0?d.progress:0;
     const done=steps.slice(0,j).map(([,q,options,a,,why])=>`<div class="wwFound"><strong>${options[a]}</strong> ${why}</div>`).join('');
     let trial='';
     if(j<steps.length){
       const [,q,options,,generalHint,,byChoice]=steps[j];
       const hint=Number.isInteger(d.missedOption)&&byChoice?.[d.missedOption]||generalHint;
       trial=`<div class="wwTrial" tabindex="-1">${steps.length>1?'<span class="over">'+(j+1)+' / '+steps.length+'</span>':''}<p id="question-${key}">${q}</p>
         <div class="wKeys" role="group" aria-labelledby="question-${key}">${options.map((o,k)=>'<button type="button" class="wKey" data-use="s'+j+'c'+k+'">'+o+'</button>').join('')}</div>
         ${d.miss?'<div role="alert" class="rethink">'+hint+'</div>':''}</div>`;
     }else trial='<div class="wwTrial" tabindex="-1" role="status"><b>✓ Evidence found</b>'+close+'</div>';
     return '<div class="over">'+title+'</div>'+setup+done+trial;
   }};
}
const greekVoice=gr('φωνή'),logos=gr('λόγος'),guard=he('שָׁמַר'),sent=he('שָׁלַח');
const ps=he('לִשְׁמָרְךָ'),luke=gr('διαφυλάξαι σε'),isaiah=he('שְׁלָחֵנִי');
// I · A message has a sound, a form and a history.
desk(1,3,'cabinWord','Can you learn a word without a list?',
 '<p>At dawn your brother holds up a red lantern. “A <i>mip</i>!” he says. He made the word up. So far, <i>mip</i> could mean red, lantern, or even light.</p>',
 [['Language','At noon he calls a blue lantern a mip, even though it’s unlit. He calls a burning candle “a light, but no mip.” What would you bring if he asked for another mip?',['A red scarf','A green lantern','A lit candle'],1,'Try each idea against all three clues. The blue object still counts. A burning candle does not.','The color changed. The light went out. The lantern was the thing that stayed the same.'],
 ['Language','What would best show that the word has spread beyond the two of you?',['Your brother writes MIP ten times.','You tell two friends the word.','One friend asks the other for a mip and gets a lantern.'],2,'Who can use the word and understand it when you and your brother are away?','The friends can use the word with each other. Even a tiny group can share a convention.']],
 '<p>People often learn a word through repeated use, without a vote or a dictionary. A neighbor might still ask, “What’s a mip?” A shared meaning can be local.</p>',true);
{
 // The records can be compared offline. Reveal the source links after the reader
 // has worked out the symbol used in the longer entries.
 const cards=path('sign','Old French <i>signe</i> · Latin <i>signum</i>')+
  pair(path('signal','Old French <i>signal</i> · Latin <i>signāle</i> · from <i>signum</i>'),path('sine','The mathematics word came through Latin <i>sinus</i>, a curve or fold.'));
 desk(1,4,'signBook','Which word belongs with sign?',cards,[
  ['Latin','Which other word can you trace back to <i>signum</i>?',['sine','signal'],1,'Compare the Latin forms at the ends of the records. Does the last one say sinus or signum?','<i>Sign</i> and <i>signal</i> both reach <i>signum</i>. Two words that sound identical today can have different histories.']
 ]);
 add(1,4,`<h2>Who put a little star in my PIE?</h2>
 <p>Latin writers left us <i>signum</i>. What if you wanted to go back even farther, past the oldest writing you could find?</p>
 <div class="wPlate">PIE <span role="img" aria-label="asterisk">*</span>ster-<small>A clue from the word history of <i>star</i></small></div>
 <p>Save the fork. In a word history, <b>PIE</b> stands for <strong>P</strong>roto-<strong>I</strong>ndo-<strong>E</strong>uropean.</p>
 <p class="cue">Say it in pieces · PROH-toh · IN-doh · yur-uh-PEE-un</p>
 <p>English, Latin and Greek grew on different branches of a family tree. PIE is their shared ancestor. No known writing in PIE survives. Scholars work backward from patterns that recur across many words and languages.</p>
 <p class="wwRule">In a word history, an <b>asterisk</b> (*) before a form like <i>*ster-</i> means “we reconstructed this from clues.”</p>
 <details class="closer"><summary>Can you find a little star in the word <i>asterisk</i>?</summary>
 <p>Imagine finding tracks in the mud. You missed the animal. What could you work out by comparing its prints with tracks you know?</p>
 <p>Here are two tracks. Can you find three consonants in the same order?</p>
 ${compare(['English','<span class="largeword">star</span>'],['Ancient Greek','<span class="largeword">astēr</span><br>ah-STAIR · star'])}
 <p>Look for <b>st</b> and <b>r</b>. One match could be luck. It takes many comparisons to reconstruct a form.</p>
 <p>Now look at the first five letters of <i>asterisk</i>. Its Greek ancestor meant “little star.”</p></details>`);
 desk(1,4,'pieClue','How far does the evidence take us?',
  '<p>Back to <i>sign</i>. Etymonline, a dictionary of word histories, gives more than one proposal for what came before Latin <i>signum</i>. Read the marks. You can leave the ancient sounds for another day.</p>'+
  pair(path('PIE *sekw- · “follow”','Picture a banner that people follow.'),path('PIE *sek- · “cut”','Picture a mark cut into wood.')),
  [['Evidence','Which form could you point to in a surviving Latin text?',['*sekw-','signum','*sek-'],1,'The little stars tell you which forms scholars worked out by comparing clues. Look for the Latin form.','We have written examples of <i>signum</i>. The two starred roots are reconstructions.'],
   ['Evidence','A friend says, “I know for certain that the first sign was a cut in wood.” What can you defend from these records?',['A carved mark is one possible explanation.','Both stories must have happened.','The first item on the page must be right.'],0,'Try the banner story too. Does either star choose a winner?','The link to Latin is well supported. How the Latin word got its name is a further question. The star tells us how a form was recovered. It does not rank the proposals.']],
  '<p><b>Try the full entry.</b> Open '+history('sign')+' and find <i>signum</i> in the noun entry. Look for PIE and the stars just below it. Can you find the two different ideas? You can finish with the records here.</p>'+
  '<p>Compare '+history('signal')+' and '+history('sine')+', or follow the little star home in '+history('asterisk')+' and '+history('star')+'. If a different word comes to mind, the search box is yours.</p>');
}
teach(1,'Trace an English word to Latin and read the little star in a word history.');
// Either key is valid. First let the old and new conventions collide. Then
// test reception and a reply, with the choice of key preserved on resume.
{
 const page=P(1,5),title='Can one person change the key?';
 const cabins=['Pine','Cedar'];
 const rule=i=>i===0?'1 knock for help · 2 for all well':'1 knock for all well · 2 for help';
 const reaction=(i,count)=>i+1===count?'Sends help':'Hears “all well”';
 const pick=(value,label)=>'<button type="button" class="wKey" data-use="'+value+'">'+label+'</button>';
 const options=(a,b)=>'<div class="wKeys" role="group" aria-label="Choose a signal">'+a+b+'</div>';
 const frame=(prompt,buttons,help='')=>'<div class="wwTrial" tabindex="-1"><p>'+prompt+'</p>'+buttons+(help?'<p role="alert" class="rethink">'+help+'</p>':'')+'</div>';
 const signals=prefix=>options(pick(prefix+1,'●　One knock'),pick(prefix+2,'● ●　Two knocks'));
 const responses=(a,b,count)=>pair(path('Pine · '+count+(count===1?' knock':' knocks'),reaction(a,count)),path('Cedar · '+count+(count===1?' knock':' knocks'),reaction(b,count)));
 models.sharedKey={
  title,aim:'Choose either cabin’s rule. Predict a request for help before both cabins know it. Teach the other cabin, then test a reply that means all well.',
  route:['pine','ask1','teach','reply2'],
  use(d,x){
   if(d.seen.includes('done'))return;
   if(![0,1].includes(d.key)){
    if(x==='pine'||x==='cedar')d.key=Number(x==='cedar');
    return;
   }
   if(!d.sent){
    if(x!=='ask1'&&x!=='ask2')return;
    d.miss=x!=='ask'+(d.key+1);
    if(!d.miss)d.sent=true;
   }else if(!d.taught){
    if(x==='teach')d.taught=true;
   }else if(x==='reply1'||x==='reply2'){
    d.miss=x!=='reply'+(2-d.key);
    if(!d.miss){d.seen=['done'];d.finished=new Date().toISOString()}
   }
   if(d.miss)d.retried=true;
  },
  view(d){
   const k=d.key,head='<div class="over">'+title+'</div>';
   if(![0,1].includes(k))return head+frame('Back at the cabins, you want a single key. That means one set of rules for both doors. Pick either proposal. For now you’ve written it only in your own notebook.',
    pair(path('Pine’s key',rule(0)+'<p>'+pick('pine','Use Pine’s key')+'</p>'),path('Cedar’s key',rule(1)+'<p>'+pick('cedar','Use Cedar’s key')+'</p>')));
   const guide=head+path('Your choice · '+cabins[k],rule(k));
   if(!d.sent)return guide+frame('Only you know about the plan. Both cabins still use their original keys. Send “help” using your choice. Watch what each cabin does.',signals('ask'),d.miss?'That would mean “all well” in your notebook. Check the number beside help.':'');
   const old='<p>Before anyone saw your proposal</p>'+responses(0,1,k+1);
   if(!d.taught)return guide+old+frame('The sound reached both doors. '+cabins[1-k]+' still read it the old way. Try sharing your rule before sending exactly the same signal.',
    '<div class="wKeys">'+pick('teach','Teach '+cabins[1-k]+' the new key and send again')+'</div>');
   const now='<p>After both cabins have practiced your key</p>'+responses(k,k,k+1);
   if(!d.seen.includes('done'))return guide+old+now+frame('Trade places. You’re inside '+cabins[1-k]+'. Use the shared key to send “all well” back to the watchman.',signals('reply'),d.miss?'That would bring help again. Which signal tells the watchman everyone is well?':'');
   return guide+old+now+'<div class="wwTrial" role="status" tabindex="-1"><div class="wwFound"><strong>The watchman hears “all well.”</strong>You changed who knew the rule. The cabins could now ask for help and answer each other.</div><p>A rule in your notebook is a proposal. It becomes a convention as people learn it, act on it and pass it on.</p></div>';
  }
 };
 page.body='<div class="trylab wBench wwDesk" data-lab="sharedKey"></div>'+page.body;
 page.need.push(['sharedKey',['done'],'Try your key at both cabins. Then send a reply from inside the cabin.']);
}
desk(2,2,'humPrint','Can another alphabet write your hum?',
 compare(['English','<span class="wwBaseline largeword">m</span><p>Letter name · em</p>'],['Greek','<span class="wwBaseline">'+gr('μ')+'</span><p>Letter name · mu (say “mew” in English)</p>'])+
 '<p>Follow the line under each letter. The left stroke of lowercase Greek '+gr('μ')+' dips below it. Use that stroke to spot <i>mu</i>. Now listen to the letter’s name and the sound it represents.</p>'+
 '<div class="sounds">'+play('mu','Greek name · mu')+play('m','Sound · /m/')+'</div>',
 [['Greek','Which beginning matches the sound of '+gr('μ')+'?',['The start of bear','The start of mare'],1,'Listen again to the sound alone. Which word begins with a hum?','English <i>m</i> and Greek '+gr('μ')+' can both stand for /m/. Try seeing '+gr('μ')+' and humming without saying “em” or “mew.”']]);
teach(2,'Match a sound you can hold to Greek mu.');
desk(3,3,'boneLabel','A shape you’ve seen before',
 window.studyText.stirrupPair(),
 [['Latin','Which Latin word means “stirrup”?',['malleus','stapes','incus'],1,
   'Compare the two arms and flat base of the bone with a rider’s stirrup.',
   'You found the Latin word for “stirrup.” Trace the two arms down to the flat base in both drawings.',
   {0:'<i lang="la">Malleus</i> means “hammer.” Its long handle touches the eardrum. Try the name of the bone shaped like a stirrup.',
    2:'<i lang="la">Incus</i> means “anvil.” That bone sits between the hammer and the stirrup. Try the name of the last bone.'}]],
 '<p>The shape of a bone helped you find its name. Now use the shape of someone’s lips to investigate a sound.</p>',true);
desk(4,5,'press','Turn the page sideways',
 '<p>The guide has English and Spanish on one face. The back is blank. The printer has left a gap in <b>bi·<span class="wwSpace">　</span>·al</b>.</p>',
 [['Latin','Fit the base that describes this guide.',['later','labi','lingu'],2,'Count what comes in twos. Here it is languages. Recall Latin lingua.','<b>Bi·lingu·al</b> counts languages. The same sign could be printed on two sides in one language.'],
 ['Latin','Now label a drawing of two lungs, one on either side of the chest. The caption says “a ___ pair.”',['bilateral','bilabial','bilingual'],0,'Look for the base from latus, lateris. The lungs occupy two sides.','<b>Later-</b> names the sides. The label makes no claim that both lungs have identical outlines.']],'',true);
desk(4,5,'footprints','Whose footprints are these?',
 '<p>The heron left a trail. So did the word for its foot. A word history gives <b>PIE *ped-</b>. Before opening your journal, try reading that star again.</p>',
 [['Evidence','What does the star tell you about <i>*ped-</i>?',['Someone found it written on a Roman road.','It is a form scholars worked out from related words.','A printer left out a letter.'],1,'Remember the little star in the history of star. How far back could we go without a written page?','PIE stands for Proto-Indo-European. The Latin base <i>ped-</i> is visible in Latin words. The star on the earlier form records a reconstruction.'],
  ['Evidence','Compare Latin <i>ped-</i> with English <i>foot</i>. Which pair shows the same change at the beginning?',['Latin <i>pater</i> (PAH-ter) and English <i>father</i>','Latin <i>signum</i> and English <i>sign</i>'],0,'Look at just the first sound. Where do you find p alongside f again?','In many inherited pairs, Latin p matches English f. <i>Foot</i> and <i>father</i> came down the English branch. Their Latin relatives came down a different branch. Two pairs give us a clue. Scholars checked many more.']]);
desk(5,3,'echoPair','Two labels for one recording',
 '<p>The sailor has lost his label again. Here are two Greek building blocks used in English. <b>Homo-</b> gives “same,” and <b>phon-</b> gives “sound.”</p>',
 [['Greek','Which pair could share ONE recording and earn the name <i>homophones</i>?',['sign and signal','sign and sine'],1,'Say each pair. Which one would you need to see written to tell them apart in isolation?','The mathematical term and the cabin sign share a sound. We had to read their histories to test their ancestry.']],'',true);
teach(5,'Use two Greek word parts to name a sound relationship.');
// A second dictionary entry makes matching a choice rather than a visual demonstration.
const lexicon=pair(path(greekVoice,'phōnē · foh-NAY · voice, sound · '+ref('https://biblehub.com/greek/5456.htm','Entry 5456')),
 path(logos,'logos · LOG-oss · word, statement, account · '+ref('https://biblehub.com/greek/3056.htm','Entry 3056')));
desk(6,4,'voiceBook','Which book would you open?',
 '<p>A copied line gives '+gr('φωνῆς')+'. A <b>headword</b> is the form you look up at the top of a dictionary entry. Read these two entries from the left. An ending can change.</p>'+lexicon,
 [['Greek','Choose the heading whose first three letters match the copy.',[logos,greekVoice],1,'Find the round letter with a line down through it. Compare the next two shapes as well.','The stem <b>φων-</b> leads you to two possible meanings. Let the instrument in the next sentence help you decide.']],'',true);
teach(6,'Choose between two Greek dictionary entries and test a sense in the sentence.');
desk(7,4,'waterEdge','Restore the missing edge',
 '<p>A printer lost the last letter of Hebrew <i>mayim</i>. Start on the right. Follow the type to the empty space at the left.</p><div class="wPlate">'+he('מַיִ□')+'</div>',
 [['Hebrew','Which piece completes the final hum?',[he('ם'),he('מ'),gr('μ')],0,'Stay in Hebrew. The form of mem that closes the word also closes the gap in the outline.','Both Hebrew forms make /m/. This job needs final mem. What happens to your water theory in the next word?']],'',true);
desk(8,0,'bridgeTags','A message in three pockets',
 '<p>A messenger tied three scraps to the door. Recover the clues from memory if you can. You can still open your journal for help.</p>',
 [['Latin','Which label could mean a mark on the door?',['lingua','labium','signum'],2,'Lingua names the tongue. Labium names a lip. Which one gave us signal?','The label tells us there is a sign. We still need a key.'],
 ['Greek','The next scrap says '+gr('μου')+'. What sound starts it?',['/m/','/b/'],0,'Start on the left. The first letter is mu. Try a hum.','In John, this little word told us whose voice it was.'],
 ['Hebrew','A final scrap reads '+he('מַיִם')+'. Which edge would you touch FIRST?',['The edge with ם','The edge with מ'],1,'Hebrew starts at the right. Final mem closes the word.','This word starts and ends with the hum. A word’s sound alone cannot tell you the direction of its writing.']]);
teach(8,'Recover a Latin sign and two different ways to write a hum.');
desk(8,1,'wordOrder','What if we share every word?',
 '<p>A pause helped us tell which instruction came first. Now keep every word, but change the order. Who walks in front?</p>'+pair(path('First slip','The mare followed the bear.'),path('Second slip','The bear followed the mare.')),
 [['Language','Which slip puts the mare in front?',['The first','The second','Both'],1,'Read “I followed you.” Who was in front? Now try each slip the same way.','In the second sentence the bear walks behind the mare. The same words tell two different stories.'],
  ['Language','A visitor reports, “The watchman followed the child.” Who was leading?',['The child','The watchman'],0,'In “I followed you,” you were ahead of me. Try it again with the watchman.','You could understand a brand-new report without anyone teaching you a special signal for that whole scene.']],
 '<p>Spoken and signed languages have <b>grammar</b>, shared patterns for putting meaningful pieces together. Word order is one of those patterns. In other sentences a word ending can help tell who did what.</p>',true);

// II · Work from the starting edge toward a reading a visitor can use.
{
 const p=P(10,0);
 p.body=p.body.replace('<div class="trylab',p.after+'<div class="trylab');
 p.after='<p>A letter name helps you ask for the right piece of type. Leave its extra vowel behind when you read.</p>';
}
for(const k of ['bench10x0','bench10x1']){
 const m=models[k],move=m.use,draw=m.view;
 m.use=(d,x)=>{
  if(!d.seen.includes('done') && x!=='v'+(d.visits||[]).length){d.miss=true;return}
  d.miss=false;move(d,x);
 };
 m.view=d=>draw(d).replace('Try each setting, including the first.','Follow the strokes in order, starting with 1.')+(d.miss?'<div role="alert" class="rethink">Start at stroke '+((d.visits||[]).length+1)+'. Follow the moving tip, then try that stroke on paper.</div>':'');
}
{
 const p=P(11,0);
 p.body=p.body.replace(play('ahm','Take 1'),'').replace(/<button [^>]*data-clip="ahm".*?<\/button>/,'');
 p.after=play('ahm','Check ah-m')+play('mah','Reverse it · mah')+p.after;
 desk(11,0,'mouthCut','Direct the silent film','<p>The sound track says <b>ah-m</b>. You can direct the movement before hearing the recording.</p>',
 [['Greek','Choose two frames in time order. The dark space is the opening between the lips.',
  ['openClose','closeOpen'].map((id,j)=>'<span class="wwFrames" aria-hidden="true"><i class="'+(j?'':'open')+'"></i>→<i class="'+(j?'open':'')+'"></i></span>'+(j?'Closed, then open':'Open, then closed')),0,'Try holding ah. Now hum. At which moment do your lips touch?','Freeze at the hum. Now choose the written strip below.']]);
 const last=P(11,2);
 last.body=last.body.replace(/^.*?(?=<div class="trylab)/,'<p>Set the type from the sound guide alone. The space key separates the two recordings. The Hebrew practice group for the second direction is '+he('מר')+'.</p>');
 last.after='<p>Check your work in Greek. '+gr('μα αμ')+' · mah, then ah-m.</p>'+play('mah','First take')+play('ahm','Second take')+last.after;
}
desk(12,0,'printerCase','The repeated piece',
 '<p>Choose the earlier of the two matching letters first. The mark over the first letter belongs to that letter.</p>',
 [['Greek','Start from the left. Which position begins the matching pair?',[gr('ῥ')+' · 1',gr('α')+' · 2',gr('β')+' · 3',gr('β')+' · 4',gr('ί')+' · 5'],2,'Find the two rounded shapes with tails side by side. Pick the earlier one first.','Keep that piece on your tray.'],
 ['Greek','And the other copy?',[gr('α')+' · 2',gr('β')+' · 4',gr('ί')+' · 5'],1,'Move one position to the right from the third letter.','The pair is '+gr('ββ')+'. Each letter is called beta. In our reading use b. The first letter '+gr('ῥ')+' is rho with a mark above it. Listen for r as you say <i>rahb-BEE</i>.']]);
teach(12,'Locate the repeated letter in a title carried into Greek.');
// III · Try it without the key, then repair a copy intended for another reader.
desk(13,2,'scribeCopy','A parcel for a distant reader',
 '<p>A Jewish scribe wants a reader who has never heard <i>sha-MAR</i> to have a written guide to its vowels. The right-hand dot above shin is in BOTH copies.</p>',
 [['Hebrew','Which copy supplies two extra clues under the letters?',[he('שׁמר'),guard],1,'Compare the space underneath shin and mem. The dot on top is present even in the first copy.','These lower marks record the vowels in this reading. They still cannot settle every question of meaning. We will read them individually at the gate.']]);
{
 const p=P(14,2);
 p.body='<p>The printer is sending you repairs without captions this time. Decide which would make the actor come back to the studio.</p>';
 desk(14,2,'redub','Listen with your eyes',pair(path('Slip A',he('ם')+' becomes '+he('מ')),path('Slip B',he('שׂ')+' becomes '+he('שׁ'))),
  [['Hebrew','For which slip would you record a different consonant?',['Slip A','Slip B'],1,'Read the dotted sign with s and then sh. Is there a comparable difference when you hum the two forms of mem?','Now tell the sound engineer exactly why.']]);
}
desk(15,1,'logosBook','Two drawers at the print shop',
 '<p>John’s line begins '+gr('Ἐν ἀρχῇ ἦν ὁ λόγος')+'. You need only the last word. Slide a finger under it from the left, comparing one shape at a time.</p>'+lexicon,
 [['Greek','Which headword holds the type you will need?',[greekVoice,logos],1,'Compare the first sign with lambda, λ. Look for two small round omicrons.','Find the two circles again. Only one carries the little stroke. Set the letters below.']],'',true);
teach(15,'Use the type in John 1:1 to choose a dictionary heading.');
P(16,0).body=P(16,0).body.replace('Gamma, then lambda. Now examine','Now examine');
desk(16,0,'nameType','Sort the type','',
 [['Greek','Read '+gr('γ λ')+' from left to right. Which two names go on the boxes?',['Lambda, gamma','Gamma, lambda'],1,'Recall the order in λόγος. The first letter there is lambda.','The long curves can fool the eye. A position in a familiar word can bring back a name.']]);
// IV · A meaning must survive the sentence.
add(17,0,'<p class="wNote">Keep your first definition handy. Try it on the library promise, then see what it would lead an illustrator to draw.</p>');
desk(17,1,'account','The steward’s other word',
 '<p>Could a word change its job in a sentence as easily as <i>keep</i> does? Try it with the word you set in type.</p><p>In John 1:1 you met “the Word.” In '+textRef('luke/16-2','Luke 16:2')+' a manager is about to lose his position. The owner demands an explanation of his management. The line includes '+gr('λόγον')+'.</p>'+lexicon,
 [['Greek','Which entry could supply this changed ending?',[logos,greekVoice],0,'Compare λ, ο, γ, ο. The final letter has changed.','The ending changes with the grammatical job. Compare the subject in John with what the owner demands in Luke.'],
 ['Greek','Which request makes sense in the owner’s mouth?',['Give me the first word.','Give me an account.','Let me hear a sound.'],1,'What would the owner need in order to examine how the manager handled his property?','Both passages can use the same Greek headword. The situation helps you choose a sense. That is the problem your definition of <i>keep</i> must solve.']],
 '<p>Try LOG-oss, LOG-on. Our pronunciation clips offer a classroom approximation.</p>'+play('logon','Compare the two forms'));
teach(17,'Test two senses of the same Greek word against two different passages.');
{
 const root=P(18,1),p=P(18,2);
 const front=P(18,0);
 front.body=front.body.replace('<div class="trylab',root.after+'<div class="trylab');
 root.after='<p>Trace just the three family letters in the complete word. The lamed at the right and final kaf at the left have other work to do. What did the little English words <i>to</i> and <i>you</i> contribute?</p>';
 p.title='Where did “you” go?';
 p.body='<p>Restore the two vowels in the short dictionary form once from memory. You will need your eyes free for the longer word.</p>'+p.body.slice(p.body.indexOf('<div class="trylab'));
 add(18,2,'<p>My label says <b>to guard</b>. The King James Bible says “to keep thee.” <i>Thee</i> means “you.” Could my label be right about the action and still leave somebody out?</p><p>The Hebrew psalm speaks of angels. In Luke, the tempter quotes the psalm to Jesus. Each line below gives the sense <b>to guard you</b>.</p><p>Follow each in its own direction. The guides underneath both start on the left. You can solve this without saying the whole line.</p>');
 desk(18,2,'recipient','Find the missing person',
 pair(path(textRef('psalms/91-11','Psalm 91:11')+' · Hebrew', '<p>Start on the right ←</p>'+ps+'<p dir="ltr">lish-mor-KHAH</p>'+play('protect','Hebrew')),
 path(textRef('luke/4-10','Luke 4:10')+' · Greek','<p>Start on the left →</p>'+luke+'<p dir="ltr">dee-ah-foo-LAHK-sigh seh</p>'+play('greekguard','Greek'))),
 [['Greek','The editor translated '+gr('διαφυλάξαι')+' as “to guard.” Touch the piece still waiting for a translation.',[gr('διαφυλάξαι'),gr('σε')],1,'Read from the left past the first word. Look across the space.','Say <i>seh</i>. This separate word names the person who receives the protection. '+play('seword','Try σε')],
 ['Hebrew','In Hebrew the same person is attached at the end. Find the part left over AFTER shin, mem and resh in '+ps+'.',[he('לִ'),he('שְׁמָר'),he('ךָ')],2,'Begin on the right. The last sign is on the far left, past resh.','Final kaf with this vowel, '+he('ךָ')+', carries “you” here. We call an attached ending like this a <b>suffix</b>.'],
 ['Hebrew','An English editor cuts “you” from both labels. Which information disappeared?',['Who is guarded','What the angels do','Who does the guarding'],0,'Ask who receives protection. You could still draw a guard. Whom would you draw beside the guard?','A very small mark on a map of the sentence can represent a whole person.']],
 '<div class="wwAlign">'+path('Hebrew · one written word',he('לִשְׁמָר<mark>ךָ</mark>'))+path('Greek · two written words',gr('διαφυλάξαι <mark>σε</mark>'))+path('English','to guard <mark>you</mark>')+'</div><p>The labels correspond in this quotation. That does not tell us that the two verbs have a common ancestor.</p>');
 const t=p.tasks[0];
 t.q='Name the three Hebrew root letters in reading order. What are the angels to do? Tell a puzzled reader where each language puts “you.”';
 t.help='No special keyboard needed. Use “attached” and “separate” if they help. Name each language.';
 t.why='Shin, mem, resh carry the family clue. The angels are to guard someone. Hebrew attaches “you” at the end. Luke’s Greek uses a separate word, se.';
 L(18).rubric='Shin, mem, resh in order. Require guarding or protection. In the new task look for the Hebrew suffix and the separate Greek word. Earlier copies asked why the scripts differ.';
 guides[t.id]=[p.title,t.q,[['consonants',/sh.*m.*r|ש.*מ.*ר/i],['action',/guard|protect|safe|watch/i],['placement',/attach|suffix|end|separate|word|ך|σε/i]]];
 teach(18,'Find the person being protected in a Hebrew ending and a separate Greek word.');
 L(18).quiet='What difference does “you” make when you picture the promise? What would you ask after reading Luke 4:10–12 in full?';
}

// IV · Return to the missing person in Latin. Use the family on an unfamiliar map.
const vatican='https://www.vatican.va/archive/bible/nova_vulgata/documents/nova-vulgata_nt_evang-lucam_lt.html';
desk(19,0,'thirdLine','The third line of the quotation',
 '<p>The Greek in Luke gave “you” a word of its own. A Latin translator also had to decide where to put the person. Here are the lines again.</p>'+
 pair(path('Luke 4:10 · Greek',luke+'<p>to guard you</p>'),path(ref(vatican,'Luke 4:10 · Nova Vulgata'),'<span lang="la" class="wScript">ut conservent te</span><p>so that they may guard you</p>'))+
 '<p>Read Latin from the left. Try <i>oot kon-SER-went tay</i>. In this classroom guide v sounds like w. <i>Ut</i> supplies “so that.” <i>Conservent</i> is the action and includes the idea of “they.”</p>',
 [['Latin','What corresponds to '+gr('σε')+' here?',['ut','conservent','te'],2,'Cross off the introduction and the action. Which word is left to name the person?','Like Greek, this line has a separate word for “you.”'],
 ['Latin','Latin <i>servāre</i> means “to keep or guard.” Find its four-letter family clue inside <i>conservent</i>.',['cons','serv','vent'],1,'Start at the fourth letter, where the s is followed by e.','<b>con<mark>serv</mark>ent</b> · A curator might also be asked to keep something safe. What would that look like on a map?']],'',true);
desk(19,1,'conserve','The archivist’s two references',
 '<p>Does the English word <i>conserve</i> belong on the same card as <i>preserve</i>? Choose the evidence you would copy into the margin.</p>'+
 pair(etym('preserve','Old French <i>preserver</i> · Latin <i>praeservāre</i> · <i>prae-</i> + <i>servāre</i>'),etym('conserve','Old French <i>conserver</i> · Latin <i>conservāre</i> · <i>con-</i> + <i>servāre</i>')),
 [['Latin','Which quotation from the histories establishes the kinship?',['“Old French” in both entries','“servāre” in both histories','Both start with a consonant'],1,'Many words passed through French. Find a specific earlier verb that occurs in both lines.','A shared Latin verb is much stronger evidence than a similar job. A museum can conserve a map while a town conserves water. Ask what each one wants to keep.']]);
teach(19,'Locate “you” in a Latin translation and test conserve against two word histories.');
add(19,2,'<p>Finish your captions with the earlier Latin verb you would cite for putting <i>conserve</i> in this file. You may leave off the long-vowel mark.</p>');
P(19,2).tasks[0].why+=' Both histories lead to servāre.';
L(19).rubric+=' For the revised file ask for the source verb servāre. Accept servare.';
desk(20,2,'headline','Who is doing the work?',
 '<p>The press needs a label for a person in charge of preserving records. A Latin label and an English label should both name a person.</p>',
 [['Latin','Choose the pair the printer could put on two office doors.',['servāre · keeper','servātor · keeper','servātor · kept'],1,'Read the endings. Latin -tor and English -er can name someone doing a job. Which labels both pass that test?','The titles name responsibilities. Can a title alone tell you what its owner did yesterday?']],'',true);
// V · Bring the ear back to the printed page.
desk(21,2,'littleYou','Two signs, one short word',
 '<p>Luke’s Greek gives “you” its own word. Read '+gr('σε')+' from the left. Say <i>seh</i>. Listen for the air at the beginning, then the vowel.</p>'+play('seword','Hear the little word'),
 [['Greek','Touch the letter that gives the vowel.',[gr('σ'),gr('ε')],1,'The first letter hisses. The second sounds like the e in bed.','Epsilon gives the e sound. Is that first sign a capital?'],
 ['Greek','Set the word in capitals. Capital epsilon looks like E.',['ΣΕ','ςΕ','σΕ'],0,'Final ς and ordinary σ are both lowercase. Look for the third shape of sigma.','<b>ΣΕ</b> is the same word in capitals. In lowercase the sigma at the start is σ.']],'',true);
teach(21,'Identify epsilon and change a Greek pronoun into capital type.');
{
 const p=P(22,0);
 p.body=p.body.replace('Compare <i>pack</i>, ending in quiet k, with <i>love</i>, ending in buzzy v.','Try saying just <i>pack</i> and <i>love</i>. Freeze on the final sound before any ending is added.');
 desk(22,0,'lastSound','Save the sound before the ending',
 '<details><summary>Working silently? See the mouth movements.</summary><p>In <i>pack</i>, the back of the tongue stops the air at the roof of the mouth. In <i>love</i>, the lip and teeth let a vibrating stream of air pass. The last written e is silent.</p></details>',
 [['Sound','What is the last sound in the base <i>love</i>?',['/e/','/v/','/d/'],1,'Leave off -ed. Try the word before “it.” Where do your teeth meet your lip?','You found /v/. A written letter can trail the last sound.'],
 ['Sound','Try the same test on <i>pack</i>. Which sound ends it?',['/k/','/p/','/t/'],0,'Keep only the base. Which sound do c and k spell together?','Two letters can represent the one /k/. Try the prediction below before looking at the slow-motion model.']]);
}
desk(23,1,'audience','A voice in an empty hall',
 '<p>In '+textRef('mark/1-3','Mark 1:3')+' a line begins '+gr('φωνὴ βοῶντος')+'. A person is calling in the wilderness. Compare the printed letters even if the accent leans the other way.</p>'+lexicon,
 [['Greek','Which dictionary heading matches the first word of the line?',[logos,greekVoice],1,'Compare φ, ω, ν first. The direction of the accent can change in a line.','The letters match. The entry leaves us two possibilities.'],
 ['Greek','An editor suggests “a sound in the wilderness.” Which revision tells us more while keeping to the evidence?',['A voice calling in the wilderness','A crowd listening in the wilderness','A trumpet sounding in the wilderness'],0,'Read the scene again. Which detail tells you who made the sound? What have we been told about listeners?','<i>Sound</i> could describe many things. <i>Voice</i> fits the person calling. The phrase gives us no head count of listeners.']],'',true);
desk(23,2,'heard','The empty seats test',
 pair(etym('audible','Latin <i>audībilis</i> · able to be heard · from <i>audīre</i>'),etym('audience','Latin <i>audientia</i> · a hearing · from <i>audīre</i>')),
 [['Latin','What connects both words to the verb for hearing?',['the beginning aud-','the ending -ible','the ending -ence'],0,'Compare each beginning with audīre. The endings are doing different jobs.','A recording can be audible even in a room with empty seats.'],
 ['Latin','Which log gives the strongest evidence that someone listened to this particular line?',['The last row measured eight bars.','A listener repeated a detail from the new line.','The seats were full.'],1,'The meter measures a signal. The ticket count measures attendance. Which record includes something from the message?','An accurate detail is evidence of listening. It still leaves room to ask how much the listener understood.']],'',true);
teach(23,'Use a Greek voice and two Latin word histories to test what the microphone can prove.');
{
 const p=P(24,2),t=p.tasks[0];
 p.body=p.body.replace(/Wash ends.*?notes\./,'Mark the endings in the rehearsal below and select <b>Check the take</b>. Then use the replacement script for your note to the actor.');
 // No answer key for the new performance appears before the written attempt.
 const line='<div class="wPlate">“I called the crew, lifted the lamp and looked across the bay.”</div>';
 p.body+='<h3>The replacement script</h3>'+line+'<p>Start with <i>call</i>, <i>lift</i> and <i>look</i>. No microphone required. On paper you can mark the last sound of each base, then say or imagine the ending.</p>';
 t.q='For called, lifted and looked, give the three endings in order. Use the last sound of each base to justify them. Which word could name the person who called?';
 t.help='Write a note for the actor. Use /t/, /d/ or “extra beat.” Explain the difference between a person and a past action.';
 t.why='Called ends in /d/ because /l/ is voiced. Lifted adds a beat after /t/. Looked ends in /t/ after voiceless /k/. A caller is a person. Called is the past action here.';
 p.after='<p>Now compare your replacement with the sounds in the <b>first rehearsal</b>. The verbs changed. Did the rule hold?</p>'+p.after;
 guides[t.id]=[p.title,t.q,[['two short endings',/\bd\b.*\bt\b|\bt\b.*\bd\b/i],['new beat',/beat|syllable|id\b/i],['doer',/caller|washer/i]]];
 L(24).rubric='New take · called /d/ after voiced l, lifted adds a beat after t, looked /t/ after voiceless k. Caller names the person. Earlier take · washed /t/, judged /d/, needed extra beat, washer names the doer.';
}
// VI · Follow a person from an order to an action. Follow the evidence only as far as it goes.
desk(25,2,'boatman','Trade places with the reader',
 '<p>At the boathouse you find a notice on a rolled-up map. It reads “Uneven path.”</p>',
 [['English','What does this notice tell a walker?',['Open the map.','The path has bumps or dips.'],1,'Does the notice ask you to do anything to the map?','In <i>uneven</i>, <b>un-</b> tells you the path lacks a quality. It describes the ground under your feet.'],
 ['English','Now the guide says, “Unroll the map.” What changes if you follow the instruction?',['The map opens out.','The path becomes smooth.'],0,'Apply un- to the act of rolling. What changes?', '<span class="wwRope" aria-hidden="true">⚓</span> Here <b>un-</b> reverses an action. Now write for someone about to land a boat.']],'',true);
{
 const p=P(26,0);
 p.after=p.after.replace('Another alphabet gives Greek τ, tau, with a t sound. A similar roof is no proof of a shared sound.','').replace(/<[^>]+><bdi[^>]+>τ<\/bdi><\/[^>]+>/,'');
 p.body+='<div class="wPlate">'+he('ח　ה　ל')+'<small>Hebrew · compare the roofs closely.</small></div>';
 const both=P(26,1);
 both.body=both.body.replace('sheh-lah-KHAY-nee','shuh-lah-KHAY-nee').replace('send me · a supplied guide','Isaiah’s reply · a supplied guide');
 both.after='<p>Reopen '+textRef('isaiah/6-8','Isaiah 6:8')+'. Read the ending '+he('נִי')+' as <i>nee</i>. In this form it means “me.” The form of the verb makes it a request, and the ending identifies the person to send. Compare the report and the reply.</p>'+play('volunteer','He sent · send me')+both.after;
 P(26,2).body=P(26,2).body.replace('sheh-lah-KHAY-nee','shuh-lah-KHAY-nee');
}
desk(26,1,'otherFamily','The wrong dictionary card',
 '<p>The first sign agrees in both entries. Which one can explain '+isaiah+'? Read from the right and compare the next letter before you trust a translation.</p>'+
 pair(path(guard,'sha-MAR · he guarded'),path(sent,'sha-LAKH · he sent')),
 [['Hebrew','Choose the matching headword.',[guard,sent],1,'Pass shin. Does the next consonant rise above its neighbors?','Both words begin with shin. Test the rest of your answer.'],
 ['Hebrew','Which letter in Isaiah’s reply first breaks the match with “he guarded”?',[he('שׁ'),he('ח'),he('ל')],2,'Stop at the second consonant. The tall lamed replaces mem.','It is lamed. Now trace the whole family in the reply below.']],'',true);
desk(26,2,'whoMoves','Who goes?',
 '<p>Put the old promise beside the new request. '+ps+' · to guard you. '+isaiah+' · send me.</p>',
 [['Hebrew','Touch the ending that places the speaker inside the request.',[he('נִי'),he('ךָ')],0,'Start at the far left of the longer reply. Which signs came after het?','The speaker can put himself into the sentence with a small ending. That choice still leaves the journey ahead.']],'',true);
teach(26,'Reject a look-alike root and compare the Hebrew endings for “me” and “you.”');
desk(27,0,'sendMatter','A message or a beam?',
 '<p>A report says “transmission.” At the gate yesterday someone spoke about <i>sending</i>. Have the two spellings lost that connection?</p>'+pair(etym('transmit','Latin <i>transmittere</i> · send across'),etym('transmission','Latin <i>transmissio</i> · sending across · related to <i>transmittere</i>')),
 [['Latin','If you cover trans- in both words and -ion in the second, which pieces remain?',['mit and miss','it and iss','mit and mission'],0,'Trace from the first m to the end of transmit. In transmission stop before ion.','Both forms belong to <i>mittere</i>. The word names a process. Only a measurement will give the amount.']]);
P(27,2).tasks[0].q+=' What else would you measure to distinguish your two accounts?';
guides.w27p20[1]=P(27,2).tasks[0].q;
desk(28,0,'mission','A missed mission',
 '<p>“The messenger missed his mission.” The same four letters appear twice. Use the histories before filing the verbs and nouns together.</p>'+
 pair(etym('mission','Latin <i>missio</i> · sending · from <i>mittere</i>'),etym('miss','For failing to hit or reach · Old English <i>missan</i>')),
 [['Latin','Which word belongs with transmission?',['missed','mission','Both'],1,'Look for the history reaching mittere. The spelling alone would file both words together.','Back to the question at the window. If you <i>miss the bus</i>, that <i>miss</i> goes back to Old English <i>missan</i>. <i>Mission</i> and <i>transmission</i> both lead to Latin <i>mittere</i>. Remember <i>sign</i> and <i>sine</i>? A resemblance gives us a place to start.']]);
desk(28,1,'lastLetter','The sender’s voice',
 '<p>You found Greek sigma in '+gr('σε')+'. Now imagine setting this line in lowercase type after seeing it in capitals. Greek tau '+gr('τ')+' gives t. The line is from John 10:27.</p><div class="wPlate">'+gr('ΤΗΣ ΦΩΝΗΣ ΜΟΥ')+'</div>',
 [['Greek','Restore the last sign of the FIRST word. The type is now '+gr('τῆ_')+'.',[gr('σ'),gr('Σ'),gr('ς')],2,'You are at the end of a lowercase word. The special shape here still sounds like s.','Compare '+gr('τῆς φωνῆς μου')+'. Two words close with that same letter.'],
 ['Greek','Which word tells you whose voice it is?',[gr('μου'),gr('φωνῆς'),gr('τῆς')],0,'The word for “my” began with the hum at the cabin. Look for mu.','The last word means “my” here. Recognizing a voice gives you a clue to the sender. The dispatch log still has to tell you what arrived.']]);
teach(28,'Trace mission to Latin and restore the letters of a familiar Greek message.');
after(28,2,'<p>If a word keeps tugging at you, you can save it in <b>My Word Journal</b> with the question you still have. There is nothing to turn in.</p>');


// A tiny typesetter. Removing the lower mark lets the learner see exactly
// which information is lost. The natural reading of the whole line determines the repair.
{
 const k='babel',p=P(21,0),title='Two words in the tower';
 const lines=[
   ['The builders wanted to make a ___ for themselves.','genesis/11-4','Genesis 11:4',0],
   ['The Lord would confuse their language ___.','genesis/11-7','Genesis 11:7',1]
 ];
 const form=[he('שֵׁם'),he('שָׁם')],bare=he('שׁם');
 const options=['Two dots · eh','Small T · ah','Lift the mark'];
 const result=['shēm · shehm · name','shām · shahm · there'];
 const clue='Both words end in final mem. Keep the dot above the right arm for sh. Read from the right.';
 const script='<p>Can the consonants stay exactly the same while a word changes? In the story of Babel two little words have the same consonants. Look at the marks <b>under</b> shin.</p>'+
   pair(path(form[0],'<b>'+result[0]+'</b>The two dots side by side are called tsere. Our guide uses a steady eh sound. '+play('shem','Name')),path(form[1],'<b>'+result[1]+'</b>You met this qamats in sha-MAR. Use ah here. '+play('sham','There')))+
   '<p>'+clue+' Repair both lines of this retelling. Switch marks, read the result, then send it to the printer.</p>';
 const steps=lines.map(([line,,,i])=>['Hebrew',line,options,i]);
 keys[k]={n:21,i:0,title,steps};
 models[k]={title,decision:true,aim:'Restore a different vowel under the same consonants in two passages at Babel.',route:['ink0','press','ink1','press'],
   use(d,x){
     if(d.seen.includes('done'))return;
     if(/^ink[0-2]$/.test(x)){d.ink=+x.slice(-1);d.miss=false;d.empty=false;return}
     if(x!=='press')return;
     if(![0,1].includes(d.ink)){d.empty=true;return}
     const i=d.progress===1?1:0;
     d.first??=[];d.first[i]??=d.ink;
     d.miss=d.ink!==lines[i][3];
     if(d.miss){d.retried=true;return}
     d.progress=i+1;d.ink=2;
     if(d.progress===2){d.seen=['done'];d.finished=new Date().toISOString()}
   },
   view(d){
     const i=d.progress===1?1:0;
     const frame='<div class="over">'+title+'</div>'+script;
     if(d.seen.includes('done'))return frame+'<div class="wwTrial" role="status" tabindex="-1">'+
      lines.map(([line,id,label],j)=>path(textRef(id,label),line.replace('___',form[j]))).join('')+
      '<p>✓ One change below the same two letters let your voice distinguish a <i>name</i> from a <i>place</i>. Cover the marks and both look like '+bare+'. Even the context of the story has a job in reading the type.</p></div>';
     const [line,id,label]=lines[i],ink=[0,1].includes(d.ink)?d.ink:2;
     return frame+'<div class="wwTrial" tabindex="-1">'+path(textRef(id,label),line)+
       '<div class="wPlate" aria-live="polite">'+(form[ink]||bare)+'<small>'+(result[ink]||'Set a vowel below shin')+'</small></div>'+
       '<div class="wKeys">'+options.map((v,j)=>'<button type="button" class="wKey" aria-pressed="'+(ink===j)+'" data-use="ink'+j+'">'+v+'</button>').join('')+
       '<button type="button" class="primary" data-use="press">Print this line</button></div>'+
       (d.miss?'<p class="rethink" role="alert">'+(i?'Which word tells where something happened?':'The builders wanted people to remember them. What could they make for themselves?')+'</p>':d.empty?'<p class="rethink" role="alert">Set a mark before printing.</p>':'')+'</div>';
   }
 };
 p.body+='<div class="trylab wBench wwDesk" data-lab="babel"></div>';
 p.need.push([k,['done'],'Try both vowel marks at Babel. Print the word that fits each line.']);
 teach(21,'Set two Hebrew words with the same consonants and different vowels.');
 p.after+='<p>Now compare that change below shin with the dot above it. In one place your vowel changed. In the other your consonant changed.</p>';
 L(21).minutes[0]+=1;
 terms.push(['shem','he','שֵׁם','Name.','The builders wanted to make a name for themselves in Genesis 11:4.','shēm · shehm','shem'],
 ['sham','he','שָׁם','There.','In Genesis 11:7 the same two consonants now carry a different vowel.','shām · shahm','sham'],
 ['tsere','letters','שֵׁ','Tsere under shin.','Two horizontal dots below a letter supply a vowel. Read the pair here as sh followed by a steady eh.']);
 offers.w21p0[1]+=' shem sham tsere';
}
// Reconnect an account in Luke with someone who once heard accounts aloud.
desk(24,0,'auditor','Why would a bookkeeper need ears?',
 '<p>Remember the steward asked for '+gr('λόγον')+'? Imagine that he must give his account aloud. An English <i>auditor</i> can examine financial records. Look for two older clues in the title.</p>'+
 path(history('auditor'),'<i>audīre</i> · to hear　 <i>audītor</i> · a listener · ow-DEE-tor '+play('auditor','Hear the noun')),
 [['Latin','An actor needs a role. Which part of <i>audītor</i> does the same job as it did in <i>servātor</i>?',['aud-','-tor','-ī-'],1,'Compare the endings. Which three letters helped you name a person who protects something?','That ending names a person. Now decide what the person does.'],
 ['Greek','The manager says “I must give an account.” Which Greek heading would help an editor check <i>account</i>?',[greekVoice,logos],1,'The owner wanted a report of what the manager had done. Which headword also gave us the form λόγον?','An auditor once might hear the account read aloud. The Greek noun gives us what was demanded. The Latin name gives us a listener. These are two histories meeting in one imagined room.']],
 '<p>Read the short history of '+history('audit')+'. When someone reads the accounts aloud, a careful listener can check them. Today the auditor can examine the same figures silently. Turn that listener into the director of our rehearsal.</p>');
teach(24,'Use Latin to explain the title auditor and Greek to identify an account.');
terms.push(['auditor','la','audītor','Listener, hearer.','An auditor could hear an account read aloud. English also uses auditor for someone who checks records.','ow-DEE-tor','auditor']);
offers.w24p0[1]+=' auditor';

// Cast the volunteer, the person guarded, and the listener from a mixed, unlabelled box.
{
 const p=P(28,2),k='casting',title='The three people inside the message';
 const roles=['I volunteer. Choose the Hebrew ending that supplies “me.”','Someone is guarded. Choose the separate Greek “you.”','I hear the account. Choose the Latin name for a listener.'];
 const cards=[gr('σε'),he('ךָ'),'<i lang="la">audītor</i>',gr('μου'),he('נִי'),'<i lang="la">audīre</i>'];
 const hints=['In Isaiah find what remains after het in '+isaiah+'.','Look across the space in '+luke+'.','Which form ends with the letters that can name a doer?'];
 const answers=[4,0,2];
 const steps=roles.map((q,i)=>[['Hebrew','Greek','Latin'][i],q,cards,answers[i]]);
 keys[k]={n:28,i:2,title,steps};
 models[k]={title,decision:true,aim:'Recover me, you and a listener in mixed type before writing the final dispatch.',route:['cast4','cast0','cast2'],
  use(d,x){
   const i=d.progress||0;
   if(!/^cast[0-5]$/.test(x)||!steps[i]||d.seen.includes('done'))return;
   const j=+x.slice(-1);if(answers.slice(0,i).includes(j))return;
   d.first??=[];d.first[i]??=j;
   d.miss=j!==answers[i];
   if(d.miss){d.retried=true;return}
   d.progress=i+1;
   if(d.progress===3){d.seen=['done'];d.finished=new Date().toISOString()}
  },
  view(d){
   const i=[1,2,3].includes(d.progress)?d.progress:0;
   return '<div class="over">'+title+'</div><p>Before you send the order, recover three people from the words we have studied. Try it before opening your notes.</p>'+
   '<div class="wwAlign">'+['Hebrew · me','Greek · you','Latin · listener'].map((label,j)=>path(label,j<i?cards[answers[j]]:j===i?'Choose a slip':'…')).join('')+'</div>'+
   '<div class="wwTrial" tabindex="-1" aria-live="polite">'+(i===3?'<p>✓ Each small piece helped identify a person. The three examples came from different texts. In the dispatch below, keep the sender and the receiving desk separate.</p>':
   '<p>'+roles[i]+'</p><div class="wKeys">'+cards.map((card,j)=>answers.slice(0,i).includes(j)?'':'<button type="button" data-use="cast'+j+'" class="wKey">'+card+'</button>').join('')+'</div>'+
   (d.miss?'<p class="rethink" role="alert">'+hints[i]+'</p>':''))+'</div>';
  }};
 p.body='<div class="trylab wBench wwDesk" data-lab="casting"></div>'+p.body;
 p.need.push([k,['done'],'Find the three people before the final dispatch.']);
 teach(28,'Recover “me,” “you” and a listener without a printed key.');
}
// The notes below also power the sixteen-question teaching guide.
const beginnings=[
 ['Could you get help from someone who has never met you?','Count to two or follow the dots. No Latin or Greek assumed.','Recall a time you guessed what someone meant.','Hold the knocks steady, change who knows the key and reverse roles. Infer mip, then use the asterisk when comparing records.','A local convention can spread through use. The cabin example illustrates one feature of language. Competing proposals about signum remain open.','Have only one person change a signal. Ask the other person to act on it.','Compare the two keys side by side. Distinguish surviving Latin forms from proposed PIE forms by the mark.','Revisit the star in Part 4, the sound in Part 5, shared rules in Parts 8–9 and evidence in Parts 28 and 32.','I can check whether someone understood my message and ask what supports a word history.'],
 ['Would you open the door if you heard that call?','Listen to the calls or use the supplied text. A latch and a mare are explained.','Recover two meanings for one signal.','Write two actions before isolating the first sounds. Compare the name of Greek mu with its sound.','A gesture suggests what the narrator inferred. Other defensible endings are welcome.','Compare two versions of the same opening, then hold the hum.','Replay the call or open both transcripts. Use one visible action and listen for what changed.','The hum returns in Parts 3 and 7. In Part 11 use mu to direct an actor.','A tiny difference in sound can change the story I picture and the one I write.'],
 ['Follow one call into a listener’s head.','Distinguish a hum and a short release.','Recall how the calls at the bridge began.','Compare a stirrup with the enlarged bone. Predict the source of the buzz before observing quiet breath, hum and ah. Recall the Latin name from the shape.','The animation slows and enlarges motion. Hearing someone leaves their intention open.','Pause the model on one particle, then on the traveling compression.','Turn the bone upright to compare the two bases. Compare closed lips, an opening and the sustained vowel without forcing an isolated b.','Part 4 names two lips. Part 22 returns to vibration.','I can use a model and state what it leaves out.'],
 ['Can one word tell a naturalist where to look?','Say or inspect a hum and a stop.','Recover the lips, nose and vibration from the model.','Swap the middle of bi·labi·al, then fold the butterfly.','The number of sides alone cannot establish symmetry.','Label both lips and replace only the counting base.','Fold an uneven outline to challenge a claim based only on having two wings.','Polysemy returns in Parts 6 and 17. Word families return in Part 19.','I can take a technical word apart, then test what it predicts.'],
 ['A ticket and a boat label can sound identical.','Use one speaker’s sample or the supplied sound key.','Recall sign and sine.','Vary one sound and keep the rest fixed.','Accent affects which words sound alike. The test uses these particular readings.','Trade an initial sound and keep the rhyme.','Have the reader say each word inside a different sentence.','The sound family returns in Part 6. Try a new pair in Part 21.','Spelling and sound answer different questions.'],
 ['What could a phone have to do with a shepherd?','Know the difference between sound and spelling. Recall mu from the bridge. The new Greek letters have a reading guide.','Recall the sound shared by homophones.','Match a Greek form to a headword and try the sense with a flute.','No single English gloss settles every instance.','Find the shared letters in the phrase from John.','Start at the marked edge and cover the ending. Reopen both possible senses.','Use the two headings again in Parts 15, 17 and 23.','I can look past an unfamiliar ending to test a meaning.'],
 ['Could the sound you made at the bridge travel through centuries?','Recall mu. Begin Hebrew without assuming any prior reading.','Recover the sound at the start of mare.','Trace two scripts, inspect the ripple and try a counterexample.','Separate a proposed reconstruction from the historical sign and a later religious interpretation.','Follow mem from the right to its closing shape.','Use a card to cover the reading guide and mark the starting edge.','Use unmarked starts in Part 9 and the closing form in Part 14.','I can appreciate a symbol and still test a claim about a word.'],
 ['Could someone use your key without you there?','Use the earlier cabin and sound models.','Identify the Latin sign, Greek mu and opening mem.','Send and receive a code. Swap mare and bear to test word order. Compare two explanations of the sound.','Order changes who leads in these English sentences. Other languages can mark roles with endings.','Change the grouping of knocks while keeping the count fixed.','Try running the rule in reverse as a listener. Repair the moment where it fails.','Recover the starting edge in Part 9 and the question of receipt in Part 28.','I can design a message and check what reached the other person.']
];
const times=[[3,3,5,5,10,9],[4,4,6,6],[8,7,6,7],[3,5,4,5,5,9],[3,4,4,6],[3,5,5,5,5,5],[4,5,4,4,6],[5,8,6,8]];
beginnings.forEach(([hook,prior,back,demo,limit,reach,support,returnTo,only],i)=>{
 const l=L(i+1);
 Object.assign(l,{investigation:1,big:l.question,care:hook,hook,prior,back,demo,limit,reach,support,returnTo,only,minutes:times[i]});
});
const stop=[3,3,2,3,2,3,3,2];
for(const l of window.crossing){
 const n=l.number;
 if(n>8)l.minutes=l.minutes.map((v,i)=>v+Object.values(keys).filter(k=>k.n===n&&k.i===i).reduce((t,k)=>t+1+k.steps.length,0)+(n===24&&i===2?3:0));
 l.breaks=({1:[3,5],4:[3,5],6:[3,5]})[n]||[stop[n-1]||(n===19?1:2)];
 l.breakAt='Suggested pauses after '+l.breaks.map(j=>'page '+j+' (“'+l.pages[l.readingOrder?.[j-1]??j-1].title+'”)').join(' and ')+'.';
}
// Staff can see a thread across all six investigations before opening any single part.
function progression(){
 const rows=[
  ['Hebrew','Start with a hum. Follow the sounds through a root and into a new sentence.',[
   '7–8 · Follow mayim from the right. Point to both forms of mem.',
   '9–12 · Cross a space. Supply just the sounds of mem, shin and resh. Distinguish the reading guide from the meaning.',
   '13–16 · Recover the sounds before seeing the key. Decide which repair changes a recording.',
   '18 · Trace the three consonants inside the psalm. Find the ending that tells whom the angels guard.',
   '21 · At Babel, hold the consonants still and change one vowel mark. Read each result back into the story.',
   '26, 28 · Reject the wrong family for Isaiah’s reply. Recover the ending that names the volunteer.',
   '30, 36–37 · Locate kaf, tav, bet in a verb and document. Compare a change of sound with the two shapes of mem. Recover final mem beside aleph.',
   '39, 42, 44 · Retrieve the guard word, distinguish ayin from resh and locate the hearing family with only the Hebrew type.'
  ],'Write שְׁלָחֵנִי and לִשְׁמָרְךָ on separate slips. Shuffle them. Which one includes the speaker? Cover just the evidence. What is left?'],
  ['Greek','Follow a sound into a dictionary and take a possible meaning back into the sentence.',[
   '2, 5–8 · Find a hum in mu. Trace phōnē from a shepherd to an instrument. Choose a sense and explain what helped.',
   '9–12 · Change the order of mu and alpha to direct an actor. Pick out the two betas in a title.',
   '15–16 · Set logos in type. Mark stress and choose a form of sigma by position.',
   '17–18 · Look up logon under logos. Test “account” in the steward’s story. Find the person in Luke’s quotation.',
   '21, 23–24 · Set se in capitals. Meet phōnē again in the wilderness. Recover the steward’s dictionary heading.',
   '28 · Repair a lowercase line from John. Use mou to identify the owner of the voice and se to find the person guarded.',
   '33–37 · Rebuild phōnē. Read graphō. Use phōtos to test the t in photo-. Follow pi from the passage to the bag entry.',
   '43–44 · Identify kappa and upsilon, read ου together, recover akouō from a participle and name the action an editor lost.'
  ],'Offer λόγον and φωνῆς without their headings. Ask for the headings first. Then give the manager and shepherd scenes. Ask what the letters settled and what the scene settled.'],
  ['Latin','Test a family resemblance against a record, then use it to interpret an unfamiliar word.',[
   '1, 3–4, 8 · Check sign against signal and sine. Name the stirrup. Test what bi- counts when the base changes.',
   '12 · Compare a copied title, Rabbi, with the translator’s explanation, Magister.',
   '15 · Choose a passage from John. Check the printed form and compare one sign with several.',
   '19–20 · Locate te and serv in a translation. Test conserve against the history of preserve. Find a doer in servātor.',
   '23–24 · Test what audible can tell us about an audience. Recover the listener in audītor.',
   '27–28 · Track mit and miss through a window experiment and a dispatch. Decide which miss belongs.',
   '29–35 · Track scrib and script across actions, people and records. Check an older form against a current use.',
   '38–44 · Compare portāre, portus and porta. Defend a replacement branch. Recover audīre to distinguish possibility from action.'
  ],'Offer emission and missed. Ask for a prediction. Supply histories for both words. What would the student file under mittere, and which entry settles it?']
 ];
 return '<h3>How the three languages grow</h3>'+p('The numbers are parts. Read down one language to see what returns. Use the last question at a later meeting, before opening a guide. Ask the learner to point, say or write what settled the question.')+
 '<div class="wwRecords wwPaths">'+rows.map(([name,aim,steps,check])=>path(name,p(aim)+'<ul>'+steps.map(step=>'<li>'+step+'</li>').join('')+'</ul><b>Try it later</b>'+p(check))).join('')+'</div>'+
 p('For a paper reference, use My Word Journal to print a study sheet or a blank quiz for one language. After Parts 10, 16 and 26, invite students to redraw the letter shapes on a blank sheet before comparing them with the printed guide.');
 function p(s){return '<p>'+s+'</p>'}
}
const returnGuide=n=>({
 6:'Choose the Greek heading again in Part 23.',12:'Trace Greek word endings in Part 16.',16:'Set σε in capitals in Part 21. Restore a final sigma in Part 28.',18:'Match the Greek person to Latin in Part 19 and to a different Hebrew person in Part 26.',19:'Follow another sending word in Part 27.',21:'Set another final sigma in Part 28.',23:'Find whose voice it is in Part 28.',26:'Use the names in Part 28 to separate the sender from recipients.',27:'Test a deceptive relative in Part 28.'
})[n]||'';
// New entries are offered only after the relevant discovery.
terms.push(
 ['headword','terms','headword','The form at the head of a dictionary entry.','Look up walked under walk. Try the same move with φωνῆς.'],
 ['beta','alphabet','Β β','Beta represents b in this classroom reading.','Find the two neighboring betas in ῥαββί.'],
 ['account','el','λόγον','A form of λόγος. In Luke 16:2 an account is demanded.','Compare the sense in John 1:1. Check the setting before choosing an English word.','logos · logon','logon'],
 ['te','la','tē','You, as the person being guarded in the Latin of Luke 4:10.','Look for te after conservent. Most editions omit the length mark here.','tay'],
 ['se','el','σε','You, the person guarded in Luke 4:10.','A separate word comes after διαφυλάξαι.','seh','seword'],
 ['keepyou','he','לִשְׁמָרְךָ','To guard you in Psalm 91:11.','The family letters shin, mem, resh are inside. The suffix carries “you.”','lish-mor-KHAH','protect'],
 ['kaf','letters','כ ך','Kaf and its final form.','The end of לִשְׁמָרְךָ uses final kaf with a vowel. The letter by itself has no fixed translation.'],
 ['greekguard','el','διαφυλάξαι σε','To guard you in Luke 4:10.','Compare the two words with the single written form in the Hebrew psalm.','dee-ah-foo-LAHK-sigh seh','greekguard'],
 ['conserve','latin','conserve','Protect something from harm or waste.','From Latin conservāre. Look for serv- in preserve.'],
 ['audience','latin','audience','People listening to or watching a performance.','Follow audience and audible back to Latin audīre. What proves that a listener understood?'],
 ['volunteer','he','שְׁלָחֵנִי','Send me in Isaiah 6:8.','The ending gives “me.” The form of the verb helps us hear a request.','shuh-lah-KHAY-nee','volunteer'],
 ['mission','latin','mission','An assignment or purpose given to someone.','Trace the sending in Latin missio back to mittere. The verb in “miss a target” has a different history.']
);
offers.w18p20=['','root keepyou kaf se greekguard'];
offers.w26p0=['','het lamed heletter shalach'];
for(const [id,extra] of Object.entries({flute:'phone polysemy headword',w12p0:'rho beta',w17p10:'account',w19p0:'te',w19p10:'conserve',w23p20:'audience',w26p10:'volunteer',w28p0:'mission',w28p10:'tau mou sigma'})){
 const a=offers[id]??=['',''];a[1]=(a[1]+' '+extra).trim();
}

// A student chooses a source. No new navigation or network request is required.
const john=vatican.replace('lucam','ioannem');
desk(12,0,'twoReaders','The visitor brought a Latin copy',
 '<p>The same conversation appears in the Latin '+ref(john,'John 1:38')+'. The translator supplies an explanation too. Follow the type from the left.</p><div class="wPlate" lang="la">Rabbi … Magister<small>rab-bee · mah-GIS-ter · hard g as in go</small></div>',
 [['Latin','Which Latin printing carries over the double letter in the title?',['Magister','Rabbi'],1,'Look for two b’s in the spelling. Compare ββ with bb.','The Latin line preserves <i>Rabbi</i> and explains it with <i>Magister</i>, a teacher. A reader could need both.']]);
teach(12,'Compare the title and its explanation in the Latin translation.');
{
 const p=P(15,2);
 const key='sourceSlip',title='A printer with two Latin pages',routes=[
  ['John 2:18',john,'Quod signum ostendis nobis','Which sign do you show us?',1],
  ['John 2:23',john,'videntes signa eius','seeing his signs',0]
 ];
 models[key]={title,route:['src0','form1'],decision:true,use(d,x){
   if(d.seen.includes('done'))return;
   if(d.source==null){if(/^src[01]$/.test(x))d.source=Number(x.at(-1));return}
   if(!/^form[01]$/.test(x))return;
   const i=Number(x.at(-1));d.first??=[i];d.miss=routes[d.source]?.[4]!==i;
   if(d.miss)d.retried=true;
   else {d.seen=['done'];d.finished=new Date().toISOString()}
 },view(d){
   const src=routes[d.source],intro='<div class="over">'+title+'</div><p>Greek has a dictionary form. Does the Latin word you found on the cabin door always look the same on a printed page? Pick one piece of evidence. The other will be yours to compare.</p>';
   const version=r=>path(ref(r[1],r[0])+' · Latin','<p lang="la">'+r[2]+'</p><small>'+r[3]+'</small>');
   if(!src)return intro+'<div class="wKeys">'+routes.map((r,j)=>'<button type="button" class="wKey" data-use="src'+j+'">'+r[0]+'</button>').join('')+'</div>';
   if(!d.seen.includes('done'))return intro+version(src)+'<div class="wwTrial" tabindex="-1"><p>Which form on your page should you look up under <i>signum</i>?</p><div class="wKeys"><button class="wKey" type="button" data-use="form0">signa</button><button class="wKey" type="button" data-use="form1">signum</button></div>'+(d.miss?'<p class="rethink" role="alert">Match the exact ending on the Latin page you chose. Does it finish with a or um?</p>':'')+'</div>';
   return '<div class="over">'+title+'</div>'+pair(...routes.map(version))+'<p role="status" class="wwTrial" tabindex="-1">✓ Your page gave <i>'+['signa','signum'][src[4]]+'</i>. Here <i>signum</i> names one sign, <i>signa</i> more than one. A word can change its form and still belong under the same dictionary heading.</p>';
 }};
 p.body+='<div class="trylab wBench wwDesk" data-lab="sourceSlip"></div>';
 p.need.push([key,['done'],'Choose a Latin source and find the printed form that belongs under signum.']);
 keys[key]={n:15,i:2,title,steps:[['Latin']],answer:d=>routes[d.source]?.[4]};
 L(15).minutes[2]+=3;L(12).minutes[0]+=2;
 teach(15,'Find one or several signs in a Latin source you choose.');
}
terms.push(['magister','la','magister','Teacher or master.','John 1:38 uses this word to explain Rabbi to a Latin reader.','mah-GIS-ter']);
offers.w12p0[1]+=' magister';
offers.w15p20[1]+=' signum';
add(17,2,'<div data-past="w17p0" data-caption="Your first proposal" class="echo"></div>');

// Teach the connection where it becomes useful. Keep the object of the
// investigation in view, especially on pages with more than one activity.
L(4).returnTo+=' In the heron activity, recall the asterisk from Part 1 and compare foot and father with Latin relatives.';
L(8).goals[0]='Test a code, then use word order to tell who followed whom.';
L(8).lens+=' Grammar gives us ways of combining familiar words to say something new.';
L(1).big='When does a sound become a message?';
L(6).goals.splice(1,1);
L(3).goals.push('Use the shape of a tiny ear bone to remember its Latin name.');
L(9).prior='You can follow the letters of map in English. The two reading directions from Parts 6 and 7 are demonstrated again.';
L(17).prior='Recall the Greek word you set in type and the two meanings of tongue. Both dictionary entries are supplied.';
L(12).demo='Find both Greek betas before naming them. Compare two ways of carrying the title into Latin. Separate the Hebrew consonants, the spoken guide and the meaning.';
L(14).demo='Move the upper dot and listen. Turn over a separate card for final mem. Change only one feature per repair.';
L(15).demo='Choose a headword from two entries. Set each Greek letter in reading order. Then compare an inflected Latin word with the form seen at the cabin.';
L(17).demo='Change the return date, then the promise. Compare the same dictionary heading in two Greek passages. Try a new sense of keep on a candle.';
L(19).demo='Match the people in Greek and Latin. Isolate serv inside the action. Follow two histories back to the same verb and use different English verbs for the two jobs.';
L(20).demo='Compare keeper with colder, then sort the jobs of the two endings. Pair a Latin title with the English one before editing a news heading.';
L(23).demo='Compare two beats with one. Move from a Greek cry to a Latin term for hearing. Set the meter above the threshold and ask what the empty seats establish.';
L(26).demo='Distinguish het from he. Compare the second consonant in two entries, find all three root letters in Isaiah and isolate the volunteer’s ending.';
L(27).demo='Read the short histories, separate mit from miss and move ten units of light through a window. Change reflection while holding transmission fixed.';
L(15).back='Retrieve mu, then follow the Latin sign from the cabin into a new passage.';
L(17).quiet='Which word would you like to investigate for yourself? What would you look at first? You can keep a question here even if you have no answer yet.';
L(18).prior='Recover shin, mem and resh from the sound key. The scribe introduced marks. We teach two of their names here. We supply the whole phrases and reading guides.';
L(18).demo='Restore sh-m-r. Trace it through the psalm, then use a partial translation to identify the person protected.';
L(18).limit='Luke reports a quotation in Greek. The psalm is in Hebrew. Comparing these lines cannot establish exactly which text a speaker used.';
L(18).lens+=' One attached ending in the psalm corresponds to a separate word in Luke. Both keep the person in view.';
L(19).lens+=' The little Latin word te identifies the person protected. The stem serv inside conservent was the clue we tested against the English histories.';
L(21).lens+=' At Babel the mark under shin changes a vowel. The dot over the letter guides the consonant.';
L(24).lens+=' The ending in audītor builds a noun. The ending in called places an action in the past.';
L(28).lens+=' A small piece can tell us who. In the earlier passages a Hebrew ending identified the volunteer, a Greek word identified the person guarded and a Latin ending helped name a listener.';
L(19).back='Recover the separate Greek word for “you” from the quotation.';
L(19).limit='The Nova Vulgata is a Latin translation. The ancient history of the English verbs is a separate question.';
L(21).demo='Trade shin and sin, change just a vowel in the Babel text and then find epsilon in a short Greek word.';
L(24).demo='Use the two pieces of audītor, mark the rehearsal script and try one with three different verbs.';
L(26).limit='A Hebrew root identifies a family. A change of vowels can accompany an attached ending. Reading the whole form is necessary to distinguish request from report.';
L(26).lens+=' Compare the ending for “me” with the ending for “you” in the psalm.';
L(28).demo='Move only, route cards, then recover three people from a mixed group of slips before writing the dispatch.';
L(28).quiet='If a reader kept just one word you sent, which one would you hope they remembered? Which word do you want to go looking for next?';
P(15,2).body=P(15,2).body.replace('<div class="trylab wBench wwDesk" data-lab="sourceSlip"></div>','');
P(15,2).body='<div class="trylab wBench wwDesk" data-lab="sourceSlip"></div><p>In Latin, the ending told you whether the writer meant one sign or several. In Greek, what tells the reader which syllable to stress?</p>'+P(15,2).body;
P(18,0).body=P(18,0).body.replace('A look-alike can fool us.', 'Before you build the word, check the two corners in the type case.');
L(18).support+=' Cover the letters outside shin, mem and resh before revealing what the smaller pieces do.';
P(18,1).after='<p>Look at what remains. On the right '+he('לִ')+' begins this form with the idea of “to.” At the far left, cover the last letter, final kaf, and its vowel mark. You can still point to the three letters for “guard.” Which part of “to guard you” might be hiding under your finger?</p>';
P(18,2).after='<p>Three sources will help us. The psalm is Hebrew. Luke records a quotation in Greek. Next we will open a Latin translation of Luke. The comparison cannot tell us exactly which copy a speaker had.</p>'+P(18,2).after;
P(19,2).tasks[0].q+=' Cite the Latin verb behind conserve.';
guides.w19p20[1]=P(19,2).tasks[0].q;
guides.w19p20[2].push(['Latin source',/serv[aā]re/i]);
P(21,0).body=P(21,0).body.replace('<div class="trylab wBench wwDesk" data-lab="babel">','<p>Keep that English sound in mind. You have already seen one Hebrew letter that spells it.</p><div class="trylab wBench wwDesk" data-lab="babel">');
P(21,0).after+='<p>Back in English, a sound engineer can move just one sound in <i>ship</i>. How many printed letters will she need to touch?</p>';
{
 const p=P(21,2);
 const sounds=p.body.slice(p.body.indexOf('<div class="sounds">'),p.body.indexOf('First, try a quick transfer.'));
 const greek=p.body.slice(0,p.body.indexOf('<div class="sounds">'));
 const hebrew=p.body.slice(p.body.indexOf('<div class="trylab wBench" data-lab="bench21x2"'));
 p.body='<p>You separated three Hebrew letters by their roofs. Can you recover their sounds? Try before turning back.</p>'+hebrew+
   '<p>Now a familiar Greek word has two sounds. Which mark spells the vowel?</p>'+greek+
   '<p>In the Greek word, two letters gave us two sounds. In English, will four letters always give you four sounds? Try the actor’s two takes.</p>'+sounds.trim()+'</p>';
}
P(27,0).after=P(27,0).after.replace('The spelling miss in this word has a different history from “miss the bus.”','Open a question for the post office. Could the same letters in “miss the bus” belong to this family? We’ll need the history to decide.');
P(22,0).body=P(22,0).body.replace(/<div class="sounds"><button[^>]+data-clip="packed".*?<\/div>/,'');
P(22,0).after+=play('packed','Check packed')+play('loved','Check loved');
P(23,1).body=P(23,1).body.replace('<p>Latin <i>audīre','<p>Someone calls. Could anyone hear? The Greek helped us name the voice. A Latin verb helps us question the listener.</p><p>Latin <i>audīre');
P(23,2).body=P(23,2).body.replace('Try the two base words','Count what reaches your ear, then think about what it means to listen. Try the two base words');
P(26,1).body=P(26,1).body.replace('<div class="trylab wBench wwDesk" data-lab="otherFamily"></div>','').replace('<p>Find the three shared','<div class="trylab wBench wwDesk" data-lab="otherFamily"></div><p>Find the three shared');
P(28,1).body=P(28,1).body.replace('<div class="trylab wBench wwDesk" data-lab="lastLetter">','<p>Who sent a message, and who received it? Look first for the speaker’s own clue in John. Then return to the cards to see what the receiving desk can prove.</p><div class="trylab wBench wwDesk" data-lab="lastLetter">');
P(28,2).body=P(28,2).body.replace('Your five new messages','Back at the post office, your five new messages');
const wordUrls={
  1:['sine','asterisk','star','Proto-Indo-European'],4:['foot','father'],5:['homophone'],19:['conserve','preserve'],23:['audience','audible'],24:['audit','auditor','spectator'],27:['transmission','transmit'],28:['mission','miss']
};
const cite=(n,label,url)=>{if(!L(n).refs.some(r=>r.url===url))L(n).refs.push({label,url})};
for(const n of [1,8])cite(n,'How we share words and grammar · Essentials of Linguistics','https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/chapter/1-1-what-even-is-language/');
for(const n of [1,4])cite(n,'Reconstructing words · University of British Columbia, p. 10','https://blogs.ubc.ca/laurelbrinton/files/2020/11/Introduction-to-Historical-Linguistics.pdf#page=10');
for(const [n,words] of Object.entries(wordUrls))for(const word of words)cite(n,'History · '+word,'https://www.etymonline.com/word/'+word);
for(const n of [12,15])cite(n,'Latin · John '+(n===12?'1:38':'2:18, 23'),john);
for(const n of [18,19])cite(n,'Latin · Luke 4:10',vatican);
for(const n of [6,15,17,23,24]){
 cite(n,'Greek lexicon · phōnē','https://biblehub.com/greek/5456.htm');
 cite(n,'Greek lexicon · logos','https://biblehub.com/greek/3056.htm');
}
for(const [n,label,id] of [[17,'Luke 16:2','luke/16-2'],[18,'Psalm 91:11','psalms/91-11'],[18,'Luke 4:10','luke/4-10'],[21,'Genesis 11:4','genesis/11-4'],[21,'Genesis 11:7','genesis/11-7'],[23,'Mark 1:3','mark/1-3'],[24,'Luke 16:2','luke/16-2'],[26,'Isaiah 6:8','isaiah/6-8'],[28,'John 10:27','john/10-27']])cite(n,label,'https://biblehub.com/text/'+id+'.htm');
for(const [key,meta] of Object.entries(keys)){
 const m=models[key];if(m.aim)continue;
 const plain=t=>t.replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim();
 m.aim=key==='sourceSlip'?'Student selects John 2:18 or 2:23. Check the exact printed form, then distinguish signum from signa.':meta.steps.map(([lang,q,options,a,hint])=>lang+' · '+plain(q)+' → '+plain(options[a])+'　If stuck, '+plain(hint).replace(/^./,v=>v.toLowerCase())).join(' ');
}
// Keep the first missing activity in the same order as the student's page.
for(const l of window.crossing)for(const p of l.pages){
 const index=k=>p.body.indexOf('data-lab="'+k+'"');
 p.need.sort(([a],[b])=>index(a)-index(b));
}
// New work uses the new wording. A saved submission retains its original question.
const earlier={
 w14p0:'Which observation could help a reader hear the difference?',
 w19p20:'Use observe and preserve to write two captions. Mark the shared base and defend each choice with an action.',
 w9p20:'Write her two starting instructions. Which sign follows the space in Hebrew?',
 w17p0:'What did keep ask you to do with the stone? Would your definition work for keeping the promise too? Explain why or why not.',
 w17p20:'Rewrite the sentence without kept. Then tell the illustrator which words make the drawer scene wrong.',
 w18p20:'Name the three Hebrew root letters in order. Explain what “keep” means in the quotation and why the Greek print looks different.',
 w20p20:'Give Eli a defensible English job title built from print. Which Latin form names a preserver? Explain what the locked card cannot prove.',
 w24p20:'Give the actor the three ending sounds in order, with a reason for each. Make a doer noun from wash. How is its job different from washed?',
 w25p20:'Write a sign with one of those words. Explain what un- does in your sign and how the other word differs.',
 w27p20:'Mark the prefix and base in transmit and transmission. Write a science caption that corrects the advertisement without guessing what happened to the other units.',
 w28p20:'Earlier dispatch with Fir · Write the exact order with the three names. Then write a separate report limited to the stamp. Explain the job of one limiting word and what remains unknown.'
};
function original(t,w){
 return w.models?.wordsEdition?.v!==1||w.models?.wordsEdition?.older?.includes(t.id);
}
function wording(t,w){
 return original(t,w)&&earlier[t.id]?earlier[t.id]:t.q;
}
function choices(t,w){
 return t.id==='w12p0'&&original(t,w)?['The repeated beta',...t.choices.slice(1)]:t.choices;
}
const prompts={
 1:['Latin','A new label resembles sign. Which dictionary clue supports a shared history?',['It starts with s.','It also descends from signum.','It rhymes with mine.'],1,'A record connecting the spellings checks the proposed relationship.'],
 2:['Greek','A new recording starts with a sustained hum. Which Greek letter can represent it?',['μ','α','σ'],0,'Mu supplies the hum. The name of the letter has an extra vowel.'],
 3:['Latin','Which Latin name belongs to the stirrup-shaped bone in the middle ear?',['incus','malleus','stapes'],2,'Stapes means stirrup. Incus means anvil. Malleus means hammer.'],
 4:['Latin','Two languages are printed on the same side of a ticket. Which base in the label identifies what comes in twos?',['later-','lingu-','labi-'],1,'Lingua can mean language. We are counting languages on the ticket.'],
 5:['Greek','Why could pear and pair be called homophones in a speaker’s English?',['Both words have four letters.','The speaker uses the same sound for both words.','The speaker learned them at the same time.'],1,'Homo- and phon- point to sameness of sound in this example.'],
 6:['Greek','A text describes a trumpet. The copy reads φωνή. Which reading best fits an ordinary report of its notes?',['Sound','A person’s voice','A spoken promise'],0,'The instrument makes a sound. A story might give it a human voice.'],
 7:['Hebrew','A practice group begins with mem and closes with the same hum. Which print uses the right ending?',['ממ','םמ','מם'],2,'The closing mem at the left has a closed outline.'],
 8:['Greek','An editor needs the Greek word for the sound itself in τῆς φωνῆς μου. Which one is it?',['μου','φωνῆς','τῆς'],1,'The word that begins with phi carries the sound clue. Mu begins the word for my.'],
 9:['Hebrew','On a fresh strip מר רר, which sign begins the group after the gap?',['mu','mem','resh'],2,'Keep moving left across the gap. The group you reach begins with resh.'],
 10:['Hebrew','A guide reads “r, sh, m.” Which letter would your pencil put down first?',['ר','שׁ','מ'],0,'Resh gives r. It would be on the right.'],
 11:['Greek','A silent clip goes from a closed hum to ah and back to the hum. Which practice strip fits?',['αμα','μαμ','μμα'],1,'Mu at each edge, alpha in the middle.'],
 12:['Latin','A visitor knows the title Rabbi but asks for the word for teacher in the Latin line. Which slip helps?',['signum','Rabbi','Magister'],2,'Magister explains the title.'],
 13:['Hebrew','Which practice strip has an extra vowel guide BELOW the first consonant?',['שׁר','שר','שָׁר'],2,'Begin on the right. A dot above shin and a vowel mark below it do different jobs.'],
 14:['Hebrew','Which two shapes give the same hum, one inside a word and one at its end?',['שׁ and שׂ','מ and ם','ר and ד'],1,'Mem changes shape at a word ending. Its consonant stays /m/.'],
 15:['Latin','A second page reads “haec signa” (these signs). Where would you look up signa?',['signum','audīre','labium'],0,'The ending changes when several signs are in view.'],
 16:['Greek','In a lowercase practice line, which repair fixes both edges?',['ςος','σος','σοσ'],1,'Use ordinary sigma at the beginning and final sigma at the end.'],
 17:['Greek','A file marked λόγον contains an explanation of a steward’s expenses. Which dictionary entry would you try?',['φωνή · sound','λόγος · account','μου · my'],1,'Look for λογ-. The surrounding evidence favors an account.'],
 18:['Hebrew','Your editor marked only שׁמר inside לִשְׁמָרְךָ. Which further part carries “you”?',['ךָ','לִ','שׁ'],0,'Look past resh at the end of the word, on the left.'],
 19:['Latin','In the Latin line ut conservent te, which piece corresponds to Greek σε?',['ut','conservent','te'],2,'Te identifies the person protected.'],
 20:['Latin','Which label could go on a name badge for the person guarding an archive?',['servāre','servātor','signum'],1,'The -tor ending helps name a doer.'],
 22:['Greek','Try the last-sound test on the Greek word σε. Which sound comes last?',['s','eh','sh'],1,'The final epsilon is a vowel in our reading. The sigma hisses at the beginning.'],
 23:['Greek','The printed line has φωνὴ. A cry comes from offstage. Which word would you look up?',['λόγος','σε','φωνή'],2,'The accent leans the other way but the letters agree. The context suggests a voice.'],
 24:['Latin','A new entry says spectāre means to watch. Which label would you try for a person who watches?',['spectātor','spectāre','spectāte'],0,'The same Latin ending that marks a listener in audītor names a watcher in spectātor. Check its history under spectator in Field notes.'],
 21:['Hebrew','What would you need to change to turn שֵׁם (name) into שָׁם (there)?',['Move the top dot','Change the mark below shin','Use an open mem'],1,'The two lower dots give way to qamats. The consonants stay the same.'],
 25:['English','In which note does un- tell someone to reverse an action?',['The ladder is unsteady.','Unclip the strap.','The time is uncertain.'],1,'Unclip asks you to undo the fastening. Unsteady and uncertain describe qualities.'],
 26:['Hebrew','Compare שָׁמַר and שְׁלָחֵנִי. Which consonant follows shin in the request?',['mem','resh','lamed'],2,'The tall lamed starts to distinguish the family for sending.'],
 27:['Latin','A file groups transmission with mission. Which earlier verb justifies the connection?',['mittere','servāre','audīre'],0,'Both histories have the idea of sending.'],
 28:['Greek','A copied line gives τῆς φωνῆς μου. Which token identifies the owner of the voice?',['τῆς','φωνῆς','μου'],2,'Mou gives “my” here. The dictionary heading for the voice itself is φωνή.']
};
function probe(n,w){
 const item=prompts[n];
 if(!item||w.models?.wordsEdition?.v!==1)return;
 const [language,q,options,key,why]=item;return {language,q,options,key,why};
}

// Optional reminders for explanations. Only the teacher evaluates the argument.
const anchors=[
 [/hebrew|greek|right|left|mem|resh|mu\b|[מרμ]/i,'point to a starting edge or name a sign'],
 [/mem|shin|resh/i,'name the three letters in order'],
 [/mah|ah|ma\b|lip|open|hum|close|greek|hebrew|mem|mu\b|[מרμα]/i,'include a sound or movement from a take'],
 [/sha|mar|sh\b|kept|keep|guard|right|left|Hebrew|heavier|stress|guide/i,'use a piece from the label'],
 [/\bbat[s]?\b|\bbet[s]?\b|fly|flew|wing|swing|swung|score|animal|tool|vowel/i,'include a restored word or a clue from the damaged page'],
 [/shin|\bsin\b|dot|mem|hum|right|left|sh\b|[שׁמם]/iu,'identify a dot, sound or letter'],
 [/omicron|circle|accent|stress|stroke|logo|gamma|lambda|syllable|beat|[λογς]/i,'name a mark, letter or beat in the type'],
 [/sigma|dot|shin|capital|final|lowercase|[σςש]/iu,'refer to one of the two repairs'],
 [/flame|burn|dawn|candle|drawer|alight|light|lit\b|wick|morn|night|fire/i,'include a detail from the candle scene'],
 [/shin|mem|resh|sh-m-r|guard|protect|angel|psalm|hebrew|greek|suffix|[שמרσ]/i,'name a consonant or a clue in the quotation'],
 [/serv|curat|crack|road|seal|measur|photo|damag|map/i,'use one of the two verbs or a recorded action'],
 [/print|eli\b|lock|guard|serv|key|secret|invit|headlin/i,'use the job title or a detail from the story'],
 [/thin|tin\b|teeth|tongue|air|digraph|\bth\b|hiss|breath|stop|release/i,'refer to a sound or movement from the takes'],
 [/jump|play|voic|buzz|vowel|vibrat|\b[ptd]\b/i,'give a base word or a final sound'],
 [/fold|hum|hear|beat|syllab|aud|listen|underst|vibrat|voic/i,'use a verb or hearing clue from the log'],
 [/call|lift|look|wash|judg|need|beat|syllab|voic|vibrat|\b[td]\b/i,'mark one of the actor’s words or sounds'],
 [/un-?tie|un-?safe|knot|rope|danger|land|boat|dock|bind|warn|reverse/i,'quote a sign or describe the action it changes'],
 [/shin|lamed|het|send|sent|ask|volunt|histori|request|longer|shorter|[שלח]/i,'name the letters or one of the speakers’ actions'],
 [/trans|mit|miss|four|\b4|unit|light|reflect|absorb|pane/i,'mention a word part or a measurement'],
 [/oak|elm|ash\b|fir\b|cedar|resend|recei|stamp|dispatch/i,'name a message or a detail from the stamp']
];
function soundKey(v){
 const a=(v||'').toLowerCase().match(/[a-z]+/g)||[];
 const six=a.filter(x=>/^(mem|m+|shin|sh+|resh|r+)$/.test(x)).map(x=>x.replace(/^m+$/,'m').replace(/^sh+$/,'sh').replace(/^r+$/,'r'));
 return six.join(' ')==='mem m shin sh resh r';
}
function format(t,v){
 if(t.id==='w10p20'&&soundKey(v)&&(v.match(/[\p{L}\p{N}]+/gu)||[]).length<8)return 'Sound key — '+v.trim();
 return v;
}
function checkWriting(t,v){
 const first={
   memo:[/east|west|cross|wait|walker|knock|signal|tap|bridge/i,'refer to a signal, direction or the action of a group'],
   engineer:[/mail|bail|air|nose|nasal|lip|mouth|hum|palate|pressure|block|hold|release/i,'describe what moves or where air can go'],
   field:[/wing|fold|butterfly|side|mirror|symmetr|halves|half|line up|match|middle|outline|spot/i,'describe a feature of the drawing or your fold test'],
   voice:[/sheep|flock|shepherd|voice|follow|phon|φων|φω|call|hear|word family|greek/i,'point to one clue in the verse or the Greek family'],
   twowords:[/\bm\b|mu\b|mem|hum|same|water|dictionar|mean|translat|letter|sound|[μמ]/i,'name a shared sound or explain how you would verify a meaning'],
   fix:[/pause|space|timing|tap|knock|second|gap|separate|wait|come|boundary|stop|clap|beat|count|break|[|●]/i,'show where a listener can separate messages'],
   finalsignal:[/tap|knock|hear|heard|sound|code|signal|key|rule|door|pattern/i,'include an observation from the door or a rule for the signal'],
   finalair:[/air|ear|mouth|lips?|nose|nasal|pressure|wave|vibrat|palate|particle/i,'include one physical detail of the crossing'],
   finalidea:[/animal|bear|mare|english|recogn|meaning|underst|picture|sound|word|languag|learn|horse/i,'connect the call to a word or the listener’s action']
 }[t.id];
 if(first&&v?.trim()&&!first[0].test(v))return 'Give your reader a clue from the investigation. Please '+first[1]+'.';
 const n=Number(t.id.match(/^w(\d+)p20$/)?.[1]);
 if(!n||!v?.trim())return '';
 const [rx,hint]=anchors[n-9];
 if(!rx.test(v))return 'Help your reader check this against the evidence. Please '+hint+'.';
 if(n===10&&!soundKey(v))return 'Use English letters in name–sound pairs, like “beta b”. Give each of the three names immediately followed by its consonant. Start at the right of the strip.';

 return '';
}
function confirmed(lesson,w){
 const details=[];
 for(const [id,meta] of Object.entries(keys)){
   if(meta.n!==lesson.number)continue;
   const d=w.models?.[id];
   if(!d?.seen?.includes('done'))continue;
   meta.steps.forEach(([language,,,answer],i)=>{
     if(!['Hebrew','Latin','Greek'].includes(language))return;
     const expected=meta.answer?meta.answer(d):answer;
     const choice=d.first?.[i];
     if(!Number.isInteger(choice)||!Number.isInteger(expected))return;
     const plain=value=>String(value||'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
     const opts=id==='sourceSlip'?['signa','signum']:meta.steps[i][2];
     if(!opts[choice]||!opts[expected])return;
     const evidence=plain(opts[choice])+(choice!==expected?' → '+plain(opts[expected]):'');
     const task=id==='sourceSlip'?'Which form appears in this passage?':plain(meta.steps[i][1]);
     details.push({task,evidence,id:id+':'+i,language,part:meta.n,action:meta.title+(meta.steps.length>1?' · '+(i+1):'')+(id==='sourceSlip'?' · John 2:'+(d.source?'23':'18'):''),first:choice===expected,at:Date.parse(d.finished)||null});
   });
 }
 for(const [id,language,action] of [
   ['greek','Greek','Follow the letters of phōnē'],['hebrew','Hebrew','Follow the letters of mayim'],
   ['bench18x0','Hebrew','Set shin, mem, resh'],
   ['bench9x1','Hebrew','Read across the gap'],['bench11x2','Greek','Compose two sound groups'],
   ['bench14x1','Hebrew','Recognize the closing form'],['bench15x1','Greek','Set the word in type'],
   ['bench16x1','Greek','Place sigma'],['bench18x1','Hebrew','Select shin, mem, resh'],
   ['bench18x2','Hebrew','Restore the two vowel marks'],['bench21x2','Hebrew','Distinguish similar letters'],
   ['bench26x1','Hebrew','Select shin, lamed, het']
 ]){
   const d=w.models?.[id];
   const need=lesson.pages.flatMap(p=>p.need).find(row=>row[0]===id);
   if(!need||!need[1].every(x=>d?.seen?.includes(x)))continue;
   details.push({id,language,part:lesson.number,action,first:null,help:!!(d.retried||d.usedCue),at:Date.parse(d.finished)||null});
 }
 return details;
}
return {keys,desk,progression,wording,choices,returnGuide,probe,confirmed,checkWriting,format};
})();
