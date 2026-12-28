-- ============================================================================
-- Migration 0018: Security hardening (from security audit remediation)
-- 1. Add organization_id to legacy warehouse tables (marketing_requests,
--    stock_adjustments) and backfill.
-- 2. profiles.session_version for server-side session revocation.
-- 3. auth.update_standalone_user bumps session_version on password change.
-- 4. Revoke EXECUTE on public/auth functions + table privileges from the
--    PostgREST shim roles (PUBLIC/anon/authenticated); app runs as owner.
-- 5. process_outbound_scan / process_outbound_undo enforce session ownership
--    (user_id) and active status; movement rows carry organization_id.
-- 6. receive_production_to_warehouse: reject negative quantities, org-scope
--    idempotency lookup.
-- Idempotent / safe to re-run.
-- ============================================================================

BEGIN;

-- 1. Organization column for legacy tables
ALTER TABLE public.marketing_requests
  ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;
ALTER TABLE public.stock_adjustments
  ADD COLUMN IF NOT EXISTS organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;

DO $$
DECLARE v_org uuid;
BEGIN
  SELECT id INTO v_org FROM public.organizations ORDER BY (code = 'ORG-001') DESC, created_at ASC LIMIT 1;

  UPDATE public.marketing_requests mr
  SET organization_id = p.organization_id
  FROM public.profiles p
  WHERE mr.requested_by = p.id AND mr.organization_id IS NULL;

  UPDATE public.marketing_requests
  SET organization_id = v_org
  WHERE organization_id IS NULL AND v_org IS NOT NULL;

  UPDATE public.stock_adjustments sa
  SET organization_id = p.organization_id
  FROM public.profiles p
  WHERE sa.requested_by = p.id AND sa.organization_id IS NULL;

  UPDATE public.stock_adjustments
  SET organization_id = v_org
  WHERE organization_id IS NULL AND v_org IS NOT NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_marketing_requests_org ON public.marketing_requests (organization_id);
CREATE INDEX IF NOT EXISTS idx_stock_adjustments_org ON public.stock_adjustments (organization_id);

-- 2. Server-side session revocation counter
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS session_version integer NOT NULL DEFAULT 0;

