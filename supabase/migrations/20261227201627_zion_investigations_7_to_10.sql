-- Extend the 28-part release. Keep all work, staff access and existing class release choices.
begin;
set local lock_timeout='3s';
do $pre$
begin
  if zion_study.pages(28) is null or zion_study.pages(29) is not null then
    raise exception 'Expected the 28-part release before this migration';
  end if;
end $pre$;
alter table zion_study.work drop constraint work_part_check, add constraint work_part_check check (part between 1 and 44);
alter table zion_study.releases drop constraint releases_through_part_check, add constraint releases_through_part_check check (through_part between 0 and 44);
-- Preserve the earlier answer tables verbatim. Append the requirements from student/archive.js.
do $parts$
declare spec jsonb;
begin
  select jsonb_agg(zion_study.pages(i) order by i) into spec from generate_series(1,28) i;
  spec:=spec||$new$[[{"need":[],"tasks":[["a29p",null,3]]},{"need":[["ax29lab1",["done"]],["ax29read1",["done"]]],"tasks":[["a29q",2,3]]},{"need":[],"tasks":[["a29write",9]]}],
[{"need":[],"tasks":[["a30p",null,3]]},{"need":[["ax30lab1",["done"]],["ax30read1",["done"]]],"tasks":[["a30q",0,3]]},{"need":[],"tasks":[["a30write",9]]}],
[{"need":[],"tasks":[["a31p",null,3]]},{"need":[["ax31lab1",["done"]],["ax31read1",["done"]]],"tasks":[["a31q",1,3]]},{"need":[],"tasks":[["a31write",10]]}],
[{"need":[],"tasks":[["a32p",4]]},{"need":[["ax32read1",["done"]]],"tasks":[["a32q",1,3]]},{"need":[["ax32lab2",["done"]]],"tasks":[["a32write",12]]}],
[{"need":[],"tasks":[["a33p",null,3]]},{"need":[["ax33lab1",["done"]],["ax33read1",["done"]]],"tasks":[["a33q",2,3]]},{"need":[],"tasks":[["a33write",9]]}],
[{"need":[],"tasks":[["a34p",null,3]]},{"need":[["ax34lab1",["done"]],["ax34read1",["done"]]],"tasks":[["a34q",1,3]]},{"need":[],"tasks":[["a34write",9]]}],
[{"need":[],"tasks":[["a35p",5]]},{"need":[["ax35lab1",["done"]],["ax35read1",["done"]]],"tasks":[["a35q",2,3]]},{"need":[],"tasks":[["a35write",10]]}],
[{"need":[],"tasks":[["a36p",null,3]]},{"need":[["ax36read1",["done"]]],"tasks":[["a36q",1,3]]},{"need":[["ax36lab2",["done"]]],"tasks":[["a36write",13]]}],
[{"need":[],"tasks":[["a37p",4]]},{"need":[["ax37read1",["done"]]],"tasks":[["a37q",0,3]]},{"need":[],"tasks":[["a37write",12]]}],
[{"need":[],"tasks":[["a38p",null,3]]},{"need":[["ax38lab1",["done"]],["ax38read1",["done"]]],"tasks":[["a38q",2,3]]},{"need":[],"tasks":[["a38write",9]]}],
[{"need":[],"tasks":[["a39p",null,3]]},{"need":[["ax39read1",["done"]]],"tasks":[["a39q",0,3]]},{"need":[],"tasks":[["a39write",12]]}],
[{"need":[],"tasks":[["a40p",5]]},{"need":[["ax40lab1",["done"]],["ax40read1",["done"]]],"tasks":[["a40q",2,3]]},{"need":[["ax40lab2",["done"]]],"tasks":[["a40write",13]]}],
[{"need":[],"tasks":[["a41p",4]]},{"need":[["ax41lab1",["done"]],["ax41read1",["done"]]],"tasks":[["a41q",0,3]]},{"need":[],"tasks":[["a41write",12]]}],
[{"need":[],"tasks":[["a42p",null,3]]},{"need":[["ax42lab1",["done"]],["ax42read1",["done"]]],"tasks":[["a42q",1,3]]},{"need":[],"tasks":[["a42write",11]]}],
[{"need":[],"tasks":[["a43p",null,3]]},{"need":[["ax43lab1",["done"]],["ax43read1",["done"]]],"tasks":[["a43q",1,3]]},{"need":[],"tasks":[["a43write",12]]}],
[{"need":[],"tasks":[["a44p",5]]},{"need":[["ax44read1",["done"]]],"tasks":[["a44q",0,3]]},{"need":[["ax44lab2",["done"]]],"tasks":[["a44write",16]]}]]$new$::jsonb;
  if jsonb_array_length(spec)<>44 then raise exception 'Unexpected part count';end if;
  execute format('create or replace function zion_study.pages(n integer) returns jsonb language sql immutable set search_path='''' as %L',format('select %L::jsonb->(n-1)',spec::text));
end $parts$;
do $release$
declare src text; k text;
begin
  src:=pg_get_functiondef('public.zion_study(text,jsonb)'::regprocedure);
  foreach k in array array['''through'',28,','h:=28;','h between 0 and 28','n between 1 and 28 and n<=h','(test is not true or n<=8)'] loop
    if position(k in src)=0 then raise exception 'Unexpected previous release check %',k;end if;
  end loop;
  src:=replace(src,'''through'',28,','''through'',44,');
  src:=replace(src,'h:=28;','h:=44;');
  src:=replace(src,'h between 0 and 28','h between 0 and 44');
  src:=replace(src,'n between 1 and 28 and n<=h','n between 1 and 44 and n<=h');
  execute src;
end $release$;
commit;
