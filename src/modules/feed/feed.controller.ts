// feed.controller.ts
import { RequestHandler, Response } from "express";
import {
  FeedError,
  addCommentService,
  addPostToAlbumService,

  countAlbumPostsService,
  countCommentsService,
  countMyPostsService,
  countMyPostsSharedWithParentsService,
  createAlbumService,
  createPostService,
  createStoryService,
  deleteAlbumService,
  deleteCommentService,
  deletePostService,
  deleteStoryService,
  getAlbumService,
  getCommentService,
  getPostService,
  getStoryService,
  getViewerService,
  hideAllMyPostsFromParentsService,
  hidePostFromParentsService,
  likePostService,
  listAlbumPostsService,
  listAlbumsService,
  listAllDeletedPostsService,
  listAllHiddenFromParentsService,
  listAllSharedWithParentsService,
  listAnnouncementsService,
  listByTypeService,
  listCommentsService,
  listEncouragementsService,
  listFeedService,
  listLostFoundService,
  listMemberPostsService,
  listMemberStoriesService,
  listMemoriesService,
  listMyCommentsService,
  listMyDeletedPostsService,
  listMyLikedPostsService,
  listMyPostsService,
  listMySharedWithParentsService,
  listMyStoryArchiveService,
  listOnThisDayService,
  listOpportunitiesService,
  listPhotosService,
  listPostLikesService,
  listProverbsService,
  listRecipesService,
  listShoutoutsService,
  listStatusesService,
  listStoriesService,
  listTrendingService,
  pruneExpiredStoriesService,
  purgeDeletedPostsService,
  removePostFromAlbumService,
  restoreCommentService,
  restorePostService,
  restoreStoryService,
  searchPostsService,
  setAlbumVisibilityService,
  setPostVisibilityService,
  showAllMyPostsToParentsService,
  showPostToParentsService,
  unlikePostService,
  updateAlbumService,
  updateCommentService,
  updatePostService,
  updateStoryService,
  uploadGalleryService,
  uploadPhotoService,
} from "./feed.service";
import {
  albumParamValidator,
  albumPostParamValidator,
  commentParamValidator,
  commentValidator,
  createAlbumValidator,
  createPostValidator,
  createStoryValidator,
  memberParamValidator,
  pageValidator,
  postParamValidator,
  searchValidator,
  typeParamValidator,
  updateAlbumValidator,
  updateCommentValidator,
  updatePostValidator,
  updateStoryValidator,
  visibilityValidator,
} from "../../validators/feed.validator";

/* =========================================================
   UTILS
   ========================================================= */
const sendError = (res: Response, err: unknown): void => {
  if (err instanceof FeedError) return void res.status(err.httpStatus).json({ error: err.message });
  console.error("[FEED UNHANDLED]", err);
  res.status(500).json({ error: "Something went wrong. Please try again." });
};

/* =========================================================
   READING
   ========================================================= */
