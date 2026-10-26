import Hero from "../components/sections/Hero.jsx";
import Problem from "../components/sections/Problem.jsx";
import Solution from "../components/sections/Solution.jsx";
import HowItWorks from "../components/sections/HowItWorks.jsx";
import Benefits from "../components/sections/Benefits.jsx";
import Audience from "../components/sections/Audience.jsx";
import Technology from "../components/sections/Technology.jsx";
import FAQ from "../components/sections/FAQ.jsx";
import About from "../components/sections/About.jsx";
import Contact from "../components/sections/Contact.jsx";

function Home() {
  return (
    <main>
      <Hero />
      <Problem />
      <Solution />
      <Benefits />
      <Technology />
      <FAQ />
      <Contact />
    </main>
  );
}

export default Home;