create schema if not exists mk2;
revoke all on schema mk2 from public;
create table if not exists mk2.people(id text primary key,net text,seen bigint,room text,profile jsonb);
create index if not exists mk_seen on mk2.people(seen);
create table if not exists mk2.rooms(id text primary key,body jsonb);
create table if not exists mk2.inbox(id serial primary key,kind text,msg text,net text,country text,ts bigint,done boolean default false);
create index if not exists mk_net on mk2.inbox(net,ts);
create table if not exists mk2.bans(net text primary key,until_ms bigint);
create table if not exists mk2.limits(id text primary key,expires bigint,hits int);
