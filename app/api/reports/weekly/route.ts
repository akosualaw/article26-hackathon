import { NextRequest, NextResponse } from 'next/server';
import connectionPool from '../../../../db';

function formatDate(d: Date) {
  return d.toISOString().split('T')[0];
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const weekStart = searchParams.get('weekStart'); // YYYY-MM-DD
    const department = searchParams.get('department');

    if (!weekStart) {
      return NextResponse.json({ error: 'weekStart is required (YYYY-MM-DD)' }, { status: 400 });
    }

    const start = new Date(weekStart);
    if (isNaN(start.getTime())) {
      return NextResponse.json({ error: 'Invalid weekStart' }, { status: 400 });
    }
    const end = new Date(start);
    end.setDate(start.getDate() + 6);

    let query = `
      SELECT tb.*, u.name as user_name, u.department, ba.name as booking_account_name, p.name as project_name
      FROM time_bookings tb
      JOIN users u ON tb.user_id = u.id
      JOIN booking_accounts ba ON tb.booking_account_id = ba.id
      JOIN projects p ON ba.project_id = p.id
      WHERE tb.date BETWEEN $1 AND $2
    `;
    const params: any[] = [formatDate(start), formatDate(end)];

    if (department) {
      query += ` AND u.department = $${params.length + 1}`;
      params.push(department);
    }

    query += ' ORDER BY u.name ASC, tb.date ASC';

    const result = await connectionPool.query(query, params);
    const rows = result.rows || [];

    // Build CSV
    const header = ['User','Department','Date','Start Time','End Time','Hours','Booking Account','Project','Comment'];
    const csvLines = [header.join(',')];

    for (const r of rows) {
      // compute hours
      const st = new Date(`1970-01-01T${r.start_time}`);
      const en = new Date(`1970-01-01T${r.end_time}`);
      const hrs = ((en.getTime() - st.getTime()) / (1000*60*60)).toFixed(2);
      const cols = [
        `"${(r.user_name || '')}"`,
        `"${(r.department || '')}"`,
        `"${(r.date || '')}"`,
        `"${(r.start_time || '')}"`,
        `"${(r.end_time || '')}"`,
        hrs,
        `"${(r.booking_account_name || '')}"`,
        `"${(r.project_name || '')}"`,
        `"${(r.comment || '')}"
      `.trim()];

      // Ensure quoting and no stray newlines
      csvLines.push(cols.join(','));
    }

    const csv = csvLines.join('\n');

    return new NextResponse(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="weekly-report-${weekStart}${department ? `-${department}` : ''}.csv"`
      }
    });
  } catch (err) {
    console.error('Error generating weekly CSV:', err);
    return NextResponse.json({ error: 'Failed to generate report' }, { status: 500 });
  }
}
