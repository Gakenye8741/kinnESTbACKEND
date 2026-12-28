// feed.service.ts
import db, { dbDirect } from "../../drizzle/db";
import { and, asc, count, desc, eq, gt, ilike, inArray, isNotNull, isNull, lt, or, sql, type SQL } from "drizzle-orm";
import {
  posts, comments, likes, albums, members,
  type TSelectMembers, type TSelectPosts, type TInsertPosts, type TSelectAlbums,
} from "../../drizzle/schema";
import { isMyUpload, isMyVideoUpload, isRealImage, isRealVideo, storeImage, storeVideo, smallImage } from "../../middleware/media";
import type {
  TPage, TCreatePost, TCreateStory, TUpdatePost, TUpdateStory,
  TCreateAlbum, TUpdateAlbum,
} from "../../validators/feed.validator";
import { createNotificationsService } from "../push/push.service";

/* =========================================================
   TYPES, ERRORS, RULES
   ========================================================= */
export class FeedError extends Error {
  constructor(message: string, public readonly httpStatus = 400) {
    super(message);
    this.name = "FeedError";
  }
}
export type Viewer = Pick<TSelectMembers, "id" | "role" | "memberType" | "lowDataMode">;
type PostType = TSelectPosts["type"];

const STORY_HOURS = 24;
const LEADERS = ["admin", "chairman", "vice_chairman", "secretary"];
const isParent = (v: Viewer) => v.memberType === "parent";
const isAdmin = (v: Viewer) => v.role === "admin";
const assertCousin = (v: Viewer) => {
  if (isParent(v)) throw new FeedError("Parents can view only", 403);
};
const assertAdmin = (v: Viewer) => {
  if (!isAdmin(v)) throw new FeedError("Admins only", 403);
};
const assertOwnerOrAdmin = (v: Viewer, ownerId: string) => {
  assertCousin(v);
  if (v.id !== ownerId && !isAdmin(v)) throw new FeedError("Not yours to change", 403);
};
const assertType = (v: Viewer, type: PostType) => {
  if ((type === "announcement" || type === "meet_the_cousin") && !LEADERS.includes(v.role))
    throw new FeedError("Only leaders can post that", 403);
};
const escape = (s: string) => `%${s.replace(/[\\%_]/g, "\\$&")}%`;

/** The one visibility rule: not deleted, not expired, and shared if you are a parent. */
const visible = (v: Viewer) =>
  and(
    isNull(posts.deletedAt),
    or(isNull(posts.expiresAt), gt(posts.expiresAt, new Date())),
    isParent(v) ? eq(posts.visibleToParents, true) : undefined
  );

const person = { id: true, fullName: true, nickname: true, avatarUrl: true } as const;
const postShape = {
  author: { columns: person },
  likesAsPost: { columns: { memberId: true } },
  commentsAsPost: { columns: { id: true, deletedAt: true } },
} as const;

type Row = TSelectPosts & {
  author: { id: string; fullName: string; nickname: string | null; avatarUrl: string | null };
  likesAsPost: { memberId: string }[];
  commentsAsPost: { id: string; deletedAt: Date | null }[];
};
const present = (v: Viewer, { likesAsPost: l, commentsAsPost: c, mediaUrl, mediaUrls, ...post }: Row) => ({
  ...post,
  mediaUrl: mediaUrl && v.lowDataMode ? smallImage(mediaUrl) : mediaUrl,
  mediaUrls: v.lowDataMode
    ? mediaUrls.map((m) => (m.type === "image" ? { ...m, url: smallImage(m.url) } : m))
    : mediaUrls,
  likeCount: l.length,
  likedByMe: l.some((x) => x.memberId === v.id),
  commentCount: c.filter((x) => !x.deletedAt).length,
});

const findPosts = async (v: Viewer, where: SQL | undefined, { limit, before }: TPage) => {
  const rows = await db.query.posts.findMany({
    where: and(visible(v), where, before ? lt(posts.createdAt, before) : undefined),
    with: postShape, orderBy: [desc(posts.createdAt)], limit,
  });
  return rows.map((r) => present(v, r));
};

const getRow = async (v: Viewer, postId: string) => {
  const row = await db.query.posts.findFirst({ where: and(eq(posts.id, postId), visible(v)) });
  if (!row) throw new FeedError("Post not found", 404);
  return row;
};

