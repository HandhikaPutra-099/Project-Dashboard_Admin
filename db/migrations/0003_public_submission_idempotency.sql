ALTER TYPE stock_event_type ADD VALUE 'RESERVATION_EDIT';
ALTER TYPE stock_event_type ADD VALUE 'WRITE_OFF';

ALTER TABLE loan_requests ADD COLUMN operation_id UUID;
UPDATE loan_requests SET operation_id = gen_random_uuid() WHERE operation_id IS NULL;
ALTER TABLE loan_requests ALTER COLUMN operation_id SET NOT NULL;
ALTER TABLE loan_requests ADD CONSTRAINT loan_requests_operation_id_unique UNIQUE (operation_id);
