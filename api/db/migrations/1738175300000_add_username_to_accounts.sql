-- Up Migration
ALTER TABLE accounts ADD COLUMN username TEXT;
UPDATE accounts SET username = 'user_' || id;
ALTER TABLE accounts ALTER COLUMN username SET NOT NULL;
ALTER TABLE accounts ADD CONSTRAINT accounts_username_check CHECK (username ~ '^[A-Za-z0-9_]{3,15}$');
ALTER TABLE accounts DROP CONSTRAINT accounts_email_key;
DROP INDEX idx_accounts_email;
CREATE UNIQUE INDEX accounts_username_lower_key ON accounts (lower(username));
CREATE UNIQUE INDEX accounts_email_lower_key ON accounts (lower(email));

-- Down Migration
DROP INDEX accounts_email_lower_key;
DROP INDEX accounts_username_lower_key;
ALTER TABLE accounts ADD CONSTRAINT accounts_email_key UNIQUE (email);
CREATE INDEX idx_accounts_email ON accounts(email);
ALTER TABLE accounts DROP COLUMN username;
