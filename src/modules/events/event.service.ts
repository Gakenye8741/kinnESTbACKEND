
import { and, asc, count, desc, eq, gt, inArray, isNull, lt, or, sql, type SQL } from "drizzle-orm";
import {
  activities, rsvps, bringItems, polls, pollOptions, pollVotes,
  meetings, attendance, actionItems, decisions, members,
  type TSelectMembers, type TSelectActivities, type TSelectPolls,
  type TSelectMeetings, type TSelectRsvps,
} from "../../drizzle/schema";
import type {
  TPage, TActivityFilter, TCreateActivity, TUpdateActivity, TUpsertRsvp,
  TCreateBringItem, TUpdateBringItem, TCreatePoll, TUpdatePoll,
  TCreateMeeting, TUpdateMeeting, TAttendance,
  TCreateActionItem, TUpdateActionItem, TCreateDecision,
} from "../../validators/event.validator";
import db, { dbDirect } from "../../drizzle/db";

/* =========================================================
   TYPES, ERRORS, RULES
   ========================================================= */
export class EventError extends Error {
  constructor(message: string, public readonly httpStatus = 400) {
    super(message);
    this.name = "EventError";
  }
}

export type Viewer = Pick<TSelectMembers, "id" | "role" | "memberType">;

const LEADERS = ["admin", "chairman", "vice_chairman", "secretary", "treasurer", "organising_secretary", "welfare_officer"];
const SECRETARIES = ["admin", "chairman", "vice_chairman", "secretary"];

const isParent = (v: Viewer) => v.memberType === "parent";
const isLeader = (v: Viewer) => LEADERS.includes(v.role);
const isSecretary = (v: Viewer) => SECRETARIES.includes(v.role);
const isAdmin = (v: Viewer) => v.role === "admin";

const assertCousin = (v: Viewer) => {
  if (isParent(v)) throw new EventError("Parents can view only", 403);
};
const assertLeader = (v: Viewer) => {
  if (!isLeader(v)) throw new EventError("Leaders only", 403);
};
const assertSecretary = (v: Viewer) => {
  if (!isSecretary(v)) throw new EventError("Secretaries only", 403);
};
const assertAdmin = (v: Viewer) => {
  if (!isAdmin(v)) throw new EventError("Admins only", 403);
};

/* =========================================================
   VIEWER
   ========================================================= */
export const getViewerService = async (id: string): Promise<Viewer> => {
  const m = await db.query.members.findFirst({
    where: and(eq(members.id, id), eq(members.isActive, true), isNull(members.deletedAt)),
    columns: { id: true, role: true, memberType: true },
  });
  if (!m) throw new EventError("Account is not active", 403);
  return m;
};

/* =========================================================
   1. ACTIVITIES
   ========================================================= */
const person = { id: true, fullName: true, nickname: true, avatarUrl: true } as const;

const activityShape = {
  createdBy: { columns: person },
  rsvpsAsActivity: { columns: { memberId: true, status: true, spareSeats: true } },
  bringItemsAsActivity: { columns: { id: true, item: true, quantity: true, memberId: true } },
  pollsAsActivity: { columns: { id: true, question: true, closesAt: true } },
} as const;

type ActivityRow = TSelectActivities & {
  createdBy: { id: string; fullName: string; nickname: string | null; avatarUrl: string | null };
  rsvpsAsActivity: { memberId: string; status: "coming" | "maybe" | "not_coming"; spareSeats: number }[];
  bringItemsAsActivity: { id: string; item: string; quantity: number; memberId: string | null }[];
  pollsAsActivity: { id: string; question: string; closesAt: Date | null }[];
};

const presentActivity = (v: Viewer, row: ActivityRow) => {
  const coming = row.rsvpsAsActivity.filter((r) => r.status === "coming").length;
  const maybe = row.rsvpsAsActivity.filter((r) => r.status === "maybe").length;
  const seats = row.rsvpsAsActivity.reduce((n, r) => n + r.spareSeats, 0);
  return {
    ...row,
    attendingCount: coming,
    maybeCount: maybe,
    spareSeats: seats,
    myRsvp: row.rsvpsAsActivity.find((r) => r.memberId === v.id) ?? null,
    canManage: isLeader(v),
    canRsvp: !isParent(v),
  };
};

