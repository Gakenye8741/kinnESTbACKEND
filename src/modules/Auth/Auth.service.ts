// src/services/auth.service.ts

import { and, desc, eq, gt, isNull, lt, ne, or, sql } from "drizzle-orm";
import { invites, members, otpCodes, sessions, TInsertInvites, TInsertMembers, TInsertOtpCodes, TInsertSessions, TSelectInvites, TSelectMembers, TSelectOtpCodes, TSelectSessions } from "../../drizzle/schema";
import db, { dbDirect } from "../../drizzle/db";


/* ========== CONSTANTS & ERRORS ========== */
export const MAX_OTP_ATTEMPTS = 5;
export type OtpPurpose = "login" | "phone_verify" | "password_reset";

export class AuthError extends Error {
  constructor(
    message: string,
    public readonly code:
      | "USER_EXISTS" | "USER_NOT_FOUND" | "INVITE_INVALID" | "OTP_NOT_FOUND"
      | "OTP_EXPIRED" | "OTP_MAX_ATTEMPTS" | "OTP_INVALID"
      | "SESSION_INVALID" | "INVALID_CREDENTIALS" | "DB_ERROR",
    public readonly httpStatus: number = 400
  ) {
    super(message);
    this.name = "AuthError";
  }
}

function isUniqueViolation(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string } } | null;
  return e?.code === "23505" || e?.cause?.code === "23505";
}

/* ========== MEMBER: READ ========== */
export const getMemberByPhoneService = (phone: string) =>
  db.query.members.findFirst({ where: eq(members.phone, phone) });

export const getMemberByEmailService = (email: string) =>
  db.query.members.findFirst({ where: eq(members.email, email) });

/** Login identifier can be either a phone number or an email address. */
export const getMemberByPhoneOrEmailService = (identifier: string) =>
  db.query.members.findFirst({
    where: or(
      eq(members.phone, identifier),
      sql`LOWER(${members.email}) = LOWER(${identifier})`
    ),
  });

export const getMemberByIdService = (id: string) =>
  db.query.members.findFirst({ where: eq(members.id, id) });

/* ========== INVITES & REGISTRATION ========== */
export const createInviteService = async (invite: TInsertInvites): Promise<TSelectInvites> => {
  const [created] = await db.insert(invites).values(invite).returning();
  if (!created) throw new AuthError("Failed to create invite", "DB_ERROR", 500);
  return created;
};

type NewMember = Pick<
  TInsertMembers,
  "fullName" | "nickname" | "phone" | "email" | "passwordHash"
>;

export const registerMemberService = async (
  input: NewMember,
  codeMatches: (storedHash: string) => Promise<boolean>
): Promise<TSelectMembers> => {
  try {
    return await dbDirect.transaction(async (tx) => {
      const [invite] = await tx
        .select()
        .from(invites)
        .where(and(eq(invites.phone, input.phone), isNull(invites.usedAt), gt(invites.expiresAt, new Date())))
        .orderBy(desc(invites.createdAt))
        .limit(1)
        .for("update");
      if (!invite || !(await codeMatches(invite.codeHash)))
        throw new AuthError("Invalid or expired invite", "INVITE_INVALID", 403);

      const [row] = await tx
        .insert(members)
        .values({
          fullName: input.fullName,
          nickname: input.nickname,
          phone: input.phone,
          email: input.email ?? null,
          passwordHash: input.passwordHash,
          memberType: invite.memberType,
          role: "member",
        })
        .returning();
      if (!row) throw new AuthError("Failed to create member", "DB_ERROR", 500);

      await tx.update(invites).set({ usedAt: new Date() }).where(eq(invites.id, invite.id));
      return row;
    });
  } catch (err) {
    if (isUniqueViolation(err))
      throw new AuthError("An account with this phone already exists", "USER_EXISTS", 409);
    throw err;
  }
};

/** Run once from a setup script, never from a public route. */
export const createFirstAdminService = async (admin: NewMember): Promise<TSelectMembers> =>
  dbDirect.transaction(async (tx) => {
    await tx.execute(sql`LOCK TABLE ${members} IN EXCLUSIVE MODE`);
    const [existing] = await tx.select({ id: members.id }).from(members).limit(1);
    if (existing) throw new AuthError("Setup already done", "USER_EXISTS", 409);
    const [row] = await tx.insert(members).values({ ...admin, role: "admin", memberType: "cousin" }).returning();
    if (!row) throw new AuthError("Failed to create admin", "DB_ERROR", 500);
    return row;
  });

/* ========== MEMBER: WRITE ========== */
async function updateMember(id: string, values: Partial<TInsertMembers>): Promise<TSelectMembers> {
  const [updated] = await db.update(members).set(values).where(eq(members.id, id)).returning();
  if (!updated) throw new AuthError("Member not found", "USER_NOT_FOUND", 404);
  return updated;
}

export const updateLastLoginService = async (id: string): Promise<void> => {
  await updateMember(id, { lastLoginAt: new Date() });
};
export const updatePhoneVerificationService = (id: string) =>
  updateMember(id, { isPhoneVerified: true });
export const updateMemberPasswordService = (id: string, passwordHash: string) =>
  updateMember(id, { passwordHash });
export const updateMemberRoleService = (id: string, role: TSelectMembers["role"]) =>
  updateMember(id, { role });

