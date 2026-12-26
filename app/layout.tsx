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
export const metadata = {
  title: "Schoolar — Peer tutoring, IELTS & SAT mocks",
  description:
    "Book a verified peer tutor, or sit a timed IELTS or Digital SAT mock with a test code.",
  openGraph: {
    title: "Schoolar — Peer tutoring, IELTS & SAT mocks",
    description:
      "Book a verified peer tutor, or sit a timed IELTS or Digital SAT mock with a test code.",
  },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