export const listActivitiesService = async (v: Viewer, page: TActivityFilter) => {
  const now = new Date();
  const rows = await db.query.activities.findMany({
    where: and(
      page.type ? eq(activities.type, page.type) : undefined,
      page.status ? eq(activities.status, page.status) : undefined,
      page.upcoming ? gt(activities.startsAt, now) : undefined,
      isParent(v) ? eq(activities.visibleToParents, true) : undefined,
      page.before ? lt(activities.createdAt, page.before) : undefined
    ),
    with: activityShape,
    orderBy: [desc(activities.startsAt), desc(activities.createdAt)],
    limit: page.limit,
  });
  return rows.map((r) => presentActivity(v, r));
};

export const getActivityService = async (v: Viewer, activityId: string) => {
  const row = await db.query.activities.findFirst({
    where: and(eq(activities.id, activityId), isParent(v) ? eq(activities.visibleToParents, true) : undefined),
    with: activityShape,
  });
  if (!row) throw new EventError("Activity not found", 404);
  return presentActivity(v, row);
};

export const createActivityService = async (v: Viewer, data: TCreateActivity) => {
  assertLeader(v);
  const [row] = await db.insert(activities).values({
    ...data,
    budget: data.budget !== undefined ? Number(data.budget).toFixed(2) : null,
    createdById: v.id,
  }).returning();
  return row!;
};

export const updateActivityService = async (v: Viewer, activityId: string, data: TUpdateActivity) => {
  assertLeader(v);

  const { budget, ...rest } = data;

  const [row] = await db
    .update(activities)
    .set({
      ...rest,
      ...(budget !== undefined ? { budget: budget === null ? null : Number(budget).toFixed(2) } : {}),
    })
    .where(eq(activities.id, activityId))
    .returning();

  if (!row) throw new EventError("Activity not found", 404);
  return row;
};

export const deleteActivityService = async (v: Viewer, activityId: string) => {
  assertAdmin(v);
  const [row] = await db.delete(activities).where(eq(activities.id, activityId)).returning();
  if (!row) throw new EventError("Activity not found", 404);
  return { deleted: activityId };
};

/* =========================================================
   2. RSVPs + TRANSPORT
   ========================================================= */
export const upsertRsvpService = async (v: Viewer, activityId: string, data: TUpsertRsvp) => {
  assertCousin(v);
  const activity = await db.query.activities.findFirst({ where: eq(activities.id, activityId) });
  if (!activity) throw new EventError("Activity not found", 404);
  if (activity.status === "cancelled") throw new EventError("This activity is cancelled", 409);
  const [row] = await db.insert(rsvps).values({
    activityId,
    memberId: v.id,
    status: data.status,
    travellingFrom: data.travellingFrom ?? null,
    spareSeats: data.spareSeats,
    note: data.note ?? null,
  }).onConflictDoUpdate({
    target: [rsvps.activityId, rsvps.memberId],
    set: {
      status: data.status,
      travellingFrom: data.travellingFrom ?? null,
      spareSeats: data.spareSeats,
      note: data.note ?? null,
      updatedAt: new Date(),
    },
  }).returning();
  return row!;
};

export const getRsvpService = async (v: Viewer, activityId: string, memberId: string) => {
  const row = await db.query.rsvps.findFirst({
    where: and(eq(rsvps.activityId, activityId), eq(rsvps.memberId, memberId)),
    with: { member: { columns: person } },
  });
  if (!row) throw new EventError("RSVP not found", 404);
  if (isParent(v) && v.id !== memberId) throw new EventError("Parents see their own RSVP only", 403);
  return row;
};

export const listRsvpsService = async (v: Viewer, activityId: string) => {
  const activity = await db.query.activities.findFirst({ where: eq(activities.id, activityId) });
  if (!activity) throw new EventError("Activity not found", 404);
  if (isParent(v) && !activity.visibleToParents) throw new EventError("Activity not found", 404);
  return db.query.rsvps.findMany({
    where: eq(rsvps.activityId, activityId),
    with: { member: { columns: person } },
    orderBy: [desc(rsvps.updatedAt)],
  });
};

export const cancelMyRsvpService = async (v: Viewer, activityId: string) => {
  assertCousin(v);
  const [row] = await db.delete(rsvps)
    .where(and(eq(rsvps.activityId, activityId), eq(rsvps.memberId, v.id)))
    .returning();
  if (!row) throw new EventError("You have not RSVP'd", 404);
  return { cancelled: true };
};

