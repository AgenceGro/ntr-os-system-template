import React, { useState } from "react";
import { NtrAlert, NtrBadge, NtrButton, NtrEmptyState, NtrInput, NtrSkeleton } from "@ntr-os/ui";
import type { NtrPreviewContext, NtrPreviewSpec } from "./preview/types.js";

function PopulatedState({ locale, controls, logAction }: NtrPreviewContext) {
  const fr = locale === "fr";
  const [title, setTitle] = useState("");
  const showIds = Boolean(controls.showIds ?? true);
  const sampleItems = [
    { id: "019a4f00-1111-7000-8000-000000000001", title: fr ? "Configurer le webhook d'entrée" : "Configure inbound webhook", status: "ACTIVE" },
    { id: "019a4f00-2222-7000-8000-000000000002", title: fr ? "Vérifier les politiques Rego" : "Verify Rego policies", status: "REVIEW" },
    { id: "019a4f00-3333-7000-8000-000000000003", title: fr ? "Publier la version v0.2.0" : "Publish release v0.2.0", status: "DONE" },
  ];

  return (
    <div style={{ padding: 20, display: "flex", flexDirection: "column", gap: 16 }}>
      <form
        style={{ display: "flex", alignItems: "flex-end", gap: 8 }}
        onSubmit={(e) => {
          e.preventDefault();
          logAction("createItem", { title });
        }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <NtrInput
            label={fr ? "Nouvel élément" : "New item"}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={fr ? "Ajouter un titre d'élément…" : "Add a new item title…"}
          />
        </div>
        <NtrButton type="submit" variant="primary">
          {fr ? "Créer l'élément" : "Create item"}
        </NtrButton>
      </form>

      <ul style={{ listStyle: "none", margin: 0, padding: 0, border: "1px solid var(--border)", borderRadius: 12, overflow: "hidden" }}>
        {sampleItems.map((item, idx) => (
          <li
            key={item.id}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              padding: "12px 16px",
              borderTop: idx === 0 ? "none" : "1px solid var(--border-subtle, var(--border))",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
              <span style={{ fontSize: 14, fontWeight: 500 }}>{item.title}</span>
              {showIds && (
                <code style={{ fontSize: 11.5, color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>
                  {item.id}
                </code>
              )}
            </div>
            <NtrBadge size="sm" tone={item.status === "DONE" ? "success" : "neutral"}>
              {item.status}
            </NtrBadge>
          </li>
        ))}
      </ul>
    </div>
  );
}

export const preview: NtrPreviewSpec = {
  id: "starter-items",
  title: "Starter Items",
  category: "Pages",
  componentName: "StarterItems",
  description: "Reference fixture exercising populated, loading, empty, and error states with @ntr-os/ui primitives.",
  states: [
    {
      id: "populated",
      label: "Populated List & Inline Form",
      controls: {
        showIds: { type: "boolean", label: "Show UUIDs", defaultValue: true },
      },
      jsx: (c) => `<StarterItems${c.showIds ? " showIds" : ""} />`,
      render: (ctx) => <PopulatedState {...ctx} />,
    },
    {
      id: "loading",
      label: "Loading State",
      render: ({ locale }) => (
        <div style={{ padding: 20 }}>
          <NtrSkeleton lines={4} label={locale === "fr" ? "Chargement…" : "Loading starter items"} />
        </div>
      ),
    },
    {
      id: "empty",
      label: "Empty State",
      render: ({ locale, logAction }) => (
        <div style={{ padding: 20 }}>
          <NtrEmptyState
            title={locale === "fr" ? "Aucun élément" : "No items yet"}
            description={
              locale === "fr"
                ? "Créez votre premier élément ci-dessus pour tester la persistance Connect-RPC."
                : "Create your first item above to test binary Connect-RPC persistence."
            }
            action={
              <NtrButton size="sm" variant="primary" onClick={() => logAction("empty.createClick")}>
                {locale === "fr" ? "Créer un élément" : "Create item"}
              </NtrButton>
            }
          />
        </div>
      ),
    },
    {
      id: "error",
      label: "Error Banner",
      render: ({ locale }) => (
        <div style={{ padding: 20 }}>
          <NtrAlert tone="danger" title={locale === "fr" ? "Échec de la requête" : "Request failed"}>
            {locale === "fr"
              ? "Impossible de joindre le service backend (503)."
              : "Could not reach backend service (503 Service Unavailable)."}
          </NtrAlert>
        </div>
      ),
    },
  ],
};

export default preview;
