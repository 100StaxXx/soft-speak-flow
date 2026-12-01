-- Run only in an empty disposable PostgreSQL database.
create role anon;
create role authenticated;
create role service_role;
create table referral_codes (id uuid primary key, code text unique, owner_user_id uuid, owner_type text, affiliate_provider text, is_active boolean, total_conversions int);
create table profiles(id uuid primary key, referred_by_code text);
create table referral_payouts(id uuid primary key default gen_random_uuid(), referral_code_id uuid, referrer_id uuid, referee_id uuid, amount numeric, status text, payout_type text, apple_transaction_id text);
