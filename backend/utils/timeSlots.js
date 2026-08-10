/**
 * The clinic's bookable slots, in the order they happen during the day.
 *
 * This lives on the server so it can do three jobs at once:
 *   1. reject a timeSlot that isn't a real slot,
 *   2. give each appointment a numeric `slotIndex` for correct sorting,
 *   3. tell the booking modal which slots are already taken.
 */
export const TIME_SLOTS = [
  '09:00 AM - 09:30 AM',
  '09:30 AM - 10:00 AM',
  '10:00 AM - 10:30 AM',
  '10:30 AM - 11:00 AM',
  '11:00 AM - 11:30 AM',
  '02:00 PM - 02:30 PM',
  '02:30 PM - 03:00 PM',
  '03:00 PM - 03:30 PM',
  '03:30 PM - 04:00 PM',
];

/**
 * Position of a slot in the day, or -1 if it isn't one of ours.
 *
 * Sorting by this instead of the text matters: as a string "02:00 PM" sorts
 * before "09:00 AM", so an afternoon appointment would appear first.
 */
export const getSlotIndex = (timeSlot) => TIME_SLOTS.indexOf(timeSlot);

/** "YYYY-MM-DD" for today, matching how Appointment.date is stored. */
export const getTodayString = () => {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
};

/** Rejects anything that isn't a real calendar date in YYYY-MM-DD form. */
export const isValidDateString = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false;

  const parsed = new Date(`${value}T00:00:00`);
  return !Number.isNaN(parsed.getTime());
};
