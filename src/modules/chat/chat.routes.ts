// chat.routes.ts  (mount at /api/chat)
import { Router, RequestHandler } from "express";
import rateLimit from "express-rate-limit";
import multer from "multer";
import {
  addMembers,
  countUnread,
  createConversation,
  deleteConversation,
  deleteMessage,
  getConversation,
  getMessage,
  getPinnedMessage,
  leaveConversation,
  listConversationMembers,
  listMessages,
  listMyChats,
  listMyConversations,
  markConversationRead,
  muteConversation,
  pinConversation,
  pinMessage,
  removeMember,
  searchMessages,
  sendMessage,
  setMemberRole,
  updateConversation,
  updateGroup,
  updateMessage,
  uploadChatPhoto,
  uploadChatVideo,
} from "./chat.controller";
import { photoUpload, MAX_VIDEO_BYTES } from "../../middleware/media";
import { requireAuth, requireRole } from "../../middleware/auth.middleware";

const chatRouter = Router();
chatRouter.use(requireAuth);
const adminOnly = requireRole("admin");
const uploadLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 30 });

/** Turns upload errors (too big, wrong type) into a clear 400. */
const onePhoto: RequestHandler = (req, res, next) =>
  photoUpload(req, res, (err: unknown) => {
    if (err) return void res.status(400).json({ error: err instanceof Error ? err.message : "Upload failed" });
    next();
  });

const videoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_VIDEO_BYTES, files: 1, fields: 0 },
}).single("video");

const oneVideo: RequestHandler = (req, res, next) =>
  videoUpload(req, res, (err: unknown) => {
    if (err) return void res.status(400).json({ error: err instanceof Error ? err.message : "Upload failed" });
    next();
  });

/* =========================================================
   WHATSAPP-STYLE CHAT LIST  (must come before /:conversationId)
   ========================================================= */
chatRouter.get("/chats", listMyChats);

/* =========================================================
   CONVERSATIONS
   ========================================================= */
chatRouter.get("/", listMyConversations);
chatRouter.post("/", createConversation);
chatRouter.get("/:conversationId", getConversation);
chatRouter.patch("/:conversationId", updateConversation);
chatRouter.delete("/:conversationId", adminOnly, deleteConversation);
chatRouter.get("/:conversationId/members", listConversationMembers);
chatRouter.post("/:conversationId/members", addMembers);
chatRouter.delete("/:conversationId/members/:memberId", removeMember);
chatRouter.post("/:conversationId/leave", leaveConversation);
chatRouter.post("/:conversationId/read", markConversationRead);
chatRouter.get("/:conversationId/unread", countUnread);

/* =========================================================
   MESSAGES
   ========================================================= */
chatRouter.get("/messages/:messageId", getMessage);
chatRouter.patch("/messages/:messageId", updateMessage);
chatRouter.delete("/messages/:messageId", deleteMessage);
chatRouter.patch("/messages/:messageId/pin", pinMessage);
chatRouter.get("/:conversationId/messages", listMessages);
chatRouter.post("/:conversationId/messages", sendMessage);
chatRouter.get("/:conversationId/messages/search", searchMessages);

/* =========================================================
   PHOTOS
   ========================================================= */
chatRouter.post("/photos", uploadLimit, onePhoto, uploadChatPhoto);
chatRouter.post("/videos", uploadLimit, oneVideo, uploadChatVideo);

/* =========================================================
   GROUP MANAGEMENT
   ========================================================= */
chatRouter.patch("/:conversationId/group", updateGroup);
chatRouter.patch("/:conversationId/members/:memberId/role", setMemberRole);
chatRouter.patch("/:conversationId/mute", muteConversation);
chatRouter.patch("/:conversationId/pin", pinConversation);
chatRouter.get("/:conversationId/pinned", getPinnedMessage);

export default chatRouter;