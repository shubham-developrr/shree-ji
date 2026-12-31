-- Only the trusted server can invoke this transaction boundary.
create schema if not exists centre;
revoke all on schema centre from public;
create table if not exists centre.website(key text primary key, version integer not null, value jsonb not null, picture text);
create table if not exists centre.members(email text primary key, role text not null check(role in ('owner','operator','cashier','disabled')));
create table if not exists centre.cases(ref text primary key, request_id uuid unique not null, verifier text not null, item jsonb not null, rotated boolean default false);
create table if not exists centre.scans(ref text references centre.cases, idx integer, encrypted text not null, expires timestamptz not null, primary key(ref,idx));
create table if not exists centre.scan_objects(object_key text primary key,bytes integer not null check(bytes>0),due timestamptz not null default now()+interval '15 minutes');
revoke all on centre.scan_objects from public;
create index if not exists scan_due on centre.scan_objects(due);
create or replace function centre.retire_scan() returns trigger language plpgsql as $$
begin
 update centre.scan_objects set due=now() where object_key=old.encrypted;
 return old;
end;$$;
create or replace trigger retire_scan after delete on centre.scans for each row execute function centre.retire_scan();
create index if not exists scan_expiry on centre.scans(expires);
revoke all on centre.scans from public;
create table if not exists centre.rates(service text primary key, amount integer not null check(amount between 0 and 100000), until date not null);
create table if not exists centre.tickets(ref text references centre.cases,topic text,resolved boolean default false, primary key(ref,topic));
create table if not exists centre.audit(id bigint generated always as identity primary key, at timestamptz default now(),actor text,action text,ref text,detail jsonb);
create table if not exists centre.ledger(id bigint generated always as identity primary key,ref text references centre.cases, day date, method text, amount integer, bank_id text unique, actor text, created timestamptz default now(),unique(ref,amount));
create table if not exists centre.shifts(day date primary key,cash integer,upi integer,actor text);
create table if not exists centre.guidance(service text primary key,hi text not null,en text not null,expires date not null,paused boolean not null);
create table if not exists centre.limits(k text primary key,expires timestamptz, hits int);
create index if not exists queue_date on centre.cases ((item->>'created'));
create index if not exists audit_ref on centre.audit(ref);
-- Encrypted per-device opt-in and transactional delivery queue.
create table if not exists centre.push_identity(singleton boolean primary key check(singleton), sealed text not null);
create table if not exists centre.push_devices(
 ref text references centre.cases(ref) on delete cascade, device text, sealed text not null,
 lang text not null check(lang in ('hi','en')), expires timestamptz not null, primary key(ref,device));
create table if not exists centre.email_pending(
 ref text primary key references centre.cases(ref) on delete cascade, proof text not null,
 sealed text not null, lang text not null, expires timestamptz not null, attempts int not null default 0);
revoke all on centre.email_pending from public;
create table if not exists centre.push_queue(
 id bigint generated always as identity primary key, ref text not null, device text not null,
 kind text not null, due timestamptz not null, until_at timestamptz not null, tries int not null default 0,
 foreign key(ref,device) references centre.push_devices(ref,device) on delete cascade,
 unique(ref,device,kind));
create index if not exists push_due on centre.push_queue(due);
create index if not exists push_expiry on centre.push_devices(expires);
revoke all on centre.push_identity,centre.push_devices,centre.push_queue from public;
create or replace function centre.notify_request(req text,category text,visit text default '',only_device text default null)
returns void language plpgsql set search_path=pg_catalog,centre as $$
declare at_time timestamptz;
begin
 if category='reminder' then
   delete from push_queue where ref=req and kind='reminder' and (only_device is null or device=only_device);
   if coalesce(visit,'')='' then return;end if;
   at_time:=(left(visit,10)||' '||right(visit,2)||':00:00+05:30')::timestamptz;
   if at_time<=now() then return;end if;
 elsif category in ('status','documents','closed') then
   delete from push_queue where ref=req and (category='closed' or kind in ('status','documents'));
 end if;
 insert into push_queue(ref,device,kind,due,until_at)
 select req,device,category,coalesce(at_time-interval '2 hours',now()),coalesce(at_time,now()+interval '24 hours')
 from push_devices where ref=req and expires>now() and (only_device is null or device=only_device)
 on conflict(ref,device,kind) do nothing;
