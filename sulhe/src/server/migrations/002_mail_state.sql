-- Lets a case page say truthfully whether a notice was emailed. Only these three columns can be read, never the text.
create index on outbox (case_id) where case_id is not null;
grant select (id, case_id, attach, state) on outbox to sulhe_app;
alter table outbox enable row level security;
create policy seen on outbox for select to sulhe_app using (case_id in (select id from cases));
