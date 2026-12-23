"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth, requireAdmin } from "@/lib/auth";

export async function logoutAction(): Promise<void> {
  await requireAdmin();
  await auth.api.signOut({ headers: await headers() });
  redirect("/admin/login");
}
