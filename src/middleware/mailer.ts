// src/middlewares/mailer.ts

import { Resend } from "resend";
import dotenv from "dotenv";

dotenv.config();

const resend = new Resend(process.env.RESEND_API_KEY);

const BRAND_NAME = "KinNest";
const APP_URL = (process.env.APP_URL || "https://KinNest.co.ke").replace(/\/+$/, "");
const SUPPORT_EMAIL =
  process.env.EMAIL_REPLY_TO ?? "info@KinNest.co.ke";
const FROM_ADDRESS = process.env.EMAIL_SENDER;

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const greetingName = (name: string | null): string =>
  name?.trim() || "there";

const emailLayout = (content: string, preheader: string): string => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light" />
  <meta name="supported-color-schemes" content="light" />
  <title>${BRAND_NAME}</title>
</head>
<body style="margin:0;padding:0;background-color:#f2f4f8;font-family:Arial,Helvetica,sans-serif;color:#17233f;">
  <div style="display:none;font-size:1px;color:#f2f4f8;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">
    ${escapeHtml(preheader)}
  </div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f2f4f8;padding:34px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:620px;background-color:#ffffff;border-radius:18px;overflow:hidden;box-shadow:0 12px 36px rgba(22,35,63,0.08);">
          <tr>
            <td style="padding:27px 34px;background-color:#111b35;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="left" style="font-size:22px;line-height:30px;font-weight:800;letter-spacing:-0.6px;color:#ffffff;">
                    <span style="display:inline-block;vertical-align:middle;width:31px;height:31px;line-height:31px;text-align:center;border-radius:9px;background-color:#c7f36b;color:#17233f;font-size:17px;font-weight:900;margin-right:8px;">J</span>
                    ${BRAND_NAME}
                  </td>
                  <td align="right" style="font-size:10px;line-height:16px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:#c8d1e2;">
                    Family, closer together.
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:38px 38px 36px;">
              ${content}
            </td>
          </tr>

          <tr>
            <td style="padding:24px 34px;background-color:#f8f9fc;border-top:1px solid #edf0f5;">
              <p style="margin:0 0 8px;font-size:12px;line-height:19px;color:#657089;">
                Need assistance? Reach our team at
                <a href="mailto:${escapeHtml(SUPPORT_EMAIL)}" style="color:#263d70;text-decoration:none;font-weight:700;">${escapeHtml(SUPPORT_EMAIL)}</a>.
              </p>
              <p style="margin:0 0 8px;font-size:11px;line-height:18px;color:#8992a5;">
                This is an automated message from KinNest. Please do not reply directly to this email.
              </p>
              <p style="margin:0;font-size:11px;line-height:18px;color:#8992a5;">
                © ${new Date().getFullYear()} KinNest. All rights reserved.
                <a href="${escapeHtml(APP_URL)}" style="color:#657089;text-decoration:underline;">Visit KinNest</a>
              </p>
            </td>
          </tr>
        </table>

        <p style="max-width:560px;margin:18px auto 0;font-size:10px;line-height:16px;text-align:center;color:#a0a8b7;">
          Your security matters. KinNest will never ask you to share your password or one-time verification code.
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;

const emailHeading = (title: string, description: string): string => `
  <p style="margin:0 0 12px;font-size:11px;line-height:16px;font-weight:800;letter-spacing:1.7px;text-transform:uppercase;color:#71809c;">
    KinNest ACCOUNT
  </p>
  <h1 style="margin:0 0 14px;font-size:29px;line-height:36px;letter-spacing:-0.8px;color:#17233f;">
    ${title}
  </h1>
  <p style="margin:0 0 24px;font-size:15px;line-height:25px;color:#657089;">
    ${description}
  </p>`;

