create table if not exists facility (
  id                    text primary key,
  hfr_code              text,
  name                  text not null,
  lga                   text not null,
  state                 text not null,
  ward                  text,
  level                 text,
  type                  text,
  lat                   double precision,
  lng                   double precision,
  location_approximate  boolean not null default false,
  hidden                boolean not null default false,
  phone_public          text,
  source                text not null check (source in ('grid3', 'hfr', 'manual')),
  last_synced_at        timestamptz
);

create table if not exists report_code (
  facility_id  text primary key references facility(id),
  code_hash    text not null,
  active       boolean not null default true
);

create table if not exists item (
  id            text primary key,
  display_name  text not null,
  category      text
);

create table if not exists stock_report (
  id              bigserial primary key,
  facility_id     text not null references facility(id),
  item_id         text not null references item(id),
  state           text not null check (state in ('in_stock', 'low', 'out', 'not_stocked')),
  reported_at     timestamptz not null,
  source          text not null check (source in ('staff_reported', 'phone_reported')),
  reporter_label  text,
  note            text
);

create index if not exists stock_report_latest on stock_report (facility_id, item_id, reported_at desc);

-- Code checks, for limits that hold across every running copy of the API. Rows older than 24 hours are deleted
-- when a report is sent and when stock is read.
create table if not exists code_attempt (
  at           timestamptz not null,
  facility_id  text not null,
  ip           text not null,
  ok           boolean not null
);

create index if not exists code_attempt_at on code_attempt (at);
