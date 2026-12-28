import {
  pgTable, pgEnum, uuid, varchar, text, integer, boolean, timestamp,
  numeric, primaryKey, uniqueIndex, index, check, type AnyPgColumn,
} from "drizzle-orm/pg-core";
import { relations, sql } from "drizzle-orm";
import { jsonb } from "drizzle-orm/pg-core";

/* ========== 1. ENUMS ========== */
export const familyRoleEnum = pgEnum("family_role", ["member", "chairman", "vice_chairman", "secretary", "treasurer", "organising_secretary", "welfare_officer", "admin"]);
export const memberTypeEnum = pgEnum("member_type", ["cousin", "parent"]);
export const postTypeEnum = pgEnum("post_type", ["photo", "status", "story", "shoutout", "encouragement", "memory", "recipe", "proverb", "opportunity", "announcement", "lost_found", "thank_you", "meet_the_cousin"]);
export const conversationKindEnum = pgEnum("conversation_kind", ["group", "direct", "activity"]);
export const activityTypeEnum = pgEnum("activity_type", ["secret_santa", "vacation", "outing", "party", "meeting", "challenge", "video_hangout", "other"]);
export const activityStatusEnum = pgEnum("activity_status", ["planned", "open", "closed", "cancelled"]);
export const rsvpEnum = pgEnum("rsvp_status", ["coming", "maybe", "not_coming"]);
export const paymentCheckEnum = pgEnum("payment_check", ["pending", "confirmed", "rejected"]);
export const requestStatusEnum = pgEnum("request_status", ["open", "in_progress", "done"]);

/* shared columns */
const id = () => uuid("id").defaultRandom().primaryKey();
const createdAt = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const at = (name: string) => timestamp(name, { withTimezone: true });
const money = (name: string) => numeric(name, { precision: 12, scale: 2 });

/* ========== 2. MEMBERS & ACCESS ========== */
/** Every cousin who can sign in. */
export const members = pgTable("members", {
  id: id(),
  isPhoneVerified: boolean("is_phone_verified").default(false).notNull(),
  fullName: varchar("full_name", { length: 255 }).notNull(),
  nickname: varchar("nickname", { length: 80 }),
  phone: varchar("phone", { length: 20 }).notNull().unique(),
  passwordHash: text("password_hash"),
  avatarUrl: text("avatar_url"),
  birthDate: at("birth_date"),
  memberType: memberTypeEnum("member_type").default("cousin").notNull(),
  role: familyRoleEnum("role").default("member").notNull(),
  lowDataMode: boolean("low_data_mode").default(false).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: createdAt(),
  email: varchar("email", { length: 255 }).unique(),
  town: varchar("town", { length: 120 }),
  bio: text("bio"),
  lastLoginAt: at("last_login_at"),
  updatedAt: at("updated_at").$onUpdate(() => new Date()),
  deletedAt: at("deleted_at"),
}, (t) => [
  index("members_role_idx").on(t.role),
]);
const member = (name: string) => uuid(name).references((): AnyPgColumn => members.id, { onDelete: "cascade" });

/** Invitation codes; only hashes are stored. */
export const invites = pgTable("invites", {
  id: id(),
  memberType: memberTypeEnum("member_type").default("cousin").notNull(),
  phone: varchar("phone", { length: 20 }).notNull(),
  email: varchar("email", { length: 255 }),
  codeHash: text("code_hash").notNull(),
  invitedById: member("invited_by_id").notNull(),
  expiresAt: at("expires_at").notNull(),
  usedAt: at("used_at"),
  createdAt: createdAt(),
}, (t) => [
  index("invites_invited_by_idx").on(t.invitedById),
  index("invites_email_idx").on(t.email),
]);

/** Signed-in devices. */
export const sessions = pgTable("sessions", {
  id: id(),
  revokedAt: at("revoked_at"),
  memberId: member("member_id").notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: at("expires_at").notNull(),
  deviceName: varchar("device_name", { length: 120 }),
  createdAt: createdAt(),
}, (t) => [
  index("sessions_member_idx").on(t.memberId),
]);

/** How two cousins are related. */
export const familyLinks = pgTable("family_links", {
  memberId: member("member_id").notNull(),
  relatedId: member("related_id").notNull(),
  relation: varchar("relation", { length: 60 }).notNull(),
  note: text("note"),
}, (t) => [primaryKey({ columns: [t.memberId, t.relatedId] }),
  index("family_links_related_idx").on(t.relatedId),
]);

/** Who to call during trips. */
export const emergencyContacts = pgTable("emergency_contacts", {
  id: id(),
  memberId: member("member_id").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  phone: varchar("phone", { length: 20 }).notNull(),
  relation: varchar("relation", { length: 60 }),
  updatedAt: at("updated_at").$onUpdate(() => new Date()),
}, (t) => [
  index("emergency_contacts_member_idx").on(t.memberId),
]);

/* ========== 3. FEED & FAMILY LIFE ========== */
/** Photos grouped by event. */
export const albums = pgTable("albums", {
  id: id(),
  visibleToParents: boolean("visible_to_parents").default(false).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  createdAt: createdAt(),
  description: text("description"),
  updatedAt: at("updated_at").$onUpdate(() => new Date()),
});

/** Feed entries of every kind. */

