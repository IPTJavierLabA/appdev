import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import bcrypt from 'bcrypt';
import postgres from 'postgres';
import { z } from 'zod';
import { authConfig } from './auth.config';
import type { User } from '@/app/lib/definitions';
import { users as placeholderUsers } from '@/app/lib/placeholder-data';

const connectionString = process.env.POSTGRES_URL;
const sql = connectionString
  ? postgres(connectionString, {
      ssl: /localhost|127\.0\.0\.1/.test(connectionString) ? false : 'require',
    })
  : null;

async function getUser(email: string): Promise<User | undefined> {
  if (!sql) {
    throw new Error('PostgreSQL is not configured.');
  }

  try {
    const users = await sql<User[]>`
      SELECT id, name, email, password
      FROM users
      WHERE email = ${email}
      LIMIT 1
    `;

    return users[0];
  } catch (error) {
    console.error('Failed to fetch user:', error);
    throw new Error('Failed to fetch user.');
  }
}

export const { auth, signIn, signOut, handlers } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      async authorize(credentials) {
        const parsedCredentials = z
          .object({
            email: z.string().email(),
            password: z.string().min(6),
          })
          .safeParse(credentials);

        if (!parsedCredentials.success) {
          return null;
        }

        const { email, password } = parsedCredentials.data;

        if (!sql) {
          if (process.env.NODE_ENV === 'production') {
            throw new Error('PostgreSQL is not configured.');
          }

          const demoUser = placeholderUsers.find(
            (user) => user.email === email && user.password === password,
          );

          if (!demoUser) {
            return null;
          }

          return {
            id: demoUser.id,
            name: demoUser.name,
            email: demoUser.email,
          };
        }

        const user = await getUser(email);

        if (!user || !(await bcrypt.compare(password, user.password))) {
          return null;
        }

        return {
          id: user.id,
          name: user.name,
          email: user.email,
        };
      },
    }),
  ],
});