export const listFeed: RequestHandler = async (req, res) => {
  try {
    const query = pageValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const page = query.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listFeedService(viewer, page) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listByType: RequestHandler = async (req, res) => {
  try {
    const params = typeParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const { type } = params.data;
    const query = pageValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const page = query.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listByTypeService(viewer, type, page) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listPhotos: RequestHandler = async (req, res) => {
  try {
    const query = pageValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const page = query.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listPhotosService(viewer, page) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listStatuses: RequestHandler = async (req, res) => {
  try {
    const query = pageValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const page = query.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listStatusesService(viewer, page) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listAnnouncements: RequestHandler = async (req, res) => {
  try {
    const query = pageValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const page = query.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listAnnouncementsService(viewer, page) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listShoutouts: RequestHandler = async (req, res) => {
  try {
    const query = pageValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const page = query.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listShoutoutsService(viewer, page) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listEncouragements: RequestHandler = async (req, res) => {
  try {
    const query = pageValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const page = query.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listEncouragementsService(viewer, page) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listMemories: RequestHandler = async (req, res) => {
  try {
    const query = pageValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const page = query.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listMemoriesService(viewer, page) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listRecipes: RequestHandler = async (req, res) => {
  try {
    const query = pageValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const page = query.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listRecipesService(viewer, page) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listProverbs: RequestHandler = async (req, res) => {
  try {
    const query = pageValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const page = query.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listProverbsService(viewer, page) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listOpportunities: RequestHandler = async (req, res) => {
  try {
    const query = pageValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const page = query.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listOpportunitiesService(viewer, page) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listLostFound: RequestHandler = async (req, res) => {
  try {
    const query = pageValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const page = query.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listLostFoundService(viewer, page) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listMemberPosts: RequestHandler = async (req, res) => {
  try {
    const params = memberParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const { memberId } = params.data;
    const query = pageValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const page = query.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listMemberPostsService(viewer, memberId, page) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listMyPosts: RequestHandler = async (req, res) => {
  try {
    const query = pageValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const page = query.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listMyPostsService(viewer, page) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const countMyPosts: RequestHandler = async (req, res) => {
  try {
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await countMyPostsService(viewer) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const searchPosts: RequestHandler = async (req, res) => {
  try {
    const query = searchValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const { term, ...page } = query.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await searchPostsService(viewer, term, page) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listTrending: RequestHandler = async (req, res) => {
  try {
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listTrendingService(viewer) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listOnThisDay: RequestHandler = async (req, res) => {
  try {
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listOnThisDayService(viewer) });
  } catch (err) {
    return sendError(res, err);
  }
};

/* =========================================================
   PHOTOS
   ========================================================= */
export const uploadPhoto: RequestHandler = async (req, res) => {
  try {
    if (!req.file) return void res.status(400).json({ error: "Attach a photo (field name: photo)" });
    const viewer = await getViewerService(req.member!.id);
    const url = await uploadPhotoService(viewer, req.file);
    res.status(201).json({ message: "Photo uploaded.", url });
  } catch (err) {
    return sendError(res, err);
  }
};

/** NEW: upload many photos + videos in one request (field name: media). */
export const uploadGallery: RequestHandler = async (req, res) => {
  try {
    const files = req.files as Express.Multer.File[] | undefined;
    if (!files?.length) return void res.status(400).json({ error: "Attach at least one photo or video (field name: media)" });
    const viewer = await getViewerService(req.member!.id);
    const items = await uploadGalleryService(viewer, files);
    res.status(201).json({ message: "Media uploaded.", data: items });
  } catch (err) {
    return sendError(res, err);
  }
};

/* =========================================================
   STORIES
   ========================================================= */
export const createStory: RequestHandler = async (req, res) => {
  try {
    const body = createStoryValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.status(201).json({ message: "Story shared. It disappears in 24 hours.", data: await createStoryService(viewer, body.data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listStories: RequestHandler = async (req, res) => {
  try {
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listStoriesService(viewer) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const getStory: RequestHandler = async (req, res) => {
  try {
    const params = postParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const { postId } = params.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await getStoryService(viewer, postId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listMyStoryArchive: RequestHandler = async (req, res) => {
  try {
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listMyStoryArchiveService(viewer) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listMemberStories: RequestHandler = async (req, res) => {
  try {
    const params = memberParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const { memberId } = params.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listMemberStoriesService(viewer, memberId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const updateStory: RequestHandler = async (req, res) => {
  try {
    const params = postParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const { postId } = params.data;
    const body = updateStoryValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Story updated.", data: await updateStoryService(viewer, postId, body.data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const restoreStory: RequestHandler = async (req, res) => {
  try {
    const params = postParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const { postId } = params.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Story restored.", data: await restoreStoryService(viewer, postId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const pruneExpiredStories: RequestHandler = async (req, res) => {
  try {
    const viewer = await getViewerService(req.member!.id);
    const removed = await pruneExpiredStoriesService(viewer);
    res.json({ message: `Removed ${removed} expired stories.`, data: removed });
  } catch (err) {
    return sendError(res, err);
  }
};

export const deleteStory: RequestHandler = async (req, res) => {
  try {
    const params = postParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const { postId } = params.data;
    const viewer = await getViewerService(req.member!.id);
    await deleteStoryService(viewer, postId);
    res.json({ message: "Story removed." });
  } catch (err) {
    return sendError(res, err);
  }
};

/* =========================================================
   COMMENTS
   ========================================================= */
export const listMyComments: RequestHandler = async (req, res) => {
  try {
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listMyCommentsService(viewer) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const getComment: RequestHandler = async (req, res) => {
  try {
    const params = commentParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const { commentId } = params.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await getCommentService(viewer, commentId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const updateComment: RequestHandler = async (req, res) => {
  try {
    const params = commentParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const { commentId } = params.data;
    const body = updateCommentValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const { body: text } = body.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Comment updated.", data: await updateCommentService(viewer, commentId, text) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const deleteComment: RequestHandler = async (req, res) => {
  try {
    const params = commentParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const { commentId } = params.data;
    const viewer = await getViewerService(req.member!.id);
    await deleteCommentService(viewer, commentId);
    res.json({ message: "Comment removed." });
  } catch (err) {
    return sendError(res, err);
  }
};

export const restoreComment: RequestHandler = async (req, res) => {
  try {
    const params = commentParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const { commentId } = params.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Comment restored.", data: await restoreCommentService(viewer, commentId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listComments: RequestHandler = async (req, res) => {
  try {
    const params = postParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const { postId } = params.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listCommentsService(viewer, postId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const addComment: RequestHandler = async (req, res) => {
  try {
    const params = postParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const { postId } = params.data;
    const body = commentValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const { body: text } = body.data;
    const viewer = await getViewerService(req.member!.id);
    res.status(201).json({ message: "Comment added.", data: await addCommentService(viewer, postId, text) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const countComments: RequestHandler = async (req, res) => {
  try {
    const params = postParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const { postId } = params.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await countCommentsService(viewer, postId) });
  } catch (err) {
    return sendError(res, err);
  }
};

/* =========================================================
   LIKES
   ========================================================= */
export const listMyLikedPosts: RequestHandler = async (req, res) => {
  try {
    const query = pageValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const page = query.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listMyLikedPostsService(viewer, page) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const likePost: RequestHandler = async (req, res) => {
  try {
    const params = postParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const { postId } = params.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Liked.", data: await likePostService(viewer, postId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const unlikePost: RequestHandler = async (req, res) => {
  try {
    const params = postParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const { postId } = params.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Like removed.", data: await unlikePostService(viewer, postId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listPostLikes: RequestHandler = async (req, res) => {
  try {
    const params = postParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const { postId } = params.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listPostLikesService(viewer, postId) });
  } catch (err) {
    return sendError(res, err);
  }
};

/* =========================================================
   PARENTS
   ========================================================= */
export const listMySharedWithParents: RequestHandler = async (req, res) => {
  try {
    const query = pageValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const page = query.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listMySharedWithParentsService(viewer, page) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listAllSharedWithParents: RequestHandler = async (req, res) => {
  try {
    const query = pageValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const page = query.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listAllSharedWithParentsService(viewer, page) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const hideAllMyPostsFromParents: RequestHandler = async (req, res) => {
  try {
    const viewer = await getViewerService(req.member!.id);
    const count = await hideAllMyPostsFromParentsService(viewer);
    res.json({ message: `Hid ${count} post(s) from parents.`, data: count });
  } catch (err) {
    return sendError(res, err);
  }
};

export const setPostVisibility: RequestHandler = async (req, res) => {
  try {
    const params = postParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const { postId } = params.data;
    const body = visibilityValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const { visibleToParents } = body.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({
      message: visibleToParents ? "Now visible to parents." : "Hidden from parents.",
      data: await setPostVisibilityService(viewer, postId, visibleToParents),
    });
  } catch (err) {
    return sendError(res, err);
  }
};

/* =========================================================
   ALBUMS
   ========================================================= */
export const listAlbums: RequestHandler = async (req, res) => {
  try {
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listAlbumsService(viewer) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const createAlbum: RequestHandler = async (req, res) => {
  try {
    const body = createAlbumValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const data = body.data;
    const viewer = await getViewerService(req.member!.id);
    res.status(201).json({ message: "Album created.", data: await createAlbumService(viewer, data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const getAlbum: RequestHandler = async (req, res) => {
  try {
    const params = albumParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const { albumId } = params.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await getAlbumService(viewer, albumId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const updateAlbum: RequestHandler = async (req, res) => {
  try {
    const params = albumParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const { albumId } = params.data;
    const body = updateAlbumValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const data = body.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Album updated.", data: await updateAlbumService(viewer, albumId, data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const deleteAlbum: RequestHandler = async (req, res) => {
  try {
    const params = albumParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const { albumId } = params.data;
    const viewer = await getViewerService(req.member!.id);
    await deleteAlbumService(viewer, albumId);
    res.json({ message: "Album removed." });
  } catch (err) {
    return sendError(res, err);
  }
};

export const setAlbumVisibility: RequestHandler = async (req, res) => {
  try {
    const params = albumParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const { albumId } = params.data;
    const body = visibilityValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const { visibleToParents } = body.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({
      message: visibleToParents ? "Album now visible to parents." : "Album hidden from parents.",
      data: await setAlbumVisibilityService(viewer, albumId, visibleToParents),
    });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listAlbumPosts: RequestHandler = async (req, res) => {
  try {
    const params = albumParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const { albumId } = params.data;
    const query = pageValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const page = query.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listAlbumPostsService(viewer, albumId, page) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const countAlbumPosts: RequestHandler = async (req, res) => {
  try {
    const params = albumParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const { albumId } = params.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await countAlbumPostsService(viewer, albumId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const addPostToAlbum: RequestHandler = async (req, res) => {
  try {
    const params = albumPostParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const { albumId, postId } = params.data;
    const viewer = await getViewerService(req.member!.id);
    res.status(201).json({ message: "Post added to album.", data: await addPostToAlbumService(viewer, albumId, postId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const removePostFromAlbum: RequestHandler = async (req, res) => {
  try {
    const params = albumPostParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const { albumId, postId } = params.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Post removed from album.", data: await removePostFromAlbumService(viewer, albumId, postId) });
  } catch (err) {
    return sendError(res, err);
  }
};

/* =========================================================
   DELETED POSTS
   ========================================================= */
export const listMyDeletedPosts: RequestHandler = async (req, res) => {
  try {
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listMyDeletedPostsService(viewer) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listAllDeletedPosts: RequestHandler = async (req, res) => {
  try {
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listAllDeletedPostsService(viewer) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const purgeDeletedPosts: RequestHandler = async (req, res) => {
  try {
    const viewer = await getViewerService(req.member!.id);
    const removed = await purgeDeletedPostsService(viewer);
    res.json({ message: `Permanently removed ${removed} old deleted post(s).`, data: removed });
  } catch (err) {
    return sendError(res, err);
  }
};

/* =========================================================
   ONE POST
   ========================================================= */
export const createPost: RequestHandler = async (req, res) => {
  try {
    const body = createPostValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const data = body.data;
    const viewer = await getViewerService(req.member!.id);
    res.status(201).json({ message: "Post created.", data: await createPostService(viewer, data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const getPost: RequestHandler = async (req, res) => {
  try {
    const params = postParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const { postId } = params.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await getPostService(viewer, postId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const updatePost: RequestHandler = async (req, res) => {
  try {
    const params = postParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const { postId } = params.data;
    const body = updatePostValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const data = body.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Post updated.", data: await updatePostService(viewer, postId, data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const deletePost: RequestHandler = async (req, res) => {
  try {
    const params = postParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const { postId } = params.data;
    const viewer = await getViewerService(req.member!.id);
    await deletePostService(viewer, postId);
    res.json({ message: "Post removed. You can restore it within 30 days." });
  } catch (err) {
    return sendError(res, err);
  }
};

export const restorePost: RequestHandler = async (req, res) => {
  try {
    const params = postParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const { postId } = params.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Post restored.", data: await restorePostService(viewer, postId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const showAllMyPostsToParents: RequestHandler = async (req, res) => {
  try {
    const viewer = await getViewerService(req.member!.id);
    const count = await showAllMyPostsToParentsService(viewer);
    res.json({ message: `Showed ${count} post(s) to parents.`, data: count });
  } catch (err) {
    return sendError(res, err);
  }
};

export const countMyPostsSharedWithParents: RequestHandler = async (req, res) => {
  try {
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await countMyPostsSharedWithParentsService(viewer) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listAllHiddenFromParents: RequestHandler = async (req, res) => {
  try {
    const query = pageValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listAllHiddenFromParentsService(viewer, query.data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const hidePostFromParents: RequestHandler = async (req, res) => {
  try {
    const params = postParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Post hidden from parents.", data: await hidePostFromParentsService(viewer, params.data.postId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const showPostToParents: RequestHandler = async (req, res) => {
  try {
    const params = postParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Post shown to parents.", data: await showPostToParentsService(viewer, params.data.postId) });
  } catch (err) {
    return sendError(res, err);
  }
};