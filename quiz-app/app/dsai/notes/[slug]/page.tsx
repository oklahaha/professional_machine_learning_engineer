import type { Metadata } from "next";
import NotePage, { noteMetadata } from "@/components/NotePage";
import { DSAI_NOTES as source } from "@/lib/notes";

// Every page is prerendered at build time; an unknown slug is a 404, not a render.
export const dynamicParams = false;

export function generateStaticParams() {
  return source.notes.map((n) => ({ slug: n.slug }));
}

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  return noteMetadata({ source, slug: (await params).slug });
}

export default async function Page({ params }: Params) {
  return <NotePage source={source} slug={(await params).slug} />;
}
