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
            async rpc(name,{op,args}){
                assert.equal(name,'zion_enrollment');
                if(op==='save')saves++;
                try{return {data:await sql("select public.zion_enrollment($1,$2) v",[op,args])};}
                catch(error){return {error};}
            },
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
    vm.runInContext(read('student/enrollment.js'),w);
    const source=read('gradebook.js').split("document.addEventListener('DOMContentLoaded', initTeacherGradebook)")[0];
    await vm.runInContext(source+'\ninitTeacherGradebook()',w);
    const q=s=>d.querySelector(s);
    assert.equal(q('#gradebook-workspace').hidden,false,q('#gradebook-status').textContent);
    return {w,q};
}

try{
    const src=read('supabase_communications.sql');
    await db.exec(src.slice(src.indexOf('create or replace function public.communication_staff_can_access'),
        src.indexOf('drop policy if exists communication_threads_read')));
    await db.exec(read('supabase_classroom_access.sql'));
    for(const m of ['20261227201627_zion_investigations_7_to_10','20261231173358_wwk_assessments',
        '20261231224630_wwk_individual_pacing','20261231231123_student_study_plans',
        '20261231232425_wwk_assessment_pacing','20270101001357_portal_class_enrollment'])
        await db.exec(read('supabase/migrations/'+m+'.sql'));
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


    const {w,q}=await open(1);
    const wait=async fn=>{
        for(let i=0;i<200;i++){
            await new Promise(r=>setTimeout(r,6));
            if(fn())return;
        }
        throw Error(q('.er-dialog')?.textContent||q('#gradebook-status').textContent||'Timeout');
    };
    const pick=g=>{
        q('#er-grade').value=g;q('#er-grade').dispatchEvent(new w.Event('change',{bubbles:true}));
        click('all');
    };
    const click=k=>q(`[data-roster-action="${k}"]`).click();
    const start=async()=>{
        q('#gradebook-add-students').click();
        await wait(()=>q('#er-grade'));
        assert.equal(q('#er-course').value,course);
    };
    const save=async()=>{
        click('save');await wait(()=>q('#er-heading')?.textContent==='Roster updated');
        click('close');
    };
    assert(!q('#gradebook-enroll-group'));
    await start();
    assert.equal(w.document.querySelectorAll('#er-options input:disabled').length,2);
    pick('8');pick('9');
    assert.match(q('#er-count').textContent,/4 selected/);
    click('none');
    assert(q('[data-roster-action="review"]').disabled);
    pick('8');click('review');click('back');assert.equal(saves,0);
    click('review');
    assert.match(q('.er-dialog').textContent,/Ana Example/);
    assert.doesNotMatch(q('.er-dialog').textContent,/Cai Example/);
    await save();
    assert.equal(saves,1);
    const result=await rows();
    assert.equal(result.length,4);
    assert(result.filter(r=>r.grade_level==='8'&&r.requirement_key===null&&Number(r.credits)===0).length===2);
    await start();
    assert.equal(w.document.querySelectorAll('#er-options input:disabled').length,4);
    pick('9');click('review');await addCai();await save();
    assert.equal((await rows()).length,6);
    await w.happyDOM.close();
    console.log('PASS Gradebook uses shared enrollment. Grade filter, review, back, concurrent duplicate, zero credits and direct-write denial.');
}catch(e){console.error(e.stack?.slice(0,650),e.code);process.exitCode=1;}
finally{await db.close();}
