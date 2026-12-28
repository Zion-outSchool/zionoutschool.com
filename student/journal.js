// Words Worth Keeping. Stable dictionary keys are distinct from private student notes.
// Grammar forms stay with their dictionary entry. The lesson controls when a new meaning is offered.
window.wordJournal=(()=>{
  'use strict';
  const sections={
    latin:'Latin · roots & word parts',la:'Latin · words',el:'Greek · words',greek:'Greek · word parts',
    alphabet:'Greek · letters',he:'Biblical Hebrew · words',letters:'Biblical Hebrew · letters & marks',
    terms:'Language terms',science:'Science'
  };
  const dictionary=new Map();
  function term(id,section,word,meaning,connection,guide='',clip='',type=''){
    const lang=['el','alphabet'].includes(section)?'el':['letters','he'].includes(section)?'he':section==='la'?'la':'en';
    dictionary.set(id,{id,section,lang,word,meaning,connection,guide,clip,type});
  }
  term('signum','la','signum','A sign, mark or signal.','English sign and signal both have this Latin ancestor.','SING-noom','signum');
  term('labium','la','labium','A lip.','Look at your lips as you begin the word map.','LAH-bee-oom','labium');
  term('latus','la','latus','A side or flank.','The form lateris reveals the base later-.','latus · lateris');
  term('lingua','la','lingua','A tongue. It can also mean a language.','Compare “I bit my tongue” with “my mother tongue.”','LING-gwah');
  term('bi','latin','bi-','Two or twice.','In bicycle, count the wheels. Try finding a second word in which bi- counts something else.','','','Prefix');
  term('labi','latin','labi-','Lip, from Latin labium.','For the /m/ at the beginning of map, both lips meet.','','','Base');
  term('al','latin','-al','An ending that can make an adjective meaning “relating to.”','In musical, the ending turns music into a describing word.','','','Suffix');
  term('later','latin','later-','Side, from Latin latus, lateris.','Take a lateral step. Which way did you move?','','','Base');
  term('lingu','latin','lingu-','Tongue or language, from Latin lingua.','A linguist studies language.','','','Base');
  term('ped','latin','ped-','Foot, from Latin pes, pedis.','A pedestrian goes on foot.','','','Base');
  term('malleus','la','malleus','Hammer.','The first of three little bones that carry vibrations from the eardrum.');
  term('incus','la','incus','Anvil.','The middle bone links the malleus to the stapes.');
  term('stapes','la','stapes','Stirrup.','The loop of the last middle-ear bone resembles a stirrup on a saddle.');
  term('phone','el','φωνή','A voice or a sound. The sentence helps you choose.','Read from the left. English phone belongs to this family.','phōnē · foh-NAY','phone');
  term('mou','el','μου','My or of me in the phrase from John.','In τῆς φωνῆς μου the whole phrase means “my voice.”','mou · moo');
  term('tele','greek','tele-','Far or at a distance.','A telephone lets you hear someone far away.','','','Combining form');
  term('phon','greek','phon-','Sound or voice.','Find the shared letters in telephone, microphone and phonograph.','','','Base');
  term('graph','greek','-graph','A word part connected with writing or recording.','A phonograph can record sound.','','','Combining form');
  term('micro','greek','micro-','Small.','A microscope makes small things easier to see.','','','Combining form');
  term('homo','greek','homo-','Same.','Homophones have the same pronunciation.','','','Combining form');
  term('phi','alphabet','Φ φ','The letter phi. In our classroom reading it sounds like f in fish.','It begins φωνή. English often uses the spelling ph.','Phi');
  term('omega','alphabet','Ω ω','The letter omega. Our guide uses ō.','The second letter of φωνή. Try the “oh” in our guide.','Omega');
  term('nu','alphabet','Ν ν','The letter nu gives the n sound in nose.','Find ν in φωνή. Its shape can remind English readers of v.','Nu');
  term('eta','alphabet','Η η','The vowel eta. Our guide uses ē.','In φωνή, the mark above ή shows the stress. Our classroom guide ends in NAY.','Eta');
  term('mu','alphabet','Μ μ','The letter mu can represent the sound /m/.','Hum just the beginning of mare. Compare the name of the letter with the sound.','Mu · mew','mu');
  term('sigma','alphabet','Σ σ ς','Sigma is one letter. Σ is capital. In lowercase, σ usually begins or continues a word and ς ends it.','Look at the last letter in φωνῆς.','Sigma');
  term('mem','letters','מ ם','Mem represents /m/. The form ם comes at the end of a word.','Read מַיִם from right to left. Both the first and last letters are mem.','Mem · rhymes with them','mem');
  term('yod','letters','י','The letter yod. In מַיִם it gives a y sound.','The small raised letter begins the second syllable of mayim.','Yod');
  term('patah','letters','מַ','The short horizontal stroke under the letter is patah, a vowel mark for a.','Here it sits under mem, the first letter of מַיִם.','Patah · under mem','','Vowel mark');
  term('hiriq','letters','יִ','The dot under yod is hiriq. It gives an i vowel.','Here yod and hiriq give the yi in mayim.','Hiriq · under yod','','Vowel mark');
  term('mayim','he','מַיִם','Water.','Start at the right. Compare the mem at the beginning with final mem at the left.','mayim · MY-yim','mayim');
  term('melekh','he','מֶלֶךְ','King.','It shares its first letter with mayim. That letter gives a sound, not the meaning of the whole word.','melekh · MEH-lekh');
  term('observation','terms','observation','Something you notice directly.','“I heard two knocks” reports what reached your ears.');
  term('inference','terms','inference','A conclusion you draw from clues.','“My brother has come home” is one explanation for the knocks.');
  term('convention','terms','convention','A shared way of doing or interpreting something.','The cabins used different rules for the same two knocks.');
  term('key','terms','key','A guide that pairs each signal or mark with what it stands for.','If two cabins use different keys, two knocks can ask for help at one door and give the all-clear at the other.');
  term('etymology','terms','etymology','The history of where a word came from and how it changed.','Sign and signal both trace back to Latin signum. Check the history and the present sentence.','eh-tuh-MOL-uh-jee');
  term('pie','terms','PIE','Proto-Indo-European, the shared ancestral language of English, Latin, Greek and many other languages.','Scholars work backward from patterns in related languages. Look for the little star in PIE *ster-, meaning “star.”','PROH-toh · IN-doh · yur-uh-PEE-un');
  term('asterisk','terms','asterisk','A little star (*). In word histories it can mark a form reconstructed from evidence.','Look at *ster-. The star is a clue to how scholars arrived at this form. The word asterisk itself comes from Greek for “little star.”','AS-tuh-risk');
  term('grammar','terms','grammar','The patterns a language uses to put meaningful pieces together.','The mare followed the bear. The bear followed the mare. The same words in a different order change who leads.');
  term('sign','terms','sign','Something that stands for something else.','A drawing of a flame can stand for fire.');
  term('signal','terms','signal','Something used to send information.','Two knocks can carry a message if you know the code.');
  term('m','terms','/m/','A sound you can hum with your lips together.','Compare the beginning of mare with bear.','Sound · mmm','m');
  term('b','terms','/b/','The consonant at the start of bear.','Your lips meet and part. Listen for the instant they open in boot.','Sound · start of boot','boot');
  term('voicing','terms','voicing','Vibration of the vocal folds while you make a sound.','Compare a quiet breath with a hum.');
  term('vowel','terms','vowel','A speech sound made with a relatively open path for the air.','Try holding the “oo” in boot.','','oo');
  term('consonant','terms','consonant','A speech sound made by narrowing or closing the air path somewhere.','Watch your lips when you begin moon.');
  term('stop','terms','stop','A consonant made by briefly blocking the airflow through the mouth. In an oral stop the nasal route closes too.','At the beginning of boot, both lips seal before they open.');
  term('release','terms','release','The instant you open a closure made for a stop.','In boot the lip seal breaks. The vowel that follows can last longer.');
  term('place','terms','place of articulation','Where you shape or block the air for a consonant.','Both /m/ and /b/ use the lips.');
  term('manner','terms','manner of articulation','How the air moves or is blocked to make a consonant.','Try a hum and then a stop. Where can air escape?');
  term('prefix','terms','prefix','A word part attached before a base.','The prefix bi- in bicycle means two.');
  term('base','terms','base','A word or word part to which another piece can be added.','In reheat, the base is heat.');
  term('suffix','terms','suffix','A word part attached after a base.','The suffix -al helps make the adjective bilabial.');
  term('bilabial','terms','bilabial','Made with both lips.','Bi- means two. Labi- gives you lip. Try /m/, /b/ and /p/.','by-LAY-bee-uhl','bilabial');
  term('bilateral','terms','bilateral','Involving two sides.','The pieces bi- and later- tell us to look at two sides. We need another word to describe how they match.','by-LAT-er-uhl','bilateral');
  term('symmetry','science','bilateral symmetry','A body plan with left and right halves that roughly mirror each other across one plane.','Fold the butterfly drawing through its center from head to tail. Compare wing outlines, even without spots.');
  term('bilingual','terms','bilingual','Using two languages.','One sign can say both butterfly and mariposa on the same side.','by-LING-gwuhl');
  term('polysemy','terms','polysemy','One word having several related meanings.','Your tongue helps you speak. Your mother tongue is a language. Which nearby words help you decide?','PAH-li-see-mee');
  term('biped','terms','biped','An animal that walks on two feet.','Look for bi- and ped- in the name. Think of a heron.');
  term('homophone','terms','homophone','A word pronounced like another word with a different meaning.','Compare sail and sale in this speaker’s English.','','homophone');
  term('phoneme','terms','phoneme','A sound category that can distinguish words in a language.','Compare the beginnings of mat and bat.','','phoneme');
  term('pair','terms','minimal pair','Two words that differ in just one sound in the same position.','Mat and bat differ in the first sound. Ship and sheep differ in the vowel.');
  term('inflection','terms','inflection','A change in the form of a word to show its grammatical role.','In John 10:27, φωνῆς is a form of φωνή. In English, walked is a form of walk.');
  term('transliteration','terms','transliteration','Writing the letters of one script in another script.','The letters of φωνή can be represented by phōnē.');
  term('translation','terms','translation','Expressing a meaning in another language.','Voice is one possible English translation of φωνή.');
  term('boundary','terms','boundary','A division that shows where one unit ends and another begins.','A pause between groups of knocks can change the message.');
  term('wave','science','sound wave','A pattern of pressure changes traveling through a material such as air.','Local particles move back and forth as the pattern travels.');
  term('cochlea','science','cochlea','A coiled, fluid-filled part of the inner ear.','Moving fluid sets a membrane in motion. The hair cells help turn this motion into a nerve signal.','KOK-lee-uh');
  term('larynx','science','larynx','The voice box at the top of the windpipe.','It contains the vocal folds. Try breathing quietly, then humming.');
  term('folds','science','vocal folds','Two bands of tissue inside the larynx that can vibrate as air passes through.','Feel the difference between a hum and a quiet breath.');
  term('palate','science','soft palate','The movable part at the back of the roof of your mouth.','Lowering it can open a route for air through the nose.');

  // On a discovery page, offer new answers only after the student checks a prediction.
  // Reusing a key creates a return visit, never a duplicate card.
  for(const row of window.studyII.terms)term(...row);
  const pages={
    observe:['','observation inference'],keys:['key','convention signal'],picture:['convention','sign'],
    sign:['signum etymology pie asterisk','sign signal'],memo:['key convention signal',''],
    image:['',''],switch:['',''],isolate:['m b','mu'],line1:['',''],
    particle:['','wave cochlea malleus incus stapes'],buzz:['','larynx folds voicing vowel consonant'],
    route:['palate','stop release place manner vowel'],frame:['','place manner voicing'],
    outsider:['','place manner'],bilabial:['labium prefix base bi','labi al suffix bilabial'],
    voicing:['bilabial','voicing'],biology:['latus later','bilateral symmetry'],
    makeword:['lingua lingu','bilingual polysemy'],biped:['ped','biped symmetry pie asterisk'],
    pair:['','pair phoneme'],might:['','pair'],ship:['','homophone vowel'],proof:['','pair phoneme'],
    phon:['','phon'],meaning:['','phone phi omega nu eta transliteration translation'],
    machine:['tele phon graph micro','homo phoneme homophone'],find:['phone','phone mou inflection sigma'],
    flute:['','phone polysemy'],voice:['phone',''],hum:['','mu mem m'],final:['','mayim mem yod patah hiriq'],
    history:['','mu mem'],ripple:['','mem mayim'],king:['','melekh mou mayim'],
    boundary:['','boundary'],fix:['boundary convention','grammar'],transfer:['','pair'],finalsignal:['','observation inference convention wave']
  };
  Object.assign(pages,window.studyII.offers);
  const split=str=>(str||'').split(' ').filter(Boolean);
  const locations=new Map();
  for(const part of window.crossing)for(const page of part.pages){
    const task=page.tasks[0].id;
    for(const id of new Set((pages[task]||[]).flatMap(split))){
      if(!locations.has(id))locations.set(id,[]);
      locations.get(id).push({part:part.number,title:page.title,task});
    }
  }

  const mark=`<svg aria-hidden="true" width="15" height="18" viewBox="0 0 16 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M2 2H14V18L8 14L2 18Z"/></svg>`;
  const h=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const glyph=t=>`<bdi lang="${t.lang}" dir="${t.lang==='he'?'rtl':'ltr'}">${h(t.word)}</bdi>`;
  const count=n=>n===1?'1 entry':n+' entries';
  const key=x=>String(x).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
  const match=(word,query)=>key(word).includes(key(query));
  const act=(name,label,extra='')=>`<button type="button" data-wj="${name}" ${extra}>${label}</button>`;
  function connect(api,stop){
    let book=new Map(),loaded=false,epoch=0,dialog,origin,dirty=false,writing=false;
    let filter='',search='',study=false,sort='new',lastTerm='',showMine=false,sessionName='';
    const available=()=>[...book.values()].filter(e=>dictionary.has(e.term));
    const get=selector=>dialog?.querySelector(selector);
    const inTab=()=>!!api.journalInTab?.();
    function launcher(){
      return act('open',`${mark}<span>My Word Journal${inTab()?'<small class="wj-tab">This tab only · Save a file</small>':''}</span><span data-wj-size>${loaded?available().length:''}</span>`,'class="wj-launch" aria-haspopup="dialog"');
    }
    function label(t,kept){
      return (kept?'Open saved entry for ':'Add to My Word Journal · ')+t.word;
    }
    function chip(id){
      const t=dictionary.get(id),kept=book.has(id);
      return act('keep',mark+glyph(t),`data-wj-key="${id}" class="wj-chip" aria-label="${h(label(t,kept))}" title="${h(label(t,kept))}" data-kept="${kept}"`);
    }
    function offer(page,after){
      const id=page.tasks[0].id;
      const list=split(pages[id]?.[after?1:0]);
      if(!list.length)return '';
      return `<div class="wj-offer" role="group" aria-label="Words to keep">
        <span class="wj-intro">${id==='observe'?'Choose a word to keep in My Word Journal.':'Words to keep'}</span>
        <div class="wj-terms">${list.map(chip).join('')}</div>
        <div class="wj-message" role="status"></div></div>`;
    }
    function refresh(){
      document.querySelectorAll('[data-wj-size]').forEach(el=>{el.textContent=loaded?available().length:'';});
      document.querySelectorAll('[data-wj-key]').forEach(el=>{
        const id=el.dataset.wjKey,t=dictionary.get(id);
        if(!t)return;
        const yes=book.has(id);
        el.dataset.kept=String(yes);
        el.title=label(t,yes);el.setAttribute('aria-label',el.title);
      });
    }
    // Keep the lesson text intact. Only terms explicitly taught on this page are marked.
    function inline(root,stage){
      const strip=[...root.querySelectorAll('.wj-offer')].find(el=>!!el.closest('#teaching')===stage);
      if(!strip)return;
      const options=[...root.querySelectorAll('p b, p i, .wwRows b, .wwSteps b, .specimen>b, .lineletters b, .inset b')].filter(x=>
        !!x.closest('#teaching')===stage&&!x.closest('button,a,fieldset,.wj-offer,.z-proof,.task,.echo,.z-plate'));
      const named={yod:'yod',base:'base',mem:'מ ם',mu:'Μ μ',place:'Place',manner:'Manner',stop:'stop',
        folds:'vocal folds',phone:'φωνή',b:' /b/ ',m:' /m/ ',pair:'minimal pair',phoneme:'phonemes',prefix:'prefix'};
      strip.querySelectorAll('[data-wj-key]').forEach(b=>{
        const id=b.dataset.wjKey,t=dictionary.get(id);
        const node=options.find(x=>!x.closest('button')&&!x.querySelector('button')&&key(x.textContent)===key(named[id]||t.word));
        if(!node)return;
        const link=document.createElement('button');
        link.type='button';link.dataset.wj='keep';link.dataset.wjKey=id;link.className='wj-inline';
        node.replaceWith(link);link.append(node);
      });
    }
    function mount(name){
      sessionName=name||'';
      const target=document.querySelector('.leaf');
      if(target){
        inline(target,false);
        const section=target.querySelector('#teaching');
        if(section&&!section.hidden)inline(section,true);
      }
      refresh();
    }
    async function load(expected){
      const data=await api.wordJournal('list');
      if(expected!==epoch)return false;
      book=new Map(data.map(e=>[e.term,e]));loaded=true;refresh();return true;
    }
    function clear(){
      epoch++;closeNow();book.clear();loaded=false;writing=false;sessionName='';
      filter=search=lastTerm='';study=false;sort='new';showMine=false;
    }
    async function enter(name){
      clear();sessionName=name;
      // A network problem with vocabulary must never keep a student out of a lesson.
      try{await load(epoch);}catch{loaded=false;}
    }
    function closeNow(){
      if(!dialog)return;
      const el=dialog;dialog=null;dirty=false;
      if(el.open)el.close();
      el.remove();document.body.classList.remove('wj-open');
      document.getElementById('wj-print')?.remove();
      if(origin?.isConnected)origin.focus({preventScroll:true});
      origin=null;
    }
    function leave(){
      return !writing&&(!dirty||window.confirm('Leave without saving your own wording?'));
    }
    function message(text,bad=false){
      const status=get('.wj-status');
      if(status){status.textContent=text;status.classList.toggle('error',bad);}
    }
    function pane(content){
      get('.wj-body').innerHTML=content;get('.wj-body').scrollTop=0;dirty=false;
      message('');
    }
    function focusTitle(){get('[data-wj-focus]')?.focus({preventScroll:true});}
    function noteFor(t){
      return sections[t.section]+(t.type?' · '+t.type:'');
    }
    function chapter(id){
      const ref=locations.get(id)?.[0];
      return ref?window.crossing[ref.part-1].unit+' · Part '+ref.part+' · '+ref.title:'Words Worth Keeping';
    }
    function edit(id){
      const t=dictionary.get(id),e=book.get(id);
      if(!e)return listing();
      lastTerm=id;
      pane(`<div class="wj-detail">
        ${act('back','All my entries','class="wj-link"')}
        <div class="wj-caption">${h(noteFor(t))}</div>
        <h3 tabindex="-1" data-wj-focus>${glyph(t)}</h3>
        ${t.guide?`<p class="wj-guide">${h(t.guide)}</p>`:''}
        ${t.clip?`<button type="button" class="listen" data-clip="${t.clip}">▶ Listen</button>`:''}
        <div class="wj-meaning"><strong>From the lesson</strong><p>${h(t.meaning)}</p><p>${h(t.connection)}</p></div>
        <label for="wj-note">In my own words <small>· Optional</small></label>
        <textarea id="wj-note" dir="auto" maxlength="600" rows="4" placeholder="Explain it to a friend, try an example or write a question.">${h(e.note)}</textarea>
        <div class="wj-row">${act('note','Save my wording','class="primary"')}${act('remove','Remove entry','class="wj-remove"')}</div>
        <p class="wj-source">${h(chapter(id))}</p></div>`);
      focusTitle();
    }
    function filtered(){
      const list=available().filter(e=>{
        const t=dictionary.get(e.term);
        return (!filter||filter===t.section)&&(!search.trim()||
          [t.word,t.guide,t.type,t.meaning,t.connection,e.note].some(x=>match(x,search)));
      });
      if(sort==='az')list.sort((a,b)=>dictionary.get(a.term).word.localeCompare(dictionary.get(b.term).word,undefined,{sensitivity:'base'}));
      return list;
    }
    function titleLine(t){
      return `<span class="wj-headword">${glyph(t)}</span>${t.guide?`<span class="wj-guide">${h(t.guide)}</span>`:''}`;
    }
    function groupBy(list,render){
      return Object.entries(sections).map(([k,title])=>{
        const rows=list.filter(e=>dictionary.get(e.term).section===k);
        return !rows.length?'':`<section class="wj-group"><h3>${h(title)}</h3>${rows.map(e=>render(e,dictionary.get(e.term))).join('')}</section>`;
      }).join('');
    }
    function results(){
      const list=filtered();
      get('.wj-total').textContent=count(list.length)+(search||filter?' shown':'');
      const cards=groupBy(list,(e,t)=>{
        const open=act('edit',titleLine(t),'class="wj-name" data-term="'+e.term+'"');
        const meaning=`<p>${h(t.meaning)}</p>${e.note?`<p class="wj-mine" dir="auto">${h(e.note)}</p>`:''}`;
        return `<article class="wj-item">${open}${study?`<details><summary>Check meaning</summary>${meaning}</details>`:meaning}</article>`;
      });
      get('.wj-results').innerHTML=cards||`<p class="wj-empty">No entries match. Try another word or section.</p>`;
      get('[data-wj=study]').textContent=study?'Show meanings':'Hide meanings';
      get('[data-wj=study]').setAttribute('aria-pressed',String(study));
      get('[data-wj=print]').disabled=get('[data-wj=quiz]').disabled=!list.length;
    }
    function fileTools(){
      return `<details class="wj-files" ${inTab()?'open':''}>
        <summary>Journal file</summary>
        <p>${inTab()?'These words stay in this tab. Download a file before signing out or closing the tab. Open it next time to pick up where you left off.':'Take a copy of your journal with you, or add missing entries from a journal file.'}</p>
        <div class="wj-row">${available().length?act('download','Download journal','class="wj-link"'):''}
        ${act('import','Open journal file','class="wj-link"')}
        <input id="wj-file" type="file" accept=".json,application/json" hidden></div>
        <p>Files include all your saved words and personal notes. Keep yours in a private folder.</p>
      </details>`;
    }
    function download(){
      const entries=available().map(({term,note})=>({term,word:dictionary.get(term).word,note}));
      const value=JSON.stringify({format:'zion-word-journal-v1',entries},null,2);
      const link=document.createElement('a');
      link.download='Words-Worth-Keeping.json';
      link.href=URL.createObjectURL(new Blob([value],{type:'application/json;charset=utf-8'}));
      dialog.append(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(link.href),5000);
      api.journalExported?.();
      message('Check your downloads for Words-Worth-Keeping.json.');
    }
    async function importFile(file){
      if(!file||!dialog||writing||lastTerm)return;
      message('Reading your journal file…');
      const current=dialog,expected=epoch;
      writing=true;
      const invalid='Choose a Words Worth Keeping journal file (.json).';
      let added=0;
      try{
        if(file.size>2000000)throw Error(invalid);
        let data;
        try{data=JSON.parse(await file.text());}catch{throw Error(invalid);}
        if(current!==dialog||expected!==epoch)return;
        if(data?.format!=='zion-word-journal-v1'||!Array.isArray(data.entries)||data.entries.length>dictionary.size)throw Error(invalid);
        const seen=new Set(),rows=[];
        for(const entry of data.entries){
          const {term,note}=entry||{};
          if(!dictionary.has(term)||seen.has(term)||typeof note!=='string'||note.length>600||note.includes('\0'))throw Error(invalid);
          seen.add(term);
          if(!book.has(term))rows.push({term,note});
        }
        if(!rows.length)return message('No new words. Your existing entries are unchanged.');
        if(!window.confirm(`Add ${count(rows.length)} and their notes to ${inTab()?'this tab':'your school account'}? Existing entries keep their wording.`))return;
        for(const entry of rows.reverse()){
          if(current!==dialog||expected!==epoch)return;
          message(`Adding ${added+1} of ${rows.length}…`);
          let row=await api.wordJournal('keep',inTab()?entry:{term:entry.term});
          if(current!==dialog||expected!==epoch)return;
          if(entry.note&&!row.note){
            try{
              row=await api.wordJournal('edit',{term:entry.term,note:entry.note,version:row.version});
            }catch{
              throw Error('Your wording for '+dictionary.get(entry.term).word+' could not be saved. Keep the original file and copy that note into the entry.');
            }
          }
          if(current!==dialog||expected!==epoch)return;
          book.set(entry.term,row);added++;
        }
        search=filter='';
        await load(expected);
        if(dialog!==current)return;
        listing();message(`Added ${count(added)}. Existing entries kept their wording.${inTab()?' Download a new file to keep your changes.':''}`);
      }catch(error){
        if(dialog===current){
          if(added){refresh();listing();}
          message((added?'Added '+added+' before stopping. ':'')+error.message,true);
        }
      }finally{writing=false;}
    }
    function listing(){
      lastTerm='';
      const total=available().length;
      if(!total){
        pane(`${fileTools()}<div class="wj-empty"><h3 tabindex="-1" data-wj-focus>A word worth keeping</h3>
        <p>When a word catches your attention, tap its dotted underline or choose it under <b>Words to keep</b>. It will find its place here.</p>
        <p>You can listen again where there’s a recording, put the idea in your own words and print a page for practice.</p>
        <div class="wj-shelves">${Object.values(sections).map(k=>`<div>${h(k)}</div>`).join('')}</div></div>`);
        focusTitle();return;
      }
      const categories=Object.entries(sections).map(([k,name])=>{
        const n=available().filter(e=>dictionary.get(e.term).section===k).length;
        return !n?'':`<option value="${k}" ${filter===k?'selected':''}>${h(name)} (${n})</option>`;
      }).join('');
      if(filter&&!available().some(e=>dictionary.get(e.term).section===filter))filter='';
      pane(`<div class="wj-find"><input type="search" value="${h(search)}" id="wj-search" aria-label="Search my journal" placeholder="Find a word or meaning" maxlength="100">
        <select id="wj-section" aria-label="Filter by section"><option value="">All sections</option>${categories}</select></div>
        <div class="wj-row wj-countbar"><span class="wj-total" role="status" tabindex="-1" data-wj-focus></span>
        <select id="wj-sort" aria-label="Order within each section"><option value="new">Newest first</option><option value="az" ${sort==='az'?'selected':''}>Alphabetical</option></select>
        ${act('study','Hide meanings','class="wj-link"')}</div>
        <div class="wj-print-options"><div class="wj-row">${act('print','Print study sheet','class="wj-print-button"')}${act('quiz','Print blank quiz','class="wj-print-button"')}</div>
        <label><input type="checkbox" id="wj-include" ${showMine?'checked':''}> Include my notes on the study sheet</label></div>
        ${fileTools()}<div class="wj-results"></div>`);
      results();focusTitle();
    }
    async function open(trigger,id){
      stop();origin=trigger;
      dialog=document.createElement('dialog');
      dialog.id='word-journal';dialog.setAttribute('aria-labelledby','wj-title');
      dialog.innerHTML=`<header class="wj-top"><div><span>Words Worth Keeping</span><h2 id="wj-title">My Word Journal</h2></div>
        ${act('close','Close','class="wj-close"')}</header>
        <div class="wj-status" role="status"></div>
        <div class="wj-body"><p>Opening your journal…</p></div>
        <div class="wj-foot"></div>`;
      dialog.addEventListener('cancel',event=>{event.preventDefault();if(leave()){stop();closeNow();}});
      document.body.append(dialog);document.body.classList.add('wj-open');dialog.showModal();
      const current=dialog;
      try{
        if(!await load(epoch)||dialog!==current)return;
        get('.wj-foot').textContent=inTab()?'This tab only · Download a journal file before you leave.':'Saved to your school account. Entries stay out of teacher reports and grades.';
        if(id&&book.has(id))edit(id);else listing();
      }catch(e){
        if(current!==dialog)return;
        pane(act('retry','Try again','class="secondary"'));message(e.message,true);
      }
    }
    function print(quiz){
      const list=filtered();if(!list.length)return;
      let sheet=document.getElementById('wj-print');
      if(!sheet){sheet=document.createElement('div');sheet.id='wj-print';document.body.append(sheet);}
      const item=(e,t)=>`<article><div>${quiz?glyph(t):titleLine(t)}</div>${quiz?
        '<div class="wj-blank"></div>':`<div><p>${h(t.meaning)}</p><p>${h(t.connection)}</p>${showMine&&e.note?`<p class="wj-mine" dir="auto">${h(e.note)}</p>`:''}</div>`}</article>`;
      sheet.innerHTML=`<div class="wj-caption">ZION outSchool · Words Worth Keeping</div>
        <h1>${quiz?'Word study · practice quiz':'My Word Journal'}</h1>
        <p class="wj-by">${quiz?'Name _____________________   Date ___________':h(sessionName)} · ${count(list.length)}</p>
        ${quiz?'<p>Give the meaning, sound or job of each entry. Add an example if you can.</p>':''}
        ${groupBy(list,item)}`;
      const tidy=()=>sheet.remove();
      window.addEventListener('afterprint',tidy,{once:true});
      try{window.print();}catch{tidy();message('Printing is unavailable here. Try opening the portal in a full browser.',true);}
    }
    async function keep(btn){
      const id=btn.dataset.wjKey;
      if(!dictionary.has(id))return;
      if(!loaded)return open(btn);
      if(book.has(id))return open(btn,id);
      const expected=epoch;
      const notice=btn.closest('.wj-offer')?.querySelector('.wj-message');
      const report=(text,bad)=>{
        if(notice){
          notice.textContent=text;notice.classList.toggle('error',!!bad);
        }else{
          let toast=document.querySelector('.wj-toast');
          if(!toast){
            toast=document.createElement('div');toast.className='wj-toast';toast.setAttribute('role','status');
            document.querySelector('.reader').append(toast);
          }
          toast.textContent=text;toast.classList.toggle('error',!!bad);
          setTimeout(()=>{if(toast.textContent===text)toast.remove();},bad?6500:3000);
        }
      };
      btn.disabled=true;writing=true;
      try{
        const row=await api.wordJournal('keep',{term:id});
        if(expected!==epoch)return;
        book=new Map([[id,row],...book]);loaded=true;refresh();
        report(inTab()?'Kept in this tab. Download My Word Journal before signing out.':'Saved to '+sections[dictionary.get(id).section]+'. Tap again to add your own words.');
      }catch(e){if(expected===epoch)report('Couldn’t save. '+e.message,true);}
      finally{btn.disabled=false;writing=false;}
    }
    async function action(btn){
      const a=btn.dataset.wj;
      if(writing)return;
      if(a==='download')return download();
      if(a==='import')return get('#wj-file').click();
      if(a==='keep')return keep(btn);
      if(a==='open')return open(btn);
      if(a==='retry'){const b=origin;closeNow();return open(b);}
      if(a==='close'){if(leave()){stop();closeNow();}return;}
      if(a==='study'){study=!study;results();return;}
      if(a==='print'||a==='quiz')return print(a==='quiz');
      if(a==='edit')return edit(btn.dataset.term);
      if(a==='back'){if(leave()){stop();listing();}return;}
      if(!['note','remove'].includes(a)||!lastTerm)return;
      const id=lastTerm,e=book.get(id),current=dialog;
      if(a==='remove'&&!window.confirm('Remove this entry and your wording from your journal? You can add the lesson entry again.'))return;
      const box=get('#wj-note'),note=box.value;
      btn.disabled=box.readOnly=writing=true;
      try{
        const saved=await api.wordJournal(a==='note'?'edit':'remove',{term:id,note,version:e.version});
        if(dialog!==current)return;
        if(a==='remove'){
          book.delete(id);search='';listing();message('Entry removed.');
        }else{
          book.set(id,saved);dirty=false;message(inTab()?'Saved in this tab. Download an updated file from All my entries.':'Your wording is saved.');
        }
        refresh();
      }catch(error){message(error.message,true);}
      finally{writing=btn.disabled=box.readOnly=false;}
    }
    document.addEventListener('input',event=>{
      if(event.target.id==='wj-search'){search=event.target.value;results();}
      if(event.target.id==='wj-note'){dirty=event.target.value!==book.get(lastTerm)?.note;message(dirty?'Your wording has unsaved changes.':'');}
    });
    document.addEventListener('change',event=>{
      const el=event.target;
      if(el.id==='wj-section'){filter=el.value;results();}
      if(el.id==='wj-sort'){sort=el.value;results();}
      if(el.id==='wj-include')showMine=el.checked;
      if(el.id==='wj-file'){
        const file=el.files?.[0];el.value='';
        importFile(file);
      }
    });
    return {enter,clear,mount,action,offer,launcher,pending:()=>writing||dirty};
  }
  return {connect,dictionary,locations};
})();
