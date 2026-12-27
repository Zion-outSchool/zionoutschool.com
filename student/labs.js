window.crossingLabs=({html,save,notice})=>{
 let talk,playing,context,queue=[],nodes=[],frame,book,slow=false;
 function stop(){
  if(talk){talk.pause();talk=null;}
  playing?.classList.remove('sounding');playing?.removeAttribute('aria-busy');playing=null;
  queue.forEach(clearTimeout);queue=[];nodes.forEach(a=>{try{a.stop();}catch{}});nodes=[];
  document.querySelectorAll('.hit').forEach(el=>el.classList.remove('hit'));cancelAnimationFrame(frame);
 }
 function voice(el){
  const same=playing===el;stop();if(same)return;
  talk=new Audio('/student/voice/'+el.dataset.clip+'.mp3');
  playing=el;el.classList.add('sounding');el.setAttribute('aria-busy','true');
  talk.playbackRate=slow ? .78 : 1;
  talk.onended=()=>{if(playing===el)stop();};
  talk.play().catch(e=>{if(e.name!=='AbortError'){stop();notice('Audio could not play. Try again or use the written cues.');}});
 }
 function tapView(pattern){
   const desc=Array.from(pattern,n=>n==='1'?'one knock':'two knocks').join(', pause, ');
   return `<button type="button" data-taps="${pattern}" class="playknock">▶ Listen</button>
     <span class="dots" role="img" aria-label="${desc}">${Array.from(pattern,n=>'<span>'+('<i>●</i>'.repeat(+n))+'</span>').join('<em>|</em>')}</span>`;
 }
 function play(el){
   const dots=el.nextElementSibling.querySelectorAll('i');stop();playing=el;el.classList.add('sounding');el.setAttribute('aria-busy','true');
   let start,tempo=slow?1.32:1;
   try{
    context??=new (window.AudioContext||window.webkitAudioContext)();
    if(context.state==='suspended')context.resume();
    start=context.currentTime+.05;
   }catch{notice('Use the flashing marks to read the pattern.');}
   let t=0,j=0;
   for(const count of el.dataset.taps){
    for(let k=0;k<+count;k++){
     if(start){
      const rate=context.sampleRate,buffer=context.createBuffer(1,rate*.21,rate),chunk=buffer.getChannelData(0);
      for(let i=0;i<chunk.length;i++){
        const sec=i/rate;
        chunk[i]=(1-Math.exp(-sec*2300))*(.51*Math.sin(sec*1190)*Math.exp(-sec*29)+.31*Math.sin(sec*3010)*Math.exp(-sec*51)+.35*(Math.random()-.5)*Math.exp(-sec*120));
      }
      const a=context.createBufferSource();a.buffer=buffer;a.connect(context.destination);a.start(start+t/1000);nodes.push(a);
     }
     const dot=dots[j++];
     queue.push(setTimeout(()=>dot.classList.add('hit'),t+35),setTimeout(()=>dot.classList.remove('hit'),t+252));t+=320*tempo;
    } t+=590*tempo;
   }
   queue.push(setTimeout(()=>{if(playing===el)stop();},t-560*tempo));
 }
 const note=msg=>'<div aria-live="polite" class="labnote">'+msg+'</div>';
 const button=(id,label,on)=>`<button type="button" data-use="${id}"${on===undefined?'':` aria-pressed="${on}"`} class="labbtn">${label}</button>`;
 const choose=(name,items)=>`<div class="controls">${items.map(([key,v])=>button(key,v,key===name)).join('')}</div>`;
 function drawWave(p){
  const move=+p/100*608-46;
  return `<svg viewBox="0 0 530 114" role="img" aria-label="A pulse of crowded air particles moves across. One copper dot moves only a little, then comes back.">
    <text x="12" y="18">Voice</text><text x="508" y="18" text-anchor="end">Ear</text><path d="M185 28v65" stroke="#a54323" stroke-width="1" stroke-dasharray="2 3"/>
    ${Array.from({length:33},(_,i)=>{
      const x=20+15*i, d=x-move, r=x+22*Math.exp(-(d*d)/1200);
      return [41,61,81].map(y=>`<circle fill="${i===11&&y===61?'#ad4827':'#366858'}" r="${i===11&&y===61?6:3.1}" cx="${r.toFixed(1)}" cy="${y}"/>`).join('');
    }).join('')}
    <path d="M179 102l6-6 6 6" fill="none" stroke="#a54323" stroke-width="2"/></svg>`;
 }
 function mouth(state){
  const hum=state==='hum',open=state==='open',desc=hum?'Nasal hum · lips closed, soft palate lowered. Air leaves through the nose.':open?'Release · lips part and trapped air escapes into the next sound.':'Seal · lips closed, soft palate raised against the throat. Air pressure builds briefly.';
  return `<svg viewBox="0 0 460 282" role="img" aria-label="Side view. ${desc}">
    <defs><marker id="tip" orient="auto" markerWidth="5" markerHeight="5" refX="4" refY="2.5"><path d="M0 0L5 2.5L0 5Z" fill="#a64220"/></marker></defs>
    <path d="M129 261L134 216Q116 189 102 146Q76 49 170 16Q244 -4 288 43L300 65L345 104Q346 114 322 116L324 131Q338 142 317 146Q327 157 320 166Q328 201 304 207L238 207L240 261" fill="#eddbc3" stroke="#7d684f" stroke-width="2"/>
    <path d="M290 69l11 2M294 77l4 1" stroke="#183c34" stroke-width="3" stroke-linecap="round"/>
    <path fill="#fffdf6" d="M172 257L172 98Q200 61 268 82L317 105L330 109L322 117L286 107Q238 97 215 120L274 119Q314 120 319 139L320 ${open?158:144}Q295 145 272 144Q211 141 207 206L207 257Z"/>
    <path fill="#c7896a" stroke="#95624b" stroke-width="1.5" d="M211 202Q186 118 302 143Q275 166 244 169L230 198Z"/>
    <path d="M285 119 Q249 113 221 117 ${hum?'Q207 122 213 147':'Q193 112 173 102'}" fill="none" stroke="#986134" stroke-width="9" stroke-linecap="round"/>
    <path d="M308 ${open?137:145}l23 ${open?1:0} M308 ${open?158:145}l21 0" stroke="#99472e" stroke-width="5" stroke-linecap="round"/>
    ${open?'<rect x="315" y="141" width="26" height="13" fill="#f9f7ee"/>':''}
    <path class="flow" d="${hum?'M189 246V107Q226 68 288 98L355 119':open?'M189 246V154Q191 129 253 130L304 136L365 150':'M189 246V154Q191 129 240 132L294 135'}" marker-end="url(#tip)"/>
    ${!hum&&!open?'<g fill="#ab4927"><circle cx="266" cy="139" r="3"/><circle cx="297" cy="128" r="3"/><circle cx="302" cy="138" r="3"/></g>':''}
    <g stroke="#3c5c50" stroke-width="1.2" fill="none"><path d="M92 90L${hum?'213 135':'182 107'}M103 213L168 217M356 92L316 103M370 168L326 153"/></g>
    <g><text x="7" y="84">Soft palate</text><text x="8" y="211">Voice box</text><text x="350" y="83">Nose</text><text x="373" y="175">Lips</text><text x="149" y="277">From lungs</text></g>
    <path d="M162 218l19-5M215 218l-18-5" stroke="#89594f" stroke-width="6" stroke-linecap="round"/></svg>
    <div class="small">Side view · simplified airflow model</div>${note(desc)}`;
 }
 const butterfly=d=>`<svg class="insect ${d==='fold'?'folded':''}" viewBox="0 0 380 188" role="img" aria-label="A butterfly. The left outline can reflect across the center and cover its right partner.">
    <defs><g id="wing"><path d="M190 92C70 -34 21 6 59 69Q72 94 110 106C60 151 155 211 190 109Z" fill="#cc7645" stroke="#173d33" stroke-width="6"/><path d="M190 98L54 35M190 98L110 106M190 98L118 167M190 98L84 89M190 98L132 38M190 98L160 147" fill="none" stroke="#193c33" stroke-width="2"/>
    <g fill="#ffdfa1" stroke="#183c34" stroke-width="5"><circle cx="95" cy="42" r="13"/><circle cx="131" cy="134" r="10"/><circle cx="74" cy="63" r="5"/><circle cx="91" cy="74" r="4"/></g></g></defs>
    <use href="#wing" transform="translate(380 0) scale(-1 1)"/><g class="turnwing"><use href="#wing"/></g><ellipse cx="190" cy="101" rx="6" ry="51" fill="#15392f"/>
    <path d="M190 68Q174 28 162 34M190 68Q211 26 217 34" fill="none" stroke="#143c32" stroke-width="3"/>
    <path d="M190 3V185" stroke="#7d6550" stroke-width="2" stroke-dasharray="4 3"/></svg>`;
 const trails={
   greek:[['φ','phi · ph · f as in fish'],['ω','omega · ō · oh'],['ν','nu · n as in nose'],['ή','eta with an accent · ē · stress the AY']],
   hebrew:[['מַ','Mem · begin at the right with /m/. The small line below is a vowel mark called patah. It supplies the a in the first syllable.'],['יִ','Yod · move one place left. The dot below is a vowel mark called hiriq. Together you get “yi.”'],['ם','Final mem · finish on the left with a hum.']]
 };
 function letters(k,d){
   const he=k==='hebrew',arr=trails[k];
   return `<div class="over">${he?'← Read toward the left':'Read toward the right →'}</div>
    <div class="glyphs" lang="${he?'he':'el'}" dir="${he?'rtl':'ltr'}">${arr.map(([v],i)=>button(i,i?v:'<u>'+v+'</u>',d.seen.includes(String(i)))).join('')}</div>
    ${d.error?'<div class="rethink" role="alert">'+(d.seen.length?'Try the next unmarked letter '+(he?'to the left.':'to the right.'):'Begin with the underlined letter at the '+(he?'right.':'left.'))+'</div>':note(arr[d.at]?.[1]||'Tap the underlined letter first.')}
    <div dir="ltr">${he?'Guide → MY-yim':'Guide → foh-NAY'}</div><button type="button" class="listen" data-clip="${he?'mayim':'phone'}">▶ Hear the word</button>`;
 }
 const keys=one=>one==='come'?['Come','Wait']:['Wait','Come'];
 function code(d){
   const acts=keys(d.key);
   return `<strong>One knock means …</strong>${choose(d.key,[['come','One = Come'],['wait','One = Wait']])}
    ${d.key?`<p>●   ${acts[0]}　·　● ●   ${acts[1]}</p><div class="tapbox">${tapView(/^[12]{3}$/.test(d.seq)?d.seq:'212')}</div>
    <p>Choose the three actions in order.</p><div class="controls">${['Come','Wait','Undo','Clear'].map(x=>button(x,x)).join('')}</div>
    <div class="decoded">${[0,1,2].map(i=>html(d.picks[i])||'…').join('　·　')}</div>
    ${button('test','Test my reading')}${d.result&&!d.valid?'<div class="rethink" role="alert">'+html(d.result)+'</div>':note(html(d.result)||'Each group of dots stands for one instruction.')}`:'<p>Choose a key to receive your message.</p>'}`;
 }
 function built(d){
    const part=(name,title,list)=>`<label>${title}<select data-select="${name}"><option value="">Choose</option>${list.map(v=>`<option ${v===d[name]?'selected':''}>${v}</option>`).join('')}</select></label>`;
    return `<div class="build">${part('one','Start A',['b','p','t','s'])}${part('end','Shared ending',['in','ill','it'])}${part('two','Start B',['b','p','t','s'])}</div>
      ${note(!d.valid?'Pick two different starting sounds.':'<b class="largeword">'+html(d.one+d.end)+'　'+html(d.two+d.end)+'</b>')}`;
 }
 const layouts={
    cabins:d=>`<div class="twins cabinKeys">${['pine','cedar'].map((name,i)=>`<div>${button(name,i?'Cedar cabin':'Pine cabin',d.at===name)}
      ${d.seen.includes(name)?`<p>●　${i?'All well':'Send help'}<br>● ●　${i?'Send help':'All well'}</p>`:'<p>Open this key</p>'}</div>`).join('')}</div>${d.at?`<div class="tapbox">${tapView('2')}</div>`:''}`,
    mouth:d=>choose(d.at,[['hum','1 · Hum /m/'],['close','2 · Seal for /b/'],['open','3 · Release']])+mouth(d.at||'hum'),
    wave:d=>`<div id="waveview">${drawWave(d.at||0)}</div><input aria-label="Time in the air model" type="range" min="0" max="100" value="${Number(d.at)||0}" data-range="wave">${button('run','▶ Play from start')}`,
    parts:d=>choose(d.at,[['two','bi'],['lip','labi'],['al','al']])+note(({two:'bi- · two',lip:'labi- · lip, from Latin labium',al:'-al · relating to'})[d.at]||'Open each piece of bilabial.'),
    wing:d=>butterfly(d.at)+choose(d.at||'spread',[['spread','Open wings'],['fold','Fold along the middle']]),
    build:built,code,greek:d=>letters('greek',d),hebrew:d=>letters('hebrew',d)
 };
  function get(k){return book[k]??={seen:[]};}
  function refresh(el,focus){
    const k=el.dataset.lab, data=get(k);
    el.innerHTML=layouts[k](data);
    if(focus)el.querySelector(focus)?.focus({preventScroll:true});
  }
  function viewWave(el,progress){
    const d=get('wave');
    d.at=progress;
    el.querySelector('[data-range]').value=progress;
    el.querySelector('#waveview').innerHTML=drawWave(progress);
    if(progress>=70&&!d.seen.includes('moved')){d.seen.push('moved');save();}
  }
  function update(el,x){
    const k=el.dataset.lab,d=get(k);
    if(k==='wave'){
      cancelAnimationFrame(frame);
      let t;
      const pulse=now=>{
        t??=now;
        const p=Math.min(100,(now-t)/42);
        viewWave(el,p);
        if(p<100)frame=requestAnimationFrame(pulse);else save();
      };
      frame=requestAnimationFrame(pulse);return;
    }
    if(k==='code'){
      if(x==='come'||x==='wait'){
        if(x===d.key)return;
        d.key=x;d.picks=[];d.seq=['112','212','121','211'][Math.floor(Math.random()*4)];d.result='';
      }else if(x==='test'){
        const seq=Array.from(d.seq,n=>keys(d.key)[n-1]),ix=seq.findIndex((v,i)=>d.picks[i]!==v);
        d.valid=ix<0;
        if(!d.valid&&d.picks.length===3)d.retried=true;
        d.result=d.valid?'Exactly. All three actions match your key.':d.picks.length<3?'Choose three actions, one per group.':'Check group '+(ix+1)+'. Count its dots and check your key. Use Undo or Clear to change the reading.';
      }else{
        if(x==='Undo')d.picks.pop();
        else if(x==='Clear')d.picks=[];
        else if(d.picks.length<3)d.picks.push(x);
        else {d.result='Three actions are in place. Test them or use Undo.';refresh(el);return;}
        d.result='';
      }
      if(x!=='test')d.valid=false;
      d.seen=d.valid?['valid']:[];
    }else{
      d.error=!!(trails[k]&&+x>d.seen.length);
      if(d.error)d.usedCue=true;
      if(!d.error){if(!d.seen.includes(x)) d.seen.push(x);d.at=x;}
    }
    if(k==='wing'){
      const svg=el.querySelector('.insect');svg.classList.toggle('folded',x==='fold');
      el.querySelectorAll('[data-use]').forEach(v=>v.setAttribute('aria-pressed',v.dataset.use===x));
    }else refresh(el,'[data-use="'+x+'"]');
    save();
    if(k==='cabins')play(el.querySelector('[data-taps]'));
  }
  function init(data){
    book=data;
    document.querySelectorAll('[data-pattern]').forEach(el=>{el.innerHTML=tapView(el.dataset.pattern);});
    document.querySelectorAll('[data-lab]').forEach(el=>refresh(el));
    const rate=document.querySelector('[data-rate]');if(rate)rate.checked=slow;
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b||b.disabled)return;
    if(b.dataset.clip)voice(b);
    if(b.dataset.taps)play(b);
    if(b.dataset.use)update(b.closest('[data-lab]'),b.dataset.use);
  });
  document.addEventListener('input',e=>{
    const el=e.target;
    if(el.hasAttribute('data-rate')){slow=el.checked;if(talk)talk.playbackRate=slow ? .78 : 1;}
    if(el.dataset.range){cancelAnimationFrame(frame);viewWave(el.closest('[data-lab]'),+el.value);}
  });
  document.addEventListener('change',e=>{
    const el=e.target;
    if(el.dataset.range)save();
    if(!el.dataset.select)return;
    const d=get('build');
    d[el.dataset.select]=el.value;
    d.valid=!!(d.one&&d.end&&d.two&&d.one!==d.two);
    d.seen=d.valid?['valid']:[];
    refresh(el.closest('[data-lab]'),'[data-select="'+el.dataset.select+'"]');save();
  });
  return {init,stop};
};