const codePanel = (code: string, label: string): string => `
  <div style="margin:26px 0;padding:24px 20px;text-align:center;background-color:#f5f8ed;border:1px solid #e5edcf;border-radius:14px;">
    <p style="margin:0 0 10px;font-size:11px;line-height:16px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;color:#647044;">
      ${label}
    </p>
    <div style="font-size:34px;line-height:42px;font-weight:800;letter-spacing:9px;color:#17233f;font-family:Arial,Helvetica,sans-serif;">
      ${escapeHtml(code)}
    </div>
    <p style="margin:12px 0 0;font-size:12px;line-height:18px;color:#71805b;">
      This code expires in <strong>10 minutes</strong>.
    </p>
  </div>`;

const noticeBox = (title: string, message: string): string => `
  <div style="margin-top:22px;padding:16px 18px;background-color:#f7f8fb;border-left:3px solid #c7f36b;border-radius:8px;">
    <p style="margin:0 0 5px;font-size:13px;line-height:19px;font-weight:700;color:#26334f;">
      ${title}
    </p>
    <p style="margin:0;font-size:12px;line-height:20px;color:#6d7890;">
      ${message}
    </p>
  </div>`;

/* =========================================================
   GENERAL SENDER — same public signature and Resend setup
   ========================================================= */

export const sendNotificationEmail = async (
  email: string,
  subject: string,
  firstName: string | null,
  message: string,
  html?: string
): Promise<boolean> => {
  try {
    const safeName = escapeHtml(greetingName(firstName));
    const defaultHtml = emailLayout(
      `
        ${emailHeading(`Hello ${safeName},`, "You have a new notification from KinNest.")}
        <p style="margin:0;font-size:14px;line-height:24px;color:#657089;">${escapeHtml(message)}</p>
      `,
      subject
    );

    const { data, error } = await resend.emails.send({
      from: `KinNest <${FROM_ADDRESS}>`,
      to: [email],
      // Redirect incoming replies away from your active inbox.
      replyTo: SUPPORT_EMAIL,
      subject,
      text: message,
      html: html ? html : defaultHtml,
    });

    if (error) {
      console.error(
        `[MAILER FAILURE] Failed to send email to ${email}`,
        error
      );
      return false;
    }

    console.log(
      `[MAILER SUCCESS] Email sent successfully to ${email}. ID: ${data?.id}`
    );
    return true;
  } catch (error) {
    console.error(
      `[MAILER EXCEPTION] Unexpected error sending email to ${email}`,
      error
    );
    return false;
  }
};

/* =========================================================
   OTP EMAIL  (purpose-aware)
   ========================================================= */

export type OtpEmailPurpose =
  | "email_verify"
  | "phone_verify"
  | "password_reset";

const OTP_COPY: Record<
  OtpEmailPurpose,
  { subject: string; heading: string; lead: string; label: string; preheader: string }
> = {
  email_verify: {
    subject: "Verify your email address — KinNest",
    heading: "Verify your email address.",
    lead: "Use the one-time code below to confirm this email address for your KinNest account.",
    label: "YOUR EMAIL VERIFICATION CODE",
    preheader: "Your KinNest email verification code is ready. It expires in 10 minutes.",
  },
  phone_verify: {
    subject: "Verify your phone number — KinNest",
    heading: "Verify your phone number.",
    lead: "Use the one-time code below to confirm your phone number for your KinNest account.",
    label: "YOUR PHONE VERIFICATION CODE",
    preheader: "Your KinNest phone verification code is ready. It expires in 10 minutes.",
  },
  password_reset: {
    subject: "Reset your KinNest password",
    heading: "Let's get you back in.",
    lead: "We received a request to reset the password for your KinNest account. Use the code below to choose a new password.",
    label: "YOUR PASSWORD RESET CODE",
    preheader: "A password reset was requested for your KinNest account.",
  },
};

