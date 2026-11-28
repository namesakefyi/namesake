-- Run one query at a time against production, for example:
--   pnpm wrangler d1 execute namesake --remote --command "<query>"
-- Times are UTC. An attempt counts as dropped once it has had no activity
-- for 14 days, since people can come back to saved progress later.

-- 1. Downloads per form, by month (swap '%Y-%m' for '%Y-%W' to go weekly)
SELECT strftime('%Y-%m', utc_timestamp) AS month, form_id,
  COUNT(DISTINCT CASE WHEN event = 'form_downloaded' THEN attempt_id END) AS completed,
  SUM(event = 'blank_downloaded') AS blank_downloads
FROM form_events
WHERE event IN ('form_downloaded', 'blank_downloaded')
GROUP BY month, form_id
ORDER BY month DESC, completed DESC;

-- 2. Time to complete per form, by month finished: median active time
--    (added up across sittings) and median start-to-finish time
--    (including breaks)
WITH attempts AS (
  SELECT form_id, attempt_id,
    SUM(ms_active_on_step) AS active_ms,
    (julianday(MAX(CASE WHEN event = 'form_downloaded' THEN utc_timestamp END))
      - julianday(MIN(CASE WHEN event = 'form_started' THEN utc_timestamp END)))
      * 86400000 AS elapsed_ms,
    strftime('%Y-%m', MAX(utc_timestamp)) AS month
  FROM form_events
  WHERE attempt_id IS NOT NULL
  GROUP BY attempt_id
  HAVING SUM(event = 'form_downloaded') > 0 AND SUM(event = 'form_started') > 0
),
ranked AS (
  SELECT *,
    ROW_NUMBER() OVER (PARTITION BY form_id, month ORDER BY active_ms) AS active_position,
    ROW_NUMBER() OVER (PARTITION BY form_id, month ORDER BY elapsed_ms) AS elapsed_position,
    COUNT(*) OVER (PARTITION BY form_id, month) AS total
  FROM attempts
)
SELECT month, form_id, MAX(total) AS samples,
  ROUND(AVG(CASE WHEN active_position IN ((total + 1) / 2, (total + 2) / 2)
    THEN active_ms END) / 60000.0, 1) AS median_active_minutes,
  ROUND(AVG(CASE WHEN elapsed_position IN ((total + 1) / 2, (total + 2) / 2)
    THEN elapsed_ms END) / 60000.0, 1) AS median_elapsed_minutes
FROM ranked
GROUP BY month, form_id
ORDER BY month DESC, form_id;

-- 3a. Completion rate per form, by month started
WITH attempts AS (
  SELECT form_id, attempt_id,
    strftime('%Y-%m', MIN(utc_timestamp)) AS month,
    SUM(event = 'form_downloaded') > 0 AS completed,
    MAX(utc_timestamp) < datetime('now', '-14 days') AS inactive
  FROM form_events
  WHERE attempt_id IS NOT NULL
  GROUP BY attempt_id
  HAVING SUM(event = 'form_started') > 0
)
SELECT month, form_id,
  COUNT(*) AS started,
  SUM(completed) AS completed,
  SUM(NOT completed AND inactive) AS dropped,
  SUM(NOT completed AND NOT inactive) AS in_progress,
  ROUND(100.0 * SUM(completed) / COUNT(*), 1) AS completion_percent
FROM attempts
GROUP BY month, form_id
ORDER BY month DESC, form_id;

-- 3b. Funnel: attempts that reached each step, by month started. Each
--     attempt counts once per step, and steps hidden by earlier answers
--     simply have fewer attempts.
WITH started AS (
  SELECT attempt_id, form_id, strftime('%Y-%m', MIN(utc_timestamp)) AS month
  FROM form_events
  WHERE attempt_id IS NOT NULL
  GROUP BY attempt_id
  HAVING SUM(event = 'form_started') > 0
),
reached AS (
  SELECT attempt_id, to_step_id AS step_id FROM form_events
  WHERE event IN ('form_started', 'step_changed')
  UNION
  SELECT attempt_id, step_id FROM form_events
  WHERE event = 'step_changed'
)
SELECT started.month, started.form_id, reached.step_id,
  COUNT(*) AS attempts_reached