export const posts = pgTable("posts", {
  id: id(),
  visibleToParents: boolean("visible_to_parents").default(false).notNull(),
  authorId: member("author_id").notNull(),
  albumId: uuid("album_id").references(() => albums.id, { onDelete: "set null" }),
  type: postTypeEnum("type").notNull(),
  body: text("body"),
  color: varchar("color", { length: 20 }),
  mediaUrl: text("media_url"),
  mediaUrls: jsonb("media_urls").$type<{ url: string; type: "image" | "video" }[]>().default([]).notNull(),
  location: jsonb("location").$type<{
    name: string;
    lat?: number;
    lng?: number;
    placeId?: string;
  } | null>(),
  expiresAt: at("expires_at"),
  createdAt: createdAt(),
  title: varchar("title", { length: 255 }),
  updatedAt: at("updated_at").$onUpdate(() => new Date()),
  deletedAt: at("deleted_at"),
}, (t) => [
  index("posts_type_created_idx").on(t.type, t.createdAt),
  index("posts_author_idx").on(t.authorId),
  index("posts_album_idx").on(t.albumId),
  index("posts_expires_idx").on(t.expiresAt),
]);

/** Replies to posts. */
export const comments = pgTable("comments", {
  id: id(),
  postId: uuid("post_id").references(() => posts.id, { onDelete: "cascade" }).notNull(),
  authorId: member("author_id").notNull(),
  body: text("body").notNull(),
  createdAt: createdAt(),
  updatedAt: at("updated_at").$onUpdate(() => new Date()),
  deletedAt: at("deleted_at"),
}, (t) => [
  index("comments_post_idx").on(t.postId),
  index("comments_author_idx").on(t.authorId),
]);

/** One like per cousin per post. */
export const likes = pgTable("likes", {
  postId: uuid("post_id").references(() => posts.id, { onDelete: "cascade" }).notNull(),
  memberId: member("member_id").notNull(),
  createdAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.postId, t.memberId] }),
  index("likes_member_idx").on(t.memberId),
]);

/** What a cousin can teach or wants to learn. */
export const skills = pgTable("skills", {
  id: id(),
  memberId: member("member_id").notNull(),
  name: varchar("name", { length: 120 }).notNull(),
  canTeach: boolean("can_teach").default(true).notNull(),
  description: text("description"),
}, (t) => [
  index("skills_member_idx").on(t.memberId),
]);

/** Personal goals and buddies. */
export const goals = pgTable("goals", {
  id: id(),
  memberId: member("member_id").notNull(),
  buddyId: member("buddy_id"),
  title: varchar("title", { length: 255 }).notNull(),
  isDone: boolean("is_done").default(false).notNull(),
  description: text("description"),
  targetAt: at("target_at"),
  createdAt: createdAt(),
  updatedAt: at("updated_at").$onUpdate(() => new Date()),
}, (t) => [
  index("goals_member_idx").on(t.memberId),
  index("goals_buddy_idx").on(t.buddyId),
]);

/** Messages locked until a date. */
export const timeCapsules = pgTable("time_capsules", {
  id: id(),
  authorId: member("author_id").notNull(),
  message: text("message").notNull(),
  opensAt: at("opens_at").notNull(),
  createdAt: createdAt(),
}, (t) => [
  index("time_capsules_opens_at_idx").on(t.opensAt),
  index("time_capsules_author_idx").on(t.authorId),
]);

/** Songs suggested for gatherings. */
export const playlistSongs = pgTable("playlist_songs", {
  id: id(),
  addedById: member("added_by_id").notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  link: text("link"),
  artist: varchar("artist", { length: 255 }),
  createdAt: createdAt(),
}, (t) => [
  index("playlist_songs_added_by_idx").on(t.addedById),
]);

/* ========== 4. CHAT, POLLS & REQUESTS ========== */
/** Santa, trips, parties and other events. */
export const activities = pgTable("activities", {
  id: id(),
  visibleToParents: boolean("visible_to_parents").default(false).notNull(),
  type: activityTypeEnum("type").notNull(),
  status: activityStatusEnum("status").default("planned").notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  location: text("location"),
  meetingLink: text("meeting_link"),
  startsAt: at("starts_at"),
  endsAt: at("ends_at"),
  budget: money("budget"),
  createdById: member("created_by_id").notNull(),
  createdAt: createdAt(),
  description: text("description"),
  updatedAt: at("updated_at").$onUpdate(() => new Date()),
}, (t) => [
  index("activities_type_status_idx").on(t.type, t.status),
  index("activities_starts_at_idx").on(t.startsAt),
  index("activities_created_by_idx").on(t.createdById),
]);
const activity = () => uuid("activity_id").references((): AnyPgColumn => activities.id, { onDelete: "cascade" });

/** Group, direct and activity chats. */
export const conversations = pgTable("conversations", {
  id: id(),
  kind: conversationKindEnum("kind").notNull(),
  activityId: activity(),
  title: varchar("title", { length: 255 }),
  // inside conversations table definition
description: text("description"),
avatarUrl: text("avatar_url"),
createdById: member("created_by_id"),
  createdAt: createdAt(),
}, (t) => [
  index("conversations_activity_idx").on(t.activityId),
]);

/** Who is in each chat. */
export const conversationMembers = pgTable("conversation_members", {
  conversationId: uuid("conversation_id").references(() => conversations.id, { onDelete: "cascade" }).notNull(),
  memberId: member("member_id").notNull(),
  joinedAt: createdAt(),
  // inside conversationMembers table definition
role: varchar("role", { length: 20 }).default("member").notNull(), // "admin" | "member"
mutedUntil: at("muted_until"),
pinnedAt: at("pinned_at"),
  lastReadAt: at("last_read_at"),
}, (t) => [primaryKey({ columns: [t.conversationId, t.memberId] }),
  index("conversation_members_member_idx").on(t.memberId),
]);

/** Chat messages. */
export const messages = pgTable("messages", {
  id: id(),
  conversationId: uuid("conversation_id").references(() => conversations.id, { onDelete: "cascade" }).notNull(),
  senderId: member("sender_id").notNull(),
  body: text("body"),
  mediaUrl: text("media_url"),
  // inside messages table
pinnedAt: at("pinned_at"),
  createdAt: createdAt(),
  editedAt: at("edited_at"),
  deletedAt: at("deleted_at"),
}, (t) => [index("messages_chat_idx").on(t.conversationId, t.createdAt),
  index("messages_sender_idx").on(t.senderId),
]);

