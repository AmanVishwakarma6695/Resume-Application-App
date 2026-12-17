/**
 * Seeds an admin account, default settings and a few public career boards.
 * Safe to run more than once. Usage: npm run db:seed
 */
import "dotenv/config";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { hashPassword } from "better-auth/crypto";
import * as schema from "./schema";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const pool = new Pool({ connectionString: url });
  const db = drizzle(pool, { schema, casing: "snake_case" });

  const email = (process.env.SEED_ADMIN_EMAIL ?? "admin@example.com").toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!password || password.length < 10) throw new Error("Set SEED_ADMIN_PASSWORD (10+ characters)");

  const [existing] = await db.select().from(schema.user).where(eq(schema.user.email, email));
  if (existing) {
    await db.update(schema.user).set({ role: "super_admin", emailVerified: true }).where(eq(schema.user.id, existing.id));
    console.log(`Admin ${email} already exists; ensured super_admin role.`);
  } else {
    const id = crypto.randomUUID();
    await db.insert(schema.user).values({ id, name: "Administrator", email, emailVerified: true, role: "super_admin" });
    await db.insert(schema.account).values({
      id: crypto.randomUUID(),
      accountId: id,
      providerId: "credential",
      userId: id,
      password: await hashPassword(password),
    });
    console.log(`Created admin ${email}`);
  }

  const portals: (typeof schema.portal.$inferInsert)[] = [
    { name: "Remotive (remote jobs)", type: "REMOTIVE", config: {}, tier: "ASSISTED" },
    { name: "Stripe Careers", type: "GREENHOUSE", config: { boardToken: "stripe", companyName: "Stripe" }, tier: "ASSISTED" },
    { name: "Postman Careers", type: "GREENHOUSE", config: { boardToken: "postman", companyName: "Postman" }, tier: "ASSISTED" },
    { name: "Razorpay Careers", type: "LEVER", config: { company: "razorpay", companyName: "Razorpay" }, tier: "ASSISTED" },
    { name: "Ramp Careers", type: "ASHBY", config: { board: "ramp", companyName: "Ramp" }, tier: "ASSISTED" },
  ];
  const have = new Set((await db.select({ name: schema.portal.name }).from(schema.portal)).map((p) => p.name));
  for (const p of portals) {
    if (!have.has(p.name)) {
      await db.insert(schema.portal).values(p);
      console.log(`Added portal ${p.name}`);
    }
  }
  await pool.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
