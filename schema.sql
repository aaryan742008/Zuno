CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone         VARCHAR(20) UNIQUE NOT NULL,
  name          VARCHAR(100),
  avatar_url    TEXT,
  status_message TEXT DEFAULT 'Hey there! I am using Zuno',
  last_seen     TIMESTAMPTZ DEFAULT NOW(),
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS chats (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type       VARCHAR(10) NOT NULL DEFAULT 'direct',
  name       VARCHAR(100),
  avatar_url TEXT,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS chat_members (
  chat_id   UUID REFERENCES chats(id) ON DELETE CASCADE,
  user_id   UUID REFERENCES users(id) ON DELETE CASCADE,
  role      VARCHAR(10) DEFAULT 'member',
  joined_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (chat_id, user_id)
);

CREATE TABLE IF NOT EXISTS messages (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chat_id    UUID REFERENCES chats(id) ON DELETE CASCADE,
  sender_id  UUID REFERENCES users(id),
  type       VARCHAR(20) DEFAULT 'text',
  content    TEXT,
  media_url  TEXT,
  reply_to   UUID REFERENCES messages(id),
  status     VARCHAR(10) DEFAULT 'sent',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reactions (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id UUID REFERENCES messages(id) ON DELETE CASCADE,
  user_id    UUID REFERENCES users(id),
  emoji      VARCHAR(10) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (message_id, user_id)
);

CREATE TABLE IF NOT EXISTS contacts (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          UUID REFERENCES users(id),
  contact_user_id  UUID REFERENCES users(id),
  name             VARCHAR(100),
  created_at       TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (user_id, contact_user_id)
);

CREATE TABLE IF NOT EXISTS calls (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  caller_id      UUID REFERENCES users(id),
  receiver_id    UUID REFERENCES users(id),
  type           VARCHAR(10) NOT NULL DEFAULT 'audio',
  status         VARCHAR(20) DEFAULT 'initiated',
  started_at     TIMESTAMPTZ DEFAULT NOW(),
  ended_at       TIMESTAMPTZ,
  duration_secs  INTEGER
);