export const getViewerService = async (id: string): Promise<Viewer> => {
  const m = await db.query.members.findFirst({
    where: and(eq(members.id, id), eq(members.isActive, true), isNull(members.deletedAt)),
    columns: { id: true, role: true, memberType: true, lowDataMode: true },
  });
  if (!m) throw new FeedError("Account is not active", 403);
  return m;
};

/* =========================================================
   1. READING THE FEED
   ========================================================= */
export const listFeedService = (v: Viewer, page: TPage) => findPosts(v, isNull(posts.expiresAt), page);
export const listByTypeService = (v: Viewer, type: PostType, page: TPage) => findPosts(v, eq(posts.type, type), page);
export const listPhotosService = (v: Viewer, page: TPage) => findPosts(v, and(isNotNull(posts.mediaUrl), isNull(posts.expiresAt)), page);
export const listStatusesService = (v: Viewer, page: TPage) => listByTypeService(v, "status", page);
export const listAnnouncementsService = (v: Viewer, page: TPage) => listByTypeService(v, "announcement", page);
export const listShoutoutsService = (v: Viewer, page: TPage) => listByTypeService(v, "shoutout", page);
export const listEncouragementsService = (v: Viewer, page: TPage) => listByTypeService(v, "encouragement", page);
export const listMemoriesService = (v: Viewer, page: TPage) => listByTypeService(v, "memory", page);
export const listRecipesService = (v: Viewer, page: TPage) => listByTypeService(v, "recipe", page);
export const listProverbsService = (v: Viewer, page: TPage) => listByTypeService(v, "proverb", page);
export const listOpportunitiesService = (v: Viewer, page: TPage) => listByTypeService(v, "opportunity", page);
export const listLostFoundService = (v: Viewer, page: TPage) => listByTypeService(v, "lost_found", page);
export const listMemberPostsService = (v: Viewer, memberId: string, page: TPage) =>
  findPosts(v, and(eq(posts.authorId, memberId), isNull(posts.expiresAt)), page);
export const listMyPostsService = (v: Viewer, page: TPage) => listMemberPostsService(v, v.id, page);
export const searchPostsService = (v: Viewer, term: string, page: TPage) =>
  findPosts(v, or(ilike(posts.title, escape(term)), ilike(posts.body, escape(term))), page);
export const listTrendingService = async (v: Viewer) => {
  const recent = await findPosts(v, gt(posts.createdAt, new Date(Date.now() - 7 * 86_400_000)), { limit: 50 });
  return recent.sort((a, b) => b.likeCount + b.commentCount - (a.likeCount + a.commentCount)).slice(0, 10);
};
export const listOnThisDayService = (v: Viewer) =>
  findPosts(v, sql`to_char(${posts.createdAt} AT TIME ZONE 'Africa/Nairobi', 'MM-DD') = to_char(now() AT TIME ZONE 'Africa/Nairobi', 'MM-DD')
    AND ${posts.createdAt} < now() - interval '300 days'`, { limit: 20 });
export const getPostService = async (v: Viewer, postId: string) => {
  const row = await db.query.posts.findFirst({ where: and(eq(posts.id, postId), visible(v)), with: postShape });
  if (!row) throw new FeedError("Post not found", 404);
  return present(v, row);
};
export const countMyPostsService = async (v: Viewer) => {
  const [r] = await db.select({ total: count() }).from(posts).where(and(eq(posts.authorId, v.id), isNull(posts.deletedAt)));
  return r?.total ?? 0;
};

/* =========================================================
   2. PHOTOS
   ========================================================= */
export const uploadPhotoService = async (v: Viewer, file?: { buffer: Buffer }) => {
  assertCousin(v);
  if (!file) throw new FeedError("Attach a photo (field name: photo)");
  if (!isRealImage(file.buffer)) throw new FeedError("Attach a JPG, PNG or WEBP photo");
  try {
    return await storeImage(file.buffer, v.id);
  } catch (err) {
    console.error("[PHOTO UPLOAD FAILED]", err);
    throw new FeedError("Photo upload failed. Please try again.", 502);
  }
};

const checkPhoto = (v: Viewer, url?: string) => {
  if (url && !isMyUpload(url, v.id)) throw new FeedError("Upload the photo through the app first");
};

