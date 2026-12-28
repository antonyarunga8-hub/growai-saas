"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import type { ModuleDef } from "@/lib/resources/definitions";
import { PageHeader, Tabs } from "./kit";
import { ResourceView } from "./resource-view";
import { AgencyOverview } from "./agency-overview";

export function ModulePage({ module }: { module: ModuleDef }) {
  const query = useSearchParams();
  const id = query.get("id") ?? undefined;
  // Notifications and dashboard cards link straight to a view: ?view=orders
  const linked = Math.max(0, module.views.findIndex((v) => v.label.toLowerCase().replace(/\W+/g, "-") === query.get("view")));
  const [chosen, setAt] = useState<number | null>(null);
  const at = chosen ?? linked;
  const view = module.views[at];
  return (
    <>
      <PageHeader title={module.title} description={module.summary} />
      {module.key === "agency" && <AgencyOverview />}
      {module.views.length > 1 && <Tabs label={`${module.title} views`} items={module.views.map((v, i) => ({ label: v.label, active: i === at, onClick: () => setAt(i) }))} />}
      <ResourceView key={`${view.label}:${id}`} resource={view.resource} filter={view.filter} preferBoard={view.preferBoard} initialId={at === linked ? id : undefined} />
    </>
  );
}
