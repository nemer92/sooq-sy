-- إعادة إنشاء المهام المجدولة (pg_cron) في المشروع الجديد.
-- 1) فعّل الإضافات: pg_cron و pg_net و supabase_vault (Dashboard > Database > Extensions).
-- 2) أنشئ أسرار Vault بنفس القيم القديمة (Dashboard > Integrations > Vault أو vault.create_secret):
--      ads_cleanup_secret, sooq_exchange_rate_update_secret, sooq_push_webhook_secret, topup_notification_secret
-- 3) استبدل NEW_PROJECT_REF بمعرّف المشروع الجديد ثم نفّذ الملف.

select cron.schedule('account-verification-expiry-reminder', '0 6 * * *',
  $$select public.notify_expiring_account_verifications();$$);

select cron.schedule('daily-expired-ads-cleanup', '15 3 * * *', $$
  SELECT net.http_post(
    url := 'https://NEW_PROJECT_REF.supabase.co/functions/v1/ads-cleanup',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cleanup-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'ads_cleanup_secret')
    ),
    body := '{}'::jsonb
  );
$$);

select cron.schedule('delete-old-public-chat-messages', '0 3 * * *', $$
  DELETE FROM public.public_chat_messages WHERE created_at < NOW() - INTERVAL '3 days';
$$);

select cron.schedule('expire_delivery_requests', '* * * * *',
  $$SELECT public.expire_pending_delivery_requests();$$);

select cron.schedule('process-due-notifications', '* * * * *',
  $$SELECT public.process_due_notifications();$$);

select cron.schedule('process-expired-featured-ads', '* * * * *',
  $$SELECT public.process_expired_featured_ads();$$);

select cron.schedule('process-expired-store-subscriptions', '0 * * * *',
  $$SELECT public.process_expired_store_subscriptions();$$);

select cron.schedule('sooq-exchange-rate-daily', '0 3 * * *', $$
  SELECT net.http_post(
    url := 'https://NEW_PROJECT_REF.supabase.co/functions/v1/update-exchange-rate',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-update-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'sooq_exchange_rate_update_secret')
    ),
    body := '{}'::jsonb
  );
$$);
