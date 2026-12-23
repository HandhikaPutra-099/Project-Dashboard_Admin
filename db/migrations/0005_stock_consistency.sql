CREATE OR REPLACE FUNCTION assert_inventory_stock_consistency(target_item_id UUID)
RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
  item_row inventory_items%ROWTYPE;
  ledger_available BIGINT;
  ledger_reserved BIGINT;
  ledger_borrowed BIGINT;
  ledger_damaged BIGINT;
  reserved_loans BIGINT;
  borrowed_loans BIGINT;
BEGIN
  SELECT * INTO item_row
  FROM inventory_items
  WHERE id = target_item_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  SELECT
    COALESCE(sum(available_delta), 0),
    COALESCE(sum(reserved_delta), 0),
    COALESCE(sum(borrowed_delta), 0),
    COALESCE(sum(damaged_delta), 0)
  INTO ledger_available, ledger_reserved, ledger_borrowed, ledger_damaged
  FROM stock_movements
  WHERE item_id = target_item_id;

  SELECT
    COALESCE(sum(quantity) FILTER (WHERE status = 'RESERVED'), 0),
    COALESCE(sum(quantity - returned_good_quantity - returned_damaged_quantity - lost_quantity)
      FILTER (WHERE status IN ('BORROWED', 'PARTIALLY_RETURNED')), 0)
  INTO reserved_loans, borrowed_loans
  FROM loan_requests
  WHERE item_id = target_item_id;

  IF item_row.available_quantity <> ledger_available
    OR item_row.reserved_quantity <> ledger_reserved
    OR item_row.borrowed_quantity <> ledger_borrowed
    OR item_row.damaged_quantity <> ledger_damaged
    OR item_row.reserved_quantity <> reserved_loans
    OR item_row.borrowed_quantity <> borrowed_loans
  THEN
    RAISE EXCEPTION 'Inventory stock, loan balances, and movement ledger do not reconcile for item %',
      target_item_id
      USING ERRCODE = 'check_violation';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION check_inventory_stock_consistency_trigger()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  target_item_id UUID;
BEGIN
  IF TG_TABLE_NAME = 'inventory_items' THEN
    target_item_id := COALESCE(NEW.id, OLD.id);
  ELSIF TG_TABLE_NAME = 'loan_requests' THEN
    target_item_id := COALESCE(NEW.item_id, OLD.item_id);
  ELSIF TG_TABLE_NAME = 'stock_movements' THEN
    target_item_id := COALESCE(NEW.item_id, OLD.item_id);
  ELSE
    SELECT item_id INTO target_item_id
    FROM loan_requests
    WHERE id = COALESCE(NEW.loan_request_id, OLD.loan_request_id);
  END IF;

  PERFORM assert_inventory_stock_consistency(target_item_id);
  RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER inventory_stock_consistency
AFTER INSERT OR UPDATE OR DELETE ON inventory_items
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION check_inventory_stock_consistency_trigger();

CREATE CONSTRAINT TRIGGER stock_movement_consistency
AFTER INSERT OR UPDATE OR DELETE ON stock_movements
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION check_inventory_stock_consistency_trigger();

CREATE CONSTRAINT TRIGGER loan_stock_consistency
AFTER INSERT OR UPDATE OR DELETE ON loan_requests
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION check_inventory_stock_consistency_trigger();

CREATE CONSTRAINT TRIGGER loan_return_stock_consistency
AFTER INSERT OR UPDATE OR DELETE ON loan_returns
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION check_inventory_stock_consistency_trigger();

CREATE CONSTRAINT TRIGGER loan_loss_stock_consistency
AFTER INSERT OR UPDATE OR DELETE ON loan_losses
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION check_inventory_stock_consistency_trigger();
