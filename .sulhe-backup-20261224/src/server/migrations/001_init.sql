-- Sulhe core: one database for every front end.
-- platform = a front end or brand (bharatnyay). tenant = a lender on that platform.
-- Requests run as the role sulhe_app, which row level security limits to one platform and to the rows the person may see.
do $$ begin if not exists (select 1 from pg_roles where rolname = 'sulhe_app') then create role sulhe_app nologin; end if; end $$;
do $$ begin execute format('grant sulhe_app to %I', current_user); exception when others then null; end $$;

create table platforms (id int generated always as identity primary key, code text not null unique, prefix text not null default 'BN', name text not null, url text not null default '', key_hash text not null);
create table tenants (id int generated always as identity primary key, platform_id int not null references platforms, name text not null, email text not null default '', city text not null default '', cycle text not null default 'Monthly', active boolean not null default true, source_id int, unique (platform_id, name), unique (platform_id, source_id));
create table users (
  id int generated always as identity primary key, platform_id int not null references platforms, role text not null check (role in ('admin','case_manager','arbitrator','lender')),
  name text not null, email text not null, password text, branches text[] not null default '{}', locations text[] not null default '{}', active boolean not null default true, source_id int,
  unique (platform_id, source_id));
create unique index users_email on users (platform_id, lower(email));
-- work is assigned by name on screen, so two active people on one platform cannot share a name
create unique index users_name on users (platform_id, lower(name)) where active;
create table memberships (user_id int not null references users on delete cascade, tenant_id int not null references tenants on delete cascade, primary key (user_id, tenant_id));
create table attempts (key text primary key, n int not null, until timestamptz not null);

create table stages (platform_id int not null references platforms, code text not null, name text not null, seq int not null, days int not null default 0, rate numeric(12,2) not null default 0, bill text not null default 'never' check (bill in ('never','exit','delivery')), primary key (platform_id, code));
create table rates (tenant_id int not null references tenants on delete cascade, stage text not null, rate numeric(12,2) not null, primary key (tenant_id, stage));
create table post_statuses (id int generated always as identity primary key, platform_id int not null references platforms, name text not null, seq int not null default 0, delivered boolean not null default false, bills boolean not null default false, locks boolean not null default false, unique (platform_id, name));
create table masters (id int generated always as identity primary key, platform_id int not null references platforms, kind text not null, data jsonb not null);
create index on masters (platform_id, kind);
create table counters (platform_id int not null references platforms, key text not null, n int not null, primary key (platform_id, key));

create table cases (
  id bigint generated always as identity primary key, platform_id int not null references platforms, tenant_id int not null references tenants, source_id int,
  case_number text not null, batch text not null default '', loan_number text not null, customer text not null default '', region text not null default '', state text not null default '', location text not null default '', branch text not null default '',
  product text not null default '', product_class text not null default '', financed numeric(14,2) not null default 0, pos numeric(14,2) not null default 0, claim numeric(14,2) not null default 0,
  stage text not null default 'commencement', entered date not null, manager_id int references users, arbitrator_id int references users, law_firm text not null default '', writeoff text not null default '',
  deliver date, lok_adalat date, disbursed date, email text not null default '', phone text not null default '', address text not null default '', locked boolean not null default false, extra jsonb not null default '{}', created_at timestamptz not null default now(),
  unique (platform_id, case_number), unique (tenant_id, loan_number), unique (platform_id, source_id), foreign key (platform_id, stage) references stages (platform_id, code));
create index on cases (platform_id, batch); create index on cases (tenant_id); create index on cases (manager_id); create index on cases (arbitrator_id);
create table sessions (token text primary key, user_id int references users on delete cascade, case_id bigint references cases on delete cascade, platform_id int not null references platforms, until timestamptz not null, check ((user_id is null) <> (case_id is null)));
create table resets (token text primary key, user_id int not null references users on delete cascade, until timestamptz not null);

