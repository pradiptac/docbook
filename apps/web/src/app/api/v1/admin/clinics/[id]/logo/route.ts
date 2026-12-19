import { connection } from "next/server";
import { requireSessionUser } from "@/lib/api-auth";
import {
  profileImageDelete,
  profileImageGet,
  profileImagePut,
} from "@/lib/profile-image-route";

type Props = { params: Promise<{ id: string }> };

/** Super admin: view, replace or remove a clinic's logo. Audited. */
export async function GET(_request: Request, { params }: Props) {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { id } = await params;
  return profileImageGet({ kind: "clinic_logo", clinicId: id });
}

export async function PUT(request: Request, { params }: Props) {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { id } = await params;
  return profileImagePut(
    request,
    { kind: "clinic_logo", clinicId: id },
    { userId: authz.userId, isAdmin: true },
  );
}

export async function DELETE(_request: Request, { params }: Props) {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { id } = await params;
  return profileImageDelete(
    { kind: "clinic_logo", clinicId: id },
    { userId: authz.userId, isAdmin: true },
  );
}
