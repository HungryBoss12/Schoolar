import "@fontsource-variable/dm-sans/index.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./style.css";
import "./campus.css";
import "./directory.css";
export const metadata = {
  title: "Schoolar — Peer tutoring & IELTS mocks",
  description:
    "Book an hour with a certified student tutor or sit a school IELTS mock exam.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