/** NEW: validates every item in mediaUrls belongs to this viewer. */
const checkMedia = (v: Viewer, items?: { url: string; type: "image" | "video" }[]) => {
  for (const m of items ?? []) {
    if (m.type === "image" && !isMyUpload(m.url, v.id))
      throw new FeedError("Upload the photo through the app first");
    if (m.type === "video" && !isMyVideoUpload(m.url, v.id))
      throw new FeedError("Upload the video through the app first");
  }
};

/** NEW: upload many photos + videos at once (mixed). */
export const uploadGalleryService = async (v: Viewer, files?: Express.Multer.File[]) => {
  assertCousin(v);
  if (!files?.length) throw new FeedError("Attach at least one photo or video (field name: media)");
  const results: { url: string; type: "image" | "video" }[] = [];
  for (const f of files) {
    const isVideo = f.mimetype.startsWith("video/");
    if (isVideo && !isRealVideo(f.buffer)) throw new FeedError("That video file is not valid");
    if (!isVideo && !isRealImage(f.buffer)) throw new FeedError("That image file is not valid");
    try {
      const url = isVideo ? await storeVideo(f.buffer, v.id) : await storeImage(f.buffer, v.id);
      results.push({ url, type: isVideo ? "video" : "image" });
    } catch (err) {
      console.error("[MEDIA UPLOAD FAILED]", err);
      throw new FeedError("Upload failed. Please try again.", 502);
    }
  }
  return results;
};

/* =========================================================
   3. WRITING POSTS
   ========================================================= */
/** Tells the family about a new post. Parents hear only about posts shared with them. */
const notifyNewPost = async (authorId: string, post: TSelectPosts) => {
  if (post.type === "status" || post.type === "story") return;

  const everyone = await db.query.members.findMany({
    where: and(eq(members.isActive, true), isNull(members.deletedAt)),
    columns: { id: true, fullName: true, nickname: true, memberType: true },
  });
  const author = everyone.find((m) => m.id === authorId);
  const name = author?.nickname || author?.fullName || "A cousin";
  const ids = everyone
    .filter((m) => m.id !== authorId && (post.visibleToParents || m.memberType !== "parent"))
    .map((m) => m.id);

  await createNotificationsService(ids, {
    title: post.type === "announcement" ? "📣 Family announcement" : `${name} shared something new`,
    body: post.body?.slice(0, 140) || "📷 Tap to see it",
    data: { url: "/(tabs)" },
  });
};

export const createPostService = async (v: Viewer, data: TCreatePost) => {
  assertCousin(v);
  assertType(v, data.type);
  checkPhoto(v, data.mediaUrl);
  checkMedia(v, data.mediaUrls);
  if (data.albumId) await getAlbumService(v, data.albumId);
  const [row] = await db.insert(posts).values({ ...data, authorId: v.id }).returning();
  notifyNewPost(v.id, row!).catch((err) => console.error("[FEED NOTIFY FAILED]", err));
  return row!;
};
async function changePost(v: Viewer, postId: string, values: Partial<TInsertPosts>) {
  const post = await getRow(v, postId);
  assertOwnerOrAdmin(v, post.authorId);
  const [row] = await db.update(posts).set(values).where(eq(posts.id, postId)).returning();
  return row!;
}
export const updatePostService = (v: Viewer, postId: string, data: TUpdatePost) => {
  checkMedia(v, data.mediaUrls);
  return changePost(v, postId, data);
};
export const deletePostService = async (v: Viewer, postId: string) => {
  await changePost(v, postId, { deletedAt: new Date() });
};
export const restorePostService = async (v: Viewer, postId: string) => {
  assertCousin(v);
  const [row] = await db.update(posts).set({ deletedAt: null })
    .where(and(eq(posts.id, postId), isNotNull(posts.deletedAt), isAdmin(v) ? undefined : eq(posts.authorId, v.id))).returning();
  if (!row) throw new FeedError("Nothing to restore", 404);
  return row;
};
export const listMyDeletedPostsService = (v: Viewer) => {
  assertCousin(v);
  return db.select().from(posts).where(and(eq(posts.authorId, v.id), isNotNull(posts.deletedAt))).orderBy(desc(posts.deletedAt));
};
export const listAllDeletedPostsService = (v: Viewer) => {
  assertAdmin(v);
  return db.query.posts.findMany({ where: isNotNull(posts.deletedAt), with: { author: { columns: person } }, limit: 100 });
};
export const purgeDeletedPostsService = async (v: Viewer) => {
  assertAdmin(v);
  const old = new Date(Date.now() - 30 * 86_400_000);
  const rows = await db.delete(posts).where(lt(posts.deletedAt, old)).returning({ id: posts.id });
  return rows.length;
};