/* =========================================================
   3. BRING ITEMS
   ========================================================= */
export const listBringItemsService = async (v: Viewer, activityId: string) => {
  const activity = await db.query.activities.findFirst({ where: eq(activities.id, activityId) });
  if (!activity) throw new EventError("Activity not found", 404);
  if (isParent(v) && !activity.visibleToParents) throw new EventError("Activity not found", 404);
  return db.query.bringItems.findMany({
    where: eq(bringItems.activityId, activityId),
    with: { member: { columns: person } },
    orderBy: [asc(bringItems.item)],
  });
};

export const createBringItemService = async (v: Viewer, activityId: string, data: TCreateBringItem) => {
  assertCousin(v);
  const activity = await db.query.activities.findFirst({ where: eq(activities.id, activityId) });
  if (!activity) throw new EventError("Activity not found", 404);
  const [row] = await db.insert(bringItems).values({
    activityId, item: data.item, quantity: data.quantity, memberId: v.id,
  }).returning();
  return row!;
};

export const updateBringItemService = async (v: Viewer, itemId: string, data: TUpdateBringItem) => {
  const before = await db.query.bringItems.findFirst({ where: eq(bringItems.id, itemId) });
  if (!before) throw new EventError("Item not found", 404);
  if (before.memberId !== v.id && !isLeader(v)) throw new EventError("Not yours to change", 403);
  const [row] = await db.update(bringItems).set(data).where(eq(bringItems.id, itemId)).returning();
  return row!;
};

export const deleteBringItemService = async (v: Viewer, itemId: string) => {
  const before = await db.query.bringItems.findFirst({ where: eq(bringItems.id, itemId) });
  if (!before) throw new EventError("Item not found", 404);
  if (before.memberId !== v.id && !isLeader(v)) throw new EventError("Not yours to change", 403);
  await db.delete(bringItems).where(eq(bringItems.id, itemId));
  return { deleted: itemId };
};

/* =========================================================
   4. POLLS
   ========================================================= */
const pollShape = {
  pollOptionsAsPoll: {
    columns: { id: true, label: true, position: true },
    with: { pollVotesAsOption: { columns: { memberId: true } } },
  },
  pollVotesAsPoll: { columns: { memberId: true, optionId: true } },
  activity: { columns: { id: true, title: true } },
} as const;

const presentPoll = (v: Viewer, row: TSelectPolls & {
  pollOptionsAsPoll: { id: string; label: string; position: number; pollVotesAsOption: { memberId: string }[] }[];
  pollVotesAsPoll: { memberId: string; optionId: string }[];
  activity: { id: string; title: string } | null;
}) => ({
  ...row,
  options: row.pollOptionsAsPoll
    .sort((a, b) => a.position - b.position)
    .map((o) => ({
      id: o.id, label: o.label, position: o.position,
      votes: o.pollVotesAsOption.length,
      votedByMe: o.pollVotesAsOption.some((x) => x.memberId === v.id),
    })),
  totalVotes: row.pollVotesAsPoll.length,
  myVote: row.pollVotesAsPoll.find((x) => x.memberId === v.id)?.optionId ?? null,
  isClosed: !!row.closesAt && row.closesAt <= new Date(),
  canVote: !isParent(v) && (!row.closesAt || row.closesAt > new Date()) && !row.pollVotesAsPoll.some((x) => x.memberId === v.id),
});

export const listPollsService = async (v: Viewer, activityId?: string, page: TPage = { limit: 50 }) => {
  const rows = await db.query.polls.findMany({
    where: and(
      activityId ? eq(polls.activityId, activityId) : undefined,
      page.before ? lt(polls.createdAt, page.before) : undefined
    ),
    with: pollShape,
    orderBy: [desc(polls.createdAt)],
    limit: page.limit,
  });
  return rows.map((r) => presentPoll(v, r));
};

export const getPollService = async (v: Viewer, pollId: string) => {
  const row = await db.query.polls.findFirst({ where: eq(polls.id, pollId), with: pollShape });
  if (!row) throw new EventError("Poll not found", 404);
  return presentPoll(v, row);
};

