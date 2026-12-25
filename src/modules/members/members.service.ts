// src/services/members.service.ts
import db, { dbDirect } from "../../drizzle/db";
import { and, or, eq, ne, asc, desc, ilike, isNull, isNotNull, count, inArray } from "drizzle-orm";
import {
  TSelectMembers, TInsertMembers, TSelectFamilyLinks, TInsertFamilyLinks,
  TSelectEmergencyContacts, TInsertEmergencyContacts, TSelectSkills, TInsertSkills,
  TSelectGoals, TInsertGoals,
  members, familyLinks, emergencyContacts, skills, goals, invites,
} from "../../drizzle/schema";

/* ========== TYPES, ERRORS, RULES ========== */
export type Viewer = Pick<TSelectMembers, "id" | "role" | "memberType">;
type Role = TSelectMembers["role"];
type MemberType = TSelectMembers["memberType"];
type Page = { limit?: number; offset?: number };
type ProfileValues = Partial<Pick<TInsertMembers,
  "fullName" | "nickname" | "email" | "avatarUrl" | "bio" | "town" | "birthDate" | "lowDataMode">>;

export class MemberError extends Error {
  constructor(message: string, public readonly httpStatus = 400) {
    super(message);
    this.name = "MemberError";
  }
}

const EMERGENCY_ROLES: Role[] = ["admin", "organising_secretary", "welfare_officer"];
export const isParent = (v: Viewer) => v.memberType === "parent";
const isAdmin = (v: Viewer) => v.role === "admin";
function assertCousin(v: Viewer) {
  if (isParent(v)) throw new MemberError("Parents cannot do that", 403);
}
function assertSelfOrAdmin(v: Viewer, memberId: string) {
  if (v.id !== memberId && !isAdmin(v)) throw new MemberError("Not allowed", 403);
}
function found<T>(row: T | undefined, what = "Member"): T {
  if (!row) throw new MemberError(`${what} not found`, 404);
  return row;
}

/** Column sets: never select passwordHash for another person. */
const basic = { id: true, fullName: true, nickname: true, avatarUrl: true, memberType: true, role: true } as const;
const full = { ...basic, phone: true, email: true, town: true, bio: true, birthDate: true, createdAt: true } as const;
const columnsFor = (v: Viewer) => (isParent(v) ? basic : full);
const live = and(eq(members.isActive, true), isNull(members.deletedAt));
const paging = ({ limit = 30, offset = 0 }: Page) => ({ limit: Math.min(limit, 100), offset });

/* ========== 1. DIRECTORY ========== */
export const listMembersService = (v: Viewer, page: Page = {}) =>
  db.query.members.findMany({ where: live, columns: columnsFor(v), orderBy: [asc(members.fullName)], ...paging(page) });

export const listCousinsService = (v: Viewer, page: Page = {}) =>
  db.query.members.findMany({ where: and(live, eq(members.memberType, "cousin")), columns: columnsFor(v), orderBy: [asc(members.fullName)], ...paging(page) });

export const listParentsService = (v: Viewer) =>
  db.query.members.findMany({ where: and(live, eq(members.memberType, "parent")), columns: columnsFor(v), orderBy: [asc(members.fullName)] });

export const listLeadersService = (v: Viewer) =>
  db.query.members.findMany({ where: and(live, ne(members.role, "member")), columns: columnsFor(v), orderBy: [asc(members.role)] });

export const listMembersByRoleService = (v: Viewer, role: Role) =>
  db.query.members.findMany({ where: and(live, eq(members.role, role)), columns: columnsFor(v) });

export const listMembersByTownService = (v: Viewer, town: string) => {
  assertCousin(v);
  return db.query.members.findMany({ where: and(live, eq(members.town, town)), columns: full });
};

export const searchMembersService = (v: Viewer, term: string, page: Page = {}) => {
  const q = `%${term.replace(/[\\%_]/g, "\\$&")}%`;
  return db.query.members.findMany({ where: and(live, or(ilike(members.fullName, q), ilike(members.nickname, q))), columns: columnsFor(v), ...paging(page) });
};

export const listNewestMembersService = (v: Viewer, limit = 5) =>
  db.query.members.findMany({ where: live, columns: columnsFor(v), orderBy: [desc(members.createdAt)], limit });

