## Next.js App Router Course - Starter

This is the starter template for the Next.js App Router Course. It contains the starting code for the dashboard application.

For more information, see the [course curriculum](https://nextjs.org/learn) on the Next.js Website.

## PostgreSQL setup

1. Create a PostgreSQL database with your provider and copy its connection URL.
2. Copy `.env.example` to `.env.local` and set `POSTGRES_URL` to that URL. Keep the real URL private; `.env.local` is ignored by Git.
3. Run `pnpm dev`, then open `http://localhost:3000/seed` once to create and seed the tables with the sample data.
4. Open `http://localhost:3000/query` to check the invoice query.

To deploy on Vercel, import this repository, add `POSTGRES_URL` in the project's Environment Variables for the environments you use, and deploy. After deployment, visit `/seed` once to initialize that database. The sample dashboard uses placeholder data when `POSTGRES_URL` is not set, but database-backed actions and authentication require it.
