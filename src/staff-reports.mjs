import { classifyReport } from './moderation.mjs';

export const reportStatuses = ['open', 'reviewing', 'resolved', 'dismissed'];
export const reportTransitions = {
  open: ['reviewing'],
  reviewing: ['resolved', 'dismissed'],
};
const urgentCategories = ['underage', 'nonconsensual', 'coercion'];
const pageSize = 25;

export function staffReports(db) {
  return {
    async queue(statuses, page) {
      const { rows } = await db.query(`
        SELECT id, category, status, created_at AS "createdAt"
        FROM moderation_reports WHERE status = ANY($1::text[])
        ORDER BY (category = ANY($2::text[])) DESC, created_at, id
        LIMIT $3 OFFSET $4`, [statuses, urgentCategories, pageSize + 1, (page - 1) * pageSize]);
      return {
        reports: rows.slice(0, pageSize).map(report => ({ ...report, priority: classifyReport(report.category).priority })),
        hasNext: rows.length > pageSize,
      };
    },

    async detail(id) {
      const { rows: [report] } = await db.query(`
        SELECT id, category, status, created_at AS "createdAt" FROM moderation_reports WHERE id=$1`, [id]);
      if (!report) return null;
      const { rows: history } = await db.query(`
        SELECT actor_id AS "actorId", action, created_at AS "createdAt"
        FROM moderation_audit WHERE report_id=$1 ORDER BY id DESC LIMIT 50`, [id]);
      return { ...report, priority: classifyReport(report.category).priority, history };
    },

    async changeStatus({ id, from, to, reason, staff }) {
      if (!Object.hasOwn(reportTransitions, from) || !reportTransitions[from].includes(to) || typeof reason !== 'string' ||
          !reason.trim() || reason.trim().length > 500) return 'invalid';
      const { rows } = await db.query(`
        WITH changed AS (
          UPDATE moderation_reports SET status=$3
          WHERE id=$1 AND status=$2 AND EXISTS (
            SELECT 1 FROM staff_mfa m JOIN security_sessions s ON s.digest=m.session_digest
            JOIN safety_subjects u ON u.id=s.subject_id
            WHERE m.subject_id=$4 AND s.subject_id=$4 AND m.session_digest=$6 AND m.verified_until > now()
              AND s.revoked_at IS NULL AND s.expires_at > now() AND u.suspended_at IS NULL
          ) RETURNING id
        )
        INSERT INTO moderation_audit (report_id, actor_id, action)
        SELECT id, $4, $5 FROM changed RETURNING id`, [
        id, from, to, staff.subjectId, JSON.stringify({ from, to, reason: reason.trim() }), staff.sessionDigest,
      ]);
      return rows.length === 1 ? 'updated' : 'conflict';
    },
  };
}
