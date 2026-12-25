// members.routes.ts  (mount at /api/members, after express.json() and cookieParser())
import { Router } from "express";
import {
  listMembers,
  listCousins,
  listParents,
  listLeaders,
  searchMembers,
  listNewestMembers,
  countMembers,
  listMembersByRole,
  listMembersByTown,
  getMyProfile,
  updateMyProfile,
  updateAvatar,
  setLowDataMode,
  listUpcomingBirthdays,
  listTodaysBirthdays,
  listThisWeeksBirthdays,
  getFamilyTree,
  addFamilyLink,
  updateFamilyLink,
  removeFamilyLink,
  listFamilyLinks,
  listLinksToMember,
  listMyEmergencyContacts,
  addEmergencyContact,
  updateEmergencyContact,
  removeEmergencyContact,
  listMemberEmergencyContacts,
  listTeachableSkills,
  addSkill,
  updateSkill,
  removeSkill,
  listMemberSkills,
  listMyGoals,
  listBuddyGoals,
  addGoal,
  updateGoal,
  completeGoal,
  setGoalBuddy,
  removeGoal,
  listInactiveMembers,
  listPendingInvites,
  cancelInvite,
  transferLeaderRole,
  changeMemberRole,
  changeMemberType,
  deactivateMember,
  reactivateMember,
  softDeleteMember,
  getMemberOverview,
  getMemberProfile,
} from "./members.controller";
import { requireAuth, requireRole } from "../../middleware/auth.middleware";

const membersRouter = Router();
membersRouter.use(requireAuth);
const adminOnly = requireRole("admin");

/* Fixed paths come before "/:id", otherwise "/:id" would catch them. */

/* =========================================================
   DIRECTORY
   ========================================================= */
membersRouter.get("/", listMembers);
membersRouter.get("/cousins", listCousins);
membersRouter.get("/parents", listParents);
membersRouter.get("/leaders", listLeaders);
membersRouter.get("/search", searchMembers);
membersRouter.get("/newest", listNewestMembers);
membersRouter.get("/count", countMembers);
membersRouter.get("/role/:role", listMembersByRole);
membersRouter.get("/town/:town", listMembersByTown);

/* =========================================================
   MY PROFILE
   ========================================================= */
membersRouter.get("/me", getMyProfile);
membersRouter.patch("/me", updateMyProfile);
membersRouter.patch("/me/avatar", updateAvatar);
membersRouter.patch("/me/low-data", setLowDataMode);

/* =========================================================
   BIRTHDAYS
   ========================================================= */
membersRouter.get("/birthdays", listUpcomingBirthdays);
membersRouter.get("/birthdays/today", listTodaysBirthdays);
membersRouter.get("/birthdays/week", listThisWeeksBirthdays);

/* =========================================================
   FAMILY LINKS
   ========================================================= */
membersRouter.get("/family/tree", getFamilyTree);
membersRouter.post("/family/links", addFamilyLink);
membersRouter.patch("/family/links/:memberId/:relatedId", updateFamilyLink);
membersRouter.delete("/family/links/:memberId/:relatedId", removeFamilyLink);
membersRouter.get("/:memberId/family", listFamilyLinks);
membersRouter.get("/:memberId/family/linked-from", listLinksToMember);

/* =========================================================
   EMERGENCY CONTACTS
   ========================================================= */
membersRouter.get("/emergency-contacts", listMyEmergencyContacts);
membersRouter.post("/emergency-contacts", addEmergencyContact);
membersRouter.patch("/emergency-contacts/:id", updateEmergencyContact);
membersRouter.delete("/emergency-contacts/:id", removeEmergencyContact);
membersRouter.get("/:memberId/emergency-contacts", listMemberEmergencyContacts);

/* =========================================================
   SKILLS
   ========================================================= */
membersRouter.get("/skills/teachable", listTeachableSkills);
membersRouter.post("/skills", addSkill);
membersRouter.patch("/skills/:id", updateSkill);
membersRouter.delete("/skills/:id", removeSkill);
membersRouter.get("/:memberId/skills", listMemberSkills);

/* =========================================================
   GOALS
   ========================================================= */
membersRouter.get("/goals", listMyGoals);
membersRouter.get("/goals/buddying", listBuddyGoals);
membersRouter.post("/goals", addGoal);
membersRouter.patch("/goals/:id", updateGoal);
membersRouter.patch("/goals/:id/complete", completeGoal);
membersRouter.patch("/goals/:id/buddy", setGoalBuddy);
membersRouter.delete("/goals/:id", removeGoal);

/* =========================================================
   ADMIN
   ========================================================= */
membersRouter.get("/admin/inactive", adminOnly, listInactiveMembers);
membersRouter.get("/admin/invites", adminOnly, listPendingInvites);
membersRouter.delete("/admin/invites/:id", adminOnly, cancelInvite);
membersRouter.post("/admin/transfer-role", adminOnly, transferLeaderRole);
membersRouter.patch("/:id/role", adminOnly, changeMemberRole);
membersRouter.patch("/:id/type", adminOnly, changeMemberType);
membersRouter.patch("/:id/deactivate", adminOnly, deactivateMember);
membersRouter.patch("/:id/reactivate", adminOnly, reactivateMember);
membersRouter.delete("/:id", adminOnly, softDeleteMember);

/* =========================================================
   ONE MEMBER (KEEP LAST)
   ========================================================= */
membersRouter.get("/:id/overview", getMemberOverview);
membersRouter.get("/:id", getMemberProfile);

export default membersRouter;