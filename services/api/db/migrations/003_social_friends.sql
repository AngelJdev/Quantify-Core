-- Social network, friendships, habit challenges, feed & public profile customization.
-- Keeps personal habits private by default unless explicitly opted in via habit_sharing_prefs.

CREATE TABLE social_profiles (
  profile_id uuid PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  friend_code varchar(16) NOT NULL UNIQUE,
  display_name varchar(80) NOT NULL DEFAULT 'Usuario Quantify',
  email_lookup text NOT NULL DEFAULT '',
  avatar_data_url text,
  bio varchar(240) NOT NULL DEFAULT 'Construyendo hábitos sostenibles un día a la vez.',
  occupation varchar(100) NOT NULL DEFAULT '',
  institution varchar(100) NOT NULL DEFAULT '',
  banner_preset varchar(32) NOT NULL DEFAULT 'aurora-obsidian',
  banner_custom_url text,
  showcase_badges jsonb NOT NULL DEFAULT '[]'::jsonb,
  level integer NOT NULL DEFAULT 1 CHECK (level >= 1),
  xp integer NOT NULL DEFAULT 0 CHECK (xp >= 0),
  achievements_count integer NOT NULL DEFAULT 0 CHECK (achievements_count >= 0),
  best_streak integer NOT NULL DEFAULT 0 CHECK (best_streak >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX social_profiles_name_idx ON social_profiles(lower(display_name));
CREATE INDEX social_profiles_email_idx ON social_profiles(lower(email_lookup)) WHERE email_lookup <> '';

CREATE TABLE friendships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  addressee_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  status varchar(16) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz,
  CHECK (requester_id <> addressee_id)
);

CREATE UNIQUE INDEX friendships_pair_uniq
  ON friendships(LEAST(requester_id, addressee_id), GREATEST(requester_id, addressee_id));
CREATE INDEX friendships_addressee_idx ON friendships(addressee_id, status);
CREATE INDEX friendships_requester_idx ON friendships(requester_id, status);

CREATE TABLE habit_sharing_prefs (
  habit_id uuid PRIMARY KEY REFERENCES habits(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  shared_with_friends boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE habit_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title varchar(80) NOT NULL CHECK (length(btrim(title)) BETWEEN 3 AND 80),
  description varchar(240) NOT NULL DEFAULT '',
  habit_name varchar(60) NOT NULL CHECK (length(btrim(habit_name)) BETWEEN 2 AND 60),
  target_value numeric(12,3) NOT NULL CHECK (target_value > 0),
  unit varchar(40) NOT NULL CHECK (length(btrim(unit)) > 0),
  duration_days integer NOT NULL CHECK (duration_days BETWEEN 1 AND 90),
  start_date date NOT NULL,
  end_date date NOT NULL,
  status varchar(16) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX habit_challenges_status_idx ON habit_challenges(status, end_date DESC);

CREATE TABLE challenge_participants (
  challenge_id uuid NOT NULL REFERENCES habit_challenges(id) ON DELETE CASCADE,
  profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  status varchar(16) NOT NULL DEFAULT 'invited' CHECK (status IN ('invited', 'accepted', 'declined')),
  linked_habit_id uuid REFERENCES habits(id) ON DELETE SET NULL,
  completed_days integer NOT NULL DEFAULT 0 CHECK (completed_days >= 0),
  total_progress numeric(12,3) NOT NULL DEFAULT 0 CHECK (total_progress >= 0),
  last_checkin_date date,
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (challenge_id, profile_id)
);

CREATE INDEX challenge_participants_profile_idx ON challenge_participants(profile_id, status);

CREATE TABLE challenge_daily_logs (
  challenge_id uuid NOT NULL REFERENCES habit_challenges(id) ON DELETE CASCADE,
  profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  business_date date NOT NULL,
  value numeric(12,3) NOT NULL DEFAULT 0 CHECK (value >= 0),
  completed boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (challenge_id, profile_id, business_date)
);

CREATE TABLE social_feed_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  kind varchar(24) NOT NULL CHECK (kind IN ('checkin', 'streak', 'achievement', 'challenge_created', 'challenge_won', 'challenge_progress')),
  title varchar(120) NOT NULL,
  body varchar(320) NOT NULL DEFAULT '',
  habit_name varchar(80),
  metric_label varchar(80),
  image_data_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX social_feed_posts_author_date_idx ON social_feed_posts(author_id, created_at DESC);

CREATE TABLE social_post_reactions (
  post_id uuid NOT NULL REFERENCES social_feed_posts(id) ON DELETE CASCADE,
  reactor_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  emoji varchar(16) NOT NULL CHECK (emoji IN ('fire', 'clap', 'trophy', 'muscle')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, reactor_id)
);

CREATE TABLE social_post_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES social_feed_posts(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  body varchar(280) NOT NULL CHECK (length(btrim(body)) >= 1),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX social_post_comments_post_idx ON social_post_comments(post_id, created_at ASC);

CREATE TABLE social_nudges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  challenge_id uuid REFERENCES habit_challenges(id) ON DELETE SET NULL,
  message varchar(200) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX social_nudges_recipient_idx ON social_nudges(recipient_id, created_at DESC);
