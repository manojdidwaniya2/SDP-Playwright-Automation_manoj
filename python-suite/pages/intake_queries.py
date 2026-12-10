"""intake_queries - the Patient Intake Smart Agent landing-list SQL.

Python port of utils/intakeQueries.ts (itself generated from the data
generator's get_patient_intake_query). SELECT only.

Returns the appointments Patient Intake should list for a date: not
cancelled, with at least one PUBLISHED form matching the appointment's
procedure-code categories.
"""
from __future__ import annotations

import re
from typing import TypedDict


class IntakeApptRow(TypedDict, total=False):
    fname: str
    lname: str
    practiceid: str
    phone: str | None
    cell: str | None
    email: str | None
    apptdate: str
    patid: str
    appttime: str
    last_contacted_date: str | None
    ProcCode1: str | None
    ProcCode2: str | None
    ProcCode3: str | None
    ProcCode4: str | None
    ProcCode5: str | None
    ProcCode6: str | None
    ProcCode7: str | None
    formid: str
    form_name: str


_ID_RE = re.compile(r"^[\w-]+$")


def intake_appointments_sql(
    practice_id: str, days_after: int, patient_ids: list[str] | None = None
) -> str:
    if not _ID_RE.match(practice_id):
        raise ValueError("bad practice id")
    if not isinstance(days_after, int):
        raise ValueError("bad daysAfter")
    patient_ids = patient_ids or []
    ids = []
    for p in patient_ids:
        if not _ID_RE.match(p):
            raise ValueError("bad patient id")
        ids.append(f"'{p}'")
    patient_filter = f"AND a.patid IN ({','.join(ids)})" if ids else ""

    return f"""
    SELECT DISTINCT
      p.fname AS 'fname', p.lname AS 'lname', a.practiceid AS 'practiceid',
      MAX(p.custid) AS 'custid', MAX(p.phone) AS 'phone', MAX(p.cell) AS 'cell',
      MAX(p.email) AS 'email', MAX(p.guarid) AS 'guarid',
      a.apptdate, a.patid AS 'patid', MAX(a.srno) AS 'srno', a.appttime, a.apptnotes,
      MAX(ppm.last_contacted_date) AS 'last_contacted_date',
      a.ProcCode1, a.ProcCode2, a.ProcCode3, a.ProcCode4, a.ProcCode5, a.ProcCode6, a.ProcCode7,
      MAX(cat_match.catid_list) AS catid,
      MAX(form_match.form_id_list) AS formid,
      MAX(form_match.form_name_list) AS form_name
    FROM appointment a
    INNER JOIN patient p ON a.patid = p.patid AND a.practiceid = p.practiceid
    LEFT JOIN (
      SELECT pat_id, practiceid, custid, DATE(MAX(DATE)) AS last_contacted_date
      FROM patient_portal_msgs
      WHERE campaignname = 'patient intake form' AND practiceid IN ('{practice_id}')
      GROUP BY pat_id, practiceid, custid
    ) AS ppm
      ON ppm.pat_id = a.patid AND ppm.practiceid = a.practiceid AND ppm.custid = a.custid
    -- catid_list: one entry per matched category
    LEFT JOIN (
      SELECT
        matched.patid, matched.practiceid, matched.apptdate, matched.appttime,
        GROUP_CONCAT(CAST(matched.catid AS CHAR) ORDER BY matched.catname, matched.catid SEPARATOR ',') AS catid_list
      FROM (
        SELECT
          sub.patid, sub.practiceid, sub.apptdate, sub.appttime, sub.catid, sub.catname
        FROM (
          SELECT DISTINCT a2.patid, a2.practiceid, a2.apptdate, a2.appttime, nac.catname, nac.catid
          FROM appointment a2
          JOIN sdp_newadacodecategory nac ON (
              CAST(IF(a2.ProcCode1 REGEXP '^[0-9]+$', a2.ProcCode1, IF(SUBSTRING(a2.ProcCode1, 2, LENGTH(a2.ProcCode1)) REGEXP '^[0-9]+$', SUBSTRING(a2.ProcCode1, 2, LENGTH(a2.ProcCode1)), 0)) AS UNSIGNED) BETWEEN nac.start AND nac.end
              OR CAST(IF(a2.ProcCode2 REGEXP '^[0-9]+$', a2.ProcCode2, IF(SUBSTRING(a2.ProcCode2, 2, LENGTH(a2.ProcCode2)) REGEXP '^[0-9]+$', SUBSTRING(a2.ProcCode2, 2, LENGTH(a2.ProcCode2)), 0)) AS UNSIGNED) BETWEEN nac.start AND nac.end
              OR CAST(IF(a2.ProcCode3 REGEXP '^[0-9]+$', a2.ProcCode3, IF(SUBSTRING(a2.ProcCode3, 2, LENGTH(a2.ProcCode3)) REGEXP '^[0-9]+$', SUBSTRING(a2.ProcCode3, 2, LENGTH(a2.ProcCode3)), 0)) AS UNSIGNED) BETWEEN nac.start AND nac.end
              OR CAST(IF(a2.ProcCode4 REGEXP '^[0-9]+$', a2.ProcCode4, IF(SUBSTRING(a2.ProcCode4, 2, LENGTH(a2.ProcCode4)) REGEXP '^[0-9]+$', SUBSTRING(a2.ProcCode4, 2, LENGTH(a2.ProcCode4)), 0)) AS UNSIGNED) BETWEEN nac.start AND nac.end
              OR CAST(IF(a2.ProcCode5 REGEXP '^[0-9]+$', a2.ProcCode5, IF(SUBSTRING(a2.ProcCode5, 2, LENGTH(a2.ProcCode5)) REGEXP '^[0-9]+$', SUBSTRING(a2.ProcCode5, 2, LENGTH(a2.ProcCode5)), 0)) AS UNSIGNED) BETWEEN nac.start AND nac.end
              OR CAST(IF(a2.ProcCode6 REGEXP '^[0-9]+$', a2.ProcCode6, IF(SUBSTRING(a2.ProcCode6, 2, LENGTH(a2.ProcCode6)) REGEXP '^[0-9]+$', SUBSTRING(a2.ProcCode6, 2, LENGTH(a2.ProcCode6)), 0)) AS UNSIGNED) BETWEEN nac.start AND nac.end
              OR CAST(IF(a2.ProcCode7 REGEXP '^[0-9]+$', a2.ProcCode7, IF(SUBSTRING(a2.ProcCode7, 2, LENGTH(a2.ProcCode7)) REGEXP '^[0-9]+$', SUBSTRING(a2.ProcCode7, 2, LENGTH(a2.ProcCode7)), 0)) AS UNSIGNED) BETWEEN nac.start AND nac.end)
          WHERE a2.practiceid IN ('{practice_id}') AND a2.apptdate = DATE_ADD(curdate(), INTERVAL {days_after} DAY)
        ) AS sub
        JOIN sdp_form_master fm2
          ON fm2.practiceid = sub.practiceid
          AND CONCAT(',', REPLACE(fm2.catid, ' ', ''), ',') LIKE CONCAT('%%,', sub.catid, ',%%')
          AND LOWER(fm2.status) = 'published'
        GROUP BY sub.patid, sub.practiceid, sub.apptdate, sub.appttime, sub.catid, sub.catname
      ) AS matched
      GROUP BY matched.patid, matched.practiceid, matched.apptdate, matched.appttime
    ) AS cat_match
      ON cat_match.patid = a.patid AND cat_match.practiceid = a.practiceid
      AND cat_match.apptdate = a.apptdate AND cat_match.appttime = a.appttime
    -- form_id_list / form_name_list: one entry per DISTINCT form
    LEFT JOIN (
      SELECT
        fmatch.patid, fmatch.practiceid, fmatch.apptdate, fmatch.appttime,
        GROUP_CONCAT(CAST(fmatch.form_id AS CHAR) ORDER BY fmatch.form_id SEPARATOR ',') AS form_id_list,
        GROUP_CONCAT(fmatch.form_name ORDER BY fmatch.form_id SEPARATOR ', ') AS form_name_list
      FROM (
        SELECT
          sub.patid, sub.practiceid, sub.apptdate, sub.appttime, fm2.form_id, fm2.form_name
        FROM (
          SELECT DISTINCT a2.patid, a2.practiceid, a2.apptdate, a2.appttime, nac.catid
          FROM appointment a2
          JOIN sdp_newadacodecategory nac ON (
              CAST(IF(a2.ProcCode1 REGEXP '^[0-9]+$', a2.ProcCode1, IF(SUBSTRING(a2.ProcCode1, 2, LENGTH(a2.ProcCode1)) REGEXP '^[0-9]+$', SUBSTRING(a2.ProcCode1, 2, LENGTH(a2.ProcCode1)), 0)) AS UNSIGNED) BETWEEN nac.start AND nac.end
              OR CAST(IF(a2.ProcCode2 REGEXP '^[0-9]+$', a2.ProcCode2, IF(SUBSTRING(a2.ProcCode2, 2, LENGTH(a2.ProcCode2)) REGEXP '^[0-9]+$', SUBSTRING(a2.ProcCode2, 2, LENGTH(a2.ProcCode2)), 0)) AS UNSIGNED) BETWEEN nac.start AND nac.end
              OR CAST(IF(a2.ProcCode3 REGEXP '^[0-9]+$', a2.ProcCode3, IF(SUBSTRING(a2.ProcCode3, 2, LENGTH(a2.ProcCode3)) REGEXP '^[0-9]+$', SUBSTRING(a2.ProcCode3, 2, LENGTH(a2.ProcCode3)), 0)) AS UNSIGNED) BETWEEN nac.start AND nac.end
              OR CAST(IF(a2.ProcCode4 REGEXP '^[0-9]+$', a2.ProcCode4, IF(SUBSTRING(a2.ProcCode4, 2, LENGTH(a2.ProcCode4)) REGEXP '^[0-9]+$', SUBSTRING(a2.ProcCode4, 2, LENGTH(a2.ProcCode4)), 0)) AS UNSIGNED) BETWEEN nac.start AND nac.end
              OR CAST(IF(a2.ProcCode5 REGEXP '^[0-9]+$', a2.ProcCode5, IF(SUBSTRING(a2.ProcCode5, 2, LENGTH(a2.ProcCode5)) REGEXP '^[0-9]+$', SUBSTRING(a2.ProcCode5, 2, LENGTH(a2.ProcCode5)), 0)) AS UNSIGNED) BETWEEN nac.start AND nac.end
              OR CAST(IF(a2.ProcCode6 REGEXP '^[0-9]+$', a2.ProcCode6, IF(SUBSTRING(a2.ProcCode6, 2, LENGTH(a2.ProcCode6)) REGEXP '^[0-9]+$', SUBSTRING(a2.ProcCode6, 2, LENGTH(a2.ProcCode6)), 0)) AS UNSIGNED) BETWEEN nac.start AND nac.end
              OR CAST(IF(a2.ProcCode7 REGEXP '^[0-9]+$', a2.ProcCode7, IF(SUBSTRING(a2.ProcCode7, 2, LENGTH(a2.ProcCode7)) REGEXP '^[0-9]+$', SUBSTRING(a2.ProcCode7, 2, LENGTH(a2.ProcCode7)), 0)) AS UNSIGNED) BETWEEN nac.start AND nac.end)
          WHERE a2.practiceid IN ('{practice_id}') AND a2.apptdate = DATE_ADD(curdate(), INTERVAL {days_after} DAY)
        ) AS sub
        JOIN sdp_form_master fm2
          ON fm2.practiceid = sub.practiceid
          AND CONCAT(',', REPLACE(fm2.catid, ' ', ''), ',') LIKE CONCAT('%%,', sub.catid, ',%%')
          AND LOWER(fm2.status) = 'published'
        GROUP BY sub.patid, sub.practiceid, sub.apptdate, sub.appttime, fm2.form_id, fm2.form_name
      ) AS fmatch
      GROUP BY fmatch.patid, fmatch.practiceid, fmatch.apptdate, fmatch.appttime
    ) AS form_match
      ON form_match.patid = a.patid AND form_match.practiceid = a.practiceid
      AND form_match.apptdate = a.apptdate AND form_match.appttime = a.appttime
    WHERE a.practiceid IN ('{practice_id}') AND a.apptdate = DATE_ADD(curdate(), INTERVAL {days_after} DAY)
    AND (a.Cancelled IS NULL OR LOWER(TRIM(a.Cancelled)) NOT IN ('y', 'yes'))
    {patient_filter}
    GROUP BY a.apptdate, a.patid, p.fname, p.lname, a.appttime, a.practiceid, a.apptnotes, p.email,
             a.ProcCode1, a.ProcCode2, a.ProcCode3, a.ProcCode4, a.ProcCode5, a.ProcCode6, a.ProcCode7
    HAVING formid IS NOT NULL AND formid <> ''
    ORDER BY a.practiceid ASC, formid ASC, a.apptdate ASC, a.appttime ASC"""
