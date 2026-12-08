import bcrypt from 'bcrypt';
import postgres from 'postgres';
import { customers, invoices, revenue, users } from '../lib/placeholder-data';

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
    const hashedUsers = await Promise.all(
      users.map(async (user) => ({
        ...user,
        password: await bcrypt.hash(user.password, 10),
      })),
    );

    await sql.begin(async (transaction) => {
      await transaction`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`;
      await transaction`
        CREATE TABLE IF NOT EXISTS users (
          id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
          name VARCHAR(255) NOT NULL,
          email TEXT NOT NULL UNIQUE,
          password TEXT NOT NULL
        )
      `;
      await transaction`
        CREATE TABLE IF NOT EXISTS customers (
          id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
          name VARCHAR(255) NOT NULL,
          email VARCHAR(255) NOT NULL,
          image_url VARCHAR(255) NOT NULL
        )
      `;
      await transaction`
        CREATE TABLE IF NOT EXISTS invoices (
          id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
          customer_id UUID NOT NULL REFERENCES customers(id),
          amount INT NOT NULL,
          status VARCHAR(255) NOT NULL,
          date DATE NOT NULL,
          UNIQUE (customer_id, date)
        )
      `;
      await transaction`
        CREATE TABLE IF NOT EXISTS revenue (
          month VARCHAR(4) NOT NULL UNIQUE,
          revenue INT NOT NULL
        )
      `;

      for (const user of hashedUsers) {
        await transaction`
          INSERT INTO users (id, name, email, password)
          VALUES (${user.id}, ${user.name}, ${user.email}, ${user.password})
          ON CONFLICT (id) DO NOTHING
        `;
      }

      for (const customer of customers) {
        await transaction`
          INSERT INTO customers (id, name, email, image_url)
          VALUES (${customer.id}, ${customer.name}, ${customer.email}, ${customer.image_url})
          ON CONFLICT (id) DO NOTHING
        `;
      }

      for (const invoice of invoices) {
        await transaction`
          INSERT INTO invoices (customer_id, amount, status, date)
          SELECT ${invoice.customer_id}, ${invoice.amount}, ${invoice.status}, ${invoice.date}
          WHERE NOT EXISTS (
            SELECT 1
            FROM invoices
            WHERE customer_id = ${invoice.customer_id} AND date = ${invoice.date}
          )
          ON CONFLICT DO NOTHING
        `;
      }

      for (const month of revenue) {
        await transaction`
          INSERT INTO revenue (month, revenue)
          VALUES (${month.month}, ${month.revenue})
          ON CONFLICT (month) DO NOTHING
        `;
      }
    });

    return Response.json({ message: 'Database seeded successfully' });
  } catch (error) {
    console.error('Database seeding error:', error);
    return Response.json(
      { error: 'Failed to seed the database.' },
      { status: 500 },
    );
  }
}
