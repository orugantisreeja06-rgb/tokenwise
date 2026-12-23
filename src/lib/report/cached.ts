import { cache } from "react";
import { getContext } from "@/lib/server/context";
import { loadPublicReport } from "./load";

/**
 * One database read per request: `generateMetadata` and the page both need the
 * report, and React's cache() shares the result between them.
 */
export const loadReportCached = cache((id: string) => loadPublicReport(getContext().stores, id));
