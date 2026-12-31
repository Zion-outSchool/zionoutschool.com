// Disposable PostgreSQL only. Run from the repository root with @electric-sql/pglite 0.6.4.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const file = f => readFileSync(f,'utf8');
const db = new PGlite();
const id = n => '12345678-0000-0000-0000-'+String(n).padStart(12,'0');
const sql = (text,params=[]) => db.query(text,params).then(r=>r.rows[0]?.v);
const role = async (n,kind='authenticated') => {
  await db.exec('reset role;set role '+kind);
  await sql("select set_config('request.jwt.claim.sub',$1,false)",[id(n)]);
};
const deny = (fn,why) => assert.rejects(fn,e=> e.code===why);
try {
  await db.exec(`create role anon;create role authenticated;create role service_role;
    create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema auth to authenticated,service_role;`);
  await db.exec(file('SUPABASE_PORTAL_SETUP.md').split('```sql')[1].split('```')[0]);
  for (const f of ['supabase_portal_accounts','supabase_gradebook'])
    await db.exec(file(f+'.sql'));
  for (let n=1;n<=6;n++) {
    await sql("insert into auth.users values($1,$2,case when $3::int=5 then null else now() end)",[id(n),'test'+n+'@example.invalid',n]);
    if (n<4||n===6) await sql("insert into portal_users(id,role,display_name) values($1,$2,'Fixture')",
      [id(n),[null,'admin','teacher','family',null,null,'teacher'][n]]);
  }
  await sql(`insert into gradebook_courses(id,teacher_id,name,term,weighting,missing_is_zero,categories,scale)
    values($1,$2,'Literature','Spring','points',false,'{"Work":100}','{"A":90,"F":0}')`,[id(30),id(2)]);
  for (const n of [4,5]) {
    await sql("insert into students(id,first_name,last_name,grade_level,family_id) values($1,$2,'Test','7',$3)",[id(n+10),'Pupil'+n,id(3)]);
    await sql("insert into gradebook_enrollments(id,course_id,student_id,grade_level,credits) values($1,$2,$3,'7',0)",[id(n+20),id(30),id(n+10)]);
  }

  await db.exec(readFileSync('supabase_zion_study.sql','utf8'));
  await db.exec(readFileSync('supabase_zion_words.sql','utf8'));
  await db.exec(file('supabase_zion_workshops.sql'));
  await db.exec(file('supabase/migrations/20261231133500_wwk_concise_responses.sql'));
} catch(e) {console.error(e.message,e.position,e.detail,e.where);process.exit(1)}
const call=(op,args={})=>sql('select public.zion_study($1,$2) v',[op,args]);
const invite=n=>sql('select public.zion_study_invitation($1,$2,$3,$4) v',[id(1),id(10+n),'test'+n+'@example.invalid',id(n)]);
const course=id(30), enrollment=id(24),program='words-worth-keeping-2027';
const release=through=>call('release',{course,through,program});
const reports=()=>call('reports',{course});
async function seed(){
 await role(1,'service_role');
 await sql('select public.zion_study_invitation($1,$2,$3) v',[id(1),id(14),'test4@example.invalid']);
 await invite(5);
 await db.exec('reset role; update auth.users set email_confirmed_at=null where id=\''+id(4)+'\'');
 await role(1,'service_role');await invite(4);
 await db.exec('reset role; update auth.users set email_confirmed_at=now() where id=\''+id(4)+'\'');
}
export {db,sql,id,role,deny,call,invite,course,enrollment,program,release,reports,seed};

