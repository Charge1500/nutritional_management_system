-- Una solicitud con una revalorizacion enlazada ya fue atendida.
UPDATE solicitud s
SET estado = 'atendida'
WHERE s.estado = 'pendiente'
  AND EXISTS (
      SELECT 1
      FROM origina o
      WHERE o.id_solicitud = s.id_solicitud
  );
