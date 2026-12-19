-- public.transactions definition
-- Drop table
-- DROP TABLE public.transactions;

create table public.transactions (
	id bigserial not null,
	reference_id varchar(64) not null,
	transaction_at timestamp not null,
	amount int8 not null,
	currency bpchar(3) default 'IDR'::bpchar not null,
	recipient text not null,
	source_of_funds text null,
	transaction_type varchar(50) not null,
	created_at timestamptz default now() not null,
	constraint transactions_amount_check check ((amount >= 0)),
	constraint transactions_pkey primary key (id),
	constraint transactions_reference_id_key unique (reference_id)
);