create table files (id bigint generated always as identity primary key, platform_id int not null references platforms, case_id bigint references cases on delete cascade, batch text, kind text not null, name text not null, mime text not null default 'application/pdf', size int not null, sha text not null, created_at timestamptz not null default now());
create unique index files_case on files (case_id, kind) where case_id is not null;
create unique index files_batch on files (platform_id, batch, kind) where batch is not null;
create table notices (id bigint generated always as identity primary key, case_id bigint not null references cases on delete cascade, n int not null, sent date not null, by_name text not null default '', token text not null unique, code text not null, tries int not null default 0, reply text not null default '', preference text not null default '', unique (case_id, n));
create table hearings (id bigint generated always as identity primary key, case_id bigint not null references cases on delete cascade, n int not null, date date, slot int check (slot between 0 and 15), held boolean not null default false, arbitrator_id int references users, link text not null default '', unique (case_id, n), check ((date is null) = (slot is null)));
-- one arbitrator, one slot, one open hearing: two people booking at the same moment cannot both win
create unique index hearings_slot on hearings (arbitrator_id, date, slot) where date is not null and not held;
create table blockouts (id int generated always as identity primary key, platform_id int not null references platforms, user_id int not null references users on delete cascade, start date not null, finish date not null, note text not null default '', check (finish >= start));
create table orders (id bigint generated always as identity primary key, case_id bigint not null references cases on delete cascade, hearing int, title text not null, date date not null, note text not null default '', by_name text not null default '');
create index on orders (case_id);
create table awards (id bigint generated always as identity primary key, case_id bigint not null references cases on delete cascade, type text not null check (type in ('Interim award','Final award')), date date not null, note text not null default '', signed boolean not null default false);
create index on awards (case_id); create unique index awards_final on awards (case_id) where type = 'Final award';
create table dispatches (id bigint generated always as identity primary key, case_id bigint not null references cases on delete cascade, code text not null check (code in ('notice_1','hearing_1','award')), tracking text not null default '', sent date, delivered date, status text not null default '', unique (case_id, code));
create table invoices (id bigint generated always as identity primary key, platform_id int not null references platforms, tenant_id int not null references tenants, number text not null, date date not null, amount numeric(14,2) not null, paid boolean not null default false, paid_on date, source_id int, unique (platform_id, number), unique (platform_id, source_id));
create table charges (id bigint generated always as identity primary key, case_id bigint not null references cases on delete cascade, stage text not null, amount numeric(12,2) not null, date date not null, invoice_id bigint references invoices, unique (case_id, stage));
create index on charges (invoice_id);
create table todos (id bigint generated always as identity primary key, case_id bigint not null references cases on delete cascade, type text not null, text text not null, due date not null, who text not null);
create index on todos (case_id);
create table events (id bigint generated always as identity primary key, case_id bigint not null references cases on delete cascade, at timestamptz not null default now(), who text not null, user_id int references users, text text not null, kind text check (kind in ('note','mail')), track jsonb);
create index on events (case_id, id desc);
create function keep_events() returns trigger language plpgsql as $$ begin if coalesce(current_setting('app.import', true), '') = '1' and current_user <> 'sulhe_app' then return case tg_op when 'DELETE' then old else new end; end if; raise exception 'The case history cannot be changed'; end $$;
create trigger keep_events before update or delete on events for each row execute function keep_events();

create table packs (platform_id int not null references platforms, batch text not null, state text not null default 'Not built', built date, primary key (platform_id, batch));
create table jobs (id bigint generated always as identity primary key, platform_id int not null references platforms, kind text not null, name text not null, batch text not null default '', by_name text not null default '', state text not null default 'Queued' check (state in ('Queued','Running','Completed','Failed')), done int not null default 0, total int not null default 0, started timestamptz not null default now(), beat timestamptz, message text not null default '');
create index on jobs (platform_id, id desc);
-- 'held' messages were written while no mail server was set up. They are never sent later by surprise.
create table outbox (id bigint generated always as identity primary key, platform_id int not null references platforms, case_id bigint references cases on delete cascade, recipient text not null, subject text not null, body text not null, attach text, state text not null check (state in ('queued','sending','sent','failed','held')), tries int not null default 0, error text not null default '', at timestamptz not null default now());
create index on outbox (state) where state = 'queued';
create table inquiries (id bigint generated always as identity primary key, platform_id int not null references platforms, at timestamptz not null default now(), name text not null, email text not null, phone text not null default '', organisation text not null default '', subject text not null default '', message text not null);
create table subscribers (platform_id int not null references platforms, email text not null, at timestamptz not null default now(), primary key (platform_id, email));

