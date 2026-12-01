import { requirePageSession } from "@/lib/requireAdmin";
import { contactRequests } from "@/lib/repositories/contactRequests";
import AdminShell from "@/components/admin/AdminShell";
import ContactAdminList, { type AdminContactRow } from "@/components/admin/ContactAdminList";

export const dynamic = "force-dynamic";

async function getContacts(): Promise<AdminContactRow[]> {
  // Applique la durée de conservation avant d'afficher la liste.
  await contactRequests.purgeExpired();
  const list = await contactRequests.findAll();
  return list.map((c) => ({
    id: c.id,
    name: c.name,
    company: c.company,
    email: c.email,
    phone: c.phone,
    message: c.message,
    status: c.status,
    createdAt: c.createdAt.toISOString(),
  }));
}

export default async function AdminContactsPage() {
  await requirePageSession();
  const contacts = await getContacts();
  return (
    <AdminShell crumb="Demandes de contact" showNewButton={false}>
      <ContactAdminList initialContacts={contacts} />
    </AdminShell>
  );
}
