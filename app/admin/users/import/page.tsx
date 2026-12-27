"use client";
import AdminGate from "../../../admin-gate";
import ImportPanel from "./panel";
export default function AdminImportPage() {
  return (
    <AdminGate section="testers">
      {(profile) => <ImportPanel profile={profile} />}
    </AdminGate>
  );
}
