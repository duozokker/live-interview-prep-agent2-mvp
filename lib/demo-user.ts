import { prisma } from "@/lib/prisma";

export async function getDemoUser() {
  return prisma.user.upsert({
    where: { email: "demo@interview-prep.local" },
    update: {},
    create: {
      email: "demo@interview-prep.local",
      name: "Demo Candidate"
    }
  });
}
