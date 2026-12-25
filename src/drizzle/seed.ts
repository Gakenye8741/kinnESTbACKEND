// // src/drizzle/seed.ts
// import "dotenv/config";
// import crypto from "crypto";
// import { promisify } from "util";
// import { eq } from "drizzle-orm";
// import db from "./db";
// import { members } from "./schema";

// const scrypt = promisify(crypto.scrypt) as (p: string, s: string, n: number) => Promise<Buffer>;

// const hashPassword = async (password: string) => {
//   const salt = crypto.randomBytes(16).toString("hex");
//   return `${salt}:${(await scrypt(password, salt, 64)).toString("hex")}`;
// };

// async function main() {
//   console.log("------Seed Started------");

//   const adminPhone = "+254712345678";
//   const existing = await db.query.members.findFirst({
//     where: eq(members.phone, adminPhone),
//   });

//   if (existing) {
//     console.log(`Admin with phone ${adminPhone} already exists (id: ${existing.id}), skipping.`);
//     process.exit(0);
//   }

//   const [admin] = await db
//     .insert(members)
//     .values({
//       fullName: "Gakenye Ndiritu",
//       nickname: "Gakenye",
//       phone: adminPhone,
//       email: "brayogakenye04@gmail.com",
//       passwordHash: await hashPassword("Admin@2024!"),
//       role: "admin",
//       memberType: "cousin",
//       isActive: true,
//       isPhoneVerified: true,
//     })
//     .returning();

//   console.log("Admin created:");
//   console.log("  id     :", admin?.id);
//   console.log("  phone  :", adminPhone);
//   console.log("  email  :", "brayogakenye04@gmail.com");
//   console.log("  password:", "Admin@2024!");
//   console.log("------Seed Done------");
//   process.exit(0);
// }

// main().catch((err) => {
//   console.error(err);
//   process.exit(1);
// });

// drizzle/seed-santa.ts   Run:  npx tsx drizzle/seed-santa.ts
// src/drizzle/seed-cousins.ts
// Run:  SEED_PASSWORD='choose-one-here' npx tsx src/drizzle/seed-cousins.ts
import "dotenv/config";
import crypto from "crypto";
import { promisify } from "util";
import db from "./db";
import { members } from "./schema";

const scrypt = promisify(crypto.scrypt) as (p: string, s: string, n: number) => Promise<Buffer>;

/** Same format as auth.controller.ts, so these accounts can log in. */
const hashPassword = async (password: string) => {
  const salt = crypto.randomBytes(16).toString("hex");
  return `${salt}:${(await scrypt(password, salt, 64)).toString("hex")}`;
};

/* =========================================================
   THREE TEST COUSINS (made-up details)
   ========================================================= */
const COUSINS = [
  { fullName: "Test Cousin One", nickname: "One", phone: "+254700000001", email: "cousin1@example.com" },
  { fullName: "Test Cousin Two", nickname: "Two", phone: "+254700000002", email: "cousin2@example.com" },
  { fullName: "Test Cousin Three", nickname: "Three", phone: "+254700000003", email: "cousin3@example.com" },
];

async function main() {
  if (process.env.NODE_ENV === "production") throw new Error("Do not seed test accounts in production");
  const password = process.env.SEED_PASSWORD;
  if (!password || password.length < 8) throw new Error("Set SEED_PASSWORD (at least 8 characters)");

  for (const cousin of COUSINS) {
    const [row] = await db
      .insert(members)
      .values({
        ...cousin,
        passwordHash: await hashPassword(password),
        memberType: "cousin",
        role: "member",
        isPhoneVerified: true,
      })
      .onConflictDoNothing()
      .returning({ id: members.id });

    console.log(row ? `Added ${cousin.fullName}: ${row.id}` : `Skipped ${cousin.fullName} (already exists)`);
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err.message);
    process.exit(1);
  });