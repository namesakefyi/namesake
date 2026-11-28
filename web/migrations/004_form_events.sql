CREATE TABLE form_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event TEXT NOT NULL,
  form_id TEXT NOT NULL,
  placement TEXT NOT NULL CHECK (placement IN ('form_page', 'guide')),
  attempt_id TEXT,
  step_id TEXT,
  to_step_id TEXT,
  ms_active_on_step INTEGER,
  error_type TEXT,
  field_name TEXT,
  utc_timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX form_events_form_id_event ON form_events (form_id, event);
CREATE INDEX form_events_attempt_id ON form_events (attempt_id);

ALTER TABLE form_feedback ADD COLUMN active_ms INTEGER;
ALTER TABLE form_feedback ADD COLUMN slowest_step_id TEXT;
ALTER TABLE form_feedback ADD COLUMN slowest_step_ms INTEGER;
ALTER TABLE form_feedback ADD COLUMN back_count INTEGER;
