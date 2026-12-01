import { query, type Row } from "@/lib/db";
import { count, date, ids, text } from "./rows";

export const CONTACT_STATUSES = ["new", "in_progress", "done"] as const;
export type ContactStatus = (typeof CONTACT_STATUSES)[number];

export function isContactStatus(v: unknown): v is ContactStatus {
  return typeof v === "string" && (CONTACT_STATUSES as readonly string[]).includes(v);
}

export type ContactRequest = {
  _id: string;
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  message: string;
  status: ContactStatus;
  createdAt: Date;
  updatedAt: Date;
};

// Durée de conservation annoncée dans la politique de confidentialité : 3 ans après la
// dernière action sur la demande (réception ou changement de statut).
const RETENTION = "3 years";

function toContactRequest(r: Row): ContactRequest {
  return {
    ...ids(r.id),
    name: text(r.name),
    company: text(r.company),
    email: text(r.email),
    phone: text(r.phone),
    message: text(r.message),
    status: isContactStatus(r.status) ? r.status : "new",
    createdAt: date(r.created_at),
    updatedAt: date(r.updated_at),
  };
}

export const contactRequests = {
  async create(input: {
    name: string;
    company: string;
    email: string;
    phone: string;
    message: string;
  }): Promise<ContactRequest> {
    const [row] = await query(
      `INSERT INTO contact_requests (name, company, email, phone, message)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [input.name, input.company, input.email, input.phone, input.message]
    );
    return toContactRequest(row);
  },

  async findAll(): Promise<ContactRequest[]> {
    const rows = await query("SELECT * FROM contact_requests ORDER BY created_at DESC");
    return rows.map(toContactRequest);
  },

  async setStatus(id: string, status: ContactStatus): Promise<ContactRequest | null> {
    const [row] = await query(
      "UPDATE contact_requests SET status = $2 WHERE id = $1 RETURNING *",
      [id, status]
    );
    return row ? toContactRequest(row) : null;
  },

  async deleteById(id: string): Promise<void> {
    await query("DELETE FROM contact_requests WHERE id = $1", [id]);
  },

  async countNew(): Promise<number> {
    const [row] = await query("SELECT count(*) AS n FROM contact_requests WHERE status = 'new'");
    return count(row.n);
  },

  // Appelée quand la base est de toute façon sollicitée (nouvelle demande, page admin) :
  // pas de tâche planifiée qui réveillerait Neon pour rien.
  async purgeExpired(): Promise<void> {
    await query(`DELETE FROM contact_requests WHERE updated_at < now() - interval '${RETENTION}'`);
  },
};
