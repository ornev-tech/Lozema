CREATE TABLE announcements (
    announcement_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    -- With this column PostgreSQL shows each company its own rows only.
    company_id integer NOT NULL DEFAULT lozema_company(),
    title varchar(120) NOT NULL CHECK (title <> ''),
    text varchar(2000) NOT NULL,
    created_date timestamptz NOT NULL DEFAULT now(),
    created_by varchar(100) NOT NULL
);
CREATE INDEX announcements_latest ON announcements (company_id, created_date DESC);
