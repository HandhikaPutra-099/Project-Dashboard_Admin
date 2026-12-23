ALTER TABLE loan_requests
  ALTER COLUMN requester_name DROP NOT NULL,
  ALTER COLUMN requester_contact DROP NOT NULL,
  ADD COLUMN anonymized_at TIMESTAMPTZ;

ALTER TABLE loan_requests
  DROP CONSTRAINT loan_requester_name_not_empty,
  DROP CONSTRAINT loan_requester_contact_not_empty,
  ADD CONSTRAINT loan_requester_name_not_empty CHECK (
    requester_name IS NULL OR length(trim(requester_name)) > 0
  ),
  ADD CONSTRAINT loan_requester_contact_not_empty CHECK (
    requester_contact IS NULL OR length(trim(requester_contact)) > 0
  );
