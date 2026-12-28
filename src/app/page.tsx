import { Figtree, Literata } from "next/font/google";
import { EpisodeBuilder } from "./builder/episode-builder";

const figtree = Figtree({ variable: "--font-figtree", subsets: ["latin"] });
const literata = Literata({ variable: "--font-literata", subsets: ["latin"] });

export default function Home() {
  return (
    <div className={`${figtree.variable} ${literata.variable}`}>
      <EpisodeBuilder />
    </div>
  );
}
