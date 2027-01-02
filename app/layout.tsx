import "@fontsource-variable/dm-sans/index.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./style.css";
import "./campus.css";
import "./directory.css";
import "./onboarding.css";
import "./workspace.css";
import "./tester.css";
import "./admin.css";
import "./motion.css";
import "./river.css";
import "./brand/logo.css";
import "./metal.css";
import "./cadence.css";
import "./hero.css";
import "./landing.css";
import "./inner.css";
import { MotionRoot } from "./motion-ui";
import { Reflections } from "./metal";
export const viewport = { themeColor: "#193924" };
export const metadata = {
  metadataBase: new URL("https://schoolar.javazbek80.workers.dev"),
  manifest: "/site.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "16x16 32x32", type: "image/x-icon" },
      { url: "/favicon.svg", sizes: "any", type: "image/svg+xml" },
    ],
    apple: {
      url: "/apple-touch-icon.png",
      sizes: "180x180",
      type: "image/png",
    },
  },
  title: "Schoolar — Peer tutoring, IELTS & SAT mocks",
  description:
    "Book a verified peer tutor, or sit a timed IELTS or Digital SAT mock with a test code.",
  openGraph: {
    images: [
      { url: "/og-image.png", width: 1200, height: 630, alt: "Schoolar" },
    ],
    title: "Schoolar — Peer tutoring, IELTS & SAT mocks",
    description:
      "Book a verified peer tutor, or sit a timed IELTS or Digital SAT mock with a test code.",
  },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <MotionRoot>
          {children}
          <Reflections />
        </MotionRoot>
      </body>
    </html>
  );
}
