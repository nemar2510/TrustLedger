-- ============================================
-- TRUSTLEDGER
-- APPEND-ONLY AUDIT LOG PROTECTION
-- ============================================


-- 1. Create a function to prevent modification
--    and deletion of audit records.

CREATE OR REPLACE FUNCTION prevent_audit_log_modification()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION
        'AuditLog is append-only. UPDATE, DELETE and TRUNCATE are prohibited.'
        USING ERRCODE = '55000';

    RETURN NULL;
END;
$$;


-- 2. Prevent UPDATE operations.

CREATE TRIGGER audit_log_prevent_update
BEFORE UPDATE ON "AuditLog"
FOR EACH ROW
EXECUTE FUNCTION prevent_audit_log_modification();


-- 3. Prevent DELETE operations.

CREATE TRIGGER audit_log_prevent_delete
BEFORE DELETE ON "AuditLog"
FOR EACH ROW
EXECUTE FUNCTION prevent_audit_log_modification();


-- 4. Prevent TRUNCATE operations.

CREATE TRIGGER audit_log_prevent_truncate
BEFORE TRUNCATE ON "AuditLog"
FOR EACH STATEMENT
EXECUTE FUNCTION prevent_audit_log_modification();