export const createPollService = async (v: Viewer, data: TCreatePoll) => {
  assertCousin(v);
  if (data.activityId) {
    const activity = await db.query.activities.findFirst({ where: eq(activities.id, data.activityId) });
    if (!activity) throw new EventError("Activity not found", 404);
  }
  return dbDirect.transaction(async (tx) => {
    const [poll] = await tx.insert(polls).values({
      activityId: data.activityId ?? null,
      question: data.question,
      closesAt: data.closesAt ?? null,
    }).returning();
    if (!poll) throw new EventError("Failed to create poll", 500);
    await tx.insert(pollOptions).values(
      data.options.map((label, i) => ({ pollId: poll.id, label, position: i }))
    );
    return poll;
  });
};

export const updatePollService = async (v: Viewer, pollId: string, data: TUpdatePoll) => {
  const before = await db.query.polls.findFirst({ where: eq(polls.id, pollId) });
  if (!before) throw new EventError("Poll not found", 404);
  const [row] = await db.update(polls).set(data).where(eq(polls.id, pollId)).returning();
  return row!;
};

export const deletePollService = async (v: Viewer, pollId: string) => {
  assertLeader(v);
  const [row] = await db.delete(polls).where(eq(polls.id, pollId)).returning();
  if (!row) throw new EventError("Poll not found", 404);
  return { deleted: pollId };
};

export const voteService = async (v: Viewer, pollId: string, optionId: string) => {
  assertCousin(v);
  const poll = await db.query.polls.findFirst({ where: eq(polls.id, pollId) });
  if (!poll) throw new EventError("Poll not found", 404);
  if (poll.closesAt && poll.closesAt <= new Date()) throw new EventError("Poll is closed", 409);
  const option = await db.query.pollOptions.findFirst({
    where: and(eq(pollOptions.id, optionId), eq(pollOptions.pollId, pollId)),
  });
  if (!option) throw new EventError("Option not found in this poll", 404);
  await db.insert(pollVotes).values({ pollId, optionId, memberId: v.id }).onConflictDoUpdate({
    target: [pollVotes.pollId, pollVotes.memberId],
    set: { optionId, votedAt: new Date() },
  });
  return getPollService(v, pollId);
};

export const removeVoteService = async (v: Viewer, pollId: string) => {
  assertCousin(v);
  await db.delete(pollVotes).where(and(eq(pollVotes.pollId, pollId), eq(pollVotes.memberId, v.id)));
  return getPollService(v, pollId);
};

/* =========================================================
   5. MEETINGS + LEADERSHIP
   ========================================================= */
const meetingShape = {
  secretary: { columns: person },
  attendanceAsMeeting: { columns: { memberId: true, present: true, note: true } },
  actionItemsAsMeeting: { columns: { id: true, task: true, status: true, assigneeId: true, dueAt: true } },
  decisionsAsMeeting: { columns: { id: true, decision: true, createdAt: true } },
} as const;

export const listMeetingsService = async (v: Viewer, page: TPage) => {
  assertCousin(v);
  const rows = await db.query.meetings.findMany({
    where: page.before ? lt(meetings.createdAt, page.before) : undefined,
    with: meetingShape,
    orderBy: [desc(meetings.heldAt)],
    limit: page.limit,
  });
  return rows;
};

export const getMeetingService = async (v: Viewer, meetingId: string) => {
  assertCousin(v);
  const row = await db.query.meetings.findFirst({ where: eq(meetings.id, meetingId), with: meetingShape });
  if (!row) throw new EventError("Meeting not found", 404);
  return row;
};

export const createMeetingService = async (v: Viewer, data: TCreateMeeting) => {
  assertSecretary(v);
  const [row] = await db.insert(meetings).values({
    heldAt: data.heldAt,
    title: data.title ?? null,
    agenda: data.agenda ?? null,
    minutes: data.minutes ?? null,
    venue: data.venue ?? null,
    secretaryId: v.id,
  }).returning();
  return row!;
};

export const updateMeetingService = async (v: Viewer, meetingId: string, data: TUpdateMeeting) => {
  assertSecretary(v);
  const [row] = await db.update(meetings).set(data).where(eq(meetings.id, meetingId)).returning();
  if (!row) throw new EventError("Meeting not found", 404);
  return row;
};

export const deleteMeetingService = async (v: Viewer, meetingId: string) => {
  assertAdmin(v);
  const [row] = await db.delete(meetings).where(eq(meetings.id, meetingId)).returning();
  if (!row) throw new EventError("Meeting not found", 404);
  return { deleted: meetingId };
};

