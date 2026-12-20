create schema schoolar_private;
revoke all on schema schoolar_private from public, anon, authenticated;
create table schoolar_private.sync (id boolean primary key check(id), revision bigint, secret_hash text);
insert into schoolar_private.sync values(true,0,null);

create function schoolar_private.changed() returns trigger language plpgsql set search_path='' as $$
begin
 update schoolar_private.sync set revision=revision+1 where id;
 return null;
end $$;
create table public.users (id bigint PRIMARY KEY,name TEXT,email TEXT UNIQUE,salt TEXT,password text,admin bigint DEFAULT 0);
alter table public.users enable row level security;
revoke all on public.users from anon, authenticated;
create trigger changed after insert or update or delete on public.users
 for each statement execute function schoolar_private.changed();
create table public.sessions (token TEXT PRIMARY KEY,uid bigint,expires bigint);
alter table public.sessions enable row level security;
revoke all on public.sessions from anon, authenticated;
create trigger changed after insert or update or delete on public.sessions
 for each statement execute function schoolar_private.changed();
create table public.favorites (uid bigint,tutor bigint,PRIMARY KEY(uid,tutor));
alter table public.favorites enable row level security;
revoke all on public.favorites from anon, authenticated;
create trigger changed after insert or update or delete on public.favorites
 for each statement execute function schoolar_private.changed();
create table public.applications (id bigint PRIMARY KEY,subject TEXT,certificate TEXT,link TEXT,bio TEXT,hours TEXT,rate bigint,status TEXT);
alter table public.applications enable row level security;
revoke all on public.applications from anon, authenticated;
create trigger changed after insert or update or delete on public.applications
 for each statement execute function schoolar_private.changed();
create table public.lessons (id bigint PRIMARY KEY,uid bigint,tutor bigint,"start" bigint,rate bigint,UNIQUE(tutor,start),UNIQUE(uid,start));
alter table public.lessons enable row level security;
revoke all on public.lessons from anon, authenticated;
create trigger changed after insert or update or delete on public.lessons
 for each statement execute function schoolar_private.changed();
create table public.exams (id bigint PRIMARY KEY,title TEXT,room TEXT,scheduled bigint,capacity bigint,part bigint DEFAULT -1,deadline bigint DEFAULT 0);
alter table public.exams enable row level security;
revoke all on public.exams from anon, authenticated;
create trigger changed after insert or update or delete on public.exams
 for each statement execute function schoolar_private.changed();
create table public.seats (exam bigint,number bigint,email TEXT,PRIMARY KEY(exam,number),UNIQUE(exam,email));
alter table public.seats enable row level security;
revoke all on public.seats from anon, authenticated;
create trigger changed after insert or update or delete on public.seats
 for each statement execute function schoolar_private.changed();
create table public.papers (exam bigint,email TEXT,part bigint,answers TEXT,submitted bigint,PRIMARY KEY(exam,email,part));
alter table public.papers enable row level security;
revoke all on public.papers from anon, authenticated;
create trigger changed after insert or update or delete on public.papers
 for each statement execute function schoolar_private.changed();

-- Only the Worker holds the random shared secret. The public API key alone
-- grants no access. A revision conflict requires reloading before retry.
create function public.schoolar_sync(secret text, expected bigint, delta jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  rev bigint;
  result jsonb := '{}';
  item record;
begin
  if not exists(select 1 from schoolar_private.sync where secret_hash=encode(sha256(convert_to(secret,'UTF8')),'hex')) then
    raise insufficient_privilege;
  end if;
  select revision into rev from schoolar_private.sync for update;
  if expected is distinct from rev then
    if delta is not null then raise serialization_failure; end if;
    if rev>0 then
      result := jsonb_build_object(
        'users',(select coalesce(jsonb_agg(t),'[]') from public.users t),
        'sessions',(select coalesce(jsonb_agg(t),'[]') from public.sessions t),
        'favorites',(select coalesce(jsonb_agg(t),'[]') from public.favorites t),
        'applications',(select coalesce(jsonb_agg(t),'[]') from public.applications t),
        'lessons',(select coalesce(jsonb_agg(t),'[]') from public.lessons t),
        'exams',(select coalesce(jsonb_agg(t),'[]') from public.exams t),
        'seats',(select coalesce(jsonb_agg(t),'[]') from public.seats t),
        'papers',(select coalesce(jsonb_agg(t),'[]') from public.papers t)
      );
    end if;
  elsif delta is not null then
    for item in select * from (values
      ('users','a.id=b.id'),
      ('sessions','a.token=b.token'),
      ('favorites','a.uid=b.uid and a.tutor=b.tutor'),
      ('applications','a.id=b.id'),
      ('lessons','a.id=b.id'),
      ('exams','a.id=b.id'),
      ('seats','a.exam=b.exam and a.number=b.number'),
      ('papers','a.exam=b.exam and a.email=b.email and a.part=b.part')
    ) as targets(tbl,match_keys) loop
      if delta ? item.tbl then
        execute format('delete from public.%I a using jsonb_populate_recordset(null::public.%I,$1) b where %s',item.tbl,item.tbl,item.match_keys)
          using delta->item.tbl->'remove';
        execute format('insert into public.%I select * from jsonb_populate_recordset(null::public.%I,$1)',item.tbl,item.tbl)
          using delta->item.tbl->'put';
      end if;
    end loop;
    update schoolar_private.sync set revision=revision+1 where id returning revision into rev;
  end if;
  return jsonb_build_object('revision',rev,'tables',result);
end $$;
revoke all on function public.schoolar_sync(text,bigint,jsonb) from public,authenticated;
grant execute on function public.schoolar_sync(text,bigint,jsonb) to anon;
