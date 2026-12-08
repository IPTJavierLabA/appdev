import postgres from 'postgres';

const connectionString = process.env.POSTGRES_URL;
const sql = connectionString
  ? postgres(connectionString, {
      ssl: /localhost|127\.0\.0\.1/.test(connectionString) ? false : 'require',
    })
  : null;

export async function GET() {
  if (!sql) {
    return Response.json(
      { error: 'PostgreSQL is not configured. Set POSTGRES_URL.' },
      { status: 503 },
    );
  }

  try {
    const invoices = await sql`
      SELECT invoices.amount, customers.name
      FROM invoices
      JOIN customers ON invoices.customer_id = customers.id
      WHERE invoices.amount = 666
    `;

    return Response.json(invoices);
  } catch (error) {
    console.error('Database query error:', error);
    return Response.json(
      { error: 'Failed to query the database.' },
      { status: 500 },
    );
  }
}