export const sendOtpEmail = async (
  email: string,
  firstName: string | null,
  code: string,
  purpose: OtpEmailPurpose = "email_verify"
): Promise<boolean> => {
  const name = escapeHtml(greetingName(firstName));
  const copy = OTP_COPY[purpose];
  const message = `Your KinNest ${purpose.replace("_", " ")} code is ${code}. It expires in 10 minutes.`;

  const html = emailLayout(
    `
      ${emailHeading(copy.heading, `Hello ${name}, ${copy.lead}`)}
      ${codePanel(code, copy.label)}
      <p style="margin:0;font-size:13px;line-height:22px;color:#657089;">
        Enter this code in the verification screen. For your protection, it can only be used once.
      </p>
      ${noticeBox(
        "Didn't request this code?",
        "You can safely ignore this email. Never forward this code or share it with anyone, including someone claiming to represent KinNest."
      )}
    `,
    copy.preheader
  );

  return sendNotificationEmail(email, copy.subject, firstName, message, html);
};

/* =========================================================
   PASSWORD RESET EMAIL
   ========================================================= */

export const sendPasswordResetEmail = async (
  email: string,
  firstName: string | null,
  code: string
): Promise<boolean> => {
  const name = escapeHtml(greetingName(firstName));
  const subject = "Reset your KinNest password";
  const message = `Your password reset code is ${code}. It expires in 10 minutes.`;

  const html = emailLayout(
    `
      ${emailHeading("Let's get you back in.", `Hello ${name}, we received a request to reset the password for your KinNest account.`)}
      ${codePanel(code, "YOUR PASSWORD RESET CODE")}
      <p style="margin:0;font-size:13px;line-height:22px;color:#657089;">
        Enter this code on the password reset screen to choose a new password. This code expires in 10 minutes and can only be used once.
      </p>
      ${noticeBox("Wasn't this you?", "If you did not request a password reset, ignore this email. Your password will remain unchanged. If you are concerned about your account, contact our support team.")}
    `,
    "A password reset was requested for your KinNest account."
  );

  return sendNotificationEmail(email, subject, firstName, message, html);
};

/* =========================================================
   WELCOME EMAIL
   ========================================================= */

export const sendWelcomeEmail = async (
  email: string,
  firstName: string | null
): Promise<boolean> => {
  const name = escapeHtml(greetingName(firstName));
  const subject = "Welcome to KinNest 🎉";
  const message = `Welcome to KinNest, ${greetingName(firstName)}! Your family group is waiting for you.`;

  const html = emailLayout(
    `
      <div style="margin:0 0 22px;width:54px;height:54px;line-height:54px;text-align:center;border-radius:16px;background-color:#eff8d9;color:#31451b;font-size:27px;font-weight:800;">
        ✓
      </div>
      ${emailHeading(`Welcome to KinNest, ${name}!`, "We're glad you're here. You've joined a private space for your family — to share news, plan events, keep in touch, and stay close no matter how far apart you are.")}
      <div style="margin:26px 0;padding:21px;border:1px solid #edf0f5;border-radius:13px;">
        <p style="margin:0 0 13px;font-size:14px;line-height:20px;font-weight:700;color:#26334f;">
          What you can do on KinNest
        </p>
        <p style="margin:0 0 10px;font-size:13px;line-height:21px;color:#657089;">💬 <strong>Chat</strong> with the family in group and direct conversations.</p>
        <p style="margin:0 0 10px;font-size:13px;line-height:21px;color:#657089;">📸 <strong>Share moments</strong> — photos, stories, memories, and shoutouts.</p>
        <p style="margin:0 0 10px;font-size:13px;line-height:21px;color:#657089;">🎉 <strong>Plan events</strong> — outings, parties, vacations, and Secret Santa.</p>
        <p style="margin:0 0 10px;font-size:13px;line-height:21px;color:#657089;">💰 <strong>Contribute</strong> to family funds and see how they're used.</p>
        <p style="margin:0;font-size:13px;line-height:21px;color:#657089;">🗳️ <strong>Make decisions together</strong> with polls, meetings, and minutes.</p>
      </div>
      <p style="margin:0;font-size:13px;line-height:22px;color:#657089;">
        Sign in and say hello. Someone in the family is probably waiting to hear from you.
      </p>
      ${noticeBox("Keep your account secure", "Use a strong, unique password and never share your password or verification codes with anyone.")}
      <p style="margin:25px 0 0;font-size:13px;line-height:22px;color:#657089;">
        Welcome to the family,<br /><strong style="color:#26334f;">The KinNest Team</strong>
      </p>
    `,
    `Welcome to KinNest, ${greetingName(firstName)}. Your family is waiting.`
  );

  return sendNotificationEmail(email, subject, firstName, message, html);
};

