-- OPTIONAL maintenance, run only by an approved database administrator after backup.
-- Preview counts before execution; this file is intentionally outside migrations.
SELECT count(*) AS expired_sessions FROM sessions WHERE expires_at < NOW();
SELECT count(*) AS stale_rate_buckets FROM auth_rate_limits WHERE window_start < NOW()-INTERVAL '7 days';
-- Uncomment only after reviewing the counts:
-- DELETE FROM sessions WHERE expires_at < NOW();
-- DELETE FROM auth_rate_limits WHERE window_start < NOW()-INTERVAL '7 days';
-- DELETE FROM tutor_quota_daily WHERE day < CURRENT_DATE-90;
-- DELETE FROM tutor_service_daily WHERE day < CURRENT_DATE-90;
