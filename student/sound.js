// Two Knocks · interactive plates. Time, motion and relative sizes are enlarged for teaching.
// Air pressure, structures in motion and nerve impulses have distinct visual conventions.
window.zionSound=(()=>{
  'use strict';
  const tau=2*Math.PI, pi=Math.PI;
  const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
  const fmt=x=>+x.toFixed(2);
  const many=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const ink='#19463f', green='#25796f', terra='#b34221', ivory='#fff8de';
  const line=(d,color=ink,w=1.6,extra='')=>`<path d="${d}" stroke="${color}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
  const path=(d,fill,color='none',w=1.6)=>`<path d="${d}" fill="${fill}" stroke="${color}" stroke-width="${w}" stroke-linejoin="round"/>`;
  const dot=(x,y,r=3,fill=green,extra='')=>`<circle cx="${fmt(x)}" cy="${fmt(y)}" r="${fmt(r)}" fill="${fill}" ${extra}/>`;
  const tag=(x,y,t,anchor='start')=>`<text x="${x}" y="${y}" text-anchor="${anchor}">${t}</text>`;
  const link=(d)=>line(d,'#416961',1.3);
  const fill=name=>'url(#zk-'+name+')';
  const svg=(content,desc,w=500,h=276)=>`<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${desc}" xmlns="http://www.w3.org/2000/svg">
      <defs>${Object.entries({
        sea:['#ecf4e9','#fdf8e8','#ecf1de'],skin:['#f8e2bf','#edba92','#d88b69'],
        muscle:['#f5b39a','#ce6858','#993e36'],bone:['#fffbdf','#ebc18b','#c07e48'],
        chamber:['#dcefe5','#a4d6cd','#74b4ad'],hair:['#f5cc85','#e78c57','#ba5132'],
        throat:['#853634','#55302b','#261f22'],pool:['#f7e0c6','#eab195','#bb6051']
      }).map(([id,c])=>`<linearGradient id="zk-${id}" x1="0" x2=".45" y1="0" y2="1">${c.map((color,i)=>`<stop offset="${i/2}" stop-color="${color}"/>`).join('')}</linearGradient>`).join('')}</defs>
      <rect x="0" y="0" width="${w}" height="${h}" rx="14" fill="${fill('sea')}"/>
      ${content}</svg>`;
  const route=(d,p,color=terra,opacity=1)=>`<g opacity="${opacity}">${line(d,color,1.4,'opacity=".4"')}${line(d,color,4.8,`stroke-dasharray="2 14" stroke-dashoffset="${-fmt(p*16)}"`)}</g>`;
  // One packet of alternating compression and rarefaction. The oscillating dots stay local.
  function packet(p,x,y,width,rows=3,n=29){
    const pitch=width/(n-1),center=1.62*p-.31;
    return many(n,i=>{
      const u=i/(n-1),d=u-center,env=Math.exp(-d*d/.045);
      const dx=-pitch*.95*Math.sin(d*tau*3.5)*env;
      return many(rows,j=>dot(x+i*pitch+dx,y+(j-(rows-1)/2)*12,
        i===Math.floor(n*.36)&&j===Math.floor(rows/2)?4.6:2.65,
        i===Math.floor(n*.36)&&j===Math.floor(rows/2)?terra:green));
    });
  }
  function across(p){
    const phase=p*tau*5.67,vibration=clamp(1.52-p*3)*(.5+.5*Math.cos(phase));
    const atEar=1.31-1.62*p,drum=-6*Math.sin(atEar*tau*3.5)*Math.exp(-atEar*atEar/.045);
    const ripple=many(5,i=>{
      const u=(i+p*5.7)%5,r=u*8;
      return line(`M${fmt(115+r)} ${fmt(135-r*.55)}q${fmt(5+r*.25)} ${fmt(11+r*.55)} 0 ${fmt(22+r*1.1)}`,terra,2.5,`opacity="${fmt(clamp(1-u/5)*clamp(1.7-p*3))}"`);
    });
    const trees=many(16,i=>{
      const x=78+i*21.8,h=14+Math.sin(i*4)*11+(i<4||i>11?15:0);
      return path(`M${x-9} 226l9 -${h} 9 ${h}Z`,'#93b1a1');
    });
    return svg(`
      ${dot(248,120,54,'#fae7b2','opacity=".65"')}
      ${path('M50 220L144 174L190 205L275 168L321 200L386 166L456 226V265H50Z','#dce3ce')}
      ${trees}${path('M0 216Q142 198 209 236L286 240Q382 196 500 214V276H0Z','#749c89')}
      ${path('M185 239Q248 224 315 239L391 276H108Z','#a2cfc6')}
      ${line('M161 231Q250 209 339 231M161 218Q250 196 339 218','#755346',4)}
      ${many(11,i=>line(`M${164+17.2*i} ${207+.43*(i-5)**2}v18`,'#795747',2.3))}
      ${line('M181 228v18M316 228v18M208 256h30m16 9h46m-82-19h47','#f5f2d7',2.5)}
      ${path('M0 24Q54 1 73 44L80 74L80 95L110 122Q114 128 99 130L95 136Q110 138 111 143L97 146L109 152Q112 158 100 160Q101 188 83 191L46 189L39 258L0 276Z',fill('skin'),'#754c3f',2)}
      ${path('M0 8Q69 -9 83 52Q62 43 50 49Q48 76 15 86L0 117Z',ink)}
      ${line('M46 83Q60 74 75 81M53 93q11 5 18-2',ink,3)}
      ${line('M88 125l9 2M55 180q14 12 30 10M95 136l10 2M96 160l7-1','#914434',2.2)}
      ${path('M65 144Q83 134 102 143L108 143L108 152L93 150Q81 143 65 144',fill('throat'))}
      ${line('M93 142l15 .5M94 151l13 2','#b34b41',4.8)}
      ${line('M23 237V180Q24 144 66 144','#9e4a39',14,'opacity=".35"')}
      ${line('M23 237V180Q24 144 66 144','#fff3cd',9)}
      ${dot(23,204,13+vibration*4,'#f9c780','stroke="#93412e" stroke-width="1.8"')}
      ${line(`M12 201L${22-5*vibration} 205M34 201L${24+5*vibration} 205`,'#883929',3.6)}
      ${many(4,i=>{
        const t=(p*2.4+i*.175)%1;
        return dot(23+41*t*t,192-48*(1-(1-t)**3),2.5,terra,`opacity="${fmt(clamp(1.8-4*p))}"`);
      })}
      ${ripple}
      ${path('M500 56Q413 39 372 90Q351 127 379 174Q382 207 405 214Q432 223 444 195Q465 186 500 198Z',fill('pool'),'#895548',2)}
      ${line('M379 127Q364 62 470 69M392 115Q398 94 424 91Q465 90 435 122L420 131M386 172Q406 191 418 171','#b76854',5)}
      ${path('M357 123Q386 124 394 136Q413 142 435 130L474 131L470 169L437 165Q405 172 388 155L353 164Z','#fbf7e7')}
      ${line('M391 134Q413 142 435 130L474 131M389 156Q406 171 436 165L470 169','#874237',2)}
      ${packet(p,154,145,306,3,35)}
      ${line(`M472 128Q${fmt(469+drum*2)} 146 470 171`,terra,5)}
      ${tag(114,38,'Voice')}${link('M130 46L130 79L116 132')}
      ${tag(247,74,'Sound wave','middle')}${link('M247 82V120')}
      ${tag(486,35,'Ear canal','end')}${link('M430 42V66L442 128')}
      ${tag(487,252,'Eardrum','end')}${link('M451 231L451 212L471 173')}
      `,'Vibrating tissue in a speaker’s throat starts a call across a bridge. Local air particles rock back and forth as a pressure wave travels to an ear canal. The eardrum moves as the wave arrives.');
  }
  function spiral(cx,cy,r){
    const points=Array.from({length:115},(_,i)=>{
      const t=i/114,angle=pi-.5+t*tau*2.32,rad=r*(1-t*.945);
      return fmt(cx+rad*Math.cos(angle))+' '+fmt(cy+rad*Math.sin(angle));
    });
    return 'M'+points.join('L');
  }
  function middle(p){
    const phase=p*tau*3.6,a=Math.sin(phase),x=7*a,b=3.7*a;
    // The zoom starts as the wave reaches the drum. Air rocks in phase near its surface.
    const air=many(10,i=>many(3,j=>dot(5+8*i+4.6*Math.sin(phase+(9-i)*.45),133+j*12,2.6)));
    const coil=spiral(403,142,82);
    const bone=(d)=>path(d,fill('bone'),'#885129',2);
    return svg(`
      ${path('M0 63Q73 85 113 71Q134 48 177 60Q239 84 275 114L320 110L336 169Q290 184 249 181Q184 179 140 221Q115 246 84 213L0 206Z','#f4d9c5')}
      ${path('M0 100L85 101L111 204L0 188Z','#fff9e7')}
      ${line('M0 100L85 101M111 204L0 188','#b87660',2.3)}
      ${air}
      ${line(`M85 101Q${101+x*2} 149 111 204`,'#2d5d5e',7)}
      ${line(`M85 101Q${101+x*2} 149 111 204`,'#88bbb0',3)}
      ${line(coil,ink,29)}${line(coil,fill('chamber'),25)}
      ${line(coil,'#eefbef',3,`stroke-dasharray="9 24" stroke-dashoffset="${fmt(-p*132)}"`)}
      ${path('M314 138Q328 125 339 138L342 177Q334 187 315 177Z','#72b4a7','#49695e',2)}
      ${line(`M316 116L${313+b} 123v58L316 188`,'#7f5a42',5)}
      <g transform="rotate(${-5*a} 152 80)">
        ${bone('M102 163L126 110Q133 96 127 84C120 62 144 50 159 59Q181 65 170 84Q166 90 150 91Q138 94 140 109L113 162Q109 169 102 163Z')}
        ${line('M135 77Q138 63 155 66M113 151L134 104',ivory,3)}
      </g>
      <g transform="rotate(${-3*a} 172 80)">
        ${bone('M165 79Q171 52 196 65L235 66Q248 72 213 83Q204 85 216 115L231 143L243 146Q250 149 244 155L232 155Q215 144 195 102Q189 92 177 93Q168 92 165 79Z')}
        ${line('M175 78Q182 68 204 74M197 96L221 136',ivory,3)}
      </g>
      <g transform="translate(${b} 0)">
        ${bone('M245 144Q267 124 302 122L306 132Q266 135 254 150Q276 174 306 174L306 182Q264 180 245 156Q230 151 245 144Z')}
        ${bone('M302 119Q311 116 312 123L312 180Q311 188 302 184Z')}
        ${line('M254 145Q269 133 297 128',ivory,3)}
        ${line('M313 122L313 182',terra,3)}
      </g>
      ${tag(12,34,'Malleus')}${link('M87 37L120 43L142 58')}
      ${tag(185,32,'Incus','middle')}${link('M185 38L185 60')}
      ${tag(289,60,'Stapes','middle')}${link('M289 67L289 98L274 130')}
      ${tag(10,249,'Eardrum')}${link('M91 233L106 204')}
      ${tag(260,254,'Oval window','middle')}${link('M262 233L308 209L316 182')}
      ${tag(416,246,'Cochlea','middle')}${link('M416 225V209')}
      `,'The vibrating eardrum moves the malleus, incus and stapes in order. The base of the stapes rocks at the oval window of the coiled inner ear.');
  }


  function bundles(cx,y,angle,size=1){
    return `<g transform="translate(${cx} ${y}) scale(${size})">
      ${path('M-15 2Q-15 -2 -10 -2L10 -2Q17 -2 15 8Q9 17 11 28C12 49 -9 51 -11 32Q-11 14 -15 2Z',fill('hair'),'#91442d',1.4)}
      ${dot(0,30,6,'#8e4230')+dot(1,28,2,'#eba76b')}
      ${many(5,i=>line(`M${i*5-10} -3l${fmt(angle*(10+i*3))} -${10+i*3}`,'#923f24',3.2))}
      </g>`;
  }
  function inside(p){
    const phase=2.6*p,offset=phase*2*pi;
    const height=x=>fmt((8+10*Math.exp(-(((x-338)/72)**2)))*Math.sin(offset-(x-210)/32));
    const lineY=x=>171+height(x),ridge='M'+many(49,i=>`${i?'L':''}${200+i*6} ${lineY(200+i*6)} `);
    const coil=spiral(98,136,78);
    return svg(`
      ${line(coil,'#3f6a61',28)}${line(coil,fill('chamber'),24)}
      ${line(coil,'#fff9da',3,`stroke-dasharray="9 24" stroke-dashoffset="${fmt(-p*132)}"`)}
      ${line('M16 160V183','#ad4930',5)}
      ${dot(128,90,35,'none','stroke="#b4512c" stroke-width="2.5"')}
      ${line('M144 58L203 47M163 96L203 207','#a14e34',1.5,'stroke-dasharray="3 4"')}
      ${path('M203 48H474Q490 48 490 66V189Q490 208 472 208H203Z',fill('chamber'),'#518179',1.8)}
      ${many(36,i=>{const x=215+(i%12)*23;return dot(x+Math.cos(offset-x/32)*3,62+Math.floor(i/12)*12+.32*height(x),2.4,'#478e89','opacity=".76"')})}
      ${line('M210 103 Q351 86 480 104','#83adaa',11,'opacity=".75"')}
      ${line(ridge,'#21564f',6)}
      ${many(8,i=>{const x=222+35*i;return bundles(x,lineY(x)-35,.42*Math.cos(offset-(x-210)/32),.8)})}
      ${tag(17,35,'Cochlea')}${link('M66 41L66 63')}
      ${tag(42,252,'Fluid')}${link('M66 232L85 202')}
      ${tag(223,29,'Hair bundles')}${link('M272 35L260 65L256 116')}
      ${tag(484,29,'Hair cells','end')}${link('M449 35L438 70L432 143')}
      ${tag(329,252,'Basilar membrane','middle')}${link(`M332 232L332 ${lineY(332)+4}`)}
    `,'A magnified length of the spiral. As fluid pressure changes, a wave travels along the basilar membrane. The bundles on top of hair cells bend.');
  }
  function brain(){
    return `${path('M402 172Q409 183 405 201L425 208Q417 182 437 171Z',fill('muscle'),'#875348')}
      ${path('M424 150C448 146 480 155 473 174C469 194 418 188 420 168Z',fill('pool'),'#91554a')}
      ${many(4,i=>line(`M429 ${163+5*i}q14 -4 34 0`,'#af6252',1.5))}
      ${path('M351 128C334 115 343 88 359 83C355 66 372 54 389 58C397 43 423 46 432 57C450 51 465 65 467 78C487 85 492 110 480 124C491 151 467 165 445 158C425 181 401 162 393 151C371 166 342 152 351 128Z',fill('pool'),'#76483d',2.2)}
      ${line('M353 127Q372 135 388 115Q396 104 409 111Q432 118 449 105M411 111Q395 103 395 89T377 75M395 89Q414 78 404 60M419 65 Q441 76 419 92M356 105Q371 87 380 104M375 121Q360 122 366 111M380 148Q400 118 415 133T447 134M438 63Q453 74 439 91M466 80Q456 93 468 109L477 115M462 126Q461 146 448 143M399 149Q416 144 424 158','#975347',3.3)}
      ${line('M366 76Q368 64 383 64M410 55Q422 54 426 62M348 110Q346 101 354 94M445 63Q457 68 458 75',ivory,3)}
    `;
  }
  function signal(p){
    const phase=p*1.87, bend=.47*Math.sin(tau*phase);
    const pulse=phase%1;
    const chroma=clamp(.25+.75*Math.sin(tau*(phase-.1)));
    const nerve='M80 178C98 218 130 194 166 194S276 154 321 167Q352 169 378 151';
    // Trace the same two cubics and one quadratic that define the nerve fiber.
    function impulse(t){
      if(t<0||t>1)return '';
      const segment=t<.3?0:t<.8?1:2;
      const u=[t/.3,(t-.3)/.5,(t-.8)/.2][segment],v=1-u;
      const curve=(a,b,c,d)=>d===undefined?v*v*a+2*u*v*b+u*u*c:
        v**3*a+3*u*v*v*b+3*u*u*v*c+u**3*d;
      const x=[curve(80,98,130,166),curve(166,202,276,321),curve(321,352,378)][segment];
      const y=[curve(178,218,194,194),curve(194,194,154,167),curve(167,169,151)][segment];
      return dot(x,y,11,terra,'opacity=".28"')+dot(x,y,6,terra)+dot(x,y,2.4,ivory);
    }
    return svg(`
      ${path('M12 64Q63 45 147 64V173Q72 213 12 177Z',fill('chamber'))}
      ${bundles(78,80,bend,1.95)}
      ${dot(78,124,28,'#ffe19a',`opacity="${fmt(chroma*.55)}"`)}
      ${line(nerve,'#774f2b',16)}
      ${line(nerve,'#e7b659',12)}
      ${path('M46 158Q75 189 108 158Q101 197 82 190Q49 184 46 158Z','#efbc70','#8b602d',1.8)}
      ${many(5,i=>{
        const t=clamp((pulse-.13-.022*i)/.2);
        return dot(60+9*i,155-1.6*Math.abs(i-2)+16*t,3.2,'#00665c',`opacity="${fmt(Math.sin(pi*t))}"`);
      })}
      ${brain()}
      ${line('M111 201Q125 207 142 198M173 193Q192 193 209 184M239 175L271 167M302 166L332 167M353 164L369 156','#a46a2e',17)}
      ${line('M111 201Q125 207 142 198M173 193Q192 193 209 184M239 175L271 167M302 166L332 167M353 164L369 156','#f9d27a',13)}
      ${line(nerve,'#ffeab4',3)}
      ${impulse((pulse-.34)/.64)}
      ${tag(12,26,'Hair cell')}${link('M38 32L42 91')}
      ${tag(195,76,'Chemical','middle')+tag(195,97,'messenger','middle')}
      ${link('M184 107L152 142L94 167')}
      ${tag(408,27,'Brain','middle')}${link('M408 32V48')}
      ${tag(243,249,'Auditory nerve','middle')}${link('M243 229L237 185')}
      ${tag(318,128,'Impulse','end')}${link('M288 134L282 160')}
    `,'A bending hair bundle changes the electrical state of a hair cell. It releases chemical messengers. Impulses travel in an auditory nerve fiber toward the brain.');
  }
  // Sagittal upper airway. The rear opening of the nasal tract lies between the
  // soft palate and the back wall of the throat. Lowering the palate opens it.
  function head(mode,phase,kind){
    const hum=mode==='hum',nose=hum||mode==='breath',quiet=mode==='breath';
    const release=mode==='open',oo=mode==='oo',ah=mode==='ah',sealed=mode==='close';
    const gap=ah?25:oo?10:release?clamp((phase-.12)/.38)*10:0;
    const lip=134+gap,tip=oo?214:208;
    const valve=nose?'Q116 101 119 131':'Q108 102 90 97';
    const inlet=kind==='voice'?'M103 278V156':'M103 260V156';
    const exit=nose?'Q98 99 104 89Q125 68 166 81L215 101':'Q105 109 158 119Q178 122 194 129';
    const oral=exit+(sealed?'':`L${tip+5} ${134+gap*.44}L247 ${134+gap*.46}`);
    const burst=clamp(1-Math.abs(phase-.46)/.31);
    const pressure=sealed?clamp(.2+1.4*phase):clamp(1-phase*1.7);
    const flow=sealed?clamp(.8-phase*1.4):release?clamp(1.55-phase*2.5):1;
    const a=phase*6;
    const glottis=quiet?6:sealed||release?2:2.4+4.2*(.5-.5*Math.cos(a*tau));
    return `
      ${path('M48 268L47 210C13 177 7 133 13 97C16 47 53 13 112 15Q176 16 184 63L187 75L216 96Q219 105 199 106L197 118Q204 124 196 133L190 138Q206 162 192 182Q180 198 149 193L134 209L137 269Z',fill('skin'),'#916048',1.6)}
      ${path('M29 176Q-2 139 16 73Q37 10 108 11Q162 10 179 48L167 47Q132 22 95 56Q74 77 64 78L58 111Q33 95 34 123Q32 138 47 146L45 186Z',ink)}
      ${line('M49 135Q39 123 47 117Q54 115 55 124M162 66q7 -5 15 0M164 77q5 4 11 -1M176 102Q181 99 191 103','#764939',2)}
      ${path('M91 268L89 167V90Q98 72 135 71L161 77L202 98L199 107L161 94Q135 90 127 106Q164 105 194 121L194 143Q170 146 132 158L118 199L118 268Z','#fffaf0','#985d49',1.1)}
      ${line('M201 102L212 104','#fffaf0',7)}
      ${line('M106 84Q130 73 157 85M119 92Q135 83 157 92','#dba384',5)}
      ${path(`M120 194C102 141 126 ${115+gap*.66} 158 ${128+gap*.74}Q179 ${136+gap} 190 ${134+gap}L181 ${154+gap*.55}Q148 171 120 194Z`,fill('muscle'),'#a55740',1.4)}
      ${line('M182 115Q163 102 128 105'+valve,'#8f503e',8.7)}
      ${line('M182 114Q159 101 129 104'+valve,'#dea373',4.3)}
      ${line(`M186 135L${tip+3} ${135+gap*.5}`,'#fffaf0',gap+1)}
      ${path(`M179 116Q196 114 ${tip} 130Q${tip+3} 134 199 134L184 134Z`,'#b85443','#8b3f35',1.2)}
      ${path(`M184 ${lip}L${tip} ${lip}Q${tip} ${lip+10} 188 ${lip+10}Z`,'#b85443','#8b3f35',1.2)}

      ${line('M92 257V225M117 257V225','#a3755a',1.8)}
      ${many(4,i=>line(`M92 ${229+9*i}h24`,'#bcaa8a',1.2))}
      ${route(inlet+(nose||sealed||release?exit:oral),a*2.4,terra,fmt(flow))}
      ${line(`M89 205L${103-glottis} 200M118 205L${103+glottis} 200`,'#a34b3e',5.2)}
      ${release?route('M191 131L226 140L252 140',phase*5.3,terra,fmt(burst)):''}
      ${(sealed||release)?many(8,i=>dot(162+i%4*9,121+Math.floor(i/4)*7+i%4*1.8,2.25,terra,`opacity="${fmt(pressure)}"`)):''}
      ${nose?line('M206 101l10 1 -5 -7',terra,2.6):(!sealed&&!release?line(`M238 ${129+gap*.46}l10 5 -10 5`,terra,2.5):'')}
    `;
  }


  // The larynx is magnified from above. A respiratory gap and a cycling glottis
  // share an anterior attachment. The two folds stay in place as the gap varies.
  function voice(p,mode){
    const silent=mode==='breath',cycle=p*6,open=silent?1:Math.pow(.5-.5*Math.cos(cycle*tau),1.5);
    const center=373,x=silent?31:open*3,bulge=silent?25:open*40;
    const fold=sign=>{
      const edge=`M373 89Q${center+sign*bulge} 140 ${center+sign*x} 187`;
      return path(edge+`Q${center+sign*42} 202 ${center+sign*46} 159 Q${center+sign*36} 96 373 89Z`,ivory,'#a04c43',1.4)
        +line(edge,'#db936f',2)
        +line(`M${center+sign*9} 101Q${center+sign*34} 141 ${center+sign*(x+10)} 175`,'#e6c09e',2);
    };
    return svg(`
      <g transform="translate(-6 0) scale(.96)">${head(mode,p,'voice')}</g>
      ${tag(14,301,'Air from lungs')}${link('M96 282V268')}
      ${dot(93,196,22,'none','stroke="#b85431" stroke-width="2"')}
      ${line('M115 186L287 118M113 204L291 208','#a35133',1.6,'stroke-dasharray="4 4"')}
      ${tag(368,32,'Looking down','middle')}
      ${dot(373,146,99,fill('pool'),'stroke="#9c5844" stroke-width="2"')}
      ${dot(373,146,84,fill('muscle'))}
      ${path('M373 81Q450 136 399 204Q373 221 347 204Q296 136 373 81Z',fill('throat'))}
      ${line('M310 101Q345 50 402 77Q420 85 430 99','#ffcda7',12)}
      ${line('M315 115Q311 176 330 187M431 115Q437 169 415 187','#a8443f',8)}
      ${fold(-1)}${fold(1)}
      ${dot(344,199,12,fill('pool'))}${dot(401,199,12,fill('pool'))}
      ${tag(371,278,'Vocal folds','middle')}
      ${link('M345 255L340 224L343 159M400 255L409 224L404 159')}
      ${tag(16,202,'Voice')+tag(18,223,'box')}
      ${link('M65 196H71')}
      ${silent?'':many(3,i=>{
        const r=(cycle+i/3)%1,xx=mode==='hum'?197:205,yy=mode==='hum'?96:140;
        return line(`M${xx+13+31*r} ${yy-6-r*12}q${7+r*10} ${6+12*r} 0 ${12+24*r}`,'#24766e',2.3,`opacity="${fmt(1-r)}"`);
      })}
    `,silent?'Looking down into the voice box. The vocal folds stay apart for quiet breathing.':mode==='hum'?'The vocal folds vibrate. The lips stay closed and the air passes through the nose.':'The vocal folds still vibrate. The mouth opens and the vowel comes out.',500,316);
  }
  function door(mode,p){
    const hum=mode==='hum',sealed=mode==='close',oo=mode==='oo',opening=mode==='open';
    const text=hum?'The lips meet. Air can leave through the nose.':sealed?'The lips meet and the soft palate rises. Pressure builds behind the seal.':oo?'The lips stay apart, rounded for the vowel in boot.':'The lips part. A brief puff of air escapes as the seal breaks.';
    return svg(`
      <g transform="translate(73 -4)">${head(mode,p,'mouth')}</g>
      ${tag(10,40,'Soft palate')+link(`M119 47L143 67L${hum?'190 119':'168 95'}`)}
      ${tag(9,214,'Voice box')+link('M110 209L163 199')}
      ${tag(335,70,'Nose')+link('M330 77L283 96')}
      ${tag(390,126,'Lips')+link('M381 119L318 115L284 126')}
      ${tag(177,290,'From lungs','middle')+link('M177 270v-8')}
      ${hum?tag(382,217,'Nose open','middle')+link('M330 196L310 174L295 101'):sealed?
        tag(379,217,'Pressure builds','middle')+link('M338 198L306 180L251 128'):
        opening?tag(385,217,p<.15?'Lips sealed':p<.77?'Brief burst':'Burst over','middle')+link('M371 197L'+(p<.15||p>=.77?'278 138':'316 141')):tag(380,217,'Vowel “oo”','middle')+link('M357 196L310 141')}
    `,text,460,308);
  }
  const tracks={
    hearing:{
      title:'From the bridge to the brain',label:'Follow the call',seconds:64,
      states:[
        ['Air','Across the bridge','Your brother calls “mare.” A vibration in his voice sets up a pattern of changing air pressure. Follow it into the ear canal. At the far end, the eardrum begins to move.',across],
        ['Bones','Three tiny bones move together','The eardrum moves the malleus, which moves the incus, then the stapes. The flat foot of the stapes presses in and out at a tiny opening called the oval window.',middle],
        ['Fluid','A wave inside a spiral','That push moves fluid in the coiled cochlea (KOK-lee-uh). A wave travels along a flexible strip, the basilar membrane. The hair cells ride it. Watch the tiny bundles on top bend.',inside],
        ['Nerve','Motion becomes a message','When the bundle bends one way, the voltage across the hair cell’s membrane changes. The cell releases a chemical messenger. A nearby nerve fiber responds with tiny electrical impulses that travel toward the brain.',signal]
      ]
    },
    voice:{
      title:'Where does a hum begin?',label:'Compare the vocal folds',seconds:48,
      states:[
        ['Quiet breath','Air passes through','Look down into the voice box. The two pale bands are your vocal folds. They stay apart as you breathe out quietly. The orange dots trace the air.',p=>voice(p,'breath')],
        ['Hum /m/','The folds vibrate','The folds move close together. Air pressure from below and the spring of the tissue let them open and close rapidly. The air comes through in pulses. You hear a buzz even with the lips closed.',p=>voice(p,'hum')],
        ['Say “ah”','The buzz continues','The folds still vibrate. The lips part and air now passes through the mouth. Changing the shape of that passage changes what you hear.',p=>voice(p,'ah')]
      ]
    }
  };
  const positions={
    hum:['1 · Hum /m/','You can keep humming. The lips touch, but the soft palate hangs down. Air has a way out through the nose.'],
    close:['2 · Seal for /b/','Both exits close. The soft palate rises and blocks the route to the nose. Pressure briefly builds behind your lips.'],
    open:['3 · Release /b/','Watch the lips part. The pressure drops in a quick burst. That instant belongs to /b/. Try to stretch just the burst.'],
    oo:['4 · Vowel “oo”','Now the lips stay slightly apart and rounded. You can stretch the “oo” in boot. Say “bah” instead and you can stretch “ah.” The release is over in either case.']
  };
  const action=(id,title,cls='')=>`<button class="z-control ${cls}" type="button" data-z-action="${id}">${title}</button>`;
  const checks={
    hearing:['Two people hear the same call. Only one knows English. Where does knowing the word <i>mare</i> matter?',['At the eardrum','When the brain interprets the pattern'],
      ['Pressure can move both eardrums. Try the last stage. Which part can draw on a word you’ve learned?','Both can hear the sound. A listener who knows <i>mare</i> can connect that pattern with a female horse. That last connection took learning.'],1],
    voice:['Change your hum to “ah.” What can stay the same?',['The vibration of the folds','The position of the lips'],
      ['Yes. Both sounds can be voiced. You can keep the buzz while you change where the air comes out.','Look at the lips in the second and third views. They part for “ah.” Look inside the circle for what continues.'],0],
    mouth:['Say “booooooot.” Which part did you stretch?',['The release of /b/','The vowel “oo”'],
      ['Try the third view again. The pressure drops as soon as the lips part. Which sound keeps going after that?','You can sing a whole note on the vowel. The brief opening of the lips helped you recognize how the word began.'],1]
  };
  function checkHTML(name){
    const [question,choices]=checks[name];
    return `<div class="z-question" role="group" aria-label="Try it without a grade"><strong>${question}</strong>
      <div class="z-choice">${choices.map((v,i)=>action('test'+i,v)).join('')}</div>
      <div class="z-reply" role="status"></div></div>`;
  }
  function view(name){
    const track=tracks[name];
    return `<section class="z-plate" data-z-panel="${name}" aria-label="${track.title}">
      <h2>${track.title}</h2>
      <div class="z-modes" role="group" aria-label="${track.label}">${track.states.map(([key],i)=>action('stage'+i,key)).join('')}</div>
      <div class="z-drawing"></div>
      <div class="z-transport">${action('play','Play stage','z-play')}
      <input type="range" min="0" max="1000" value="0" step="1" aria-label="${track.label} in slow motion">
      ${action('restart','Restart','z-start')}</div>
      <div class="z-explain" aria-live="polite" aria-atomic="true"></div>
      <div class="z-modes z-progress">${action('advance','Next stage')}${action('all','Play all')}</div>
      <p class="z-key">Each stage waits for you. Choose Play all for continuous motion.</p>
      <div class="z-key">Slow motion · sizes and movement exaggerated</div>
      ${checkHTML(name)}
    </section>`;
  }
  function mouthView(d){
    const state=Object.hasOwn(positions,d.at)?d.at:'hum',pos=state==='open'?.45:state==='close'?.85:.28;
    return `<section class="z-plate z-mouth" data-z-panel="mouth" aria-label="Air paths for a hum, a stop and a vowel">
      <div class="z-modes">${Object.entries(positions).map(([key,[label]])=>`<button type="button" class="z-control" data-use="${key}" aria-pressed="${key===d.at}">${label}</button>`).join('')}</div>
      <div class="z-drawing">${door(state,pos)}</div>
      <div class="z-explain" aria-live="polite"><strong>${positions[state][0]}</strong>${positions[state][1]}</div>
      <div class="z-transport">${action('play','Play motion','z-play')}<input type="range" min="0" max="1000" step="1" value="${pos*1000}" aria-label="Trace the selected mouth movement">${action('restart','Restart','z-start')}</div>
      <div class="z-key">Slow motion · side view · nose to the right</div>
    </section>`;
  }
  let raf=0,player=null;
  function playLabel(el){
    if(player===el)return 'Pause';
    if(el.dataset.resume==='yes')return 'Resume';
    if(el.dataset.zPanel==='mouth')return el.dataset.t==='1'?'Replay':'Play motion';
    return el.dataset.played==='yes'?'Replay stage':'Play stage';
  }
  function pause(){
    cancelAnimationFrame(raf);raf=0;
    if(!player)return;
    const el=player;
    player=null;
    el.dataset.resume='yes';
    el.querySelector('.z-play').textContent=playLabel(el);
  }
  // A selected chapter holds its caption until the learner chooses another.
  function seek(el,t,canResume=true){
    pause();
    const count=tracks[el.dataset.zPanel]?.states.length;
    el.dataset.until=count?stageEnd(Math.min(count-1,Math.floor(t*count)),count):1;
    el.dataset.resume=canResume&&t>0&&t<+el.dataset.until?'yes':'no';
    el.dataset.played='no';
    show(el,t);
    el.querySelector('.z-play').textContent=playLabel(el);
  }
  function show(el,t,force=false){
    const name=el.dataset.zPanel, track=tracks[name];
    t=clamp(t);el.dataset.t=t;
    const slider=el.querySelector('input[type=range]');
    slider.value=Math.round(t*1000);
    if(name==='mouth'){
      const state=el.querySelector('[aria-pressed=true]')?.dataset.use||'hum';
      el.querySelector('.z-drawing').innerHTML=door(state,t);
      slider.setAttribute('aria-valuetext',positions[state][0]+' · '+Math.round(t*100)+'%');
      return;
    }
    const total=track.states.length,idx=Math.min(total-1,Math.floor(total*t)),fraction=total*t-idx;
    const [key,title,copy,render]=track.states[idx];
    if(force||String(idx)!==el.dataset.focus){
      el.dataset.focus=idx;
      el.querySelectorAll('[data-z-action^="stage"]').forEach((b,i)=>b.setAttribute('aria-pressed',String(idx===i)));
      el.querySelector('[data-z-action=advance]').textContent=idx===total-1?'Back to first stage':'Next stage · '+track.states[idx+1][0];
      el.querySelector('.z-explain').innerHTML=`<strong>${idx+1} of ${total} · ${title}</strong>${copy}`;
    }
    slider.setAttribute('aria-valuetext',key+' · '+Math.round(fraction*100)+'%');
    el.querySelector('.z-drawing').innerHTML=render(fraction);
  }
  function play(el,from,end=1){
    pause();
    const duration=(tracks[el.dataset.zPanel]?.seconds||5.2)*1000;
    el.dataset.until=end;
    player=el;el.querySelector('.z-play').textContent=playLabel(el);
    let start,last=-100;
    function tick(now){
      if(!el.isConnected||document.hidden){pause();return;}
      start??=now;
      const t=Math.min(end,from+(now-start)/duration);
      if(now-last>31||t>=end){show(el,t);last=now;}
      if(t<end)raf=requestAnimationFrame(tick);
      else{
        player=null;raf=0;
        el.dataset.resume='no';el.dataset.played='yes';
        el.querySelector('.z-play').textContent=playLabel(el);
      }
    }
    raf=requestAnimationFrame(tick);
  }
  const stageEnd=(idx,total)=>idx===total-1?1:(idx+.995)/total;
  function stage(el,idx,explicitPlay=false){
    const count=tracks[el.dataset.zPanel].states.length;
    if(reduced()&&!explicitPlay){seek(el,(idx+.375)/count,false);return;}
    seek(el,idx/count,false);
    play(el,idx/count,stageEnd(idx,count));
  }
  function respond(el,index){
    const name=el.dataset.zCheck||el.dataset.zPanel;
    const [,,replies,correct]=checks[name],ok=correct===index;
    const response=el.querySelector('.z-reply');
    response.className='z-reply '+(ok?'z-yes':'z-no');
    response.innerHTML=(ok?'':'<b>Try again.</b> ')+replies[index];
    el.querySelectorAll('.z-choice button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
  }
  function addListeners(){
  document.addEventListener('click',event=>{
    const b=event.target.closest('button[data-z-action]');
    if(!b)return;
    const el=b.closest('[data-z-panel],[data-z-check]'),id=b.dataset.zAction,track=tracks[el.dataset.zPanel];
    if(id.startsWith('test')){respond(el,+id.slice(-1));return;}
    if(id==='play'){
      if(player===el){pause();return;}
      if(el.dataset.resume==='yes')play(el,+el.dataset.t,+el.dataset.until);
      else if(track)stage(el,+el.dataset.focus,true);
      else play(el,0);
      return;
    }
    if(id==='all'){seek(el,0);play(el,0);return;}
    if(id==='advance'){stage(el,(+el.dataset.focus+1)%track.states.length);return;}
    if(id==='restart'){seek(el,0);return;}
    if(id.startsWith('stage'))stage(el,+id.slice(-1));
  });
  document.addEventListener('input',event=>{
    if(event.target.matches('[data-z-panel] input[type=range]')){
      seek(event.target.closest('[data-z-panel]'),+event.target.value/1000);
    }
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  }
  if(typeof document!=='undefined')addListeners();
  function reduced(){return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||false;}
  function mount(){
    pause();
    document.querySelectorAll('[data-z-model]').forEach(slot=>{
      slot.innerHTML=view(slot.dataset.zModel);
      show(slot.firstElementChild,0,true);
    });
    document.querySelectorAll('[data-z-check]').forEach(slot=>{slot.innerHTML=checkHTML(slot.dataset.zCheck);});
  }
  function mouthChanged(el,at){
    pause();
    const panel=el.querySelector('[data-z-panel]');
    if(!reduced()){show(panel,0);play(panel,0);}
    else seek(panel,at==='open'?.45:at==='close'?.85:.3,false);
  }
  return {mount,pause,mouthView,mouthChanged};
})();
