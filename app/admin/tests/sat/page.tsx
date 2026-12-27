"use client";
import AdminGate from "../../../admin-gate";
import SatImporter from "./panel";
export default function AdminSatPage() {
  return (
    <AdminGate section="tests">
      {(profile) => <SatImporter profile={profile} />}
    </AdminGate>
  );
}
