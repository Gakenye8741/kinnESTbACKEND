// src/controllers/members.controller.ts
import { Request, RequestHandler, Response } from "express";
import {
  MemberError,
  type Viewer,
  addEmergencyContactService,
  addFamilyLinkService,
  addGoalService,
  addSkillService,
  cancelInviteService,
  changeMemberRoleService,
  changeMemberTypeService,
  completeGoalService,
  countMembersService,
  deactivateMemberService,
  getFamilyTreeService,
  getMemberOverviewService,
  getMemberProfileService,
  getMyProfileService,
  listBuddyGoalsService,
  listCousinsService,
  listFamilyLinksService,
  listInactiveMembersService,
  listLeadersService,
  listLinksToMemberService,
  listMemberEmergencyContactsService,
  listMemberSkillsService,
  listMembersByRoleService,
  listMembersByTownService,
  listMembersService,
  listMyEmergencyContactsService,
  listMyGoalsService,
  listNewestMembersService,
  listParentsService,
  listPendingInvitesService,
  listTeachableSkillsService,
  listThisWeeksBirthdaysService,
  listTodaysBirthdaysService,
  listUpcomingBirthdaysService,
  reactivateMemberService,
  removeEmergencyContactService,
  removeFamilyLinkService,
  removeGoalService,
  removeSkillService,
  searchMembersService,
  setGoalBuddyService,
  setLowDataModeService,
  softDeleteMemberService,
  transferLeaderRoleService,
  updateAvatarService,
  updateEmergencyContactService,
  updateFamilyLinkService,
  updateGoalService,
  updateMyProfileService,
  updateSkillService,
} from "./members.service";
import {
  addEmergencyContactValidator,
  addFamilyLinkValidator,
  addGoalValidator,
  addSkillValidator,
  avatarValidator,
  birthdayQueryValidator,
  changeMemberTypeValidator,
  changeRoleValidator,
  countQueryValidator,
  familyLinkParamValidator,
  goalBuddyValidator,
  idParamValidator,
  lowDataModeValidator,
  memberIdParamValidator,
  pageQueryValidator,
  roleParamValidator,
  searchQueryValidator,
  townParamValidator,
  transferRoleValidator,
  updateEmergencyContactValidator,
  updateFamilyLinkValidator,
  updateGoalValidator,
  updateProfileValidator,
  updateSkillValidator,
} from "../../validators/members.validator";

/* =========================================================
   UTILS
   ========================================================= */
/** Reads role and member type from the database, never from the request. */
const getViewer = async (req: Request): Promise<Viewer> => {
  const { id, role, memberType, isActive } = await getMyProfileService({ id: req.member!.id } as Viewer);
  if (!isActive) throw new MemberError("Account is not active", 403);
  return { id, role, memberType };
};

const sendError = (res: Response, err: unknown): void => {
  if (err instanceof MemberError)
    return void res.status(err.httpStatus).json({ error: err.message });
  const e = err as { code?: string; cause?: { code?: string } } | null;
  if (e?.code === "23505" || e?.cause?.code === "23505")
    return void res.status(409).json({ error: "That value is already in use." });
  console.error("[MEMBERS UNHANDLED]", err);
  res.status(500).json({ error: "Something went wrong. Please try again." });
};

/* =========================================================
   DIRECTORY
   ========================================================= */
