-- El servidor deja de guardar datos de salud y notas (C-04). Las sesiones y ejercicios de antes pueden tenerlos: se borran.
-- Nunca se publicó una versión con esos datos. Cada celular vuelve a mandar todo, ya filtrado, en su próxima sincronización.
DELETE FROM sessions;
UPDATE athletes SET exercises = NULL;
ALTER TABLE sessions DROP COLUMN pain;