FROM started
JOIN reached ON reached.attempt_id = started.attempt_id
WHERE reached.step_id NOT IN ('title', 'complete')
GROUP BY started.month, started.form_id, reached.step_id
ORDER BY started.month DESC, started.form_id, attempts_reached DESC;

-- 3c. Where dropped attempts stopped: the step each one was last on
WITH last_events AS (
  SELECT form_id, attempt_id, utc_timestamp,
    COALESCE(to_step_id, step_id) AS step_id,
    ROW_NUMBER() OVER (PARTITION BY attempt_id ORDER BY utc_timestamp DESC, id DESC) AS recency
  FROM form_events
  WHERE attempt_id IS NOT NULL
    AND attempt_id NOT IN (
      SELECT attempt_id FROM form_events WHERE event = 'form_downloaded' AND attempt_id IS NOT NULL
    )
)
SELECT strftime('%Y-%m', utc_timestamp) AS month, form_id,
  COALESCE(step_id, '(first step)') AS stopped_at,
  COUNT(*) AS dropped
FROM last_events
WHERE recency = 1 AND utc_timestamp < datetime('now', '-14 days')
GROUP BY month, form_id, step_id
ORDER BY month DESC, form_id, dropped DESC;

-- 3d. Median seconds on each step, counting each attempt's time once
WITH per_attempt AS (
  SELECT form_id, step_id, attempt_id,
    SUM(ms_active_on_step) AS ms_active_on_step
  FROM form_events
  WHERE event IN ('step_changed', 'page_hidden') AND attempt_id IS NOT NULL
  GROUP BY attempt_id, step_id
),
ranked AS (
  SELECT *,
    ROW_NUMBER() OVER (PARTITION BY form_id, step_id ORDER BY ms_active_on_step) AS position,
    COUNT(*) OVER (PARTITION BY form_id, step_id) AS total
  FROM per_attempt
)
SELECT form_id, step_id, MAX(total) AS samples,
  ROUND(AVG(ms_active_on_step) / 1000.0, 1) AS median_seconds
FROM ranked
WHERE position IN ((total + 1) / 2, (total + 2) / 2)
GROUP BY form_id, step_id
ORDER BY form_id, median_seconds DESC;

-- 3e. Paths: how often people move from one step to another, so you can
--     see the usual route through a form and where people turn back
SELECT form_id, step_id, to_step_id,
  COUNT(*) AS changes,
  COUNT(DISTINCT attempt_id) AS attempts
FROM form_events
WHERE event = 'step_changed'
GROUP BY form_id, step_id, to_step_id
ORDER BY form_id, changes DESC;

-- 4a. Errors per form and step, by month
SELECT strftime('%Y-%m', utc_timestamp) AS month, form_id, event,
  COALESCE(step_id, '(none)') AS step_id,
  COUNT(*) AS errors,
  COUNT(DISTINCT attempt_id) AS attempts_affected
FROM form_events
WHERE event IN ('step_change_failed', 'download_failed', 'redownload_failed', 'steps_load_failed')
GROUP BY month, form_id, event, step_id
ORDER BY month DESC, errors DESC;

-- 4b. Most common error details, for debugging
SELECT form_id, event, step_id, error_details, COUNT(*) AS times,
  COUNT(DISTINCT attempt_id) AS attempts_affected,
  MAX(utc_timestamp) AS last_seen
FROM form_events
WHERE error_details IS NOT NULL
GROUP BY form_id, event, step_id, error_details
ORDER BY times DESC
LIMIT 50;

-- 5. Feedback with the path its attempt took through the form
SELECT feedback.submitted_at, feedback.form_id, feedback.sentiment,
  feedback.comment,
  (SELECT GROUP_CONCAT(step_id || ' → ' || to_step_id, ', ')
    FROM (SELECT step_id, to_step_id FROM form_events
      WHERE attempt_id = feedback.attempt_id AND event = 'step_changed'
      ORDER BY id)) AS path
FROM form_feedback AS feedback
WHERE feedback.attempt_id IS NOT NULL
ORDER BY feedback.submitted_at DESC
LIMIT 50;