export const recordAttendanceService = async (v: Viewer, meetingId: string, memberId: string, data: TAttendance) => {
  assertSecretary(v);
  const meeting = await db.query.meetings.findFirst({ where: eq(meetings.id, meetingId) });
  if (!meeting) throw new EventError("Meeting not found", 404);
  const [row] = await db.insert(attendance).values({
    meetingId, memberId, present: data.present, note: data.note ?? null,
  }).onConflictDoUpdate({
    target: [attendance.meetingId, attendance.memberId],
    set: { present: data.present, note: data.note ?? null },
  }).returning();
  return row!;
};

export const listAttendanceService = async (v: Viewer, meetingId: string) => {
  assertCousin(v);
  const meeting = await db.query.meetings.findFirst({ where: eq(meetings.id, meetingId) });
  if (!meeting) throw new EventError("Meeting not found", 404);
  return db.query.attendance.findMany({
    where: eq(attendance.meetingId, meetingId),
    with: { member: { columns: person } },
    orderBy: [asc(attendance.memberId)],
  });
};

export const createActionItemService = async (v: Viewer, meetingId: string, data: TCreateActionItem) => {
  assertSecretary(v);
  const meeting = await db.query.meetings.findFirst({ where: eq(meetings.id, meetingId) });
  if (!meeting) throw new EventError("Meeting not found", 404);
  if (data.assigneeId) {
    const member = await db.query.members.findFirst({ where: eq(members.id, data.assigneeId) });
    if (!member) throw new EventError("Assignee not found", 404);
  }
  const [row] = await db.insert(actionItems).values({
    meetingId,
    task: data.task,
    assigneeId: data.assigneeId ?? null,
    dueAt: data.dueAt ?? null,
  }).returning();
  return row!;
};

export const updateActionItemService = async (v: Viewer, actionItemId: string, data: TUpdateActionItem) => {
  const before = await db.query.actionItems.findFirst({ where: eq(actionItems.id, actionItemId) });
  if (!before) throw new EventError("Action item not found", 404);
  const isAssignee = before.assigneeId === v.id;
  if (!isSecretary(v) && !isAssignee) throw new EventError("Not yours to change", 403);
  const [row] = await db.update(actionItems).set(data).where(eq(actionItems.id, actionItemId)).returning();
  return row!;
};

export const deleteActionItemService = async (v: Viewer, actionItemId: string) => {
  assertSecretary(v);
  const [row] = await db.delete(actionItems).where(eq(actionItems.id, actionItemId)).returning();
  if (!row) throw new EventError("Action item not found", 404);
  return { deleted: actionItemId };
};

export const createDecisionService = async (v: Viewer, data: TCreateDecision) => {
  assertSecretary(v);
  if (data.meetingId) {
    const meeting = await db.query.meetings.findFirst({ where: eq(meetings.id, data.meetingId) });
    if (!meeting) throw new EventError("Meeting not found", 404);
  }
  const [row] = await db.insert(decisions).values({
    meetingId: data.meetingId ?? null,
    decision: data.decision,
  }).returning();
  return row!;
};

export const listDecisionsService = async (v: Viewer, page: TPage) => {
  assertCousin(v);
  return db.query.decisions.findMany({
    where: page.before ? lt(decisions.createdAt, page.before) : undefined,
    with: { meeting: { columns: { id: true, title: true, heldAt: true } } },
    orderBy: [desc(decisions.createdAt)],
    limit: page.limit,
  });
};

export const deleteDecisionService = async (v: Viewer, decisionId: string) => {
  assertSecretary(v);
  const [row] = await db.delete(decisions).where(eq(decisions.id, decisionId)).returning();
  if (!row) throw new EventError("Decision not found", 404);
  return { deleted: decisionId };
};

export const listActionItemsService = async (v: Viewer, meetingId: string) => {
  assertCousin(v);
  const meeting = await db.query.meetings.findFirst({ where: eq(meetings.id, meetingId) });
  if (!meeting) throw new EventError("Meeting not found", 404);
  return db.query.actionItems.findMany({
    where: eq(actionItems.meetingId, meetingId),
    with: { assignee: { columns: person } },
    orderBy: [asc(actionItems.dueAt)],
  });
};