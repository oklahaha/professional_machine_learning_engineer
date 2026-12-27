import type { Metadata } from "next";
import PmleApp from "@/components/PmleApp";

export const metadata: Metadata = {
  title: "PMLE Quiz",
  description:
    "Evaluate yourself against the Google Professional Machine Learning Engineer question bank.",
};

export default function Page() {
  return <PmleApp />;
}
