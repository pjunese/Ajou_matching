import { query, closeDb } from '../src/lib/db';
import { recruitments } from '../src/lib/repository';
import {
  indexEmbedding,
  profileText,
  postText,
} from '../src/lib/recommendation';
import type { User } from '../src/lib/types';
// Index only explicitly public profiles; names/emails never enter embedding text.
try {
  const users = await query<
    Pick<User, 'bio' | 'skills' | 'interests' | 'roles'>
  >(
    `SELECT bio,skills,interests,roles FROM users WHERE profile_public=true AND school_verified_at IS NOT NULL AND participation<>'busy'`,
  );
  const posts = await recruitments();
  for (const user of users) await indexEmbedding(profileText(user));
  for (const post of posts) await indexEmbedding(postText(post));
  console.log(
    `Indexed ${users.length} profiles and ${posts.length} recruitments.`,
  );
} finally {
  await closeDb();
}
