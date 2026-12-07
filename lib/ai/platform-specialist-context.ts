import "server-only";

import {
  boundSpecialistContext,
  rankSpecialists,
  type SpecialistRow,
  type SpecialistSlotRow,
  wantsSpecialistContext,
} from "@/lib/ai/platform-specialist-format";
import type { SpecializedPromptIntent } from "@/lib/ai/prompt-intent";
import { getSql } from "@/lib/db/pgClient";

const TRAILING_SLASH = /\/$/;
const DIRECTORY_LIMIT = 60;
const SLOT_LIMIT = 600;
const SLOT_WINDOW_DAYS = 14;

/**
 * Live list of approved professionals and their bookable times, read from the
 * scheduling tables the website owns. Returns "" for turns that are not about
 * professionals or booking, and never throws: this enrichment must not
 * prevent the user from chatting (some installations lack these tables).
 *
 * Only what the website already shows to clients is read here: public profile
 * fields and free slots. No appointment or patient data is selected.
 */
export async function buildPlatformSpecialistContext({
  intent,
  userText,
}: {
  intent: SpecializedPromptIntent | null;
  userText: string;
}): Promise<string> {
  const sql = getSql();
  if (!sql || !wantsSpecialistContext({ intent, userText })) return "";

  try {
    const [specialists, slots, clock] = await Promise.all([
      // Same directory rule and price fallback as the website's public
      // professionals page (individual professionals only).
      sql<SpecialistRow[]>`
        SELECT
          u.id::text AS id,
          u.name,
          p.specialty,
          p.experience_years AS "experienceYears",
          CASE WHEN p.online_booking_enabled
            THEN COALESCE(p.online_price, p.hourly_price) END AS "onlinePrice",
          CASE WHEN p.in_person_booking_enabled
            THEN COALESCE(p.in_person_price, p.hourly_price) END AS "inPersonPrice"
        FROM public."User" u
        JOIN scheduling.psychologist_profile p ON p.user_id = u.id
        WHERE u.role = 'PSYCHOLOGIST'
          AND p.approved_at IS NOT NULL
          AND p.member_kind = 'INDIVIDUAL'
        ORDER BY p.rating DESC, u.name ASC
        LIMIT ${DIRECTORY_LIMIT}
      `,
      // Mirrors the website's public slot rule (src/app/api/services/route.ts,
      // the professional's own slots): free, bookable at least 2 hours ahead,
      // priced, session type enabled, approved location, room still held by
      // the professional, and no clash with a session they attend as a client.
      sql<SpecialistSlotRow[]>`
        SELECT
          a.psychologist_id::text AS "professionalId",
          to_char(a.date, 'YYYY-MM-DD') AS day,
          to_char(a.start_time, 'HH24:MI') AS "startTime",
          a.session_type::text AS "sessionType",
          l.name AS "locationName",
          l.district
        FROM scheduling.availability a
        LEFT JOIN scheduling.portal_slot s ON s.availability_id = a.id
        JOIN scheduling.psychologist_profile p ON p.user_id = a.psychologist_id
        LEFT JOIN scheduling.location l ON l.id = a.location_id
        WHERE (s.owner_id IS NULL OR s.owner_id = a.psychologist_id)
          AND a.status = 'AVAILABLE'
          AND p.member_kind = 'INDIVIDUAL'
          AND p.approved_at IS NOT NULL
          AND (a.date + a.start_time) AT TIME ZONE 'Asia/Ulaanbaatar' > now() + interval '2 hours'
          AND a.date <= (now() AT TIME ZONE 'Asia/Ulaanbaatar')::date + ${SLOT_WINDOW_DAYS}::int
          AND CASE WHEN a.session_type = 'ONLINE' THEN p.online_price ELSE p.in_person_price END IS NOT NULL
          AND (
            (a.session_type = 'ONLINE' AND p.online_booking_enabled)
            OR (a.session_type = 'IN_PERSON' AND p.in_person_booking_enabled AND l.approval_status = 'APPROVED')
          )
          AND (
            a.location_slot_id IS NULL
            OR EXISTS (
              SELECT 1 FROM scheduling.location_slot rs
              WHERE rs.id = a.location_slot_id
                AND rs.status = 'CLAIMED'
                AND rs.claimed_by_id = a.psychologist_id
            )
          )
          AND NOT EXISTS (
            SELECT 1
            FROM scheduling.appointment visitor
            JOIN scheduling.availability busy ON busy.id = visitor.availability_id
            WHERE visitor.patient_id = a.psychologist_id
              AND visitor.status IN ('PENDING', 'CONFIRMED')
              AND busy.date = a.date
              AND busy.date + busy.start_time < a.date + a.end_time
                + make_interval(mins => GREATEST(COALESCE(s.buffer_minutes, 0), COALESCE(p.buffer_minutes, 0)))
              AND a.date + a.start_time < busy.date + busy.end_time
                + make_interval(mins => GREATEST(COALESCE(s.buffer_minutes, 0), COALESCE(p.buffer_minutes, 0)))
          )
        ORDER BY a.date ASC, a.start_time ASC
        LIMIT ${SLOT_LIMIT}
      `,
      sql<{ now: string }[]>`
        SELECT to_char(now() AT TIME ZONE 'Asia/Ulaanbaatar', 'YYYY-MM-DD HH24:MI') AS now
      `,
    ]);

    return boundSpecialistContext({
      bookingBaseUrl: (
        process.env.MARKETING_URL ?? "https://oyunsanaa.com"
      ).replace(TRAILING_SLASH, ""),
      nowLabel: clock[0]?.now ?? "",
      slots,
      specialists: rankSpecialists(specialists, slots, userText),
    });
  } catch {
    return "";
  }
}
