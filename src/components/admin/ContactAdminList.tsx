"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import ConfirmModal from "./ConfirmModal";
import listStyles from "./ArticleAdminList.module.css";
import styles from "./ContactAdminList.module.css";

type Status = "new" | "in_progress" | "done";

export type AdminContactRow = {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  message: string;
  status: Status;
  createdAt: string;
};

const STATUS_LABELS: Record<Status, string> = {
  new: "Nouvelle",
  in_progress: "En cours",
  done: "Traitée",
};

const STATUS_CLASS: Record<Status, string> = {
  new: styles.statusNew,
  in_progress: styles.statusInProgress,
  done: styles.statusDone,
};

type Filter = "all" | Status;

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "Toutes" },
  { key: "new", label: "Nouvelles" },
  { key: "in_progress", label: "En cours" },
  { key: "done", label: "Traitées" },
];

const dateFormat = new Intl.DateTimeFormat("fr-FR", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export default function ContactAdminList({ initialContacts }: { initialContacts: AdminContactRow[] }) {
  const router = useRouter();
  const [contacts, setContacts] = useState(initialContacts);
  const [prevInitialContacts, setPrevInitialContacts] = useState(initialContacts);
  if (initialContacts !== prevInitialContacts) {
    setPrevInitialContacts(initialContacts);
    setContacts(initialContacts);
  }

  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<AdminContactRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: contacts.length, new: 0, in_progress: 0, done: 0 };
    for (const row of contacts) c[row.status]++;
    return c;
  }, [contacts]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contacts.filter(
      (row) =>
        (filter === "all" || row.status === filter) &&
        (!q ||
          [row.name, row.company, row.email, row.message].some((v) => v.toLowerCase().includes(q)))
    );
  }, [contacts, filter, search]);

  async function changeStatus(row: AdminContactRow, status: Status) {
    if (row.status === status) return;
    setSavingId(row.id);
    setError("");

    const res = await fetch(`/api/admin/contacts/${row.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const data = await res.json().catch(() => ({}));
    setSavingId(null);

    if (!res.ok) {
      setError(data.error || "Erreur lors du changement de statut");
      return;
    }

    setContacts((list) => list.map((c) => (c.id === row.id ? { ...c, status } : c)));
    // Met à jour le compteur de la barre latérale.
    router.refresh();
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    setError("");

    const res = await fetch(`/api/admin/contacts/${toDelete.id}`, { method: "DELETE" });
    setDeleting(false);

    if (!res.ok) {
      setError("Erreur lors de la suppression");
      setToDelete(null);
      return;
    }

    setContacts((list) => list.filter((c) => c.id !== toDelete.id));
    setToDelete(null);
    router.refresh();
  }

  return (
    <div>
      <div className={listStyles.header}>
        <div>
          <h1 className={listStyles.pageTitle}>Demandes de contact</h1>
          <p className={listStyles.pageSubtitle}>
            Messages reçus via le formulaire du site — effacés automatiquement 3 ans après la
            dernière action.
          </p>
        </div>
        <input
          className={listStyles.search}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher…"
          aria-label="Rechercher une demande"
        />
      </div>

      <div className={listStyles.filterRow}>
        <div className={listStyles.filterPills}>
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              className={`${listStyles.pill} ${filter === f.key ? listStyles.pillActive : ""}`}
              onClick={() => setFilter(f.key)}
            >
              {f.label} · {counts[f.key]}
            </button>
          ))}
        </div>
        <span className={listStyles.resultLabel}>
          {visible.length} demande{visible.length > 1 ? "s" : ""}
        </span>
      </div>

      {error && <p className={styles.error}>{error}</p>}

      <div className={listStyles.tableWrap}>
        <div className={styles.tableHead}>
          <span>Reçue le</span>
          <span>Contact</span>
          <span>Message</span>
          <span>Statut</span>
          <span>Actions</span>
        </div>

        {visible.map((row) => {
          const isOpen = openId === row.id;
          return (
            <div key={row.id} className={`${styles.item} ${row.status === "new" ? styles.itemNew : ""}`}>
              <div className={styles.tableRow}>
                <span className={styles.dateCell}>{dateFormat.format(new Date(row.createdAt))}</span>
                <div className={styles.contactCell}>
                  <span className={styles.nameCell}>{row.name}</span>
                  <span className={styles.subLine}>
                    {row.company ? `${row.company} · ` : ""}
                    {row.email}
                  </span>
                </div>
                <span className={styles.excerptCell}>{row.message}</span>
                <span className={`${styles.statusBadge} ${STATUS_CLASS[row.status]}`}>
                  {STATUS_LABELS[row.status]}
                </span>
                <div className={listStyles.actionsCell}>
                  <button
                    type="button"
                    className={listStyles.editLink}
                    onClick={() => setOpenId(isOpen ? null : row.id)}
                    aria-expanded={isOpen}
                  >
                    {isOpen ? "Fermer" : "Ouvrir"}
                  </button>
                  <button
                    type="button"
                    className={listStyles.deleteButton}
                    onClick={() => setToDelete(row)}
                    aria-label={`Supprimer la demande de ${row.name}`}
                  >
                    ✕
                  </button>
                </div>
              </div>

              {isOpen && (
                <div className={styles.detail}>
                  <dl className={styles.meta}>
                    <div>
                      <dt>Email</dt>
                      <dd>
                        <a href={`mailto:${row.email}`}>{row.email}</a>
                      </dd>
                    </div>
                    {row.phone && (
                      <div>
                        <dt>Téléphone</dt>
                        <dd>
                          <a href={`tel:${row.phone.replace(/[^\d+]/g, "")}`}>{row.phone}</a>
                        </dd>
                      </div>
                    )}
                    {row.company && (
                      <div>
                        <dt>Société</dt>
                        <dd>{row.company}</dd>
                      </div>
                    )}
                  </dl>
                  <p className={styles.message}>{row.message}</p>
                  <div className={styles.detailActions}>
                    <a
                      className={styles.replyButton}
                      href={`mailto:${row.email}?subject=${encodeURIComponent("Re : votre demande — Ultramaille")}`}
                    >
                      Répondre par email
                    </a>
                    <div className={styles.statusSwitch} role="group" aria-label="Statut">
                      {(Object.keys(STATUS_LABELS) as Status[]).map((s) => (
                        <button
                          key={s}
                          type="button"
                          className={`${listStyles.pill} ${row.status === s ? listStyles.pillActive : ""}`}
                          onClick={() => changeStatus(row, s)}
                          disabled={savingId === row.id}
                          aria-pressed={row.status === s}
                        >
                          {STATUS_LABELS[s]}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {visible.length === 0 && (
          <div className={listStyles.empty}>
            <div className={listStyles.emptyTitle}>Aucune demande</div>
            <div className={listStyles.emptyText}>
              {contacts.length === 0
                ? "Les messages envoyés via le formulaire de contact apparaîtront ici."
                : "Aucune demande ne correspond à ces critères."}
            </div>
          </div>
        )}
      </div>

      <ConfirmModal
        open={toDelete !== null}
        title="Supprimer la demande"
        message={
          toDelete
            ? `La demande de ${toDelete.name} sera définitivement effacée. Cette action est irréversible.`
            : ""
        }
        confirmLabel="Supprimer"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