/* =========================================================
   4. PARENTS' VISIBILITY  (detailed helpers)
   ========================================================= */
/**
 * Toggle one post's parent visibility.
 * Only the author or an admin may change it; the post must exist and be visible.
 */
export const setPostVisibilityService = (v: Viewer, postId: string, visibleToParents: boolean) =>
  changePost(v, postId, { visibleToParents });

/** Posts the viewer authored that are currently shared with parents. */
export const listMySharedWithParentsService = (v: Viewer, page: TPage) => {
  assertCousin(v);
  return findPosts(v, and(eq(posts.authorId, v.id), eq(posts.visibleToParents, true)), page);
};

/** Admin view: every post currently shared with parents. */
export const listAllSharedWithParentsService = (v: Viewer, page: TPage) => {
  assertAdmin(v);
  return findPosts(v, eq(posts.visibleToParents, true), page);
};

/** Admin view: every post currently hidden from parents (for auditing). */
export const listAllHiddenFromParentsService = (v: Viewer, page: TPage) => {
  assertAdmin(v);
  return findPosts(v, eq(posts.visibleToParents, false), page);
};

/** Hide all of the viewer's own posts from parents. Returns how many were changed. */
export const hideAllMyPostsFromParentsService = async (v: Viewer) => {
  assertCousin(v);
  const rows = await db.update(posts).set({ visibleToParents: false }).where(eq(posts.authorId, v.id)).returning({ id: posts.id });
  return rows.length;
};

/** Show all of the viewer's own posts to parents. Returns how many were changed. */
export const showAllMyPostsToParentsService = async (v: Viewer) => {
  assertCousin(v);
  const rows = await db.update(posts).set({ visibleToParents: true }).where(eq(posts.authorId, v.id)).returning({ id: posts.id });
  return rows.length;
};

/** Hide a post from parents. Author or admin may do this. */
export const hidePostFromParentsService = async (v: Viewer, postId: string) => {
  const row = await getRow(v, postId);
  assertOwnerOrAdmin(v, row.authorId);
  const [updated] = await db.update(posts).set({ visibleToParents: false }).where(eq(posts.id, row.id)).returning();
  return updated!;
};

/** Show a post to parents. Author or admin may do this. */
export const showPostToParentsService = async (v: Viewer, postId: string) => {
  const row = await getRow(v, postId);
  assertOwnerOrAdmin(v, row.authorId);
  const [updated] = await db.update(posts).set({ visibleToParents: true }).where(eq(posts.id, row.id)).returning();
  return updated!;
};

/** Count how many posts the viewer has shared with parents. */
export const countMyPostsSharedWithParentsService = async (v: Viewer) => {
  assertCousin(v);
  const [r] = await db.select({ total: count() }).from(posts)
    .where(and(eq(posts.authorId, v.id), eq(posts.visibleToParents, true), isNull(posts.deletedAt)));
  return r?.total ?? 0;
};

/* =========================================================
   5. STORIES (disappear after 24 hours)
   ========================================================= */
export const createStoryService = async (v: Viewer, data: TCreateStory) => {
  assertCousin(v);
  checkPhoto(v, data.mediaUrl);
  const [row] = await db.insert(posts).values({
    ...data, type: "story", authorId: v.id,
    expiresAt: new Date(Date.now() + STORY_HOURS * 3_600_000),
  }).returning();
  return row!;
};

export const listStoriesService = (v: Viewer) => findPosts(v, eq(posts.type, "story"), { limit: 50 });

export const getStoryService = async (v: Viewer, postId: string) => {
  const row = await db.query.posts.findFirst({
    where: and(eq(posts.id, postId), eq(posts.type, "story"), visible(v)),
    with: postShape,
  });
  if (!row) throw new FeedError("Story not found", 404);
  return present(v, row);
};

export const listMemberStoriesService = (v: Viewer, memberId: string) =>
  findPosts(v, and(eq(posts.type, "story"), eq(posts.authorId, memberId)), { limit: 50 });

