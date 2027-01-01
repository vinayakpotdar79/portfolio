import Hero from "@/components/Hero";
import { About, Experience, Skills, Projects, Awards, Contact } from "@/components/Sections";
import { Ambient, Boot, Cursor, Nav, ProgressBar, SmoothScroll, SoundFx } from "@/components/Chrome";
import Footer from "@/components/Footer";
import Console from "@/components/Console";
import { Marquee } from "@/components/Fx";
import Secrets, { Calm } from "@/components/Secrets";
import { profile } from "@/data/profile";

export default function Home() {
  return (
    <Calm>
    <main>
      <SmoothScroll />
      <ProgressBar />
      <Cursor />
      <SoundFx />
      <Boot />
      <Ambient />
      <Nav />
      <Console />
      <Hero />
      <Marquee items={profile.skills.map((s) => s.name)} />
      <About />
      <Experience />
      <Skills />
      <Projects />
      <Awards />
      <Contact />
      <Footer />
      <Secrets />
    </main>
    </Calm>
  );
}