end;$$;
create or replace function centre.slot_available(wanted text,d date)
returns boolean language plpgsql set search_path=pg_catalog,centre as $$
begin
 if wanted is null or wanted !~ '^\d{4}-\d{2}-\d{2}/(10|12|14|16)$' then return false;end if;
 if left(wanted,10)::date not between d+1 and d+14 or extract(dow from left(wanted,10)::date)=0 then return false;end if;
 return (select count(*) from cases where item->>'slot'=wanted and item->>'stage' not in ('cancelled','rejected'))<4;
exception when datetime_field_overflow or invalid_datetime_format then return false;
end $$;
create or replace function public.centre_action(a text,p jsonb,actor_id text,client_id text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,centre as $$
declare
 departure_day date;
 selected_options text[]:='{}';
 requirements jsonb; scans jsonb:='[]'; attachments jsonb; scan_status text; image_data text;
 custom boolean; listing jsonb; form jsonb; field jsonb; answers jsonb; idx int; answer text; pos int; target int; step jsonb; label jsonb;
 site jsonb; setting text:=p->>'key'; rev integer;
 who text:=lower(actor_id); rights text; r text:=p->>'ref'; s text:=p->>'service';
 d date:=(now() at time zone 'Asia/Kolkata')::date;
 fee int:=0; c jsonb; outbox jsonb; price_list jsonb; v text; n int; slot text:=coalesce(p->>'slot','');
 dest text:=p->>'stage'; method text:=p->>'method'; bank text; receipt bigint;
 amt_cash int; amt_upi int; locked boolean; changed boolean; oldprice jsonb;
begin
 if a in ('create','desk','viewScan','downloadPdf','verifyPdf','config') then delete from scans where expires<=now();end if;
 select role into rights from members where email=who and role <> 'disabled';
 if a='picture' then
   return coalesce((select jsonb_build_object('picture',picture) from website where key=setting and key in ('banner1','banner2','banner3') and (rights='owner' or value->>'enabled'='true')), '{}');
 end if;
 if a in ('config','desk') then
   select coalesce(jsonb_object_agg(key,case
      when key like 'banner%' then value||jsonb_build_object('image',picture is not null)
      when value->>'hidden'='true' and rights is null then jsonb_build_object('id',value->>'id','hidden',true)
      else value end),'{}')||jsonb_build_object('versions',coalesce(jsonb_object_agg(key,version),'{}')) into site
   from website where rights='owner' or key not like 'banner%' or value->>'enabled'='true' or key='banner1';
   site:=site||jsonb_build_object('fullSlots',coalesce((select jsonb_agg(occupied) from (select item->>'slot' as occupied from cases where item->>'slot'>d::text and item->>'stage' not in ('cancelled','rejected') group by item->>'slot' having count(*)>=4) busy),'[]'));
   if rights is distinct from 'owner' and site->'banner1'->>'enabled'='false' then site:=jsonb_set(site,'{banner1}','{"enabled":false}');end if;
 end if;
 if a='config' then
 select coalesce(jsonb_agg(to_jsonb(z)),'[]') into price_list from rates z where until>=d;
 return jsonb_build_object('site',site,'rates',price_list,'guidance',coalesce((select jsonb_agg(to_jsonb(g)) from guidance g where expires>=d or paused),'[]'));
 end if;
 if a in ('create','track','report','ticket','appointment','alerts','email') then
   delete from limits where expires<now();
   insert into limits values(client_id||a,now()+interval '10 minutes',1)
    on conflict(k) do update set hits=limits.hits+1 returning hits into n;
   if n>(case when a='create' then 20 else 60 end) and rights is null then return '{"error":"limit"}';end if;
 elsif rights is null or (a in ('publish','rate','member','guide','refund','clear') and rights<>'owner') then return '{"error":"forbidden"}';
 end if;
 if a in ('create','appointment','verify','refund','close','rate','desk','publish') then
   perform pg_advisory_xact_lock(414560);
 end if;
 if a='publish' then
    if setting is null or setting !~ '^(profile|home|banner[123]|service_[a-z0-9]{1,24})$' or jsonb_typeof(p->'value') is distinct from 'object' then return '{"error":"invalid"}';end if;
    select version into rev from website where key=setting;
    if (p->>'version')::int is distinct from coalesce(rev,0) then return '{"error":"conflict"}';end if;
    insert into website as w(key,version,value,picture) values(setting,1,p->'value',nullif(p->>'picture','reset'))
      on conflict(key) do update set version=w.version+1,value=excluded.value,picture=case when p ? 'picture' then excluded.picture else w.picture end;
    insert into audit(actor,action,detail) values(who,a,jsonb_build_object('key',setting,'version',coalesce(rev,0)+1));
    return '{}';
 end if;
 if a='create' then
   custom:=s not in ('income','caste','domicile','pan');
   if s is null or (p->>'consent') is distinct from 'true'
     or coalesce(p->>'key','')='' or ((p->>'walkin')='true' and coalesce(rights,'') not in ('operator','owner')) then return '{"error":"invalid"}';end if;
   if (s='pan' and coalesce(p->>'variant','') not in ('new','correction','reprint')) or
     (not custom and s<>'pan' and coalesce(p->>'area','') not in ('sadar','pindra','rajatalab')) then return '{"error":"invalid"}';end if;
   select item,rotated into c,changed from cases where request_id=(p->>'key')::uuid;
   if found then
     if changed then return '{"error":"invalid"}';end if;
     return jsonb_build_object('ref',c->>'ref','amount',c->'amount','slot',c->>'slot');
   end if;
   if exists(select from website where key='service_'||s and value->>'hidden'='true') or exists(select from guidance where service=s and paused) then return '{"error":"paused"}';end if;
   select value,version into listing,rev from website where key='service_'||s;
   requirements:=coalesce(listing->'uploads','[]');
   attachments:=coalesce(p->'files','[]');
   if jsonb_typeof(attachments)<>'array' then return '{"error":"documents"}';end if;
   if jsonb_array_length(requirements)>0 and p->>'version' is distinct from rev::text then return '{"error":"formChanged"}';end if;
   if jsonb_array_length(attachments)<>jsonb_array_length(requirements) then return '{"error":"documents"}';end if;
   for idx in 0..jsonb_array_length(requirements)-1 loop
     field:=requirements->idx;
     if attachments->>idx is null and field->>'required'='true' then return '{"error":"documents"}';end if;
     scans:=scans||jsonb_build_array(field||jsonb_build_object('hasPdf',(p->'pdfs'->>idx) is not null,'status',case when attachments->>idx is null then 'omitted' else 'pending' end));
   end loop;
   if scans<>'[]' and not exists(select from jsonb_array_elements_text(attachments) f where f like 'scan/%') and (select coalesce(sum(octet_length(encrypted)),0) from centre.scans)+octet_length(attachments::text)+coalesce(octet_length((p->'pdfs')::text),0)>94371840 then return '{"error":"capacity"}';end if;
   if p->>'walkin'='true' and slot<>'' then return '{"error":"slot"}';end if;
   if listing->>'visitRequired'='true' and coalesce(p->>'walkin','false')<>'true' and slot='' then return '{"error":"slot"}';end if;
   if custom or p ? 'template' then
     listing:=coalesce(listing,p->'template');
     form:=coalesce(listing->'form',p->'template'->'form');
     if form->>'enabled' is distinct from 'true' then return '{"error":"invalid"}';end if;
     if coalesce(p->>'version','0') is distinct from coalesce(rev,0)::text then return '{"error":"formChanged"}';end if;
     if slot<>'' and (form->>'visits'<>'true' or p->>'walkin'='true') then return '{"error":"slot"}';end if;
     answers:=p->'answers';
     if jsonb_typeof(answers) is distinct from 'array' then return '{"error":"invalid"}';end if;
     if jsonb_array_length(answers)<>jsonb_array_length(form->'fields') then return '{"error":"invalid"}';end if;
     for idx in 0..jsonb_array_length(answers)-1 loop
       field:=form->'fields'->idx;
       if jsonb_typeof(answers->idx)<>'string' then return '{"error":"invalid"}';end if;
       answer:=btrim(answers->>idx);
       if field ? 'requiredFor' and not ((field->>'requiredFor')=any(selected_options)) then
         if answer<>'' then return '{"error":"invalid"}';end if;
       elsif answer ~ '^[[:space:]]*$' then
         if field->>'required'='true' then return '{"error":"invalid"}';end if;
         answer:='';
       elsif field->>'type'='select' then
         if answer !~ '^[0-9]$' then return '{"error":"invalid"}';end if;
         if field->'options'->(answer::int) is null then return '{"error":"invalid"}';end if;
         selected_options:=array_append(selected_options,field->'options'->(answer::int)->>1);
       elsif field->>'type'='checkbox' and answer<>'yes' then return '{"error":"invalid"}';
       elsif field->>'type'='number' and answer !~ '^[0-9]{1,9}$' then return '{"error":"invalid"}';
       elsif field->>'type'='phone' then
         if answer !~ '^[6-9][0-9]{9}$' then return '{"error":"invalid"}';end if;
       elsif field->>'type'='pin' then
         if answer !~ '^[1-9][0-9]{5}$' then return '{"error":"invalid"}';end if;
       elsif field->>'type'='email' then
         if char_length(answer)>120 or answer !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' then return '{"error":"invalid"}';end if;
       elsif field->>'type' in ('date','past') then
         if answer !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then return '{"error":"invalid"}';end if;
         begin perform answer::date; exception when datetime_field_overflow or invalid_datetime_format then return '{"error":"invalid"}';end;
         if field->>'type'='past' and answer::date>d then return '{"error":"invalid"}';end if;
         if field ? 'todayFor' then
           departure_day:=answer::date;
           if (field->>'todayFor')=any(selected_options) and departure_day<d then return '{"error":"travelDate"}';end if;
         elsif field->>'afterDeparture'='true' and (departure_day is null or answer::date<departure_day) then return '{"error":"travelDate"}';
         end if;
       elsif char_length(answer)>(case when field->>'type'='textarea' then 400 else 120 end) then return '{"error":"invalid"}';
       end if;
       answers:=jsonb_set(answers,array[idx::text],to_jsonb(answer));
     end loop;
   end if;
   if slot<>'' and not centre.slot_available(slot,d) then return '{"error":"slot"}';end if;
   select coalesce((select amount from rates where service=s and until>=d),0) into fee;
   if (p->>'amount')::int is distinct from fee then return '{"error":"price"}';end if;
   r:=p->>'newref';
   c:=jsonb_build_object('ref',r,'service',s,'stage','new','created',now(),'slot',slot,'area',case when s='pan' or custom then '' else p->>'area' end,
     'variant',case when s='pan' then p->>'variant' else '' end,'walkin',coalesce((p->>'walkin')::boolean,false),'consentVersion',1,'visitsAllowed',form->>'visits'='true' and coalesce(p->>'walkin','false')<>'true',
     'assigned','','amount',fee,'payment',case when fee=0 then 'none' else 'due' end,'receipt','','method','');
   if not custom and form is not null then
     c:=c||jsonb_build_object('hasAnswers',true,'fields',form->'fields','answers',answers);
   end if;
   if custom then
     c:=c||jsonb_build_object('serviceLabel',jsonb_build_array(listing->'hi',listing->'en'),'formVersion',rev,'fields',form->'fields','answers',answers,'steps',form->'steps','pos',0,'seq',0);
   end if;
   if scans<>'[]' then c:=c||jsonb_build_object('documents',scans,'expires',now()+interval '7 days','consentVersion',case when exists(select from jsonb_array_elements_text(p->'pdfs') f where f is not null) then 3 else 2 end);end if;
   insert into cases(ref,request_id,verifier,item) values(r,(p->>'key')::uuid,p->>'digest',c);
   insert into centre.scans(ref,idx,encrypted,expires)
     select r,(i-1)::int,enc,now()+interval '7 days' from jsonb_array_elements_text(attachments) with ordinality as files(enc,i) where enc is not null;
   -- Original PDFs occupy separate encrypted slots 5–9. Existing previews use 0–4.
   insert into centre.scans(ref,idx,encrypted,expires)
     select r,(i+4)::int,enc,now()+interval '7 days' from jsonb_array_elements_text(p->'pdfs') with ordinality as files(enc,i) where enc is not null;
   insert into audit(actor,action,ref) values(coalesce(who,'citizen'),'new',r);
   return jsonb_build_object('ref',r,'amount',fee,'slot',slot);
 end if;
 if a in ('track','report','ticket','appointment','alerts','email') then
   select item into c from cases where ref=r and verifier=p->>'digest' for update;
   if not found then return '{"error":"access"}';end if;
   if a='email' then
     delete from email_pending where expires<=now();
     delete from push_devices where ref=r and device='email' and expires<=now();
     if p->>'mode'='off' then
       delete from email_pending where ref=r;
       delete from push_devices where ref=r and device='email';
     elsif p->>'mode' in ('start','verify') then
       if c->>'stage' in ('cancelled','rejected','delivered') or exists(select from push_devices where ref=r and device='email') then return '{"error":"transition"}';end if;
       if p->>'mode'='start' then
         insert into limits values('mail-ip:'||client_id,now()+interval '1 hour',1)
           on conflict(k) do update set hits=limits.hits+1 returning hits into n;
         if n>10 then return '{"error":"limit"}';end if;
         insert into limits values('mail-ref:'||r,now()+interval '1 hour',1)
           on conflict(k) do update set hits=limits.hits+1 returning hits into n;
         if n>3 then return '{"error":"limit"}';end if;
         insert into limits values('mail-to:'||(p->>'addressKey'),now()+interval '1 hour',1)
           on conflict(k) do update set hits=limits.hits+1 returning hits into n;
         if n>4 then return '{"error":"limit"}';end if;
         delete from email_pending where ref=r;
         insert into email_pending(ref,proof,sealed,lang,expires) values(r,p->>'proof',p->>'sealed',p->>'lang',now()+interval '10 minutes');
       else
         update email_pending set attempts=attempts+1 where ref=r and attempts<5 returning proof into v;
         if not found or v is distinct from p->>'proof' then return '{"error":"emailPin"}';end if;
         insert into push_devices select ref,'email',sealed,lang,now()+interval '90 days' from email_pending where ref=r;
         delete from email_pending where ref=r;
         perform centre.notify_request(r,'reminder',c->>'slot','email');
       end if;
     end if;
     return jsonb_build_object('enabled',exists(select from push_devices where ref=r and device='email'),
       'pending',exists(select from email_pending where ref=r and attempts<5));
   elsif a='alerts' then
     v:=p->>'device';
     if v is null or v !~ '^[0-9a-f]{64}$' then return '{"error":"invalid"}';end if;
     delete from push_devices where ref=r and expires<=now();
     if p->>'mode'='off' then
       delete from push_devices where ref=r and device=v;
     elsif p->>'mode'='on' then
       if c->>'stage' in ('cancelled','rejected','delivered') then return '{"error":"transition"}';end if;
       if (select count(*) from push_devices where ref=r and device<>v and device<>'email')>=3 then return '{"error":"limit"}';end if;
       insert into push_devices values(r,v,p->>'sealed',p->>'lang',now()+interval '90 days')
       on conflict(ref,device) do update set sealed=excluded.sealed,lang=excluded.lang,expires=excluded.expires;
       perform centre.notify_request(r,'reminder',c->>'slot',v);
     end if;
     return jsonb_build_object('enabled',exists(select from push_devices where ref=r and device=v));
   elsif a='appointment' then
    if c->>'visitsAllowed' is distinct from 'true' or c->>'stage' in ('cancelled','delivered','rejected') then return '{"error":"forbidden"}';end if;
    if p->>'previous' is distinct from c->>'slot' or not centre.slot_available(slot,d) then return '{"error":"slot"}';end if;
    c:=c||jsonb_build_object('slot',slot);
    update cases set item=c where ref=r;
    perform centre.notify_request(r,'appointment');
    perform centre.notify_request(r,'reminder',slot);
    insert into audit(actor,action,ref) values('citizen','appointment',r);
   elsif a='ticket' and p->>'topic' in ('delay','documents','payment','other') then
    insert into tickets values(r,p->>'topic',false) on conflict(ref,topic) do update set resolved=false;
    insert into audit(actor,action,ref) values('citizen','ticket',r);
   elsif a='report' and c->>'payment'='due' and c->>'stage'<>'cancelled' then
    c:=c||'{"payment":"pending"}'::jsonb;
    update cases set item=c where ref=r;
    insert into audit(actor,action,ref) values('citizen','pending',r);
   end if;
   return jsonb_build_object('ref',r,'stage',c->>'stage','label',c->'label','payment',c->>'payment','amount',c->'amount','slot',c->>'slot','canBook',c->>'visitsAllowed'='true' and c->>'stage' not in ('cancelled','delivered','rejected'),'receipt',c->>'receipt','method',c->>'method','paidAt',c->>'paidAt',
     'originals',case when c->>'stage' not in ('delivered','cancelled','rejected') then (select jsonb_agg(doc->'label') from jsonb_array_elements(c->'documents') doc where doc->>'status'='original') end,
     'timeline',(select jsonb_agg(jsonb_build_object('stage',action,'at',at,'label',detail->'label','suffix',case when action='filed' then detail->>'suffix' end) order by id) from audit where ref=r and action in ('new','review','missing','ready','filed','approved','rejected','delivered','cancelled')),
     'updated',(select max(at) from audit where ref=r),'tickets',coalesce((select jsonb_agg(jsonb_build_object('topic',topic,'resolved',resolved)) from tickets where ref=r),'[]'));
 end if;
 if a in ('viewScan','reviewScan','downloadPdf','verifyPdf') then
    select item into c from cases where ref=r and (rights='owner' or (rights='operator' and item->>'assigned'=who)) for update;
    if not found then return '{"error":"forbidden"}';end if;
    idx:=(p->>'index')::int;
    scan_status:=c->'documents'->idx->>'status';
    if scan_status is null or scan_status='omitted' or c->>'stage' in ('delivered','cancelled','rejected') then return '{"error":"documents"}';end if;
    if a in ('viewScan','downloadPdf','verifyPdf') then
      if idx not between 0 and 4 then return '{"error":"forbidden"}';end if;
      select x.encrypted into image_data from centre.scans x where x.ref=r and x.idx=(p->>'index')::int+(case when a in ('downloadPdf','verifyPdf') then 5 else 0 end) and expires>now();
      if not found then return '{"error":"documents"}';end if;
      insert into audit(actor,action,ref,detail) values(who,a,r,jsonb_build_object('index',idx));
      return jsonb_build_object('encrypted',image_data);
    end if;
    if coalesce(p->>'decision','') not in ('verified','original') or p->>'status' is distinct from scan_status then return '{"error":"transition"}';end if;
    update cases set item=jsonb_set(c,array['documents',idx::text,'status'],p->'decision') where ref=r;
    if scan_status<>p->>'decision' then
      perform centre.notify_request(r,case when p->>'decision'='original' then 'documents' else 'status' end);
    end if;
    insert into audit(actor,action,ref,detail) values(who,p->>'decision',r,jsonb_build_object('index',idx));
    return '{}';
 end if;
 if a='answers' then
    select item into c from cases where ref=r and (rights='owner' or (rights='operator' and item->>'assigned'=who));
    if not found or not (c ? 'answers') then return '{"error":"forbidden"}';end if;
    return jsonb_build_object('fields',c->'fields','answers',c->'answers');
 end if;
 select coalesce(sum(amount) filter(where ledger.method='cash'),0),coalesce(sum(amount) filter(where ledger.method='upi'),0)
 into amt_cash,amt_upi from ledger where day=d;
 locked:=exists(select from shifts where day=d);
 if a='desk' then
   return jsonb_build_object('site',site,'email',who,'role',rights,'today',jsonb_build_object('cash',amt_cash,'upi',amt_upi),'closed',locked,
   'cases',coalesce((select jsonb_agg(((case when rights='cashier' then b.item-'area'-'variant'-'documents'-'followUp' when rights='operator' and b.item->>'assigned'<>who then (b.item-'documents'-'followUp')||jsonb_build_object('restricted',b.item ? 'documents') else b.item end)-'answers'-'fields')||jsonb_build_object('events',coalesce((select jsonb_agg(jsonb_build_object('at',at,'action',action,'actor',actor,'label',detail->'label') order by id) from audit where ref=b.ref),'[]')) order by b.item->>'created' desc) from cases b where rights<>'operator' or b.item->>'assigned' in ('',who)),'[]'),
   'guidance',coalesce((select jsonb_agg(to_jsonb(g)) from guidance g),'[]'), 'staff',coalesce((select jsonb_agg(to_jsonb(m)) from members m where rights='owner' or email=who),'[]'),
   'rates',coalesce((select jsonb_agg(to_jsonb(rt)) from rates rt),'[]'),
   'tickets',coalesce((select jsonb_agg(to_jsonb(t)) from tickets t join cases b using(ref) where rights='owner' or (rights='operator' and b.item->>'assigned'=who)),'[]'));
 end if;
 if a='guide' and rights='owner' then
  if s !~ '^[a-z0-9]{2,20}$' or char_length(p->>'hi')>400 or char_length(p->>'en')>400 or (p->>'expires')::date<d then return '{"error":"invalid"}'; end if;
  insert into guidance values(s,p->>'hi',p->>'en',(p->>'expires')::date,(p->>'paused')::boolean) on conflict(service) do update set hi=excluded.hi,en=excluded.en,expires=excluded.expires,paused=excluded.paused;
 elsif a='member' and rights='owner' then
   if p->>'role' not in ('operator','cashier','disabled') or p->>'email' !~ '^[^@ ]+@[^@ ]+[.][^@ ]+$' then return '{"error":"invalid"}';end if;
   insert into members values(lower(p->>'email'),p->>'role') on conflict(email) do update set role=excluded.role where members.role<>'owner';
   if not found then return '{"error":"forbidden"}';end if;
 elsif a='rate' and rights='owner' then
   if s is null or s !~ '^[a-z0-9]{2,20}$' or (p->>'until')::date<d then return '{"error":"invalid"}';end if;
   insert into rates values(s,(p->>'amount')::integer,(p->>'until')::date) on conflict(service) do update set amount=excluded.amount,until=excluded.until;
 elsif a='close' and rights in ('owner','cashier') then
   if locked or amt_cash is distinct from (p->>'cash')::int or amt_upi is distinct from (p->>'upi')::int then return '{"error":"balance"}';end if;
   insert into shifts values(d,amt_cash,amt_upi,who);
 else
  select item into c from cases where ref=r for update;
  if not found then return '{"error":"invalid"}';end if;
  if a='assign' and (rights='owner' or (rights='operator' and p->>'email'=who and c->>'assigned'='' and not (c ? 'documents'))) and exists(select from members where email=p->>'email' and role in ('owner','operator')) then
    c:=c||jsonb_build_object('assigned',p->>'email');
  elsif a='followUp' and (rights='owner' or (rights='operator' and c->>'assigned'=who)) then
    if c->>'stage' in ('delivered','rejected','cancelled') then return '{"error":"transition"}';end if;
    if (p->>'previous') is distinct from coalesce(c->>'followUp','') then return '{"error":"conflict"}';end if;
    v:=p->>'date';
    if v is null then return '{"error":"invalid"}';
    elsif v='' then c:=c-'followUp';
    else
      if v !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then return '{"error":"invalid"}';end if;
      begin
        if v::date<d then return '{"error":"invalid"}';end if;
      exception when datetime_field_overflow or invalid_datetime_format then return '{"error":"invalid"}';end;
      c:=c||jsonb_build_object('followUp',v);
    end if;
    p:=jsonb_build_object('date',v,'previous',p->>'previous');
  elsif a in ('rotate','resolve','stage') and (rights='owner' or (rights='operator' and c->>'assigned'=who)) then

    if a='rotate' then delete from email_pending where ref=r;delete from push_devices where ref=r;update cases set verifier=p->>'digest',rotated=true where ref=r;
    elsif a='resolve' then update tickets set resolved=true where ref=r and (p->>'topic' is null or topic=p->>'topic');
    elsif c ? 'steps' then
      if c->>'stage' not in ('new','review') or (p->>'seq') is distinct from (c->>'seq') then return '{"error":"transition"}';end if;
      pos:=(c->>'pos')::int;
      n:=jsonb_array_length(c->'steps');
      label:=null;
      if dest in ('cancelled','rejected') then
        if c->>'payment' in ('pending','paid') then return '{"error":"balance"}';end if;
        if c->>'payment'='due' then c:=c||'{"payment":"none"}'::jsonb;end if;
        target:=pos;
      elsif dest in ('next','back') then
        target:=pos+(case when dest='next' then 1 else -1 end);
        if target<0 or target>n+1 then return '{"error":"transition"}';end if;
        if target=n+1 then
          if c->>'payment' not in ('none','paid') then return '{"error":"balance"}';end if;
          dest:='delivered';label:='["कार्य पूरा हुआ","Completed"]'::jsonb;
        elsif target=0 then dest:='new';
        else
          step:=c->'steps'->(target-1);
          if step->>'owner'='true' and rights<>'owner' then return '{"error":"forbidden"}';end if;
          if step->>'paid'='true' and c->>'payment' not in ('none','paid') then return '{"error":"balance"}';end if;
          dest:='review';label:=step->'label';
        end if;
      else return '{"error":"transition"}';end if;
      c:=c||jsonb_build_object('stage',dest,'pos',target,'seq',(c->>'seq')::int+1,'label',label);
      p:=jsonb_build_object('label',label,'pos',target);
    else
      if not coalesce(('{"new":["review","cancelled"],"review":["missing","ready","cancelled"],"missing":["review","cancelled"],"ready":["filed","missing","cancelled"],"filed":["approved","rejected","missing"],"approved":["delivered"]}'::jsonb->(c->>'stage')) ? dest,false) then return '{"error":"transition"}';end if;
      if dest='filed' and coalesce(p->>'suffix','') !~ '^[A-Z0-9]{4}$' then return '{"error":"invalid"}';end if;
      if dest='filed' and c->>'payment' not in ('none','paid') then return '{"error":"balance"}';end if;
      if dest='cancelled' and exists(select from audit where ref=r and action='filed') then return '{"error":"transition"}';end if;
      if dest='cancelled' and c->>'payment' in ('pending','paid') then return '{"error":"balance"}';end if;
      c:=c||jsonb_build_object('stage',dest);
    end if;
  elsif a='verify' and rights in ('owner','cashier') and not locked and c->>'payment' in ('due','pending') and c->>'stage'<>'cancelled' and method in ('cash','upi') then
    if method='upi' then
      bank:=p->>'transaction';
      if coalesce(bank,'') !~ '^[0-9]{12}$' or exists(select from ledger where bank_id=bank) then return '{"error":"duplicate"}';end if;
    elsif c->>'payment'='pending' then return '{"error":"balance"}';end if;
    insert into ledger(ref,day,method,amount,bank_id,actor) values(r,d,method,(c->>'amount')::int,bank,who) returning id into receipt;
    c:=c||jsonb_build_object('payment','paid','method',method,'paidAt',now(),'receipt','SJ-'||receipt);
  elsif a='refund' and rights='owner' and not locked and c->>'payment'='paid' then
    insert into ledger(ref,day,method,amount,actor) values(r,d,c->>'method',-(c->>'amount')::int,who);
    c:=c||jsonb_build_object('payment','refunded','refundedAt',now());
  elsif a='clear' and rights='owner' and c->>'payment'='pending' then c:=c||'{"payment":"due"}'::jsonb;
  else return '{"error":"forbidden"}';end if;
    if a='stage' and dest in ('filed','delivered') and exists(select from jsonb_array_elements(c->'documents') doc where doc->>'required'='true' and doc->>'status'<>'verified') then return '{"error":"pendingScan"}';end if;
  if a='stage' then
    if dest in ('cancelled','rejected','delivered') then
      c:=c-'followUp';
      delete from email_pending where ref=r;
      perform centre.notify_request(r,'closed');
      update push_devices set expires=least(expires,now()+interval '24 hours') where ref=r;
    else
      perform centre.notify_request(r,case when dest='missing' then 'documents' else 'status' end);
    end if;
  end if;
  update cases set item=c where ref=r;
  if a='stage' and dest in ('cancelled','rejected','delivered') then delete from centre.scans where ref=r;end if;
 end if;
 insert into audit(actor,action,ref,detail) values(who,case when a='stage' then dest else a end,r,case when a='stage' and c ? 'steps' then p else p-'digest'-'transaction'-'answers'-'label' end);
 return '{}';
end;$$;
revoke all on function public.centre_action(text,jsonb,text,text) from public;
create table if not exists centre.last_login(email text primary key, step bigint not null);
