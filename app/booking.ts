import { supabase } from "./supabase";

export type BookingStatus =
  | "pending_tutor"
  | "accepted"
  | "declined"
  | "confirmed"
  | "cancelled"
  | "rescheduled"
  | "completed";

export type Booking = {
  id: string;
  student_id: string;
  tutor_id: string;
  slot_start: string;
  slot_end: string;
  location: string | null;
  notes: string | null;
  status: BookingStatus;
  payment_method: "click" | "other" | null;
  payment_status: "unpaid" | "paid" | "refund_pending" | "refunded";
  amount: number | null;
  lock_expires_at: string | null;
  cancel_reason: string | null;
};

export type TutorCard = {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  subjects: string[];
  contact_details: Record<string, unknown>;
  hourly_rate: number | null;
  currency: string;
  availability: Record<string, unknown>;
  published: boolean;
  likes: number;
  liked: boolean;
};

export type WeeklySlot = { start: string; end: string };
export type WeeklyAvailability = Record<string, WeeklySlot[]>;

const conflict = "This time is no longer available.";

function rpcError(error: { message: string } | null) {
  if (!error) return;
  if (
    error.message.includes("slot_conflict") ||
    error.message.includes("deadlock detected")
  )
    throw new Error(conflict);
  throw new Error(error.message);
}

export function bookingErrorMessage(cause: unknown) {
  return cause instanceof Error ? cause.message : "Something went wrong.";
}

export function readWeekly(availability: Record<string, unknown> | null | undefined) {
  const weekly = availability?.weekly;
  if (!weekly || typeof weekly !== "object") return null;
  return weekly as WeeklyAvailability;
}

export async function lockAndCreateBooking(input: {
  tutorId: string;
  slotStart: string;
  slotEnd: string;
  location: string;
  notes: string;
}) {
  const { data, error } = await supabase().rpc("lock_and_create_booking", {
    p_tutor_id: input.tutorId,
    p_slot_start: input.slotStart,
    p_slot_end: input.slotEnd,
    p_location: input.location,
    p_notes: input.notes,
  });
  rpcError(error);
  return data as Booking;
}

export async function tutorAcceptBooking(bookingId: string) {
  const { data, error } = await supabase().rpc("tutor_accept_booking", {
    booking_id: bookingId,
  });
  rpcError(error);
  return data as Booking;
}

export async function tutorDeclineBooking(bookingId: string, reason: string) {
  const { data, error } = await supabase().rpc("tutor_decline_booking", {
    booking_id: bookingId,
    reason,
  });
  rpcError(error);
  return data as Booking;
}

export async function confirmBookingPayment(
  bookingId: string,
  method: "click" | "other",
) {
  const { data, error } = await supabase().rpc("confirm_booking_payment", {
    booking_id: bookingId,
    method,
  });
  rpcError(error);
  return data as Booking;
}

export async function cancelBooking(bookingId: string, reason: string) {
  const { data, error } = await supabase().rpc("cancel_booking", {
    booking_id: bookingId,
    reason,
  });
  rpcError(error);
  return data as Booking;
}

export async function rescheduleBooking(
  bookingId: string,
  newStart: string,
  newEnd: string,
) {
  const { data, error } = await supabase().rpc("reschedule_booking", {
    p_booking_id: bookingId,
    p_new_start: newStart,
    p_new_end: newEnd,
  });
  rpcError(error);
  return data as Booking;
}

export async function loadBookings() {
  await supabase().rpc("expire_stale_booking_locks");
  const { data, error } = await supabase()
    .from("bookings")
    .select(
      "id, student_id, tutor_id, slot_start, slot_end, location, notes, status, payment_method, payment_status, amount, lock_expires_at, cancel_reason",
    )
    .order("slot_start", { ascending: true });
  if (error) throw error;
  return (data ?? []) as Booking[];
}

export async function loadTutorCards(studentId: string) {
  const tutors = await supabase()
    .from("profiles")
    .select("id, full_name, avatar_url, bio, subjects, contact_details")
    .eq("role", "tutor")
    .eq("tutor_status", "confirmed")
    .eq("is_banned", false);
  if (tutors.error) throw tutors.error;
  const ids = (tutors.data ?? []).map((row) => row.id);
  if (!ids.length) return [] as TutorCard[];
  const details = await supabase()
    .from("tutor_profiles")
    .select("user_id, hourly_rate, currency, availability, published, teaching_subjects")
    .in("user_id", ids)
    .eq("published", true);
  if (details.error) throw details.error;
  const likes = await supabase()
    .from("tutor_likes")
    .select("tutor_id")
    .eq("student_id", studentId);
  if (likes.error) throw likes.error;
  const liked = new Set((likes.data ?? []).map((row) => row.tutor_id));
  const byId = new Map((details.data ?? []).map((row) => [row.user_id, row]));
  return (tutors.data ?? [])
    .filter((row) => byId.has(row.id))
    .map((row) => {
      const detail = byId.get(row.id)!;
      return {
        id: row.id,
        full_name: row.full_name,
        avatar_url: row.avatar_url,
        bio: row.bio,
        subjects: detail.teaching_subjects?.length ? detail.teaching_subjects : row.subjects,
        contact_details: row.contact_details ?? {},
        hourly_rate: detail.hourly_rate,
        currency: detail.currency,
        availability: detail.availability ?? {},
        published: detail.published,
        likes: liked.has(row.id) ? 1 : 0,
        liked: liked.has(row.id),
      } satisfies TutorCard;
    });
}

export async function toggleTutorLike(studentId: string, tutorId: string, liked: boolean) {
  if (liked) {
    const { error } = await supabase()
      .from("tutor_likes")
      .delete()
      .eq("student_id", studentId)
      .eq("tutor_id", tutorId);
    if (error) throw error;
    return false;
  }
  const { error } = await supabase()
    .from("tutor_likes")
    .insert({ student_id: studentId, tutor_id: tutorId });
  if (error) throw error;
  return true;
}
