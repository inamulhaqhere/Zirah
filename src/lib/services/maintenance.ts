// Maintenance mode: one setting drives the public site gate and the admin banner.
import { z } from "zod";
import { readSetting } from "@/lib/services/admin-settings";
import { reportError } from "@/lib/observability/logger";

export const maintenanceSchema = z.object({
  enabled: z.boolean().default(false),
  title: z.string().trim().min(3).max(90).default("We are upgrading the site"),
  message: z.string().trim().min(3).max(500).default("The site is under maintenance. We will notify you shortly."),
  until: z.string().trim().max(40).nullable().optional(),
  allowStaff: z.boolean().default(true),
});

export type Maintenance = z.infer<typeof maintenanceSchema>;

export const DEFAULT_MAINTENANCE: Maintenance = {
  enabled: false,
  title: "We are upgrading the site",
  message: "The site is under maintenance. We will notify you shortly.",
  until: null,
  allowStaff: true,
};

/** Reads the setting; a bad value or missing row falls back to "site is open". */
export async function readMaintenance(): Promise<Maintenance> {
  try {
    const parsed = maintenanceSchema.safeParse(await readSetting("maintenance"));
    return parsed.success ? parsed.data : DEFAULT_MAINTENANCE;
  } catch (err) {
    reportError("maintenance.read", err);
    return DEFAULT_MAINTENANCE;
  }
}