/** Questions to vote on. */
export const polls = pgTable("polls", {
  id: id(),
  activityId: activity(),
  question: text("question").notNull(),
  closesAt: at("closes_at"),
  createdAt: createdAt(),
}, (t) => [
  index("polls_activity_idx").on(t.activityId),
]);

/** Choices in a poll. */
export const pollOptions = pgTable("poll_options", {
  id: id(),
  pollId: uuid("poll_id").references(() => polls.id, { onDelete: "cascade" }).notNull(),
  label: varchar("label", { length: 255 }).notNull(),
  position: integer("position").default(0).notNull(),
}, (t) => [
  index("poll_options_poll_idx").on(t.pollId),
]);

/** One vote per cousin per poll. */
export const pollVotes = pgTable("poll_votes", {
  pollId: uuid("poll_id").references(() => polls.id, { onDelete: "cascade" }).notNull(),
  optionId: uuid("option_id").references(() => pollOptions.id, { onDelete: "cascade" }).notNull(),
  memberId: member("member_id").notNull(),
  votedAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.pollId, t.memberId] }),
  index("poll_votes_option_idx").on(t.optionId),
  index("poll_votes_member_idx").on(t.memberId),
]);

/** Private requests for help. */
export const supportRequests = pgTable("support_requests", {
  id: id(),
  requesterId: member("requester_id").notNull(),
  handlerId: member("handler_id").notNull(),
  details: text("details").notNull(),
  status: requestStatusEnum("status").default("open").notNull(),
  createdAt: createdAt(),
  updatedAt: at("updated_at").$onUpdate(() => new Date()),
}, (t) => [
  index("support_requests_requester_idx").on(t.requesterId),
  index("support_requests_handler_idx").on(t.handlerId),
]);

/** Ideas and concerns. */
export const suggestions = pgTable("suggestions", {
  id: id(),
  authorId: member("author_id"), // empty = anonymous
  body: text("body").notNull(),
  status: requestStatusEnum("status").default("open").notNull(),
  createdAt: createdAt(),
}, (t) => [
  index("suggestions_author_idx").on(t.authorId),
]);

/* ========== 5. ACTIVITIES & SECRET SANTA ========== */
/** Attendance replies and transport. */
export const rsvps = pgTable("rsvps", {
  activityId: activity().notNull(),
  memberId: member("member_id").notNull(),
  status: rsvpEnum("status").notNull(),
  travellingFrom: varchar("travelling_from", { length: 120 }),
  spareSeats: integer("spare_seats").default(0).notNull(),
  note: text("note"),
  updatedAt: at("updated_at").$onUpdate(() => new Date()),
}, (t) => [primaryKey({ columns: [t.activityId, t.memberId] }),
  index("rsvps_member_idx").on(t.memberId),
  check("spare_seats_ok", sql`${t.spareSeats} >= 0`),
]);

/** Who brings what. */
export const bringItems = pgTable("bring_items", {
  id: id(),
  activityId: activity().notNull(),
  item: varchar("item", { length: 255 }).notNull(),
  memberId: member("member_id"),
  quantity: integer("quantity").default(1).notNull(),
}, (t) => [
  index("bring_items_activity_idx").on(t.activityId),
  index("bring_items_member_idx").on(t.memberId),
  check("quantity_ok", sql`${t.quantity} > 0`),
]);

/** Who gifts whom. */
export const santaMatches = pgTable("santa_matches", {
  id: id(),
  activityId: activity().notNull(),
  giverId: member("giver_id").notNull(),
  receiverId: member("receiver_id").notNull(),
  createdAt: createdAt(),
}, (t) => [
  uniqueIndex("santa_giver_uq").on(t.activityId, t.giverId),
  uniqueIndex("santa_receiver_uq").on(t.activityId, t.receiverId),
  check("santa_not_self", sql`${t.giverId} <> ${t.receiverId}`),
  index("santa_matches_giver_idx").on(t.giverId),
  index("santa_matches_receiver_idx").on(t.receiverId),
]);

/** Anonymous questions and hints. */
export const santaHints = pgTable("santa_hints", {
  id: id(),
  matchId: uuid("match_id").references(() => santaMatches.id, { onDelete: "cascade" }).notNull(),
  fromSanta: boolean("from_santa").notNull(),
  body: text("body").notNull(),
  createdAt: createdAt(),
}, (t) => [
  index("santa_hints_match_idx").on(t.matchId),
]);

/** Gift wishlists. */
export const wishes = pgTable("wishes", {
  id: id(),
  activityId: activity().notNull(),
  memberId: member("member_id").notNull(),
  item: varchar("item", { length: 255 }).notNull(),
  price: money("price"),
  note: text("note"),
  link: text("link"),
  createdAt: createdAt(),
}, (t) => [
  index("wishes_activity_idx").on(t.activityId),
  index("wishes_member_idx").on(t.memberId),
]);

/** Cousins chosen to run an activity. */
export const activityTeam = pgTable("activity_team", {
  activityId: activity().notNull(),
  memberId: member("member_id").notNull(),
  duty: varchar("duty", { length: 80 }).notNull(),
  assignedAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.activityId, t.memberId] }),
  index("activity_team_member_idx").on(t.memberId),
]);

/* ========== 6. MONEY ========== */
/** Savings targets. */
export const funds = pgTable("funds", {
  id: id(),
  title: varchar("title", { length: 255 }).notNull(),
  target: money("target").notNull(),
  monthlyAmount: money("monthly_amount"),
  dueDay: integer("due_day"),
  activityId: activity(),
  description: text("description"),
  createdAt: createdAt(),
  updatedAt: at("updated_at").$onUpdate(() => new Date()),
}, (t) => [
  index("funds_activity_idx").on(t.activityId),
  check("due_day_ok", sql`${t.dueDay} BETWEEN 1 AND 31`),
  check("target_ok", sql`${t.target} > 0`),
]);

