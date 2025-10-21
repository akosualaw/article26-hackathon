import { NextRequest, NextResponse } from 'next/server';
import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.POSTGRES_URL
});

export async function GET(request: NextRequest) {
  try {
    const client = await pool.connect();
    const result = await client.query(`
      SELECT 
        lr.*,
        u.name as user_name
      FROM leave_requests lr
      JOIN users u ON lr.user_id = u.id
      ORDER BY lr.start_date DESC
    `);
    client.release();

    return NextResponse.json(result.rows);
  } catch (error) {
    console.error('Error fetching leave requests:', error);
    return NextResponse.json({ error: 'Failed to fetch leave requests' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId, startDate, endDate, leaveType, comment } = body;

    if (!userId || !startDate || !endDate || !leaveType) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const client = await pool.connect();
    const result = await client.query(
      `INSERT INTO leave_requests (user_id, start_date, end_date, leave_type, status, comment)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [userId, startDate, endDate, leaveType, 'pending', comment]
    );
    client.release();

    return NextResponse.json(result.rows[0]);
  } catch (error) {
    console.error('Error creating leave request:', error);
    return NextResponse.json({ error: 'Failed to create leave request' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, status } = body;

    if (!id || !status) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const client = await pool.connect();
    const result = await client.query(
      `UPDATE leave_requests 
       SET status = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2
       RETURNING *`,
      [status, id]
    );
    client.release();

    if (result.rows.length === 0) {
      return NextResponse.json({ error: 'Leave request not found' }, { status: 404 });
    }

    return NextResponse.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating leave request:', error);
    return NextResponse.json({ error: 'Failed to update leave request' }, { status: 500 });
  }
}