/* =========================================================
   GENERIC VERIFICATION / STATUS EMAIL
   ========================================================= */

export const sendStatusEmail = async (
  email: string,
  firstName: string | null,
  subject: string,
  heading: string,
  bodyLines: string[]
): Promise<boolean> => {
  const safeName = escapeHtml(greetingName(firstName));
  const safeHeading = escapeHtml(heading);
  const safeLines = bodyLines.map((line) => escapeHtml(line));
  const message = `${heading}. ${bodyLines.join(" ")}`;

  const html = emailLayout(
    `
      ${emailHeading(safeHeading, `Hello ${safeName}, here's an update from KinNest regarding your account.`)}
      <div style="margin:20px 0;">
        ${safeLines.map((line) => `<p style="margin:0 0 14px;font-size:14px;line-height:24px;color:#657089;">${line}</p>`).join("")}
      </div>
      <p style="margin:25px 0 0;font-size:13px;line-height:22px;color:#657089;">
        Regards,<br /><strong style="color:#26334f;">The KinNest Team</strong>
      </p>
    `,
    subject
  );

  return sendNotificationEmail(email, subject, firstName, message, html);
};

/* =========================================================
   FAMILY INVITE EMAIL
   ---------------------------------------------------------
   Sent when an admin creates an invite for a cousin/parent.
   The invite code is what they'll enter on the signup screen.
   ========================================================= */

export interface InviteEmailInfo {
  inviteCode: string;
  memberType: "cousin" | "parent";
  invitedByName: string | null;
  expiresInDays: number;
}

export const sendInviteEmail = async (
  email: string,
  firstName: string | null,
  invite: InviteEmailInfo
): Promise<boolean> => {
  const name = escapeHtml(greetingName(firstName));
  const inviter = invite.invitedByName?.trim() || "A family member";
  const roleLabel = invite.memberType === "parent" ? "parent" : "cousin";
  const subject = `You're invited to KinNest 🎉`;
  const message = `${inviter} invited you to join KinNest as a ${roleLabel}. Use code ${invite.inviteCode} on the signup screen. It expires in ${invite.expiresInDays} days.`;

  const html = emailLayout(
    `
      ${emailHeading(
        "You're invited to the family. 🎉",
        `Hello ${name}, <strong>${escapeHtml(inviter)}</strong> has invited you to join KinNest as a <strong>${roleLabel}</strong>.`
      )}
      ${codePanel(invite.inviteCode, "YOUR INVITE CODE")}
      <p style="margin:0;font-size:13px;line-height:22px;color:#657089;">
        Enter this code on the signup screen to create your account.
        This invite expires in <strong>${invite.expiresInDays} days</strong> and can only be used once.
      </p>
      ${noticeBox(
        "What is KinNest?",
        "A private space for your family to chat, share moments, plan events, and stay close — away from the noise of public social media."
      )}
      ${noticeBox(
        "Didn't expect this?",
        `If you weren't expecting this invite, you can safely ignore this email. Never share your invite code with anyone, including someone claiming to represent KinNest.`
      )}
      <p style="margin:25px 0 0;font-size:13px;line-height:22px;color:#657089;">
        See you inside,<br /><strong style="color:#26334f;">The KinNest Team</strong>
      </p>
    `,
    `${inviter} invited you to join KinNest as a ${roleLabel}.`
  );

  return sendNotificationEmail(email, subject, firstName, message, html);
};