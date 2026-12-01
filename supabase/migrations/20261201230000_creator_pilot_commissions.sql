-- Only newly enrolled, owned creator codes use the pilot.
create table public.creator_pilot_codes (
  code_id uuid primary key references public.referral_codes(id),
  enrolled_at timestamptz not null default now()
);
create table public.creator_pilot_commissions (
  referee_id uuid primary key,
  code_id uuid not null references public.creator_pilot_codes(code_id),
  transaction_id text not null unique,
  payout_id uuid unique not null references public.referral_payouts(id),
  apple_signed_at bigint not null,
  cancelled_for_refund boolean not null default false,
  refund_review_cents bigint not null default 0
);
alter table public.creator_pilot_codes enable row level security;
alter table public.creator_pilot_commissions enable row level security;
revoke all on public.creator_pilot_codes, public.creator_pilot_commissions from public, anon, authenticated;
grant select,insert,update on public.creator_pilot_codes, public.creator_pilot_commissions to service_role;

create function public.apply_creator_pilot_commission(
  p_user uuid, p_code uuid, p_tx text, p_plan text, p_amount_cents bigint,
  p_refunded boolean, p_signed_at bigint, p_subscription_started_at timestamptz
) returns void language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  existing public.creator_pilot_commissions%rowtype;
  payout public.referral_payouts%rowtype;
  owner_id uuid;
  enrollment timestamptz;
begin
  if p_user is null or p_code is null or nullif(p_tx,'') is null or
     p_plan is null or p_plan not in ('monthly','yearly') or p_amount_cents is null or p_amount_cents <= 0 or
     p_refunded is null or p_signed_at is null or p_signed_at <= 0 or p_subscription_started_at is null then
    raise exception 'Invalid pilot commission';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_user::text, 0));
  select * into existing from creator_pilot_commissions where referee_id=p_user for update;
  if found then
    if existing.transaction_id <> p_tx or existing.code_id <> p_code or existing.apple_signed_at >= p_signed_at then return; end if;
    select * into strict payout from referral_payouts where id=existing.payout_id for update;
    if p_refunded and payout.status in ('pending','approved','requested','failed') then
      update referral_payouts set status='cancelled' where id=payout.id;
    elsif not p_refunded and payout.status='cancelled' and existing.cancelled_for_refund then
      update referral_payouts set status='pending' where id=payout.id;
    end if;
    update creator_pilot_commissions set apple_signed_at=p_signed_at,
      cancelled_for_refund=p_refunded and (existing.cancelled_for_refund or payout.status in ('pending','approved','requested','failed')),
      refund_review_cents=case when p_refunded and payout.status in ('processing','paid','unclaimed') then round(payout.amount*100)::bigint else 0 end
      where referee_id=p_user;
    return;
  end if;
  select c.owner_user_id, e.enrolled_at into owner_id,enrollment
    from creator_pilot_codes e join referral_codes c on c.id=e.code_id
    join profiles p on p.id=p_user and p.referred_by_code=c.code
    where e.code_id=p_code and c.is_active and c.owner_type='influencer'
      and c.affiliate_provider is distinct from 'winwinkit';
  if owner_id is null or owner_id=p_user or p_subscription_started_at<enrollment then return; end if;
  if exists(select 1 from referral_payouts where referee_id=p_user) then return; end if;
  insert into referral_payouts (referral_code_id,referrer_id,referee_id,amount,status,payout_type,apple_transaction_id)
    values(p_code,owner_id,p_user,p_amount_cents/100.0,
      case when p_refunded then 'cancelled' else 'pending' end,
      case when p_plan='yearly' then 'first_year' else 'first_month' end,p_tx)
    returning * into payout;
  insert into creator_pilot_commissions(referee_id,code_id,transaction_id,payout_id,apple_signed_at,cancelled_for_refund)
    values(p_user,p_code,p_tx,payout.id,p_signed_at,p_refunded);
  update referral_codes set total_conversions=coalesce(total_conversions,0)+1 where id=p_code and not p_refunded;
end;
$$;
revoke all on function public.apply_creator_pilot_commission(uuid,uuid,text,text,bigint,boolean,bigint,timestamptz) from public,anon,authenticated;
grant execute on function public.apply_creator_pilot_commission(uuid,uuid,text,text,bigint,boolean,bigint,timestamptz) to service_role;
