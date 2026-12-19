import { connection } from "next/server";
import { requireSessionUser } from "@/lib/api-auth";
import {
  profileImageDelete,
  profileImageGet,
  profileImagePut,
} from "@/lib/profile-image-route";

type Props = { params: Promise<{ id: string }> };

/** Super admin: view, replace or remove a doctor's photo. Audited. */
export async function GET(_request: Request, { params }: Props) {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { id } = await params;
  return profileImageGet({ kind: "doctor_photo", doctorProfileId: id });
}

export async function PUT(request: Request, { params }: Props) {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { id } = await params;
  return profileImagePut(
    request,
    { kind: "doctor_photo", doctorProfileId: id },
    { userId: authz.userId, isAdmin: true },
  );
}

export async function DELETE(_request: Request, { params }: Props) {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;
  const { id } = await params;
  return profileImageDelete(
    { kind: "doctor_photo", doctorProfileId: id },
    { userId: authz.userId, isAdmin: true },
  );
}