/** Payments into a fund. */
export const contributions = pgTable("contributions", {
  id: id(),
  fundId: uuid("fund_id").references(() => funds.id, { onDelete: "restrict" }).notNull(),
  memberId: uuid("member_id").references(() => members.id, { onDelete: "restrict" }).notNull(),
  amount: money("amount").notNull(),
  mpesaCode: varchar("mpesa_code", { length: 20 }).unique(),
  status: paymentCheckEnum("status").default("pending").notNull(),
  confirmedById: member("confirmed_by_id"),
  paidAt: createdAt(),
  forMonth: at("for_month"),
  note: text("note"),
  confirmedAt: at("confirmed_at"),
}, (t) => [check("contribution_positive", sql`${t.amount} > 0`),
  index("contributions_fund_status_idx").on(t.fundId, t.status),
  index("contributions_member_idx").on(t.memberId),
  index("contributions_confirmed_by_idx").on(t.confirmedById),
]);

/** Money spent from a fund. */
export const expenses = pgTable("expenses", {
  id: id(),
  fundId: uuid("fund_id").references(() => funds.id, { onDelete: "restrict" }).notNull(),
  purpose: text("purpose").notNull(),
  amount: money("amount").notNull(),
  receiptUrl: text("receipt_url"),
  recordedById: uuid("recorded_by_id").references(() => members.id, { onDelete: "restrict" }).notNull(),
  createdAt: createdAt(),
  spentAt: at("spent_at"),
}, (t) => [check("expense_positive", sql`${t.amount} > 0`),
  index("expenses_fund_idx").on(t.fundId),
  index("expenses_recorded_by_idx").on(t.recordedById),
]);

/** Approvals for spending. */
export const expenseApprovals = pgTable("expense_approvals", {
  expenseId: uuid("expense_id").references(() => expenses.id, { onDelete: "cascade" }).notNull(),
  memberId: member("member_id").notNull(),
  approvedAt: createdAt(),
  note: text("note"),
}, (t) => [primaryKey({ columns: [t.expenseId, t.memberId] }),
  index("expense_approvals_member_idx").on(t.memberId),
]);

/* ========== 7. LEADERSHIP RECORDS ========== */
/** Meeting agendas and minutes. */
export const meetings = pgTable("meetings", {
  id: id(),
  heldAt: at("held_at").notNull(),
  agenda: text("agenda"),
  minutes: text("minutes"),
  secretaryId: member("secretary_id"),
  title: varchar("title", { length: 255 }),
  venue: text("venue"),
  createdAt: createdAt(),
  updatedAt: at("updated_at").$onUpdate(() => new Date()),
}, (t) => [
  index("meetings_held_at_idx").on(t.heldAt),
  index("meetings_secretary_idx").on(t.secretaryId),
]);

/** Who attended. */
export const attendance = pgTable("attendance", {
  meetingId: uuid("meeting_id").references(() => meetings.id, { onDelete: "cascade" }).notNull(),
  memberId: member("member_id").notNull(),
  present: boolean("present").default(true).notNull(),
  note: text("note"),
}, (t) => [primaryKey({ columns: [t.meetingId, t.memberId] }),
  index("attendance_member_idx").on(t.memberId),
]);

/** Tasks from meetings. */
export const actionItems = pgTable("action_items", {
  id: id(),
  meetingId: uuid("meeting_id").references(() => meetings.id, { onDelete: "cascade" }).notNull(),
  task: text("task").notNull(),
  assigneeId: member("assignee_id"),
  dueAt: at("due_at"),
  status: requestStatusEnum("status").default("open").notNull(),
  createdAt: createdAt(),
  updatedAt: at("updated_at").$onUpdate(() => new Date()),
}, (t) => [
  index("action_items_status_due_idx").on(t.status, t.dueAt),
  index("action_items_meeting_idx").on(t.meetingId),
  index("action_items_assignee_idx").on(t.assigneeId),
]);

/** What was agreed. */
export const decisions = pgTable("decisions", {
  id: id(),
  meetingId: uuid("meeting_id").references(() => meetings.id, { onDelete: "set null" }),
  decision: text("decision").notNull(),
  createdAt: createdAt(),
}, (t) => [
  index("decisions_meeting_idx").on(t.meetingId),
]);

/** Reminders and alerts. */
/** Reminders and alerts. */
export const notifications = pgTable("notifications", {
  id: id(),
  memberId: member("member_id").notNull(),
  message: text("message").notNull(),
  sendAt: at("send_at").notNull(),
  readAt: at("read_at"),
  title: varchar("title", { length: 255 }),
  data: jsonb("data").$type<Record<string, unknown>>(),
  sentAt: at("sent_at"),
  createdAt: createdAt(),
}, (t) => [
  index("notifications_member_send_idx").on(t.memberId, t.sendAt),
  index("notifications_due_idx").on(t.sendAt).where(sql`${t.sentAt} IS NULL`),
]);

/** One-time login and reset codes; only hashes are stored. */
export const otpCodes = pgTable("otp_codes", {
  id: id(),
  phone: varchar("phone", { length: 20 }).notNull(),
  codeHash: text("code_hash").notNull(),
  purpose: varchar("purpose", { length: 40 }).notNull(),
  attempts: integer("attempts").default(0).notNull(),
  expiresAt: at("expires_at").notNull(),
  consumedAt: at("consumed_at"),
  createdAt: createdAt(),
}, (t) => [index("otp_codes_phone_purpose_idx").on(t.phone, t.purpose)]);

