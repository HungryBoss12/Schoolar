import { loadState } from "schoolar-api";
import Schoolar from "./schoolar";
export default async function Page() {
  return <Schoolar initial={await loadState()} />;
}
