-- 1/7 طرق الدفع الجزائرية (الذهبية، CIB، بريدي موب) — شغّل هذا الجزء وحده أولًا
alter type public.payment_method add value if not exists 'edahabia';
alter type public.payment_method add value if not exists 'cib';
alter type public.payment_method add value if not exists 'baridimob';

alter table public.customer_payments drop constraint if exists customer_payments_method_check;
alter table public.customer_payments add constraint customer_payments_method_check
  check (method in ('cash', 'card', 'edahabia', 'cib', 'baridimob'));
