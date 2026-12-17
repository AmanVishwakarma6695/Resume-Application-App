import type { PortalType } from "@/db/schema";
import type { JobConnector } from "./types";
import { greenhouse } from "./connectors/greenhouse";
import { lever } from "./connectors/lever";
import { ashby } from "./connectors/ashby";
import { remotive } from "./connectors/remotive";
import { adzuna } from "./connectors/adzuna";

export const connectors: Record<PortalType, JobConnector> = {
  GREENHOUSE: greenhouse,
  LEVER: lever,
  ASHBY: ashby,
  REMOTIVE: remotive,
  ADZUNA: adzuna,
};

export function connectorFor(type: PortalType): JobConnector {
  return connectors[type];
}
