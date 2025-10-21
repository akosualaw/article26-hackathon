import { NextRequest, NextResponse } from 'next/server';
import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.POSTGRES_URL
});

/**
 * @swagger
 * /api/time-bookings:
 *   get:
 *     summary: Get all time bookings
 *     description: Retrieve time bookings with optional filtering by user ID and date
 *     parameters:
 *       - in: query
 *         name: userId
 *         schema:
 *           type: integer
 *         description: Filter bookings by user ID
 *       - in: query
 *         name: date
 *         schema:
 *           type: string
 *           format: date
 *         description: Filter bookings by date (YYYY-MM-DD)
 *     responses:
 *       200:
 *         description: List of time bookings
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/TimeBooking'
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *   post:
 *     summary: Create a new time booking
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - userId
 *               - bookingAccountId
 *               - date
 *               - startTime
 *               - endTime
 *             properties:
 *               userId:
 *                 type: integer
 *               bookingAccountId:
 *                 type: integer
 *               date:
 *                 type: string
 *                 format: date
 *               startTime:
 *                 type: string
 *                 format: time
 *               endTime:
 *                 type: string
 *                 format: time
 *               comment:
 *                 type: string
 *     responses:
 *       200:
 *         description: Created time booking
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/TimeBooking'
 *       400:
 *         description: Bad request
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *   put:
 *     summary: Update a time booking
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - id
 *             properties:
 *               id:
 *                 type: integer
 *               bookingAccountId:
 *                 type: integer
 *               date:
 *                 type: string
 *                 format: date
 *               startTime:
 *                 type: string
 *                 format: time
 *               endTime:
 *                 type: string
 *                 format: time
 *               comment:
 *                 type: string
 *     responses:
 *       200:
 *         description: Updated time booking
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/TimeBooking'
 *       400:
 *         description: Bad request
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: Time booking not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *   delete:
 *     summary: Delete a time booking
 *     parameters:
 *       - in: query
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID of the time booking to delete
 *     responses:
 *       200:
 *         description: Deleted time booking
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/TimeBooking'
 *       400:
 *         description: Bad request
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: Time booking not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */

// Table schema:
// CREATE TABLE time_bookings (
//   id SERIAL PRIMARY KEY,
//   user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
//   booking_account_id INTEGER REFERENCES booking_accounts(id) ON DELETE CASCADE,
//   date DATE NOT NULL,
//   start_time TIME NOT NULL,
//   end_time TIME NOT NULL,
//   comment TEXT,
//   created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
// );

// GET all time bookings
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const userId = searchParams.get('userId');
  const date = searchParams.get('date');

  try {
    let query = `
      SELECT 
        tb.*,
        u.name as user_name,
        ba.name as booking_account_name,
        p.name as project_name
      FROM time_bookings tb
      JOIN users u ON tb.user_id = u.id
      JOIN booking_accounts ba ON tb.booking_account_id = ba.id
      JOIN projects p ON ba.project_id = p.id
      WHERE 1=1
    `;
    const queryParams: any[] = [];

    if (userId) {
      query += ` AND tb.user_id = $${queryParams.length + 1}`;
      queryParams.push(userId);
    }

    if (date) {
      query += ` AND tb.date = $${queryParams.length + 1}`;
      queryParams.push(date);
    }

    query += ' ORDER BY tb.date DESC, tb.start_time ASC';

    const result = await pool.query(query, queryParams);
    return NextResponse.json(result.rows);
  } catch (error) {
    console.error('Error fetching time bookings:', error);
    return NextResponse.json(
      { error: 'Failed to fetch time bookings' },
      { status: 500 }
    );
  }
}

// POST new time booking
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId, bookingAccountId, date, startTime, endTime, comment } = body;

    // Validate required fields
    if (!userId || !bookingAccountId || !date || !startTime || !endTime) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Validate time format
    const startTimeDate = new Date(`1970-01-01T${startTime}`);
    const endTimeDate = new Date(`1970-01-01T${endTime}`);
    
    if (isNaN(startTimeDate.getTime()) || isNaN(endTimeDate.getTime())) {
      return NextResponse.json(
        { error: 'Invalid time format' },
        { status: 400 }
      );
    }

    // Check if end time is after start time
    if (endTimeDate <= startTimeDate) {
      return NextResponse.json(
        { error: 'End time must be after start time' },
        { status: 400 }
      );
    }

    const query = `
      INSERT INTO time_bookings 
        (user_id, booking_account_id, date, start_time, end_time, comment)
      VALUES 
        ($1, $2, $3, $4, $5, $6)
      RETURNING *`;

    const values = [userId, bookingAccountId, date, startTime, endTime, comment];
    const result = await pool.query(query, values);

    return NextResponse.json(result.rows[0]);
  } catch (error) {
    console.error('Error creating time booking:', error);
    return NextResponse.json(
      { error: 'Failed to create time booking' },
      { status: 500 }
    );
  }
}

// PUT update time booking
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, bookingAccountId, date, startTime, endTime, comment } = body;

    if (!id) {
      return NextResponse.json(
        { error: 'Missing booking ID' },
        { status: 400 }
      );
    }

    let query = 'UPDATE time_bookings SET ';
    const values = [];
    let paramCount = 1;

    if (bookingAccountId) {
      query += `booking_account_id = $${paramCount}, `;
      values.push(bookingAccountId);
      paramCount++;
    }

    if (date) {
      query += `date = $${paramCount}, `;
      values.push(date);
      paramCount++;
    }

    if (startTime) {
      query += `start_time = $${paramCount}, `;
      values.push(startTime);
      paramCount++;
    }

    if (endTime) {
      query += `end_time = $${paramCount}, `;
      values.push(endTime);
      paramCount++;
    }

    if (comment !== undefined) {
      query += `comment = $${paramCount}, `;
      values.push(comment);
      paramCount++;
    }

    // Remove trailing comma and space
    query = query.slice(0, -2);
    query += ` WHERE id = $${paramCount} RETURNING *`;
    values.push(id);

    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      return NextResponse.json(
        { error: 'Time booking not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating time booking:', error);
    return NextResponse.json(
      { error: 'Failed to update time booking' },
      { status: 500 }
    );
  }
}

// DELETE time booking
export async function DELETE(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { error: 'Missing booking ID' },
        { status: 400 }
      );
    }

    const query = 'DELETE FROM time_bookings WHERE id = $1 RETURNING *';
    const result = await pool.query(query, [id]);

    if (result.rows.length === 0) {
      return NextResponse.json(
        { error: 'Time booking not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(result.rows[0]);
  } catch (error) {
    console.error('Error deleting time booking:', error);
    return NextResponse.json(
      { error: 'Failed to delete time booking' },
      { status: 500 }
    );
  }
}