/* ========== 8. RELATIONS ========== */
export const membersRelations = relations(members, ({ many }) => ({
  invitesAsInvitedBy: many(invites, { relationName: "invites_invitedById" }),
  sessionsAsMember: many(sessions, { relationName: "sessions_memberId" }),
  familyLinksAsMember: many(familyLinks, { relationName: "familyLinks_memberId" }),
  familyLinksAsRelated: many(familyLinks, { relationName: "familyLinks_relatedId" }),
  emergencyContactsAsMember: many(emergencyContacts, { relationName: "emergencyContacts_memberId" }),
  postsAsAuthor: many(posts, { relationName: "posts_authorId" }),
  commentsAsAuthor: many(comments, { relationName: "comments_authorId" }),
  likesAsMember: many(likes, { relationName: "likes_memberId" }),
  skillsAsMember: many(skills, { relationName: "skills_memberId" }),
  goalsAsMember: many(goals, { relationName: "goals_memberId" }),
  goalsAsBuddy: many(goals, { relationName: "goals_buddyId" }),
  timeCapsulesAsAuthor: many(timeCapsules, { relationName: "timeCapsules_authorId" }),
  playlistSongsAsAddedBy: many(playlistSongs, { relationName: "playlistSongs_addedById" }),
  activitiesAsCreatedBy: many(activities, { relationName: "activities_createdById" }),
  conversationMembersAsMember: many(conversationMembers, { relationName: "conversationMembers_memberId" }),
  messagesAsSender: many(messages, { relationName: "messages_senderId" }),
  pollVotesAsMember: many(pollVotes, { relationName: "pollVotes_memberId" }),
  supportRequestsAsRequester: many(supportRequests, { relationName: "supportRequests_requesterId" }),
  supportRequestsAsHandler: many(supportRequests, { relationName: "supportRequests_handlerId" }),
  suggestionsAsAuthor: many(suggestions, { relationName: "suggestions_authorId" }),
  rsvpsAsMember: many(rsvps, { relationName: "rsvps_memberId" }),
  bringItemsAsMember: many(bringItems, { relationName: "bringItems_memberId" }),
  santaMatchesAsGiver: many(santaMatches, { relationName: "santaMatches_giverId" }),
  santaMatchesAsReceiver: many(santaMatches, { relationName: "santaMatches_receiverId" }),
  wishesAsMember: many(wishes, { relationName: "wishes_memberId" }),
  activityTeamAsMember: many(activityTeam, { relationName: "activityTeam_memberId" }),
  contributionsAsMember: many(contributions, { relationName: "contributions_memberId" }),
  contributionsAsConfirmedBy: many(contributions, { relationName: "contributions_confirmedById" }),
  expensesAsRecordedBy: many(expenses, { relationName: "expenses_recordedById" }),
  expenseApprovalsAsMember: many(expenseApprovals, { relationName: "expenseApprovals_memberId" }),
  meetingsAsSecretary: many(meetings, { relationName: "meetings_secretaryId" }),
  attendanceAsMember: many(attendance, { relationName: "attendance_memberId" }),
  actionItemsAsAssignee: many(actionItems, { relationName: "actionItems_assigneeId" }),
  notificationsAsMember: many(notifications, { relationName: "notifications_memberId" }),
}));

export const invitesRelations = relations(invites, ({ one }) => ({
  invitedBy: one(members, { fields: [invites.invitedById], references: [members.id], relationName: "invites_invitedById" }),
}));



export const familyLinksRelations = relations(familyLinks, ({ one }) => ({
  member: one(members, { fields: [familyLinks.memberId], references: [members.id], relationName: "familyLinks_memberId" }),
  related: one(members, { fields: [familyLinks.relatedId], references: [members.id], relationName: "familyLinks_relatedId" }),
}));

export const emergencyContactsRelations = relations(emergencyContacts, ({ one }) => ({
  member: one(members, { fields: [emergencyContacts.memberId], references: [members.id], relationName: "emergencyContacts_memberId" }),
}));

export const albumsRelations = relations(albums, ({ many }) => ({
  postsAsAlbum: many(posts, { relationName: "posts_albumId" }),
}));

export const postsRelations = relations(posts, ({ one, many }) => ({
  author: one(members, { fields: [posts.authorId], references: [members.id], relationName: "posts_authorId" }),
  album: one(albums, { fields: [posts.albumId], references: [albums.id], relationName: "posts_albumId" }),
  commentsAsPost: many(comments, { relationName: "comments_postId" }),
  likesAsPost: many(likes, { relationName: "likes_postId" }),
}));

export const commentsRelations = relations(comments, ({ one }) => ({
  post: one(posts, { fields: [comments.postId], references: [posts.id], relationName: "comments_postId" }),
  author: one(members, { fields: [comments.authorId], references: [members.id], relationName: "comments_authorId" }),
}));

export const likesRelations = relations(likes, ({ one }) => ({
  post: one(posts, { fields: [likes.postId], references: [posts.id], relationName: "likes_postId" }),
  member: one(members, { fields: [likes.memberId], references: [members.id], relationName: "likes_memberId" }),
}));

export const skillsRelations = relations(skills, ({ one }) => ({
  member: one(members, { fields: [skills.memberId], references: [members.id], relationName: "skills_memberId" }),
}));

export const goalsRelations = relations(goals, ({ one }) => ({
  member: one(members, { fields: [goals.memberId], references: [members.id], relationName: "goals_memberId" }),
  buddy: one(members, { fields: [goals.buddyId], references: [members.id], relationName: "goals_buddyId" }),
}));

export const timeCapsulesRelations = relations(timeCapsules, ({ one }) => ({
  author: one(members, { fields: [timeCapsules.authorId], references: [members.id], relationName: "timeCapsules_authorId" }),
}));

export const playlistSongsRelations = relations(playlistSongs, ({ one }) => ({
  addedBy: one(members, { fields: [playlistSongs.addedById], references: [members.id], relationName: "playlistSongs_addedById" }),
}));