export const countMembersService = async (memberType?: MemberType) => {
  const [row] = await db.select({ total: count() }).from(members)
    .where(and(live, memberType ? eq(members.memberType, memberType) : undefined));
  return row?.total ?? 0;
};

/* ========== 2. PROFILES ========== */
export const getMemberProfileService = async (v: Viewer, memberId: string) =>
  found(await db.query.members.findFirst({ where: and(live, eq(members.id, memberId)), columns: columnsFor(v) }));

export const getMyProfileService = async (v: Viewer) =>
  found(await db.query.members.findFirst({ where: eq(members.id, v.id), columns: { passwordHash: false } }));

/** One call using the relations: profile, family, skills and goals. */
export const getMemberOverviewService = async (v: Viewer, memberId: string) => {
  const profile = await getMemberProfileService(v, memberId);
  if (isParent(v)) return profile;
  const extra = await db.query.members.findFirst({
    where: eq(members.id, memberId),
    columns: { id: true },
    with: {
      familyLinksAsMember: { with: { related: { columns: basic } } },
      skillsAsMember: true,
      goalsAsMember: true,
    },
  });
  return { ...profile, ...extra };
};

export const updateMyProfileService = async (v: Viewer, values: ProfileValues) => {
  const [row] = await db.update(members).set(values).where(eq(members.id, v.id)).returning({ id: members.id });
  found(row);
  return getMyProfileService(v);
};
export const updateAvatarService = (v: Viewer, avatarUrl: string | null) => updateMyProfileService(v, { avatarUrl });
export const setLowDataModeService = (v: Viewer, lowDataMode: boolean) => updateMyProfileService(v, { lowDataMode });

/* ========== 3. BIRTHDAYS (Kenyan date) ========== */
export const listUpcomingBirthdaysService = async (v: Viewer, days = 30) => {
  const rows = await db.query.members.findMany({
    where: and(live, isNotNull(members.birthDate)),
    columns: { id: true, fullName: true, nickname: true, avatarUrl: true, birthDate: true },
  });
  const now = new Date(Date.now() + 3 * 3600_000);
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return rows
    .map(({ birthDate, ...m }) => {
      const b = birthDate!;
      let next = Date.UTC(now.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate());
      if (next < today) next = Date.UTC(now.getUTCFullYear() + 1, b.getUTCMonth(), b.getUTCDate());
      // parents see day and month only, never the birth year
      return { ...m, month: b.getUTCMonth() + 1, day: b.getUTCDate(), inDays: Math.round((next - today) / 86_400_000), birthDate: isParent(v) ? null : b };
    })
    .filter((m) => m.inDays <= days)
    .sort((a, b) => a.inDays - b.inDays);
};
export const listTodaysBirthdaysService = (v: Viewer) => listUpcomingBirthdaysService(v, 0);
export const listThisWeeksBirthdaysService = (v: Viewer) => listUpcomingBirthdaysService(v, 7);

/* ========== 4. FAMILY LINKS (relatedId is the <relation> of memberId) ========== */
export const listFamilyLinksService = (v: Viewer, memberId: string) => {
  assertCousin(v);
  return db.query.familyLinks.findMany({ where: eq(familyLinks.memberId, memberId), with: { related: { columns: basic } } });
};
export const listLinksToMemberService = (v: Viewer, memberId: string) => {
  assertCousin(v);
  return db.query.familyLinks.findMany({ where: eq(familyLinks.relatedId, memberId), with: { member: { columns: basic } } });
};
export const getFamilyTreeService = (v: Viewer) => {
  assertCousin(v);
  return db.query.familyLinks.findMany({ with: { member: { columns: basic }, related: { columns: basic } } });
};
export const addFamilyLinkService = async (v: Viewer, link: TInsertFamilyLinks): Promise<TSelectFamilyLinks> => {
  assertCousin(v);
  assertSelfOrAdmin(v, link.memberId);
  if (link.memberId === link.relatedId) throw new MemberError("Cannot link a member to themselves");
  await getMemberProfileService(v, link.relatedId);
  const [row] = await db.insert(familyLinks).values(link).onConflictDoNothing().returning();
  if (!row) throw new MemberError("These two are already linked", 409);
  return row;
};
const linkWhere = (memberId: string, relatedId: string) =>
  and(eq(familyLinks.memberId, memberId), eq(familyLinks.relatedId, relatedId));
