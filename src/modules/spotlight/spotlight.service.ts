// src/modules/Spotlight/spotlight.service.ts
import { createHash } from "crypto";
import { and, asc, desc, eq, inArray, isNull, lt, lte } from "drizzle-orm";
import db from "../../drizzle/db";
import { members, goals, posts, timeCapsules, type TSelectMembers } from "../../drizzle/schema";
import { getViewerService, listSkillsService, PersonalError } from "../Personal/personal.service";

// The controller keeps using the name SpotlightError
export { PersonalError as SpotlightError };

const WEEK = 7 * 86_400_000;
const KENYA = 3 * 3600_000;
const FIRST_MONDAY = Date.UTC(1970, 0, 5);

const live = and(eq(members.isActive, true), isNull(members.deletedAt));
const rank = (text: string) => createHash("sha256").update(text).digest("hex");

export type Spotlight = {
  weekOf: string;
  person: Pick<TSelectMembers, "id" | "fullName" | "nickname" | "avatarUrl" | "memberType" | "role" | "town" | "bio">;
  skills: { name: string; canTeach: boolean; description: string | null }[];
  goals: string[];
  facts: string[];
};

/** The same person for everyone, Monday to Sunday (Kenyan time). */
async function pickThisWeek() {
  const week = Math.floor((Date.now() + KENYA - FIRST_MONDAY) / WEEK);
  const monday = FIRST_MONDAY + week * WEEK;

  const idsWhere = (where: typeof live) =>
    db.select({ id: members.id }).from(members).where(where).orderBy(asc(members.id));

  // People who join mid-week wait until next week, so the pick doesn't jump
  let pool = await idsWhere(and(live, lte(members.createdAt, new Date(monday - KENYA))));
  if (!pool.length) pool = await idsWhere(live);
  if (!pool.length) throw new PersonalError("No members yet", 404);

  // Random order where everyone gets a turn, then it is shuffled again
  const cycle = Math.floor(week / pool.length);
  const order = pool.map((m) => m.id).sort((a, b) => rank(`${cycle}:${a}`).localeCompare(rank(`${cycle}:${b}`)));
  return { id: order[week % order.length]!, monday };
}

/** Everything friendly to share. Money, chats, Santa and emergency contacts are left out. */
const loadPerson = (id: string) =>
  db.query.members.findFirst({
    where: and(live, eq(members.id, id)),
    columns: {
      id: true, fullName: true, nickname: true, avatarUrl: true, memberType: true,
      role: true, town: true, bio: true, birthDate: true, createdAt: true,
    },
    with: {
      goalsAsMember: { where: eq(goals.isDone, true) },
      familyLinksAsMember: { with: { related: { columns: { fullName: true, nickname: true } } } },
      activityTeamAsMember: { with: { activity: { columns: { title: true } } } },
      // only capsules that have already opened
      timeCapsulesAsAuthor: {
        where: lt(timeCapsules.opensAt, new Date()),
        columns: { message: true },
        orderBy: [desc(timeCapsules.opensAt)],
        limit: 1,
      },
      playlistSongsAsAddedBy: { columns: { title: true, artist: true }, limit: 3 },
      postsAsAuthor: {
        where: and(isNull(posts.deletedAt), inArray(posts.type, ["recipe", "proverb", "memory"])),
        columns: { type: true, title: true },
        orderBy: [desc(posts.createdAt)],
        limit: 3,
      },
    },
  });

type Person = NonNullable<Awaited<ReturnType<typeof loadPerson>>>;

type Skills = Awaited<ReturnType<typeof listSkillsService>>;

function factsAbout(p: Person, theirSkills: Skills): string[] {
  const name = p.nickname || p.fullName;
  const facts: string[] = [];
  const list = (items: string[]) => items.join(", ");

  if (p.role !== "member") facts.push(`${name} serves as our ${p.role.replace(/_/g, " ")}.`);
  if (p.town) facts.push(`${name} lives in ${p.town}.`);
  if (p.birthDate) {
    // Day and month only, never the year
    facts.push(`Birthday: ${p.birthDate.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" })}.`);
  }
  facts.push(`With us since ${p.createdAt.getFullYear()}.`);

  if (theirSkills.length) facts.push(`Skills: ${list(theirSkills.map((s) => s.name))}.`);
  const teaches = theirSkills.filter((s) => s.canTeach).map((s) => s.name);
  if (teaches.length) facts.push(`Can teach you: ${list(teaches)}.`);
  if (p.goalsAsMember.length) facts.push(`Achieved: ${list(p.goalsAsMember.map((g) => g.title))}.`);

  for (const link of p.familyLinksAsMember) {
    facts.push(`${name}'s ${link.relation}: ${link.related.nickname || link.related.fullName}.`);
  }
  for (const duty of p.activityTeamAsMember) {
    facts.push(`Helped run ${duty.activity.title} (${duty.duty}).`);
  }
  if (p.playlistSongsAsAddedBy.length) {
    facts.push(`Songs they suggested: ${list(p.playlistSongsAsAddedBy.map((s) => (s.artist ? `${s.title} by ${s.artist}` : s.title)))}.`);
  }
  for (const capsule of p.timeCapsulesAsAuthor) {
    const text = capsule.message.length > 100 ? `${capsule.message.slice(0, 100)}…` : capsule.message;
    facts.push(`From their time capsule: “${text}”`);
  }
  for (const post of p.postsAsAuthor) {
    if (post.title) facts.push(`Shared a ${post.type}: ${post.title}.`);
  }
  return facts;
}

export const getPersonOfTheWeekService = async (viewerId: string): Promise<Spotlight> => {
  const viewer = await getViewerService(viewerId);

  const { id, monday } = await pickThisWeek();
  const p = await loadPerson(id);
  if (!p) throw new PersonalError("Member not found", 404);

  // Parents only see the basics, like the rest of the directory
  const basicOnly = viewer.memberType === "parent";
  const theirSkills = basicOnly ? [] : await listSkillsService(viewer, p.id);
  return {
    weekOf: new Date(monday).toISOString().slice(0, 10),
    person: {
      id: p.id,
      fullName: p.fullName,
      nickname: p.nickname,
      avatarUrl: p.avatarUrl,
      memberType: p.memberType,
      role: p.role,
      town: basicOnly ? null : p.town,
      bio: basicOnly ? null : p.bio,
    },
    // Empty lists mean this person has added none (or the viewer is a parent)
    skills: theirSkills.map((s) => ({ name: s.name, canTeach: s.canTeach, description: s.description })),
    goals: basicOnly ? [] : p.goalsAsMember.map((g) => g.title),
    facts: basicOnly ? [] : factsAbout(p, theirSkills),
  };
};