export const setMemberActiveService = async (id: string, isActive: boolean) => {
  const updated = await updateMember(id, { isActive });
  if (!isActive) await revokeAllMemberSessionsService(id);
  return updated;
};

/* ========== OTP ========== */
export const invalidateActiveOtpsService = async (phone: string, purpose: OtpPurpose): Promise<void> => {
  await db
    .update(otpCodes)
    .set({ consumedAt: new Date() })
    .where(and(eq(otpCodes.phone, phone), eq(otpCodes.purpose, purpose), isNull(otpCodes.consumedAt)));
};

export const issueOtpService = async (otp: TInsertOtpCodes): Promise<TSelectOtpCodes> =>
  dbDirect.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${otp.phone + otp.purpose}))`);
    await tx
      .update(otpCodes)
      .set({ consumedAt: new Date() })
      .where(and(eq(otpCodes.phone, otp.phone), eq(otpCodes.purpose, otp.purpose), isNull(otpCodes.consumedAt)));
    const [created] = await tx.insert(otpCodes).values(otp).returning();
    if (!created) throw new AuthError("Failed to create OTP", "DB_ERROR", 500);
    return created;
  });

export const getActiveOtpService = (phone: string, purpose: OtpPurpose) =>
  db.query.otpCodes.findFirst({
    where: and(eq(otpCodes.phone, phone), eq(otpCodes.purpose, purpose), isNull(otpCodes.consumedAt)),
    orderBy: [desc(otpCodes.createdAt)],
  });

export const verifyAndConsumeOtpService = async (
  phone: string,
  purpose: OtpPurpose,
  codeMatches: (storedHash: string) => Promise<boolean>
): Promise<TSelectOtpCodes> => {
  const result = await dbDirect.transaction(async (tx) => {
    const [otp] = await tx
      .select()
      .from(otpCodes)
      .where(and(eq(otpCodes.phone, phone), eq(otpCodes.purpose, purpose), isNull(otpCodes.consumedAt)))
      .orderBy(desc(otpCodes.createdAt))
      .limit(1)
      .for("update");

    if (!otp) throw new AuthError("No active OTP found", "OTP_NOT_FOUND");
    if (otp.expiresAt <= new Date()) throw new AuthError("OTP has expired", "OTP_EXPIRED");
    if (otp.attempts >= MAX_OTP_ATTEMPTS)
      throw new AuthError("Too many attempts", "OTP_MAX_ATTEMPTS", 429);

    if (!(await codeMatches(otp.codeHash))) {
      await tx.update(otpCodes).set({ attempts: otp.attempts + 1 }).where(eq(otpCodes.id, otp.id));
      return null;
    }
    const consumedAt = new Date();
    await tx.update(otpCodes).set({ consumedAt }).where(eq(otpCodes.id, otp.id));
    return { ...otp, consumedAt };
  });
  if (!result) throw new AuthError("Invalid OTP code", "OTP_INVALID");
  return result;
};

/* ========== SESSIONS ========== */
export const createSessionService = async (session: TInsertSessions): Promise<TSelectSessions> => {
  const [created] = await db.insert(sessions).values(session).returning();
  if (!created) throw new AuthError("Failed to create session", "DB_ERROR", 500);
  return created;
};

export const revokeSessionService = async (id: string): Promise<void> => {
  await db.update(sessions).set({ revokedAt: new Date() }).where(eq(sessions.id, id));
};

export const revokeAllMemberSessionsService = async (memberId: string, exceptSessionId?: string): Promise<void> => {
  await db
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(and(
      eq(sessions.memberId, memberId),
      isNull(sessions.revokedAt),
      exceptSessionId ? ne(sessions.id, exceptSessionId) : undefined
    ));
};

export const getActiveSessionByTokenHashService = async (tokenHash: string) => {
  const session = await db.query.sessions.findFirst({
    where: and(eq(sessions.tokenHash, tokenHash), isNull(sessions.revokedAt), gt(sessions.expiresAt, new Date())),
    with: { member: { columns: { passwordHash: false } } },
  });
  return session?.member.isActive ? session : undefined;
};

export const getMemberSessionsService = (memberId: string): Promise<TSelectSessions[]> =>
  db.select().from(sessions).where(and(
    eq(sessions.memberId, memberId), isNull(sessions.revokedAt), gt(sessions.expiresAt, new Date())
  ));

/* ========== CRON HELPERS ========== */
export const pruneOtpsService = async (): Promise<number> => {
  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const rows = await db
    .delete(otpCodes)
    .where(or(lt(otpCodes.expiresAt, new Date()), lt(otpCodes.consumedAt, oneDayAgo)))
    .returning({ id: otpCodes.id });
  return rows.length;
};

export const deleteExpiredSessionsService = async (): Promise<number> => {
  const rows = await db.delete(sessions).where(lt(sessions.expiresAt, new Date())).returning({ id: sessions.id });
  return rows.length;
};

export type UpdateProfileInput = Partial<
  Pick<
    TInsertMembers,
    "fullName" | "nickname" | "email" | "avatarUrl" | "bio" | "town" | "birthDate" | "lowDataMode"
  >
>;

export const updateMemberProfileService = (id: string, values: UpdateProfileInput) =>
  updateMember(id, values);