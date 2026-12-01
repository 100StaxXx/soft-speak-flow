do $$
declare
  code_id uuid:=gen_random_uuid(); customer uuid:=gen_random_uuid(); owner_id uuid:=gen_random_uuid();
  started timestamptz:=now(); entry referral_payouts%rowtype;
begin
  insert into referral_codes values(code_id,'TEST-ONLY',owner_id,'influencer',null,true,0);
  insert into profiles values(customer,'TEST-ONLY');
  insert into creator_pilot_codes values(code_id,started);
  perform apply_creator_pilot_commission(customer,code_id,'first','monthly',900,false,1,started);
  perform apply_creator_pilot_commission(customer,code_id,'first','monthly',900,false,1,started);
  perform apply_creator_pilot_commission(customer,code_id,'renewal','monthly',900,false,2,started);
  select * into strict entry from referral_payouts where referrer_id=owner_id and referral_code_id=code_id;
  assert entry.status='pending' and entry.amount=9 and entry.payout_type='first_month';
  perform apply_creator_pilot_commission(customer,code_id,'first','monthly',900,true,4,started);
  perform apply_creator_pilot_commission(customer,code_id,'first','monthly',900,false,3,started);
  assert (select status='cancelled' from referral_payouts where id=entry.id);
  perform apply_creator_pilot_commission(customer,code_id,'first','monthly',900,false,5,started);
  assert (select status='pending' from referral_payouts where id=entry.id);
  update referral_payouts set status='paid' where id=entry.id;
  perform apply_creator_pilot_commission(customer,code_id,'first','monthly',900,true,6,started);
  assert (select refund_review_cents=900 from creator_pilot_commissions where referee_id=customer);
  assert (select status='paid' from referral_payouts where id=entry.id);
  customer:=gen_random_uuid();
  insert into profiles values(customer,'TEST-ONLY');
  perform apply_creator_pilot_commission(customer,code_id,'year','yearly',1400,false,1,started);
  assert (select count(*)=1 from referral_payouts where referee_id=customer and amount=14 and payout_type='first_year');
end;
$$;