export const updateFamilyLinkService = async (v: Viewer, memberId: string, relatedId: string, values: Partial<Pick<TInsertFamilyLinks, "relation" | "note">>) => {
  assertCousin(v);
  assertSelfOrAdmin(v, memberId);
  const [row] = await db.update(familyLinks).set(values).where(linkWhere(memberId, relatedId)).returning();
  return found(row, "Family link");
};
export const removeFamilyLinkService = async (v: Viewer, memberId: string, relatedId: string) => {
  assertCousin(v);
  assertSelfOrAdmin(v, memberId);
  const [row] = await db.delete(familyLinks).where(linkWhere(memberId, relatedId)).returning();
  return found(row, "Family link");
};

/* ========== 5. EMERGENCY CONTACTS ========== */
export const listMyEmergencyContactsService = (v: Viewer): Promise<TSelectEmergencyContacts[]> =>
  db.select().from(emergencyContacts).where(eq(emergencyContacts.memberId, v.id));

export const listMemberEmergencyContactsService = (v: Viewer, memberId: string) => {
  if (v.id !== memberId && (isParent(v) || !EMERGENCY_ROLES.includes(v.role))) throw new MemberError("Not allowed", 403);
  return db.select().from(emergencyContacts).where(eq(emergencyContacts.memberId, memberId));
};
export const addEmergencyContactService = async (v: Viewer, values: Omit<TInsertEmergencyContacts, "id" | "memberId">) => {
  const [row] = await db.insert(emergencyContacts).values({ ...values, memberId: v.id }).returning();
  return found(row, "Contact");
};
const myContact = (v: Viewer, id: string) => and(eq(emergencyContacts.id, id), eq(emergencyContacts.memberId, v.id));
export const updateEmergencyContactService = async (v: Viewer, id: string, values: Partial<Pick<TInsertEmergencyContacts, "name" | "phone" | "relation">>) => {
  const [row] = await db.update(emergencyContacts).set(values).where(myContact(v, id)).returning();
  return found(row, "Contact");
};
export const removeEmergencyContactService = async (v: Viewer, id: string) => {
  const [row] = await db.delete(emergencyContacts).where(myContact(v, id)).returning();
  return found(row, "Contact");
};

/* ========== 6. SKILLS ========== */
export const listMemberSkillsService = (v: Viewer, memberId: string): Promise<TSelectSkills[]> => {
  assertCousin(v);
  return db.select().from(skills).where(eq(skills.memberId, memberId));
};
export const listTeachableSkillsService = (v: Viewer) => {
  assertCousin(v);
  return db.query.skills.findMany({ where: eq(skills.canTeach, true), with: { member: { columns: basic } } });
};
export const addSkillService = async (v: Viewer, values: Omit<TInsertSkills, "id" | "memberId">) => {
  assertCousin(v);
  const [row] = await db.insert(skills).values({ ...values, memberId: v.id }).returning();
  return found(row, "Skill");
};
const mySkill = (v: Viewer, id: string) => and(eq(skills.id, id), eq(skills.memberId, v.id));
export const updateSkillService = async (v: Viewer, id: string, values: Partial<Pick<TInsertSkills, "name" | "canTeach" | "description">>) => {
  assertCousin(v);
  const [row] = await db.update(skills).set(values).where(mySkill(v, id)).returning();
  return found(row, "Skill");
};
export const removeSkillService = async (v: Viewer, id: string) => {
  assertCousin(v);
  const [row] = await db.delete(skills).where(mySkill(v, id)).returning();
  return found(row, "Skill");
};

