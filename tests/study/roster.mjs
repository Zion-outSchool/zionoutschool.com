// Full gradebook form with a local PostgreSQL roster and fictional school identities.
import {readFileSync} from 'node:fs';
import {Window} from 'happy-dom';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {db,sql,id,role,deny,course} from './setup.mjs';
const read=f=>readFileSync(f,'utf8');
const students=[7,7,8,8,9,9].map((grade,i)=>({
    id:id(14+i),first_name:['One','Two','Ana','Bee','Cai','Dee'][i],last_name:'Example',grade_level:String(grade)
}));
const rows=()=>db.query('select * from gradebook_enrollments where course_id=$1',[course]).then(r=>r.rows);
const insert=values=>db.query(`insert into gradebook_enrollments(course_id,student_id,grade_level,requirement_key,credits)
    select course_id,student_id,grade_level,requirement_key,credits from jsonb_to_recordset($1::jsonb)
        x(course_id uuid,student_id uuid,grade_level text,requirement_key text,credits numeric)`,[JSON.stringify(values)]);
const courseData=async()=>(await db.query('select * from gradebook_courses where id=$1',[course])).rows;
let saves=0;
async function open(who){
    await role(who);
    const w=new Window({url:'https://example.invalid/gradebook',settings:{disableJavaScriptFileLoading:true,disableCSSFileLoading:true}});
    const d=w.document;
    d.body.innerHTML=read('gradebook.html').split(/<body[^>]*>/)[1].split('<script')[0];
    Object.assign(w,{
        GRADUATION_REQUIREMENTS:[],GRADUATION_GRADES:['8','9','10','11','12'],
        getPortalSession:async()=>({user:{id:id(who)}}),
        getPortalProfile:async()=>({active:true,id:id(who),role:who===1?'admin':'teacher'}),
        normalizeStudentName:s=>s.first_name+' '+s.last_name,
        loadPlannerStudents:async()=>students,
        appendTextElement(parent,tag,text,cls){
            const el=d.createElement(tag);el.textContent=text;
            if(cls)el.className=cls;parent.append(el);return el;
        },
        setPortalMessage:(el,text)=>{el.textContent=text;},
        portalActionMessage:e=>e.message,
        portalClient:{
            auth:{onAuthStateChange(){}},
            from:table=>({
                select(){return this;},eq(){return this;},in(){return this;},order(){return this;},range(){return this;},
                then(ok,fail){
                    const data=table==='gradebook_enrollments'?rows():table==='gradebook_courses'?courseData():Promise.resolve([]);
                    return data.then(r=>ok({data:r}),fail);
                },
                async insert(values){
                    assert.equal(table,'gradebook_enrollments');
                    saves++;
                    try{await insert(values);return {data:null};}catch(error){return {error};}
                }
            })
        }
    });
    const source=read('gradebook.js').split("document.addEventListener('DOMContentLoaded', initTeacherGradebook)")[0];
    await vm.runInContext(source+'\ninitTeacherGradebook()',w);
    const q=s=>d.querySelector(s);
    assert.equal(q('#gradebook-workspace').hidden,false,q('#gradebook-status').textContent);
    return {w,q,f:q('#gradebook-enroll-group')};
}

try{
    // Use the same admin-only roster policy applied after the base gradebook.
    const policies=read('supabase_classroom_access.sql');
    await db.exec(policies.slice(policies.indexOf('drop policy if exists gradebook_enrollment_manage'),
        policies.indexOf('alter policy gradebook_finals_read')));
    const check=read('scripts/verify-production.sql').split("('Gradebook roster administration',")[1].split("('WWK individual pacing',")[0];
    assert.equal(await sql('select ('+check.trim().slice(0,-2)+') v'),true);
    for(const pupil of students.slice(2))await sql(
        'insert into students(id,first_name,last_name,grade_level,family_id) values($1,$2,$3,$4,$5)',
        [pupil.id,pupil.first_name,pupil.last_name,pupil.grade_level,id(3)]);
    const addCai=()=>insert([{course_id:course,student_id:students[4].id,grade_level:'9',credits:0,requirement_key:null}]);
    const teacher=await open(2);
    assert(teacher.q('#gradebook-roster-management').hidden);
    await deny(addCai,'42501');
    await teacher.w.happyDOM.close();

    const {w,q,f}=await open(1);
    const status=()=>q('#gradebook-status').textContent;
    const wait=async()=>{
        for(let i=0;i<200;i++){
            await new Promise(r=>setTimeout(r,3));
            if(!q('#gradebook').inert)return;
        }
        throw Error(status());
    };
    const pick=g=>{
        f.elements.grade.value=g;
        f.elements.grade.dispatchEvent(new w.Event('change',{bubbles:true}));
        f.querySelector('[data-pick=grade]').click();
    };
    const submit=async()=>{f.querySelector('button[type=submit]').click();await wait();};
    assert(!f.hidden);
    assert.equal(f.querySelectorAll('input').length,4);
    pick('8');pick('9');
    assert.match(q('.group-review').textContent,/4 selected/);
    f.querySelector('[data-pick=clear]').click();
    assert(f.querySelector('button[type=submit]').disabled);
    pick('8');
    w.confirm=()=>false;await submit();assert.equal(saves,0);
    let confirmation;
    w.confirm=text=>{confirmation=text;return true;};
    await submit();
    assert.equal(saves,1);assert.match(confirmation,/Ana Example/);
    assert.doesNotMatch(confirmation,/Cai Example/);
    assert.match(status(),/Added 2/);
    const result=await rows();
    assert.equal(result.length,4);
    assert(result.filter(r=>r.grade_level==='8'&&r.requirement_key===null&&Number(r.credits)===0).length===2);
    assert.equal(f.querySelectorAll('input').length,2);
    pick('9');await addCai();await submit();
    assert.match(status(),/No group was added/);
    assert.equal((await rows()).length,5);
    assert.equal(f.querySelectorAll('input').length,1);
    await w.happyDOM.close();
    console.log('PASS gradebook administrator selection by grade, review, cancel, atomic insert, no duplicate enrollments, concurrent addition and teacher denial.');
}catch(e){console.error(e.stack?.slice(0,650),e.code);process.exitCode=1;}
finally{await db.close();}
