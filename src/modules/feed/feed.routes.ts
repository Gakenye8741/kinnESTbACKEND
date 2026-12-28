// feed.routes.ts  (mount at /api/feed)
import { Router, RequestHandler } from "express";
import rateLimit from "express-rate-limit";
import {
  listFeed,
  listByType,
  listPhotos,
  listStatuses,
  listAnnouncements,
  listShoutouts,
  listEncouragements,
  listMemories,
  listRecipes,
  listProverbs,
  listOpportunities,
  listLostFound,
  listMemberPosts,
  listMyPosts,
  countMyPosts,
  searchPosts,
  listTrending,
  listOnThisDay,
  uploadPhoto,
  uploadGallery,
  createStory,
  listStories,
  getStory,
  updateStory,
  restoreStory,
  listMyStoryArchive,
  listMemberStories,
  pruneExpiredStories,
  deleteStory,
  listMyComments,
  getComment,
  updateComment,
  deleteComment,
  restoreComment,
  listComments,
  addComment,
  countComments,
  listMyLikedPosts,
  likePost,
  unlikePost,
  listPostLikes,
  listMySharedWithParents,
  listAllSharedWithParents,
  hideAllMyPostsFromParents,
  showAllMyPostsToParents,
  countMyPostsSharedWithParents,
  listAllHiddenFromParents,
  setPostVisibility,
  hidePostFromParents,
  showPostToParents,
  listAlbums,
  createAlbum,
  getAlbum,
  updateAlbum,
  deleteAlbum,
  setAlbumVisibility,
  listAlbumPosts,
  countAlbumPosts,
  addPostToAlbum,
  removePostFromAlbum,
  listMyDeletedPosts,
  listAllDeletedPosts,
  purgeDeletedPosts,
  createPost,
  getPost,
  updatePost,
  deletePost,
  restorePost,
} from "./feed.controller";
import { photoUpload, galleryUpload } from "../../middleware/media";
import { requireAuth, requireRole } from "../../middleware/auth.middleware";

const feedRouter = Router();
feedRouter.use(requireAuth);
const adminOnly = requireRole("admin");
const uploadLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 30 });

/** Turns upload errors (too big, wrong type) into a clear 400. */
const onePhoto: RequestHandler = (req, res, next) =>
  photoUpload(req, res, (err: unknown) => {
    if (err) return void res.status(400).json({ error: err instanceof Error ? err.message : "Upload failed" });
    next();
  });

/** Same as onePhoto but for many mixed photos + videos (up to 10). */
const oneGallery: RequestHandler = (req, res, next) =>
  galleryUpload(req, res, (err: unknown) => {
    if (err) return void res.status(400).json({ error: err instanceof Error ? err.message : "Upload failed" });
    next();
  });

/* =========================================================
   READING
   ========================================================= */
feedRouter.get("/", listFeed);
feedRouter.get("/type/:type", listByType);
feedRouter.get("/photos", listPhotos);
feedRouter.get("/statuses", listStatuses);
feedRouter.get("/announcements", listAnnouncements);
feedRouter.get("/shoutouts", listShoutouts);
feedRouter.get("/encouragements", listEncouragements);
feedRouter.get("/memories", listMemories);
feedRouter.get("/recipes", listRecipes);
feedRouter.get("/proverbs", listProverbs);
feedRouter.get("/opportunities", listOpportunities);
feedRouter.get("/lost-found", listLostFound);
feedRouter.get("/members/:memberId", listMemberPosts);
feedRouter.get("/mine", listMyPosts);
feedRouter.get("/mine/count", countMyPosts);
feedRouter.get("/search", searchPosts);
feedRouter.get("/trending", listTrending);
feedRouter.get("/on-this-day", listOnThisDay);

/* =========================================================
   PHOTOS
   ========================================================= */
feedRouter.post("/photos", uploadLimit, onePhoto, uploadPhoto);
feedRouter.post("/media", uploadLimit, oneGallery, uploadGallery);

/* =========================================================
   STORIES
   ========================================================= */
feedRouter.post("/stories", createStory);
feedRouter.get("/stories", listStories);
feedRouter.get("/stories/archive", listMyStoryArchive);
feedRouter.get("/stories/members/:memberId", listMemberStories);
feedRouter.delete("/stories/prune", adminOnly, pruneExpiredStories);
feedRouter.get("/stories/:postId", getStory);
feedRouter.patch("/stories/:postId", updateStory);
feedRouter.patch("/stories/:postId/restore", restoreStory);
feedRouter.delete("/stories/:postId", deleteStory);

/* =========================================================
   COMMENTS
   ========================================================= */
feedRouter.get("/comments/mine", listMyComments);
feedRouter.get("/comments/:commentId", getComment);
feedRouter.patch("/comments/:commentId", updateComment);
feedRouter.delete("/comments/:commentId", deleteComment);
feedRouter.patch("/comments/:commentId/restore", adminOnly, restoreComment);
feedRouter.get("/:postId/comments", listComments);
feedRouter.post("/:postId/comments", addComment);
feedRouter.get("/:postId/comments/count", countComments);

/* =========================================================
   LIKES
   ========================================================= */
feedRouter.get("/liked", listMyLikedPosts);
feedRouter.post("/:postId/like", likePost);
feedRouter.delete("/:postId/like", unlikePost);
feedRouter.get("/:postId/likes", listPostLikes);

/* =========================================================
   PARENTS
   ========================================================= */
feedRouter.get("/parents/mine", listMySharedWithParents);
feedRouter.get("/parents/all", adminOnly, listAllSharedWithParents);
feedRouter.patch("/parents/hide-mine", hideAllMyPostsFromParents);
feedRouter.patch("/parents/show-mine", showAllMyPostsToParents);
feedRouter.get("/parents/count-mine", countMyPostsSharedWithParents);
feedRouter.get("/parents/hidden", adminOnly, listAllHiddenFromParents);
feedRouter.patch("/:postId/visibility", setPostVisibility);
feedRouter.patch("/:postId/hide-from-parents", hidePostFromParents);
feedRouter.patch("/:postId/show-to-parents", showPostToParents);

/* =========================================================
   ALBUMS
   ========================================================= */
feedRouter.get("/albums", listAlbums);
feedRouter.post("/albums", createAlbum);
feedRouter.get("/albums/:albumId", getAlbum);
feedRouter.patch("/albums/:albumId", updateAlbum);
feedRouter.delete("/albums/:albumId", adminOnly, deleteAlbum);
feedRouter.patch("/albums/:albumId/visibility", adminOnly, setAlbumVisibility);
feedRouter.get("/albums/:albumId/posts", listAlbumPosts);
feedRouter.get("/albums/:albumId/count", countAlbumPosts);
feedRouter.post("/albums/:albumId/posts/:postId", addPostToAlbum);
feedRouter.delete("/albums/:albumId/posts/:postId", removePostFromAlbum);

/* =========================================================
   DELETED POSTS
   ========================================================= */
feedRouter.get("/deleted/mine", listMyDeletedPosts);
feedRouter.get("/deleted/all", adminOnly, listAllDeletedPosts);
feedRouter.delete("/deleted/purge", adminOnly, purgeDeletedPosts);

/* =========================================================
   ONE POST
   ========================================================= */
feedRouter.post("/", createPost);
feedRouter.get("/:postId", getPost);
feedRouter.patch("/:postId", updatePost);
feedRouter.delete("/:postId", deletePost);
feedRouter.patch("/:postId/restore", restorePost);

export default feedRouter;