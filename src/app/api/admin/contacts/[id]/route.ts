import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/requireAdmin";
import { contactRequests, isContactStatus } from "@/lib/repositories/contactRequests";
import { badRequest, invalidId, isValidId, readJson } from "@/lib/http";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }

  const { id } = await params;
  if (!isValidId(id)) return invalidId();
  const body = await readJson(request);
  if (!body) return badRequest();
  if (!isContactStatus(body.status)) return badRequest("Statut invalide");

  const updated = await contactRequests.setStatus(id, body.status);
  if (!updated) {
    return NextResponse.json({ error: "Demande introuvable" }, { status: 404 });
  }

  return NextResponse.json({ success: true, status: updated.status });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }

  const { id } = await params;
  if (!isValidId(id)) return invalidId();

  await contactRequests.deleteById(id);

  return NextResponse.json({ success: true });
}
