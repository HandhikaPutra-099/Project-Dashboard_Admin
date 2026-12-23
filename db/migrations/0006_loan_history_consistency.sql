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

  IF EXISTS (
    SELECT 1
    FROM loan_requests r
    LEFT JOIN (
      SELECT loan_request_id,
             sum(good_quantity) AS good_quantity,
             sum(damaged_quantity) AS damaged_quantity
      FROM loan_returns
      GROUP BY loan_request_id
    ) returned ON returned.loan_request_id = r.id
    LEFT JOIN (
      SELECT loan_request_id, sum(quantity) AS quantity
      FROM loan_losses
      GROUP BY loan_request_id
    ) lost ON lost.loan_request_id = r.id
    WHERE r.item_id = target_item_id
      AND (
        r.returned_good_quantity <> COALESCE(returned.good_quantity, 0)
        OR r.returned_damaged_quantity <> COALESCE(returned.damaged_quantity, 0)
        OR r.lost_quantity <> COALESCE(lost.quantity, 0)
      )
  ) THEN
    RAISE EXCEPTION 'Loan resolution totals do not match return and loss records for item %',
      target_item_id
      USING ERRCODE = 'check_violation';
  END IF;
END;
$$;