export const activitiesRelations = relations(activities, ({ one, many }) => ({
  createdBy: one(members, { fields: [activities.createdById], references: [members.id], relationName: "activities_createdById" }),
  conversationsAsActivity: many(conversations, { relationName: "conversations_activityId" }),
  pollsAsActivity: many(polls, { relationName: "polls_activityId" }),
  rsvpsAsActivity: many(rsvps, { relationName: "rsvps_activityId" }),
  bringItemsAsActivity: many(bringItems, { relationName: "bringItems_activityId" }),
  santaMatchesAsActivity: many(santaMatches, { relationName: "santaMatches_activityId" }),
  wishesAsActivity: many(wishes, { relationName: "wishes_activityId" }),
  activityTeamAsActivity: many(activityTeam, { relationName: "activityTeam_activityId" }),
  fundsAsActivity: many(funds, { relationName: "funds_activityId" }),
}));

export const conversationsRelations = relations(conversations, ({ one, many }) => ({
  activity: one(activities, { fields: [conversations.activityId], references: [activities.id], relationName: "conversations_activityId" }),
  conversationMembersAsConversation: many(conversationMembers, { relationName: "conversationMembers_conversationId" }),
  messagesAsConversation: many(messages, { relationName: "messages_conversationId" }),
}));

export const conversationMembersRelations = relations(conversationMembers, ({ one }) => ({
  conversation: one(conversations, { fields: [conversationMembers.conversationId], references: [conversations.id], relationName: "conversationMembers_conversationId" }),
  member: one(members, { fields: [conversationMembers.memberId], references: [members.id], relationName: "conversationMembers_memberId" }),
}));

export const messagesRelations = relations(messages, ({ one }) => ({
  conversation: one(conversations, { fields: [messages.conversationId], references: [conversations.id], relationName: "messages_conversationId" }),
  sender: one(members, { fields: [messages.senderId], references: [members.id], relationName: "messages_senderId" }),
}));

export const pollsRelations = relations(polls, ({ one, many }) => ({
  activity: one(activities, { fields: [polls.activityId], references: [activities.id], relationName: "polls_activityId" }),
  pollOptionsAsPoll: many(pollOptions, { relationName: "pollOptions_pollId" }),
  pollVotesAsPoll: many(pollVotes, { relationName: "pollVotes_pollId" }),
}));

export const pollOptionsRelations = relations(pollOptions, ({ one, many }) => ({
  poll: one(polls, { fields: [pollOptions.pollId], references: [polls.id], relationName: "pollOptions_pollId" }),
  pollVotesAsOption: many(pollVotes, { relationName: "pollVotes_optionId" }),
}));

export const pollVotesRelations = relations(pollVotes, ({ one }) => ({
  poll: one(polls, { fields: [pollVotes.pollId], references: [polls.id], relationName: "pollVotes_pollId" }),
  option: one(pollOptions, { fields: [pollVotes.optionId], references: [pollOptions.id], relationName: "pollVotes_optionId" }),
  member: one(members, { fields: [pollVotes.memberId], references: [members.id], relationName: "pollVotes_memberId" }),
}));

export const supportRequestsRelations = relations(supportRequests, ({ one }) => ({
  requester: one(members, { fields: [supportRequests.requesterId], references: [members.id], relationName: "supportRequests_requesterId" }),
  handler: one(members, { fields: [supportRequests.handlerId], references: [members.id], relationName: "supportRequests_handlerId" }),
}));

export const suggestionsRelations = relations(suggestions, ({ one }) => ({
  author: one(members, { fields: [suggestions.authorId], references: [members.id], relationName: "suggestions_authorId" }),
}));

export const rsvpsRelations = relations(rsvps, ({ one }) => ({
  activity: one(activities, { fields: [rsvps.activityId], references: [activities.id], relationName: "rsvps_activityId" }),
  member: one(members, { fields: [rsvps.memberId], references: [members.id], relationName: "rsvps_memberId" }),
}));

export const bringItemsRelations = relations(bringItems, ({ one }) => ({
  activity: one(activities, { fields: [bringItems.activityId], references: [activities.id], relationName: "bringItems_activityId" }),
  member: one(members, { fields: [bringItems.memberId], references: [members.id], relationName: "bringItems_memberId" }),
}));

export const santaMatchesRelations = relations(santaMatches, ({ one, many }) => ({
  activity: one(activities, { fields: [santaMatches.activityId], references: [activities.id], relationName: "santaMatches_activityId" }),
  giver: one(members, { fields: [santaMatches.giverId], references: [members.id], relationName: "santaMatches_giverId" }),
  receiver: one(members, { fields: [santaMatches.receiverId], references: [members.id], relationName: "santaMatches_receiverId" }),
  santaHintsAsMatch: many(santaHints, { relationName: "santaHints_matchId" }),
}));

export const santaHintsRelations = relations(santaHints, ({ one }) => ({
  match: one(santaMatches, { fields: [santaHints.matchId], references: [santaMatches.id], relationName: "santaHints_matchId" }),
}));

export const wishesRelations = relations(wishes, ({ one }) => ({
  activity: one(activities, { fields: [wishes.activityId], references: [activities.id], relationName: "wishes_activityId" }),
  member: one(members, { fields: [wishes.memberId], references: [members.id], relationName: "wishes_memberId" }),
}));

export const activityTeamRelations = relations(activityTeam, ({ one }) => ({
  activity: one(activities, { fields: [activityTeam.activityId], references: [activities.id], relationName: "activityTeam_activityId" }),
  member: one(members, { fields: [activityTeam.memberId], references: [members.id], relationName: "activityTeam_memberId" }),
}));

