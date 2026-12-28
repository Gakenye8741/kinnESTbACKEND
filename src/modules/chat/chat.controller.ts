// chat.controller.ts
import { RequestHandler, Response } from "express";
import {
  ChatError,
  addMembersService,
  countUnreadService,
  createConversationService,
  deleteConversationService,
  deleteMessageService,
  getConversationService,
  getMessageService,
  getPinnedMessageService,
  getViewerService,
  leaveConversationService,
  listConversationMembersService,
  listMessagesService,
  listMyChatsService,
  listMyConversationsService,
  markReadService,
  muteConversationService,
  pinConversationService,
  pinMessageService,
  removeMemberService,
  searchMessagesService,
  sendMessageService,
  setMemberRoleService,
  updateConversationService,
  updateGroupService,
  updateMessageService,
  uploadChatPhotoService,
  uploadChatVideoService,
} from "./chat.service";
import {
  addMembersValidator,
  conversationParamValidator,
  createConversationValidator,
  memberParamValidator,
  memberRoleValidator,
  messageParamValidator,
  messageSearchValidator,
  muteValidator,
  pageValidator,
  pinMessageValidator,
  sendMessageValidator,
  updateConversationValidator,
  updateGroupValidator,
  updateMessageValidator,
} from "../../validators/chat.validator";

/* =========================================================
   UTILS
   ========================================================= */
const sendError = (res: Response, err: unknown): void => {
  if (err instanceof ChatError) return void res.status(err.httpStatus).json({ error: err.message });
  console.error("[CHAT UNHANDLED]", err);
  res.status(500).json({ error: "Something went wrong. Please try again." });
};

/* =========================================================
   CONVERSATIONS
   ========================================================= */