export const listMembers: RequestHandler = async (req, res) => {
  try {
    const parsed = pageQueryValidator.safeParse(req.query);
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const page = parsed.data;

    const viewer = await getViewer(req);
    res.json({ members: await listMembersService(viewer, page) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listCousins: RequestHandler = async (req, res) => {
  try {
    const parsed = pageQueryValidator.safeParse(req.query);
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const page = parsed.data;

    const viewer = await getViewer(req);
    res.json({ members: await listCousinsService(viewer, page) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listParents: RequestHandler = async (req, res) => {
  try {
    const viewer = await getViewer(req);
    res.json({ members: await listParentsService(viewer) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listLeaders: RequestHandler = async (req, res) => {
  try {
    const viewer = await getViewer(req);
    res.json({ members: await listLeadersService(viewer) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listMembersByRole: RequestHandler = async (req, res) => {
  try {
    const parsed = roleParamValidator.safeParse(req.params);
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const { role } = parsed.data;

    const viewer = await getViewer(req);
    res.json({ members: await listMembersByRoleService(viewer, role) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listMembersByTown: RequestHandler = async (req, res) => {
  try {
    const parsed = townParamValidator.safeParse(req.params);
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const { town } = parsed.data;

    const viewer = await getViewer(req);
    res.json({ members: await listMembersByTownService(viewer, town) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const searchMembers: RequestHandler = async (req, res) => {
  try {
    const parsed = searchQueryValidator.safeParse(req.query);
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const { term, ...page } = parsed.data;

    const viewer = await getViewer(req);
    res.json({ members: await searchMembersService(viewer, term, page) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listNewestMembers: RequestHandler = async (req, res) => {
  try {
    const parsed = pageQueryValidator.safeParse(req.query);
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const { limit } = parsed.data;

    const viewer = await getViewer(req);
    res.json({ members: await listNewestMembersService(viewer, Math.min(limit, 20)) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const countMembers: RequestHandler = async (req, res) => {
  try {
    const parsed = countQueryValidator.safeParse(req.query);
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const { memberType } = parsed.data;

    res.json({ total: await countMembersService(memberType) });
  } catch (err) {
    return sendError(res, err);
  }
};

/* =========================================================
   PROFILES
   ========================================================= */
export const getMemberProfile: RequestHandler = async (req, res) => {
  try {
    const parsed = idParamValidator.safeParse(req.params);
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const { id } = parsed.data;

    const viewer = await getViewer(req);
    res.json({ member: await getMemberProfileService(viewer, id) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const getMyProfile: RequestHandler = async (req, res) => {
  try {
    const viewer = await getViewer(req);
    res.json({ member: await getMyProfileService(viewer) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const getMemberOverview: RequestHandler = async (req, res) => {
  try {
    const parsed = idParamValidator.safeParse(req.params);
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const { id } = parsed.data;

    const viewer = await getViewer(req);
    res.json({ member: await getMemberOverviewService(viewer, id) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const updateMyProfile: RequestHandler = async (req, res) => {
  try {
    const parsed = updateProfileValidator.safeParse(req.body ?? {});
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const data = parsed.data;

    const viewer = await getViewer(req);
    res.json({ member: await updateMyProfileService(viewer, data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const updateAvatar: RequestHandler = async (req, res) => {
  try {
    const parsed = avatarValidator.safeParse(req.body ?? {});
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const { avatarUrl } = parsed.data;

    const viewer = await getViewer(req);
    res.json({ member: await updateAvatarService(viewer, avatarUrl) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const setLowDataMode: RequestHandler = async (req, res) => {
  try {
    const parsed = lowDataModeValidator.safeParse(req.body ?? {});
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const { lowDataMode } = parsed.data;

    const viewer = await getViewer(req);
    res.json({ member: await setLowDataModeService(viewer, lowDataMode) });
  } catch (err) {
    return sendError(res, err);
  }
};

/* =========================================================
   BIRTHDAYS
   ========================================================= */
export const listUpcomingBirthdays: RequestHandler = async (req, res) => {
  try {
    const parsed = birthdayQueryValidator.safeParse(req.query);
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const { days } = parsed.data;

    const viewer = await getViewer(req);
    res.json({ birthdays: await listUpcomingBirthdaysService(viewer, days) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listTodaysBirthdays: RequestHandler = async (req, res) => {
  try {
    const viewer = await getViewer(req);
    res.json({ birthdays: await listTodaysBirthdaysService(viewer) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listThisWeeksBirthdays: RequestHandler = async (req, res) => {
  try {
    const viewer = await getViewer(req);
    res.json({ birthdays: await listThisWeeksBirthdaysService(viewer) });
  } catch (err) {
    return sendError(res, err);
  }
};

/* =========================================================
   FAMILY LINKS
   ========================================================= */
export const listFamilyLinks: RequestHandler = async (req, res) => {
  try {
    const parsed = memberIdParamValidator.safeParse(req.params);
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const { memberId } = parsed.data;

    const viewer = await getViewer(req);
    res.json({ links: await listFamilyLinksService(viewer, memberId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listLinksToMember: RequestHandler = async (req, res) => {
  try {
    const parsed = memberIdParamValidator.safeParse(req.params);
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const { memberId } = parsed.data;

    const viewer = await getViewer(req);
    res.json({ links: await listLinksToMemberService(viewer, memberId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const getFamilyTree: RequestHandler = async (req, res) => {
  try {
    const viewer = await getViewer(req);
    res.json({ links: await getFamilyTreeService(viewer) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const addFamilyLink: RequestHandler = async (req, res) => {
  try {
    const parsed = addFamilyLinkValidator.safeParse(req.body ?? {});
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const data = parsed.data;

    const viewer = await getViewer(req);
    res.status(201).json({ link: await addFamilyLinkService(viewer, data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const updateFamilyLink: RequestHandler = async (req, res) => {
  try {
    const parsedParams = familyLinkParamValidator.safeParse(req.params);
    if (!parsedParams.success) return void res.status(400).json({ error: parsedParams.error.issues });
    const { memberId, relatedId } = parsedParams.data;

    const parsedBody = updateFamilyLinkValidator.safeParse(req.body ?? {});
    if (!parsedBody.success) return void res.status(400).json({ error: parsedBody.error.issues });
    const data = parsedBody.data;

    const viewer = await getViewer(req);
    res.json({ link: await updateFamilyLinkService(viewer, memberId, relatedId, data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const removeFamilyLink: RequestHandler = async (req, res) => {
  try {
    const parsed = familyLinkParamValidator.safeParse(req.params);
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const { memberId, relatedId } = parsed.data;

    const viewer = await getViewer(req);
    await removeFamilyLinkService(viewer, memberId, relatedId);
    res.json({ message: "Removed." });
  } catch (err) {
    return sendError(res, err);
  }
};

/* =========================================================
   EMERGENCY CONTACTS
   ========================================================= */
export const listMyEmergencyContacts: RequestHandler = async (req, res) => {
  try {
    const viewer = await getViewer(req);
    res.json({ contacts: await listMyEmergencyContactsService(viewer) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listMemberEmergencyContacts: RequestHandler = async (req, res) => {
  try {
    const parsed = memberIdParamValidator.safeParse(req.params);
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const { memberId } = parsed.data;

    const viewer = await getViewer(req);
    res.json({ contacts: await listMemberEmergencyContactsService(viewer, memberId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const addEmergencyContact: RequestHandler = async (req, res) => {
  try {
    const parsed = addEmergencyContactValidator.safeParse(req.body ?? {});
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const data = parsed.data;

    const viewer = await getViewer(req);
    res.status(201).json({ contact: await addEmergencyContactService(viewer, data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const updateEmergencyContact: RequestHandler = async (req, res) => {
  try {
    const parsedParams = idParamValidator.safeParse(req.params);
    if (!parsedParams.success) return void res.status(400).json({ error: parsedParams.error.issues });
    const { id } = parsedParams.data;

    const parsedBody = updateEmergencyContactValidator.safeParse(req.body ?? {});
    if (!parsedBody.success) return void res.status(400).json({ error: parsedBody.error.issues });
    const data = parsedBody.data;

    const viewer = await getViewer(req);
    res.json({ contact: await updateEmergencyContactService(viewer, id, data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const removeEmergencyContact: RequestHandler = async (req, res) => {
  try {
    const parsed = idParamValidator.safeParse(req.params);
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const { id } = parsed.data;

    const viewer = await getViewer(req);
    await removeEmergencyContactService(viewer, id);
    res.json({ message: "Removed." });
  } catch (err) {
    return sendError(res, err);
  }
};

/* =========================================================
   SKILLS
   ========================================================= */
export const listMemberSkills: RequestHandler = async (req, res) => {
  try {
    const parsed = memberIdParamValidator.safeParse(req.params);
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const { memberId } = parsed.data;

    const viewer = await getViewer(req);
    res.json({ skills: await listMemberSkillsService(viewer, memberId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listTeachableSkills: RequestHandler = async (req, res) => {
  try {
    const viewer = await getViewer(req);
    res.json({ skills: await listTeachableSkillsService(viewer) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const addSkill: RequestHandler = async (req, res) => {
  try {
    const parsed = addSkillValidator.safeParse(req.body ?? {});
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const data = parsed.data;

    const viewer = await getViewer(req);
    res.status(201).json({ skill: await addSkillService(viewer, data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const updateSkill: RequestHandler = async (req, res) => {
  try {
    const parsedParams = idParamValidator.safeParse(req.params);
    if (!parsedParams.success) return void res.status(400).json({ error: parsedParams.error.issues });
    const { id } = parsedParams.data;

    const parsedBody = updateSkillValidator.safeParse(req.body ?? {});
    if (!parsedBody.success) return void res.status(400).json({ error: parsedBody.error.issues });
    const data = parsedBody.data;

    const viewer = await getViewer(req);
    res.json({ skill: await updateSkillService(viewer, id, data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const removeSkill: RequestHandler = async (req, res) => {
  try {
    const parsed = idParamValidator.safeParse(req.params);
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const { id } = parsed.data;

    const viewer = await getViewer(req);
    await removeSkillService(viewer, id);
    res.json({ message: "Removed." });
  } catch (err) {
    return sendError(res, err);
  }
};

/* =========================================================
   GOALS
   ========================================================= */
export const listMyGoals: RequestHandler = async (req, res) => {
  try {
    const viewer = await getViewer(req);
    res.json({ goals: await listMyGoalsService(viewer) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listBuddyGoals: RequestHandler = async (req, res) => {
  try {
    const viewer = await getViewer(req);
    res.json({ goals: await listBuddyGoalsService(viewer) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const addGoal: RequestHandler = async (req, res) => {
  try {
    const parsed = addGoalValidator.safeParse(req.body ?? {});
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const data = parsed.data;

    const viewer = await getViewer(req);
    res.status(201).json({ goal: await addGoalService(viewer, data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const updateGoal: RequestHandler = async (req, res) => {
  try {
    const parsedParams = idParamValidator.safeParse(req.params);
    if (!parsedParams.success) return void res.status(400).json({ error: parsedParams.error.issues });
    const { id } = parsedParams.data;

    const parsedBody = updateGoalValidator.safeParse(req.body ?? {});
    if (!parsedBody.success) return void res.status(400).json({ error: parsedBody.error.issues });
    const data = parsedBody.data;

    const viewer = await getViewer(req);
    res.json({ goal: await updateGoalService(viewer, id, data) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const completeGoal: RequestHandler = async (req, res) => {
  try {
    const parsed = idParamValidator.safeParse(req.params);
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const { id } = parsed.data;

    const viewer = await getViewer(req);
    res.json({ goal: await completeGoalService(viewer, id) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const setGoalBuddy: RequestHandler = async (req, res) => {
  try {
    const parsedParams = idParamValidator.safeParse(req.params);
    if (!parsedParams.success) return void res.status(400).json({ error: parsedParams.error.issues });
    const { id } = parsedParams.data;

    const parsedBody = goalBuddyValidator.safeParse(req.body ?? {});
    if (!parsedBody.success) return void res.status(400).json({ error: parsedBody.error.issues });
    const { buddyId } = parsedBody.data;

    const viewer = await getViewer(req);
    res.json({ goal: await setGoalBuddyService(viewer, id, buddyId) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const removeGoal: RequestHandler = async (req, res) => {
  try {
    const parsed = idParamValidator.safeParse(req.params);
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const { id } = parsed.data;

    const viewer = await getViewer(req);
    await removeGoalService(viewer, id);
    res.json({ message: "Removed." });
  } catch (err) {
    return sendError(res, err);
  }
};

/* =========================================================
   ADMIN
   ========================================================= */
export const changeMemberRole: RequestHandler = async (req, res) => {
  try {
    const parsedParams = idParamValidator.safeParse(req.params);
    if (!parsedParams.success) return void res.status(400).json({ error: parsedParams.error.issues });
    const { id } = parsedParams.data;

    const parsedBody = changeRoleValidator.safeParse(req.body ?? {});
    if (!parsedBody.success) return void res.status(400).json({ error: parsedBody.error.issues });
    const { role } = parsedBody.data;

    const viewer = await getViewer(req);
    res.json({ member: await changeMemberRoleService(viewer, id, role) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const changeMemberType: RequestHandler = async (req, res) => {
  try {
    const parsedParams = idParamValidator.safeParse(req.params);
    if (!parsedParams.success) return void res.status(400).json({ error: parsedParams.error.issues });
    const { id } = parsedParams.data;

    const parsedBody = changeMemberTypeValidator.safeParse(req.body ?? {});
    if (!parsedBody.success) return void res.status(400).json({ error: parsedBody.error.issues });
    const { memberType } = parsedBody.data;

    const viewer = await getViewer(req);
    res.json({ member: await changeMemberTypeService(viewer, id, memberType) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const deactivateMember: RequestHandler = async (req, res) => {
  try {
    const parsed = idParamValidator.safeParse(req.params);
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const { id } = parsed.data;

    const viewer = await getViewer(req);
    res.json({ member: await deactivateMemberService(viewer, id) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const reactivateMember: RequestHandler = async (req, res) => {
  try {
    const parsed = idParamValidator.safeParse(req.params);
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const { id } = parsed.data;

    const viewer = await getViewer(req);
    res.json({ member: await reactivateMemberService(viewer, id) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const softDeleteMember: RequestHandler = async (req, res) => {
  try {
    const parsed = idParamValidator.safeParse(req.params);
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const { id } = parsed.data;

    const viewer = await getViewer(req);
    res.json({ member: await softDeleteMemberService(viewer, id) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listInactiveMembers: RequestHandler = async (req, res) => {
  try {
    const viewer = await getViewer(req);
    res.json({ members: await listInactiveMembersService(viewer) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const listPendingInvites: RequestHandler = async (req, res) => {
  try {
    const viewer = await getViewer(req);
    res.json({ invites: await listPendingInvitesService(viewer) });
  } catch (err) {
    return sendError(res, err);
  }
};

export const cancelInvite: RequestHandler = async (req, res) => {
  try {
    const parsed = idParamValidator.safeParse(req.params);
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const { id } = parsed.data;

    const viewer = await getViewer(req);
    await cancelInviteService(viewer, id);
    res.json({ message: "Removed." });
  } catch (err) {
    return sendError(res, err);
  }
};

export const transferLeaderRole: RequestHandler = async (req, res) => {
  try {
    const parsed = transferRoleValidator.safeParse(req.body ?? {});
    if (!parsed.success) return void res.status(400).json({ error: parsed.error.issues });
    const { role, toMemberId } = parsed.data;

    const viewer = await getViewer(req);
    res.json({ member: await transferLeaderRoleService(viewer, role, toMemberId) });
  } catch (err) {
    return sendError(res, err);
  }
};