-- 3. Bump session_version whenever the password changes
CREATE OR REPLACE FUNCTION auth.update_standalone_user(
  p_user_id uuid,
  p_email text DEFAULT NULL,
  p_password text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = auth, public, pg_temp
AS $$
BEGIN
  UPDATE auth.users
  SET email = COALESCE(NULLIF(lower(trim(p_email)), ''), email),
      encrypted_password = CASE
        WHEN p_password IS NOT NULL AND length(p_password) > 0
          THEN crypt(p_password, gen_salt('bf', 10))
        ELSE encrypted_password
      END,
      updated_at = now()
  WHERE id = p_user_id;

  IF FOUND AND p_password IS NOT NULL AND length(p_password) > 0 THEN
    UPDATE public.profiles
    SET session_version = session_version + 1, updated_at = now()
    WHERE id = p_user_id;
  END IF;

  RETURN FOUND;
END;
$$;

-- 4. Lock down SQL surface for PostgREST shim roles (app connects as owner/cbos_app)
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT n.nspname AS schema_name, p.proname AS fn_name,
           pg_get_function_identity_arguments(p.oid) AS fn_args
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname IN ('public', 'auth') AND p.prokind = 'f'
  LOOP
    BEGIN
      EXECUTE format('REVOKE ALL ON FUNCTION %I.%I(%s) FROM PUBLIC, anon, authenticated',
                     r.schema_name, r.fn_name, r.fn_args);
    EXCEPTION WHEN undefined_object THEN NULL;
    END;
  END LOOP;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
    REVOKE ALL ON ALL TABLES IN SCHEMA auth FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON ALL TABLES IN SCHEMA public FROM authenticated;
    REVOKE ALL ON ALL TABLES IN SCHEMA auth FROM authenticated;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;
  END IF;
END $$;

-- 5. Outbound RPC hardening
CREATE OR REPLACE FUNCTION process_outbound_scan(
  p_event_id UUID,
  p_session_id UUID,
  p_sku TEXT,
  p_user_id UUID,
  p_scanned_at TIMESTAMPTZ,
  p_device_info TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_existing RECORD;
  v_variant RECORD;
  v_balance RECORD;
  v_new_qty INT;
  v_mov_code TEXT;
  v_session RECORD;
BEGIN
  -- 1. Idempotency check
  SELECT status, rejection_reason, variant_id INTO v_existing
  FROM outbound_scan_events
  WHERE event_id = p_event_id;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'ok', v_existing.status = 'synced',
      'duplicate', true,
      'status', v_existing.status,
      'reason', v_existing.rejection_reason
    );
  END IF;

  -- 1b. Validate outbound session: must exist, be active, and belong to caller
  SELECT id, status, user_id, organization_id INTO v_session
  FROM outbound_sessions
  WHERE id = p_session_id
  FOR UPDATE;

  IF NOT FOUND OR v_session.status <> 'active' OR v_session.user_id <> p_user_id THEN
    INSERT INTO outbound_scan_events (
      event_id, session_id, scanned_sku, user_id, device_info, status, rejection_reason, scanned_at
    )
    VALUES (
      p_event_id, p_session_id, p_sku, p_user_id, p_device_info, 'rejected',
      'Sesi outbound tidak valid, sudah ditutup, atau bukan milik Anda', p_scanned_at
    );
    RETURN jsonb_build_object('ok', false, 'reason', 'Sesi outbound tidak valid, sudah ditutup, atau bukan milik Anda');
  END IF;

  -- 2. Lookup active SKU
  SELECT id, sku, is_active INTO v_variant
  FROM product_variants
  WHERE sku = upper(trim(p_sku));

  IF NOT FOUND OR NOT v_variant.is_active THEN
    INSERT INTO outbound_scan_events (
      event_id, session_id, scanned_sku, user_id, device_info, status, rejection_reason, scanned_at
    )
    VALUES (
      p_event_id, p_session_id, p_sku, p_user_id, p_device_info, 'rejected', 'SKU tidak ditemukan atau nonaktif', p_scanned_at
    );
    RETURN jsonb_build_object('ok', false, 'reason', 'SKU tidak ditemukan atau nonaktif');
  END IF;

  -- 3. Row-level lock on inventory_balances
  -- Ensure balance row exists, then lock it
  INSERT INTO inventory_balances (variant_id, available_qty)
  VALUES (v_variant.id, 0)
  ON CONFLICT (variant_id) DO NOTHING;
  
  SELECT available_qty INTO v_balance
  FROM inventory_balances
  WHERE variant_id = v_variant.id
  FOR UPDATE;

  IF NOT FOUND OR v_balance.available_qty < 1 THEN
    INSERT INTO outbound_scan_events (
      event_id, session_id, variant_id, scanned_sku, user_id, device_info, status, rejection_reason, scanned_at
    )
    VALUES (
      p_event_id, p_session_id, v_variant.id, v_variant.sku, p_user_id, p_device_info, 'rejected', 'Stok habis (0 pcs)', p_scanned_at
    );
    RETURN jsonb_build_object('ok', false, 'reason', 'Stok habis (0 pcs)', 'available_qty', COALESCE(v_balance.available_qty, 0));
  END IF;

  -- 4. Deduct stock & record ledger atomically
  v_new_qty := v_balance.available_qty - 1;

  UPDATE inventory_balances
  SET available_qty = v_new_qty, updated_at = now()
  WHERE variant_id = v_variant.id;

  INSERT INTO outbound_scan_events (
    event_id, session_id, variant_id, scanned_sku, user_id, device_info, status, scanned_at
  )
  VALUES (
    p_event_id, p_session_id, v_variant.id, v_variant.sku, p_user_id, p_device_info, 'synced', p_scanned_at
  );

  v_mov_code := 'MOV-' || to_char(now(), 'YYYYMMDD') || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6);

  INSERT INTO stock_movements (
    organization_id, movement_code, variant_id, type, quantity_delta,
    stock_before, stock_after, reference_type, reference_id, session_id, user_id
  )
  VALUES (
    v_session.organization_id, v_mov_code, v_variant.id, 'OUT', -1,
    v_balance.available_qty, v_new_qty, 'outbound_scan', p_event_id, p_session_id, p_user_id
  );

  UPDATE outbound_sessions
  SET total_scanned = total_scanned + 1
  WHERE id = p_session_id;

  RETURN jsonb_build_object(
    'ok', true,
    'sku', v_variant.sku,
    'stock_before', v_balance.available_qty,
    'stock_after', v_new_qty
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.process_outbound_undo(
  p_session_id UUID,
  p_sku TEXT,
  p_user_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_session RECORD;
  v_variant RECORD;
  v_net_qty INT;
  v_stock_before INT;
  v_stock_after INT;
  v_mov_code TEXT;
BEGIN
  -- 1. Lock active session
  SELECT id, session_code, status, user_id, organization_id INTO v_session
  FROM outbound_sessions
  WHERE id = p_session_id
  FOR UPDATE;

  IF NOT FOUND OR v_session.status <> 'active' THEN
    RAISE EXCEPTION 'Sesi outbound tidak ditemukan atau sudah ditutup';
  END IF;

  IF v_session.user_id <> p_user_id THEN
    RAISE EXCEPTION 'Sesi outbound bukan milik Anda';
  END IF;

  -- 2. Lookup SKU
  SELECT id, sku INTO v_variant
  FROM product_variants
  WHERE sku = upper(trim(p_sku));

  IF NOT FOUND THEN
    RAISE EXCEPTION 'SKU tidak ditemukan';
  END IF;

  -- 3. Verify there is at least 1 net outbound unit for this SKU in this session
  SELECT COALESCE(SUM(quantity_delta), 0) INTO v_net_qty
  FROM stock_movements
  WHERE session_id = p_session_id
    AND variant_id = v_variant.id;

  IF v_net_qty >= 0 THEN
    RAISE EXCEPTION 'Tidak ada scan aktif untuk SKU % pada sesi ini', v_variant.sku;
  END IF;

  -- 4. Lock inventory_balances & restore +1
  INSERT INTO inventory_balances (variant_id, available_qty)
  VALUES (v_variant.id, 0)
  ON CONFLICT (variant_id) DO NOTHING;

  SELECT available_qty INTO v_stock_before
  FROM inventory_balances
  WHERE variant_id = v_variant.id
  FOR UPDATE;

  v_stock_after := v_stock_before + 1;

  UPDATE inventory_balances
  SET available_qty = v_stock_after, updated_at = now()
  WHERE variant_id = v_variant.id;

  -- 5. Append compensating movement to immutable ledger
  v_mov_code := 'MOV-' || to_char(now(), 'YYYYMMDD') || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6);

  INSERT INTO stock_movements (
    organization_id, movement_code, variant_id, type, quantity_delta,
    stock_before, stock_after, reference_type, reference_id, session_id, user_id, notes
  )
  VALUES (
    v_session.organization_id, v_mov_code, v_variant.id, 'ADJUSTMENT', 1,
    v_stock_before, v_stock_after, 'outbound_undo', p_session_id, p_session_id, p_user_id,
    'Undo scan pada sesi ' || v_session.session_code
  );

  -- 6. Decrement session total_scanned
  UPDATE outbound_sessions
  SET total_scanned = GREATEST(0, total_scanned - 1)
  WHERE id = p_session_id;

  RETURN jsonb_build_object(
    'ok', true,
    'sku', v_variant.sku,
    'stock_before', v_stock_before,
    'stock_after', v_stock_after
  );
END;
$$;

-- 6. Production receiving RPC hardening
CREATE OR REPLACE FUNCTION public.receive_production_to_warehouse(
  p_org_id uuid,
  p_po_id uuid,
  p_receiving_date date,
  p_pic_receiver text,
  p_inspection_notes text,
  p_leftover_fabric_qty numeric,
  p_items jsonb,
  p_user_id uuid,
  p_idempotency_key text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_existing record;
  v_po record;
  v_rec_no text;
  v_rec_id uuid;
  v_item jsonb;
  v_po_item record;
  v_alloc record;
  v_alloc_id uuid;
  v_vendor_id uuid;
  v_rec_vendor_id uuid;
  v_good integer;
  v_defect integer;
  v_short integer;
  v_recv integer;
  v_sent integer;
  v_remaining integer;
  v_unit_cost numeric;
  v_before integer;
  v_after integer;
  v_batch_id uuid;
  v_batch_code text;
  v_total_good integer := 0;
  v_total_defect integer := 0;
  v_total_short integer := 0;
  v_total_sent integer := 0;
  v_new_status text;
BEGIN
  IF p_idempotency_key IS NOT NULL THEN
    SELECT id, receiving_no INTO v_existing
    FROM public.production_receivings
    WHERE idempotency_key = p_idempotency_key
      AND organization_id = p_org_id;
    IF FOUND THEN
      RETURN jsonb_build_object('duplicate', true, 'receiving_id', v_existing.id, 'receiving_no', v_existing.receiving_no);
    END IF;
  END IF;

  SELECT * INTO v_po
  FROM public.production_orders
  WHERE id = p_po_id AND organization_id = p_org_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Production Order tidak ditemukan'; END IF;
  IF v_po.status = 'CANCELLED' THEN RAISE EXCEPTION 'Production Order sudah dibatalkan'; END IF;

  v_rec_no := public.next_document_number(p_org_id, 'PRODUCTION_RECEIVING', 'PRV');
  v_rec_vendor_id := v_po.vendor_id;

  INSERT INTO public.production_receivings (
    organization_id, receiving_no, idempotency_key, production_order_id,
    vendor_id, receiving_date, pic_receiver, inspection_notes,
    leftover_fabric_returned_qty, created_by
  ) VALUES (
    p_org_id, v_rec_no, p_idempotency_key, p_po_id,
    v_rec_vendor_id, COALESCE(p_receiving_date, CURRENT_DATE), p_pic_receiver, p_inspection_notes,
    COALESCE(p_leftover_fabric_qty, 0), p_user_id
  )
  RETURNING id INTO v_rec_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    SELECT * INTO v_po_item
    FROM public.production_order_items
    WHERE id = (v_item->>'production_order_item_id')::uuid
      AND production_order_id = p_po_id
    FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Item Production Order tidak ditemukan'; END IF;

    v_alloc_id := NULLIF(v_item->>'sewing_allocation_id', '')::uuid;
    v_vendor_id := NULLIF(v_item->>'vendor_id', '')::uuid;
    v_good := COALESCE((v_item->>'good_qty')::integer, 0);
    v_defect := COALESCE((v_item->>'defect_qty')::integer, 0);
    v_short := COALESCE((v_item->>'shortage_qty')::integer, 0);
    v_recv := COALESCE((v_item->>'received_qty')::integer, v_good + v_defect);
    v_sent := COALESCE((v_item->>'sent_by_vendor_qty')::integer, v_good + v_defect + v_short);
    v_unit_cost := COALESCE((v_item->>'unit_cost_applied')::numeric, 0);

    IF v_good < 0 OR v_defect < 0 OR v_short < 0 OR v_recv < 0 OR v_sent < 0 THEN
      RAISE EXCEPTION 'Kuantitas penerimaan tidak boleh negatif';
    END IF;

    IF (v_good + v_defect + v_short) <= 0 THEN
      CONTINUE;
    END IF;

    IF v_good + v_defect > v_recv THEN
      RAISE EXCEPTION 'Jumlah Good + Defect melebihi jumlah diterima untuk SKU %', v_po_item.sku;
    END IF;

    IF v_alloc_id IS NOT NULL THEN
      SELECT * INTO v_alloc
      FROM public.production_sewing_allocations
      WHERE id = v_alloc_id
        AND production_order_id = p_po_id
        AND production_order_item_id = v_po_item.id
      FOR UPDATE;
      IF NOT FOUND THEN RAISE EXCEPTION 'Alokasi vendor jahit tidak ditemukan untuk SKU %', v_po_item.sku; END IF;

      v_vendor_id := v_alloc.vendor_id;
      v_remaining := GREATEST(0, v_alloc.allocated_qty - (v_alloc.good_received_qty + v_alloc.defect_qty + v_alloc.shortage_qty));
      IF (v_good + v_defect + v_short) > v_remaining THEN
        RAISE EXCEPTION 'Penerimaan SKU % (% pcs) melebihi sisa alokasi vendor (% pcs)', v_po_item.sku, (v_good + v_defect + v_short), v_remaining;
      END IF;

      UPDATE public.production_sewing_allocations
      SET good_received_qty = good_received_qty + v_good,
          defect_qty = defect_qty + v_defect,
          shortage_qty = shortage_qty + v_short,
          updated_at = now()
      WHERE id = v_alloc.id;
    ELSE
      v_remaining := GREATEST(0, GREATEST(COALESCE(v_po_item.cmt_dispatched_qty, 0), COALESCE(v_po_item.cut_completed_qty, 0), v_po_item.target_qty) - (v_po_item.good_received_qty + v_po_item.defect_qty + v_po_item.shortage_qty));
      IF (v_good + v_defect + v_short) > v_remaining THEN
        RAISE EXCEPTION 'Kuantitas penerimaan SKU % (%) melebihi sisa yang belum diterima (%)', v_po_item.sku, (v_good + v_defect + v_short), v_remaining;
      END IF;
    END IF;

    IF v_rec_vendor_id IS NULL AND v_vendor_id IS NOT NULL THEN
      v_rec_vendor_id := v_vendor_id;
      UPDATE public.production_receivings SET vendor_id = v_rec_vendor_id WHERE id = v_rec_id;
    END IF;

    v_batch_id := NULL;
    IF v_good > 0 THEN
      INSERT INTO public.inventory_balances (variant_id, available_qty, finishing_qty)
      VALUES (v_po_item.variant_id, 0, 0)
      ON CONFLICT (variant_id) DO NOTHING;

      SELECT available_qty INTO v_before
      FROM public.inventory_balances
      WHERE variant_id = v_po_item.variant_id
      FOR UPDATE;

      v_after := v_before + v_good;

      UPDATE public.inventory_balances
      SET available_qty = v_after, updated_at = now()
      WHERE variant_id = v_po_item.variant_id;

      INSERT INTO public.stock_movements (
        organization_id, movement_code, variant_id, type, movement_category,
        quantity_delta, stock_before, stock_after,
        reference_type, reference_id, notes, user_id
      ) VALUES (
        p_org_id,
        v_rec_no || '-' || v_po_item.sku || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 4),
        v_po_item.variant_id, 'IN', 'PRODUCTION_RECEIVING',
        v_good, v_before, v_after,
        'production_receiving', v_rec_id,
        'Penerimaan produksi ' || v_po.po_number || ' (' || v_rec_no || ')', p_user_id
      );

      v_batch_code := 'BCH-' || v_rec_no || '-' || left(v_po_item.sku, 8) || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 4);
      INSERT INTO public.inventory_batches (
        organization_id, batch_code, variant_id, source_type, source_reference_id,
        cost_basis, initial_qty, remaining_qty, unit_cost, notes, created_by
      ) VALUES (
        p_org_id, v_batch_code, v_po_item.variant_id, 'production', v_rec_id::text,
        'actual_production_cost', v_good, v_good, v_unit_cost,
        'Batch produksi ' || v_po.po_number, p_user_id
      )
      RETURNING id INTO v_batch_id;
    END IF;

    INSERT INTO public.production_receiving_items (
      receiving_id, production_order_item_id, sewing_allocation_id, vendor_id,
      variant_id, sku, sent_by_vendor_qty, received_qty, good_qty, defect_qty, shortage_qty,
      unit_cost_applied, warehouse_batch_id
    ) VALUES (
      v_rec_id, v_po_item.id, v_alloc_id, COALESCE(v_vendor_id, v_po.vendor_id),
      v_po_item.variant_id, v_po_item.sku, v_sent, v_recv, v_good, v_defect, v_short,
      v_unit_cost, v_batch_id
    );

    UPDATE public.production_order_items
    SET good_received_qty = good_received_qty + v_good,
        defect_qty = defect_qty + v_defect,
        shortage_qty = shortage_qty + v_short
    WHERE id = v_po_item.id;

    v_total_good := v_total_good + v_good;
    v_total_defect := v_total_defect + v_defect;
    v_total_short := v_total_short + v_short;
    v_total_sent := v_total_sent + v_sent;
  END LOOP;

  IF v_total_good + v_total_defect + v_total_short = 0 THEN
    RAISE EXCEPTION 'Minimal 1 SKU harus memiliki kuantitas penerimaan > 0';
  END IF;

  UPDATE public.production_orders
  SET returned_to_warehouse_qty = returned_to_warehouse_qty + v_total_sent,
      updated_at = now()
  WHERE id = p_po_id;

  PERFORM public.sync_production_order_totals(p_po_id);

  SELECT status INTO v_new_status FROM public.production_orders WHERE id = p_po_id;

  INSERT INTO public.production_order_events (
    organization_id, production_order_id, event_type, event_label, quantity, actor_id, notes
  ) VALUES (
    p_org_id, p_po_id, 'WAREHOUSE_RECEIVED',
    'Penerimaan Warehouse ' || v_rec_no || ': ' || v_total_good || ' Good, ' || v_total_defect || ' Defect',
    v_total_good + v_total_defect, p_user_id, p_inspection_notes
  );

  RETURN jsonb_build_object(
    'duplicate', false,
    'receiving_id', v_rec_id,
    'receiving_no', v_rec_no,
    'good_qty', v_total_good,
    'defect_qty', v_total_defect,
    'po_status', v_new_status
  );
END;
$function$;

-- 7. Grants for app role (service_role shim) only
GRANT EXECUTE ON FUNCTION public.process_outbound_scan(UUID, UUID, TEXT, UUID, TIMESTAMPTZ, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.process_outbound_undo(UUID, TEXT, UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.receive_production_to_warehouse(uuid, uuid, date, text, text, numeric, jsonb, uuid, text) TO service_role;

COMMIT;
