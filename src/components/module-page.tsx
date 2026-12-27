"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import type { ModuleDef } from "@/lib/resources/definitions";
import { PageHeader, Tabs } from "./kit";
import { ResourceView } from "./resource-view";
import { AgencyOverview } from "./agency-overview";

export function ModulePage({ module }: { module: ModuleDef }) {
  const id = useSearchParams().get("id") ?? undefined;
  const [at, setAt] = useState(0);
  const view = module.views[at];
  return (
    <>
      <PageHeader title={module.title} description={module.summary} />
      {module.key === "agency" && <AgencyOverview />}
      {module.views.length > 1 && <Tabs label={`${module.title} views`} items={module.views.map((v, i) => ({ label: v.label, active: i === at, onClick: () => setAt(i) }))} />}
      <ResourceView key={`${view.label}:${id}`} resource={view.resource} filter={view.filter} preferBoard={view.preferBoard} initialId={at === 0 ? id : undefined} />
    </>
  );
}
