// src/validators/feed.validator.ts
import { z } from "zod";
import { postTypeEnum } from "../drizzle/schema";

/* =========================================================
   SHARED
   ========================================================= */
const uuid = z.uuid("Invalid ID");
const body = z.string().trim().min(1, "Write something").max(5000, "Text is too long");
const title = z.string().trim().min(1).max(255, "Title is too long");
const mediaUrl = z.url({ protocol: /^https$/, error: "Invalid photo link" }).max(1000);
const notEmpty = (v: object) => Object.values(v).some((x) => x !== undefined);
const nothing = { message: "Nothing to update" };
const postType = z.enum(postTypeEnum.enumValues).exclude(["story"]);

/* Named palette OR any 3/6-digit hex. */
const hexColor = z
  .string()
  .trim()
  .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, "Color must be a hex code like #FF5733");
const namedColor = z.enum([
  "sunset", "ocean", "forest", "lavender", "peach", "mint", "rose", "midnight",
]);
export const colorValidator = z.union([namedColor, hexColor]);

/* =========================================================
   PARAMS & QUERIES
   ========================================================= */
export const postParamValidator = z.object({ postId: uuid });
export const commentParamValidator = z.object({ commentId: uuid });
export const albumParamValidator = z.object({ albumId: uuid });
export const albumPostParamValidator = z.object({ albumId: uuid, postId: uuid });
export const memberParamValidator = z.object({ memberId: uuid });
export const typeParamValidator = z.object({ type: postType });
export const pageValidator = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  before: z.coerce.date().optional(),
});
export const searchValidator = pageValidator.extend({
  term: z.string().trim().min(2, "Search for at least 2 letters").max(80),
});


const locationSchema = z.object({
  name: z.string().min(1).max(255),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  placeId: z.string().max(255).optional(),
}).nullable().optional();

const mediaItem = z.object({
  url: mediaUrl,
  type: z.enum(["image", "video"]),
});
const mediaUrls = z.array(mediaItem).max(10, "Up to 10 photos/videos").optional();

// add to TCreatePost / TCreateStory / TUpdatePost / TUpdateStory:

/* =========================================================
   POSTS & STORIES
   ========================================================= */
export const createPostValidator = z
  .strictObject({
    type: postType,
    title: title.optional(),
    body: body.optional(),
    location: locationSchema,
    mediaUrl: mediaUrl.optional(),
    mediaUrls,
    albumId: uuid.optional(),
    visibleToParents: z.boolean().default(false),
    color: colorValidator.optional(),
  })
  .refine((v) => v.body || v.mediaUrl || (v.mediaUrls?.length ?? 0) > 0, {
    message: "Add text, a photo or a video",
    path: ["body"],
  })
  .refine((v) => v.type !== "photo" || v.mediaUrl || (v.mediaUrls?.length ?? 0) > 0, {
    message: "A photo post needs a photo",
    path: ["mediaUrl"],
  });

export const createStoryValidator = z
  .strictObject({
    body: body.max(500).optional(),
    location: locationSchema,
    mediaUrl: mediaUrl.optional(),
    visibleToParents: z.boolean().default(false),
    color: colorValidator.optional(),
  })
  .refine((v) => v.body || v.mediaUrl, { message: "Add text or a photo" });

export const updatePostValidator = z
  .strictObject({
    title: title.nullable().optional(),
    body: body.optional(),
    location: locationSchema,
    mediaUrl: mediaUrl.nullable().optional(),
    mediaUrls,
    color: colorValidator.nullable().optional(),
  })
  .refine(notEmpty, nothing);

export const updateStoryValidator = z
  .strictObject({
    body: body.max(500).optional(),
    location: locationSchema,
    mediaUrl: mediaUrl.nullable().optional(),
    color: colorValidator.nullable().optional(),
    visibleToParents: z.boolean().optional(),
  })
  .refine(notEmpty, nothing);

export const visibilityValidator = z.strictObject({ visibleToParents: z.boolean() });

/* =========================================================
   COMMENTS & ALBUMS
   ========================================================= */
export const commentValidator = z.strictObject({ body: body.max(1000, "Comment is too long") });
export const updateCommentValidator = z.strictObject({ body: body.max(1000, "Comment is too long") });

export const createAlbumValidator = z.strictObject({
  title,
  description: z.string().trim().max(1000).optional(),
  visibleToParents: z.boolean().default(false),
});
export const updateAlbumValidator = z
  .strictObject({
    title: title.optional(),
    description: z.string().trim().max(1000).nullable().optional(),
    visibleToParents: z.boolean().optional(),
  })
  .refine(notEmpty, nothing);

/* =========================================================
   TYPES
   ========================================================= */
export type TPage = z.infer<typeof pageValidator>;
export type TCreatePost = z.infer<typeof createPostValidator>;
export type TCreateStory = z.infer<typeof createStoryValidator>;
export type TUpdatePost = z.infer<typeof updatePostValidator>;
export type TUpdateStory = z.infer<typeof updateStoryValidator>;
export type TCreateAlbum = z.infer<typeof createAlbumValidator>;
export type TUpdateAlbum = z.infer<typeof updateAlbumValidator>;