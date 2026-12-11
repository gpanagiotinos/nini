import { Suspense } from "react";
import { Skeleton } from "@/components/skeleton";
import { ItemView } from "./item-view";

/**
 * Static shell for one item. The id is in the query string (?id=), not in the
 * path, so one prerendered page serves every item.
 */
export default function ItemPage() {
  return (
    <Suspense fallback={<Skeleton blocks={2} />}>
      <ItemView />
    </Suspense>
  );
}
