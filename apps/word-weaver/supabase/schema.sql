-- Fresh installation: apply the versioned migration, not the archived JSON bootstrap.
-- With psql: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/schema.sql
\ir migrations/202612270001_writing_platform.sql
\ir migrations/202612270002_documents.sql
\ir migrations/202612270003_enrollment_and_prompts.sql
\ir migrations/202612270004_storage_guard.sql
\ir migrations/202612270005_auth_metadata_sync.sql
\ir migrations/202612270006_trusted_teacher_roles.sql
\ir migrations/20261228121859_portal_identity_bridge.sql
\ir migrations/20261228124321_portal_classroom_enrollment.sql
\ir migrations/20261229004225_writing_desk_image_previews.sql
