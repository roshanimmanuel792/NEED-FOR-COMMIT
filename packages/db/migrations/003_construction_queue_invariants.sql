-- Keep the most-progressed active copy and refund points spent into duplicates.
WITH ranked AS (
  SELECT id,
         ROW_NUMBER() OVER (
           PARTITION BY world_id, project_type, target_entity
           ORDER BY current_points DESC, id ASC
         ) AS duplicate_rank
  FROM construction_queue
  WHERE status IN ('queued', 'in_progress')
),
removed AS (
  DELETE FROM construction_queue q
  USING ranked r
  WHERE q.id = r.id AND r.duplicate_rank > 1
  RETURNING q.world_id, q.current_points
),
refunds AS (
  SELECT w.player_id, SUM(removed.current_points)::integer AS points
  FROM removed
  JOIN worlds w ON w.id = removed.world_id
  GROUP BY w.player_id
)
UPDATE developer_progress progress
SET build_points = progress.build_points + refunds.points,
    updated_at = NOW()
FROM refunds
WHERE progress.player_id = refunds.player_id;

CREATE UNIQUE INDEX IF NOT EXISTS construction_queue_one_active_target
  ON construction_queue (world_id, project_type, target_entity)
  WHERE status IN ('queued', 'in_progress');
