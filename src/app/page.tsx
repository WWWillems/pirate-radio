import { Hanken_Grotesk } from "next/font/google";
import { EpisodeBuilder } from "./builder/episode-builder";

const hanken = Hanken_Grotesk({
  variable: "--font-hanken",
  subsets: ["latin"],
});

export default function Home() {
  return (
    <div className={hanken.variable}>
      <EpisodeBuilder />
    </div>
  );
}
