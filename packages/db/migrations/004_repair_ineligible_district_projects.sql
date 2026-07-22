-- Repair legacy district jobs that were queued before level eligibility checks.
WITH invalid AS (
  DELETE FROM construction_queue q
  USING worlds w, developer_progress progress
  WHERE q.world_id = w.id
    AND progress.player_id = w.player_id
    AND q.project_type = 'district_unlock'
    AND q.status IN ('queued', 'in_progress')
    AND progress.developer_level < CASE q.target_entity
      WHEN 'starter_town' THEN 1
      WHEN 'downtown' THEN 1
      WHEN 'harbor' THEN 8
      WHEN 'industrial' THEN 10
      WHEN 'airport' THEN 20
      WHEN 'mountains' THEN 35
      WHEN 'ai_district' THEN 40
      ELSE 999
    END
  RETURNING w.player_id, q.current_points
),
refunds AS (
  SELECT player_id, SUM(current_points)::integer AS points
  FROM invalid
  GROUP BY player_id
)
UPDATE developer_progress progress
SET build_points = progress.build_points + refunds.points,
    updated_at = NOW()
FROM refunds
WHERE progress.player_id = refunds.player_id;
