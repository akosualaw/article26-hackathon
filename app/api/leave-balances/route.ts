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
        lb.*,
        u.name as user_name
      FROM leave_balances lb
      JOIN users u ON lb.user_id = u.id
      WHERE lb.year = 2025
    `);
    
    client.release();

    return NextResponse.json(result.rows);
  } catch (error) {
    console.error('Error fetching leave balances:', error);
    return NextResponse.json({ error: 'Failed to fetch leave balances' }, { status: 500 });
  }
}