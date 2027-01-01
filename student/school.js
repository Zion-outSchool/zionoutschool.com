const ZION_SUPABASE_URL = 'https://zwoivkqmnriwtokpbmdo.supabase.co';
const ZION_SUPABASE_KEY = 'sb_publishable_Phy4E8oKXWHcIfJZnDhxAA_DXEAyZ5g';

// Separate tab-scoped sign-in. Only the publishable key may appear here.
// Roles, rosters, release dates, versions and grading are enforced by PostgreSQL.
window.zionLearning=(()=>{
  'use strict';
  const params=new URLSearchParams(location.hash.slice(1));
  const activation=params.get('type')==='invite';
  const expired=params.has('error')||params.has('error_code');
  if(activation||expired)history.replaceState(null,'',location.pathname);
  let client, storage, opening=false, owner=null, practice=false, classes=[], profile, section;
  let warning='', timer, draining, logout=false;
  const pending=new Map();
  const program=window.learningProgram;
  const lessons=program.lessons=window.crossing;
  program.outline[0].units[0].lessons=lessons.slice(0,8).map(l=>l.question);
  for(const l of window.crossing.slice(8)){const u=program.outline.flatMap(a=>a.units).find(u=>u.number===l.investigation);if(u)u.lessons[(l.number-9)%4]=l.question;}
  const empty=()=>({state:'new',version:0,answers:[],fields:{},models:{},checks:{},tries:{},drafts:{},evidence:{},step:0,furthest:0,percent:null,feedback:'',journal:'',quiet:0});
  const done=w=>['submitted','reviewed'].includes(w.state);
  const ok=x=>{if(!x)throw Error('Reopen your course to see the parts available to you.');};
  const course=id=>{const c=classes.find(c=>c.id===id);ok(c);return c;};
  const get=(c,n)=>({...empty(),...c.parts[n]});
  const responses=(w,n)=>lessons[n-1].pages.flatMap(p=>p.tasks.map(t=>{
    const x=w.fields[t.id],first=w.tries?.[t.id];
    return {label:t.answer===null?'Ungraded prediction · '+t.q:window.wordsStudy.wording(t,w),
      text:t.choices?window.wordsStudy.choices(t,w)[x]+(Number.isInteger(first)&&first!==x?' · corrected after feedback':''):x};
  }));
  function withAnswers(w,n){
    if(done(w))w.answers=responses(w,n);
    return w;
  }
  // Restore only expected activity shapes before projecting another person's report.
  function checkedPart(w,n){
    const clean={...w,fields:{},models:{},tries:{},evidence:{}};
    if(w.models?.wordsEdition?.v===1)clean.models.wordsEdition={v:1,
      older:lessons[n-1].pages.flatMap(p=>p.tasks.map(t=>t.id)).filter(id=>Array.isArray(w.models.wordsEdition.older)&&w.models.wordsEdition.older.includes(id))};
    const primitive=v=>typeof v==='string'||Number.isInteger(v)?v:undefined;
    for(const page of lessons[n-1].pages){
      for(const {id} of page.tasks){
        const item=w.evidence?.[id]||{};
        clean.fields[id]=primitive(w.fields?.[id]);
        clean.tries[id]=primitive(w.tries?.[id]);
        clean.evidence[id]={first:primitive(item.first),last:primitive(item.last),accepted:item.accepted===true,
          tried:Array.isArray(item.tried)?item.tried:[],edited:item.edited===true,help:item.help===true};
      }
      for(const [key] of page.need){
        const m=w.models?.[key];
        if(!Array.isArray(m?.seen))continue;
        clean.models[key]={seen:m.seen,finished:typeof m.finished==='string'?m.finished.slice(0,24):null,
          first:Array.isArray(m.first)?m.first.slice(0,5).map(i=>Number.isInteger(i)&&i>=0&&i<8?i:null):[],
          source:[0,1].includes(m.source)?m.source:null,usedCue:!!m.usedCue,retried:!!m.retried,
          seq:typeof m.seq==='string'?m.seq.slice(0,3):'',picks:Array.isArray(m.picks)?m.picks.map(primitive):[],
          one:primitive(m.one),two:primitive(m.two),end:primitive(m.end),key:primitive(m.key)};
      }
    }
    return clean;
  }
  function report(c,student=false){
    return window.twoKnocks.make(n=>get(c,n),{id:c.id,course:c.course||c.id,subject:c.subject||c.name,
      name:student?profile.name:c.name,through:c.through},student);
  }
  function connect(){
    if(client)return client;
    if(!window.supabase)throw Error('The sign-in service did not load. Reload this page.');
    try{storage=window.sessionStorage;}catch{throw Error('Allow session storage for the school website to sign in.');}
    client=window.supabase.createClient(ZION_SUPABASE_URL,ZION_SUPABASE_KEY,{
      auth:{storage,storageKey:'zion-study-v1',persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}
    });
    client.auth.onAuthStateChange((event,session)=>{
      if(owner&&!logout&&(event==='SIGNED_OUT'||(session&&session.user.id!==owner))){
        storage.removeItem(tabKey);storage.removeItem(previewKey);
        owner=null;
        document.body.textContent='Your session ended. Sign in again to continue.';
        location.replace('/student-portal');
      }
    });
    return client;
  }
  async function rpc(op,args={}){
    const {data,error}=await connect().rpc('zion_study',{op,args});
    if(error){
      if(error.code==='40001'||error.code==='22023')throw Error(error.message);
      if(error.code==='42501')throw Error('This account does not have access to that work. Check your student invitation or teaching assignment with ZION.');
      if(error.code==='23505')throw Error('This work has changed in another tab. Copy any new text, then reload.');
      throw Error('The school could not confirm this request. Check your connection and try again.');
    }
    return data;
  }
  // A practice supplement can be used while the site and database releases differ.
  // Only the staff member's own successful practice response establishes this limit.
  // Never convert an RPC error, a classroom record or a missing login to local work.
  const previewKey='zion-practice-release-v1';
  let limit=lessons.length, currentNumber=0;
  const trial=id=>!!owner&&profile?.staff===true&&owner===profile.id&&id===owner;
  function preview(n){
    return trial(owner)&&limit<lessons.length&&(n==null||n>limit&&n<=lessons.length);
  }
  function previewCopy(){
    const raw=storage.getItem(previewKey);
    if(!raw)return {};
    const data=JSON.parse(raw);
    if(data.owner!==owner){storage.removeItem(previewKey);return {};}
    return data.parts;
  }
  function appendPractice(c,reporting=false){
    if(!trial(c.id))return;
    ok(Number.isInteger(c.through)&&c.through>=8);
    limit=Math.min(lessons.length,c.through);
    if(!preview())return;
    const local=previewCopy();
    for(let n=limit+1;n<=lessons.length;n++){
      const w=local[n];if(!w)continue;
      if(reporting){
        const {journal,returned,drafts,answers,...shown}=w;
        shown.fields=Object.fromEntries(Object.entries(w.evidence||{}).map(([id,row])=>[id,row.last]));
        c.parts[n]=shown;
      }else c.parts[n]=w;
    }
    c.through=lessons.length;
  }
  function tabRecord(id,n,w,version){
    ok(trial(id)&&preview(n));
    const parts=previewCopy();
    ok((parts[n]?.version??0)===version);
    parts[n]={...w,version:version+1};
    try{storage.setItem(previewKey,JSON.stringify({owner,parts}));}
    catch{throw Error('Practice could not be saved in this tab. Keep a copy of your response.');}
    return parts[n];
  }
  function tabReview(a){
    const w=previewCopy()[a.number];ok(w?.state==='submitted'&&a.enrollment===owner);
    const update={...w,state:a.state,feedback:a.feedback};
    if(a.state==='reviewed')Object.assign(update,{percent:a.percent,ratings:a.ratings,participation:a.participation});
    else{
      ok(a.state==='revise'&&a.feedback?.trim());
      const i=lessons[a.number-1].pages.length-1;
      update.step=update.furthest=i;delete update.checks[i];update.returned=JSON.stringify(w.fields);
    }
    return tabRecord(a.enrollment,a.number,update,a.version);
  }
  const saving=()=>pending.size!==0||!!draining;
  const status=()=>warning||(saving()?'Saving…':preview(currentNumber)?'✓ Saved in this tab only':'✓ Saved to ZION');
  function show(){
    const el=document.querySelector('#saving');
    if(el){el.textContent=status();el.classList.toggle('lost',!!warning);}
  }
  async function drain(){
    while(pending.size){
      const [key,entry]=pending.entries().next().value;
      const {c,n,work}=entry;
      const old=get(c,n);
      const reply=trial(c.id)&&preview(n)?tabRecord(c.id,n,work,old.version):await rpc('save',{enrollment:c.id,number:n,version:old.version,work});
      const cur=c.parts[n];
      cur.version=reply.version;
      if(reply.submittedAt)cur.submittedAt=reply.submittedAt;
      if(pending.get(key)===entry)pending.delete(key);
    }
  }
  async function flush(){
    clearTimeout(timer);
    if(!draining&&pending.size){
      draining=drain().then(()=>{warning='';},e=>{
        warning='Unsaved · '+e.message;
        throw Error(warning);
      }).finally(()=>{draining=null;show();});
    }
    await draining;
    if(pending.size)return flush();
  }
  function background(){flush().catch(()=>show());}
  function put(id,n,data){
    const c=course(id),key=id+'/'+n,old=get(c,n);
    ok(n>0&&n<=c.through&&(!done(old)||pending.has(key)));
    const work=structuredClone(data);
    work.version=old.version;
    c.parts[n]=work;
    pending.set(key,{c,n,work});
    clearTimeout(timer);timer=setTimeout(background,500);
    show();return true;
  }
  function home(){
    return {name:profile.name,classes:classes.map(c=>({
      id:c.id,name:c.name,term:c.term,entry:c.entry,study:c.study,active:c.active,coach:c.coach,
      title:c.through?program.title:null,summary:c.through?program.summary:null,
      outline:c.through?program.outline:[],lessons:lessons.slice(0,c.through).map(({title,number,question,unit})=>{
        const {state,step,version,percent,feedback}=get(c,number);
        return {title,number,question,unit,state,step,version,percent,feedback};
      })
    }))};
  }
  async function staff(op,a={}){
    ok(profile?.staff);
    if(op==='courses'){
      const roster=await rpc('courses');
      if(window.archiveStudy){
        const mine=await rpc('reports',{course:profile.id});
        ok(mine.length===1&&trial(mine[0].id));
        appendPractice(mine[0],true);
      }
      const courses=[{id:profile.id,name:'My practice',term:'Staff only',through:lessons.length,program:program.slug,trial:true},
        ...roster.map(c=>({...c,program:c.linked?program.slug:null}))];
      section=courses;
      return {admin:profile.admin,courses,programs:[{slug:program.slug,title:program.title,count:limit}]};
    }
    if(op==='bundle'){
      const cls=section.find(c=>c.id===a.course);ok(cls);
      const plan=Number.isSafeInteger(cls.paceVersion)?{paceVersion:cls.paceVersion}:{};
      const records=await rpc('reports',{...a,...plan}),queue=[];
      for(const r of records){
        if(cls.trial)appendPractice(r,true);
        r.course=a.course;r.subject=cls.name;
        for(const [key,raw] of Object.entries(r.parts)){
          const number=Number(key);
          const w=r.parts[key]=checkedPart(raw,number);
          if(!done(w))continue;
          const {title,rubric}=lessons[number-1];
          queue.push({answers:responses(w,number),feedback:w.feedback,version:w.version,percent:w.percent,state:w.state,
            rubric,enrollment:r.id,name:r.name,number,title});
        }
      }
      return {queue,reports:records.map(c=>({...report(c),individualThrough:c.individualThrough??null}))};
    }
    if(op==='review'&&trial(a.course)&&preview(a.number))return tabReview(a);
    return rpc(op,a);
  }
  // A file-backed journal is available when the word RPC is not installed yet.
  // Keep it tied to this sign-in and this tab. Never turn a permissions or network
  // failure into a different journal. Once started, keep the tab's mode stable.
  const tabKey='zion-journal-tab-v1';
  function tabCopy(){
    const raw=storage.getItem(tabKey);
    if(!raw)return null;
    const copy=JSON.parse(raw);
    if(copy.owner!==owner){storage.removeItem(tabKey);return null;}
    return copy;
  }
  function tabAction(copy,op,{term,note,version}){
    const entries=copy.entries;
    if(op==='list')return entries;
    const prior=entries.find(e=>e.term===term);
    if(op==='keep'&&prior)return prior;
    if(!window.wordJournal.dictionary.has(term)||!['keep','edit','remove'].includes(op))throw Error('Choose a word from the lesson.');
    if(op!=='keep'&&(!prior||prior.version!==version))throw Error('Reopen the journal to see the latest entry.');
    if(op==='edit'&&(typeof note!=='string'||note.length>600))throw Error('Use up to 600 characters.');
    const item={term,note:note||'',version:++copy.version};
    copy.entries=op==='remove'?entries.filter(e=>e!==prior):prior?entries.map(e=>e===prior?item:e):[item,...entries];
    copy.changed=copy.entries.length>0;
    try{storage.setItem(tabKey,JSON.stringify(copy));}
    catch{throw Error('There is no more space in this tab. Download your journal before closing.');}
    return item;
  }
  let accountJournal=false;
  return {
    journalInTab:()=>!!owner&&!!tabCopy(),
    journalNeedsFile:()=>!!owner&&!!tabCopy()?.changed,
    journalExported(){
      const copy=tabCopy();
      if(copy)storage.setItem(tabKey,JSON.stringify({...copy,changed:false}));
    },
    watch(){
      document.addEventListener('visibilitychange',()=>{if(document.hidden&&pending.size)background();});
      window.addEventListener('online',background);
      window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
    },
    async session(){
      const auth=connect().auth;
      if((activation||expired)&&!opening){
        opening=true;
        if(expired||!params.has('access_token')||!params.has('refresh_token'))throw Error('This link is expired or invalid. Request a new invitation from ZION.');
        const {data,error}=await auth.setSession({access_token:params.get('access_token'),refresh_token:params.get('refresh_token')});
        if(error||!data.session)throw Error('Please request a fresh student invitation from ZION.');
        storage.setItem('zion-activation',data.session.user.id);
      }
      const {data:{session}}=await auth.getSession();
      if(!session){storage.removeItem(tabKey);storage.removeItem(previewKey);return false;}
      owner=session.user.id;limit=lessons.length;currentNumber=0;
      return true;
    },
    activating:()=>owner&&storage.getItem('zion-activation')===owner,
    async activate(password){
      const {data,error}=await client.auth.updateUser({password});
      if(error||data.user.id!==owner)throw Error(error?.message||'Please reopen your invitation.');
      storage.removeItem('zion-activation');
    },
    async profile(){
      profile=await rpc('session');ok(profile.id===owner);return profile;
    },
    async enter(email,password){
      const {error}=await connect().auth.signInWithPassword({email,password});
      if(error)throw Error('Sign-in failed. Check your email and password, or open the invitation from ZION.');
    },
    discardUnsaved(){clearTimeout(timer);pending.clear();warning='';},
    async leave(){
      logout=true;
      const {error}=await connect().auth.signOut({scope:'local'});
      if(error){logout=false;throw Error('Please try signing out again.');}
      storage.removeItem(tabKey);storage.removeItem(previewKey);accountJournal=false;
      storage.removeItem('zion-activation');profile=null;classes=[];section=null;owner=null;practice=false;logout=false;
    },
    async invite(args){
      const {data,error}=await connect().functions.invoke('student-invite',{body:args});
      if(error){
        let detail;
        try{detail=await error.context.json();}catch{}
        throw Error(detail?.message||'The invitation could not be confirmed. Check Student access before trying again.');
      }
      return data;
    },
    async wordJournal(op,args={}){
      ok(owner&&profile&&profile.id===owner&&(!profile.staff||practice));
      const copy=tabCopy();
      if(copy)return tabAction(copy,op,args);
      const {data,error}=await connect().rpc('zion_word_journal',{op,args});
      if(error){
        if(!accountJournal&&op==='list'&&error.code==='PGRST202'){
          storage.setItem(tabKey,JSON.stringify({owner,entries:[],version:0,changed:false}));
          return [];
        }
        if(error.code==='40001'||error.code==='22023')throw Error(error.message);
        if(error.code==='42501')throw Error('Check your student access and sign in again.');
        throw Error('Could not reach your journal. Check the connection and try again.');
      }
      accountJournal=true;
      return data;
    },
    canMentor:()=>!!owner&&profile?.id===owner&&profile.mentoring===true&&!practice,
    async mentor(op,args={}){
      ok(this.canMentor());
      const {data,error}=await connect().rpc('zion_mentoring',{op,args});
      if(error){
        if(['40001','22023','P0001'].includes(error.code))throw Error(error.message);
        if(error.code==='23505')throw Error('That title is in your library. Choose a different title for this edition.');
        if(error.code==='42501')throw Error('Check your access and whether this class is still open.');
        throw Error('Could not confirm this update. Keep this page open and check your connection.');
      }
      return data;
    },
    canPlan:()=>!!owner&&profile?.id===owner&&profile.studyPlan===true&&!profile.staff&&!practice,
    async studyPlan(action,args={}){
      ok(this.canPlan());
      return rpc('studyPlan',{...args,action});
    },
    async checkpoint(op,args={}){
      const {data,error}=await connect().rpc('zion_wwk',{op,args});
      if(error){
        if(['40001','P0001'].includes(error.code))throw Object.assign(Error(error.message),{code:error.code});
        if(error.code==='42501')throw Error('Check your class, access and the stage of this assessment. Refresh the inbox before trying again.');
        throw Error('The portal could not confirm this update. Keep your work open and check your connection.');
      }
      return data;
    },
    enrollment(op,args){ok(profile?.staff);return connect().rpc('zion_enrollment',{op,args});},
    practice:()=>practice,
    previewFrom:()=>preview()?limit+1:0,
    inTab:n=>preview(n),
    hasPreview:()=>preview()&&Object.keys(previewCopy()).some(k=>preview(+k)),
    async refresh(){classes=await rpc('home');practice=!!profile.staff;if(practice)classes.forEach(c=>appendPractice(c));},
    teaching(){practice=false;classes=[];},
    restore(id,n,old){const c=course(id);c.parts[n]={...structuredClone(old),version:get(c,n).version};pending.delete(id+"/"+n);put(id,n,old);},
    home,staff,put,flush,status,saving, issue:()=>warning,
    trail(id){
      const c=course(id);
      return lessons.slice(0,c.through).map(p=>structuredClone(get(c,p.number)));
    },
    read(id,n){
      const c=course(id),w=get(c,n);
      currentNumber=n;
      ok(n>=1&&n<=c.through&&((practice&&n>8)||w.state!=='new'||lessons.slice(0,n-1).every(l=>done(get(c,l.number)))));
      return withAnswers(structuredClone(w),n);
    },
    report:id=>report(course(id),true),
    async recall(id,n,index){
      const c=course(id),w=c.parts[n];ok(w&&done(w));
      if(trial(c.id)&&preview(n)){
        ok(!w.recall&&Date.now()-w.submittedAt>=86400000&&[0,1,2].includes(index));
        c.parts[n]=tabRecord(c.id,n,{...w,recall:{index,at:Date.now(),anchor:w.submittedAt}},w.version);
        return report(c,true);
      }
      Object.assign(w,await rpc('recall',{enrollment:id,number:n,version:w.version,index}));
      return report(c,true);
    }
  };
})();

