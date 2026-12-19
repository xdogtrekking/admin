import { ShimmerBlock } from "@/components/Shimmer";

/** Route changes keep the shell. This slot shimmers until the next page is ready. */
export default function Loading() {
  return <ShimmerBlock />;
}