-- who is asking, set at the start of every request
create function me_platform() returns int language sql stable as $$ select nullif(current_setting('app.platform', true), '')::int $$;
create function me_role() returns text language sql stable as $$ select coalesce(current_setting('app.role', true), '') $$;
create function me_user() returns int language sql stable as $$ select nullif(current_setting('app.user', true), '')::int $$;
create function me_case() returns bigint language sql stable as $$ select nullif(current_setting('app.case', true), '')::bigint $$;

grant usage on schema public to sulhe_app;
grant select on tenants, users, memberships, stages, rates, post_statuses, masters, files, packs, jobs, invoices, blockouts to sulhe_app;
grant select, insert, update on cases, notices, hearings, orders, awards, dispatches, charges, invoices to sulhe_app;
grant delete on hearings, todos to sulhe_app;
grant select, insert, update on todos to sulhe_app;
grant select, insert on events to sulhe_app;
grant usage on all sequences in schema public to sulhe_app;
revoke select on users from sulhe_app; grant select (id, platform_id, role, name, email, branches, locations, active) on users to sulhe_app;

alter table cases enable row level security;
create policy cases_read on cases for select to sulhe_app using (platform_id = (select me_platform()) and case (select me_role()) when 'admin' then true when 'case_manager' then manager_id = (select me_user()) when 'arbitrator' then arbitrator_id = (select me_user()) when 'lender' then tenant_id in (select m.tenant_id from memberships m where m.user_id = me_user()) when 'borrower' then id = (select me_case()) else false end);
-- lenders read only. A change may hand the case to someone else, so the new row is only held to the platform.
create policy cases_write on cases for update to sulhe_app using (platform_id = (select me_platform()) and case (select me_role()) when 'admin' then true when 'case_manager' then manager_id = (select me_user()) when 'arbitrator' then arbitrator_id = (select me_user()) when 'borrower' then id = (select me_case()) else false end) with check (platform_id = (select me_platform()));
do $$ declare t text; begin
  foreach t in array array['notices','hearings','orders','awards','dispatches','charges','todos','events'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy seen on %I for select to sulhe_app using (case_id in (select id from cases))', t);
    execute format('create policy added on %I for insert to sulhe_app with check ((me_role() <> ''lender'' or %L = ''events'') and case_id in (select id from cases))', t, t);
    if t <> 'events' then execute format('create policy changed on %I for update to sulhe_app using (me_role() <> ''lender'' and case_id in (select id from cases))', t); end if;
    if t in ('hearings','todos') then execute format('create policy gone on %I for delete to sulhe_app using (me_role() not in (''lender'',''borrower'') and case_id in (select id from cases))', t); end if;
  end loop;
  foreach t in array array['tenants','users','stages','post_statuses','masters','packs','jobs','blockouts'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy mine on %I for select to sulhe_app using (platform_id = (select me_platform()))', t);
  end loop;
end $$;
alter table rates enable row level security; create policy mine on rates for select to sulhe_app using (tenant_id in (select id from tenants));
alter table memberships enable row level security; create policy mine on memberships for select to sulhe_app using (user_id = (select me_user()) or ((select me_role()) = 'admin' and user_id in (select id from users)));
alter table files enable row level security; create policy seen on files for select to sulhe_app using (platform_id = (select me_platform()) and (case_id in (select id from cases) or (case_id is null and me_role() in ('admin','case_manager'))));
alter table invoices enable row level security;
create policy seen on invoices for select to sulhe_app using (platform_id = (select me_platform()) and (me_role() in ('admin','case_manager') or (me_role() = 'lender' and tenant_id in (select m.tenant_id from memberships m where m.user_id = me_user()))));
create policy added on invoices for insert to sulhe_app with check (platform_id = (select me_platform()) and me_role() = 'admin');
create policy changed on invoices for update to sulhe_app using (platform_id = (select me_platform()) and me_role() = 'admin');