export const listMyStoryArchiveService = (v: Viewer) => {
  assertCousin(v);
  return db.select().from(posts)
    .where(and(eq(posts.authorId, v.id), eq(posts.type, "story"), isNull(posts.deletedAt)))
    .orderBy(desc(posts.createdAt));
};

export const updateStoryService = async (v: Viewer, postId: string, data: TUpdateStory) => {
  assertCousin(v);
  const row = await db.query.posts.findFirst({
    where: and(eq(posts.id, postId), eq(posts.type, "story"), isNull(posts.deletedAt)),
  });
  if (!row) throw new FeedError("Story not found", 404);
  if (row.authorId !== v.id && !isAdmin(v)) throw new FeedError("Not yours to change", 403);
  if (data.mediaUrl) checkPhoto(v, data.mediaUrl);
  const [updated] = await db.update(posts).set(data).where(eq(posts.id, postId)).returning();
  return updated!;
};

export const deleteStoryService = async (v: Viewer, postId: string) => {
  const row = await getRow(v, postId);
  if (row.type !== "story") throw new FeedError("That is not a story");
  await deletePostService(v, postId);
};

export const restoreStoryService = async (v: Viewer, postId: string) => {
  assertCousin(v);
  const [row] = await db.update(posts).set({ deletedAt: null })
    .where(and(
      eq(posts.id, postId), eq(posts.type, "story"),
      isNotNull(posts.deletedAt),
      isAdmin(v) ? undefined : eq(posts.authorId, v.id)
    )).returning();
  if (!row) throw new FeedError("Nothing to restore", 404);
  return row;
};

export const pruneExpiredStoriesService = async (v: Viewer) => {
  assertAdmin(v);
  const old = new Date(Date.now() - 7 * 86_400_000);
  const rows = await db.delete(posts)
    .where(and(eq(posts.type, "story"), lt(posts.expiresAt, old)))
    .returning({ id: posts.id });
  return rows.length;
};

/**
 * NEW: auto-purge stories whose 24h window has passed.
 * Safe to run on a timer. Returns how many stories were deleted.
 */
export const purgeExpiredStoriesService = async () => {
  const rows = await db.delete(posts)
    .where(and(
      eq(posts.type, "story"),
      isNotNull(posts.expiresAt),
      lt(posts.expiresAt, new Date()),
    ))
    .returning({ id: posts.id });
  return rows.length;
};

/* =========================================================
   6. COMMENTS
   ========================================================= */
export const listCommentsService = async (v: Viewer, postId: string) => {
  await getRow(v, postId);
  return db.query.comments.findMany({
    where: and(eq(comments.postId, postId), isNull(comments.deletedAt)),
    with: { author: { columns: person } }, orderBy: [asc(comments.createdAt)],
  });
};
export const getCommentService = async (v: Viewer, commentId: string) => {
  const c = await db.query.comments.findFirst({
    where: and(eq(comments.id, commentId), isNull(comments.deletedAt)),
    with: { author: { columns: person } },
  });
  if (!c) throw new FeedError("Comment not found", 404);
  return c;
};
export const addCommentService = async (v: Viewer, postId: string, text: string) => {
  assertCousin(v);
  await getRow(v, postId);
  const [row] = await db.insert(comments).values({ postId, authorId: v.id, body: text }).returning();
  return row!;
};
export const updateCommentService = async (v: Viewer, commentId: string, text: string) => {
  assertCousin(v);
  const [row] = await db.update(comments).set({ body: text })
    .where(and(eq(comments.id, commentId), eq(comments.authorId, v.id), isNull(comments.deletedAt))).returning();
  if (!row) throw new FeedError("Comment not found", 404);
  return row;
};
export const deleteCommentService = async (v: Viewer, commentId: string) => {
  const c = await db.query.comments.findFirst({ where: eq(comments.id, commentId), with: { post: true } });
  if (!c || c.deletedAt) throw new FeedError("Comment not found", 404);
  // the comment's writer, the post's owner or an admin
  assertOwnerOrAdmin(v, c.post.authorId === v.id ? v.id : c.authorId);
  await db.update(comments).set({ deletedAt: new Date() }).where(eq(comments.id, commentId));
};
export const restoreCommentService = async (v: Viewer, commentId: string) => {
  assertAdmin(v);
  const [row] = await db.update(comments).set({ deletedAt: null }).where(eq(comments.id, commentId)).returning();
  if (!row) throw new FeedError("Comment not found", 404);
  return row;
};
export const listMyCommentsService = (v: Viewer) => {
  assertCousin(v);
  return db.query.comments.findMany({
    where: and(eq(comments.authorId, v.id), isNull(comments.deletedAt)), orderBy: [desc(comments.createdAt)], limit: 50,
  });
};
export const countCommentsService = async (v: Viewer, postId: string) => (await getPostService(v, postId)).commentCount;

