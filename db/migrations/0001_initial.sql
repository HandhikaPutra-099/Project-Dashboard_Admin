CREATE TYPE loan_status AS ENUM (
  'PENDING',
  'RESERVED',
  'REJECTED',
  'CANCELLED',
  'BORROWED',
  'PARTIALLY_RETURNED',
  'RETURNED',
  'LOST'
);

CREATE TYPE stock_event_type AS ENUM (
  'INITIAL_STOCK',
  'APPROVAL',
  'CANCELLATION',
  'HANDOVER',
  'RETURN',
  'LOSS_WRITE_OFF',
  'STOCK_RECEIPT',
  'STOCK_CORRECTION',
  'DAMAGE',
  'REPAIR'
);

CREATE TABLE users (
  id UUID PRIMARY KEY,
  email TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deactivated_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX users_email_lower_unique ON users (lower(email));

CREATE TABLE categories (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  normalized_name TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT categories_name_not_empty CHECK (length(trim(name)) > 0),
  CONSTRAINT categories_normalized_not_empty CHECK (length(normalized_name) > 0)
);

CREATE TABLE inventory_items (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
  available_quantity INTEGER NOT NULL DEFAULT 0,
  reserved_quantity INTEGER NOT NULL DEFAULT 0,
  borrowed_quantity INTEGER NOT NULL DEFAULT 0,
  damaged_quantity INTEGER NOT NULL DEFAULT 0,
  archived_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT inventory_name_not_empty CHECK (length(trim(name)) > 0),
  CONSTRAINT inventory_stock_nonnegative CHECK (
    available_quantity >= 0
    AND reserved_quantity >= 0
    AND borrowed_quantity >= 0
    AND damaged_quantity >= 0
  )
);

CREATE INDEX inventory_items_active_name_idx ON inventory_items (archived_at, name);

CREATE TABLE loan_requests (
  id UUID PRIMARY KEY,
  reference_number TEXT NOT NULL UNIQUE,
  requester_name TEXT NOT NULL,
  requester_contact TEXT NOT NULL,
  purpose TEXT,
  item_id UUID NOT NULL REFERENCES inventory_items(id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status loan_status NOT NULL DEFAULT 'PENDING',
  rejection_reason TEXT,
  cancellation_reason TEXT,
  returned_good_quantity INTEGER NOT NULL DEFAULT 0,
  returned_damaged_quantity INTEGER NOT NULL DEFAULT 0,
  lost_quantity INTEGER NOT NULL DEFAULT 0,
  approved_at TIMESTAMPTZ,
  approved_by_id UUID REFERENCES users(id) ON DELETE RESTRICT,
  rejected_at TIMESTAMPTZ,
  rejected_by_id UUID REFERENCES users(id) ON DELETE RESTRICT,
  cancelled_at TIMESTAMPTZ,
  cancelled_by_id UUID REFERENCES users(id) ON DELETE RESTRICT,
  handed_over_at TIMESTAMPTZ,
  handed_over_by_id UUID REFERENCES users(id) ON DELETE RESTRICT,
  closed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT loan_quantity_positive CHECK (quantity > 0),
  CONSTRAINT loan_dates_ordered CHECK (start_date <= end_date),
  CONSTRAINT loan_resolved_quantity_valid CHECK (
    returned_good_quantity >= 0
    AND returned_damaged_quantity >= 0
    AND lost_quantity >= 0
    AND returned_good_quantity + returned_damaged_quantity + lost_quantity <= quantity
  ),
  CONSTRAINT loan_requester_name_not_empty CHECK (length(trim(requester_name)) > 0),
  CONSTRAINT loan_requester_contact_not_empty CHECK (length(trim(requester_contact)) > 0)
);

CREATE INDEX loan_requests_status_created_idx ON loan_requests (status, created_at DESC);
CREATE INDEX loan_requests_item_status_idx ON loan_requests (item_id, status);
CREATE INDEX loan_requests_end_status_idx ON loan_requests (end_date, status);

CREATE TABLE loan_returns (
  id UUID PRIMARY KEY,
  operation_id UUID NOT NULL UNIQUE,
  loan_request_id UUID NOT NULL REFERENCES loan_requests(id) ON DELETE RESTRICT,
  good_quantity INTEGER NOT NULL,
  damaged_quantity INTEGER NOT NULL,
  reason TEXT,
  returned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  actor_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT return_quantities_valid CHECK (
    good_quantity >= 0
    AND damaged_quantity >= 0
    AND good_quantity + damaged_quantity > 0
  )
);

CREATE INDEX loan_returns_request_date_idx ON loan_returns (loan_request_id, returned_at);

CREATE TABLE loan_losses (
  id UUID PRIMARY KEY,
  operation_id UUID NOT NULL UNIQUE,
  loan_request_id UUID NOT NULL REFERENCES loan_requests(id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL,
  reason TEXT NOT NULL,
  written_off_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  actor_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT loss_quantity_positive CHECK (quantity > 0),
  CONSTRAINT loss_reason_not_empty CHECK (length(trim(reason)) > 0)
);

CREATE INDEX loan_losses_request_date_idx ON loan_losses (loan_request_id, written_off_at);

CREATE TABLE stock_movements (
  id UUID PRIMARY KEY,
  operation_id UUID NOT NULL UNIQUE,
  item_id UUID NOT NULL REFERENCES inventory_items(id) ON DELETE RESTRICT,
  loan_request_id UUID REFERENCES loan_requests(id) ON DELETE RESTRICT,
  event_type stock_event_type NOT NULL,
  available_delta INTEGER NOT NULL,
  reserved_delta INTEGER NOT NULL,
  borrowed_delta INTEGER NOT NULL,
  damaged_delta INTEGER NOT NULL,
  reason TEXT,
  actor_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  return_id UUID UNIQUE REFERENCES loan_returns(id) ON DELETE RESTRICT,
  loss_id UUID UNIQUE REFERENCES loan_losses(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT movement_nonzero CHECK (
    available_delta <> 0
    OR reserved_delta <> 0
    OR borrowed_delta <> 0
    OR damaged_delta <> 0
  ),
  CONSTRAINT movement_return_or_loss CHECK (return_id IS NULL OR loss_id IS NULL)
);

CREATE INDEX stock_movements_item_date_idx ON stock_movements (item_id, created_at DESC);
CREATE INDEX stock_movements_loan_date_idx ON stock_movements (loan_request_id, created_at DESC);

CREATE TABLE audit_logs (
  id UUID PRIMARY KEY,
  actor_id UUID REFERENCES users(id) ON DELETE RESTRICT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  before JSONB,
  after JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT audit_action_not_empty CHECK (length(trim(action)) > 0),
  CONSTRAINT audit_entity_type_not_empty CHECK (length(trim(entity_type)) > 0)
);

CREATE INDEX audit_logs_entity_date_idx ON audit_logs (entity_type, entity_id, created_at DESC);
CREATE INDEX audit_logs_actor_date_idx ON audit_logs (actor_id, created_at DESC);

CREATE TABLE rate_limit_buckets (
  key_hash TEXT PRIMARY KEY,
  window_started TIMESTAMPTZ NOT NULL,
  hits INTEGER NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ NOT NULL,
  CONSTRAINT rate_limit_hits_nonnegative CHECK (hits >= 0)
);

CREATE INDEX rate_limit_buckets_expiry_idx ON rate_limit_buckets (expires_at);
