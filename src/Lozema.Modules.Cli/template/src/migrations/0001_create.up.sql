CREATE TABLE notes (
    note_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    -- With this column PostgreSQL shows each company its own rows only.
    company_id integer NOT NULL DEFAULT lozema_company(),
    text varchar(200) NOT NULL
);