/* =========================================================
   7. LIKES
   ========================================================= */
export const likePostService = async (v: Viewer, postId: string) => {
  assertCousin(v);
  await getRow(v, postId);
  await db.insert(likes).values({ postId, memberId: v.id }).onConflictDoNothing();
  return getPostService(v, postId);
};
export const unlikePostService = async (v: Viewer, postId: string) => {
  assertCousin(v);
  await db.delete(likes).where(and(eq(likes.postId, postId), eq(likes.memberId, v.id)));
  return getPostService(v, postId);
};
export const listPostLikesService = async (v: Viewer, postId: string) => {
  await getRow(v, postId);
  return db.query.likes.findMany({ where: eq(likes.postId, postId), with: { member: { columns: person } } });
};
export const listMyLikedPostsService = async (v: Viewer, page: TPage) => {
  const mine = await db.select({ id: likes.postId }).from(likes).where(eq(likes.memberId, v.id));
  return mine.length ? findPosts(v, inArray(posts.id, mine.map((m) => m.id)), page) : [];
};

/* =========================================================
   8. ALBUMS
   ========================================================= */
const albumVisible = (v: Viewer) => (isParent(v) ? eq(albums.visibleToParents, true) : undefined);
export const listAlbumsService = (v: Viewer) =>
  db.query.albums.findMany({ where: albumVisible(v), orderBy: [desc(albums.createdAt)] });
export const getAlbumService = async (v: Viewer, albumId: string): Promise<TSelectAlbums> => {
  const row = await db.query.albums.findFirst({ where: and(eq(albums.id, albumId), albumVisible(v)) });
  if (!row) throw new FeedError("Album not found", 404);
  return row;
};
export const listAlbumPostsService = async (v: Viewer, albumId: string, page: TPage) => {
  await getAlbumService(v, albumId);
  return findPosts(v, eq(posts.albumId, albumId), page);
};
export const createAlbumService = async (v: Viewer, data: TCreateAlbum) => {
  assertCousin(v);
  const [row] = await db.insert(albums).values(data).returning();
  return row!;
};
// Albums have no owner column, so any cousin may rename; only admins delete or change visibility.
export const updateAlbumService = async (v: Viewer, albumId: string, data: TUpdateAlbum) => {
  assertCousin(v);
  const [row] = await db.update(albums).set(data).where(eq(albums.id, albumId)).returning();
  if (!row) throw new FeedError("Album not found", 404);
  return row;
};
export const setAlbumVisibilityService = async (v: Viewer, albumId: string, visibleToParents: boolean) => {
  assertAdmin(v);
  return dbDirect.transaction(async (tx) => {
    const [row] = await tx.update(albums).set({ visibleToParents }).where(eq(albums.id, albumId)).returning();
    if (!row) throw new FeedError("Album not found", 404);
    // hiding an album hides its posts too; showing it does not publish them
    if (!visibleToParents) await tx.update(posts).set({ visibleToParents: false }).where(eq(posts.albumId, albumId));
    return row;
  });
};
export const deleteAlbumService = async (v: Viewer, albumId: string) => {
  assertAdmin(v);
  const [row] = await db.delete(albums).where(eq(albums.id, albumId)).returning();
  if (!row) throw new FeedError("Album not found", 404);
};
export const addPostToAlbumService = async (v: Viewer, albumId: string, postId: string) => {
  await getAlbumService(v, albumId);
  return changePost(v, postId, { albumId });
};
export const removePostFromAlbumService = async (v: Viewer, albumId: string, postId: string) => {
  if ((await getRow(v, postId)).albumId !== albumId) throw new FeedError("Post is not in this album", 404);
  return changePost(v, postId, { albumId: null });
};
export const countAlbumPostsService = async (v: Viewer, albumId: string) => {
  await getAlbumService(v, albumId);
  const [r] = await db.select({ total: count() }).from(posts).where(and(eq(posts.albumId, albumId), visible(v)));
  return r?.total ?? 0;
};