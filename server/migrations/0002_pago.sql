-- Hasta cuándo está paga la cuenta del entrenador o gimnasio (C-03). NULL = sin vencimiento.
ALTER TABLE trainers ADD COLUMN paid_until INTEGER;
