-- Store unlocked achievement badges on social_profiles so friends can view full achievement progress on profile cards.
ALTER TABLE social_profiles
  ADD COLUMN IF NOT EXISTS unlocked_badges jsonb NOT NULL DEFAULT '[]'::jsonb;