/* ========== 7. GOALS & BUDDIES ========== */
export const listMyGoalsService = (v: Viewer) => {
  assertCousin(v);
  return db.query.goals.findMany({ where: eq(goals.memberId, v.id), with: { buddy: { columns: basic } } });
};
export const listBuddyGoalsService = (v: Viewer) => {
  assertCousin(v);
  return db.query.goals.findMany({ where: eq(goals.buddyId, v.id), with: { member: { columns: basic } } });
};
export const addGoalService = async (v: Viewer, values: Pick<TInsertGoals, "title" | "description" | "targetAt">): Promise<TSelectGoals> => {
  assertCousin(v);
  const [row] = await db.insert(goals).values({ ...values, memberId: v.id }).returning();
  return found(row, "Goal");
};
const myGoal = (v: Viewer, id: string) => and(eq(goals.id, id), eq(goals.memberId, v.id));
async function changeGoal(v: Viewer, id: string, values: Partial<TInsertGoals>) {
  assertCousin(v);
  const [row] = await db.update(goals).set(values).where(myGoal(v, id)).returning();
  return found(row, "Goal");
}
export const updateGoalService = (v: Viewer, id: string, values: Partial<Pick<TInsertGoals, "title" | "description" | "targetAt">>) => changeGoal(v, id, values);
export const completeGoalService = (v: Viewer, id: string) => changeGoal(v, id, { isDone: true });
export const setGoalBuddyService = async (v: Viewer, id: string, buddyId: string | null) => {
  if (buddyId) {
    const buddy = await getMemberProfileService(v, buddyId);
    if (buddyId === v.id || buddy.memberType !== "cousin") throw new MemberError("Choose another cousin");
  }
  return changeGoal(v, id, { buddyId });
};
export const removeGoalService = async (v: Viewer, id: string) => {
  assertCousin(v);
  const [row] = await db.delete(goals).where(myGoal(v, id)).returning();
  return found(row, "Goal");
};

/* ========== 8. ADMIN ========== */
function assertAdmin(v: Viewer) {
  if (!isAdmin(v)) throw new MemberError("Admins only", 403);
}
async function adminUpdate(v: Viewer, memberId: string, values: Partial<TInsertMembers>) {
  assertAdmin(v);
  if (v.id === memberId) throw new MemberError("You cannot change your own access");
  // returns safe columns only
  const [row] = await db.update(members).set(values).where(eq(members.id, memberId))
    .returning({ id: members.id, fullName: members.fullName, role: members.role, memberType: members.memberType, isActive: members.isActive });
  return found(row);
}
export const changeMemberRoleService = (v: Viewer, memberId: string, role: Role) => adminUpdate(v, memberId, { role });
export const changeMemberTypeService = (v: Viewer, memberId: string, memberType: MemberType) => adminUpdate(v, memberId, { memberType, role: "member" });
export const deactivateMemberService = (v: Viewer, memberId: string) => adminUpdate(v, memberId, { isActive: false });
export const reactivateMemberService = (v: Viewer, memberId: string) => adminUpdate(v, memberId, { isActive: true, deletedAt: null });
export const softDeleteMemberService = (v: Viewer, memberId: string) => adminUpdate(v, memberId, { isActive: false, deletedAt: new Date() });

export const listInactiveMembersService = (v: Viewer) => {
  assertAdmin(v);
  return db.query.members.findMany({ where: eq(members.isActive, false), columns: full });
};
export const listPendingInvitesService = (v: Viewer) => {
  assertAdmin(v);
  return db.query.invites.findMany({ where: isNull(invites.usedAt), columns: { codeHash: false }, orderBy: [desc(invites.createdAt)] });
};
export const cancelInviteService = async (v: Viewer, inviteId: string) => {
  assertAdmin(v);
  const [row] = await db.delete(invites).where(and(eq(invites.id, inviteId), isNull(invites.usedAt))).returning({ id: invites.id });
  return found(row, "Invite");
};

/** Hand a role to someone else in one step, e.g. after elections. */
export const transferLeaderRoleService = async (v: Viewer, role: Exclude<Role, "member" | "admin">, toMemberId: string) => {
  assertAdmin(v);
  return dbDirect.transaction(async (tx) => {
    await tx.update(members).set({ role: "member" }).where(eq(members.role, role));
    const [row] = await tx.update(members).set({ role })
      .where(and(live, eq(members.id, toMemberId), eq(members.memberType, "cousin"), inArray(members.role, ["member"])))
      .returning({ id: members.id, role: members.role });
    return found(row, "Eligible cousin");
  });
};