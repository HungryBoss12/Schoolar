import type { Booking } from "./booking";

const labels: Record<Booking["status"], string> = {
  pending_tutor: "Pending tutor",
  accepted: "Accepted",
  declined: "Declined",
  confirmed: "Confirmed",
  cancelled: "Cancelled",
  rescheduled: "Rescheduled",
  completed: "Completed",
};

export default function BookingStatus({ booking }: { booking: Booking }) {
  const pay =
    booking.payment_method === "other" && booking.payment_status === "unpaid"
      ? "Pay directly (unpaid)"
      : booking.payment_status.replace("_", " ");
  return (
    <span className={"status-badge status-" + booking.status}>
      {labels[booking.status]} · {pay}
    </span>
  );
}
