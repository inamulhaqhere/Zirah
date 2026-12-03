import type { Metadata } from "next";
import { MaintenanceScreen } from "@/components/public/maintenance-screen";
import { readMaintenance } from "@/lib/services/maintenance";

export const instant = false;

export const metadata: Metadata = { title: "Maintenance · ZIRAH Academy", robots: { index: false } };

/** Preview of the maintenance notice, also the page the gate renders. */
export default async function MaintenancePage() {
  const maintenance = await readMaintenance();
  return <MaintenanceScreen maintenance={maintenance} />;
}
