"use client";
import AdminGate from "../../../admin-gate";
import IeltsBuilder from "./panel";
export default function AdminIeltsPage() {
  return (
    <AdminGate section="tests">
      {(profile) => <IeltsBuilder profile={profile} />}
    </AdminGate>
  );
}