export const listMyConversations: RequestHandler = async (req, res) => {
  try {
    const query = pageValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listMyConversationsService(viewer, query.data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const createConversation: RequestHandler = async (req, res) => {
  try {
    const body = createConversationValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.status(201).json({ message: "Conversation created.", data: await createConversationService(viewer, body.data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const getConversation: RequestHandler = async (req, res) => {
  try {
    const params = conversationParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await getConversationService(viewer, params.data.conversationId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const updateConversation: RequestHandler = async (req, res) => {
  try {
    const params = conversationParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const body = updateConversationValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Conversation updated.", data: await updateConversationService(viewer, params.data.conversationId, body.data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const deleteConversation: RequestHandler = async (req, res) => {
  try {
    const params = conversationParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    await deleteConversationService(viewer, params.data.conversationId);
    res.json({ message: "Conversation removed." });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listConversationMembers: RequestHandler = async (req, res) => {
  try {
    const params = conversationParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listConversationMembersService(viewer, params.data.conversationId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const addMembers: RequestHandler = async (req, res) => {
  try {
    const params = conversationParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const body = addMembersValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.status(201).json({ message: "Members added.", data: await addMembersService(viewer, params.data.conversationId, body.data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const removeMember: RequestHandler = async (req, res) => {
  try {
    const params = conversationParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const who = memberParamValidator.safeParse(req.params);
    if (!who.success) return void res.status(400).json({ error: who.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Member removed.", data: await removeMemberService(viewer, params.data.conversationId, who.data.memberId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const leaveConversation: RequestHandler = async (req, res) => {
  try {
    const params = conversationParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "You left the conversation.", data: await leaveConversationService(viewer, params.data.conversationId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const markConversationRead: RequestHandler = async (req, res) => {
  try {
    const params = conversationParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Marked as read.", data: await markReadService(viewer, params.data.conversationId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const countUnread: RequestHandler = async (req, res) => {
  try {
    const params = conversationParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await countUnreadService(viewer, params.data.conversationId) });
  } catch (err) {
    return sendError(res, err);
  }
};

/* =========================================================
   MESSAGES
   ========================================================= */
export const listMessages: RequestHandler = async (req, res) => {
  try {
    const params = conversationParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const query = pageValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listMessagesService(viewer, params.data.conversationId, query.data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const sendMessage: RequestHandler = async (req, res) => {
  try {
    const params = conversationParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const body = sendMessageValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.status(201).json({ message: "Message sent.", data: await sendMessageService(viewer, params.data.conversationId, body.data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const getMessage: RequestHandler = async (req, res) => {
  try {
    const params = messageParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await getMessageService(viewer, params.data.messageId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const updateMessage: RequestHandler = async (req, res) => {
  try {
    const params = messageParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const body = updateMessageValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Message updated.", data: await updateMessageService(viewer, params.data.messageId, body.data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const deleteMessage: RequestHandler = async (req, res) => {
  try {
    const params = messageParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    await deleteMessageService(viewer, params.data.messageId);
    res.json({ message: "Message removed." });
  } catch (err) {
    return sendError(res, err);
  }
};

export const searchMessages: RequestHandler = async (req, res) => {
  try {
    const params = conversationParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const query = messageSearchValidator.safeParse(req.query);
    if (!query.success) return void res.status(400).json({ error: query.error.issues });
    const { term, ...page } = query.data;
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await searchMessagesService(viewer, params.data.conversationId, term, page) });
  } catch (err) {
    return sendError(res, err);
  }
};

/* =========================================================
   PHOTOS
   ========================================================= */
export const uploadChatPhoto: RequestHandler = async (req, res) => {
  try {
    if (!req.file) return void res.status(400).json({ error: "Attach a photo (field name: photo)" });
    const viewer = await getViewerService(req.member!.id);
    const url = await uploadChatPhotoService(viewer, req.file);
    res.status(201).json({ message: "Photo uploaded.", url });
  } catch (err) {
    return sendError(res, err);
  }
};

export const uploadChatVideo: RequestHandler = async (req, res) => {
  try {
    if (!req.file) return void res.status(400).json({ error: "Attach a video (field name: video)" });
    const viewer = await getViewerService(req.member!.id);
    const url = await uploadChatVideoService(viewer, req.file);
    res.status(201).json({ message: "Video uploaded.", url });
  } catch (err) {
    return sendError(res, err);
  }
};

/* =========================================================
   WHATSAPP-STYLE CHAT LIST
   ========================================================= */
export const listMyChats: RequestHandler = async (req, res) => {
  try {
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await listMyChatsService(viewer) });
  } catch (err) {
    return sendError(res, err);
  }
};

/* =========================================================
   GROUP MANAGEMENT
   ========================================================= */
export const updateGroup: RequestHandler = async (req, res) => {
  try {
    const params = conversationParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const body = updateGroupValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ message: "Group updated.", data: await updateGroupService(viewer, params.data.conversationId, body.data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const setMemberRole: RequestHandler = async (req, res) => {
  try {
    const params = conversationParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const who = memberParamValidator.safeParse(req.params);
    if (!who.success) return void res.status(400).json({ error: who.error.issues });
    const body = memberRoleValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({
      message: body.data.role === "admin" ? "Promoted to group admin." : "Demoted to member.",
      data: await setMemberRoleService(viewer, params.data.conversationId, who.data.memberId, body.data.role),
    });
  } catch (err) {
    return sendError(res, err);
  }
};

export const muteConversation: RequestHandler = async (req, res) => {
  try {
    const params = conversationParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const body = muteValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({
      message: body.data.mutedUntil ? "Conversation muted." : "Conversation unmuted.",
      data: await muteConversationService(viewer, params.data.conversationId, body.data.mutedUntil),
    });
  } catch (err) {
    return sendError(res, err);
  }
};

export const pinConversation: RequestHandler = async (req, res) => {
  try {
    const params = conversationParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const body = pinMessageValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({
      message: body.data.pinned ? "Chat pinned." : "Chat unpinned.",
      data: await pinConversationService(viewer, params.data.conversationId, body.data.pinned),
    });
  } catch (err) {
    return sendError(res, err);
  }
};

export const getPinnedMessage: RequestHandler = async (req, res) => {
  try {
    const params = conversationParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({ data: await getPinnedMessageService(viewer, params.data.conversationId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const pinMessage: RequestHandler = async (req, res) => {
  try {
    const params = messageParamValidator.safeParse(req.params);
    if (!params.success) return void res.status(400).json({ error: params.error.issues });
    const body = pinMessageValidator.safeParse(req.body ?? {});
    if (!body.success) return void res.status(400).json({ error: body.error.issues });
    const viewer = await getViewerService(req.member!.id);
    res.json({
      message: body.data.pinned ? "Message pinned." : "Message unpinned.",
      data: await pinMessageService(viewer, params.data.messageId, body.data.pinned),
    });
  } catch (err) {
    return sendError(res, err);
  }
};