// The story, teaching, practice and feedback for the first exploration.
// Use these for the relationship being taught. Leave story, dialogue and
// short explanations in prose. Inputs are authored lesson HTML only.
window.studyText={
  compare:(...pairs)=>'<div class="wwCompare">'+pairs.map(([head,body])=>'<section><h3>'+head+'</h3>'+body+'</section>').join('')+'</div>',
  steps:(...items)=>'<ol class="wwSteps">'+items.map(t=>'<li>'+t+'</li>').join('')+'</ol>',
  rows:(...pairs)=>'<dl class="wwRows">'+pairs.map(([head,body])=>'<div><dt>'+head+'</dt><dd>'+body+'</dd></div>').join('')+'</dl>',
  next:t=>'<p class="wwNext"><strong>On the next page</strong> '+t+'</p>',
  // In the ear model the bone's base faces right. A quarter turn puts it
  // directly under the two arms, like the tread of the riding stirrup.
  stirrupPair:(turn=false)=>`
    <div class="wwStirrups${turn?' wwTurnable':''}">
      <figure>
        <svg viewBox="0 0 160 146" role="img" aria-label="A stirrup hangs from a leather strap. Two curved sides meet a flat step for a foot." xmlns="http://www.w3.org/2000/svg">
          <ellipse cx="80" cy="133" rx="58" ry="5" fill="#e8e3d5"/>
          <g stroke="#29554d" stroke-width="2.4" stroke-linejoin="round">
            <path d="M62 38V25Q62 20 68 20H92Q98 20 98 25V38" fill="none" stroke-width="6"/>
            <path d="M70 2H90V22Q90 28 86 28H74Q70 28 70 22Z" fill="#a35e39" stroke="#73462e"/>
            <path d="M74 3V21M86 3V21" stroke="#f8d29d" stroke-width="1.4" stroke-dasharray="3 3"/>
            <path d="M25 118C26 81 38 52 57 38Q64 33 72 33H88Q96 33 103 38C122 52 134 81 135 118H125C123 89 114 62 96 48Q90 43 80 43Q70 43 64 48C46 62 37 89 35 118Z" fill="#8daea1"/>
            <path d="M29 112Q35 56 63 40M98 40Q125 57 131 111" stroke="#edf6eb" stroke-width="2" fill="none"/>
            <path d="M21 117L31 111H129L139 117Z" fill="#ffe4af" stroke="#8f5b2e"/>
            <rect x="21" y="117" width="118" height="10" rx="3" fill="#ce8e43" stroke="#835025"/>
            <path d="M29 120H131" stroke="#ffe6b7" stroke-width="1.7"/>
          </g>
        </svg>
        <figcaption>Rider’s stirrup</figcaption>
      </figure>
      <figure>
        <svg viewBox="0 0 160 146" role="img" aria-label="Enlarged middle-ear bone with a rounded head, two slender arms and a flat base." xmlns="http://www.w3.org/2000/svg">
          <g class="wwEarBone" stroke="#865a32" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round">
            <path d="M73 27Q75 38 62 49C43 65 34 89 29 113L41 117C45 93 55 71 70 59Q81 49 90 59C107 78 111 98 115 116L130 114C125 78 105 58 93 45Q85 36 88 25Z" fill="#e9be84"/>
            <path d="M34 107Q43 69 66 51M86 44Q113 67 121 105" fill="none" stroke="#fff3cf" stroke-width="3.6"/>
            <path d="M69 29C64 24 65 16 70 13C78 8 91 10 95 18C98 24 92 30 84 32Q75 35 69 29Z" fill="#e9c390"/>
            <path d="M71 20Q75 12 87 16" fill="none" stroke="#fff6d6" stroke-width="4"/>
            <path d="M22 115Q27 109 42 111Q75 116 116 110Q138 108 139 119C137 126 104 128 78 127C47 128 14 126 22 115Z" fill="#ce8e43"/>
            <path d="M28 117C48 115 62 123 106 117L130 115" stroke="#ffe6b7" stroke-width="3.4" fill="none"/>
          </g>
        </svg>
        <figcaption>Ear bone, enlarged</figcaption>
      </figure>
      ${turn?`<details><summary><span>Turn the bone upright</span><span>Turn it back</span></summary>
        <p>Trace the two sides of each shape down to the gold base. A rider’s foot rests on one. The other presses on a tiny opening into the inner ear.</p></details>`:''}
    </div>`
};
window.crossing=(()=>{
  const {compare,steps,rows,next,stirrupPair}=window.studyText;
  const sound=(key,label=key)=>`<button type="button" data-clip="${key}" class="listen"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20"><path fill="currentColor" d="M2 7h3l5-4v14l-5-4H2z"/><path fill="none" stroke="currentColor" stroke-width="1.5" d="M12 6q5 4 0 8m3-11q7 7 0 14"/></svg>${label}</button>`;
  const sounds=(...a)=>`<div class="sounds">${a.map(k=>Array.isArray(k)?sound(...k):sound(k)).join('')}</div>`;
  const lines=(title,body)=>`<section class="inset"><div class="over">${title}</div>${body}</section>`;
  const extra=(title,t)=>`<details class="closer"><summary>${title}</summary>${t}</details>`;
  const pair=(x,y)=>`<div class="twins"><div>${x}</div><div>${y}</div></div>`;
  const knocks=n=>`<div class="tapbox" data-pattern="${n}"></div>`;
  const past=(id,label='Your earlier thought')=>`<div class="echo" data-past="${id}" data-caption="${label}"></div>`;
  const lab=(id)=>`<div class="trylab" data-lab="${id}"></div>`;
  const word=(name,form,guide,clip,lang='en')=>`<div class="specimen"><span class="over">${name}</span><b lang="${lang}" dir="${lang==='he'?'rtl':'ltr'}">${form}</b><span dir="ltr">${guide}</span>${clip?sound(clip,'Hear it'):''}</div>`;
  const read=(id,q,choices,answer,tip,why)=>({id,q,choices,answer,tip,why});
  const guess=(id,q,choices,why)=>read(id,q,choices,null,[],why);
  const write=(id,q,help,words,why)=>({id,q,help,words,why});
  const page=(title,body,tasks,after='',need=[])=>({title,body,tasks,after,need});
  const sources=(...list)=>list.map(([label,url])=>({label,url}));
  const lex=(term,entry=term)=>[term,'https://www.etymonline.com/word/'+entry];
  const lips=['How linguists describe consonants','https://pressbooks.pub/essentialsoflinguistics/chapter/2-7-classifying-consonants/'];
  const contrast=['How sounds contrast','https://pressbooks.pub/essentialsoflinguistics/chapter/4-2-phonemes-and-contrast/'];
  const john='https://www.churchofjesuschrist.org/study/scriptures/nt/john/10?lang=eng&id=p27#p27';
  const book=[
  {
    title:'An everyday code', question:'Can two knocks ask for help?',
    goals:['Separate what you hear from what you think it means.','Find out how a private idea becomes a shared convention.'],
    lens:'An observation reports what you notice. An inference is a conclusion you draw. A key pairs signals with meanings. A convention takes hold as people learn and use it. In word histories an asterisk can mark a form reconstructed from evidence.',
    rubric:'Look for two possible causes. In the note, east waits and west crosses because their keys differ. Ask how both groups could show they understand the same rule. A learner should also distinguish a surviving Latin form from a proposed earlier one.',
    quiet:'Whose small signal can you recognize across a crowded room? How did you come to understand each other? You might record a word or a look that has become precious to you.',
    refs:sources(['Latin signum · Dickinson College','https://dcc.dickinson.edu/latin-core/signvm'],lex('sign'),lex('signal')),
    pages:[
      page('Two knocks in the dusk',`
      <figure class="vista"><img src="/student/cabin.webp" alt="Across a footbridge a single cabin glows in the dusk."></figure>
      <p>How could a sound in one person’s mouth become an idea in another person’s mind? We’ll start with a puzzle you can solve without speaking a word.</p><p>It’s getting dark. Your brother left a few minutes ago to check the footbridge. You’re alone in the cabin when you hear this at the door.</p>${knocks('2')}
      <p>Wait a moment before you decide what to do. What did you picture on the other side?</p>`,
      [write('start','What do you think happened? What makes you think so?','Try “I think … because …” A guess is welcome.',4,'Hold on to your first thought. We’ll come back to it at the end.'),
       write('alt','What else could make those same sounds?','Imagine a different reason for the knocks.',3,'If the same sounds fit both stories, what could you know for certain?')],
      `<p>You may already have imagined someone’s face and decided whether to open the door. Let’s find out how much of that picture came from the sounds themselves.</p>`),
      page('What could a recorder prove?',`
      ${past('start','Your first explanation')}${past('alt','Another possibility')}<p>A recorder was running beside the door. Someone who knows nothing about the bridge plays it back.</p>${knocks('2')}
      <p>Two listeners disagree. One says your brother has come home. The other says a loose shutter is striking the wall. Treat the recording as your only evidence.</p>`,
      [read('observe','Which detail could both listeners check on the recording alone?',['My brother wants to come in.','There are two short sounds close together.','The wind moved a shutter.'],1,['A voice could help identify a person. Did you hear one?','','That is a plausible cause. Could another cause make those sounds?'],'You counted the sounds without needing to know who made them.')],
      `<p><b>Observation</b> is what you notice directly. An <b>inference</b> is the explanation you work out from clues. The fact that your brother went outside makes the first explanation reasonable. A gust of wind could make you reconsider it.</p>
      <p>An accidental knock can give us information. A sender can also use a knock deliberately to carry a message. Let’s give the sender a way to be understood.</p>`),
      page('Two doors, one recording',`
      <p>The watchman left a different <b>key</b> at each cabin. Think of the key on a map. It pairs a mark with what it stands for.</p>
      ${rows(['One dot','One knock.'],['One row','A pattern of knocks and the message it carries.'])}
      <p>Open both cabin keys. Listen to the knocks and find the matching row in each one.</p>
      ${lab('cabins')}`,
      [read('keys','The watchman knocks twice at each door. Who will send help?',['Both households','Only Pine','Only Cedar'],2,['Check the two-knock row in each key.','Pine reads two as “All well.” Which door uses the other key?',''],'Cedar sends help. Pine hears an all-clear. A visitor who missed both agreements has good reason to ask.')],
      `<p>You kept the sound the same and changed the rule. The listener’s action changed. Even the dots on this page needed a key. You had to learn that each dot stood for a knock.</p>
      <p>A <b>convention</b> is a way of doing or understanding something that people share. Suppose you decide tonight that two knocks mean “bring a blanket.” Who else knows that yet?</p>
      <p>At first, only you. You could tell someone. But how did you learn hundreds of words before you could read a single key? Tomorrow morning at the cabin, try learning one that way.</p>`,
      [['cabins',['pine','cedar'],'Try both cabin keys so you can compare them.']]),
      page('A mark on the door',`
      <p>Now look at what your brother left on the door beside the lantern. He drew the first thing and wrote the second.</p>
      ${pair('<svg width="47" height="60" viewBox="0 0 60 80" role="img" aria-label="Drawing of a flame"><path d="M26 76C-5 67 0 36 15 25Q12 38 22 42Q40 20 28 2Q55 16 49 45L57 38Q63 68 39 76Q48 57 33 45Q32 54 23 59Q18 67 26 76" fill="#ad4827"/></svg>','<strong class="largeword">FIRE</strong>')}
      <p>Imagine a friend who recognizes flames but has never learned English. You each say what you see in your own language.</p>`,
      [read('picture','Which claim would you trust?',['The drawing tells both of us exactly how to pronounce fire.','We could recognize the same thing and say different words.','The word FIRE would sound the same in every language.'],1,['Could an English speaker also call it “a flame”?','','Which language’s reading rules would a visitor use?'],'A drawing can resemble a flame. It leaves your choice of word open. An English reader can use the written letters and a learned spelling pattern to recover a particular word.')],
      `<p>A <b>sign</b> stands for something. A drawing may look like fire. To tell whether it means “campfires allowed” or “fire danger,” you still need to know how people use it.</p>
      <p>Your shopping list says <b>MIP</b>. Can you picture the thing you need even when it’s out of sight?</p>
      <p>Words can do that in speech and in signed languages. Writing can carry those words to a reader long after the person who used them has left.</p>
      <p>Look again at the word <i>sign</i>. One of its letters makes no sound. What might it still tell your eyes?</p>`),
      page('What does the silent g remember?',`
      <p>Say <i>sign</i> and <i>signal</i>. Where do you hear a hard g, as in <i>go</i>? Look at their shared spelling. Now meet an older relative.</p>
      ${word('Latin · read from the left','<u>s</u>ignum','SING-noom · a sign or signal','signum','la')}
      <p>The g is silent in <i>sign</i>. You hear it in <i>signal</i>. Are the two really related? Would you trust your eyes or your ears if they disagreed?</p>
      <p>A word’s <b>etymology</b> (eh-tuh-MOL-uh-jee) is the history of where it came from and how it changed.</p>
      <p>Begin with the English word on each card and follow it back to Latin. Say <i>sine</i> like <i>sign</i>.</p>`,
      [read('sign','Suppose you discover another similar spelling. What would establish a family connection?',['The same first letter','An older spelling that looks close','A record tracing how each word developed'],2,['Lots of words begin with s.','A similarity gives you a question to investigate. What evidence would answer it?',''],'Resemblance gives you a question. Etymology gives you a way to investigate it.')],
      `<p><b>Now read forward in time.</b> These are the main stops on the two journeys.</p>
      <div class="wordpaths"><p><b>Latin</b> <i>signum</i> · <b>Old French</b> <i>signe</i> · <b>English</b> <i>sign</i></p>
      <p><b>Latin</b> <i>signum</i> … <i>signāle</i> · <b>Old French</b> <i>signal</i> · <b>English</b> <i>signal</i></p></div>
      <p>If we spelled <i>sign</i> as <i>sine</i>, your ears might never notice. Your eyes would lose a clue to its family. That silent g still has a job.</p>
      <p>At the cabins you needed a key for two knocks. In a dictionary you needed one for a tiny star. What happens when two groups each have a key, and both are sure theirs is right?</p>`),
      page('Leave a note for the next watchman',`
      <h2>Can you help the walkers?</h2><p>At the bridge the taps carry two new messages. Each end has its own key.</p>
      ${compare(['East end','One tap · cross<br>Two taps · wait'],['West end','One tap · wait<br>Two taps · cross'])}${knocks('2')}
      <p>A new watchman sends this recording to both ends. He is startled to see the walkers do different things.</p>
      ${steps('Read the two keys and replay the taps if you like.','Choose one key both groups could use.','Design a test everyone can try on dry land. What would the watchman see if both groups understood?')}`,
      [write('memo','Explain what the east walkers do, what the west walkers do and why their actions differ.','Include your shared key and how you would test it. You can start with “Here’s what happened …”',10,'Read your note as the watchman. Could you run the test without asking the writer for help?')],
      `<p><b>Compare your explanation.</b> East waits and west crosses. Both groups followed the rules they knew. Either key could work if everyone using the bridge learned it.</p>
      <p><b>One possible test</b></p>
      ${steps('Try one tap for “wait” and two for “cross.” Give both groups cards saying WAIT and CROSS.','Send the signals in a mixed order. Can the groups show the right card each time without seeing each other?','Let a walker send a message back. Can they use the rule in both directions?')}
      <p>One shared key is useful on this bridge. Your family can still have words a visitor would need to learn.</p>
      <p>And language lets you do something more. You can put familiar words together to say something no one has ever said to you.</p>`)
    ]
  },
  {
    title:'Across the bridge',question:'Can one sound change a whole scene?',
    goals:['Make a reader picture two different scenes by changing one action.','Separate the sound at the start of a word from the name of its letter.'],
    // Keep saved page numbers stable, including the writing page used for teacher revisions.
    readingOrder:[0,1,3,2],
    lens:'The first sound in mare or bear changes the word a listener recognizes. The rest of the sentence can stay exactly the same.',
    rubric:'Look for actions or sensory details that let a reader infer a different scene, even without the animal names. Accept plausible alternatives.',
    quiet:'Can you remember a word someone spoke that changed what you pictured or what you did?',
    refs:sources(contrast),
    pages:[
      page('A voice from the far bank',`
      <p>The next evening you’re on the porch, trying to make out a shape through the mist. Your brother calls to you. Listen once with your eyes closed if you like.</p>
      ${sounds(['first','Hear the first call'])}${extra('Read the call instead','<p>“There’s a mare standing beside the bridge.”</p>')}
      <p>A <b>mare</b> is an adult female horse. Imagine you know the animals that live on this farm. What small detail might you notice first?</p>`,
      [write('image','Give us one detail from the picture in your mind.','What moved? What color, texture or sound did you imagine?',3,'Keep your detail in mind for the next call.')],
      '<p>The speaker never gave a coat color, a particular movement or a sound made by the animal. Notice how much a single word invited you to supply.</p>'),
      page('Did your hand move?',`
      <p>Your hand rests on the latch, the little bar that keeps the door shut. The voice calls again. Would you still open the door?</p>
      ${sounds(['first','First call'],['second','Second call'])}
      ${extra('Read both calls','<p>“There’s a mare standing beside the bridge.”</p><p>“There’s a bear standing beside the bridge.”</p>')}
      ${past('image','Your first picture')}`,
      [read('switch','Which change is small enough to account for the entire difference in the spoken sentences?',['One starting sound changed.','One whole word was added.','The ending of the animal’s name changed.'],0,['','Try counting the words in the transcripts.','Stretch the part of each word that rhymes with air. Is it different?'],'Only the first sound of one word changed. You may have pictured a different animal, changed your plans or both.')],
      `<figure class="diptych"><img src="/student/banks.webp" alt="The same footbridge with a mare in one scene and a bear in the other."><figcaption>One difference in the call. Two possible evenings.</figcaption></figure><p>There’s no animal in this room. Yet one sound may have changed what you wanted to do with your hand. Hold on to that moment. You’re going to write it.</p>`),
      page('Where does the change begin?',`
      <p>Two endings at one door. How small was the sound that made you change the story? Try stretching the beginning of just the two animal names, <i>mare</i> and <i>bear</i>. Which sound can you hold? You can listen instead.</p>
      <p class="wwRule">When a symbol sits between slashes <strong>/ /</strong>, try its <b>sound</b>. A letter’s name can include an extra sound, like the vowel “ee.”</p>
      ${compare(['<em>m</em>are','<p><b>/m/</b> · Close your lips and hum. Keep it going for two seconds.</p>'+sounds(['mare','Hear mare'],['m','Just the hum'])+'<p><strong>Letter name</strong> · “em” starts with a vowel. Drop that vowel to get the hum.</p>'],
       ['<em>b</em>ear','<p><b>/b/</b> · Start with closed lips. Listen for the brief burst at the start of both words.</p>'+sounds(['bear','Hear bear'],['boot','Hear boot'])+'<p><strong>Letter name</strong> · “bee” ends with a vowel. Leave off the “ee.”</p>'])}`,
      [read('isolate','You want the beginning of mare to last two seconds. What do you hold?',['The whole letter name em','A steady hum with lips together','The part that sounds like air'],1,['The letter name starts with a vowel. Drop that vowel.','','That part belongs to both words. Find what changes.'],'You can hold /m/ without adding a vowel. Listen to what happens when you try to hold the start of bear. We’ll investigate why shortly.')],
      `<p>Look at <i>mare</i> and <i>bear</i>. The spellings differ in several places. In these recordings, only the first sound changes.</p><p>Both sounds begin with closed lips. How can a hum keep reaching someone across the bridge when your mouth is shut?</p>`),
      page('Write the moment at the latch',`
      <p>A writer can make you infer a change without announcing it. Try this example from another scene.</p>
      ${lines('Same porch, different visitor','<p>“I set out a second glass of lemonade.”</p><p>“I slid the bolt across as quietly as I could.”</p>')}
      <p>Both lines could mean “someone arrived.” The lemonade suggests a welcome. The quiet bolt suggests caution. Let your reader infer how you feel from a single action.</p>
      ${past('image','A detail you might use')}${sounds(['first','First call'],['second','Second call'])}
      ${extra('Read both calls','<p>First · “There’s a mare standing beside the bridge.”</p><p>Second · “There’s a bear standing beside the bridge.”</p>')}
      <p class="wwRule">Finish “I put my hand on the latch and …” once for each call. Leave out the animals’ names.</p>`,
      [write('line1','After the first call, what does the narrator do?','Give the reader one specific action or detail.',4,'Look for something your reader can picture.'),write('line2','After the second call, how does the action change?','Let a different gesture, sound or object carry the change.',4,'Try reading the lines in reverse order. Can another reader tell which call belongs to each?')],
      `<p><b>One possible pair</b></p><p>“… reached for the halter on the peg.”</p><p>“… eased it down and drew my little sister away from the window.”</p><p>The recording gives you the animal. The actions are your own invention. Find the detail in each line that would let a reader tell the two evenings apart.</p>`)
    ]
  },
  {
    title:'The air we share',question:'If both lips close, where does the air go?',
    goals:['Trace a call from a vibration to a nerve signal.','Find the source of the buzz in your voice.','Tell the release of /b/ from the vowel that follows it.'],
    lens:'Place is where airflow is shaped. Manner is how it is shaped. For /m/, air leaves through the nose. For /b/, pressure builds briefly behind closed lips before release.',
    rubric:'Look for closed lips in both, an open nasal route for /m/ and interruption then release for /b/.',
    quiet:'Choose a sound in the room. How far back can you follow it to its source? What do you notice when you listen on purpose?',
    refs:sources(['How we hear · NIDCD','https://www.nidcd.nih.gov/health/how-do-we-hear'],['Voice and speech · NIDCD','https://www.nidcd.nih.gov/news/multimedia/how-does-human-body-produce-voice-and-speech-text-version'],['Hair cells and the auditory nerve · NCBI','https://www.ncbi.nlm.nih.gov/books/NBK540992/'],['Latin names of the ear bones · Texas Tech','https://anatomy.ttuhscep.edu/anatomytables/bones_alpha.html'],['Stops and their release · Stanford Phonetics','https://stanford.edu/class/linguist205/index_files/Handout%2010%20-%20Source%20Filter%20of%20Obstruents.pdf#page=3'],['Sound · OpenStax Physics','https://openstax.org/books/college-physics-2e/pages/17-1-sound'],lips,['Speech anatomy · Essentials of Linguistics, 2e','https://ecampusontario.pressbooks.pub/essentialsoflinguistics2/open/download?type=pdf#page=117']),
    pages:[
      page('Did his breath cross the bridge?',`
      <p>Go back to the call from the far bank. A friend thinks the air that was in your brother’s lungs had to travel all the way into your ear. How could we test that idea?</p>
      <p>Press play or move the slider. The model magnifies the motion of air.</p>
      ${steps('Follow the <b>copper dot</b>. Use the mark beneath it to remember where it started.','Play again. This time follow the <b>crowded patch</b>. Which one made the trip?')}
      ${lab('wave')}`,
      [read('particle','After the crowded patch reaches the far end, where is the copper dot?',['At the listener’s ear','Near its starting mark','Gone from the row'],1,['Watch the little mark under the dot as you drag back and forth.','','The dot stays in the model. Track its color.'],'The crowding moved along the row. Each dot shifted only a little around its own position.')],
      `<p>A vibration makes tiny changes in air pressure. These travel outward as a <b>sound wave</b>. Particles move back and forth, nudging their neighbors. The sound can reach you long before a breeze could carry anyone’s breath that far.</p>
      <p>Follow the call into your ear. Where does motion become an electrical signal?</p>
      <p class="cue">Play one stage, then take as long as you like to read. Choose <b>Next stage</b> when ready. <b>Play all</b> runs the full journey.</p>
      ${sounds(['mare','Hear “mare” again'])}
      <div data-z-model="hearing"></div>
      <h2>A stirrup in your ear?</h2>
      <p>Remember the mare by the bridge? A rider rests a foot in a <b>stirrup</b> that hangs from the saddle. Compare it with the last bone in the <b>Bones</b> stage of the model.</p>
      ${stirrupPair(true)}
      <p>The bone has two slender arms and a flat base. Its Latin name, <i lang="la">stapes</i>, means “stirrup.” All three middle-ear bones have names that give clues to their shapes.</p>
      ${rows(['<b lang="la">malleus</b>','<strong>Hammer</strong> · Its handle touches the eardrum.'],['<b lang="la">incus</b>','<strong>Anvil</strong> · Think of the block a blacksmith hammers on.'],['<b lang="la">stapes</b>','<strong>Stirrup</strong> · Its flat base presses on the oval window.'])}
      ${next('Where did the buzz in your brother’s voice begin? You’ll make a prediction about your own hum, then test it.')}`,
      [['wave',['moved'],'Play the model or move its slider to follow the copper dot.']]),
      page('Find the instrument',`
      <p>We reached the listener’s ear. Now stand beside the speaker. Listen to the beginning of <i>moon</i>. Before you try the experiment, predict where the buzz starts.</p>
      ${sounds(['m','Hum'],['moon','Hum into moon'])}`,
      [guess('buzz','Where would you investigate the source of the buzz first?',['At the lips','Inside the throat','On the tip of the tongue'],'Test your prediction by changing just one thing at a time.')],
      `<h2>Can you keep the buzz when your lips part?</h2>
      <p>If comfortable, rest a fingertip lightly on the front of your throat. Never press or hold your breath. You can use the observations instead.</p>
      ${steps('Breathe out quietly. Notice what you feel.','Hum an easy “mmmm.” What changed?','Open to “ah” in the same breath. Can the buzz continue?')}
      ${extra('Compare with an observer','<p>In the quiet breath there was very little vibration. I felt a buzz in my throat during the hum. It continued as I opened my lips for “ah.”</p>')}
      <p>The continuing buzz points us toward the throat. Let’s look inside.</p>
      ${rows(['Where?','The <b>larynx</b>, or voice box, sits at the top of your windpipe.'],['What moves?','Two small bands of tissue inside it are your <b>vocal folds</b>.'],['What do we call it?','Their vibration during speech is called <b>voicing</b>.'])}
      <p>Compare <b>Quiet breath</b>, <b>Hum /m/</b> and <b>Say “ah”</b>. Watch the folds in the circle. Replay a stage to follow the lips.</p>
      <div data-z-model="voice"></div>
      ${compare(['Vowel','<p>For “ah,” the path through the mouth is fairly open.</p>'],['Consonant','<p>For a <b>consonant</b>, the path narrows or closes somewhere. For /m/ your lips meet.</p>'])}
      ${next('Your lips are together. Find out where the air escapes.')}`),
      page('A door inside your mouth',`
      <p>Hum /m/ gently with your hand just below your nose. Then try <i>boot</i>. Can you make the very first sound of <i>boot</i> last as long as the hum?</p>${sounds(['m','Hum /m/'],['boot','Hear “boot”'])}
      <p>The <b>soft palate</b> is the movable part at the back of the roof of your mouth. Compare <b>1</b> and <b>2</b>. The lips stay together. Watch the little flap behind the tongue.</p>
      <p>Stop at <b>3</b>. It is the little burst when your lips part. Can you hold that burst? Try <b>4</b>. The sound you can hold now is the vowel.</p>
      ${lab('mouth')}
      <p>Listen to the whole word, then just the vowel from that same recording. Try <i>bah</i> too. You can hold “ah” in <i>bah</i> just as you can hold “oo” in <i>boot</i>.</p>
      ${sounds(['boot','Whole word · boot'],['oo','Just the vowel · oo'])}
      <div class="z-wrap" data-z-check="mouth"></div>`,
      [read('route','Your lips are sealed. Which change lets the hum continue?',['Raise the soft palate to close the nose route.','Lower the soft palate to open the nose route.','Open the lips to release the pressure.'],1,['Close both exits and air cannot keep flowing out.','','The next vowel can start then, but you’ve ended the closed-lip hum.'],'Air can keep leaving through the nose while the lips touch. That makes /m/ a nasal consonant.')],
      `<p>For <b>/b/</b>, the soft palate rises and the lips close. Pressure builds briefly. This kind of consonant is a <b>stop</b>.</p>
      ${compare(['3 · The burst','<p>When the lips part, the pressure escapes. That brief instant is the <b>release</b>.</p>'],['4 · The vowel','<p>In <i>boot</i> you can stretch “oo.” In <i>bah</i> you can stretch “ah.” Both follow the burst.</p>'])}
      ${rows(['<b>Place</b> · Where?','Both sounds begin with your lips together.'],['<b>Manner</b> · How?','Air escapes through the nose during /m/. For /b/ it stops briefly, then escapes through the lips.'])}`,
      [['mouth',['hum','close','open','oo'],'Compare hum, seal, release and the following vowel.']]),
      page('The hidden first frame',`
      ${sounds('mail','bail')}<p>A film shows only a speaker’s lips. The first still picture shows both lips touching. The next frame is missing.</p>
      ${pair('<b>mail</b><br>Letters in a bag','<b>bail</b><br>Scoop water out of a boat')}
      <p>Decide what the still picture can prove. A sound engineer can also measure whether air leaves through the nose. Explain how that information would help.</p>`,
      [read('frame','Which words still fit that first picture?',['Only mail','Only bail','Both'],2,['Try forming b without releasing it yet.','Check how your lips meet to hum.',''],'A photograph can show lip closure. It leaves the internal air route uncertain.'),
      write('engineer','Explain how the air moves at the start of mail and bail. Why can you sustain just one of those starting sounds?','Describe the lips, the way out through the nose and the release.',12,'Trace each route in your explanation. Did the reader learn where the air went?')],
      `<p><b>Compare with the engineer.</b> My lips touch in both scenes.</p>${compare(['Mail','The nasal route stays open. Air keeps moving and the hum continues.'],['Bail','The nasal route closes. Pressure builds until my lips part. A brief release leads into the vowel.'])}<p>Think how much turns on that little change inside your mouth. Someone who expected you to rescue a boat might be mystified to receive a stack of letters.</p>`)
    ]
  },
  {
    title:'A name for two lips',question:'Can your mouth help you read Latin?',
    goals:['Use place, manner and voicing to compare consonants.','Use bi- to work out what comes in twos. Test a claim about bilateral symmetry.','Discover how one word can carry two related meanings.'],
    lens:'Bi- means two. The base tells us what to count. Bilabial involves two lips. In bilateral symmetry, we compare two sides to see how well they mirror each other. Bilingual involves two languages. Polysemy means one word has several related senses.',
    rubric:'Look for bilingual on the order form. In the explanation of bilateral symmetry, does the student distinguish the two sides from the mirror match? Can you reproduce the fold and see what outlines they compared?',
    quiet:'Which ordinary thing could you name more precisely now? What can you see once you know what to look for?',
    refs:sources(lips,['Latin labium · Lewis & Short','https://atlas.perseus.tufts.edu/dictionaries/entry/urn%3Acite2%3Ascaife-viewer%3Adictionary-entries.atlas_v1%3Alat.ls.perseus-eng2-n25492/'],['Bilabial · Cambridge','https://dictionary.cambridge.org/pronunciation/english/bilabial'],lex('bilateral'),['Animal symmetry and the butterfly · OpenStax','https://openstax.org/books/biology/pages/27-2-features-used-to-classify-animals'],['Bilateral · American Heritage','https://ahdictionary.com/word/search.html?q=bilateral'],lex('biped'),lex('bifocal'),lex('bilingual'),['Two senses of tongue · Cambridge','https://dictionary.cambridge.org/dictionary/english/tongue'],['Polysemy · Oxford Research Encyclopedia','https://academic.oup.com/edited-volume/61882/chapter/547669971']),
    pages:[
      page('A family you can feel',`
      <p>Say each word slowly, or use the observation cards. Find the three beginnings that require the same pair of moving parts. Don’t let the sound of the whole word fool you.</p>
      ${sounds('map','pin','fish','boot')}
      ${extra('Observation cards','<p><b>map</b> · two lips meet, nasal air continues<br><b>pin</b> · two lips meet and release<br><b>fish</b> · upper teeth approach the lower lip<br><b>boot</b> · two lips meet and release</p>')}`,
      [read('outsider','Which beginning uses a different place?',['pin','map','fish','boot'],2,['Both lips meet even though you may feel a puff.','Nasal airflow describes manner. Check the lips.','','Start the b again. Which parts touch?'],'At the beginning of fish your upper teeth and lower lip approach each other. For /m/, /p/ and /b/, both lips meet.')],
      `<p>Could we name the group so precisely that someone who knew the name would know just where to look?</p>`),
      page('Invent the definition first',`
      ${word('Latin · left to right','<u>l</u>abium','LAH-bee-oom · lip','labium','la')}
      <p>English borrows pieces from other languages to make technical words. Start with <i>bicycle</i>. What comes in twos? The wheels.</p>
      ${rows(['<b>Prefix</b>','A piece in front. The Latin prefix <b>bi-</b> gives you the count, two.'],['<b>Base</b>','The piece carrying the main idea. In this new word about speech, look for the part that tells you what to count.'])}
      <p>Open all three pieces. Try putting their meanings together before choosing your answer.</p>${lab('parts')}${sounds(['bilabial','bilabial · by-LAY-bee-uhl'])}`,
      [read('bilabial','What should a bilabial consonant require?',['Two separate sounds','Both lips','Two syllables'],1,['Which piece names the body part?','','You can make /m/ on its own. What does labi- contribute?'],'Bi- counts the lips involved in making one sound.')],
      `${rows(['<b>Bi-</b>','Two.'],['<b>labi-</b>','Lip. The base comes from Latin <i>labium</i>.'],['<b>-al</b>','Relating to. This ending is a <b>suffix</b>, a piece attached after a base.'])}<p>A <b>bilabial</b> consonant uses both lips. Does naming the place tell you everything about a sound?</p>${sounds(['both','Say it with me'])}`,
      [['parts',['two','lip','al'],'Open all three word parts to read the clues.']]),
      page('What did you change this time?',`
      <p>Repeat <i>fan</i> and <i>van</i>. Stretch the first sounds, “ffff” and “vvvv.” Notice the same gentle narrowing by the teeth and lower lip. This is a different place from the one you just named.</p>
      ${sounds('fan','van')}
      ${extra('What an observer found','<p>Air can keep hissing through the small gap for both. The observer feels a buzz in the throat during vvvv. That buzz fades during ffff.</p>')}
      <p>Think back to your hum. Name the feature that changes when the buzz switches on.</p>`,
      [read('voicing','Which feature distinguishes /f/ from /v/ here?',['Place · which parts come together','Manner · how the air escapes','Voicing · vibration of the vocal folds'],2,['The teeth and lower lip stay in place.','The same narrow gap lets air through for both.',''],'The same place and manner can produce two different consonants. In a usual sustained /v/ the vocal folds vibrate. In /f/ they don’t.')],
      `<p><i>Bilabial</i> tells you where to look. To tell two sounds apart, you may also need to check how the air moves and whether the vocal folds vibrate.</p>${next('Test what two word parts can tell you about a butterfly. What will you still have to check on the drawing?')}`),
      page('A word in a field notebook',`
      <p>A naturalist at the bridge hands you a folded page. Across the top she has written <b>bilateral symmetry</b>. Underneath is a drawing. Before you open it, compare her first word with one you already know.</p>
      <div class="z-bond" role="group" aria-label="Compare the middle of each word"><span>bi<b>labi</b>al</span><span>bi<b>later</b>al</span></div>
      <p>Say both words. Which part changed? If <i>labi-</i> gave you lips, what might <i>later-</i> give you?</p>
      ${sounds(['bilabial','bilabial · by-LAY-bee-uhl'],['bilateral','bilateral · by-LAT-er-uhl'])}
      ${lines('Two clues','<p>The Latin noun <i>latus</i> means “side.” In its form <i>lateris</i>, you can see the base <b>later-</b>. Try a <i>lateral</i> step. You move to the side.</p><p>For <b>symmetry</b>, think of a mirror. Hold your hands out side by side, palms down, thumbs touching. Notice how the shapes face opposite ways. Bring your palms together as if you were closing a book. Which fingers meet?</p>')}`,
      [read('biology','Which drawing would fit the whole label, “bilateral symmetry”?',['Two sides that mirror each other','Two mouths on one animal','Two creatures living side by side'],0,['','The base for lips was labi-. Which base do you see here?','You found a pair. What does symmetry ask about the two sides of one animal?'],'Bilateral tells us to look at two sides. Symmetry adds something we can test. Do the sides mirror each other?')],
      `<p>Open the notebook. The naturalist drew one butterfly. Follow the dotted line from the head down the middle of the body. Predict where the tip of the left wing will land. Then choose <b>Fold along the middle</b>.</p>${lab('wing')}
      <p>Just as each fingertip meets its partner, one wing tip lands on the other. Trace the rest of the edge with your eye. One outline covers the other. That is evidence of <b>bilateral symmetry</b> in this drawing.</p>
      <p>In a living animal we imagine a flat slice, called a <b>plane</b>, through the body. The left and right halves have roughly mirror-image shapes. A nick in one wing can leave that overall body plan intact.</p>
      <p>The watchman likes the drawing. He wants to put it beside the bridge so visitors can identify the butterfly.</p>`),
      page('How many tongues do you have?',`
      <p>“Could you label our butterfly in two tongues?” the watchman asks. “English and Spanish.”</p>
      <p>You have one tongue. Could you speak in two? Look at the two meanings of the Latin word <i>lingua</i>. Then use the same trick you used in the field notebook.</p>
      ${lines('The printer’s box of word parts','<p><b>bi-</b> · two<br><b>labi-</b> · lip<br><b>later-</b> · side<br><b>lingu-</b> · from Latin <i>lingua</i> (LING-gwah), tongue or language<br><b>-al</b> · relating to</p>')}
      <p>For <i>bilateral</i>, you counted sides. This time you’re counting languages. Keep <b>bi-</b> and <b>-al</b>. Swap in the middle piece that names what you need two of.</p>`,
      [write('makeword','Finish the order for the printer. “Please make our sign …”','Just the completed word, without spaces or hyphens.',1,'You built bilingual (by-LING-gwuhl). A bilingual sign gives its message in two languages.'),
       read('tongue','“I bit my tongue.” “I heard a greeting in my mother tongue.” How are these uses connected?',['A part of the body used for speech can also name a language.','Both speakers have an injury.','The second speaker has two tongues.'],0,['','What did the second person hear?','Count the languages on the sign. Did anyone need an extra body part?'],'The same word has two related senses. In the second sentence, tongue means a language.')],
      `<p>We call this <b>polysemy</b> (PAH-li-see-mee). One word has several related meanings. Both English <i>tongue</i> and Latin <i>lingua</i> make this connection.</p>${rows(['Bite my tongue','The verb <i>bite</i> points to a body part.'],['A greeting in my mother tongue','The greeting points to a language.'])}
       <p>The printer asks, “So I need to print on both sides?” Give your answer, then open the sign to check.</p>
       ${extra('Open the printed sign','<div class="z-proof"><div data-print-wing></div><strong>Butterfly</strong><strong lang="es">Mariposa</strong></div><p>One side can hold both <i>butterfly</i> and <i lang="es">mariposa</i>. The butterfly shows <b>bilateral symmetry</b> because its two halves mirror each other. The label is <b>bilingual</b> because it gives the name in two languages.</p>')}`),
      page('Will the rule travel?',`
      <p>The naturalist is adding a heron to her trail guide. She asks you to check two captions before the guide goes to print.</p>
      <p><b>The heron.</b> In <b>bifocal</b> lenses, <i>focal</i> refers to focusing. In <b>biped</b>, the Latin base <b>ped-</b> means “foot.” Find the word that tells you what the heron stands on.</p>`,
      [read('biped','A heron walks on two feet. Which word classifies it by the way it walks?',['Bifocal','Biped','Bilabial'],1,['That base points to focus.','','That base names the two lips. Which one means foot?'],'A biped walks on two feet. Bi- still means two. Ped- tells you what to count.'),
      write('field','The butterfly caption says, “This butterfly shows bilateral symmetry because it has two kinds of spots.” Imagine erasing every spot. How could you still test the drawing for bilateral symmetry?','Explain what bi- counts in bilateral. Describe where you would fold the drawing and what would need to line up.',10,'In bilateral, bi- counts two sides. Symmetry tells us how they must match. Even with every spot erased, we can test whether the left and right outlines mirror each other.')],
      `<p><b>Try your test on plain wings.</b> Choose <b>Fold along the middle</b>. Watch the top and bottom edges of the wings. You can bring the spots back and try again.</p>${lab('plainwing')}
      <p><b>One possible caption.</b> “This butterfly shows bilateral symmetry. Fold the drawing down the center of its body, from head to tail. The left and right wing outlines line up like mirror images.”</p>
      <p>Suppose the artist drew one wing half as long as the other. We would still have two sides, but the outlines would no longer match. Now you know why the naturalist needed both words.</p>
      <p>So far, changing one piece of a written word has changed what you picture. How small a change could do that in a word you hear?</p>`)
    ]
  },
  {
    title:'A word on a single sound',question:'How little can you change and still get a new word?',
    goals:['Find a contrast by ear, even when spelling misleads you.','Build a new pair and defend it with two meanings.'],
    lens:'A phoneme is a sound category that can distinguish words in a language. A minimal pair differs by one sound in the same position. Homophones sound alike.',
    rubric:'Look for two real words differing by one sound in the student’s variety of English. Require the changed position and two distinct meanings.',
    quiet:'What pair of words in a language or accent you know would you like someone to help you investigate?',
    refs:sources(contrast,lex('phoneme'),lex('homophone')),
    pages:[
      page('A one-change experiment',`
      <p>We changed the key and held the knocks steady. Now we’ll hold the end of a word steady and change only the beginning. Think of your lips at the cabin door.</p>${sounds('mat','bat','cap')}
      <p>Here are two possible trials. Say each pair slowly. Compare the first sound, the vowel and the ending.</p>`,
      [read('pair','Which trial changes only the first sound?',['mat → cap','mat → bat'],1,['Check the last sound too. Would your tongue make t or would your lips make p?',''],'Mat and bat keep the same vowel and final /t/. The beginning changes from /m/ to /b/.')],
      `<p>We call <i>mat</i> and <i>bat</i> a <b>minimal pair</b>. Two different words differ in just one sound in the same position. That gives us evidence that English treats /m/ and /b/ as different sound categories, or <b>phonemes</b>.</p>${sounds(['phoneme','phoneme · FOH-neem'])}<p>A phoneme can help distinguish meanings. The hum itself doesn’t mean “horse.” Try <i>mail</i>, <i>moon</i> and <i>mat</i>. What does that hum let you recognize in each?</p>`),
      page('Give your ears the first vote',`
      <p>Try these without reading the spellings first. Listen for the position of each change. Captions give the words and a sound clue if you prefer.</p>${sounds(['might','Word A'],['bite','Word B'])}
      ${extra('Captions for A and B','<p>A · might, as in “I might come.” B · bite, as in “one bite.” Both rhyme with light.</p>')}`,
      [read('might','Do A and B make a minimal pair in this recording?',['Yes, the first sound alone changes.','No, the ending changes too.','No, they sound identical.'],0,['','Compare the vowel and the final t by ear.','Try starting each with lips together. Which can you hum?'],'Might and bite differ in one sound. Counting the printed letters would have given us a different answer.')],
      `${pair('<b class="largeword">m<i>ight</i></b>','<b class="largeword">b<i>ite</i></b>')}<p>Both endings sound like the end of <i>light</i>. Spelling is evidence of how words have been written. It takes a listening test to decide how they contrast in speech.</p>`),
      page('Two traps at the dock',`
      <p>A sailor is labeling a crate and a passenger is buying a ticket. Test two more pairs. A contrast can fall anywhere in the word.</p>
      ${sounds('ship','sheep')}${extra('Vowel clue','<p>The middle of ship sounds like the vowel in sit. The middle of sheep sounds like the vowel in seat.</p>')}
      ${sounds('sail','sale')}${extra('Sound clue','<p>In these recordings both words rhyme with mail and begin with /s/.</p>')}`,
      [read('ship','What changes between ship and sheep?',['Only the ending','Only the middle vowel','The beginning and the ending'],1,['Both end with lips closing for p.','','Listen for sh at the beginning and p at the end.'],'The vowel changes. You’ve found another minimal pair, this time without changing either consonant.'),
       read('sail','What does your ear tell you about sail and sale?',['One sound changes.','The sounds match even though the meanings differ.'],1,['Try “set sail” and “for sale.” Do the words themselves sound different?',''],'These are homophones in this recording. A homophone has the same pronunciation as another word and a different meaning. You need context to choose.')],
      `${sounds(['homophone','homophone · HOM-uh-fohn'])}<p>“The boat is for ___.” You probably supplied <i>sale</i>. Notice how much work the words around it did. A spoken message depends on more than the sound wave.</p><p>People speak with different accents. When testing a pair, keep the same speaker and listen to that speaker’s vowels.</p>`),
      page('Run your own trial',`
      <p>Build a pair we haven’t tried. Choose one shared ending. Fit two different beginnings to it. Make sure you can use both results as ordinary English words.</p>${lab('build')}`,
      [write('proof','Use each word exactly as you built it in a short sentence so a reader can tell what it means. Which sounds changed and which part stayed the same?','Name the two starting sounds, then show what stayed. You may say the sounds to yourself.',12,'Read the sentences aloud. Would trading the two words make the sentences surprising?')],
      `<p>“I rolled out a mat. A bat flew over the porch.”</p>${steps('Find the single change. Here /m/ became /b/.','Listen for what stayed the same. Here both words end like <i>at</i>.','Check that your two meanings suit their sentences.')}`,
      [['build',['valid'],'Choose a shared ending and two different beginnings.']])
    ]
  },
  {
    title:'A voice across time',question:'What does a telephone have in common with a shepherd?',
    goals:['Find two forms of the same Greek word in two passages.','Test a word’s possible meanings against the speaker and situation.'],
    lens:'Greek φωνή (phōnē) can mean sound or voice. The form φωνῆς belongs to the same word. The sentence helps us select a meaning. Greek runs left to right.',
    rubric:'Look for the Greek word family in both contexts, the speaker or sheep as evidence and a distinction between a word history and a translation.',
    quiet:'Jesus says, “My sheep hear my voice.” What is the difference between hearing a sound and recognizing someone you know? What might you want to ask Him?',
    refs:sources(['John 10 · read the whole passage',john],['1 Corinthians 14:7 · Greek and English','https://biblehub.com/interlinear/1_corinthians/14-7.htm'],['Sigma · Greek alphabet at Dickinson','https://dcc.dickinson.edu/grammar/goodell/alphabet'],['John 10:27 · Greek and English','https://biblehub.com/interlinear/john/10-27.htm'],['Greek φωνή · lexicon','https://biblehub.com/greek/5456.htm'],lex('telephone'),lex('phonograph'),lex('microphone'),lex('phoneme'),lex('homophone')),
    pages:[
      page('Three inventions and a sheep',`
      <p>The bridge is too far away for a whisper. A telephone could help. A phonograph could play back a voice from long ago. A microphone could pick up a tiny sound.</p>
      ${sounds('telephone','phonograph','microphone')}
      <p>Search the spellings for the same four consecutive letters, wherever they appear. Think back to the name you learned for a single sound category in English.</p>`,
      [read('phon','What four-letter piece can you find in all three?',['tele','phon','hone'],1,['That’s at the beginning of the first one. Try the middle of microphone.','','Look closely at phonograph. Does an e follow the n?'],'The shared part is phon. We have a lead. Now we can check whether the words really do share a history.')],
      `<p>All three names use the Greek family connected with sound or voice. That same family appears in an ancient account of a shepherd. To make the connection, you’ll need to be able to find the word for yourself.</p>`),
      page('Read your first Greek clue',`
      <p><b>Greek starts on the left.</b> Move from left to right across the sentence and inside each word, just as in English. Start at the underlined letter. This clue uses four letters.</p>
      ${word('Greek · start on the left →','<u>φ</u>ωνή','phōnē · foh-NAY','phone','el')}
      <p>Tap the letters in order, starting with φ. Try saying the two syllables together. The capital letters in the English guide tell you which syllable to stress.</p>${lab('greek')}
      ${extra('Why does the guide spell it two ways?',rows(['<b>phōnē</b>','Transliteration. Familiar letters represent the Greek ones. The bars distinguish vowels.'],['<b>foh-NAY</b>','Pronunciation guide. The capitals show which beat to emphasize.'])+'<p>Our classroom reading is one way to say the word. No recording survives from antiquity.</p>')}`,
      [read('meaning','You need to know what the writer meant. Which of these gives possible English meanings?',['phōnē','foh-NAY','sound, voice'],2,['That helps track letters across alphabets.','That helps you say it.',''],'A translation tells you a meaning. A pronunciation guide helps you speak. A transliteration helps you match letters. Those are three different tools.')],
      `<p>Keep the sequence <span lang="el">φ ω ν</span> in mind. English writers often use <i>ph</i> for Greek <span lang="el">φ</span>. That gives us a clue to the spelling of <i>telephone</i>.</p>`,
      [['greek',['0','1','2','3'],'Start at the left and reveal all four Greek letters in order.']]),
      page('Give a machine its name',`
      <p>Take apart a familiar invention. The Greek piece <b>tele-</b> means “far.” The <b>phon-</b> family points to sound. A telephone lets you hear a voice from far away. What if the person speaking died before you were born?</p>
      ${pair('<b>-graph</b><br>write or record','<b>micro-</b><br>small')}
      <p>A museum label describes an early machine that cut a groove to record the vibrations of a voice and could play it back. Which name would you predict?</p>`,
      [read('machine','Use the pieces to choose the better label.',['Microphone','Phonograph'],1,['Which piece would suggest making a record of the sound?',''],'Phono- and -graph suggest recording sound. The o helps join the pieces here.')],
      `<p>Would “small sound” tell you what a <b>microphone</b> does? The word parts give a clue. The actual device converts sound into an electrical signal. A definition tells you more than the pieces alone.</p>
      <p>Remember <b>phoneme</b>? It came through French from Greek <i>phōnēma</i>, “sound” or “utterance.” It belongs to this family too. In <b>homophone</b>, <i>homo-</i> means “same.” Think of <i>sail</i> and <i>sale</i>.</p>`),
      page('Find the voice in the original',`
      <p>Here is a fragment from John 10:27. Even experienced readers look words up. The problem is that the form printed in the sentence may differ from the dictionary entry.</p>
      ${word('Dictionary form · Greek','<u>φ</u>ωνή','phōnē · foh-NAY','phone','el')}
      ${word('In John · start on the left →','<u>τ</u>ῆς φωνῆς μου','tēs · phōnēs · mou',null,'el')}
      ${extra('Help me say the phrase','<p>Read from the left. Try <b>tays · foh-NAYS · moo</b>. Keep the final s in the first two words soft, as in <i>face</i>. The accented syllable in the middle word gets the emphasis.</p>')}
      <p>Find the familiar three-letter beginning. The little marks above letters can change. Concentrate on the letters underneath.</p>`,
      [read('find','Which word would you investigate as a form of φωνή?',['τῆς','φωνῆς','μου'],1,['Compare the first letter to φ.','','This begins with μ. Look for the loop with a line through it.'],'You found φωνῆς, phōnēs. Its ending and accent differ. The first three letters match, and a Greek reading aid confirms the link.')],
      `<p>A word can change form to show its grammatical role. That is <b>inflection</b>.</p>${rows(['English','Look up <i>walked</i> under <i>walk</i>. The ending here can signal past time.'],['Greek','Look up <i>phōnēs</i> under <i>phōnē</i>. Here the ending helps connect the voice to the verb for hearing.'])}
      ${lines('A reader’s key','<p><span lang="el">τῆς</span> · a form of “the”<br><span lang="el">φωνῆς</span> · a form of “voice” or “sound”<br><span lang="el">μου</span> · “of me” or “my”</p>')}
      <p>A natural English rendering combines the three into “my voice.” The word for “my” is <span lang="el">μου</span>. You can find the phrase again in the <a href="https://biblehub.com/interlinear/john/10-27.htm" target="_blank" rel="noopener noreferrer">verse with Greek and English side by side</a>.</p>
      ${extra('What is that little curl at the end of the first two words?','<p>Find the final curl in <span lang="el">τῆς</span> and <span lang="el">φωνῆς</span>. The letter is sigma.</p>'+rows(['<span class="otherLetter" lang="el">σ</span>','Lowercase at the beginning or inside a word.'],['<span class="otherLetter" lang="el">ς</span>','Lowercase at the end. The same s sound in a different position.'],['<span class="otherLetter" lang="el">Σ</span>','Capital sigma.']))}`),
      page('Can a flute have a voice?',`
      <p>A student has penciled “voice” above every form of <span class="otherLetter" lang="el">φωνή</span> in a Greek book. Try that idea on a second passage.</p>
      ${word('Greek · 1 Corinthians 14:7','<u>φ</u>ωνὴν','phōnēn · foh-NAYN',null,'el')}
      <p>Look for the same beginning as in <span class="otherLetter" lang="el">φωνῆς</span>. A Greek dictionary lists both forms under <span class="otherLetter" lang="el">φωνή</span>. This time Paul is writing about the notes of a flute or a harp. Here is the idea in ordinary English.</p>
      ${lines('Try both translations','<p>Even an instrument makes a ____. If its notes all sound the same, how will anyone recognize the tune?</p>')}`,
      [read('flute','Which word fits the blank in a plain description of the notes?',['Voice, because the flute must be speaking.','Sound, because the example is about musical notes.','Both, because a dictionary tells us to use every meaning at once.'],1,['Imagine a science museum describing a flute. What comes out when nobody speaks?','','A dictionary offers possibilities. Which detail here helps us decide?'],'A sound can come from an instrument. A poet might write “The flute begged me to stay.” Giving it a human action is personification. Here, the notes give us good reason to choose sound.')],
      `<p>Remember when the watchman asked for a sign in two <i>tongues</i>? Here’s polysemy again.</p><p>A voice is a particular kind of sound. The same Greek word can cover both. The ending helps us read the grammar. The situation helps us choose a sense.</p>
      <p>Try checking the <a href="https://biblehub.com/interlinear/1_corinthians/14-7.htm" target="_blank" rel="noopener noreferrer">Greek and English together</a>. Look for <span lang="el" class="otherLetter">φωνὴν</span> near the beginning and see what this translator chose. Now try the same decision for a different speaker.</p>`),
      page('What did the sheep hear?',`
      <p>Imagine you’re helping a new reader choose between <i>sound</i> and <i>voice</i>. Read the speaker’s whole sentence.</p>
      <blockquote>“My sheep hear my voice, and I know them, and they follow me.”<cite><a target="_blank" rel="noopener noreferrer" href="${john}">John 10:27</a></cite></blockquote>
      <p>A stone falling in a stream makes a sound too. Look at what these listeners do and whose voice is being described. You may read verses 3–5 for another clue.</p>`,
      [write('voice','Why does “voice” fit this sentence especially well? Use one clue in the verse. Then explain the real link between the shepherd and a telephone.','Try “I would choose voice because … . The telephone shares … .” Separate the ancient sentence from the later invention.',13,'Check that your explanation uses both the verse and the Greek word family.')],
      `<p><b>Compare.</b> The speaker says “my” and describes sheep following him. “Voice” identifies a sound belonging to someone they recognize.</p><p>A telephone’s name draws on that same Greek word family for sound. The modern device gets its name from the language. The verse describes a relationship.</p><p>There is room to ponder what that relationship means to you in your own book. That part is yours.</p>`)
    ]
  },
  {
    title:'The hum on paper',question:'How many ways can you write the same hum?',
    goals:['Find the first letter in Greek and Hebrew.','Distinguish a letter’s name, its sound and a word’s meaning.','Use one example to test a claim about every word.'],
    lens:'Greek μ (mu), Latin m and Hebrew מ or final ם (mem) can represent /m/. Biblical Hebrew runs from right to left. The pronunciation guides run left to right.',
    rubric:'Check the counterexample, accurate reading directions and an explanation that a letter alone cannot translate a word.',
    quiet:'Imagine a reader hundreds of years from now. What would you hope they could still understand about something you wrote?',
    refs:sources(['Greek alphabet · Dickinson College','https://dcc.dickinson.edu/grammar/goodell/alphabet'],['Hebrew alphabet · Northwestern','https://mena-languages.northwestern.edu/language-learning/languages-with-different-scripts/hebrew-alphabet.html'],['Hebrew king · lexicon','https://biblehub.com/hebrew/4428.htm'],['Acrophony · dictionary','https://www.dictionary.com/browse/acrophony'],['Hebrew vowel chart · PDF','https://hebrew4christians.com/Grammar/Unit_Two/vowels.pdf'],['Hebrew water · lexicon','https://biblehub.com/hebrew/4325.htm'],['Phoenician writing · University of Pennsylvania','https://oracc.museum.upenn.edu/saao/aebp/Essentials/Countries/Phoenicians/index.html'],['Egyptian ripple and early m · Orly Goldwasser, PDF','https://pluto.huji.ac.il/~orlygoldwasser/2006_AL_OGW.pdf#page=20'],['Mem in a Jewish teaching · Rabbi A. L. Raskin','https://www.chabad.org/library/article_cdo/aid/137085/jewish/Mem.htm'],['Ritual immersion · Chabad','https://www.chabad.org/library/article_cdo/aid/9688/jewish/Sefer-Hamitzvot-Lesson-238.htm'],['Alphabet history · The Met','https://www.metmuseum.org/exhibitions/listings/2014/assyria-to-iberia/blog/posts/alphabet']),
    pages:[
      page('The hum you already know',`
      <p>Make the sound you could hold at the start of <i>mare</i>. Can you still remember where the air traveled?</p>
      ${sounds(['m','Check the hum'],['mu','Greek letter name'],['mem','Hebrew letter name and sound'])}
      ${lines('Three ways of writing /m/','<p class="lineletters"><span>M m<small>Latin · em in English</small></span><span><b lang="el">Μ μ</b><small>Greek · mu</small></span><span><b dir="rtl" lang="he">מ ם</b><small>Hebrew · mem</small></span></p>')}
      <p>Mu sounds like “mew” in the English letter name we use here. Mem rhymes with “them.” Listen to the difference between each whole name and the hum alone.</p>`,
      [read('hum','When you see μ at the start of the Greek word μου, what is the very first sound?',['The whole word mew','Just /m/ with air through the nose','The letter name em'],1,['Say moon. Do you begin it by saying em?','','Try humming without the first vowel of em.'],'In our Greek reading, μου sounds like “moo.” The first letter gives the hum. The next two letters together give the “oo” sound.')],
      `<p>In John, that tiny word meant “my.” The sound alone didn’t tell us that. We checked how Greek speakers used the word.</p><p>The Greek examples use the left edge first. What would happen if a writer started at the other edge?</p>`),
      page('Change the starting edge',`
      <p>Here’s a Biblical Hebrew word for something flowing under the bridge. Track the three large shapes. The small dots and strokes help readers supply vowels.</p>
      <p>Tap the letters in that order. Then listen to the whole word. You can press each letter again for its clue.</p>${lab('hebrew')}
      ${rows(['Hebrew ←','Start at the underlined letter on the <b>right</b>. Move <b>left</b> one letter at a time. Keep moving left across spaces too.'],['English guide →','Start on the <b>left</b>. Say MY first, then yim.'])}`,
      [read('final','You heard the hum at the beginning and the end. Which two large shapes represented it?',['מ and ם','מ and י','י and ם'],0,['','The tiny raised י is between the two outer shapes.','Start with the underlined letter at the far right.'],'Mem has an ordinary form מ and a word-final form ם. Both give /m/.')],
      `${word('Biblical Hebrew · water · start at the right','<u>מַ</u>יִם','mayim · MY-yim','mayim','he')}<p>Like Greek sigma, mem changes shape at the end of a word. Neither form is a capital.</p><p>The small middle letter is called <b>yod</b>. In this word it begins the second syllable with a y sound. Try saying the word smoothly. Can you feel your lips meet twice?</p>`,
      [['hebrew',['0','1','2'],'Tap the three large letters starting on the right.']]),
      page('Why do these letters resemble one another?',`
      <p>Look at capital Greek <b lang="el">Μ</b> and Latin <b>M</b>. How did they end up looking like twins? Think back to <i>sign</i> and <i>signal</i>. What kind of evidence did we need?</p>
      ${lines('A brief history of writing',`<p>Writers around the ancient Mediterranean adapted scripts as they met other peoples. Early Greek writers adapted Phoenician letters. A Greek alphabet in Italy helped shape Etruscan writing, which in turn influenced Latin.</p><p>Another branch of this history runs through Aramaic writing to the square forms in printed Hebrew today. Copying a letter for centuries on different surfaces and in different hands can change its shape.</p>`)}
      <p>A language is something people can speak or sign. A script is a system for writing. English uses a Latin alphabet. The English word <i>moon</i> uses Latin letters and still belongs to English.</p>`,
      [read('history','What does a shared history of letters allow us to predict?',['Every word beginning with m means water.','People can adapt a letter to represent a similar sound in another language.','All three languages must use the same reading direction.'],1,['Try moon, mail and mat.','', 'The last page gave you a counterexample.'],'Related alphabets can give us a head start in reading. To translate, we need evidence about whole words and the language they belong to.')],
      `<p>We can trace the history of a letter separately from the history of the words that use it. Let’s take that distinction down to the water.</p>`),
      page('What did the ripple say?',`
      <p>Imagine inventing an alphabet. You draw the river to remind a friend of the <em>first sound</em> in your word for water. An English speaker might choose /w/. Try the same experiment with the Hebrew word you just read.</p>
      ${pair('<b class="ripple" role="img" aria-label="Egyptian hieroglyph N35, a ripple of water">𓈖</b>Egyptian · N35<br>A ripple of water','<b class="largeword" dir="rtl" lang="he">מַיִם</b><br>Hebrew · water<br>MY-yim')}
      ${sounds(['mayim','Hear the Hebrew word again'])}`,
      [read('ripple','Using the first sound of mayim, what sound would the ripple remind you to make?',['/w/ as in water','/m/ as in moon','The entire word mayim'],1,['That works for the English name. Say MY-yim.','','Stop before the first vowel. What are your lips doing?'],'Your lips meet and a hum begins. Using the first sound of a picture’s name as a letter is called acrophony (uh-KROF-uh-nee).')],
      `${rows(['Surviving evidence','An Egyptian scribe could use the ripple for /n/.'],['One proposal','Egyptologist Orly Goldwasser suggests that early alphabet makers borrowed the shape and named it in their own Semitic language. Their word for water began with /m/.'],['What we infer','This could explain the early letter that became mem. Hebrew <i>mayim</i> helps us try the idea. The inscriptions survive. Their makers’ thoughts are harder to recover.'])}
      ${extra('A Jewish reflection on water','<p>In one Jewish teaching, Rabbi Aaron Raskin connects mem with water and the <i>mikveh</i>, a pool used for ritual immersion. Water can invite reflection on purification.</p><p>That is a way of reflecting on a letter. A translator still needs a whole word and its context.</p>')}
      <p>If somebody claims that every Hebrew word starting with mem must mean something wet, how could you test it? On the next page, see whether you can disprove it with just one word.</p>`),
      page('Read without the underline',`
      <p>Test the water claim. Here is a new dictionary entry. Start at the right. Find just the first large letter, even though the marks beneath it have changed.</p>
      ${word('Biblical Hebrew · king','מֶלֶךְ','melekh · MEH-lekh',null,'he')}
      ${extra('Help me say it','<p>Stress MEH. The final kh is a soft, raspy sound at the back of the mouth, like the end of the Scottish word <i>loch</i>. You only need to recognize the very first sound here.</p>')}
      <p>We’ve hidden the starting marks. Choose the first <b>large letter</b> in each example. Then imagine a classmate claiming these two words have the same meaning because they both begin with a hum.</p>
      ${pair('<strong class="largeword" lang="el">μου</strong><br>Greek','<strong class="largeword" lang="he" dir="rtl">מַיִם</strong><br>Biblical Hebrew')}`,
      [read('king','Which finding would disprove the claim that every Hebrew word beginning with mem must have something to do with water?',['Mayim begins with mem and means water.','Melekh begins with mem and means king.','Moon starts with the same sound in English.'],1,['That example fits the claim. Look for one that breaks it.','','The claim concerns Hebrew. Which Hebrew word gives you a different meaning?'],'The entry for king is a counterexample. One exception is enough to disprove a claim about every word.'),
      read('firstg','Which letter do you start with in the Greek example?',['υ','μ','ο'],1,['Greek starts at the left.','','Find the leftmost letter.'],'Mu is at the left edge.'),
      read('firsth','Which letter do you start with in the Hebrew example?',['ם','י','מ'],2,['That square is final mem. Look at the opposite edge.','That’s yod in the middle.',''],'Ordinary mem begins this word at the right edge.'),
      write('twowords','Explain to your classmate what these two words share and what you still need to find out before translating them.','Include the common sound and a way to check the meanings.',9,'Would your advice be safe to follow the next time they encounter a new word?')],
      `<p><b>Compare.</b> The two first letters stand for /m/. That tells us how to start saying each word.</p><p>One word means “my” in John, the other means “water.” I would check a dictionary and the sentence before deciding what a word means.</p><p>The ripple can help you remember mem. You showed where the picture stops helping and a dictionary begins.</p>`)
    ]
  },
  {
    title:'The other side of the door',question:'How can a stranger decode us?',
    goals:['Design and test a signal that another person could read.','Trace a spoken word all the way from moving air to an idea in a listener’s mind.'],
    lens:'Shared conventions, recognizable contrasts and context help a listener interpret a message. Separating signals can matter as much as the signals themselves.',
    rubric:'Check the key and boundaries, the air pathway, the change of one sound, the interpretation and the limits of an inference. A changed or well-defended initial view is equally welcome.',
    quiet:'What is the worth of a word? Think of a word you could give someone today. What might they be able to understand because you chose to say it?',
    refs:sources(contrast,lips,['How we hear · NIDCD','https://www.nidcd.nih.gov/health/how-do-we-hear']),
    pages:[
      page('Three knocks in the dark',`
      <p>The caretaker left one instruction. One knock means <b>come</b>. Two together mean <b>wait</b>. Someone sends two instructions. Listen to the two possible versions.</p>${knocks('12')}${knocks('21')}
      <p>The vertical line marks a longer pause. Now imagine a hurried copyist left you only three dots.</p>${lines('The copy','<strong class="dots">● ● ●</strong>')}`,
      [read('boundary','What is lost when the copy leaves out the pause?',['The number of knocks','The order of the two instructions','The meaning of a single knock in the key'],1,['Count the dots again.','','The key is still on the door.'],'The division tells you whether to read one then two or two then one. The copy could mean “come, wait” or “wait, come.”')],
      `<p>A <b>boundary</b> tells us where one unit ends and another begins. A pause can mark one. So can a space. Read <i>nowhere</i> and <i>now here</i>. The letters are identical, yet moving a boundary changes how you read the line.</p>`),
      page('Make a key that survives the crossing',`
      <p>Now it’s your turn to send a message. Can you read back three instructions in the right order using your own key?</p>
      ${steps('Pick what one knock means. The other action gets two knocks.','Listen to three instructions sent with your key. Replay them as often as you like.','Read them in order. Then test your answer.')}
      ${lab('code')}`,
      [write('fix','A visitor has your key but still joins every tap together. What timing or writing rule would you add? Show it on a two-instruction example.','Give the rule and an example someone could follow without asking you.',9,'Test your example by covering up the words and checking the divisions against your own key.')],
      `<p><b>Try trading places.</b> If one knock means “come,” I can write <b>● | ● ●</b> for “come, wait.”</p><p>Leave a long pause at the bar. Keep the knocks in a pair close together. Does your example work with the key you chose?</p>`,
      [['code',['valid'],'Choose a key, decode all three instructions and test the message.']]),
      page('From one mind to another',`
      <p>Here is a message you haven’t heard on the bridge. You’re at the dock. The wind is up. Your brother calls, “Grab the <b>pin</b>!” You think he said <b>fin</b>.</p>${sounds('pin','fin')}
      <p>You’ve been repairing a model boat. There is a small metal pin and a spare steering fin in the box. Either could fit the situation.</p>`,
      [read('transfer','Which experiment would tell these words apart in the speaker’s mouth?',['Listen for a different final sound.','Look for two lips meeting versus teeth near the lower lip.','Check whether a nasal hum starts the words.'],1,['Both end in /n/.','','Both begin with air going through the mouth. Think about fish.'],'The /p/ in pin uses two lips, briefly stopping the air. The /f/ in fin keeps air moving through a narrow opening. The final sounds match.'),
      write('test','How could you confirm which part he wants without asking him to repeat the same word?','Write the question you would call back. Give him a way to answer that distinguishes the two objects.',5,'Could your brother answer your question even if the wind still hides the first sound?')],
      `<p><b>One solution.</b> “Do you want the little metal fastener or the flat piece that steers?” More words give you other clues. Humans can repair a message by describing, pointing or asking for clarification.</p>`),
      page('Open your first page again',`
      ${past('start','Your very first thought')}${past('alt','Your other possibility')}${knocks('2')}
      <p>When you arrived, two knocks were all you had. Now imagine a friend is puzzled.</p><blockquote>“You can hear the knocks clearly. Why can’t you tell exactly what the person wants? And how can a voice make me see a bear when there isn’t one here?”</blockquote>
      ${sounds(['first','First call'],['second','Second call'])}
      <p>Give that friend a real explanation. Make it one they could test.</p>`,
      [write('finalsignal','What did you know at the door and what did you infer? Give an example of a shared rule that would change what you do.','Refer to your first thought. You may defend it or change it.',12,'Can the reader tell what a recording proves and what you had to learn?'),
      write('finalair','How could two closed lips start both mare and bear? Describe the two air paths. Then explain what travels from the speaker to the ear across the bridge.','Describe the contrast at the nose and lips, then what moves through the air.',15,'Imagine your reader drawing the two air paths from your words.'),
      write('finalidea','Why might the listener picture a different animal and take a different action? What would happen if they had never learned English?','Explain how one sound changes the word and why knowing the language matters.',12,'Check the link between a sound, a learned word and an idea. A teacher can read your reasoning.')],
      `<p><b>Read your explanation aloud.</b></p>${steps('Find the moment your observation became an inference.','Trace the two air paths. Where did they differ?','Find the point where you needed something the listener had learned.')}
      <blockquote>How could a sound in one person’s mouth become an idea in another person’s mind?</blockquote>
      <p> The next time someone calls your name from another room, see how much you know about them before you even turn around.</p>`)
    ]
  }];
  return book.map((p,i)=>({...p,number:i+1,unit:'Two Knocks'}));
})();