export const fundsRelations = relations(funds, ({ one, many }) => ({
  activity: one(activities, { fields: [funds.activityId], references: [activities.id], relationName: "funds_activityId" }),
  contributionsAsFund: many(contributions, { relationName: "contributions_fundId" }),
  expensesAsFund: many(expenses, { relationName: "expenses_fundId" }),
}));

export const contributionsRelations = relations(contributions, ({ one }) => ({
  fund: one(funds, { fields: [contributions.fundId], references: [funds.id], relationName: "contributions_fundId" }),
  member: one(members, { fields: [contributions.memberId], references: [members.id], relationName: "contributions_memberId" }),
  confirmedBy: one(members, { fields: [contributions.confirmedById], references: [members.id], relationName: "contributions_confirmedById" }),
}));

export const expensesRelations = relations(expenses, ({ one, many }) => ({
  fund: one(funds, { fields: [expenses.fundId], references: [funds.id], relationName: "expenses_fundId" }),
  recordedBy: one(members, { fields: [expenses.recordedById], references: [members.id], relationName: "expenses_recordedById" }),
  expenseApprovalsAsExpense: many(expenseApprovals, { relationName: "expenseApprovals_expenseId" }),
}));

export const expenseApprovalsRelations = relations(expenseApprovals, ({ one }) => ({
  expense: one(expenses, { fields: [expenseApprovals.expenseId], references: [expenses.id], relationName: "expenseApprovals_expenseId" }),
  member: one(members, { fields: [expenseApprovals.memberId], references: [members.id], relationName: "expenseApprovals_memberId" }),
}));

export const meetingsRelations = relations(meetings, ({ one, many }) => ({
  secretary: one(members, { fields: [meetings.secretaryId], references: [members.id], relationName: "meetings_secretaryId" }),
  attendanceAsMeeting: many(attendance, { relationName: "attendance_meetingId" }),
  actionItemsAsMeeting: many(actionItems, { relationName: "actionItems_meetingId" }),
  decisionsAsMeeting: many(decisions, { relationName: "decisions_meetingId" }),
}));

export const attendanceRelations = relations(attendance, ({ one }) => ({
  meeting: one(meetings, { fields: [attendance.meetingId], references: [meetings.id], relationName: "attendance_meetingId" }),
  member: one(members, { fields: [attendance.memberId], references: [members.id], relationName: "attendance_memberId" }),
}));

export const actionItemsRelations = relations(actionItems, ({ one }) => ({
  meeting: one(meetings, { fields: [actionItems.meetingId], references: [meetings.id], relationName: "actionItems_meetingId" }),
  assignee: one(members, { fields: [actionItems.assigneeId], references: [members.id], relationName: "actionItems_assigneeId" }),
}));

export const decisionsRelations = relations(decisions, ({ one }) => ({
  meeting: one(meetings, { fields: [decisions.meetingId], references: [meetings.id], relationName: "decisions_meetingId" }),
}));

export const notificationsRelations = relations(notifications, ({ one }) => ({
  member: one(members, { fields: [notifications.memberId], references: [members.id], relationName: "notifications_memberId" }),
}));

/* ========== 9. TYPES ========== */
export type TSelectMembers = typeof members.$inferSelect;
export type TInsertMembers = typeof members.$inferInsert;

export type TSelectInvites = typeof invites.$inferSelect;
export type TInsertInvites = typeof invites.$inferInsert;

export type TSelectSessions = typeof sessions.$inferSelect;
export type TInsertSessions = typeof sessions.$inferInsert;

export type TSelectFamilyLinks = typeof familyLinks.$inferSelect;
export type TInsertFamilyLinks = typeof familyLinks.$inferInsert;

export type TSelectEmergencyContacts = typeof emergencyContacts.$inferSelect;
export type TInsertEmergencyContacts = typeof emergencyContacts.$inferInsert;

export type TSelectAlbums = typeof albums.$inferSelect;
export type TInsertAlbums = typeof albums.$inferInsert;

export type TSelectPosts = typeof posts.$inferSelect;
export type TInsertPosts = typeof posts.$inferInsert;

export type TSelectComments = typeof comments.$inferSelect;
export type TInsertComments = typeof comments.$inferInsert;

export type TSelectLikes = typeof likes.$inferSelect;
export type TInsertLikes = typeof likes.$inferInsert;

export type TSelectSkills = typeof skills.$inferSelect;
export type TInsertSkills = typeof skills.$inferInsert;

export type TSelectGoals = typeof goals.$inferSelect;
export type TInsertGoals = typeof goals.$inferInsert;

export type TSelectTimeCapsules = typeof timeCapsules.$inferSelect;
export type TInsertTimeCapsules = typeof timeCapsules.$inferInsert;

export type TSelectPlaylistSongs = typeof playlistSongs.$inferSelect;
export type TInsertPlaylistSongs = typeof playlistSongs.$inferInsert;

export type TSelectActivities = typeof activities.$inferSelect;
export type TInsertActivities = typeof activities.$inferInsert;

export type TSelectConversations = typeof conversations.$inferSelect;
export type TInsertConversations = typeof conversations.$inferInsert;

export type TSelectConversationMembers = typeof conversationMembers.$inferSelect;
export type TInsertConversationMembers = typeof conversationMembers.$inferInsert;

export type TSelectMessages = typeof messages.$inferSelect;
export type TInsertMessages = typeof messages.$inferInsert;

export type TSelectPolls = typeof polls.$inferSelect;
export type TInsertPolls = typeof polls.$inferInsert;

export type TSelectPollOptions = typeof pollOptions.$inferSelect;
export type TInsertPollOptions = typeof pollOptions.$inferInsert;

export type TSelectPollVotes = typeof pollVotes.$inferSelect;
export type TInsertPollVotes = typeof pollVotes.$inferInsert;

export type TSelectSupportRequests = typeof supportRequests.$inferSelect;
export type TInsertSupportRequests = typeof supportRequests.$inferInsert;

