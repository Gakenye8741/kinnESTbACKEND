// santa.service.ts
import db, { dbDirect } from "../../drizzle/db";
import { and, asc, count, desc, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import {
  activities, rsvps, wishes, santaMatches, santaHints, members, notifications,
  type TSelectMembers, type TSelectActivities,
} from "../../drizzle/schema";
import { TAddWish, TCreateSanta, TUpdateSanta, TUpdateWish } from "../../validators/santa.validator";
import { drawSecretSanta, PastMatch } from "../../middleware/santa";


/* =========================================================
   TYPES, ERRORS, RULES
   ========================================================= */
export class SantaError extends Error {
  constructor(message: string, public readonly httpStatus = 400) {
    super(message);
    this.name = "SantaError";
  }
}
export type Viewer = Pick<TSelectMembers, "id" | "role" | "memberType">;
type Tx = Parameters<Parameters<typeof dbDirect.transaction>[0]>[0];

const isOrganiser = (v: Viewer) => v.role === "admin" || v.role === "organising_secretary";
const assertOrganiser = (v: Viewer) => {
  if (!isOrganiser(v)) throw new SantaError("Only the organisers can do that", 403);
};
const thisSanta = (id: string) => and(eq(activities.id, id), eq(activities.type, "secret_santa"));
const money = (n: number | null | undefined) => (n == null ? n : n.toFixed(2));

export const getViewerService = async (id: string): Promise<Viewer> => {
  const m = await db.query.members.findFirst({
    where: and(eq(members.id, id), eq(members.isActive, true), isNull(members.deletedAt)),
    columns: { id: true, role: true, memberType: true },
  });
  if (!m) throw new SantaError("Account is not active", 403);
  if (m.memberType !== "cousin") throw new SantaError("Secret Santa is for cousins only", 403);
  return m;
};

const getSanta = async (activityId: string): Promise<TSelectActivities> => {
  const row = await db.query.activities.findFirst({ where: thisSanta(activityId) });
  if (!row) throw new SantaError("Secret Santa not found", 404);
  return row;
};

/** Locks the activity row, so joining and drawing cannot happen at the same time. */
const lockSanta = async (tx: Tx, activityId: string) => {
  const [row] = await tx.select().from(activities).where(thisSanta(activityId)).for("update");
  if (!row) throw new SantaError("Secret Santa not found", 404);
  return row;
};
const assertPlanned = (a: TSelectActivities) => {
  if (a.status !== "planned") throw new SantaError("Names are already drawn or this Santa is over", 409);
};

const assertParticipant = async (activityId: string, memberId: string) => {
  const row = await db.query.rsvps.findFirst({
    where: and(eq(rsvps.activityId, activityId), eq(rsvps.memberId, memberId), eq(rsvps.status, "coming")),
  });
  if (!row) throw new SantaError("You are not part of this Secret Santa", 403);
};

/* =========================================================
   ACTIVITY
   ========================================================= */
export const createSantaService = async (v: Viewer, data: TCreateSanta) => {
  assertOrganiser(v);
  const year = data.exchangeDate.getUTCFullYear();
  return dbDirect.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(${year}, 1)`);
    const same = await tx.select({ startsAt: activities.startsAt }).from(activities)
      .where(and(eq(activities.type, "secret_santa"), ne(activities.status, "cancelled")));
    if (same.some((s) => s.startsAt?.getUTCFullYear() === year))
      throw new SantaError(`There is already a Secret Santa for ${year}`, 409);
    const [row] = await tx.insert(activities).values({
      type: "secret_santa", title: data.title, description: data.description,
      startsAt: data.exchangeDate, budget: money(data.budget), createdById: v.id,
    }).returning();
    return row;
  });
};

export const listSantasService = () =>
  db.query.activities.findMany({ where: eq(activities.type, "secret_santa"), orderBy: [desc(activities.startsAt)] });

export const getSantaService = async (v: Viewer, activityId: string) => {
  const activity = await getSanta(activityId);
  const people = await listParticipantsService(activityId);
  return { ...activity, participantCount: people.length, amTakingPart: people.some((p) => p.id === v.id) };
};

export const updateSantaService = async (v: Viewer, activityId: string, data: TUpdateSanta) => {
  assertOrganiser(v);
  return dbDirect.transaction(async (tx) => {
    assertPlanned(await lockSanta(tx, activityId));
    const { exchangeDate, budget, ...rest } = data;
    const [row] = await tx.update(activities)
      .set({ ...rest, startsAt: exchangeDate, budget: money(budget) })
      .where(eq(activities.id, activityId)).returning();
    return row;
  });
};

async function setStatus(v: Viewer, activityId: string, from: TSelectActivities["status"][], status: TSelectActivities["status"]) {
  assertOrganiser(v);
  const [row] = await db.update(activities).set({ status })
    .where(and(thisSanta(activityId), inArray(activities.status, from))).returning();
  if (!row) throw new SantaError("That is not possible at this stage", 409);
  return row;
}
export const closeSantaService = (v: Viewer, id: string) => setStatus(v, id, ["open"], "closed");
export const cancelSantaService = (v: Viewer, id: string) => setStatus(v, id, ["planned", "open"], "cancelled");

/* =========================================================
   PARTICIPANTS (cousins only)
   ========================================================= */
export const listParticipantsService = (activityId: string) =>
  db.select({ id: members.id, fullName: members.fullName, nickname: members.nickname, avatarUrl: members.avatarUrl })
    .from(rsvps).innerJoin(members, eq(rsvps.memberId, members.id))
    .where(and(eq(rsvps.activityId, activityId), eq(rsvps.status, "coming")))
    .orderBy(asc(members.fullName));

export const addParticipantsService = async (v: Viewer, activityId: string, memberIds: string[]) => {
  assertOrganiser(v);
  await dbDirect.transaction(async (tx) => {
    assertPlanned(await lockSanta(tx, activityId));
    const ok = await tx.select({ id: members.id }).from(members).where(and(
      inArray(members.id, memberIds), eq(members.memberType, "cousin"), eq(members.isActive, true), isNull(members.deletedAt)));
    if (ok.length !== memberIds.length) throw new SantaError("Only active cousins can take part");
    await tx.insert(rsvps).values(memberIds.map((memberId) => ({ activityId, memberId, status: "coming" as const })))
      .onConflictDoUpdate({ target: [rsvps.activityId, rsvps.memberId], set: { status: "coming" } });
  });
  return listParticipantsService(activityId);
};

export const removeParticipantService = async (v: Viewer, activityId: string, memberId: string) => {
  if (v.id !== memberId) assertOrganiser(v);
  await dbDirect.transaction(async (tx) => {
    assertPlanned(await lockSanta(tx, activityId));
    await tx.delete(wishes).where(and(eq(wishes.activityId, activityId), eq(wishes.memberId, memberId)));
    await tx.delete(rsvps).where(and(eq(rsvps.activityId, activityId), eq(rsvps.memberId, memberId)));
  });
};

/* =========================================================
   THE DRAW (once only, inside one transaction)
   ========================================================= */
export const drawSantaService = async (v: Viewer, activityId: string) => {
  assertOrganiser(v);
  return dbDirect.transaction(async (tx) => {
    assertPlanned(await lockSanta(tx, activityId));
    const [existing] = await tx.select({ total: count() }).from(santaMatches).where(eq(santaMatches.activityId, activityId));
    if (existing?.total) throw new SantaError("Names have already been drawn", 409);

    const people = await tx.select({ id: members.id }).from(rsvps).innerJoin(members, eq(rsvps.memberId, members.id))
      .where(and(eq(rsvps.activityId, activityId), eq(rsvps.status, "coming"),
        eq(members.memberType, "cousin"), eq(members.isActive, true), isNull(members.deletedAt)));
    if (people.length < 3) throw new SantaError("At least 3 cousins are needed");

    const past = await tx.select({
      giverId: santaMatches.giverId, receiverId: santaMatches.receiverId,
      startsAt: activities.startsAt, createdAt: activities.createdAt,
    }).from(santaMatches).innerJoin(activities, eq(santaMatches.activityId, activities.id))
      .where(and(eq(activities.type, "secret_santa"), inArray(activities.status, ["open", "closed"])));
    const history: PastMatch[] = past.map((p) => ({
      giverId: p.giverId, receiverId: p.receiverId, year: (p.startsAt ?? p.createdAt).getUTCFullYear(),
    }));

    const pairs = drawSecretSanta(people.map((p) => p.id), history);
    await tx.insert(santaMatches).values(pairs.map((m) => ({ activityId, ...m })));
    await tx.update(activities).set({ status: "open" }).where(eq(activities.id, activityId));
    await tx.insert(notifications).values(pairs.map((m) => ({
      memberId: m.giverId, message: "Secret Santa names are drawn. Open the app to see your person.", sendAt: new Date(),
    })));
    return { drawn: pairs.length }; // never return the pairs
  });
};

/* =========================================================
   MY MATCH (only ever your own)
   ========================================================= */
const matchWhereIAm = async (activityId: string, side: "giver" | "receiver", memberId: string) => {
  const a = await getSanta(activityId);
  if (a.status !== "open" && a.status !== "closed") throw new SantaError("Names are not available", 409);
  const column = side === "giver" ? santaMatches.giverId : santaMatches.receiverId;
  const match = await db.query.santaMatches.findFirst({
    where: and(eq(santaMatches.activityId, activityId), eq(column, memberId)),
  });
  if (!match) throw new SantaError("You are not part of this draw", 404);
  return { activity: a, match };
};

export const getMyMatchService = async (v: Viewer, activityId: string) => {
  const { activity, match } = await matchWhereIAm(activityId, "giver", v.id);
  const person = await db.query.members.findFirst({
    where: eq(members.id, match.receiverId),
    columns: { id: true, fullName: true, nickname: true, avatarUrl: true, town: true },
  });
  const list = await listWishes(activityId, match.receiverId);
  return { person, wishes: list, budget: activity.budget, exchangeDate: activity.startsAt };
};

/* =========================================================
   WISHES
   ========================================================= */
const listWishes = (activityId: string, memberId: string) =>
  db.query.wishes.findMany({
    where: and(eq(wishes.activityId, activityId), eq(wishes.memberId, memberId)),
    orderBy: [asc(wishes.createdAt)],
  });

const assertWishesOpen = async (activityId: string, memberId: string) => {
  const a = await getSanta(activityId);
  if (a.status !== "planned" && a.status !== "open") throw new SantaError("Wishlists are closed", 409);
  await assertParticipant(activityId, memberId);
  return a;
};
const checkBudget = (a: TSelectActivities, value?: number | null) => {
  if (value != null && a.budget != null && value > Number(a.budget))
    throw new SantaError(`Keep each wish within KSh ${a.budget}`);
};
const myWish = (v: Viewer, activityId: string, wishId: string) =>
  and(eq(wishes.id, wishId), eq(wishes.activityId, activityId), eq(wishes.memberId, v.id));

export const listMyWishesService = (v: Viewer, activityId: string) => listWishes(activityId, v.id);

export const addWishService = async (v: Viewer, activityId: string, data: TAddWish) => {
  checkBudget(await assertWishesOpen(activityId, v.id), data.price);
  if ((await listWishes(activityId, v.id)).length >= 10) throw new SantaError("You can add up to 10 wishes");
  const [row] = await db.insert(wishes).values({ ...data, price: money(data.price), activityId, memberId: v.id }).returning();
  return row;
};
export const updateWishService = async (v: Viewer, activityId: string, wishId: string, data: TUpdateWish) => {
  checkBudget(await assertWishesOpen(activityId, v.id), data.price);
  const [row] = await db.update(wishes).set({ ...data, price: money(data.price) })
    .where(myWish(v, activityId, wishId)).returning();
  if (!row) throw new SantaError("Wish not found", 404);
  return row;
};
export const deleteWishService = async (v: Viewer, activityId: string, wishId: string) => {
  await assertWishesOpen(activityId, v.id);
  const [row] = await db.delete(wishes).where(myWish(v, activityId, wishId)).returning();
  if (!row) throw new SantaError("Wish not found", 404);
};

/* =========================================================
   ANONYMOUS HINTS
   "my-person": I am the Santa.  "my-santa": I am the receiver.
   Neither ever returns a match, giver or receiver ID.
   ========================================================= */
const listHints = (matchId: string) =>
  db.select({ id: santaHints.id, fromSanta: santaHints.fromSanta, body: santaHints.body, createdAt: santaHints.createdAt })
    .from(santaHints).where(eq(santaHints.matchId, matchId)).orderBy(asc(santaHints.createdAt));

export const listHintsService = async (v: Viewer, activityId: string, side: "giver" | "receiver") =>
  listHints((await matchWhereIAm(activityId, side, v.id)).match.id);

export const sendHintService = async (v: Viewer, activityId: string, side: "giver" | "receiver", body: string) => {
  const { activity, match } = await matchWhereIAm(activityId, side, v.id);
  if (activity.status !== "open") throw new SantaError("Messages are closed", 409);
  const fromSanta = side === "giver";
  await db.insert(santaHints).values({ matchId: match.id, fromSanta, body });
  await db.insert(notifications).values({
    memberId: fromSanta ? match.receiverId : match.giverId,
    message: fromSanta ? "Your Secret Santa sent you a message." : "Your Secret Santa person replied.",
    sendAt: new Date(),
  });
  return listHints(match.id);
};