export type TSelectSuggestions = typeof suggestions.$inferSelect;
export type TInsertSuggestions = typeof suggestions.$inferInsert;

export type TSelectRsvps = typeof rsvps.$inferSelect;
export type TInsertRsvps = typeof rsvps.$inferInsert;

export type TSelectBringItems = typeof bringItems.$inferSelect;
export type TInsertBringItems = typeof bringItems.$inferInsert;

export type TSelectSantaMatches = typeof santaMatches.$inferSelect;
export type TInsertSantaMatches = typeof santaMatches.$inferInsert;

export type TSelectSantaHints = typeof santaHints.$inferSelect;
export type TInsertSantaHints = typeof santaHints.$inferInsert;

export type TSelectWishes = typeof wishes.$inferSelect;
export type TInsertWishes = typeof wishes.$inferInsert;

export type TSelectActivityTeam = typeof activityTeam.$inferSelect;
export type TInsertActivityTeam = typeof activityTeam.$inferInsert;

export type TSelectFunds = typeof funds.$inferSelect;
export type TInsertFunds = typeof funds.$inferInsert;

export type TSelectContributions = typeof contributions.$inferSelect;
export type TInsertContributions = typeof contributions.$inferInsert;

export type TSelectExpenses = typeof expenses.$inferSelect;
export type TInsertExpenses = typeof expenses.$inferInsert;

export type TSelectExpenseApprovals = typeof expenseApprovals.$inferSelect;
export type TInsertExpenseApprovals = typeof expenseApprovals.$inferInsert;

export type TSelectMeetings = typeof meetings.$inferSelect;
export type TInsertMeetings = typeof meetings.$inferInsert;

export type TSelectAttendance = typeof attendance.$inferSelect;
export type TInsertAttendance = typeof attendance.$inferInsert;

export type TSelectActionItems = typeof actionItems.$inferSelect;
export type TInsertActionItems = typeof actionItems.$inferInsert;

export type TSelectDecisions = typeof decisions.$inferSelect;
export type TInsertDecisions = typeof decisions.$inferInsert;

export type TSelectNotifications = typeof notifications.$inferSelect;
export type TInsertNotifications = typeof notifications.$inferInsert;
export type TSelectOtpCodes = typeof otpCodes.$inferSelect;
export type TInsertOtpCodes = typeof otpCodes.$inferInsert;

/* ========== MONEY AUDIT LOG ========== */
export const moneyAuditLog = pgTable("money_audit_log", {
  id: id(),
  actorId: member("actor_id").notNull(),
  entity: varchar("entity", { length: 40 }).notNull(), // "fund" | "contribution" | "expense" | "approval"
  entityId: uuid("entity_id").notNull(),
  action: varchar("action", { length: 40 }).notNull(), // "created" | "updated" | "confirmed" | "rejected" | "approved" | "deleted"
  before: text("before"),
  after: text("after"),
  note: text("note"),
  createdAt: createdAt(),
}, (t) => [
  index("money_audit_entity_idx").on(t.entity, t.entityId),
  index("money_audit_actor_idx").on(t.actorId),
  index("money_audit_created_idx").on(t.createdAt),
]);

export const moneyAuditLogRelations = relations(moneyAuditLog, ({ one }) => ({
  actor: one(members, { fields: [moneyAuditLog.actorId], references: [members.id], relationName: "moneyAuditLog_actorId" }),
}));

export type TSelectMoneyAuditLog = typeof moneyAuditLog.$inferSelect;
export type TInsertMoneyAuditLog = typeof moneyAuditLog.$inferInsert;


/* ===== B. New tables: paste after `notifications` ===== */
/** One row per phone that can receive pushes. */
export const pushTokens = pgTable("push_tokens", {
  id: id(),
  memberId: member("member_id").notNull(),
  sessionId: uuid("session_id").references(() => sessions.id, { onDelete: "cascade" }).notNull(),
  token: varchar("token", { length: 255 }).notNull().unique(),
  platform: varchar("platform", { length: 10 }).notNull(), // "ios" | "android"
  createdAt: createdAt(),
  updatedAt: at("updated_at").$onUpdate(() => new Date()),
}, (t) => [
  index("push_tokens_member_idx").on(t.memberId),
  index("push_tokens_session_idx").on(t.sessionId),
]);

/** Expo tickets waiting for a delivery receipt. */
export const pushTickets = pgTable("push_tickets", {
  id: varchar("id", { length: 64 }).primaryKey(), // ticket id from Expo
  token: varchar("token", { length: 255 }).notNull(),
  createdAt: createdAt(),
}, (t) => [
  index("push_tickets_created_idx").on(t.createdAt),
]);

/* ===== C. Relations ===== */
// Add inside membersRelations:
//   pushTokensAsMember: many(pushTokens, { relationName: "pushTokens_memberId" }),

// REPLACE your sessionsRelations with this one:
export const sessionsRelations = relations(sessions, ({ one, many }) => ({
  member: one(members, { fields: [sessions.memberId], references: [members.id], relationName: "sessions_memberId" }),
  pushTokensAsSession: many(pushTokens, { relationName: "pushTokens_sessionId" }),
}));

// Add with your other relations:
export const pushTokensRelations = relations(pushTokens, ({ one }) => ({
  member: one(members, { fields: [pushTokens.memberId], references: [members.id], relationName: "pushTokens_memberId" }),
  session: one(sessions, { fields: [pushTokens.sessionId], references: [sessions.id], relationName: "pushTokens_sessionId" }),
}));

/* ===== D. Types: add to section 9 ===== */
export type TSelectPushTokens = typeof pushTokens.$inferSelect;
export type TInsertPushTokens = typeof pushTokens.$inferInsert;

export type TSelectPushTickets = typeof pushTickets.$inferSelect;
export type TInsertPushTickets = typeof pushTickets.$inferInsert;
